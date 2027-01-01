import { useState } from "react";
import type { LaporanBulananData } from "../../domain/kasi";
import {
  getStepperState,
  PLAIN_STATUS_GROUPS,
} from "../../domain/statusDisplay";
import type { Permohonan } from "../../domain/types";

const WARNA = [
  "#0c3c6c",
  "#b45424",
  "#0c9ccc",
  "#fccc24",
  "#4c90d0",
  "#7c6bc4",
  "#84cc3c",
  "#2f8f4e",
  "#98a1b0",
  "#dc2626",
];
const KARTU = "bg-white rounded-[2rem] p-6 shadow-lg shadow-blue-900/5";

const TAHAP = [
  "Terima berkas",
  "Atur jadwal",
  "Tagihan",
  "Tunjuk petugas",
  "Ukur lapangan",
  "Periksa gambar",
  "Serahkan hasil",
];

interface Props {
  laporan: LaporanBulananData;
  permohonanList: Permohonan[];
  onOpenDetail: (permohonanId: string) => void;
}

export function LaporanGrafik({
  laporan,
  permohonanList,
  onOpenDetail,
}: Props) {
  const [pilih, setPilih] = useState<number | null>(null);
  const lewat = new Set(laporan.daftarTunggakan.map((t) => t.permohonan.id));
  const berhenti = PLAIN_STATUS_GROUPS.filter((g) =>
    ["selesai", "ditutup", "dibatalkan"].includes(g.key),
  ).flatMap((g) => g.statuses);
  const aktif = permohonanList.filter(
    (p) =>
      (laporan.bulan === "SEMUA" ||
        (p.jadwal ?? p.createdAt).startsWith(laporan.bulan)) &&
      !berhenti.includes(p.status),
  );
  const tahapan = TAHAP.map((nama, i) => {
    const berkas = aktif.filter(
      (p) =>
        getStepperState(p).steps.find((s) => s.state === "current")?.number ===
        i + 1,
    );
    return {
      nama,
      berkas,
      telat: berkas.filter((p) => lewat.has(p.id)).length,
    };
  });
  const tahapMax = Math.max(1, ...tahapan.map((t) => t.berkas.length));

  const grup = PLAIN_STATUS_GROUPS.map((g, i) => ({
    key: g.key,
    label: g.label,
    warna: WARNA[i % WARNA.length],
    jumlah: laporan.rekapPerStatus
      .filter((r) => g.statuses.includes(r.status))
      .reduce((a, r) => a + r.jumlah, 0),
  }));
  const total = laporan.totalBerkas;
  const ambil = (key: string) => grup.find((g) => g.key === key)?.jumlah ?? 0;
  const selesai = ambil("selesai");
  const proses = total - selesai - ambil("ditutup") - ambil("dibatalkan");
  const persen = total ? Math.round((selesai / total) * 100) : 0;

  let awal = 0;
  const irisan = grup
    .filter((g) => g.jumlah > 0)
    .map((g) => {
      const dari = awal;
      awal += (g.jumlah / total) * 100;
      return `${g.warna} ${dari}% ${awal}%`;
    });

  const sekarang = new Date();
  const bulan = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(sekarang.getFullYear(), sekarang.getMonth() - 5 + i, 1);
    const kunci = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    return {
      kunci,
      nama: d.toLocaleDateString("id-ID", { month: "short" }),
      jumlah: permohonanList.filter((p) => p.createdAt.startsWith(kunci))
        .length,
    };
  });
  const puncak = Math.max(1, ...bulan.map((b) => b.jumlah));
  const bebanMax = Math.max(
    1,
    ...laporan.rekapPerPetugas.map((p) => p.totalTugas),
  );

  return (
    <div className="space-y-4">
      <div className={KARTU}>
        <h3 className="text-lg font-extrabold">Posisi berkas per tahapan</h3>
        <p className="text-sm text-slate-500">
          Klik angka untuk melihat daftar berkasnya.
        </p>
        <div className="mt-6 overflow-x-auto pb-2">
          <div className="flex min-w-[46rem]">
            {tahapan.map((t, i) => (
              <div
                key={t.nama}
                className="relative flex-1 flex flex-col items-center text-center"
              >
                <span className="h-10 text-sm font-bold leading-tight">
                  {t.nama}
                </span>
                {i < 6 && (
                  <span
                    className="absolute top-[4.4rem] left-1/2 w-full h-0.5 bg-blue-200"
                    aria-hidden="true"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setPilih(pilih === i ? null : i)}
                  aria-pressed={pilih === i}
                  aria-label={`${t.nama}: ${t.berkas.length} berkas`}
                  className={`relative mt-2 w-14 h-14 rounded-full border-2 text-lg font-extrabold transition-all cursor-pointer hover:scale-110 ${
                    pilih === i
                      ? "bg-lime-300 border-lime-300 text-blue-950"
                      : "bg-white border-blue-800 text-blue-950"
                  }`}
                >
                  {t.berkas.length}
                </button>
                <span
                  className={`mt-3 text-xs font-semibold ${t.telat ? "text-red-600" : "text-slate-400"}`}
                >
                  {t.telat} terlambat
                </span>
              </div>
            ))}
            <div className="ml-3 w-28 h-28 shrink-0 self-center rounded-full bg-blue-950 text-white flex flex-col items-center justify-center">
              <span className="text-xs font-bold">SELESAI</span>
              <span className="text-3xl font-extrabold text-lime-300">
                {selesai}
              </span>
            </div>
          </div>
        </div>
        {pilih !== null && (
          <ul className="muncul mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {tahapan[pilih].berkas.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onOpenDetail(p.id)}
                  className="w-full flex justify-between gap-3 py-3 text-sm text-left hover:text-blue-700 cursor-pointer"
                >
                  <span className="font-semibold">{p.namaPemohon}</span>
                  <span className="text-slate-500 tabular-nums">{p.nomor}</span>
                </button>
              </li>
            ))}
            {tahapan[pilih].berkas.length === 0 && (
              <li className="py-3 text-sm text-slate-500">
                Tidak ada berkas di tahap ini.
              </li>
            )}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total berkas",
            nilai: total,
            gaya: "bg-blue-950 text-white",
          },
          { label: "Dalam proses", nilai: proses, gaya: "bg-white" },
          {
            label: "Selesai",
            nilai: selesai,
            gaya: "bg-lime-300 text-blue-950",
          },
          {
            label: "Terlambat",
            nilai: laporan.daftarTunggakan.length,
            gaya: "bg-white text-red-700",
          },
        ].map((k) => (
          <div
            key={k.label}
            className={`rounded-[2rem] p-6 shadow-lg shadow-blue-900/5 ${k.gaya}`}
          >
            <p className="text-sm font-semibold opacity-75">{k.label}</p>
            <p className="mt-2 text-5xl font-extrabold tracking-tighter tabular-nums">
              {k.nilai}
            </p>
          </div>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <div className={KARTU}>
          <h3 className="text-lg font-extrabold">Sebaran status</h3>
          <div className="mt-6 flex flex-col sm:flex-row items-center gap-8">
            <div
              className="relative w-44 h-44 shrink-0 rounded-full"
              role="img"
              aria-label={`${persen}% berkas selesai`}
              style={{
                background: irisan.length
                  ? `conic-gradient(${irisan.join(",")})`
                  : "#e5e8ee",
              }}
            >
              <div className="absolute inset-6 rounded-full bg-white flex flex-col items-center justify-center">
                <span className="text-3xl font-extrabold">{persen}%</span>
                <span className="text-xs text-slate-500">selesai</span>
              </div>
            </div>
            <ul className="w-full space-y-2 text-sm">
              {grup
                .filter((g) => g.jumlah > 0)
                .map((g) => (
                  <li key={g.key} className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 shrink-0 rounded-full"
                      style={{ background: g.warna }}
                    />
                    <span className="flex-1 text-slate-600">{g.label}</span>
                    <strong className="tabular-nums">{g.jumlah}</strong>
                  </li>
                ))}
              {total === 0 && (
                <li className="text-slate-500">
                  Belum ada berkas pada periode ini.
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className={KARTU}>
          <h3 className="text-lg font-extrabold">
            Berkas masuk 6 bulan terakhir
          </h3>
          <div className="mt-6 h-44 flex items-end gap-3">
            {bulan.map((b) => (
              <div
                key={b.kunci}
                className="flex-1 h-full flex flex-col items-center justify-end gap-2"
              >
                <span className="text-sm font-bold tabular-nums">
                  {b.jumlah}
                </span>
                <div
                  className="w-full max-w-10 rounded-full bg-gradient-to-t from-blue-800 to-blue-400 transition-all"
                  style={{
                    height: `${Math.max(4, (b.jumlah / puncak) * 70)}%`,
                  }}
                />
                <span className="text-xs text-slate-500">{b.nama}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className={KARTU}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-extrabold">Beban per tahapan</h3>
          <p className="text-xs font-semibold text-slate-500">
            <span className="inline-block w-3 h-3 rounded-full bg-blue-800 align-middle mr-1" />
            Tepat waktu
            <span className="inline-block w-3 h-3 rounded-full bg-red-500 align-middle ml-4 mr-1" />
            Terlambat
          </p>
        </div>
        <ul className="mt-5 space-y-4">
          {tahapan.map((t) => (
            <li key={t.nama} className="text-sm">
              <div className="flex justify-between">
                <span className="font-semibold">{t.nama}</span>
                <strong>{t.berkas.length}</strong>
              </div>
              <span className="mt-1.5 flex h-3 rounded-full bg-slate-100 overflow-hidden">
                <span
                  className="bg-blue-800"
                  style={{
                    width: `${((t.berkas.length - t.telat) / tahapMax) * 100}%`,
                  }}
                />
                <span
                  className="bg-red-500"
                  style={{ width: `${(t.telat / tahapMax) * 100}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={KARTU}>
        <h3 className="text-lg font-extrabold">Beban kerja petugas</h3>
        <ul className="mt-5 space-y-4">
          {laporan.rekapPerPetugas.map((p) => (
            <li
              key={p.petugasId}
              className="grid sm:grid-cols-[14rem_1fr_9rem] items-center gap-2 sm:gap-4 text-sm"
            >
              <span className="font-semibold truncate">{p.nama}</span>
              <span className="flex h-3 rounded-full bg-slate-100 overflow-hidden">
                <span
                  className="bg-lime-300"
                  style={{ width: `${(p.selesai / bebanMax) * 100}%` }}
                />
                <span
                  className="bg-blue-600"
                  style={{ width: `${(p.berjalan / bebanMax) * 100}%` }}
                />
              </span>
              <span className="text-slate-500 sm:text-right">
                {p.selesai} selesai · {p.berjalan} jalan
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
