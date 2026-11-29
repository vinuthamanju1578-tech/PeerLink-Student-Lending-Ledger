import { useState } from 'react';
import { Check, Copy, KeyRound, MessageSquare, ShieldAlert, Undo2 } from 'lucide-react';
import { BorrowerOtpVault, Loan, PeerLinkState, User } from '../types';
import { formatDateTime } from '../utils/formatters';
import { DisputeDetails } from './DisputeDetails';
import { DisputeForm } from './DisputeForm';
import { ReturnStatusTracker } from './ReturnStatusTracker';
import { ReturnVerificationModal } from './ReturnVerificationModal';
import { StatusBadge } from './StatusBadge';

interface MyBorrowingPageProps {
  state: PeerLinkState;
  currentUser: User;
  otpVault: BorrowerOtpVault;
  onInitiateReturn: (payload: {
    loanId: string;
    reportedReturnAt: string;
    handoverLocation: string;
    returnNotes: string;
    evidenceDataUrl?: string;
    evidenceLabel?: string;
    otpTtlMinutes: number;
  }) => { ok: boolean; error?: string };
  onRaiseDispute: (payload: {
    loanId: string;
    reason: string;
    statement: string;
    evidence?: string;
    evidenceDataUrl?: string;
  }) => { ok: boolean; error?: string };
  onSubmitDisputeResponse: (payload: {
    disputeId: string;
    responseText: string;
    evidence?: string;
  }) => { ok: boolean; error?: string };
  onOpenConversation: (conversationId: string) => void;
}

export function MyBorrowingPage({
  state,
  currentUser,
  otpVault,
  onInitiateReturn,
  onRaiseDispute,
  onSubmitDisputeResponse,
  onOpenConversation,
}: MyBorrowingPageProps) {
  const [returnTargetLoan, setReturnTargetLoan] = useState<Loan | null>(null);
  const [disputeTargetLoan, setDisputeTargetLoan] = useState<Loan | null>(null);
  const [copiedLoanId, setCopiedLoanId] = useState<string | null>(null);

  const myLoans = state.loans.filter((l) => l.borrowerId === currentUser.id);
  const myPendingRequests = state.requests.filter(
    (r) => r.borrowerId === currentUser.id && r.status !== 'APPROVED',
  );

  const handleCopyOtp = (loanId: string, otp: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(otp).catch(() => undefined);
    }
    setCopiedLoanId(loanId);
    setTimeout(() => setCopiedLoanId(null), 1800);
  };

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Borrowing</h1>
        <p className="text-sm text-slate-600 mt-1">
          Initiate physical returns with a 6-digit handover OTP, track verification progress, or
          escalate unconfirmed returns.
        </p>
      </div>

      {myLoans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm font-medium text-slate-800">No active or past loans</p>
          <p className="text-xs text-slate-500 mt-1">
            Approved borrowing requests from Browse will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {myLoans.map((loan) => {
            const item = state.items.find((i) => i.id === loan.itemId);
            const owner = state.users.find((u) => u.id === loan.ownerId);
            if (!item || !owner) return null;

            const verification = state.verifications.find((v) => v.loanId === loan.id);
            const vaultEntry = otpVault[loan.id];
            const dispute = state.disputes.find((d) => d.loanId === loan.id);
            const conversation = state.conversations.find((c) => c.requestId === loan.requestId);

            const canInitiateReturn =
              loan.status === 'ACTIVE' ||
              loan.status === 'OVERDUE' ||
              (loan.status === 'AWAITING_VERIFICATION' &&
                (verification?.status === 'EXPIRED' || verification?.status === 'LOCKED'));

            const canDispute =
              (loan.status === 'AWAITING_VERIFICATION' || loan.status === 'RETURN_REPORTED') &&
              !dispute;

            return (
              <article
                key={loan.id}
                data-testid={`borrow-loan-card-${loan.id}`}
                className="bg-white border border-slate-200 rounded-xl p-6"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-15 object-cover rounded-lg border border-slate-200 shrink-0 bg-slate-100"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                        <StatusBadge status={loan.status} />
                        {loan.verifiedAt && loan.status === 'RETURNED' && (
                          <StatusBadge status="RETURN_VERIFIED" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        Owner: <strong className="text-slate-800">{owner.name}</strong> · Qty{' '}
                        <span className="font-mono tabular-nums">{loan.quantity}</span> · Pickup:{' '}
                        {item.locationHint}
                      </p>
                      {loan.returnNotes && (
                        <p className="text-xs text-slate-600 mt-1.5">
                          Return note: {loan.returnNotes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {conversation && (
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conversation.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Message Owner</span>
                      </button>
                    )}

                    {canInitiateReturn && (
                      <button
                        type="button"
                        onClick={() => setReturnTargetLoan(loan)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                      >
                        <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {loan.status === 'AWAITING_VERIFICATION'
                            ? 'Regenerate Return OTP'
                            : 'Initiate Return'}
                        </span>
                      </button>
                    )}

                    {canDispute && (
                      <button
                        type="button"
                        onClick={() => setDisputeTargetLoan(loan)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 whitespace-nowrap"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>I have returned this item, but the owner has not confirmed</span>
                      </button>
                    )}
                  </div>
                </div>

                {loan.status === 'AWAITING_VERIFICATION' && verification && (
                  <div className="mt-4 p-4 rounded-lg bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <KeyRound
                        className="w-5 h-5 text-amber-800 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-semibold text-amber-950">
                          Share this 6-digit Return OTP with {owner.name} during physical handover
                        </p>
                        <p className="text-xs text-amber-900 mt-0.5">
                          Status: <span className="font-mono">{verification.status}</span> · Expires{' '}
                          <span className="font-mono tabular-nums">
                            {formatDateTime(verification.expiresAt)}
                          </span>{' '}
                          · Attempts:{' '}
                          <span className="font-mono tabular-nums">
                            {verification.attempts}/{verification.maxAttempts}
                          </span>
                        </p>
                        <p className="text-[11px] text-amber-800 mt-1">
                          Your original due date is preserved and this loan will not be marked
                          overdue while awaiting owner confirmation.
                        </p>
                      </div>
                    </div>

                    {vaultEntry && (
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          data-testid={`borrower-otp-${loan.id}`}
                          className="px-3.5 py-2 bg-white border border-amber-300 rounded-lg font-mono text-lg font-bold tracking-widest text-slate-900 tabular-nums"
                        >
                          {vaultEntry.otp}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyOtp(loan.id, vaultEntry.otp)}
                          aria-label={`Copy OTP for ${item.title}`}
                          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                        >
                          {copiedLoanId === loan.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {dispute && (
                  <div className="mt-4">
                    <DisputeDetails
                      dispute={dispute}
                      loan={loan}
                      item={item}
                      borrower={currentUser}
                      owner={owner}
                      currentUser={currentUser}
                      resolvedByUser={
                        dispute.resolvedBy
                          ? state.users.find((u) => u.id === dispute.resolvedBy)
                          : undefined
                      }
                      onSubmitResponse={onSubmitDisputeResponse}
                    />
                  </div>
                )}

                {!dispute && <ReturnStatusTracker loan={loan} />}
              </article>
            );
          })}
        </div>
      )}

      {myPendingRequests.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Pending &amp; Past Requests</h2>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {myPendingRequests.map((req) => {
              const item = state.items.find((i) => i.id === req.itemId);
              const owner = state.users.find((u) => u.id === req.ownerId);
              const conv = state.conversations.find((c) => c.requestId === req.id);
              return (
                <div
                  key={req.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{item?.title ?? 'Item'}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Owner: {owner?.name} · Requested due{' '}
                      <span className="font-mono tabular-nums">
                        {formatDateTime(req.requestedDueDate)}
                      </span>{' '}
                      · {req.purpose}
                    </p>
                    {req.rejectionReason && (
                      <p className="text-xs text-red-700 mt-1">
                        Decline reason: {req.rejectionReason}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-md border font-mono text-xs ${
                        req.status === 'PENDING'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-red-50 text-red-800 border-red-200'
                      }`}
                    >
                      {req.status}
                    </span>
                    {conv && (
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Chat
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {returnTargetLoan && (
        <ReturnVerificationModal
          loan={returnTargetLoan}
          item={state.items.find((i) => i.id === returnTargetLoan.itemId)!}
          owner={state.users.find((u) => u.id === returnTargetLoan.ownerId)!}
          onClose={() => setReturnTargetLoan(null)}
          onSubmit={onInitiateReturn}
        />
      )}

      {disputeTargetLoan && (
        <DisputeForm
          loan={disputeTargetLoan}
          item={state.items.find((i) => i.id === disputeTargetLoan.itemId)!}
          actorRole="borrower"
          onClose={() => setDisputeTargetLoan(null)}
          onSubmit={onRaiseDispute}
        />
      )}
    </section>
  );
}
