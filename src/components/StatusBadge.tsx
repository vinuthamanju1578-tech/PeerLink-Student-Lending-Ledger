import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  PackageCheck,
  ShieldAlert,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { LoanStatus } from '../types';

interface StatusBadgeProps {
  status: LoanStatus;
  compact?: boolean;
}

const STATUS_CONFIG: Record<
  LoanStatus,
  { label: string; classes: string; Icon: typeof Clock }
> = {
  ACTIVE: {
    label: 'ACTIVE',
    classes: 'bg-blue-50 text-blue-800 border-blue-200',
    Icon: Clock,
  },
  RETURN_REPORTED: {
    label: 'RETURN_REPORTED',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Undo2,
  },
  AWAITING_VERIFICATION: {
    label: 'AWAITING_VERIFICATION',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    Icon: Clock,
  },
  DISPUTED: {
    label: 'DISPUTED',
    classes: 'bg-red-50 text-red-800 border-red-200',
    Icon: ShieldAlert,
  },
  RETURNED: {
    label: 'RETURNED',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: PackageCheck,
  },
  RETURN_VERIFIED: {
    label: 'RETURN_VERIFIED',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    Icon: ShieldCheck,
  },
  OVERDUE: {
    label: 'OVERDUE',
    classes: 'bg-red-50 text-red-900 border-red-300',
    Icon: AlertTriangle,
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? {
    label: status,
    classes: 'bg-slate-100 text-slate-800 border-slate-200',
    Icon: CheckCircle2,
  };
  const { Icon } = cfg;

  return (
    <span
      data-testid={`status-badge-${status}`}
      className={`inline-flex items-center gap-1.5 border rounded-md font-mono font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      } ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
