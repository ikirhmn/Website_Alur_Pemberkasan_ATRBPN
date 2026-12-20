import type { StatusPermohonan } from '../domain/types';
import { StatusBadge } from './StatusBadge';

interface StatusIndicatorProps {
  status: StatusPermohonan;
  showCode?: boolean;
}

/**
 * Wrapper kompatibilitas menuju StatusBadge agar seluruh tampilan memakai label berbahasa biasa.
 */
export function StatusIndicator({ status }: StatusIndicatorProps) {
  return <StatusBadge status={status} />;
}
