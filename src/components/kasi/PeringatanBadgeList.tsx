import { AlertTriangle } from 'lucide-react';
import type { PeringatanKasi } from '../../domain/kasi';

interface PeringatanBadgeListProps {
  peringatan: PeringatanKasi[];
  compact?: boolean;
}

export function PeringatanBadgeList({
  peringatan,
  compact = false,
}: PeringatanBadgeListProps) {
  if (peringatan.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5" role="status" aria-label="Peringatan otomatis">
      {peringatan.map((item) => (
        <span
          key={item.kode}
          title={item.detail}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 font-semibold text-red-800 text-sm ${
            compact ? 'px-2 py-0.5' : 'px-2.5 py-1'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-red-700" aria-hidden="true" />
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}
