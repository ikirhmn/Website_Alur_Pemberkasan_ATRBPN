import { useMemo } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FilePlus2,
  Receipt,
} from "lucide-react";
import { computeLoketDashboardStats, formatRupiah } from "../../domain/loket";
import { PLAIN_STATUS_GROUPS } from "../../domain/statusDisplay";
import type { Permohonan } from "../../domain/types";
import { maskNik } from "../../domain/workflow";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";

interface DashboardLoketViewProps {
  permohonanList: Permohonan[];
  autoBatalBanner: string | null;
  onDismissAutoBatalBanner: () => void;
  onNavigate: (path: string) => void;
  onRunAutoBatal: () => Promise<Permohonan[]>;
}

function formatShortDateTime(iso: string | undefined | null): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  }).format(new Date(iso));
}

export function DashboardLoketView({
  permohonanList,
  autoBatalBanner,
  onDismissAutoBatalBanner,
  onNavigate,
  onRunAutoBatal,
}: DashboardLoketViewProps) {
  const stats = useMemo(
    () => computeLoketDashboardStats(permohonanList),
    [permohonanList],
  );

  return (
    <div className="space-y-6">
      {/* Header & Aksi Cepat Modul Loket */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Ringkasan Loket
            </h2>
            <p className="text-sm text-slate-700 mt-1">
              Pantau jumlah berkas dan tindak lanjuti antrean loket hari ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void onRunAutoBatal()}
              className="px-4 py-2 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              Periksa batas waktu bayar
            </button>
            <button
              type="button"
              onClick={() => onNavigate("/loket/permohonan-baru")}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <FilePlus2 className="w-4 h-4" aria-hidden="true" />
              <span>Permohonan baru</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-200">
          <button
            type="button"
            onClick={() => onNavigate("/loket/permohonan-baru")}
            className="flex items-center justify-between gap-3 p-3.5 min-h-[54px] rounded-xl border border-slate-200 hover:bg-slate-50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FilePlus2
                className="w-4 h-4 text-blue-800 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  Permohonan baru
                </p>
                <p className="text-sm text-slate-600 truncate">
                  Terima berkas fisik
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("/loket/validasi")}
            className="flex items-center justify-between gap-3 p-3.5 min-h-[54px] rounded-xl border border-slate-200 hover:bg-slate-50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ClipboardCheck
                className="w-4 h-4 text-blue-800 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  Cek kelengkapan
                </p>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {stats.belumDicek.length} belum dicek
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("/loket/penjadwalan")}
            className="flex items-center justify-between gap-3 p-3.5 min-h-[54px] rounded-xl border border-slate-200 hover:bg-slate-50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CalendarClock
                className="w-4 h-4 text-blue-800 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  Atur jadwal ukur
                </p>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {stats.siapJadwal.length} perlu jadwal
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("/loket/sps")}
            className="flex items-center justify-between gap-3 p-3.5 min-h-[54px] rounded-xl border border-slate-200 hover:bg-slate-50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Receipt
                className="w-4 h-4 text-blue-800 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  Tagihan &amp; bayar
                </p>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {stats.siapSps.length + stats.menungguBayar.length} antrean
                  tagihan
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={() => onNavigate("/penyerahan-pbt")}
            className="flex items-center justify-between gap-3 p-3.5 min-h-[54px] rounded-xl border border-slate-200 hover:bg-slate-50 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <FileCheck2
                className="w-4 h-4 text-blue-800 shrink-0"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">
                  Serahkan hasil
                </p>
                <p className="text-sm text-slate-600 font-mono tabular-nums">
                  {(stats.countByStatus.VERIFIKASI_LOLOS ?? 0) +
                    (stats.countByStatus.BERKAS_DITUTUP ?? 0)}{" "}
                  siap serah
                </p>
              </div>
            </div>
            <ArrowRight
              className="w-4 h-4 text-slate-500 shrink-0"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {autoBatalBanner && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{autoBatalBanner}</span>
          </div>
          <button
            type="button"
            onClick={onDismissAutoBatalBanner}
            className="text-sm font-semibold text-amber-900 hover:underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Daftar Perlu Tindakan */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Berkas Perlu Tindakan Loket
          </h3>
          <span className="text-sm text-slate-600">
            Prioritas penyelesaian harian
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {/* Kategori 1: Belum Dicek */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardCheck
                  className="w-4 h-4 text-blue-800"
                  aria-hidden="true"
                />
                <h4 className="text-sm font-bold text-slate-900">
                  Belum dicek
                </h4>
              </div>
              <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                {stats.belumDicek.length}
              </span>
            </div>
            {stats.belumDicek.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Belum ada tugas. Semua berkas masuk sudah dicek.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.belumDicek.map((item) => (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.namaPemohon}
                    </p>
                    <p className="text-sm text-slate-600 font-mono tabular-nums">
                      NIK {maskNik(item.nik)}
                    </p>
                    {item.dikembalikanKePemohon && (
                      <p className="text-sm font-medium text-amber-800">
                        Dikembalikan ke pemohon
                      </p>
                    )}
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/loket/validasi?id=${item.id}`)
                        }
                        className="w-full px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Cek kelengkapan berkas
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kategori 2: Menunggu Pembayaran */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-700" aria-hidden="true" />
                <h4 className="text-sm font-bold text-slate-900">
                  Menunggu pembayaran
                </h4>
              </div>
              <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                {stats.menungguBayar.length}
              </span>
            </div>
            {stats.menungguBayar.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Belum ada tugas. Tidak ada tagihan <TermTooltip term="SPS" />{" "}
                yang menunggu bayar.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.menungguBayar.map((item) => (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.namaPemohon}
                    </p>
                    {item.sps && (
                      <p className="text-sm text-slate-700 font-mono tabular-nums">
                        {item.sps.nomorSps} · {formatRupiah(item.sps.nominal)}
                      </p>
                    )}
                    <p className="text-sm text-slate-600 font-mono tabular-nums">
                      Batas bayar: {formatShortDateTime(item.sps?.tenggatBayar)}{" "}
                      WITA
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/loket/sps?id=${item.id}`)}
                        className="w-full px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Catat pembayaran
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Kategori 3: Hampir Lewat Batas Waktu */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-amber-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="w-4 h-4 text-amber-800"
                  aria-hidden="true"
                />
                <h4 className="text-sm font-bold text-amber-950">
                  Hampir lewat batas bayar
                </h4>
              </div>
              <span className="font-mono text-sm font-bold text-amber-900 tabular-nums">
                {stats.hampirLewatTenggat.length}
              </span>
            </div>
            {stats.hampirLewatTenggat.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Aman. Tidak ada berkas yang mendekati batas pembayaran.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.hampirLewatTenggat.map((item) => (
                  <div key={item.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <span className="text-sm font-bold text-red-700">
                        Segera (H-1)
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.namaPemohon}
                    </p>
                    <p className="text-sm font-bold text-red-700 font-mono tabular-nums">
                      Batas: {formatShortDateTime(item.sps?.tenggatBayar)} WITA
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/loket/sps?id=${item.id}`)}
                        className="w-full px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Kirim pengingat / catat bayar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Rekap Jumlah Berkas per Status (Berbahasa Biasa) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Jumlah Berkas per Tahap
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Ringkasan jumlah seluruh permohonan yang tercatat.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-slate-800 tabular-nums">
            Total: {permohonanList.length} berkas
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {PLAIN_STATUS_GROUPS.map((group) => {
            const count = group.statuses.reduce(
              (acc, st) => acc + (stats.countByStatus[st] ?? 0),
              0,
            );
            return (
              <div
                key={group.key}
                className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 flex items-center justify-between gap-3"
              >
                <p className="text-sm font-semibold text-slate-800">
                  {group.label}
                </p>
                <span
                  className={`font-mono text-lg font-bold tabular-nums shrink-0 ${
                    count > 0 ? "text-blue-800" : "text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
