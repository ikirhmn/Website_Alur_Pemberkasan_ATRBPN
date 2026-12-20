import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react';
import { formatRelativeTimeId } from '../domain/notifikasi';
import type { StatusBadgeColor } from '../domain/statusDisplay';
import {
  buildTvLiveBoardData,
  getTvLiveLimits,
  sliceRotatingWindow,
  type TvLiveRow,
} from '../domain/tvLive';
import type { TvLiveSnapshot } from '../services/dataService';
import { DB_STORAGE_KEY } from '../services/localDataService';
import { formatDateTimeId } from '../utils/formatters';

interface TvLiveViewProps {
  isAuthenticated: boolean;
  onLoadSnapshot: () => Promise<TvLiveSnapshot>;
  onBack: () => void;
}

const STAGE_ACCENT: Record<
  'slate' | 'amber' | 'blue' | 'purple' | 'emerald' | 'teal',
  {
    headerBorder: string;
    countBg: string;
    stepBg: string;
    dotBg: string;
  }
> = {
  slate: {
    headerBorder: 'border-slate-700/90',
    countBg: 'bg-slate-800 text-slate-100 border-slate-700',
    stepBg: 'bg-slate-700 text-slate-100',
    dotBg: 'bg-slate-400',
  },
  amber: {
    headerBorder: 'border-amber-500/40',
    countBg: 'bg-amber-500/15 text-amber-200 border-amber-500/30',
    stepBg: 'bg-amber-600 text-white',
    dotBg: 'bg-amber-400',
  },
  blue: {
    headerBorder: 'border-blue-500/40',
    countBg: 'bg-blue-500/15 text-blue-200 border-blue-500/30',
    stepBg: 'bg-blue-600 text-white',
    dotBg: 'bg-blue-400',
  },
  purple: {
    headerBorder: 'border-purple-500/40',
    countBg: 'bg-purple-500/15 text-purple-200 border-purple-500/30',
    stepBg: 'bg-purple-600 text-white',
    dotBg: 'bg-purple-400',
  },
  emerald: {
    headerBorder: 'border-emerald-500/40',
    countBg: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/30',
    stepBg: 'bg-emerald-600 text-white',
    dotBg: 'bg-emerald-400',
  },
  teal: {
    headerBorder: 'border-teal-500/40',
    countBg: 'bg-teal-500/15 text-teal-200 border-teal-500/30',
    stepBg: 'bg-teal-600 text-white',
    dotBg: 'bg-teal-400',
  },
};

const ROW_STATUS_BADGE: Record<StatusBadgeColor, string> = {
  gray: 'bg-slate-800 text-slate-200 border-slate-600',
  red: 'bg-red-950/70 text-red-200 border-red-700/70',
  blue: 'bg-blue-950/80 text-blue-200 border-blue-700/70',
  yellow: 'bg-amber-950/70 text-amber-200 border-amber-700/70',
  purple: 'bg-purple-950/70 text-purple-200 border-purple-700/70',
  green: 'bg-emerald-950/70 text-emerald-200 border-emerald-700/70',
};

const ROTATE_INTERVAL_MS = 8_000;

export function TvLiveView({
  isAuthenticated,
  onLoadSnapshot,
  onBack,
}: TvLiveViewProps) {
  const [snapshot, setSnapshot] = useState<TvLiveSnapshot>({
    items: [],
    logs: [],
    updatedAt: new Date().toISOString(),
  });
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [rotationTick, setRotationTick] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 720
  );

  useEffect(() => {
    const onResize = () => {
      setViewportHeight(window.innerHeight);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const limits = useMemo(
    () => getTvLiveLimits(viewportHeight),
    [viewportHeight]
  );

  const fetchSnapshot = useCallback(async () => {
    try {
      const next = await onLoadSnapshot();
      setSnapshot(next);
    } finally {
      setLoading(false);
    }
  }, [onLoadSnapshot]);

  useEffect(() => {
    void fetchSnapshot();
  }, [fetchSnapshot]);

  // Polling berkala setiap 15 detik + sinkron antar tab via storage event
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DB_STORAGE_KEY) {
        void fetchSnapshot();
      }
    };
    window.addEventListener('storage', onStorage);

    if (paused) {
      return () => window.removeEventListener('storage', onStorage);
    }

    const timer = window.setInterval(() => {
      void fetchSnapshot();
    }, 15_000);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.clearInterval(timer);
    };
  }, [fetchSnapshot, paused]);

  // Jam digital WIB
  useEffect(() => {
    const clockTimer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(clockTimer);
  }, []);

  // Sinkron status fullscreen
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const board = useMemo(
    () => buildTvLiveBoardData(snapshot.items, snapshot.logs),
    [snapshot.items, snapshot.logs]
  );

  const totalTablePages = Math.max(
    1,
    Math.ceil(board.boardRows.length / limits.tableRows)
  );
  const hasAnyOverflow = useMemo(
    () =>
      totalTablePages > 1 ||
      board.pipelineStages.some((s) => s.items.length > limits.stageItems) ||
      board.siapDiambilRows.length > limits.siapDiambilItems ||
      board.recentUpdates.length > limits.recentUpdateItems,
    [board, limits, totalTablePages]
  );

  const safePage = rotationTick % totalTablePages;

  useEffect(() => {
    if (paused || !hasAnyOverflow) return;
    const pager = window.setInterval(() => {
      setRotationTick((prev) => prev + 1);
    }, ROTATE_INTERVAL_MS);
    return () => window.clearInterval(pager);
  }, [paused, hasAnyOverflow]);

  const pagedRows: TvLiveRow[] = useMemo(() => {
    const start = safePage * limits.tableRows;
    return board.boardRows.slice(start, start + limits.tableRows);
  }, [board.boardRows, safePage, limits.tableRows]);

  const visibleSiapDiambil = useMemo(
    () =>
      sliceRotatingWindow(
        board.siapDiambilRows,
        rotationTick,
        limits.siapDiambilItems
      ),
    [board.siapDiambilRows, rotationTick, limits.siapDiambilItems]
  );

  const visibleUpdates = useMemo(
    () =>
      sliceRotatingWindow(
        board.recentUpdates,
        rotationTick,
        limits.recentUpdateItems
      ),
    [board.recentUpdates, rotationTick, limits.recentUpdateItems]
  );

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Abaikan jika browser memblokir fullscreen pada iframe
    }
  }

  const formattedClock = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(now);

  const formattedToday = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(now);

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#0b1220] text-slate-100 flex flex-col">
      {/* Bilah Atas TV Ringkas */}
      <header className="shrink-0 border-b border-slate-800/90 bg-slate-950/95 px-4 lg:px-5 py-2.5">
        <div className="w-full max-w-[1920px] mx-auto flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <svg
              viewBox="0 0 40 40"
              className="w-9 h-9 shrink-0"
              aria-hidden="true"
            >
              <rect x="2" y="2" width="36" height="36" rx="9" fill="#1E40AF" />
              <path
                d="M10 14L20 10L30 14V26L20 30L10 26V14Z"
                stroke="#93C5FD"
                strokeWidth="1.8"
                fill="none"
              />
              <path
                d="M20 10V30M10 20H30"
                stroke="#E2E8F0"
                strokeWidth="1.5"
                strokeDasharray="2.5 2.5"
              />
              <circle cx="20" cy="20" r="3" fill="#FDE68A" />
            </svg>
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-white truncate">
                  TV Live · Alur Berkas Pengukuran
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/70 text-[11px] font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      paused ? 'bg-amber-400' : 'bg-emerald-400 animate-pulse'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{paused ? 'Dijeda' : 'LIVE'}</span>
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Kementerian ATR / BPN · Kantor Pertanahan · Pantauan Layanan Langsung
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="text-right pr-3 border-r border-slate-800 hidden sm:block">
              <p className="text-lg lg:text-xl font-bold font-mono tabular-nums text-white leading-none">
                {formattedClock} WIB
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5 whitespace-nowrap">
                {formattedToday}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {paused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                    <span>Lanjut</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Jeda</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void fetchSnapshot()}
                aria-label="Muat ulang data TV Live"
                className="inline-flex items-center justify-center w-[38px] h-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'}
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Keluar</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Layar Penuh</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[38px] rounded-lg bg-blue-700 hover:bg-blue-600 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isAuthenticated ? 'Dashboard' : 'Masuk'}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Isi Utama: terkunci 1 layar penuh tanpa scroll di layar desktop/TV */}
      <main className="flex-1 lg:min-h-0 w-full max-w-[1920px] mx-auto px-4 lg:px-5 py-2 flex flex-col gap-2 lg:overflow-hidden">
        {/* Ringkasan Angka Layanan (Kompak 1 Baris) */}
        <section
          aria-label="Ringkasan layanan pengukuran"
          className="shrink-0 grid grid-cols-2 lg:grid-cols-4 gap-2.5"
        >
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-300 truncate">
                Berkas Aktif Diproses
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                Masuk hingga siap ambil
              </p>
            </div>
            <p className="text-2xl xl:text-3xl font-bold font-mono tabular-nums text-white shrink-0">
              {board.kpis.totalAktif}
            </p>
          </div>

          <div className="bg-slate-900/90 border border-blue-900/60 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-blue-200 truncate">
                Jadwal Ukur Hari Ini
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                Siap diukur: {board.kpis.siapDiukurCount} berkas
              </p>
            </div>
            <p className="text-2xl xl:text-3xl font-bold font-mono tabular-nums text-blue-300 shrink-0">
              {board.kpis.jadwalHariIniCount}
            </p>
          </div>

          <div className="bg-slate-900/90 border border-purple-900/60 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-purple-200 truncate">
                Sedang Diolah / Diperiksa
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                Pemetaan &amp; cek gambar ukur
              </p>
            </div>
            <p className="text-2xl xl:text-3xl font-bold font-mono tabular-nums text-purple-300 shrink-0">
              {board.kpis.sedangDiolahCount}
            </p>
          </div>

          <div className="bg-emerald-950/50 border border-emerald-800/70 rounded-xl px-3.5 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-200 truncate">
                Siap Diambil di Loket
              </p>
              <p className="text-[11px] text-emerald-200/80 truncate">
                Selesai diserahkan: {board.kpis.selesaiCount} berkas
              </p>
            </div>
            <p className="text-2xl xl:text-3xl font-bold font-mono tabular-nums text-emerald-300 shrink-0">
              {board.kpis.siapDiambilCount}
            </p>
          </div>
        </section>

        {/* Alur Berkas 6 Tahap */}
        <section
          aria-labelledby="tv-alur-heading"
          className="lg:flex-[0.98] lg:min-h-0 flex flex-col gap-1.5"
        >
          <div className="shrink-0 flex items-center justify-between gap-2">
            <h2
              id="tv-alur-heading"
              className="text-sm font-bold text-white truncate"
            >
              Alur Berkas Layanan Saat Ini
            </h2>
            <p className="text-[11px] text-slate-400 tabular-nums shrink-0">
              Diperbarui: {formatRelativeTimeId(snapshot.updatedAt)}
            </p>
          </div>

          <div className="lg:flex-1 lg:min-h-0 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
            {board.pipelineStages.map((stage, index) => {
              const style = STAGE_ACCENT[stage.tone];
              const visibleItems = sliceRotatingWindow(
                stage.items,
                rotationTick,
                limits.stageItems
              );
              const overflowCount = Math.max(
                0,
                stage.count - visibleItems.length
              );
              const stagePages = Math.max(
                1,
                Math.ceil(stage.items.length / limits.stageItems)
              );

              return (
                <div
                  key={stage.key}
                  className={`bg-slate-900/85 border ${style.headerBorder} rounded-xl p-2 flex flex-col gap-1.5 lg:min-h-0 lg:overflow-hidden`}
                >
                  <div className="shrink-0 flex items-start justify-between gap-1.5 lg:min-h-[30px]">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <span
                        className={`w-5 h-5 rounded text-[11px] font-bold font-mono tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${style.stepBg}`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-xs font-bold text-white leading-tight line-clamp-2">
                          {stage.title}
                        </h3>
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-xs font-bold font-mono tabular-nums shrink-0 ${style.countBg}`}
                    >
                      {stage.count}
                    </span>
                  </div>

                  {visibleItems.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center py-2 px-2 rounded-lg bg-slate-950/45 border border-slate-800/70 text-center">
                      <p className="text-[11px] text-slate-500">Kosong</p>
                    </div>
                  ) : (
                    <ul className="space-y-1 lg:min-h-0 lg:overflow-hidden">
                      {visibleItems.map((row) => (
                        <li
                          key={row.id}
                          className="px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800 leading-tight"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[11px] font-mono font-bold text-blue-300 truncate">
                              {row.nomor}
                            </span>
                            <span
                              className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dotBg}`}
                              aria-hidden="true"
                            />
                          </div>
                          <p className="text-xs font-semibold text-white truncate">
                            {row.namaPemohon}
                          </p>
                          <p className="text-[10.5px] text-slate-400 truncate">
                            {row.lokasiSingkat}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}

                  {overflowCount > 0 && (
                    <p className="mt-auto shrink-0 text-[10.5px] font-semibold text-slate-300 text-center pt-0.5 border-t border-slate-800/80 tabular-nums leading-tight">
                      +{overflowCount} lainnya · Hal{' '}
                      {(rotationTick % stagePages) + 1}/{stagePages}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Papan Pantau Berkas + Siap Diambil + Pembaruan Terbaru */}
        <section className="lg:flex-[1.14] lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 lg:overflow-hidden">
          {/* Tabel Papan Pantau */}
          <div className="lg:col-span-8 lg:min-h-0 bg-slate-900/90 border border-slate-800 rounded-xl flex flex-col overflow-hidden">
            <div className="shrink-0 px-4 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-white truncate">
                  Papan Pantau Berkas &amp; Jadwal Pengukuran
                </h2>
                <p className="text-[11px] text-slate-400 truncate">
                  Urutan prioritas: siap diambil, jadwal hari ini, lalu proses berjalan
                </p>
              </div>
              {totalTablePages > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Halaman sebelumnya"
                    onClick={() =>
                      setRotationTick(
                        (p) => (p - 1 + totalTablePages) % totalTablePages
                      )
                    }
                    className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-[11px] font-mono tabular-nums text-slate-300 px-1 whitespace-nowrap">
                    Hal {safePage + 1}/{totalTablePages}
                  </span>
                  <button
                    type="button"
                    aria-label="Halaman berikutnya"
                    onClick={() => setRotationTick((p) => p + 1)}
                    className="w-7 h-7 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center p-6 text-sm text-slate-400">
                Memuat data alur berkas...
              </div>
            ) : pagedRows.length === 0 ? (
              <div className="flex-1 flex items-center justify-center p-6 text-sm text-slate-400">
                Belum ada berkas aktif untuk ditampilkan.
              </div>
            ) : (
              <div className="flex-1 lg:min-h-0 overflow-x-auto lg:overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-semibold text-slate-400">
                      <th className="py-1.5 px-3">Nomor &amp; Pemohon</th>
                      <th className="py-1.5 px-3">Lokasi Bidang</th>
                      <th className="py-1.5 px-3">Tahap Saat Ini</th>
                      <th className="py-1.5 px-3">Jadwal &amp; Petugas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-xs">
                    {pagedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-800/40">
                        <td className="py-1.5 px-3 align-middle leading-tight">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-blue-300 whitespace-nowrap">
                              {row.nomor}
                            </span>
                            {row.isJadwalHariIni && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px] font-semibold whitespace-nowrap">
                                Hari ini
                              </span>
                            )}
                          </div>
                          <p className="font-semibold text-white truncate max-w-[220px] mt-0.5">
                            {row.namaPemohon}
                          </p>
                        </td>
                        <td className="py-1.5 px-3 align-middle text-slate-300 leading-tight">
                          <p className="truncate max-w-[200px]">
                            {row.lokasiSingkat}
                          </p>
                        </td>
                        <td className="py-1.5 px-3 align-middle leading-tight">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${
                              ROW_STATUS_BADGE[row.statusColor]
                            }`}
                          >
                            {row.statusLabel}
                          </span>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums whitespace-nowrap">
                            Tahap {row.stepNumber}/{row.stepTotal} · {row.stepLabel}
                          </p>
                        </td>
                        <td className="py-1.5 px-3 align-middle leading-tight">
                          <p className="text-slate-200 font-medium tabular-nums whitespace-nowrap">
                            {row.jadwal
                              ? formatDateTimeId(row.jadwal)
                              : 'Menunggu jadwal'}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate max-w-[200px] mt-0.5">
                            {row.petugasNama
                              ? `Petugas: ${row.petugasNama}`
                              : row.jenisPetugas === 'KJSB'
                              ? 'Mitra KJSB'
                              : 'Petugas belum ditunjuk'}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Kolom Kanan: Siap Diambil & Pembaruan Terbaru */}
          <div className="lg:col-span-4 lg:min-h-0 flex flex-col gap-2 lg:overflow-hidden">
            <div className="lg:flex-1 lg:min-h-0 bg-emerald-950/35 border border-emerald-800/70 rounded-xl p-2.5 flex flex-col gap-1.5 overflow-hidden">
              <div className="shrink-0 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-400 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-bold text-white truncate">
                    Siap Diambil di Loket
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-900/80 border border-emerald-700 text-xs font-bold font-mono tabular-nums text-emerald-200 shrink-0">
                  {board.siapDiambilRows.length}
                </span>
              </div>

              {board.siapDiambilRows.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-lg bg-slate-950/40 border border-emerald-900/40 px-3 py-2 text-center">
                  <p className="text-xs text-slate-400">
                    Belum ada berkas menunggu diambil saat ini.
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5 lg:min-h-0 lg:overflow-hidden">
                  {visibleSiapDiambil.map((item) => (
                    <li
                      key={item.id}
                      className="px-2.5 py-1 rounded-lg bg-slate-950/75 border border-emerald-800/60 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 leading-tight">
                        <p className="text-[11px] font-mono font-bold text-emerald-300 truncate">
                          {item.nomor}
                        </p>
                        <p className="text-xs font-semibold text-white truncate">
                          {item.namaPemohon}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[11px] font-semibold shrink-0 whitespace-nowrap">
                        {item.status === 'BERKAS_DITUTUP'
                          ? 'Ambil BA'
                          : 'Ambil PBT'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="lg:flex-1 lg:min-h-0 bg-slate-900/90 border border-slate-800 rounded-xl p-2.5 flex flex-col gap-1.5 overflow-hidden">
              <div className="shrink-0 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <CalendarClock
                    className="w-4 h-4 text-blue-400 shrink-0"
                    aria-hidden="true"
                  />
                  <h2 className="text-sm font-bold text-white truncate">
                    Pembaruan Terbaru
                  </h2>
                </div>
                {board.recentUpdates.length > limits.recentUpdateItems && (
                  <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                    {board.recentUpdates.length} aktivitas
                  </span>
                )}
              </div>

              {board.recentUpdates.length === 0 ? (
                <div className="flex-1 flex items-center justify-center rounded-lg bg-slate-950/40 border border-slate-800/70 px-3 py-2 text-center">
                  <p className="text-xs text-slate-400">
                    Belum ada pembaruan aktivitas terbaru.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-800/80 lg:min-h-0 lg:overflow-hidden">
                  {visibleUpdates.map((log) => (
                    <li
                      key={log.id}
                      className="py-1.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono font-bold text-blue-300 truncate">
                          {log.nomorPermohonan}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-400 tabular-nums shrink-0">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {formatRelativeTimeId(log.kapan)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 truncate leading-snug">
                        {log.ringkasan}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Bilah Kaki Ringkas */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-slate-950/90 px-4 lg:px-5 py-1.5">
        <div className="w-full max-w-[1920px] mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <p className="truncate">
            Layar informasi umum · Otomatis diperbarui setiap 15 detik · Tanpa menampilkan data pribadi pemohon
          </p>
          <p className="tabular-nums shrink-0">
            {paused
              ? 'Pembaruan & pergantian halaman dijeda'
              : hasAnyOverflow
              ? `Pergantian halaman otomatis setiap ${ROTATE_INTERVAL_MS / 1000} detik`
              : 'Semua berkas tampil di 1 layar penuh'}
          </p>
        </div>
      </footer>
    </div>
  );
}
