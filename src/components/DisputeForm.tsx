import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, ShieldAlert, X } from 'lucide-react';
import { Item, Loan } from '../types';

interface DisputeFormProps {
  loan: Loan;
  item: Item;
  actorRole: 'borrower' | 'owner';
  onClose: () => void;
  onSubmit: (payload: {
    loanId: string;
    reason: string;
    statement: string;
    evidence?: string;
    evidenceDataUrl?: string;
  }) => { ok: boolean; error?: string };
}

export function DisputeForm({
  loan,
  item,
  actorRole,
  onClose,
  onSubmit,
}: DisputeFormProps) {
  const defaultReason =
    actorRole === 'borrower'
      ? 'I have returned this item, but the owner has not confirmed'
      : 'Reported return could not be verified at handover';

  const [reason, setReason] = useState(defaultReason);
  const [statement, setStatement] = useState('');
  const [evidence, setEvidence] = useState('');
  const [evidenceDataUrl, setEvidenceDataUrl] = useState<string | undefined>(
    loan.evidenceDataUrl,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!evidence.trim()) setEvidence(`Photo uploaded: ${file.name}`);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!reason.trim() || !statement.trim()) {
      setError('Please enter both the dispute reason and your detailed statement.');
      return;
    }

    const res = onSubmit({
      loanId: loan.id,
      reason: reason.trim(),
      statement: statement.trim(),
      evidence: evidence.trim() || undefined,
      evidenceDataUrl,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not submit dispute.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dispute-form-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="dispute-form-title" className="text-lg font-semibold text-slate-900">
                Open Return Dispute
              </h2>
              <p className="text-xs text-slate-500">
                {item.title} · Escalated to Campus Trust Admin
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispute form"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="dispute-reason" className="block text-sm font-medium text-slate-800 mb-1.5">
              Dispute reason
            </label>
            <input
              id="dispute-reason"
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="dispute-statement"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              {actorRole === 'borrower' ? 'Your borrower statement' : 'Your owner statement'}
            </label>
            <textarea
              id="dispute-statement"
              rows={3}
              required
              placeholder="Describe exact handover time, campus location, witnesses or staff desk details..."
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="dispute-evidence-notes"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Supporting evidence notes or receipt reference (optional)
            </label>
            <input
              id="dispute-evidence-notes"
              type="text"
              placeholder="e.g., Library front-desk sign-in #441 or chat confirmation"
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="dispute-evidence-file"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Attach photo evidence (optional)
            </label>
            <label
              htmlFor="dispute-evidence-file"
              className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100"
            >
              <Camera className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{evidenceDataUrl ? 'Replace attached photo' : 'Upload evidence photo'}</span>
            </label>
            <input
              id="dispute-evidence-file"
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-red-700 rounded-lg hover:bg-red-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
            >
              Submit Dispute to Admin
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
