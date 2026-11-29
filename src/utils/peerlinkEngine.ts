import {
  AppNotification,
  AppPage,
  AuditEntry,
  BorrowRequest,
  Conversation,
  Dispute,
  Item,
  Loan,
  LoanStatus,
  Message,
  NotificationType,
  PeerLinkState,
  ReturnVerification,
} from '../types';
import { constantTimeHexEqual, generateSixDigitOtp, hashOtp } from './crypto';

let idCounter = 1000;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

function getUserName(state: PeerLinkState, userId: string): string {
  return state.users.find((u) => u.id === userId)?.name ?? 'Campus Member';
}

function makeNotification(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  relatedId: string,
  relatedPage: AppPage,
  createdAt: string,
): AppNotification {
  return {
    id: nextId('notif'),
    userId,
    type,
    title,
    body,
    relatedId,
    relatedPage,
    isRead: false,
    createdAt,
  };
}

function makeAuditEntry(
  loanId: string,
  timestamp: string,
  actorId: string,
  actorName: string,
  action: string,
  fromStatus: LoanStatus | 'REQUESTED' | null,
  toStatus: LoanStatus,
  note: string,
): AuditEntry {
  return {
    id: nextId('audit'),
    loanId,
    timestamp,
    actorId,
    actorName,
    action,
    fromStatus,
    toStatus,
    note,
  };
}

/**
 * Requirement 11 & Scenario D:
 * Never automatically mark a borrower OVERDUE if they have already reported a return
 * (RETURN_REPORTED, AWAITING_VERIFICATION, DISPUTED, RETURNED, RETURN_VERIFIED).
 */
export function computeEffectiveLoanStatus(loan: Loan, nowIso: string): LoanStatus {
  if (
    loan.status === 'RETURN_REPORTED' ||
    loan.status === 'AWAITING_VERIFICATION' ||
    loan.status === 'DISPUTED' ||
    loan.status === 'RETURNED' ||
    loan.status === 'RETURN_VERIFIED'
  ) {
    return loan.status;
  }

  if (loan.status === 'ACTIVE') {
    const dueMs = new Date(loan.dueDate).getTime();
    const nowMs = new Date(nowIso).getTime();
    if (!Number.isNaN(dueMs) && nowMs > dueMs) {
      return 'OVERDUE';
    }
  }

  return loan.status;
}

export function syncOverdueLoans(state: PeerLinkState, nowIso: string): PeerLinkState {
  let changed = false;
  const loans = state.loans.map((loan) => {
    const effective = computeEffectiveLoanStatus(loan, nowIso);
    if (effective !== loan.status && effective === 'OVERDUE') {
      changed = true;
      return {
        ...loan,
        status: 'OVERDUE' as LoanStatus,
        auditTrail: [
          ...loan.auditTrail,
          makeAuditEntry(
            loan.id,
            nowIso,
            'system',
            'System',
            'OVERDUE_CHECK',
            loan.status,
            'OVERDUE',
            'Original due date elapsed with no reported return.',
          ),
        ],
      };
    }
    return loan;
  });

  return changed ? { ...state, loans } : state;
}

export interface ActionResult<T = unknown> {
  ok: boolean;
  error?: string;
  state: PeerLinkState;
  data?: T;
}

export function createBorrowRequest(
  state: PeerLinkState,
  params: {
    itemId: string;
    borrowerId: string;
    quantity: number;
    requestedDueDate: string;
    purpose: string;
    nowIso: string;
  },
): ActionResult<{ request: BorrowRequest; conversation: Conversation }> {
  const { itemId, borrowerId, quantity, requestedDueDate, purpose, nowIso } = params;
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: 'Item not found.', state };
  if (item.ownerId === borrowerId) {
    return { ok: false, error: 'You cannot borrow your own listed item.', state };
  }
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > item.availableQty) {
    return {
      ok: false,
      error: `Requested quantity must be between 1 and ${item.availableQty}.`,
      state,
    };
  }
  if (!requestedDueDate.trim()) {
    return { ok: false, error: 'Please select a requested return due date.', state };
  }

  const request: BorrowRequest = {
    id: nextId('req'),
    itemId: item.id,
    borrowerId,
    ownerId: item.ownerId,
    quantity,
    requestedDueDate,
    purpose: purpose.trim() || 'Academic coursework & project use',
    status: 'PENDING',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Feature 2 Req 2 & 3: Automatically create a conversation linked to requestId, itemId, borrowerId, ownerId
  const conversation: Conversation = {
    id: nextId('conv'),
    requestId: request.id,
    itemId: item.id,
    borrowerId,
    ownerId: item.ownerId,
    createdAt: nowIso,
    lastMessageAt: nowIso,
  };

  const borrowerName = getUserName(state, borrowerId);
  const notification = makeNotification(
    item.ownerId,
    'BORROW_REQUEST',
    'New borrowing request',
    `${borrowerName} requested to borrow "${item.title}" (Qty ${quantity}).`,
    request.id,
    'lending',
    nowIso,
  );

  return {
    ok: true,
    data: { request, conversation },
    state: {
      ...state,
      requests: [request, ...state.requests],
      conversations: [conversation, ...state.conversations],
      notifications: [notification, ...state.notifications],
    },
  };
}

export function approveBorrowRequest(
  state: PeerLinkState,
  params: { requestId: string; ownerId: string; nowIso: string },
): ActionResult<{ loan: Loan }> {
  const { requestId, ownerId, nowIso } = params;
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Borrow request not found.', state };
  if (req.ownerId !== ownerId) {
    return { ok: false, error: 'Only the item owner can approve this request.', state };
  }
  if (req.status !== 'PENDING') {
    return { ok: false, error: 'This request has already been processed.', state };
  }

  const item = state.items.find((i) => i.id === req.itemId);
  if (!item) return { ok: false, error: 'Item no longer exists.', state };
  if (item.availableQty < req.quantity) {
    return {
      ok: false,
      error: 'Insufficient available quantity to approve this request.',
      state,
    };
  }

  const loanId = nextId('loan');
  const ownerName = getUserName(state, ownerId);
  const loan: Loan = {
    id: loanId,
    requestId: req.id,
    itemId: item.id,
    borrowerId: req.borrowerId,
    ownerId: req.ownerId,
    quantity: req.quantity,
    startDate: nowIso,
    dueDate: req.requestedDueDate,
    status: 'ACTIVE',
    inventoryRestored: false,
    auditTrail: [
      makeAuditEntry(
        loanId,
        nowIso,
        ownerId,
        ownerName,
        'REQUEST_APPROVED',
        'REQUESTED',
        'ACTIVE',
        `Borrow request approved for ${req.quantity} unit(s). Original due date: ${req.requestedDueDate}.`,
      ),
    ],
  };

  const notification = makeNotification(
    req.borrowerId,
    'REQUEST_APPROVED',
    'Borrow request approved',
    `${ownerName} approved your request for "${item.title}".`,
    loan.id,
    'borrowing',
    nowIso,
  );

  return {
    ok: true,
    data: { loan },
    state: {
      ...state,
      items: state.items.map((i) =>
        i.id === item.id ? { ...i, availableQty: i.availableQty - req.quantity } : i,
      ),
      requests: state.requests.map((r) =>
        r.id === req.id ? { ...r, status: 'APPROVED', updatedAt: nowIso } : r,
      ),
      loans: [loan, ...state.loans],
      notifications: [notification, ...state.notifications],
    },
  };
}

export function rejectBorrowRequest(
  state: PeerLinkState,
  params: { requestId: string; ownerId: string; reason?: string; nowIso: string },
): ActionResult {
  const { requestId, ownerId, reason, nowIso } = params;
  const req = state.requests.find((r) => r.id === requestId);
  if (!req) return { ok: false, error: 'Borrow request not found.', state };
  if (req.ownerId !== ownerId) {
    return { ok: false, error: 'Only the item owner can reject this request.', state };
  }
  if (req.status !== 'PENDING') {
    return { ok: false, error: 'This request has already been processed.', state };
  }

  const item = state.items.find((i) => i.id === req.itemId);
  const ownerName = getUserName(state, ownerId);

  const notification = makeNotification(
    req.borrowerId,
    'REQUEST_REJECTED',
    'Borrow request declined',
    `${ownerName} declined your request for "${item?.title ?? 'item'}"${reason?.trim() ? `: ${reason.trim()}` : '.'}`,
    req.id,
    'borrowing',
    nowIso,
  );

  return {
    ok: true,
    state: {
      ...state,
      requests: state.requests.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: 'REJECTED',
              rejectionReason: reason?.trim() || undefined,
              updatedAt: nowIso,
            }
          : r,
      ),
      notifications: [notification, ...state.notifications],
    },
  };
}

export function initiateReturn(
  state: PeerLinkState,
  params: {
    loanId: string;
    borrowerId: string;
    reportedReturnAt: string;
    handoverLocation: string;
    returnNotes?: string;
    evidenceDataUrl?: string;
    evidenceLabel?: string;
    otpTtlMinutes?: number;
    nowIso: string;
    customOtp?: string;
  },
): ActionResult<{ plainOtp: string; verification: ReturnVerification }> {
  const {
    loanId,
    borrowerId,
    reportedReturnAt,
    handoverLocation,
    returnNotes,
    evidenceDataUrl,
    evidenceLabel,
    otpTtlMinutes = 30,
    nowIso,
    customOtp,
  } = params;

  const loan = state.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, error: 'Loan record not found.', state };
  if (loan.borrowerId !== borrowerId) {
    return { ok: false, error: 'Only the borrower can initiate a return.', state };
  }
  if (
    loan.status === 'RETURNED' ||
    loan.status === 'RETURN_VERIFIED' ||
    loan.status === 'DISPUTED'
  ) {
    return {
      ok: false,
      error: `Cannot initiate return while loan is in ${loan.status} status.`,
      state,
    };
  }
  if (!reportedReturnAt.trim()) {
    return { ok: false, error: 'Actual return date and time are required.', state };
  }
  if (!handoverLocation.trim()) {
    return { ok: false, error: 'Physical handover location is required.', state };
  }

  const plainOtp = customOtp ?? generateSixDigitOtp();
  const otpHash = hashOtp(plainOtp, loan.id);
  const expiresAt = new Date(new Date(nowIso).getTime() + otpTtlMinutes * 60_000).toISOString();

  const verification: ReturnVerification = {
    id: nextId('ver'),
    loanId: loan.id,
    borrowerId: loan.borrowerId,
    ownerId: loan.ownerId,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: 5,
    status: 'PENDING',
    reportedAt: reportedReturnAt,
  };

  // Mark any earlier PENDING verifications for this loan as EXPIRED so only one active OTP exists
  const updatedVerifications = state.verifications.map((v) =>
    v.loanId === loan.id && v.status === 'PENDING' ? { ...v, status: 'EXPIRED' as const } : v,
  );

  const borrowerName = getUserName(state, borrowerId);
  const item = state.items.find((i) => i.id === loan.itemId);
  const prevStatus = loan.status;

  // Preserve original dueDate and record reportedReturnAt + full audit trail
  const updatedLoans = state.loans.map((l) => {
    if (l.id !== loan.id) return l;
    const reportedEntry = makeAuditEntry(
      l.id,
      nowIso,
      borrowerId,
      borrowerName,
      'RETURN_INITIATED',
      prevStatus,
      'RETURN_REPORTED',
      `Borrower reported handover at "${handoverLocation.trim()}" (${reportedReturnAt}).`,
    );
    const awaitingEntry = makeAuditEntry(
      l.id,
      nowIso,
      borrowerId,
      borrowerName,
      'OTP_ISSUED',
      'RETURN_REPORTED',
      'AWAITING_VERIFICATION',
      '6-digit return OTP generated; awaiting owner verification.',
    );
    return {
      ...l,
      status: 'AWAITING_VERIFICATION' as LoanStatus,
      reportedReturnAt,
      handoverLocation: handoverLocation.trim(),
      returnNotes: returnNotes?.trim() || l.returnNotes,
      evidenceDataUrl: evidenceDataUrl || l.evidenceDataUrl,
      evidenceLabel: evidenceLabel?.trim() || l.evidenceLabel,
      auditTrail: [...l.auditTrail, reportedEntry, awaitingEntry],
    };
  });

  const ownerNotification = makeNotification(
    loan.ownerId,
    'RETURN_INITIATED',
    'Return initiated — OTP verification required',
    `${borrowerName} initiated return for "${item?.title ?? 'item'}" at ${handoverLocation.trim()}. Enter their 6-digit OTP to confirm.`,
    loan.id,
    'lending',
    nowIso,
  );

  return {
    ok: true,
    data: { plainOtp, verification },
    state: {
      ...state,
      loans: updatedLoans,
      verifications: [verification, ...updatedVerifications],
      notifications: [ownerNotification, ...state.notifications],
    },
  };
}

export function verifyReturnOtp(
  state: PeerLinkState,
  params: { loanId: string; ownerId: string; otpInput: string; nowIso: string },
): ActionResult<{ verification: ReturnVerification }> {
  const { loanId, ownerId, otpInput, nowIso } = params;
  const loan = state.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, error: 'Loan not found.', state };
  if (loan.ownerId !== ownerId) {
    return { ok: false, error: 'Only the item owner can verify the return OTP.', state };
  }
  if (loan.status === 'RETURNED' || loan.status === 'RETURN_VERIFIED') {
    return { ok: false, error: 'This loan has already been verified and returned.', state };
  }

  const verification = state.verifications.find((v) => v.loanId === loan.id);
  if (!verification) {
    return {
      ok: false,
      error: 'No return OTP has been generated for this loan yet.',
      state,
    };
  }

  const ownerName = getUserName(state, ownerId);
  const item = state.items.find((i) => i.id === loan.itemId);

  // Single-use check
  if (verification.status === 'RETURN_VERIFIED') {
    return {
      ok: false,
      error: 'This OTP has already been used (single-use enforcement).',
      state,
    };
  }

  // Max attempts / locked check
  if (verification.status === 'LOCKED' || verification.attempts >= verification.maxAttempts) {
    return {
      ok: false,
      error: 'Maximum verification attempts exceeded. Ask the borrower to issue a new OTP or open a dispute.',
      state,
    };
  }

  // Expiry check
  if (
    verification.status === 'EXPIRED' ||
    new Date(nowIso).getTime() > new Date(verification.expiresAt).getTime()
  ) {
    const expiredVer: ReturnVerification = { ...verification, status: 'EXPIRED' };
    const updatedLoans = state.loans.map((l) =>
      l.id === loan.id
        ? {
            ...l,
            auditTrail: [
              ...l.auditTrail,
              makeAuditEntry(
                l.id,
                nowIso,
                ownerId,
                ownerName,
                'OTP_VERIFY_EXPIRED',
                l.status,
                l.status,
                'OTP verification failed safely because the OTP expired. Transaction remains unresolved.',
              ),
            ],
          }
        : l,
    );
    return {
      ok: false,
      error: 'This return OTP has expired. Transaction remains unresolved; ask the borrower to generate a new OTP.',
      state: {
        ...state,
        loans: updatedLoans,
        verifications: state.verifications.map((v) => (v.id === verification.id ? expiredVer : v)),
      },
    };
  }

  const cleanOtp = otpInput.trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    return { ok: false, error: 'Please enter a valid 6-digit numeric OTP.', state };
  }

  const enteredHash = hashOtp(cleanOtp, loan.id);
  const matched = constantTimeHexEqual(enteredHash, verification.otpHash);

  if (!matched) {
    const nextAttempts = verification.attempts + 1;
    const isLocked = nextAttempts >= verification.maxAttempts;
    const failedVer: ReturnVerification = {
      ...verification,
      attempts: nextAttempts,
      status: isLocked ? 'LOCKED' : 'PENDING',
    };
    const updatedLoans = state.loans.map((l) =>
      l.id === loan.id
        ? {
            ...l,
            auditTrail: [
              ...l.auditTrail,
              makeAuditEntry(
                l.id,
                nowIso,
                ownerId,
                ownerName,
                'OTP_VERIFY_FAILED',
                l.status,
                l.status,
                `Incorrect OTP entered (attempt ${nextAttempts}/${verification.maxAttempts}).${isLocked ? ' OTP locked.' : ''}`,
              ),
            ],
          }
        : l,
    );

    return {
      ok: false,
      error: isLocked
        ? 'Incorrect OTP. Maximum attempts reached and OTP is now locked.'
        : `Incorrect OTP. ${verification.maxAttempts - nextAttempts} attempt(s) remaining.`,
      state: {
        ...state,
        loans: updatedLoans,
        verifications: state.verifications.map((v) => (v.id === verification.id ? failedVer : v)),
      },
    };
  }

  // Valid unexpired single-use OTP matched!
  const verifiedVer: ReturnVerification = {
    ...verification,
    attempts: verification.attempts + 1,
    status: 'RETURN_VERIFIED',
    verifiedAt: nowIso,
  };

  // Restore inventory quantity EXACTLY ONCE
  const shouldRestore = !loan.inventoryRestored;
  const updatedItems = shouldRestore
    ? state.items.map((i) =>
        i.id === loan.itemId
          ? { ...i, availableQty: Math.min(i.totalQty, i.availableQty + loan.quantity) }
          : i,
      )
    : state.items;

  const prevStatus = loan.status;
  const updatedLoans = state.loans.map((l) => {
    if (l.id !== loan.id) return l;
    const verifiedEntry = makeAuditEntry(
      l.id,
      nowIso,
      ownerId,
      ownerName,
      'OTP_VERIFIED',
      prevStatus,
      'RETURN_VERIFIED',
      '6-digit return OTP verified successfully.',
    );
    const returnedEntry = makeAuditEntry(
      l.id,
      nowIso,
      ownerId,
      ownerName,
      'RETURN_COMPLETED',
      'RETURN_VERIFIED',
      'RETURNED',
      shouldRestore
        ? `Return finalized and ${l.quantity} unit(s) restored to available inventory.`
        : 'Return finalized (inventory previously restored).',
    );
    return {
      ...l,
      status: 'RETURNED' as LoanStatus,
      verifiedAt: nowIso,
      inventoryRestored: true,
      auditTrail: [...l.auditTrail, verifiedEntry, returnedEntry],
    };
  });

  // Notify BOTH students
  const borrowerNotif = makeNotification(
    loan.borrowerId,
    'OTP_VERIFIED',
    'Return verified and completed',
    `${ownerName} verified your return OTP for "${item?.title ?? 'item'}". Your loan is now marked RETURNED.`,
    loan.id,
    'borrowing',
    nowIso,
  );
  const ownerNotif = makeNotification(
    loan.ownerId,
    'RETURN_CONFIRMED',
    'Return confirmed — inventory restored',
    `You verified the return for "${item?.title ?? 'item'}". Available inventory has been restored.`,
    loan.id,
    'lending',
    nowIso,
  );

  return {
    ok: true,
    data: { verification: verifiedVer },
    state: {
      ...state,
      items: updatedItems,
      loans: updatedLoans,
      verifications: state.verifications.map((v) => (v.id === verification.id ? verifiedVer : v)),
      notifications: [borrowerNotif, ownerNotif, ...state.notifications],
    },
  };
}

export function raiseDispute(
  state: PeerLinkState,
  params: {
    loanId: string;
    raisedBy: string;
    reason: string;
    statement: string;
    evidence?: string;
    evidenceDataUrl?: string;
    nowIso: string;
  },
): ActionResult<{ dispute: Dispute }> {
  const { loanId, raisedBy, reason, statement, evidence, evidenceDataUrl, nowIso } = params;
  const loan = state.loans.find((l) => l.id === loanId);
  if (!loan) return { ok: false, error: 'Loan not found.', state };
  if (raisedBy !== loan.borrowerId && raisedBy !== loan.ownerId) {
    return { ok: false, error: 'Only transaction participants can open a dispute.', state };
  }
  if (!reason.trim() || !statement.trim()) {
    return { ok: false, error: 'Please provide both a dispute reason and your statement.', state };
  }
  const existingOpen = state.disputes.find((d) => d.loanId === loan.id && d.status === 'OPEN');
  if (existingOpen) {
    return { ok: false, error: 'An open dispute already exists for this loan.', state };
  }

  const isBorrower = raisedBy === loan.borrowerId;
  const dispute: Dispute = {
    id: nextId('disp'),
    loanId: loan.id,
    raisedBy,
    reason: reason.trim(),
    borrowerStatement: isBorrower ? statement.trim() : '',
    ownerResponse: isBorrower ? '' : statement.trim(),
    evidence: evidence?.trim() || '',
    evidenceDataUrl: evidenceDataUrl || loan.evidenceDataUrl,
    status: 'OPEN',
    resolution: '',
    createdAt: nowIso,
  };

  const actorName = getUserName(state, raisedBy);
  const item = state.items.find((i) => i.id === loan.itemId);
  const counterpartyId = isBorrower ? loan.ownerId : loan.borrowerId;
  const counterpartyPage: AppPage = isBorrower ? 'lending' : 'borrowing';

  const updatedLoans = state.loans.map((l) =>
    l.id === loan.id
      ? {
          ...l,
          status: 'DISPUTED' as LoanStatus,
          auditTrail: [
            ...l.auditTrail,
            makeAuditEntry(
              l.id,
              nowIso,
              raisedBy,
              actorName,
              'DISPUTE_OPENED',
              l.status,
              'DISPUTED',
              `Dispute opened: "${reason.trim()}".`,
            ),
          ],
        }
      : l,
  );

  const counterpartyNotif = makeNotification(
    counterpartyId,
    'DISPUTE_UPDATE',
    'Return dispute opened',
    `${actorName} opened a dispute on "${item?.title ?? 'item'}": ${reason.trim()}.`,
    dispute.id,
    counterpartyPage,
    nowIso,
  );

  const adminNotifs = state.users
    .filter((u) => u.role === 'admin')
    .map((admin) =>
      makeNotification(
        admin.id,
        'DISPUTE_UPDATE',
        'Admin review required: Return dispute',
        `${actorName} raised a dispute on "${item?.title ?? 'item'}" (${reason.trim()}).`,
        dispute.id,
        'disputes',
        nowIso,
      ),
    );

  return {
    ok: true,
    data: { dispute },
    state: {
      ...state,
      loans: updatedLoans,
      disputes: [dispute, ...state.disputes],
      notifications: [counterpartyNotif, ...adminNotifs, ...state.notifications],
    },
  };
}

export function submitDisputeResponse(
  state: PeerLinkState,
  params: {
    disputeId: string;
    userId: string;
    responseText: string;
    evidence?: string;
    nowIso: string;
  },
): ActionResult {
  const { disputeId, userId, responseText, evidence, nowIso } = params;
  const dispute = state.disputes.find((d) => d.id === disputeId);
  if (!dispute) return { ok: false, error: 'Dispute not found.', state };
  if (dispute.status !== 'OPEN') {
    return { ok: false, error: 'This dispute is already resolved.', state };
  }
  const loan = state.loans.find((l) => l.id === dispute.loanId);
  if (!loan) return { ok: false, error: 'Related loan not found.', state };
  if (userId !== loan.borrowerId && userId !== loan.ownerId) {
    return { ok: false, error: 'Only the borrower or owner can submit a response.', state };
  }
  if (!responseText.trim()) {
    return { ok: false, error: 'Response text cannot be empty.', state };
  }

  const isBorrower = userId === loan.borrowerId;
  const actorName = getUserName(state, userId);
  const item = state.items.find((i) => i.id === loan.itemId);
  const counterpartyId = isBorrower ? loan.ownerId : loan.borrowerId;

  const updatedDisputes = state.disputes.map((d) => {
    if (d.id !== dispute.id) return d;
    const mergedEvidence = evidence?.trim()
      ? d.evidence
        ? `${d.evidence}\n${actorName}: ${evidence.trim()}`
        : `${actorName}: ${evidence.trim()}`
      : d.evidence;
    return {
      ...d,
      borrowerStatement: isBorrower ? responseText.trim() : d.borrowerStatement,
      ownerResponse: !isBorrower ? responseText.trim() : d.ownerResponse,
      evidence: mergedEvidence,
    };
  });

  const updatedLoans = state.loans.map((l) =>
    l.id === loan.id
      ? {
          ...l,
          auditTrail: [
            ...l.auditTrail,
            makeAuditEntry(
              l.id,
              nowIso,
              userId,
              actorName,
              'DISPUTE_RESPONSE',
              l.status,
              l.status,
              `${isBorrower ? 'Borrower' : 'Owner'} submitted a dispute statement.`,
            ),
          ],
        }
      : l,
  );

  const notifs: AppNotification[] = [
    makeNotification(
      counterpartyId,
      'DISPUTE_UPDATE',
      'New response on dispute',
      `${actorName} added a statement to the dispute for "${item?.title ?? 'item'}".`,
      dispute.id,
      isBorrower ? 'lending' : 'borrowing',
      nowIso,
    ),
    ...state.users
      .filter((u) => u.role === 'admin')
      .map((admin) =>
        makeNotification(
          admin.id,
          'DISPUTE_UPDATE',
          'Dispute statement updated',
          `${actorName} submitted a response for "${item?.title ?? 'item'}".`,
          dispute.id,
          'disputes',
          nowIso,
        ),
      ),
  ];

  return {
    ok: true,
    state: {
      ...state,
      disputes: updatedDisputes,
      loans: updatedLoans,
      notifications: [...notifs, ...state.notifications],
    },
  };
}

export function resolveDispute(
  state: PeerLinkState,
  params: {
    disputeId: string;
    adminId: string;
    decision: 'APPROVE_RETURN' | 'REJECT_CLAIM';
    resolution: string;
    nowIso: string;
  },
): ActionResult {
  const { disputeId, adminId, decision, resolution, nowIso } = params;
  const admin = state.users.find((u) => u.id === adminId);
  if (!admin || admin.role !== 'admin') {
    return { ok: false, error: 'Only an Admin can resolve disputes.', state };
  }
  const dispute = state.disputes.find((d) => d.id === disputeId);
  if (!dispute) return { ok: false, error: 'Dispute not found.', state };
  if (dispute.status !== 'OPEN') {
    return { ok: false, error: 'Dispute has already been resolved.', state };
  }
  if (!resolution.trim()) {
    return { ok: false, error: 'Please record a resolution reason.', state };
  }

  const loan = state.loans.find((l) => l.id === dispute.loanId);
  if (!loan) return { ok: false, error: 'Linked loan not found.', state };
  const item = state.items.find((i) => i.id === loan.itemId);

  const isApproved = decision === 'APPROVE_RETURN';
  const shouldRestore = isApproved && !loan.inventoryRestored;

  const updatedItems: Item[] = shouldRestore
    ? state.items.map((i) =>
        i.id === loan.itemId
          ? { ...i, availableQty: Math.min(i.totalQty, i.availableQty + loan.quantity) }
          : i,
      )
    : state.items;

  const rejectedNextStatus: LoanStatus =
    new Date(nowIso).getTime() > new Date(loan.dueDate).getTime() ? 'OVERDUE' : 'ACTIVE';
  const nextLoanStatus: LoanStatus = isApproved ? 'RETURNED' : rejectedNextStatus;

  const updatedLoans = state.loans.map((l) => {
    if (l.id !== loan.id) return l;
    return {
      ...l,
      status: nextLoanStatus,
      verifiedAt: isApproved ? nowIso : l.verifiedAt,
      inventoryRestored: isApproved ? true : l.inventoryRestored,
      auditTrail: [
        ...l.auditTrail,
        makeAuditEntry(
          l.id,
          nowIso,
          admin.id,
          admin.name,
          isApproved ? 'ADMIN_APPROVED_RETURN' : 'ADMIN_REJECTED_CLAIM',
          l.status,
          nextLoanStatus,
          `Admin resolution: ${resolution.trim()}`,
        ),
      ],
    };
  });

  const updatedDisputes = state.disputes.map((d) =>
    d.id === dispute.id
      ? {
          ...d,
          status: isApproved
            ? ('RESOLVED_APPROVED' as const)
            : ('RESOLVED_REJECTED' as const),
          resolution: resolution.trim(),
          resolvedBy: admin.id,
          resolvedAt: nowIso,
        }
      : d,
  );

  const borrowerNotif = makeNotification(
    loan.borrowerId,
    isApproved ? 'RETURN_CONFIRMED' : 'DISPUTE_UPDATE',
    isApproved ? 'Dispute resolved — Return approved' : 'Dispute resolved — Claim rejected',
    `Admin ${admin.name} ${isApproved ? 'approved the return' : 'rejected the return claim'} for "${item?.title ?? 'item'}": ${resolution.trim()}`,
    loan.id,
    'borrowing',
    nowIso,
  );

  const ownerNotif = makeNotification(
    loan.ownerId,
    isApproved ? 'RETURN_CONFIRMED' : 'DISPUTE_UPDATE',
    isApproved ? 'Dispute resolved — Return approved' : 'Dispute resolved — Claim rejected',
    `Admin ${admin.name} ${isApproved ? 'approved the return and restored inventory' : 'rejected the return claim'} for "${item?.title ?? 'item'}": ${resolution.trim()}`,
    loan.id,
    'lending',
    nowIso,
  );

  return {
    ok: true,
    state: {
      ...state,
      items: updatedItems,
      loans: updatedLoans,
      disputes: updatedDisputes,
      notifications: [borrowerNotif, ownerNotif, ...state.notifications],
    },
  };
}

/**
 * Feature 2 Req 5: Only the borrower and owner associated with a transaction can access its conversation.
 */
export function canAccessConversation(conversation: Conversation, userId: string): boolean {
  return conversation.borrowerId === userId || conversation.ownerId === userId;
}

export function getAccessibleConversations(
  state: PeerLinkState,
  userId: string,
): Conversation[] {
  return state.conversations
    .filter((c) => canAccessConversation(c, userId))
    .sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
}

export function sendMessage(
  state: PeerLinkState,
  params: { conversationId: string; senderId: string; message: string; nowIso: string },
): ActionResult<{ message: Message }> {
  const { conversationId, senderId, message, nowIso } = params;
  const conv = state.conversations.find((c) => c.id === conversationId);
  if (!conv) return { ok: false, error: 'Conversation not found.', state };
  if (!canAccessConversation(conv, senderId)) {
    return {
      ok: false,
      error: 'Access denied: only the borrower and owner can access this conversation.',
      state,
    };
  }
  if (!message.trim()) {
    return { ok: false, error: 'Message cannot be empty.', state };
  }

  const receiverId = senderId === conv.borrowerId ? conv.ownerId : conv.borrowerId;
  const newMessage: Message = {
    id: nextId('msg'),
    conversationId: conv.id,
    senderId,
    receiverId,
    message: message.trim(),
    createdAt: nowIso,
    isRead: false,
  };

  const senderName = getUserName(state, senderId);
  const item = state.items.find((i) => i.id === conv.itemId);

  const notification = makeNotification(
    receiverId,
    'NEW_MESSAGE',
    `New message from ${senderName}`,
    `Regarding "${item?.title ?? 'item'}": ${message.trim().slice(0, 80)}${message.trim().length > 80 ? '…' : ''}`,
    conv.id,
    'messages',
    nowIso,
  );

  return {
    ok: true,
    data: { message: newMessage },
    state: {
      ...state,
      conversations: state.conversations.map((c) =>
        c.id === conv.id ? { ...c, lastMessageAt: nowIso } : c,
      ),
      messages: [...state.messages, newMessage],
      notifications: [notification, ...state.notifications],
    },
  };
}

export function markConversationRead(
  state: PeerLinkState,
  params: { conversationId: string; userId: string },
): PeerLinkState {
  const conv = state.conversations.find((c) => c.id === params.conversationId);
  if (!conv || !canAccessConversation(conv, params.userId)) return state;

  let changed = false;
  const messages = state.messages.map((m) => {
    if (m.conversationId === conv.id && m.receiverId === params.userId && !m.isRead) {
      changed = true;
      return { ...m, isRead: true };
    }
    return m;
  });

  return changed ? { ...state, messages } : state;
}

export function getUnreadMessageCount(
  state: PeerLinkState,
  userId: string,
  conversationId?: string,
): number {
  const accessibleIds = new Set(
    state.conversations.filter((c) => canAccessConversation(c, userId)).map((c) => c.id),
  );
  return state.messages.filter(
    (m) =>
      accessibleIds.has(m.conversationId) &&
      (!conversationId || m.conversationId === conversationId) &&
      m.receiverId === userId &&
      !m.isRead,
  ).length;
}

export function markNotificationRead(
  state: PeerLinkState,
  notificationId: string,
  userId: string,
): PeerLinkState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === notificationId && n.userId === userId ? { ...n, isRead: true } : n,
    ),
  };
}

export function markAllNotificationsRead(state: PeerLinkState, userId: string): PeerLinkState {
  return {
    ...state,
    notifications: state.notifications.map((n) =>
      n.userId === userId ? { ...n, isRead: true } : n,
    ),
  };
}
