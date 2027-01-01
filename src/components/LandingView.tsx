import {
  ArrowRight,
  FileCheck2,
  Mail,
  Map,
  MapPin,
  Phone,
  Repeat,
  Ruler,
  Scale,
  Search,
} from "lucide-react";
import { AtrBpnLogo } from "./AtrBpnLogo";

interface LandingViewProps {
  onLogin: () => void;
  onCekStatus: () => void;
}

const LAYANAN = [
  {
    Icon: Ruler,
    judul: "Pengukuran & pemetaan",
    isi: "Mengukur bidang tanah dan memetakan batasnya.",
  },
  {
    Icon: FileCheck2,
    judul: "Pendaftaran tanah",
    isi: "Pendaftaran pertama kali hingga terbit sertipikat.",
  },
  {
    Icon: Repeat,
    judul: "Peralihan hak",
    isi: "Balik nama karena jual beli, hibah, atau warisan.",
  },
  {
    Icon: Scale,
    judul: "Sengketa pertanahan",
    isi: "Pengaduan dan mediasi masalah tanah.",
  },
];

const ALUR = [
  "Terima berkas",
  "Atur jadwal",
  "Tagihan",
  "Tunjuk petugas",
  "Ukur di lapangan",
  "Periksa gambar",
  "Serahkan hasil",
];

function gulir(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
}

export function LandingView({ onLogin, onCekStatus }: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#f3f7f1] text-blue-950 overflow-x-hidden">
      <style>{`@keyframes jalan { to { transform: translateX(-50%); } }
        @media (prefers-reduced-motion: no-preference) { .jalan { animation: jalan 25s linear infinite; } }`}</style>

      <header className="fixed top-4 inset-x-4 z-30 max-w-5xl mx-auto flex items-center justify-between gap-3 rounded-full bg-white/75 backdrop-blur-xl border border-white shadow-lg py-2 pl-3 pr-2">
        <div className="flex items-center gap-2.5">
          <AtrBpnLogo className="w-9 h-9" />
          <span className="text-sm font-extrabold tracking-tight">
            Kantah Lotim
          </span>
        </div>
        <nav className="hidden md:flex gap-7 text-sm font-semibold">
          {[
            ["tentang", "Tentang"],
            ["layanan", "Layanan"],
            ["alur", "Alur"],
            ["kontak", "Kontak"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => gulir(id)}
              className="hover:text-blue-600 cursor-pointer"
            >
              {label}
            </button>
          ))}
        </nav>
        <button
          type="button"
          onClick={onLogin}
          className="inline-flex items-center gap-2 px-5 min-h-[42px] rounded-full bg-blue-950 text-lime-300 text-sm font-bold hover:scale-105 transition-transform cursor-pointer"
        >
          Login <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </header>

      <section className="muncul max-w-6xl mx-auto px-5 pt-36 pb-16 grid lg:grid-cols-[1.4fr_1fr] gap-12 items-center">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-lime-300 px-4 py-1.5 text-xs font-bold">
            <span className="w-2 h-2 rounded-full bg-blue-950 animate-pulse" />
            Kementerian ATR/BPN · Lombok Timur
          </p>
          <h1 className="mt-6 text-5xl sm:text-7xl font-extrabold tracking-tighter leading-[0.98]">
            Urus tanah,
            <br />
            <span className="bg-gradient-to-r from-blue-600 to-blue-400 bg-clip-text text-transparent">
              tanpa bingung.
            </span>
          </h1>
          <p className="mt-6 max-w-md text-lg text-slate-600">
            Pantau berkasmu dari loket sampai hasil diterima. Jelas tahapnya,
            jelas posisinya.
          </p>
          <div className="mt-8 flex flex-wrap gap-3 font-bold text-sm">
            <button
              type="button"
              onClick={onCekStatus}
              className="inline-flex items-center gap-2 px-7 min-h-[52px] rounded-full bg-blue-700 text-white shadow-xl shadow-blue-700/30 hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Cek status berkas
            </button>
            <button
              type="button"
              onClick={() => gulir("alur")}
              className="px-7 min-h-[52px] rounded-full bg-white border border-slate-200 cursor-pointer"
            >
              Lihat alurnya
            </button>
          </div>
        </div>

        <div className="relative">
          <div
            className="absolute -inset-6 bg-lime-300/60 blur-3xl rounded-full"
            aria-hidden="true"
          />
          <div className="relative petak rounded-[2.5rem] p-7 text-white rotate-2 hover:rotate-0 transition-transform duration-500 shadow-2xl">
            <p className="text-xs text-blue-200">Contoh tampilan status</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight">
              Berkas kamu 📍
            </p>
            <ul className="mt-6 space-y-3">
              {[
                "Terima berkas",
                "Atur jadwal",
                "Ukur di lapangan",
                "Serahkan hasil",
              ].map((t, i) => (
                <li
                  key={t}
                  className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold ${i === 2 ? "bg-lime-300 text-blue-950" : "bg-white/10"}`}
                >
                  <span>{i < 2 ? "✅" : i === 2 ? "📏" : "⏳"}</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <div
        className="-rotate-1 bg-blue-950 text-lime-300 py-4 overflow-hidden"
        aria-hidden="true"
      >
        <div className="jalan flex w-max text-lg font-extrabold uppercase whitespace-nowrap">
          {[0, 1].map((n) => (
            <span key={n} className="pr-6">
              Pengukuran ✦ Pemetaan ✦ Sertipikat ✦ Balik nama ✦ Mediasi ✦
              Pengukuran ✦ Pemetaan ✦ Sertipikat ✦ Balik nama ✦ Mediasi ✦
            </span>
          ))}
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-5 py-24 space-y-28">
        <section
          id="tentang"
          className="scroll-mt-28 grid md:grid-cols-5 gap-4"
        >
          <article className="md:col-span-3 petak text-white rounded-[2rem] p-9">
            <h2 className="text-3xl font-extrabold tracking-tight">
              Siapa kami?
            </h2>
            <p className="mt-4 text-lg text-blue-100/85 leading-relaxed">
              Kantor Pertanahan Kabupaten Lombok Timur adalah perpanjangan
              tangan ATR/BPN di kabupaten, berkantor di Selong.
            </p>
          </article>
          <article className="md:col-span-2 bg-lime-300 rounded-[2rem] p-9">
            <h2 className="text-3xl font-extrabold tracking-tight">
              ATR/BPN itu apa?
            </h2>
            <p className="mt-4 leading-relaxed">
              Kementerian Agraria dan Tata Ruang / Badan Pertanahan Nasional,
              yang mengurus pertanahan dan tata ruang di Indonesia.
            </p>
          </article>
        </section>

        <section id="layanan" className="scroll-mt-28">
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tighter">
            Butuh apa hari ini?
          </h2>
          <div className="mt-10 grid sm:grid-cols-2 gap-4">
            {LAYANAN.map(({ Icon, judul, isi }) => (
              <article
                key={judul}
                className="group bg-white rounded-[2rem] p-8 hover:bg-blue-950 hover:text-white transition-colors duration-300"
              >
                <span className="w-14 h-14 rounded-2xl bg-lime-300 text-blue-950 flex items-center justify-center group-hover:rotate-12 transition-transform">
                  <Icon className="w-7 h-7" aria-hidden="true" />
                </span>
                <h3 className="mt-8 text-2xl font-extrabold tracking-tight">
                  {judul}
                </h3>
                <p className="mt-2 opacity-70">{isi}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="alur" className="scroll-mt-28">
          <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tighter">
            7 langkah, beres.
          </h2>
          <ol className="mt-10 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ALUR.map((tahap, i) => (
              <li
                key={tahap}
                className={`rounded-[2rem] p-6 min-h-40 flex flex-col justify-between ${i === ALUR.length - 1 ? "lg:col-span-2 bg-lime-300" : "bg-white"}`}
              >
                <span className="text-5xl font-extrabold tracking-tighter text-blue-600/40">
                  0{i + 1}
                </span>
                <p className="text-lg font-bold">{tahap}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer
        id="kontak"
        className="petak text-white mx-4 mb-4 rounded-[2.5rem] px-6 py-16 text-center"
      >
        <h2 className="text-4xl sm:text-6xl font-extrabold tracking-tighter">
          Ada yang mau
          <br />
          ditanyakan?
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm font-bold">
          <a
            href="https://wa.me/6287862478020"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 min-h-[50px] rounded-full bg-lime-300 text-blue-950"
          >
            <Phone className="w-4 h-4" aria-hidden="true" />
            WhatsApp 0878-6247-8020
          </a>
          <a
            href="mailto:atrbpn.lomboktimur@gmail.com"
            className="inline-flex items-center gap-2 px-6 min-h-[50px] rounded-full border border-white/25"
          >
            <Mail className="w-4 h-4" aria-hidden="true" />
            Email
          </a>
          <a
            href="https://www.google.com/maps/search/?api=1&query=Kantor+Pertanahan+Kabupaten+Lombok+Timur"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 min-h-[50px] rounded-full border border-white/25"
          >
            <Map className="w-4 h-4" aria-hidden="true" />
            Maps
          </a>
        </div>
        <p className="mt-8 inline-flex items-center gap-2 text-sm text-blue-200">
          <MapPin className="w-4 h-4" aria-hidden="true" />
          Jl. MT. Haryono No. 3, Selong, Lombok Timur
        </p>
      </footer>
    </div>
  );
}
