export type UserRole = 'student' | 'admin';

export interface User {
  id: string;
  name: string;
  department: string;
  year: string;
  avatarInitials: string;
  role: UserRole;
}

export interface Item {
  id: string;
  title: string;
  category: string;
  description: string;
  condition: 'New' | 'Like New' | 'Excellent' | 'Good';
  ownerId: string;
  totalQty: number;
  availableQty: number;
  locationHint: string;
  imageUrl: string;
  createdAt: string;
}

export type BorrowRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface BorrowRequest {
  id: string;
  itemId: string;
  borrowerId: string;
  ownerId: string;
  quantity: number;
  requestedDueDate: string;
  purpose: string;
  status: BorrowRequestStatus;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export type LoanStatus =
  | 'ACTIVE'
  | 'RETURN_REPORTED'
  | 'AWAITING_VERIFICATION'
  | 'DISPUTED'
  | 'RETURNED'
  | 'RETURN_VERIFIED'
  | 'OVERDUE';

export interface AuditEntry {
  id: string;
  loanId: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  action: string;
  fromStatus: LoanStatus | 'REQUESTED' | null;
  toStatus: LoanStatus;
  note: string;
}

export interface Loan {
  id: string;
  requestId: string;
  itemId: string;
  borrowerId: string;
  ownerId: string;
  quantity: number;
  startDate: string;
  dueDate: string; // Original due date — never overwritten
  status: LoanStatus;
  reportedReturnAt?: string;
  handoverLocation?: string;
  returnNotes?: string;
  evidenceDataUrl?: string;
  evidenceLabel?: string;
  verifiedAt?: string;
  inventoryRestored: boolean;
  auditTrail: AuditEntry[];
}

export type ReturnVerificationStatus =
  | 'PENDING'
  | 'RETURN_VERIFIED'
  | 'EXPIRED'
  | 'LOCKED';

export interface ReturnVerification {
  id: string;
  loanId: string;
  borrowerId: string;
  ownerId: string;
  otpHash: string;
  expiresAt: string;
  attempts: number;
  maxAttempts: number;
  status: ReturnVerificationStatus;
  reportedAt: string;
  verifiedAt?: string;
}

export type DisputeStatus = 'OPEN' | 'RESOLVED_APPROVED' | 'RESOLVED_REJECTED';

export interface Dispute {
  id: string;
  loanId: string;
  raisedBy: string;
  reason: string;
  borrowerStatement: string;
  ownerResponse: string;
  evidence: string;
  evidenceDataUrl?: string;
  status: DisputeStatus;
  resolution: string;
  resolvedBy?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface Conversation {
  id: string;
  requestId: string;
  itemId: string;
  borrowerId: string;
  ownerId: string;
  createdAt: string;
  lastMessageAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

export type NotificationType =
  | 'BORROW_REQUEST'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED'
  | 'NEW_MESSAGE'
  | 'RETURN_INITIATED'
  | 'OTP_VERIFIED'
  | 'DISPUTE_UPDATE'
  | 'RETURN_CONFIRMED';

export type AppPage = 'browse' | 'borrowing' | 'lending' | 'messages' | 'disputes';

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedId: string;
  relatedPage: AppPage;
  isRead: boolean;
  createdAt: string;
}

export interface PeerLinkState {
  users: User[];
  items: Item[];
  requests: BorrowRequest[];
  loans: Loan[];
  verifications: ReturnVerification[];
  disputes: Dispute[];
  conversations: Conversation[];
  messages: Message[];
  notifications: AppNotification[];
}

export interface BorrowerOtpVaultEntry {
  otp: string;
  expiresAt: string;
  loanId: string;
}

export type BorrowerOtpVault = Record<string, BorrowerOtpVaultEntry>;
