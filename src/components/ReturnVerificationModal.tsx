import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, MapPin, X } from 'lucide-react';
import { Item, Loan, User } from '../types';
import { toLocalDateTimeInputValue } from '../utils/formatters';

interface ReturnVerificationModalProps {
  loan: Loan;
  item: Item;
  owner: User;
  onClose: () => void;
  onSubmit: (payload: {
    loanId: string;
    reportedReturnAt: string;
    handoverLocation: string;
    returnNotes: string;
    evidenceDataUrl?: string;
    evidenceLabel?: string;
    otpTtlMinutes: number;
  }) => { ok: boolean; error?: string };
}

export function ReturnVerificationModal({
  loan,
  item,
  owner,
  onClose,
  onSubmit,
}: ReturnVerificationModalProps) {
  const [reportedReturnAt, setReportedReturnAt] = useState(() =>
    toLocalDateTimeInputValue(new Date()),
  );
  const [handoverLocation, setHandoverLocation] = useState(item.locationHint || '');
  const [returnNotes, setReturnNotes] = useState('');
  const [evidenceLabel, setEvidenceLabel] = useState('');
  const [evidenceDataUrl, setEvidenceDataUrl] = useState<string | undefined>(undefined);
  const [otpTtlMinutes, setOtpTtlMinutes] = useState<number>(30);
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
    setEvidenceLabel(file.name);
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
    if (!reportedReturnAt.trim()) {
      setError('Please enter the actual return date and time.');
      return;
    }
    if (!handoverLocation.trim()) {
      setError('Please specify the physical handover location.');
      return;
    }

    const isoReturn = new Date(reportedReturnAt).toISOString();
    const res = onSubmit({
      loanId: loan.id,
      reportedReturnAt: Number.isNaN(new Date(reportedReturnAt).getTime())
        ? reportedReturnAt
        : isoReturn,
      handoverLocation: handoverLocation.trim(),
      returnNotes: returnNotes.trim(),
      evidenceDataUrl,
      evidenceLabel: evidenceLabel.trim() || undefined,
      otpTtlMinutes,
    });

    if (!res.ok) {
      setError(res.error ?? 'Could not initiate return.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="return-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="return-modal-title" className="text-lg font-semibold text-slate-900">
              Initiate Item Return
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {item.title} · Owner: {owner.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close return form"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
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
            <label
              htmlFor="return-datetime"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Actual return date &amp; time
            </label>
            <input
              id="return-datetime"
              type="datetime-local"
              required
              value={reportedReturnAt}
              onChange={(e) => setReportedReturnAt(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div>
            <label
              htmlFor="handover-location"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Physical handover location
            </label>
            <div className="relative">
              <MapPin
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="handover-location"
                type="text"
                required
                placeholder="e.g., Main Library Atrium Desk"
                value={handoverLocation}
                onChange={(e) => setHandoverLocation(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="return-notes" className="block text-sm font-medium text-slate-800 mb-1.5">
              Return notes (optional)
            </label>
            <textarea
              id="return-notes"
              rows={2}
              placeholder="Condition notes, accessories checked, or desk clerk details..."
              value={returnNotes}
              onChange={(e) => setReturnNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="return-evidence-file"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Photo evidence (optional)
              </label>
              <label
                htmlFor="return-evidence-file"
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-100"
              >
                <Camera className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span className="truncate">{evidenceLabel || 'Upload handover photo'}</span>
              </label>
              <input
                id="return-evidence-file"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            <div>
              <label htmlFor="otp-ttl" className="block text-sm font-medium text-slate-800 mb-1.5">
                OTP validity window
              </label>
              <select
                id="otp-ttl"
                value={otpTtlMinutes}
                onChange={(e) => setOtpTtlMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value={30}>30 minutes (Standard)</option>
                <option value={120}>2 hours</option>
                <option value={-5}>Expired immediately (Demo test)</option>
              </select>
            </div>
          </div>

          {evidenceDataUrl && (
            <div className="border border-slate-200 rounded-lg p-2 bg-slate-50 flex items-center gap-3">
              <img
                src={evidenceDataUrl}
                alt="Handover photo preview"
                className="w-16 h-12 object-cover rounded border border-slate-200"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 truncate">{evidenceLabel}</p>
                <p className="text-[11px] text-slate-500">Attached to return verification record</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEvidenceDataUrl(undefined);
                  setEvidenceLabel('');
                }}
                className="text-xs text-slate-500 hover:text-red-700 px-2 py-1"
              >
                Remove
              </button>
            </div>
          )}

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
              className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              Generate 6-Digit Return OTP
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
