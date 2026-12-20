import type { StatusPermohonan } from '../domain/types';
import { getStatusDisplay, type StatusBadgeColor } from '../domain/statusDisplay';

interface StatusBadgeProps {
  status: StatusPermohonan;
}

const COLOR_CLASSES: Record<StatusBadgeColor, string> = {
  gray: 'bg-slate-100 text-slate-800 border-slate-300',
  red: 'bg-red-100 text-red-900 border-red-300',
  blue: 'bg-blue-100 text-blue-900 border-blue-300',
  yellow: 'bg-amber-100 text-amber-950 border-amber-300',
  purple: 'bg-purple-100 text-purple-900 border-purple-300',
  green: 'bg-emerald-100 text-emerald-900 border-emerald-300',
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const { label, color } = getStatusDisplay(status);

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-md border text-sm font-medium leading-tight whitespace-nowrap ${COLOR_CLASSES[color]}`}
    >
      {label}
    </span>
  );
}
