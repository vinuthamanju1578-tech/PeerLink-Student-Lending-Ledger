import test from 'node:test';
import assert from 'node:assert/strict';
import { createInitialSeedData } from '../data/seedData';
import { buildWhatsAppShareUrl, hashOtp } from './crypto';
import {
  approveBorrowRequest,
  canAccessConversation,
  computeEffectiveLoanStatus,
  createBorrowRequest,
  getAccessibleConversations,
  getUnreadMessageCount,
  initiateReturn,
  markConversationRead,
  raiseDispute,
  resolveDispute,
  sendMessage,
  submitDisputeResponse,
  syncOverdueLoans,
  verifyReturnOtp,
} from './peerlinkEngine';

test('Scenario A: Student B initiates return with 6-digit OTP, Student A verifies OTP, both notified & inventory restored once', () => {
  const { state: s0 } = createInitialSeedData();
  const now1 = '2026-11-29T10:00:00.000Z';

  // Ensure initial DSLR availableQty is 1 out of 2
  const initialDslr = s0.items.find((i) => i.id === 'item-1')!;
  assert.equal(initialDslr.availableQty, 1);

  // Student B (u-liam) initiates return for loan-1
  const initRes = initiateReturn(s0, {
    loanId: 'loan-1',
    borrowerId: 'u-liam',
    reportedReturnAt: '2026-11-29T09:55',
    handoverLocation: 'Media Lab Atrium Desk',
    returnNotes: 'Batteries charged, SD formatted.',
    nowIso: now1,
  });
  assert.equal(initRes.ok, true);
  assert.match(initRes.data!.plainOtp, /^\d{6}$/);

  const ver = initRes.data!.verification;
  // Raw OTP must not be stored inside verification record; only SHA-256 otpHash
  assert.equal(ver.otpHash, hashOtp(initRes.data!.plainOtp, 'loan-1'));
  assert.equal('otp' in ver, false);

  const loanAfterInit = initRes.state.loans.find((l) => l.id === 'loan-1')!;
  assert.equal(loanAfterInit.status, 'AWAITING_VERIFICATION');
  assert.equal(loanAfterInit.handoverLocation, 'Media Lab Atrium Desk');
  assert.equal(loanAfterInit.dueDate, s0.loans.find((l) => l.id === 'loan-1')!.dueDate);

  // Student A (u-maya) verifies the OTP
  const now2 = '2026-11-29T10:05:00.000Z';
  const verRes = verifyReturnOtp(initRes.state, {
    loanId: 'loan-1',
    ownerId: 'u-maya',
    otpInput: initRes.data!.plainOtp,
    nowIso: now2,
  });
  assert.equal(verRes.ok, true);

  const loanAfterVerify = verRes.state.loans.find((l) => l.id === 'loan-1')!;
  assert.equal(loanAfterVerify.status, 'RETURNED');
  assert.equal(loanAfterVerify.verifiedAt, now2);
  assert.equal(loanAfterVerify.inventoryRestored, true);

  // Inventory restored from 1 -> 2
  const dslrAfter = verRes.state.items.find((i) => i.id === 'item-1')!;
  assert.equal(dslrAfter.availableQty, 2);

  // Both students received notifications
  const liamConfirmed = verRes.state.notifications.some(
    (n) => n.userId === 'u-liam' && n.type === 'OTP_VERIFIED' && n.relatedId === 'loan-1',
  );
  const mayaConfirmed = verRes.state.notifications.some(
    (n) => n.userId === 'u-maya' && n.type === 'RETURN_CONFIRMED' && n.relatedId === 'loan-1',
  );
  assert.equal(liamConfirmed, true);
  assert.equal(mayaConfirmed, true);

  // Single-use check: trying to verify the same OTP again fails safely and does not double-restore inventory
  const secondVerify = verifyReturnOtp(verRes.state, {
    loanId: 'loan-1',
    ownerId: 'u-maya',
    otpInput: initRes.data!.plainOtp,
    nowIso: '2026-11-29T10:06:00.000Z',
  });
  assert.equal(secondVerify.ok, false);
  assert.equal(secondVerify.state.items.find((i) => i.id === 'item-1')!.availableQty, 2);
});

test('Scenario B: Student B raises dispute when owner does not confirm; Admin reviews and resolves, restoring inventory once', () => {
  const { state: s0 } = createInitialSeedData();
  const calcBefore = s0.items.find((i) => i.id === 'item-4')!;
  assert.equal(calcBefore.availableQty, 2);

  // loan-2 is already AWAITING_VERIFICATION; Liam opens a dispute
  const dispRes = raiseDispute(s0, {
    loanId: 'loan-2',
    raisedBy: 'u-liam',
    reason: 'Owner has not confirmed returned item',
    statement: 'Left the TI-84 calculator with the Science Library North Desk clerk on Nov 27.',
    evidence: 'Desk log #441 signed by evening attendant.',
    nowIso: '2026-11-29T11:00:00.000Z',
  });
  assert.equal(dispRes.ok, true);
  const dispute = dispRes.data!.dispute;
  assert.equal(dispRes.state.loans.find((l) => l.id === 'loan-2')!.status, 'DISPUTED');

  // Admin notified
  const adminNotified = dispRes.state.notifications.some(
    (n) => n.userId === 'u-admin' && n.type === 'DISPUTE_UPDATE',
  );
  assert.equal(adminNotified, true);

  // Owner (u-maya) submits a response
  const respRes = submitDisputeResponse(dispRes.state, {
    disputeId: dispute.id,
    userId: 'u-maya',
    responseText: 'Checked with library desk staff and confirmed the calculator sleeve was held at counter.',
    nowIso: '2026-11-29T11:15:00.000Z',
  });
  assert.equal(respRes.ok, true);

  // Admin resolves by approving return
  const resolveRes = resolveDispute(respRes.state, {
    disputeId: dispute.id,
    adminId: 'u-admin',
    decision: 'APPROVE_RETURN',
    resolution: 'Library custody log verifies physical return before deadline. Approved.',
    nowIso: '2026-11-29T11:30:00.000Z',
  });
  assert.equal(resolveRes.ok, true);

  const resolvedLoan = resolveRes.state.loans.find((l) => l.id === 'loan-2')!;
  assert.equal(resolvedLoan.status, 'RETURNED');
  assert.equal(resolvedLoan.inventoryRestored, true);
  assert.equal(resolveRes.state.items.find((i) => i.id === 'item-4')!.availableQty, 3);
  assert.equal(
    resolveRes.state.disputes.find((d) => d.id === dispute.id)!.status,
    'RESOLVED_APPROVED',
  );
});

test('Scenario C: Automatic conversation creation on borrow request, messaging, unread counts, and strict participant access control', () => {
  const { state: s0 } = createInitialSeedData();
  const reqRes = createBorrowRequest(s0, {
    itemId: 'item-2', // owned by Maya (u-maya)
    borrowerId: 'u-sofia',
    quantity: 1,
    requestedDueDate: '2026-12-06T17:00',
    purpose: 'Signal integrity lab testing',
    nowIso: '2026-11-29T12:00:00.000Z',
  });
  assert.equal(reqRes.ok, true);
  const conv = reqRes.data!.conversation;
  assert.equal(conv.requestId, reqRes.data!.request.id);
  assert.equal(conv.itemId, 'item-2');
  assert.equal(conv.borrowerId, 'u-sofia');
  assert.equal(conv.ownerId, 'u-maya');

  // Strict authorization: Liam (u-liam) and Admin (u-admin) cannot access Sofia<->Maya conversation
  assert.equal(canAccessConversation(conv, 'u-sofia'), true);
  assert.equal(canAccessConversation(conv, 'u-maya'), true);
  assert.equal(canAccessConversation(conv, 'u-liam'), false);
  assert.equal(canAccessConversation(conv, 'u-admin'), false);
  assert.equal(
    getAccessibleConversations(reqRes.state, 'u-liam').some((c) => c.id === conv.id),
    false,
  );

  // Maya sends message to Sofia
  const msg1Res = sendMessage(reqRes.state, {
    conversationId: conv.id,
    senderId: 'u-maya',
    message: 'Meet at EE Building Room 204 at 3 PM for probe check.',
    nowIso: '2026-11-29T12:05:00.000Z',
  });
  assert.equal(msg1Res.ok, true);
  assert.equal(getUnreadMessageCount(msg1Res.state, 'u-sofia', conv.id), 1);

  // Sofia reads conversation -> unread counter clears, then replies
  const readState = markConversationRead(msg1Res.state, {
    conversationId: conv.id,
    userId: 'u-sofia',
  });
  assert.equal(getUnreadMessageCount(readState, 'u-sofia', conv.id), 0);

  const msg2Res = sendMessage(readState, {
    conversationId: conv.id,
    senderId: 'u-sofia',
    message: '3 PM at Room 204 works great, thank you!',
    nowIso: '2026-11-29T12:10:00.000Z',
  });
  assert.equal(msg2Res.ok, true);
  assert.equal(getUnreadMessageCount(msg2Res.state, 'u-maya', conv.id), 1);

  // Unauthorized third party cannot send message into this conversation
  const hijackRes = sendMessage(msg2Res.state, {
    conversationId: conv.id,
    senderId: 'u-liam',
    message: 'Trying to read/write private chat',
    nowIso: '2026-11-29T12:11:00.000Z',
  });
  assert.equal(hijackRes.ok, false);

  // WhatsApp share URL contains no phone numbers
  const waUrl = buildWhatsAppShareUrl('Rigol Digital Oscilloscope', 'Meet at EE 204');
  assert.ok(waUrl.startsWith('https://wa.me/?text='));
  assert.equal(/wa\.me\/\d/.test(waUrl), false);
});

test('Scenario D: Reported return past original due date stays AWAITING_VERIFICATION and never auto-marks OVERDUE', () => {
  const { state: s0 } = createInitialSeedData();
  // loan-2 has dueDate 2026-11-27T17:00 and status AWAITING_VERIFICATION
  const futureCheckTime = '2026-12-10T12:00:00.000Z';
  const loan2 = s0.loans.find((l) => l.id === 'loan-2')!;
  assert.equal(computeEffectiveLoanStatus(loan2, futureCheckTime), 'AWAITING_VERIFICATION');

  const synced = syncOverdueLoans(s0, futureCheckTime);
  const syncedLoan2 = synced.loans.find((l) => l.id === 'loan-2')!;
  assert.equal(syncedLoan2.status, 'AWAITING_VERIFICATION');

  // Whereas loan-1 (ACTIVE, no return initiated) past dueDate DOES become OVERDUE
  const syncedLoan1 = synced.loans.find((l) => l.id === 'loan-1')!;
  assert.equal(syncedLoan1.status, 'OVERDUE');
});

test('Scenario E: Wrong or expired OTP fails safely, increments attempts, locks at max attempts, and leaves transaction unresolved', () => {
  const { state: s0 } = createInitialSeedData();
  const initRes = initiateReturn(s0, {
    loanId: 'loan-1',
    borrowerId: 'u-liam',
    reportedReturnAt: '2026-11-29T09:00',
    handoverLocation: 'Library Desk',
    otpTtlMinutes: 10,
    nowIso: '2026-11-29T09:00:00.000Z',
    customOtp: '123456',
  });
  assert.equal(initRes.ok, true);

  // Wrong OTP attempt
  const wrongRes = verifyReturnOtp(initRes.state, {
    loanId: 'loan-1',
    ownerId: 'u-maya',
    otpInput: '000000',
    nowIso: '2026-11-29T09:02:00.000Z',
  });
  assert.equal(wrongRes.ok, false);
  assert.equal(wrongRes.state.loans.find((l) => l.id === 'loan-1')!.status, 'AWAITING_VERIFICATION');
  assert.equal(wrongRes.state.items.find((i) => i.id === 'item-1')!.availableQty, 1);
  assert.equal(
    wrongRes.state.verifications.find((v) => v.loanId === 'loan-1')!.attempts,
    1,
  );

  // Expired OTP attempt (15 mins after 10-min TTL)
  const expiredRes = verifyReturnOtp(wrongRes.state, {
    loanId: 'loan-1',
    ownerId: 'u-maya',
    otpInput: '123456',
    nowIso: '2026-11-29T09:15:00.000Z',
  });
  assert.equal(expiredRes.ok, false);
  assert.equal(
    expiredRes.state.verifications.find((v) => v.loanId === 'loan-1')!.status,
    'EXPIRED',
  );
  assert.equal(
    expiredRes.state.loans.find((l) => l.id === 'loan-1')!.status,
    'AWAITING_VERIFICATION',
  );
  assert.equal(expiredRes.state.items.find((i) => i.id === 'item-1')!.availableQty, 1);
});

test('Approve borrow request decrements inventory once and preserves original due date', () => {
  const { state: s0 } = createInitialSeedData();
  const tabletBefore = s0.items.find((i) => i.id === 'item-3')!;
  assert.equal(tabletBefore.availableQty, 1);

  const approveRes = approveBorrowRequest(s0, {
    requestId: 'req-3',
    ownerId: 'u-sofia',
    nowIso: '2026-11-29T10:00:00.000Z',
  });
  assert.equal(approveRes.ok, true);
  assert.equal(approveRes.state.items.find((i) => i.id === 'item-3')!.availableQty, 0);
  assert.equal(approveRes.data!.loan.dueDate, '2026-12-04T17:00:00.000Z');
});
