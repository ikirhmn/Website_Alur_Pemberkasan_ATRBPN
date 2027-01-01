import { ArrowRight } from "lucide-react";
import { getStepperState } from "../domain/statusDisplay";
import type { Permohonan } from "../domain/types";
import { StatusBadge } from "./StatusBadge";

interface BerkasRowProps {
  item: Permohonan;
  onOpen: () => void;
  actionLabel?: string;
  onAction?: () => void;
}

export function BerkasRow({
  item,
  onOpen,
  actionLabel,
  onAction,
}: BerkasRowProps) {
  const { steps } = getStepperState(item);
  const active =
    steps.find((s) => s.state === "current") ?? steps[steps.length - 1];
  const inisial = item.namaPemohon
    .replace(/^(H\.|Hj\.|Drs\.|Dra\.|Ir\.)\s*/i, "")
    .charAt(0);

  return (
    <article className="grid gap-4 p-5 md:grid-cols-[minmax(0,1fr)_15rem_12rem] md:items-center hover:bg-slate-50 transition-colors">
      <button
        type="button"
        onClick={onOpen}
        className="flex items-center gap-4 min-w-0 text-left cursor-pointer"
      >
        <span className="w-11 h-11 shrink-0 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center">
          {inisial}
        </span>
        <span className="min-w-0">
          <span className="block text-base font-bold text-slate-900 truncate">
            {item.namaPemohon}
          </span>
          <span className="block text-sm text-slate-500 tabular-nums truncate">
            {item.nomor}
          </span>
        </span>
      </button>

      <div className="space-y-2">
        <StatusBadge status={item.status} />
        <div
          className="flex gap-1"
          title={`Tahap ${active.number}/7: ${active.label}`}
        >
          {steps.map((s) => (
            <span
              key={s.number}
              className={`h-1 flex-1 rounded-full ${s.number <= active.number ? "bg-blue-600" : "bg-slate-200"}`}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onAction ?? onOpen}
        className="md:justify-self-end inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer"
      >
        {actionLabel ?? "Buka"}
        <ArrowRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </article>
  );
}
