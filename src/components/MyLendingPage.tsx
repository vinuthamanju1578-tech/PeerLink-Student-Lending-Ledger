import { useState, type FormEvent } from 'react';
import { Check, KeyRound, MessageSquare, ShieldAlert, X } from 'lucide-react';
import { Loan, PeerLinkState, User } from '../types';
import { formatDateTime } from '../utils/formatters';
import { DisputeDetails } from './DisputeDetails';
import { DisputeForm } from './DisputeForm';
import { ReturnStatusTracker } from './ReturnStatusTracker';
import { StatusBadge } from './StatusBadge';

interface MyLendingPageProps {
  state: PeerLinkState;
  currentUser: User;
  onApproveRequest: (requestId: string) => { ok: boolean; error?: string };
  onRejectRequest: (requestId: string, reason?: string) => { ok: boolean; error?: string };
  onVerifyOtp: (loanId: string, otpInput: string) => { ok: boolean; error?: string };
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

export function MyLendingPage({
  state,
  currentUser,
  onApproveRequest,
  onRejectRequest,
  onVerifyOtp,
  onRaiseDispute,
  onSubmitDisputeResponse,
  onOpenConversation,
}: MyLendingPageProps) {
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpFeedback, setOtpFeedback] = useState<
    Record<string, { type: 'error' | 'ok'; text: string }>
  >({});
  const [disputeTargetLoan, setDisputeTargetLoan] = useState<Loan | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const incomingRequests = state.requests.filter(
    (r) => r.ownerId === currentUser.id && r.status === 'PENDING',
  );
  const lentLoans = state.loans.filter((l) => l.ownerId === currentUser.id);
  const myItems = state.items.filter((i) => i.ownerId === currentUser.id);

  const handleVerifySubmit = (e: FormEvent, loanId: string) => {
    e.preventDefault();
    const entered = otpInputs[loanId] ?? '';
    const res = onVerifyOtp(loanId, entered);
    if (!res.ok) {
      setOtpFeedback((prev) => ({
        ...prev,
        [loanId]: { type: 'error', text: res.error ?? 'OTP verification failed.' },
      }));
      return;
    }
    setOtpInputs((prev) => ({ ...prev, [loanId]: '' }));
    setOtpFeedback((prev) => ({
      ...prev,
      [loanId]: {
        type: 'ok',
        text: 'Return OTP verified! Status updated to RETURNED and available quantity restored.',
      },
    }));
  };

  return (
    <section className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Lending</h1>
        <p className="text-sm text-slate-600 mt-1">
          Approve or decline incoming borrow requests, verify 6-digit return OTPs at physical
          handover, and manage return disputes.
        </p>
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Incoming Borrow Requests ({incomingRequests.length})
        </h2>
        {requestError && (
          <div
            role="alert"
            className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {requestError}
          </div>
        )}
        {incomingRequests.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            No pending borrow requests right now.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {incomingRequests.map((req) => {
              const item = state.items.find((i) => i.id === req.itemId);
              const borrower = state.users.find((u) => u.id === req.borrowerId);
              const conv = state.conversations.find((c) => c.requestId === req.id);
              return (
                <div
                  key={req.id}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item?.title}</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Requested by <strong className="text-slate-900">{borrower?.name}</strong> (
                      {borrower?.department}) · Qty{' '}
                      <span className="font-mono tabular-nums">{req.quantity}</span> · Due{' '}
                      <span className="font-mono tabular-nums">
                        {formatDateTime(req.requestedDueDate)}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 mt-1">Purpose: {req.purpose}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {conv && (
                      <button
                        type="button"
                        onClick={() => onOpenConversation(conv.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const r = onRejectRequest(req.id, 'Item unavailable for requested window');
                        if (!r.ok) setRequestError(r.error ?? 'Could not decline request.');
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRequestError(null);
                        const r = onApproveRequest(req.id);
                        if (!r.ok) setRequestError(r.error ?? 'Could not approve request.');
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Approve Request</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">
          Active &amp; Verification-Pending Lent Items ({lentLoans.length})
        </h2>

        {lentLoans.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-500">
            No items currently lent out.
          </div>
        ) : (
          <div className="space-y-5">
            {lentLoans.map((loan) => {
              const item = state.items.find((i) => i.id === loan.itemId);
              const borrower = state.users.find((u) => u.id === loan.borrowerId);
              if (!item || !borrower) return null;

              const verification = state.verifications.find((v) => v.loanId === loan.id);
              const dispute = state.disputes.find((d) => d.loanId === loan.id);
              const conversation = state.conversations.find((c) => c.requestId === loan.requestId);
              const fb = otpFeedback[loan.id];

              const showOtpVerifier =
                loan.status === 'AWAITING_VERIFICATION' || loan.status === 'RETURN_REPORTED';

              return (
                <article
                  key={loan.id}
                  data-testid={`lend-loan-card-${loan.id}`}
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
                          <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
                          <StatusBadge status={loan.status} />
                          {loan.verifiedAt && loan.status === 'RETURNED' && (
                            <StatusBadge status="RETURN_VERIFIED" />
                          )}
                        </div>
                        <p className="text-xs text-slate-600 mt-1">
                          Borrower: <strong className="text-slate-800">{borrower.name}</strong> ·
                          Qty <span className="font-mono tabular-nums">{loan.quantity}</span> ·
                          Available stock:{' '}
                          <span className="font-mono tabular-nums">
                            {item.availableQty}/{item.totalQty}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {conversation && (
                        <button
                          type="button"
                          onClick={() => onOpenConversation(conversation.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Message Borrower</span>
                        </button>
                      )}
                      {showOtpVerifier && !dispute && (
                        <button
                          type="button"
                          onClick={() => setDisputeTargetLoan(loan)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
                        >
                          <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Dispute Return</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {showOtpVerifier && (
                    <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <KeyRound className="w-4 h-4 text-blue-700" aria-hidden="true" />
                          <h4 className="text-sm font-semibold text-slate-900">Verify Return OTP</h4>
                        </div>
                        {verification && (
                          <p className="text-xs text-slate-600 font-mono tabular-nums">
                            Status: {verification.status} · Attempts: {verification.attempts}/
                            {verification.maxAttempts} · Expires{' '}
                            {formatDateTime(verification.expiresAt)}
                          </p>
                        )}
                      </div>

                      <form
                        onSubmit={(e) => handleVerifySubmit(e, loan.id)}
                        className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                      >
                        <label htmlFor={`otp-input-${loan.id}`} className="sr-only">
                          Enter 6-digit return OTP from {borrower.name}
                        </label>
                        <input
                          id={`otp-input-${loan.id}`}
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="Enter 6-digit OTP from borrower"
                          value={otpInputs[loan.id] ?? ''}
                          onChange={(e) =>
                            setOtpInputs((prev) => ({ ...prev, [loan.id]: e.target.value }))
                          }
                          className="sm:w-64 px-3.5 py-2 text-sm font-mono tracking-widest bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="submit"
                          className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
                        >
                          Verify Return OTP
                        </button>
                      </form>

                      {fb && (
                        <p
                          role={fb.type === 'error' ? 'alert' : 'status'}
                          className={`text-xs ${
                            fb.type === 'error' ? 'text-red-700' : 'text-emerald-700'
                          }`}
                        >
                          {fb.text}
                        </p>
                      )}
                    </div>
                  )}

                  {fb && !showOtpVerifier && (
                    <div
                      role="status"
                      className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800"
                    >
                      {fb.text}
                    </div>
                  )}

                  {dispute && (
                    <div className="mt-4">
                      <DisputeDetails
                        dispute={dispute}
                        loan={loan}
                        item={item}
                        borrower={borrower}
                        owner={currentUser}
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
      </div>

      {myItems.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">Your Listed Inventory</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Item</th>
                  <th className="py-2.5 px-4 font-semibold">Location</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Available</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {myItems.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{it.title}</td>
                    <td className="py-2.5 px-4 text-slate-600 text-xs">{it.locationHint}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs">
                      {it.availableQty} / {it.totalQty}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {disputeTargetLoan && (
        <DisputeForm
          loan={disputeTargetLoan}
          item={state.items.find((i) => i.id === disputeTargetLoan.itemId)!}
          actorRole="owner"
          onClose={() => setDisputeTargetLoan(null)}
          onSubmit={onRaiseDispute}
        />
      )}
    </section>
  );
}
