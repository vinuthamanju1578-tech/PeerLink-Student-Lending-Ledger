import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, ShieldAlert } from 'lucide-react';
import { Loan } from '../types';
import { formatDateTime } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface ReturnStatusTrackerProps {
  loan: Loan;
  showAuditTrailByDefault?: boolean;
  showStatusBadge?: boolean;
}

export function ReturnStatusTracker({
  loan,
  showAuditTrailByDefault = false,
  showStatusBadge = false,
}: ReturnStatusTrackerProps) {
  const [showAudit, setShowAudit] = useState(showAuditTrailByDefault);

  const isDisputed = loan.status === 'DISPUTED';
  const isReturned = loan.status === 'RETURNED' || loan.status === 'RETURN_VERIFIED';
  const isReported =
    loan.status === 'RETURN_REPORTED' ||
    loan.status === 'AWAITING_VERIFICATION' ||
    isDisputed ||
    isReturned;

  const steps = [
    {
      key: 'active',
      label: 'Loan Active',
      detail: `Started ${formatDateTime(loan.startDate)}`,
      completed: true,
      current: loan.status === 'ACTIVE' || loan.status === 'OVERDUE',
      alert: loan.status === 'OVERDUE',
    },
    {
      key: 'reported',
      label: 'Return Reported',
      detail: loan.reportedReturnAt
        ? `Reported ${formatDateTime(loan.reportedReturnAt)}`
        : 'Awaiting borrower handover',
      completed: isReported,
      current: loan.status === 'RETURN_REPORTED',
      alert: false,
    },
    {
      key: 'verification',
      label: isDisputed ? 'Dispute Under Review' : 'Awaiting Verification',
      detail: isDisputed
        ? 'Escalated to Campus Trust Admin'
        : loan.verifiedAt
          ? `Verified ${formatDateTime(loan.verifiedAt)}`
          : 'Owner OTP confirmation pending',
      completed: isReturned,
      current: loan.status === 'AWAITING_VERIFICATION' || isDisputed,
      alert: isDisputed,
    },
    {
      key: 'returned',
      label: 'Returned & Restored',
      detail: isReturned
        ? `Completed ${formatDateTime(loan.verifiedAt)}`
        : 'Inventory restored upon verification',
      completed: isReturned,
      current: isReturned,
      alert: false,
    },
  ];

  return (
    <div className="mt-4 pt-4 border-t border-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
          <span>
            Original due date:{' '}
            <strong className="font-mono tabular-nums text-slate-900">
              {formatDateTime(loan.dueDate)}
            </strong>
          </span>
          {loan.reportedReturnAt && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                Reported return:{' '}
                <strong className="font-mono tabular-nums text-slate-900">
                  {formatDateTime(loan.reportedReturnAt)}
                </strong>
              </span>
            </>
          )}
          {loan.handoverLocation && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                Handover: <strong className="text-slate-800">{loan.handoverLocation}</strong>
              </span>
            </>
          )}
        </div>
        {showStatusBadge && (
          <div className="flex items-center gap-2">
            <StatusBadge status={loan.status} compact />
          </div>
        )}
      </div>

      <ol className="grid grid-cols-1 sm:grid-cols-4 gap-3" aria-label="Return verification progress">
        {steps.map((step, idx) => {
          const ringClass = step.alert
            ? 'border-red-500 bg-red-50 text-red-700'
            : step.completed
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : step.current
                ? 'border-blue-600 bg-blue-50 text-blue-700'
                : 'border-slate-300 bg-white text-slate-400';

          return (
            <li key={step.key} className="flex items-start gap-2.5">
              <span
                className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-mono shrink-0 mt-0.5 ${ringClass}`}
                aria-hidden="true"
              >
                {step.alert ? (
                  <ShieldAlert className="w-3.5 h-3.5" />
                ) : step.completed ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  idx + 1
                )}
              </span>
              <div className="min-w-0">
                <p
                  className={`text-xs font-semibold ${
                    step.alert
                      ? 'text-red-800'
                      : step.completed || step.current
                        ? 'text-slate-900'
                        : 'text-slate-500'
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[11px] text-slate-500 leading-snug mt-0.5">{step.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowAudit((v) => !v)}
          aria-expanded={showAudit}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {showAudit ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span>Audit Trail ({loan.auditTrail.length} events)</span>
        </button>

        {showAudit && (
          <div className="mt-2.5 rounded-lg bg-slate-50 divide-y divide-slate-200/80">
            {loan.auditTrail.map((entry) => (
              <div
                key={entry.id}
                className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{entry.actorName}</span>
                  <span className="mx-1.5 text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono text-[11px] text-slate-700">
                    {entry.fromStatus ? `${entry.fromStatus} -> ` : ''}
                    {entry.toStatus}
                  </span>
                  <p className="text-slate-600 mt-0.5">{entry.note}</p>
                </div>
                <time
                  dateTime={entry.timestamp}
                  className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0"
                >
                  {formatDateTime(entry.timestamp)}
                </time>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
