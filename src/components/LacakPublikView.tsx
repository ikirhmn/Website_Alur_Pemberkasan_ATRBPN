import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  LogIn,
  MapPin,
  Monitor,
  Search,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import type { PublicTrackingResult } from "../domain/lacakPublik";
import { formatDateTimeId } from "../utils/formatters";
import { AtrBpnLogo } from "./AtrBpnLogo";
import { StatusBadge } from "./StatusBadge";

interface LacakPublikViewProps {
  initialNomor?: string;
  isAuthenticated: boolean;
  onLookup: (nomor: string) => Promise<PublicTrackingResult | null>;
  onLoadSamples: () => Promise<string[]>;
  onBack: () => void;
  onOpenTvLive: () => void;
  onUpdateUrlNomor: (nomor: string) => void;
}

export function LacakPublikView({
  initialNomor,
  isAuthenticated,
  onLookup,
  onLoadSamples,
  onBack,
  onOpenTvLive,
  onUpdateUrlNomor,
}: LacakPublikViewProps) {
  const [inputNomor, setInputNomor] = useState(initialNomor ?? "");
  const [searchedNomor, setSearchedNomor] = useState("");
  const [result, setResult] = useState<PublicTrackingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [samples, setSamples] = useState<string[]>([]);

  const performLookup = useCallback(
    async (rawNomor: string, syncUrl = true) => {
      const cleaned = rawNomor.trim();
      if (!cleaned) {
        setErrorMsg("Masukkan nomor permohonan terlebih dahulu.");
        setResult(null);
        setSearchedNomor("");
        return;
      }

      setLoading(true);
      setErrorMsg(null);
      setSearchedNomor(cleaned);
      if (syncUrl) {
        onUpdateUrlNomor(cleaned);
      }

      try {
        const found = await onLookup(cleaned);
        setResult(found);
      } catch (err) {
        setResult(null);
        setErrorMsg(
          err instanceof Error
            ? err.message
            : "Gagal memeriksa status berkas. Silakan coba kembali.",
        );
      } finally {
        setLoading(false);
      }
    },
    [onLookup, onUpdateUrlNomor],
  );

  useEffect(() => {
    let active = true;
    onLoadSamples()
      .then((list) => {
        if (active) setSamples(list);
      })
      .catch(() => {
        // Biarkan kosong jika gagal memuat contoh nomor
      });
    return () => {
      active = false;
    };
  }, [onLoadSamples]);

  useEffect(() => {
    if (initialNomor && initialNomor.trim()) {
      setInputNomor(initialNomor);
      void performLookup(initialNomor, false);
    }
  }, [initialNomor, performLookup]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void performLookup(inputNomor, true);
  }

  function handleSelectSample(nomor: string) {
    setInputNomor(nomor);
    void performLookup(nomor, true);
  }

  function handleReset() {
    setInputNomor("");
    setSearchedNomor("");
    setResult(null);
    setErrorMsg(null);
    onUpdateUrlNomor("");
  }

  return (
    <div className="lacak min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <a
        href="#public-tracking-main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-lg focus:bg-blue-800 focus:text-white focus:text-sm focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      {/* Header Publik */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AtrBpnLogo className="w-10 h-10" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-blue-800 whitespace-nowrap">
                ATR / BPN
              </p>
              <p className="text-sm font-bold text-slate-900 whitespace-nowrap">
                <span className="sm:hidden">Cek Status Berkas</span>
                <span className="hidden sm:inline">
                  Cek Status Berkas Pengukuran
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenTvLive}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 transition-colors cursor-pointer"
            >
              <Monitor className="w-4 h-4 text-blue-800" aria-hidden="true" />
              <span>TV Live</span>
            </button>

            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {isAuthenticated ? (
                <>
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>Dashboard</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span className="sm:hidden">Masuk</span>
                  <span className="hidden sm:inline">Masuk Petugas</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main
        id="public-tracking-main"
        tabIndex={-1}
        className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-6 focus:outline-none"
      >
        {/* Kartu Pencarian */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs p-5 sm:p-8 space-y-5">
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Lacak Progres Permohonan Anda
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Masukkan nomor permohonan yang tertera pada Tanda Terima Berkas
              atau pindai QR Code pada lembar tanda terima untuk melihat status
              terbaru tanpa perlu login.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1">
              <label htmlFor="public-nomor-input" className="sr-only">
                Nomor Permohonan
              </label>
              <Search
                className="w-5 h-5 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="public-nomor-input"
                type="text"
                value={inputNomor}
                onChange={(e) => {
                  setInputNomor(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="Contoh: 2026/BPN-5203/001"
                autoComplete="off"
                className="w-full pl-11 pr-11 py-3 min-h-[48px] text-sm sm:text-base font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
              />
              {inputNomor && (
                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Bersihkan nomor permohonan"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm sm:text-base font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              <span>{loading ? "Mencari..." : "Lacak Berkas"}</span>
            </button>
          </form>

          {errorMsg && (
            <p
              role="alert"
              className="text-sm font-medium text-red-700 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </p>
          )}

          {samples.length > 0 && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">Coba contoh nomor:</span>
              {samples.map((nomor) => (
                <button
                  key={nomor}
                  type="button"
                  onClick={() => handleSelectSample(nomor)}
                  className="px-3 py-1.5 min-h-[38px] rounded-lg bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 font-mono text-xs sm:text-sm font-semibold text-slate-800 hover:text-blue-900 tabular-nums transition-colors cursor-pointer"
                >
                  {nomor}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Catatan Privasi */}
        <div className="px-4 py-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-start gap-2.5 text-sm text-blue-950">
          <ShieldCheck
            className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="leading-relaxed">
            Demi perlindungan data pribadi, informasi sensitif seperti NIK,
            nomor telepon, email, alamat lengkap, dan catatan internal tidak
            ditampilkan pada halaman ini.
          </p>
        </div>

        {/* Status Tidak Ditemukan */}
        {!loading && searchedNomor && !result && !errorMsg && (
          <section
            role="status"
            className="bg-white border border-amber-200 rounded-xl p-6 sm:p-8 text-center space-y-2.5"
          >
            <div className="w-11 h-11 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
              <AlertCircle
                className="w-5 h-5 text-amber-700"
                aria-hidden="true"
              />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Nomor Berkas Tidak Ditemukan
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Kami tidak menemukan permohonan dengan nomor{" "}
              <span className="font-mono font-semibold text-slate-900">
                {searchedNomor}
              </span>
              . Pastikan penulisan tanda garis miring (
              <span className="font-mono">/</span>) dan angka sudah sesuai
              dengan Tanda Terima Berkas Anda.
            </p>
          </section>
        )}

        {/* Hasil Pelacakan */}
        {!loading && result && (
          <section className="muncul bg-white border border-slate-200 overflow-hidden">
            <div className="p-6 sm:p-8 space-y-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500">Nomor berkas</p>
                  <p className="text-2xl font-bold tracking-tight tabular-nums">
                    {result.nomor}
                  </p>
                  <p className="text-sm text-slate-500 mt-1">
                    {result.namaPemohonMasked}
                  </p>
                </div>
                <StatusBadge status={result.status} />
              </div>

              {result.isTerminalError && result.terminalBannerText && (
                <p
                  role="alert"
                  className="p-4 rounded-2xl bg-red-50 text-sm text-red-800"
                >
                  {result.terminalBannerText}
                </p>
              )}
              {result.tenggatBayar && (
                <p
                  role="status"
                  className="flex gap-2.5 p-4 rounded-2xl bg-amber-50 text-sm text-amber-900"
                >
                  <Clock className="w-5 h-5 shrink-0" aria-hidden="true" />
                  Bayar biaya pengukuran sebelum{" "}
                  {formatDateTimeId(result.tenggatBayar)} WITA agar berkas tidak
                  batal otomatis.
                </p>
              )}

              <ol className="flex gap-2">
                {result.phases.map((phase) => (
                  <li key={phase.id} className="flex-1 min-w-0">
                    <span
                      className={`block h-1.5 rounded-full ${phase.completed ? "bg-blue-600" : phase.current ? "bg-blue-300 animate-pulse" : "bg-slate-200"}`}
                    />
                    <span
                      className={`mt-2 flex items-start gap-1 text-[11px] sm:text-xs leading-snug ${phase.current ? "font-bold text-blue-800" : phase.completed ? "text-slate-700" : "text-slate-400"}`}
                    >
                      {phase.completed && (
                        <CheckCircle2
                          className="w-3.5 h-3.5 shrink-0 text-blue-600"
                          aria-hidden="true"
                        />
                      )}
                      {phase.label}
                    </span>
                  </li>
                ))}
              </ol>

              <dl className="grid sm:grid-cols-3 gap-5 pt-6 border-t border-slate-100">
                {[
                  {
                    Icon: MapPin,
                    label: "Wilayah",
                    value: result.lokasiSingkat,
                  },
                  {
                    Icon: Calendar,
                    label: "Jadwal ukur",
                    value: result.jadwal
                      ? `${formatDateTimeId(result.jadwal)} WITA`
                      : "Belum dijadwalkan",
                  },
                  {
                    Icon: UserCheck,
                    label: "Pelaksana",
                    value:
                      result.jenisPetugas === "KJSB"
                        ? "Petugas KJSB"
                        : result.jenisPetugas === "ASN"
                          ? "Petugas Ukur BPN"
                          : "Belum ditentukan",
                  },
                ].map(({ Icon, label, value }) => (
                  <div key={label} className="flex gap-3">
                    <span className="w-10 h-10 shrink-0 rounded-full bg-blue-50 text-blue-700 flex items-center justify-center">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <span>
                      <dt className="text-xs text-slate-500">{label}</dt>
                      <dd className="text-sm font-semibold">{value}</dd>
                    </span>
                  </div>
                ))}
              </dl>
            </div>

            <details className="border-t border-slate-100 bg-slate-50 px-6 sm:px-8">
              <summary className="py-4 text-sm font-semibold text-blue-800 cursor-pointer">
                Lihat riwayat ({result.riwayat.length})
              </summary>
              <ol className="pb-6 ml-1 border-l-2 border-slate-200">
                {[...result.riwayat].reverse().map((entry) => (
                  <li key={entry.id} className="relative pl-5 pb-5 last:pb-0">
                    <span
                      className="absolute -left-[6px] top-1.5 w-2.5 h-2.5 rounded-full bg-blue-600"
                      aria-hidden="true"
                    />
                    <time
                      dateTime={entry.kapan}
                      className="block text-xs text-slate-500"
                    >
                      {formatDateTimeId(entry.kapan)} WITA
                    </time>
                    <p className="text-sm text-slate-800 mt-0.5">
                      {entry.ringkasan}
                    </p>
                  </li>
                ))}
              </ol>
            </details>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6 text-center text-xs sm:text-sm text-slate-600">
        Layanan Informasi Publik · Pengukuran Terjadwal Kantor Pertanahan
        Kabupaten Lombok Timur (BPN)
      </footer>
    </div>
  );
}
