import { useMemo, useState } from "react";
import { Download, FileSpreadsheet } from "lucide-react";
import {
  computeLaporanBulanan,
  generateLaporanCsv,
  getJakartaDateStr,
  getJakartaMonthStr,
} from "../../domain/kasi";
import { PLAIN_STATUS_GROUPS } from "../../domain/statusDisplay";
import type { Permohonan, PublicUser, StatusLog } from "../../domain/types";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { PeringatanBadgeList } from "./PeringatanBadgeList";
import { LaporanGrafik } from "./LaporanGrafik";

interface LaporanKasiViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  logs: StatusLog[];
  onOpenDetail: (permohonanId: string) => void;
}

function formatMonthLabelId(ym: string): string {
  if (ym === "SEMUA") return "Semua Periode";
  const [y, m] = ym.split("-").map((n) => Number.parseInt(n, 10));
  if (!y || !m) return ym;
  const dt = new Date(Date.UTC(y, m - 1, 15));
  return new Intl.DateTimeFormat("id-ID", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Makassar",
  }).format(dt);
}

export function LaporanKasiView({
  permohonanList,
  petugasOptions,
  logs,
  onOpenDetail,
}: LaporanKasiViewProps) {
  const todayStr = getJakartaDateStr();
  const currentMonth = getJakartaMonthStr();

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentMonth]);
    for (const item of permohonanList) {
      const source = item.jadwal ?? item.createdAt;
      if (source && source.length >= 7) {
        set.add(source.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [permohonanList, currentMonth]);

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonth);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const laporan = useMemo(
    () =>
      computeLaporanBulanan(
        permohonanList,
        petugasOptions,
        logs,
        selectedMonth,
        todayStr,
      ),
    [permohonanList, petugasOptions, logs, selectedMonth, todayStr],
  );

  const groupedStatusRows = useMemo(() => {
    const countMap = new Map(
      laporan.rekapPerStatus.map((r) => [r.status, r.jumlah]),
    );
    return PLAIN_STATUS_GROUPS.map((group) => ({
      key: group.key,
      representativeStatus: group.statuses[0],
      jumlah: group.statuses.reduce(
        (sum, st) => sum + (countMap.get(st) ?? 0),
        0,
      ),
    }));
  }, [laporan.rekapPerStatus]);

  const periodeLabel = formatMonthLabelId(selectedMonth);

  function handleExportCsv() {
    const csvContent = generateLaporanCsv(laporan, periodeLabel);
    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const slug = selectedMonth === "SEMUA" ? "semua-periode" : selectedMonth;
    const filename = `laporan-pengukuran-kasi-${slug}.csv`;
    link.href = url;
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExportNotice(`File ${filename} berhasil diunduh.`);
  }

  return (
    <div className="space-y-6">
      {/* Header & Kontrol Periode + Ekspor CSV */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Laporan bulanan Seksi Survei &amp; Pemetaan
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Rekapitulasi berkas per status, capaian per petugas ukur, serta
              daftar keterlambatan beserta unduhan Excel/CSV.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh laporan (Excel / CSV)</span>
          </button>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-3 border-t border-slate-200">
          <div className="flex items-center gap-2.5">
            <label
              htmlFor="laporan-periode"
              className="text-sm font-semibold text-slate-700 whitespace-nowrap"
            >
              Periode laporan:
            </label>
            <select
              id="laporan-periode"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setExportNotice(null);
              }}
              className="px-3 py-2 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthLabelId(ym)} ({ym})
                </option>
              ))}
              <option value="SEMUA">Semua periode</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-700">
            <span className="font-mono tabular-nums">
              Total berkas periode ini: <strong>{laporan.totalBerkas}</strong>
            </span>
            <span className="font-mono tabular-nums text-red-700">
              Terlambat: <strong>{laporan.daftarTunggakan.length}</strong>
            </span>
          </div>
        </div>

        {exportNotice && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-900 flex items-center gap-2"
          >
            <FileSpreadsheet
              className="w-4 h-4 text-emerald-700 shrink-0"
              aria-hidden="true"
            />
            <span>{exportNotice}</span>
          </div>
        )}
      </section>
      <LaporanGrafik
        laporan={laporan}
        permohonanList={permohonanList}
        onOpenDetail={onOpenDetail}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Rekap per Status */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Rekap per status ({periodeLabel})
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {laporan.totalBerkas} berkas
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/60 text-sm font-semibold text-slate-700">
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {groupedStatusRows.map((row) => (
                  <tr key={row.key} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <StatusBadge status={row.representativeStatus} />
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900">
                      {row.jumlah}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Rekap per Petugas & Daftar Tunggakan */}
        <div className="lg:col-span-7 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                Rekap per petugas ({periodeLabel})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-sm font-semibold text-slate-700">
                    <th className="py-3 px-4">Nama petugas</th>
                    <th className="py-3 px-4 text-right">Total</th>
                    <th className="py-3 px-4 text-right">Selesai</th>
                    <th className="py-3 px-4 text-right">Berjalan</th>
                    <th className="py-3 px-4 text-right">Gagal</th>
                    <th className="py-3 px-4 text-right">Nilai</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {laporan.rekapPerPetugas.map((row) => (
                    <tr key={row.petugasId} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900">
                          {row.nama}
                        </p>
                        <p className="text-sm text-slate-600">
                          {row.role === "KJSB" ? "KJSB" : "ASN"}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                        {row.totalTugas}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-blue-800">
                        {row.selesai}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.berjalan}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span
                          className={
                            row.verifikasiGagal > 0
                              ? "font-bold text-red-700"
                              : "text-slate-700"
                          }
                        >
                          {row.verifikasiGagal}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.rataRataSkor !== null
                          ? `${row.rataRataSkor}/5`
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 py-3.5 border-b border-slate-200 bg-red-50/70 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-red-950">
                Daftar berkas terlambat
              </h3>
              <span className="font-mono text-sm font-bold text-red-800 tabular-nums">
                {laporan.daftarTunggakan.length} berkas
              </span>
            </div>

            {laporan.daftarTunggakan.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Tidak ada berkas terlambat pada periode {periodeLabel}.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {laporan.daftarTunggakan.map(
                  ({ permohonan, petugasNama, peringatan }) => (
                    <div
                      key={permohonan.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {permohonan.nomor}
                          </span>
                          <StatusBadge status={permohonan.status} />
                        </div>
                        <p className="text-sm font-semibold text-slate-900">
                          {permohonan.namaPemohon}
                        </p>
                        <p className="text-sm text-slate-600">
                          Jadwal: {formatDateTimeId(permohonan.jadwal)} ·
                          Petugas: {petugasNama}
                        </p>
                        <PeringatanBadgeList peringatan={peringatan} />
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenDetail(permohonan.id)}
                        className="px-3.5 py-2 min-h-[40px] text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer self-start sm:self-center shrink-0"
                      >
                        Lihat berkas
                      </button>
                    </div>
                  ),
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
