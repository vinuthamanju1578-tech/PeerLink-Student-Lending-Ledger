import { useState, type FormEvent } from 'react';
import { CheckCircle2, FileText, ShieldAlert, XCircle } from 'lucide-react';
import { Dispute, Item, Loan, User } from '../types';
import { formatDateTime } from '../utils/formatters';
import { ReturnStatusTracker } from './ReturnStatusTracker';

interface DisputeDetailsProps {
  dispute: Dispute;
  loan: Loan;
  item: Item;
  borrower: User;
  owner: User;
  currentUser: User;
  resolvedByUser?: User;
  onSubmitResponse: (payload: {
    disputeId: string;
    responseText: string;
    evidence?: string;
  }) => { ok: boolean; error?: string };
  onResolveDispute?: (payload: {
    disputeId: string;
    decision: 'APPROVE_RETURN' | 'REJECT_CLAIM';
    resolution: string;
  }) => { ok: boolean; error?: string };
}

export function DisputeDetails({
  dispute,
  loan,
  item,
  borrower,
  owner,
  currentUser,
  resolvedByUser,
  onSubmitResponse,
  onResolveDispute,
}: DisputeDetailsProps) {
  const [responseText, setResponseText] = useState('');
  const [responseEvidence, setResponseEvidence] = useState('');
  const [resolutionReason, setResolutionReason] = useState(dispute.resolution || '');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'ok'; text: string } | null>(null);

  const isParticipant =
    currentUser.id === loan.borrowerId || currentUser.id === loan.ownerId;
  const isAdmin = currentUser.role === 'admin';
  const isOpen = dispute.status === 'OPEN';

  const handleResponseSubmit = (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = onSubmitResponse({
      disputeId: dispute.id,
      responseText,
      evidence: responseEvidence || undefined,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error ?? 'Failed to submit statement.' });
      return;
    }
    setResponseText('');
    setResponseEvidence('');
    setFeedback({ type: 'ok', text: 'Statement recorded and parties notified.' });
  };

  const handleDecision = (decision: 'APPROVE_RETURN' | 'REJECT_CLAIM') => {
    if (!onResolveDispute) return;
    setFeedback(null);
    const res = onResolveDispute({
      disputeId: dispute.id,
      decision,
      resolution: resolutionReason,
    });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.error ?? 'Failed to resolve dispute.' });
      return;
    }
    setFeedback({
      type: 'ok',
      text:
        decision === 'APPROVE_RETURN'
          ? 'Return approved. Inventory restored once and both students notified.'
          : 'Return claim rejected. Both students notified.',
    });
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert
              className={`w-4 h-4 shrink-0 ${isOpen ? 'text-red-700' : 'text-emerald-700'}`}
              aria-hidden="true"
            />
            <h3 className="text-base font-semibold text-slate-900">{item.title}</h3>
          </div>
          <p className="text-xs text-slate-600 mt-1">
            Reason: <span className="font-medium text-slate-900">{dispute.reason}</span>
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Borrower: {borrower.name} · Owner: {owner.name} · Opened{' '}
            <span className="font-mono tabular-nums">{formatDateTime(dispute.createdAt)}</span>
          </p>
        </div>

        <span
          className={`inline-flex items-center px-2.5 py-1 rounded-md border text-xs font-mono font-medium ${
            dispute.status === 'OPEN'
              ? 'bg-red-50 text-red-800 border-red-200'
              : dispute.status === 'RESOLVED_APPROVED'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-slate-100 text-slate-800 border-slate-300'
          }`}
        >
          {dispute.status}
        </span>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3 rounded-lg border text-xs ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-lg bg-slate-50">
          <p className="text-xs font-semibold text-slate-800">
            Borrower Statement ({borrower.name})
          </p>
          <p className="text-sm text-slate-700 mt-1.5 whitespace-pre-wrap">
            {dispute.borrowerStatement || 'No borrower statement submitted yet.'}
          </p>
        </div>

        <div className="p-4 rounded-lg bg-slate-50">
          <p className="text-xs font-semibold text-slate-800">Owner Response ({owner.name})</p>
          <p className="text-sm text-slate-700 mt-1.5 whitespace-pre-wrap">
            {dispute.ownerResponse || 'Awaiting owner response.'}
          </p>
        </div>
      </div>

      {(dispute.evidence || dispute.evidenceDataUrl || loan.evidenceDataUrl || loan.evidenceLabel) && (
        <div className="pt-3 border-t border-slate-100 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
            <FileText className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            <span>Submitted Evidence</span>
          </div>
          {dispute.evidence && (
            <p className="text-xs text-slate-700 whitespace-pre-wrap">{dispute.evidence}</p>
          )}
          {loan.evidenceLabel && (
            <p className="text-xs text-slate-600">Return log: {loan.evidenceLabel}</p>
          )}
          {(dispute.evidenceDataUrl || loan.evidenceDataUrl) && (
            <img
              src={dispute.evidenceDataUrl || loan.evidenceDataUrl}
              alt="Submitted return evidence"
              className="mt-2 max-h-48 rounded-lg border border-slate-200 object-contain"
            />
          )}
        </div>
      )}

      {isOpen && isParticipant && (
        <form onSubmit={handleResponseSubmit} className="pt-3 border-t border-slate-100 space-y-3">
          <label
            htmlFor={`response-${dispute.id}`}
            className="block text-xs font-semibold text-slate-800"
          >
            {currentUser.id === loan.ownerId
              ? 'Submit / update owner response'
              : 'Submit / update borrower statement'}
          </label>
          <textarea
            id={`response-${dispute.id}`}
            rows={2}
            placeholder="Add clarification, handover details, or confirmation..."
            value={responseText}
            onChange={(e) => setResponseText(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Additional evidence note"
              placeholder="Optional evidence reference..."
              value={responseEvidence}
              onChange={(e) => setResponseEvidence(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              Save Response
            </button>
          </div>
        </form>
      )}

      {isAdmin && isOpen && onResolveDispute && (
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <label
            htmlFor={`resolution-${dispute.id}`}
            className="block text-sm font-semibold text-slate-900"
          >
            Admin Resolution Decision
          </label>
          <textarea
            id={`resolution-${dispute.id}`}
            rows={2}
            placeholder="Record official resolution reason (required for audit trail)..."
            value={resolutionReason}
            onChange={(e) => setResolutionReason(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleDecision('APPROVE_RETURN')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              <span>Approve Return</span>
            </button>
            <button
              type="button"
              onClick={() => handleDecision('REJECT_CLAIM')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 whitespace-nowrap shrink-0"
            >
              <XCircle className="w-4 h-4" aria-hidden="true" />
              <span>Reject Return Claim</span>
            </button>
          </div>
        </div>
      )}

      {!isOpen && (
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
          <p className="font-semibold text-slate-900">
            Resolution Recorded ({dispute.status === 'RESOLVED_APPROVED' ? 'Return Approved' : 'Claim Rejected'})
          </p>
          <p>{dispute.resolution}</p>
          <p className="text-slate-500">
            Resolved by {resolvedByUser?.name ?? 'Campus Admin'} ·{' '}
            <span className="font-mono tabular-nums">{formatDateTime(dispute.resolvedAt)}</span>
          </p>
        </div>
      )}

      <ReturnStatusTracker loan={loan} showAuditTrailByDefault={isAdmin} />
    </div>
  );
}
