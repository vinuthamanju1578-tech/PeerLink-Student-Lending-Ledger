import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { PeerLinkState, User } from '../types';
import { DisputeDetails } from './DisputeDetails';

interface AdminDisputesPageProps {
  state: PeerLinkState;
  currentUser: User;
  onSwitchToAdmin: () => void;
  onSubmitResponse: (payload: {
    disputeId: string;
    responseText: string;
    evidence?: string;
  }) => { ok: boolean; error?: string };
  onResolveDispute: (payload: {
    disputeId: string;
    decision: 'APPROVE_RETURN' | 'REJECT_CLAIM';
    resolution: string;
  }) => { ok: boolean; error?: string };
}

export function AdminDisputesPage({
  state,
  currentUser,
  onSwitchToAdmin,
  onSubmitResponse,
  onResolveDispute,
}: AdminDisputesPageProps) {
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'RESOLVED'>('ALL');

  if (currentUser.role !== 'admin') {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-xl mx-auto">
        <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-slate-900">Admin Access Required</h2>
        <p className="text-sm text-slate-600 mt-1.5">
          Dispute resolution actions are restricted to Campus Trust Administrators. Switch to the
          Admin account to review statements, inspect evidence, and resolve open disputes.
        </p>
        <button
          type="button"
          onClick={onSwitchToAdmin}
          className="mt-4 px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
        >
          Switch to Admin Account
        </button>
      </section>
    );
  }

  const openCount = state.disputes.filter((d) => d.status === 'OPEN').length;
  const resolvedCount = state.disputes.length - openCount;

  const filtered = state.disputes.filter((d) => {
    if (filter === 'OPEN') return d.status === 'OPEN';
    if (filter === 'RESOLVED') return d.status !== 'OPEN';
    return true;
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dispute Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Review borrower and owner statements, inspect handover evidence, and finalize disputed
            returns with an auditable resolution reason.
          </p>
        </div>

        <div
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start"
          role="tablist"
          aria-label="Filter disputes"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            onClick={() => setFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All ({state.disputes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'OPEN'}
            onClick={() => setFilter('OPEN')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'OPEN'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Open ({openCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'RESOLVED'}
            onClick={() => setFilter('RESOLVED')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              filter === 'RESOLVED'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Resolved ({resolvedCount})
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <p className="text-sm font-medium text-slate-800">No disputes in this queue</p>
          <p className="text-xs text-slate-500 mt-1">
            Disputes raised by borrowers or owners will appear here for administrative review.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((dispute) => {
            const loan = state.loans.find((l) => l.id === dispute.loanId);
            const item = loan ? state.items.find((i) => i.id === loan.itemId) : undefined;
            const borrower = loan ? state.users.find((u) => u.id === loan.borrowerId) : undefined;
            const owner = loan ? state.users.find((u) => u.id === loan.ownerId) : undefined;
            const resolvedByUser = dispute.resolvedBy
              ? state.users.find((u) => u.id === dispute.resolvedBy)
              : undefined;

            if (!loan || !item || !borrower || !owner) return null;

            return (
              <DisputeDetails
                key={dispute.id}
                dispute={dispute}
                loan={loan}
                item={item}
                borrower={borrower}
                owner={owner}
                currentUser={currentUser}
                resolvedByUser={resolvedByUser}
                onSubmitResponse={onSubmitResponse}
                onResolveDispute={onResolveDispute}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
