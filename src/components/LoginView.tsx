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
    <div
      className="petak min-h-screen text-white flex flex-col"
      style={{
        backgroundImage:
          "radial-gradient(at 0% 0%, rgb(12 156 204 / 0.5), transparent 50%), radial-gradient(at 100% 100%, rgb(252 204 36 / 0.14), transparent 45%)",
      }}
    >
      <header className="mt-4 mx-4 sm:mx-auto sm:w-full sm:max-w-5xl flex items-center justify-between rounded-full bg-white/5 backdrop-blur-xl border border-white/10 py-2 pl-3 pr-2">
        <div className="flex items-center gap-2.5">
          <AtrBpnLogo className="w-9 h-9" onDark />
          <span className="text-sm font-extrabold tracking-tight">
            Kantah Lotim
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            window.location.hash = "/";
          }}
          className="px-5 min-h-[42px] rounded-full bg-lime-300 text-blue-950 text-sm font-bold cursor-pointer"
        >
          Beranda
        </button>
      </header>

      <main className="muncul flex-1 w-full max-w-5xl mx-auto px-5 py-10 grid lg:grid-cols-2 gap-12 items-center">
        <div className="hidden lg:block">
          <p className="inline-block rounded-full bg-lime-300 text-blue-950 px-4 py-1.5 text-xs font-bold">
            Khusus petugas & mitra KJSB
          </p>
          <h1 className="mt-6 text-6xl font-extrabold tracking-tighter leading-[0.98]">
            Kerja rapi,
            <br />
            <span className="bg-gradient-to-r from-lime-300 to-blue-300 bg-clip-text text-transparent">
              berkas jalan.
            </span>
          </h1>
          <p className="mt-6 max-w-sm text-lg text-blue-100/75">
            Pantau posisi berkas, petugas, dan jadwal dalam satu tempat.
          </p>
        </div>

        <div className="w-full max-w-md mx-auto rounded-[2.5rem] bg-white/[0.06] border border-white/10 backdrop-blur-xl p-8 sm:p-10 shadow-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight">
            Halo, selamat datang 👋
          </h2>
          <p className="mt-2 mb-7 text-sm text-blue-100/70">
            Masuk dengan akun dinas Anda.
          </p>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-2xl bg-red-500/15 text-sm text-red-200 flex gap-2.5"
            >
              <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-sm font-bold mb-1.5 text-blue-100">
                Email
              </span>
              <span className="relative block">
                <Mail
                  className="w-4 h-4 text-blue-200/70 absolute left-5 top-1/2 -translate-y-1/2"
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
                  className="w-full pl-12 pr-5 min-h-[52px] text-sm border border-white/10 bg-white/10 text-white placeholder:text-blue-100/40 [color-scheme:dark]"
                  style={{ borderRadius: 999 }}
                />
              </span>
            </label>
            <label className="block">
              <span className="block text-sm font-bold mb-1.5 text-blue-100">
                Kata sandi
              </span>
              <span className="relative block">
                <Lock
                  className="w-4 h-4 text-blue-200/70 absolute left-5 top-1/2 -translate-y-1/2"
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
                  className="w-full pl-12 pr-5 min-h-[52px] text-sm border border-white/10 bg-white/10 text-white placeholder:text-blue-100/40 [color-scheme:dark]"
                  style={{ borderRadius: 999 }}
                />
              </span>
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 min-h-[52px] rounded-full bg-lime-300 hover:bg-lime-200 disabled:opacity-60 text-blue-950 text-sm font-bold shadow-xl shadow-lime-300/20 cursor-pointer"
            >
              {submitting ? "Memproses..." : "Masuk"}
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>

          {onOpenTvLive && (
            <button
              type="button"
              onClick={onOpenTvLive}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 min-h-[44px] text-sm font-bold text-lime-300 cursor-pointer"
            >
              <Monitor className="w-4 h-4" aria-hidden="true" />
              Buka TV Live
            </button>
          )}
          <p className="mt-2 text-center text-xs text-blue-100/50">
            Lupa kata sandi? Hubungi Admin Kantor Pertanahan.
          </p>
        </div>
      </main>
    </div>
  );
}
