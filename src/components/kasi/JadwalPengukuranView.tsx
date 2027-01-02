import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  addDaysToYmd,
  findScheduleConflicts,
  getJakartaDateStr,
  getPeringatanOtomatis,
  getWeekBounds,
} from "../../domain/kasi";
import { extractDatePart } from "../../domain/loket";
import type { Permohonan, PublicUser } from "../../domain/types";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";
import { PeringatanBadgeList } from "./PeringatanBadgeList";

interface JadwalPengukuranViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  onOpenDetail: (permohonanId: string) => void;
  onOpenPenugasan: (permohonanId: string) => void;
}

function formatDayHeading(ymd: string): { weekday: string; dateLabel: string } {
  const dt = new Date(`${ymd}T09:00:00+08:00`);
  const weekday = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "Asia/Makassar",
  }).format(dt);
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Makassar",
  }).format(dt);
  return { weekday, dateLabel };
}

function formatTimeWib(iso: string | null): string {
  if (!iso) return "-";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "-";
  const hm = new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  }).format(dt);
  return `${hm} WITA`;
}

export function JadwalPengukuranView({
  permohonanList,
  petugasOptions,
  onOpenDetail,
  onOpenPenugasan,
}: JadwalPengukuranViewProps) {
  const todayStr = getJakartaDateStr();
  const [anchorDate, setAnchorDate] = useState<string>(todayStr);
  const [selectedPetugasId, setSelectedPetugasId] = useState<string>("SEMUA");

  const week = useMemo(() => getWeekBounds(anchorDate), [anchorDate]);

  const petugasMap = useMemo(
    () => new Map(petugasOptions.map((u) => [u.id, u])),
    [petugasOptions],
  );

  const conflicts = useMemo(
    () => findScheduleConflicts(permohonanList),
    [permohonanList],
  );

  const scheduledInWeek = useMemo(() => {
    const byDay = new Map<string, Permohonan[]>();
    for (const day of week.days) {
      byDay.set(day, []);
    }

    for (const item of permohonanList) {
      if (item.status === "BATAL" || !item.jadwal) continue;
      if (
        selectedPetugasId !== "SEMUA" &&
        item.petugasId !== selectedPetugasId
      ) {
        continue;
      }
      const ymd = extractDatePart(item.jadwal);
      if (!ymd || !byDay.has(ymd)) continue;
      byDay.get(ymd)!.push(item);
    }

    for (const [day, list] of byDay.entries()) {
      list.sort((a, b) => (a.jadwal ?? "").localeCompare(b.jadwal ?? ""));
      byDay.set(day, list);
    }

    return byDay;
  }, [permohonanList, week.days, selectedPetugasId]);

  const totalWeekItems = useMemo(() => {
    let count = 0;
    for (const list of scheduledInWeek.values()) {
      count += list.length;
    }
    return count;
  }, [scheduledInWeek]);

  const totalWeekConflicts = useMemo(() => {
    let count = 0;
    for (const list of scheduledInWeek.values()) {
      for (const item of list) {
        if (conflicts.has(item.id)) count += 1;
      }
    }
    return count;
  }, [scheduledInWeek, conflicts]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Jadwal pengukuran mingguan
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Pantau jadwal harian petugas ukur kantor maupun mitra{" "}
              <TermTooltip term="KJSB" />, penanda jadwal bentrok, serta
              keterlambatan <TermTooltip term="Berita acara" /> dan{" "}
              <TermTooltip term="Verifikasi" />.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => addDaysToYmd(prev, -7))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Minggu sebelumnya</span>
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate(todayStr)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <CalendarDays className="w-4 h-4" aria-hidden="true" />
              <span>Minggu ini</span>
            </button>
            <button
              type="button"
              onClick={() => setAnchorDate((prev) => addDaysToYmd(prev, 7))}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <span>Minggu berikutnya</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700">
            <span className="font-mono font-semibold">
              Periode: {week.monday} s.d. {week.sunday}
            </span>
            <span className="font-mono tabular-nums">
              Total jadwal minggu ini: <strong>{totalWeekItems}</strong>
            </span>
            {totalWeekConflicts > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 font-semibold text-red-800">
                <AlertTriangle
                  className="w-4 h-4 text-red-700"
                  aria-hidden="true"
                />
                <span>{totalWeekConflicts} berkas bentrok jadwal</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="filter-petugas-jadwal"
              className="text-sm font-medium text-slate-700 whitespace-nowrap"
            >
              Filter petugas:
            </label>
            <select
              id="filter-petugas-jadwal"
              value={selectedPetugasId}
              onChange={(e) => setSelectedPetugasId(e.target.value)}
              className="px-3 py-2 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              <option value="SEMUA">Semua petugas</option>
              {petugasOptions.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nama} ({u.role === "KJSB" ? "KJSB" : "ASN"})
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Grid Kalender Mingguan */}
      <section
        aria-label="Kalender jadwal pengukuran mingguan"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3 items-start"
      >
        {week.days.map((day) => {
          const { weekday, dateLabel } = formatDayHeading(day);
          const dayItems = scheduledInWeek.get(day) ?? [];
          const isToday = day === todayStr;

          return (
            <div
              key={day}
              className={`bg-white border rounded-xl overflow-hidden min-w-0 ${
                isToday
                  ? "border-blue-800 ring-1 ring-blue-800"
                  : "border-slate-200"
              }`}
            >
              <div
                className={`px-3 py-3 border-b ${
                  isToday
                    ? "bg-blue-50 border-blue-200"
                    : "bg-slate-50 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {weekday}
                  </p>
                  {isToday && (
                    <span className="text-sm font-bold text-blue-800">
                      Hari ini
                    </span>
                  )}
                </div>
                <p className="text-sm font-mono text-slate-600 tabular-nums mt-0.5">
                  {dateLabel}
                </p>
              </div>

              <div className="p-2.5 space-y-2.5 min-h-[120px]">
                {dayItems.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 text-center">
                    Belum ada jadwal
                  </p>
                ) : (
                  dayItems.map((item) => {
                    const officer = item.petugasId
                      ? petugasMap.get(item.petugasId)
                      : undefined;
                    const conflictingNomors = conflicts.get(item.id);
                    const warnings = getPeringatanOtomatis(item, todayStr);

                    return (
                      <article
                        key={item.id}
                        className={`rounded-lg border p-3 space-y-2 min-w-0 ${
                          conflictingNomors
                            ? "border-red-300 bg-red-50/40"
                            : "border-slate-200 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-sm font-bold text-blue-800 tabular-nums">
                            {formatTimeWib(item.jadwal)}
                          </span>
                          <span className="text-sm font-semibold text-slate-600">
                            {item.jenisPetugas ?? "ASN"}
                          </span>
                        </div>

                        <p className="font-mono text-sm font-bold text-slate-900 break-words">
                          {item.nomor}
                        </p>

                        <p className="text-sm font-semibold text-slate-900 break-words">
                          {item.namaPemohon}
                        </p>

                        <p className="text-sm text-slate-700 break-words">
                          Petugas:{" "}
                          <span className="font-semibold">
                            {officer ? officer.nama : "Belum ditunjuk"}
                          </span>
                        </p>

                        <div className="pt-0.5">
                          <StatusBadge status={item.status} />
                        </div>

                        {conflictingNomors && (
                          <div
                            role="status"
                            className="inline-flex items-start gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-sm font-semibold text-red-800 w-full"
                          >
                            <AlertTriangle
                              className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                              aria-hidden="true"
                            />
                            <span className="break-words">
                              Bentrok jadwal ({conflictingNomors.join(", ")})
                            </span>
                          </div>
                        )}

                        <PeringatanBadgeList peringatan={warnings} compact />

                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item.id)}
                            className="px-3.5 py-2 min-h-[44px] text-sm font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
                          >
                            Detail
                          </button>
                          {item.status === "LUNAS" && (
                            <button
                              type="button"
                              onClick={() => onOpenPenugasan(item.id)}
                              className="px-3.5 py-2 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer"
                            >
                              Tunjuk
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
