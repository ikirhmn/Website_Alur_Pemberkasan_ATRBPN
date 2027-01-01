import { useState, type FormEvent } from "react";
import {
  Lock,
  Mail,
  ArrowRight,
  Monitor,
  Search,
  ShieldAlert,
} from "lucide-react";
import type { PublicUser } from "../domain/types";
import { AtrBpnLogo } from "./AtrBpnLogo";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onLogin(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk ke sistem.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white text-slate-900">
      <aside
        className="petak hidden lg:flex flex-col justify-between m-4 p-12 rounded-[2rem] text-white"
        style={{
          backgroundImage:
            "radial-gradient(at 15% 10%, rgb(36 151 135 / 0.55), transparent 55%), radial-gradient(at 90% 90%, rgb(121 207 189 / 0.3), transparent 50%)",
        }}
      >
        <div className="flex items-center gap-3">
          <AtrBpnLogo className="w-11 h-11" onDark />
          <p className="text-sm font-semibold leading-snug">
            Kementerian ATR/BPN
            <br />
            <span className="font-normal text-blue-200">
              Kantor Pertanahan Kabupaten Lombok Timur
            </span>
          </p>
        </div>
        <div className="max-w-md">
          <h1 className="text-5xl font-bold tracking-tight leading-[1.1]">
            Layanan Pengukuran <span className="text-blue-300">Terjadwal</span>
          </h1>
          <p className="mt-5 text-blue-100/80 leading-relaxed">
            Pantau posisi berkas, petugas, dan jadwal dalam satu tempat.
          </p>
        </div>
        <ol className="grid grid-cols-3 gap-3">
          {["Berkas masuk", "Pengukuran", "Hasil diserahkan"].map(
            (tahap, i) => (
              <li
                key={tahap}
                className="rounded-2xl border border-white/10 bg-white/5 backdrop-blur p-4"
              >
                <span className="text-xs text-blue-300 tabular-nums">
                  0{i + 1}
                </span>
                <p className="mt-2 text-sm font-medium leading-snug">{tahap}</p>
              </li>
            ),
          )}
        </ol>
      </aside>

      <main className="flex items-center justify-center px-6 py-10">
        <div className="muncul w-full max-w-sm">
          <AtrBpnLogo className="w-12 h-12 mb-6 lg:hidden" />
          <h2 className="text-3xl font-bold tracking-tight">Selamat datang</h2>
          <p className="text-sm text-slate-500 mt-1 mb-8">
            Masuk dengan akun dinas Anda.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-red-50 text-sm text-red-800 flex gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                Email
              </span>
              <span className="relative block">
                <Mail
                  className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full pl-11 pr-4 min-h-[48px] text-sm border border-slate-200 bg-slate-50 focus:bg-white"
                  style={{ borderRadius: 12 }}
                />
              </span>
            </label>
            <label className="block">
              <span className="block text-sm font-medium text-slate-700 mb-1.5">
                Kata sandi
              </span>
              <span className="relative block">
                <Lock
                  className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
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
                  className="w-full pl-11 pr-4 min-h-[48px] text-sm border border-slate-200 bg-slate-50 focus:bg-white"
                  style={{ borderRadius: 12 }}
                />
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] mt-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-xl shadow-lg shadow-blue-700/20 transition-all active:scale-[0.98] cursor-pointer"
            >
              {submitting ? "Memproses..." : "Masuk"}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-200 flex justify-center gap-6 text-sm font-medium text-slate-600">
            {onOpenLacakPublik && (
              <button
                type="button"
                onClick={onOpenLacakPublik}
                className="inline-flex items-center gap-2 min-h-[44px] hover:text-blue-700 cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                Cek status berkas
              </button>
            )}
            {onOpenTvLive && (
              <button
                type="button"
                onClick={onOpenTvLive}
                className="inline-flex items-center gap-2 min-h-[44px] hover:text-blue-700 cursor-pointer"
              >
                <Monitor className="w-4 h-4" aria-hidden="true" />
                TV Live
              </button>
            )}
          </div>
          <p className="mt-4 text-center text-xs text-slate-500">
            Lupa kata sandi atau butuh akun? Hubungi Admin Kantor Pertanahan.
          </p>
        </div>
      </main>
    </div>
  );
}
