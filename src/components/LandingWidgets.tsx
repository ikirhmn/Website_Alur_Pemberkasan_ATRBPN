import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Search } from "lucide-react";

export function CekBerkas() {
  const [nomor, setNomor] = useState("");

  function cari(e: FormEvent) {
    e.preventDefault();
    if (nomor.trim()) {
      window.location.hash = `/lacak-publik?nomor=${encodeURIComponent(nomor.trim())}`;
    }
  }

  return (
    <form
      onSubmit={cari}
      className="mt-8 flex items-center gap-2 max-w-lg rounded-full bg-white p-2 shadow-xl shadow-blue-900/10"
    >
      <Search
        className="w-5 h-5 ml-3 shrink-0 text-slate-400"
        aria-hidden="true"
      />
      <input
        value={nomor}
        onChange={(e) => setNomor(e.target.value)}
        required
        aria-label="Nomor berkas"
        placeholder="Ketik nomor berkasmu"
        className="flex-1 min-w-0 min-h-[44px] bg-transparent text-sm border-0"
        style={{ borderRadius: 999 }}
      />
      <button
        type="submit"
        className="px-6 min-h-[44px] rounded-full bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold cursor-pointer"
      >
        Cek
      </button>
    </form>
  );
}

const TAHAP = [
  {
    emoji: "📥",
    judul: "Terima berkas",
    isi: "Petugas loket menerima dan memeriksa kelengkapan dokumenmu.",
    kamu: "Siapkan dokumen persyaratan.",
  },
  {
    emoji: "🗓️",
    judul: "Atur jadwal",
    isi: "Jadwal pengukuran di lokasi ditentukan.",
    kamu: "Pastikan nomor WhatsApp aktif.",
  },
  {
    emoji: "💳",
    judul: "Tagihan",
    isi: "Tagihan biaya pengukuran diterbitkan.",
    kamu: "Bayar sebelum batas waktu.",
  },
  {
    emoji: "🧑‍💼",
    judul: "Tunjuk petugas",
    isi: "Petugas ukur BPN atau KJSB ditugaskan.",
    kamu: "Tunggu info petugas.",
  },
  {
    emoji: "📏",
    judul: "Ukur di lapangan",
    isi: "Petugas mengukur bidang tanah sesuai jadwal.",
    kamu: "Hadir dan tunjukkan patok batas.",
  },
  {
    emoji: "🗺️",
    judul: "Periksa gambar",
    isi: "Gambar hasil ukur diperiksa.",
    kamu: "Tidak ada, cukup pantau statusnya.",
  },
  {
    emoji: "🎉",
    judul: "Serahkan hasil",
    isi: "Hasil pengukuran diserahkan kepada pemohon.",
    kamu: "Ambil hasil di loket.",
  },
];

export function AlurInteraktif() {
  const [aktif, setAktif] = useState(0);
  const t = TAHAP[aktif];

  return (
    <section id="alur" className="scroll-mt-28">
      <h2 className="text-4xl sm:text-5xl font-extrabold tracking-tighter">
        7 langkah, beres.
      </h2>
      <p className="mt-3 text-slate-600">
        Klik tiap langkah untuk melihat detailnya.
      </p>

      <ol className="sm:hidden mt-8 space-y-2">
        {TAHAP.map((item, i) => (
          <li
            key={item.judul}
            className={`rounded-3xl overflow-hidden ${i === aktif ? "petak text-white" : "bg-white"}`}
          >
            <button
              type="button"
              onClick={() => setAktif(i)}
              aria-expanded={i === aktif}
              className="w-full min-h-[64px] px-4 flex items-center gap-3 text-left cursor-pointer"
            >
              <span
                className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-lg ${i === aktif ? "bg-lime-300" : "bg-blue-50"}`}
              >
                {item.emoji}
              </span>
              <span className="flex-1 font-bold">{item.judul}</span>
              <span className="text-xs opacity-60">0{i + 1}</span>
            </button>
            {i === aktif && (
              <div className="muncul px-4 pb-5 space-y-3">
                <p className="text-sm text-blue-100/85">{item.isi}</p>
                <div className="rounded-2xl bg-white/10 p-4">
                  <p className="text-xs text-blue-200">
                    Yang perlu kamu lakukan
                  </p>
                  <p className="mt-1 text-sm font-bold">{item.kamu}</p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="hidden sm:block relative mt-10">
        <div
          className="absolute left-0 right-0 top-7 h-1 rounded-full bg-white"
          aria-hidden="true"
        />
        <div
          className="absolute left-0 top-7 h-1 rounded-full bg-blue-600 transition-all duration-500"
          style={{ width: `${(aktif / 6) * 100}%` }}
          aria-hidden="true"
        />
        <div className="relative flex justify-between">
          {TAHAP.map((item, i) => (
            <button
              key={item.judul}
              type="button"
              onClick={() => setAktif(i)}
              aria-label={`Langkah ${i + 1}: ${item.judul}`}
              aria-pressed={i === aktif}
              className={`w-11 h-11 sm:w-14 sm:h-14 rounded-full text-lg sm:text-2xl flex items-center justify-center shadow-md transition-all cursor-pointer ${
                i === aktif
                  ? "bg-lime-300 scale-125"
                  : i < aktif
                    ? "bg-blue-600"
                    : "bg-white hover:scale-110"
              }`}
            >
              {item.emoji}
            </button>
          ))}
        </div>
      </div>

      <div
        key={aktif}
        className="muncul mt-10 petak text-white rounded-[2.5rem] p-8 sm:p-12 hidden sm:grid md:grid-cols-[1.5fr_1fr] gap-8"
      >
        <div>
          <p className="text-lime-300 font-extrabold">
            Langkah {aktif + 1} dari 7
          </p>
          <h3 className="mt-2 text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t.judul}
          </h3>
          <p className="mt-4 text-lg text-blue-100/85">{t.isi}</p>
        </div>
        <div className="rounded-3xl bg-white/10 p-6">
          <p className="text-xs text-blue-200">Yang perlu kamu lakukan</p>
          <p className="mt-2 text-lg font-bold">{t.kamu}</p>
        </div>
        <div className="md:col-span-2 flex justify-between">
          <button
            type="button"
            onClick={() => setAktif(aktif - 1)}
            disabled={aktif === 0}
            className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-full border border-white/25 text-sm font-bold disabled:opacity-30 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Sebelumnya
          </button>
          <button
            type="button"
            onClick={() => setAktif((aktif + 1) % 7)}
            className="inline-flex items-center gap-2 px-5 min-h-[46px] rounded-full bg-lime-300 text-blue-950 text-sm font-bold cursor-pointer"
          >
            {aktif === 6 ? "Ulangi" : "Berikutnya"}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
