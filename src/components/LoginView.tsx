import { useState, type FormEvent } from 'react';
import { Lock, Mail, ArrowRight, Monitor, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { PublicUser } from '../domain/types';
import { AtrBpnLogo } from './AtrBpnLogo';
import { TermTooltip } from './TermTooltip';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<PublicUser>;
  onOpenTvLive?: () => void;
  onOpenLacakPublik?: () => void;
}

export function LoginView({
  onLogin,
  onOpenTvLive,
  onOpenLacakPublik,
}: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal masuk ke sistem.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f6fa] text-slate-900 flex flex-col justify-center py-8 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Panel Kiri: Identitas & Alur Kerja Singkat */}
        <section className="lg:col-span-6 bg-slate-950 text-slate-100 rounded-xl border border-slate-800 p-7 sm:p-9 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3.5">
              <AtrBpnLogo className="w-12 h-12" onDark />
              <div>
                <p className="text-sm font-medium text-blue-300">
                  Kementerian ATR / BPN · Kantor Pertanahan
                </p>
                <h1 className="text-xl font-bold tracking-tight text-white">
                  Layanan Pengukuran Terjadwal
                </h1>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-snug text-balance">
                Kelola Permohonan Pengukuran Lebih Mudah &amp; Terpantau
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Satu meja kerja untuk penerimaan berkas di loket, penjadwalan,
                penerbitan{' '}
                <TermTooltip
                  term="Surat tugas"
                  className="text-blue-200 font-medium"
                />{' '}
                petugas BPN atau{' '}
                <TermTooltip term="KJSB" className="text-blue-200 font-medium" />,
                hingga penyerahan kutipan{' '}
                <TermTooltip term="PBT" className="text-blue-200 font-medium" />.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-800/90 pt-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-300">
              Gambaran Alur Layanan
            </h3>
            <ol className="space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-blue-800 text-white font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  1
                </span>
                <div>
                  <p className="font-semibold text-white">
                    Loket terima, cek berkas &amp; atur jadwal
                  </p>
                  <p className="text-slate-300">
                    Pemohon menyerahkan berkas fisik ke loket, lalu dijadwalkan ke hari kerja.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-blue-800 text-white font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  2
                </span>
                <div>
                  <p className="font-semibold text-white">
                    Kasi tunjuk petugas &amp; pengukuran lapangan
                  </p>
                  <p className="text-slate-300">
                    Petugas ukur mengisi berita acara lapangan dan mengunggah gambar hasil ukur.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-blue-800 text-white font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                  3
                </span>
                <div>
                  <p className="font-semibold text-white">
                    Periksa gambar &amp; serahkan hasil akhir
                  </p>
                  <p className="text-slate-300">
                    Setelah gambar lolos pemeriksaan Kasi, loket menyerahkan hasil ke pemohon.
                  </p>
                </div>
              </li>
            </ol>

            {(onOpenLacakPublik || onOpenTvLive) && (
              <div className="pt-3 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {onOpenLacakPublik && (
                  <button
                    type="button"
                    onClick={onOpenLacakPublik}
                    className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-blue-800 hover:bg-blue-700 border border-blue-700 text-sm font-semibold text-white transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Cek Status Berkas</span>
                  </button>
                )}
                {onOpenTvLive && (
                  <button
                    type="button"
                    onClick={onOpenTvLive}
                    className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-sm font-semibold text-blue-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <Monitor className="w-4 h-4 text-blue-400 shrink-0" aria-hidden="true" />
                    <span>TV Live Kantor</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Panel Kanan: Formulir Masuk */}
        <section className="lg:col-span-6 bg-white rounded-xl border border-slate-200 shadow-xs p-7 sm:p-10 flex flex-col justify-center gap-8">
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900">
                Masuk ke Dashboard
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Gunakan email dinas dan kata sandi sesuai peran kerja Anda.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2.5"
              >
                <ShieldAlert
                  className="w-5 h-5 shrink-0 mt-0.5 text-red-700"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Alamat Email
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="nama@bpn.go.id"
                    className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock
                    className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-3.5 py-2.5 min-h-[46px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="border-t border-slate-200 pt-5 flex items-start gap-2.5 text-sm text-slate-600">
            <ShieldCheck
              className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Akses khusus petugas Kantor Pertanahan dan mitra KJSB terdaftar.
              Jika lupa kata sandi atau membutuhkan akun baru, silakan hubungi
              Admin Kantor Pertanahan.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
