import { useMemo } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarDays,
  ClipboardCheck,
  FileBarChart2,
  FileCheck2,
  FileX2,
  MapPin,
  UserCheck,
} from 'lucide-react';
import { computeKasiDashboardStats, getJakartaDateStr } from '../../domain/kasi';
import {
  PLAIN_STATUS_GROUPS,
  type StatusBadgeColor,
} from '../../domain/statusDisplay';
import type { Permohonan, PublicUser } from '../../domain/types';
import { formatDateTimeId } from '../../utils/formatters';
import { StatusBadge } from '../StatusBadge';
import { TermTooltip } from '../TermTooltip';
import { OsmSebaranBidangMap } from '../maps/OsmSebaranBidangMap';
import { PeringatanBadgeList } from './PeringatanBadgeList';

interface DashboardKasiViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  onNavigate: (path: string) => void;
}

const BAR_COLOR_BY_BADGE: Record<StatusBadgeColor, string> = {
  gray: 'bg-slate-600',
  red: 'bg-red-700',
  blue: 'bg-blue-800',
  yellow: 'bg-amber-600',
  purple: 'bg-purple-700',
  green: 'bg-emerald-700',
};

export function DashboardKasiView({
  permohonanList,
  petugasOptions,
  onNavigate,
}: DashboardKasiViewProps) {
  const todayStr = getJakartaDateStr();
  const stats = useMemo(
    () => computeKasiDashboardStats(permohonanList, todayStr),
    [permohonanList, todayStr]
  );

  const petugasMap = useMemo(
    () => new Map(petugasOptions.map((u) => [u.id, u.nama])),
    [petugasOptions]
  );

  const groupedChartRows = useMemo(() => {
    return PLAIN_STATUS_GROUPS.map((group) => {
      const count = group.statuses.reduce(
        (sum, st) => sum + (stats.countByStatus[st] ?? 0),
        0
      );
      return {
        ...group,
        count,
      };
    });
  }, [stats]);

  const maxGroupCount = useMemo(() => {
    let max = 1;
    for (const row of groupedChartRows) {
      if (row.count > max) max = row.count;
    }
    return max;
  }, [groupedChartRows]);

  return (
    <div className="space-y-6">
      {/* Header & Aksi Cepat Modul Kasi */}
      <section className="bg-white border border-slate-200/90 shadow-xs rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Ringkasan Seksi Survei &amp; Pemetaan
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Pantau jadwal ukur, antrean pemeriksaan{' '}
              <TermTooltip term="Gambar kartir" />, berkas terlambat, serta penunjukan petugas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('/verifikasi')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4 text-blue-800" aria-hidden="true" />
              <span>Periksa gambar ({stats.antrianVerifikasiKartir.length})</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/kasi/penugasan')}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer whitespace-nowrap"
            >
              <UserCheck className="w-4 h-4" aria-hidden="true" />
              <span>Tunjuk petugas ({stats.siapPenugasan.length})</span>
            </button>
          </div>
        </div>

        <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <span className="text-slate-500 font-medium">Layanan seksi:</span>
          <button
            type="button"
            onClick={() => onNavigate('/kasi/jadwal')}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <CalendarDays className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Jadwal ukur ({stats.jadwalMingguIni.length} minggu ini)</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/kasi/penutupan')}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <FileX2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>
              Penutupan berkas ({(stats.countByStatus.PENGUKURAN_GAGAL ?? 0) + (stats.countByStatus.VERIFIKASI_GAGAL ?? 0)})
            </span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/kasi/scoring')}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <Award className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Nilai petugas</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/kasi/laporan')}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
          >
            <FileBarChart2 className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Laporan &amp; CSV</span>
          </button>
        </div>
      </section>

      {/* Strip 4 Angka Utama (Satu Baris Terstruktur) */}
      <section
        aria-label="Ringkasan seksi survei dan pemetaan"
        className="bg-white border border-slate-200/90 shadow-xs rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
      >
        <div className="p-5">
          <p className="text-sm font-medium text-slate-500">Total permohonan</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {stats.totalPermohonan}
          </p>
          <p className="text-sm text-slate-600 mt-1">Seluruh berkas terdaftar</p>
        </div>

        <div className="p-5">
          <p className="text-sm font-medium text-slate-500">
            Jadwal ukur (Hari ini / Minggu ini)
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-blue-800 mt-1.5">
            {stats.jadwalHariIni.length}{' '}
            <span className="text-lg font-semibold text-slate-600">
              / {stats.jadwalMingguIni.length}
            </span>
          </p>
          <p className="text-sm text-slate-600 mt-1 font-mono tabular-nums">
            Acuan: {todayStr}
          </p>
        </div>

        <div className="p-5">
          <p className="text-sm font-medium text-slate-500">
            Antrean periksa gambar
          </p>
          <p className="text-3xl font-bold font-mono tabular-nums text-blue-800 mt-1.5">
            {stats.antrianVerifikasiKartir.length}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            Menunggu pemeriksaan <TermTooltip term="Gambar kartir" />
          </p>
        </div>

        <div className="p-5">
          <p className="text-sm font-medium text-slate-500">
            Berkas terlambat
          </p>
          <p
            className={`text-3xl font-bold font-mono tabular-nums mt-1.5 ${
              stats.berkasTerlambat.length > 0 ? 'text-red-700' : 'text-slate-900'
            }`}
          >
            {stats.berkasTerlambat.length}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            <TermTooltip term="Berita acara" /> / <TermTooltip term="Verifikasi" /> lewat batas
          </p>
        </div>
      </section>

      {/* Peta Sebaran Bidang Pengukuran (Gratis · OpenStreetMap) */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="border-b border-slate-200 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-blue-800 shrink-0" aria-hidden="true" />
              <span>Sebaran Bidang Pengukuran</span>
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Klik pin berwarna untuk melihat ringkasan berkas, jadwal ukur, dan membuka detailnya. Peta menggunakan OpenStreetMap &amp; Citra Satelit gratis tanpa API key.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums whitespace-nowrap shrink-0">
            {permohonanList.length} berkas
          </span>
        </div>

        <OsmSebaranBidangMap
          permohonanList={permohonanList}
          petugasOptions={petugasOptions}
          onOpenPermohonan={(id) => onNavigate(`/permohonan/${id}`)}
        />
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Grafik Batang Jumlah Permohonan per Status */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Jumlah permohonan per status
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Sebaran seluruh berkas layanan pengukuran saat ini.
              </p>
            </div>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {stats.totalPermohonan} total
            </span>
          </div>

          <div
            role="img"
            aria-label="Grafik batang horizontal jumlah permohonan per status"
            className="space-y-3"
          >
            {groupedChartRows.map((row) => {
              const widthPct =
                row.count === 0
                  ? 0
                  : Math.max(6, Math.round((row.count / maxGroupCount) * 100));
              return (
                <div
                  key={row.key}
                  className="grid grid-cols-12 items-center gap-3 text-sm"
                >
                  <div
                    className="col-span-5 sm:col-span-5 truncate font-medium text-slate-800"
                    title={row.label}
                  >
                    {row.label}
                  </div>
                  <div className="col-span-6 sm:col-span-6 bg-slate-100 rounded-md h-5 overflow-hidden flex items-center">
                    {widthPct > 0 && (
                      <div
                        className={`h-full ${BAR_COLOR_BY_BADGE[row.color]} transition-all`}
                        style={{ width: `${widthPct}%` }}
                      />
                    )}
                  </div>
                  <div className="col-span-1 text-right font-mono font-bold tabular-nums text-slate-900">
                    {row.count}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Peringatan Otomatis & Siap Penugasan */}
        <div className="lg:col-span-5 space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-red-50/70 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700" aria-hidden="true" />
                <h3 className="text-sm font-bold text-red-950">
                  Peringatan keterlambatan
                </h3>
              </div>
              <span className="font-mono text-sm font-bold text-red-800 tabular-nums">
                {stats.berkasTerlambat.length}
              </span>
            </div>

            {stats.berkasTerlambat.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Belum ada berkas terlambat. Semua masih sesuai jadwal.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.berkasTerlambat.map(({ permohonan, peringatan }) => (
                  <div key={permohonan.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {permohonan.nomor}
                      </span>
                      <StatusBadge status={permohonan.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {permohonan.namaPemohon}
                    </p>
                    <p className="text-sm text-slate-600">
                      Jadwal: {formatDateTimeId(permohonan.jadwal)} · Petugas:{' '}
                      {permohonan.petugasId
                        ? petugasMap.get(permohonan.petugasId) ?? permohonan.petugasId
                        : 'Belum ditunjuk'}
                    </p>
                    <PeringatanBadgeList peringatan={peringatan} />
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => onNavigate(`/permohonan/${permohonan.id}`)}
                        className="px-3.5 py-2 min-h-[40px] text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
                      >
                        Lihat berkas
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-blue-800" aria-hidden="true" />
                <h3 className="text-sm font-bold text-slate-900">
                  Siap tunjuk petugas (<TermTooltip term="Surat tugas" />)
                </h3>
              </div>
              <span className="font-mono text-sm font-bold text-slate-800 tabular-nums">
                {stats.siapPenugasan.length}
              </span>
            </div>
            {stats.siapPenugasan.length === 0 ? (
              <p className="p-5 text-sm text-slate-600">
                Belum ada tugas. Semua sudah beres.
              </p>
            ) : (
              <div className="divide-y divide-slate-200">
                {stats.siapPenugasan.map((item) => (
                  <div key={item.id} className="p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <span className="text-sm font-medium text-slate-600">
                        {item.jenisPetugas ?? 'ASN'}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {item.namaPemohon}
                    </p>
                    <p className="text-sm text-slate-600">
                      Jadwal ukur: {formatDateTimeId(item.jadwal)}
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/kasi/penugasan?id=${item.id}`)}
                      className="w-full px-4 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Tunjuk petugas ukur
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
