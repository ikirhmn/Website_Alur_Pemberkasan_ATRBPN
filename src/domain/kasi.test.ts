import test from "node:test";
import assert from "node:assert/strict";
import type { Permohonan, PublicUser, StatusLog } from "./types";
import {
  computeKasiDashboardStats,
  computeLaporanBulanan,
  computePetugasScoringSummary,
  findScheduleConflicts,
  generateLaporanCsv,
  generateNomorSuratTugas,
  getPeringatanOtomatis,
  getWeekBounds,
  recommendPetugasForPermohonan,
} from "./kasi";

const users: PublicUser[] = [
  {
    id: "usr-petugas-1",
    nama: "Budi Santoso, S.T.",
    email: "petugas@bpn.go.id",
    role: "PETUGAS_UKUR",
    aktif: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "usr-petugas-2",
    nama: "Dedi Kurniawan, S.T.",
    email: "dedi@bpn.go.id",
    role: "PETUGAS_UKUR",
    aktif: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
  {
    id: "usr-kjsb-1",
    nama: "Rina Kusuma",
    email: "kjsb@bpn.go.id",
    role: "KJSB",
    aktif: true,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  },
];

function makePermohonan(overrides: Partial<Permohonan>): Permohonan {
  return {
    id: "prm-x",
    nomor: "2026/BPN-5203/010",
    namaPemohon: "Pemohon Uji",
    nik: "5203011205880004",
    kontakWa: "081234567890",
    kontakEmail: "uji@mail.id",
    alamatLokasi: "Jl. Uji No. 1",
    koordinat: { lat: -6.9, lng: 107.6 },
    status: "LUNAS",
    jenisPetugas: "ASN",
    jadwal: "2026-12-11T09:00:00+08:00",
    petugasId: null,
    createdAt: "2026-12-01T08:00:00.000Z",
    updatedAt: "2026-12-01T08:00:00.000Z",
    ...overrides,
  };
}

test("recommendPetugasForPermohonan memilih petugas ASN tersedia dengan beban kerja paling sedikit", () => {
  const target = makePermohonan({
    id: "prm-target",
    jadwal: "2026-12-11T10:00:00+08:00",
  });
  const list: Permohonan[] = [
    target,
    // Budi bentrok tanggal 2026-12-11 dan punya 2 tugas aktif
    makePermohonan({
      id: "prm-b1",
      nomor: "2026/BPN-5203/005",
      status: "SURAT_TUGAS_TERBIT",
      petugasId: "usr-petugas-1",
      jadwal: "2026-12-11T09:00:00+08:00",
    }),
    makePermohonan({
      id: "prm-b2",
      nomor: "2026/BPN-5203/007",
      status: "PENGOLAHAN_DATA",
      petugasId: "usr-petugas-1",
      jadwal: "2026-12-06T09:00:00+08:00",
    }),
  ];

  const rec = recommendPetugasForPermohonan(target, users, list);
  assert.equal(rec.recommendedUser?.id, "usr-petugas-2");
  assert.equal(rec.candidates[0].available, true);
  assert.equal(rec.candidates[0].activeWorkload, 0);
});

test("getPeringatanOtomatis mendeteksi BA Lapangan belum dibuat di hari H dan verifikasi lewat H+1", () => {
  const todayJobNoBa = makePermohonan({
    id: "prm-today",
    status: "SURAT_TUGAS_TERBIT",
    jadwal: "2026-12-09T13:30:00+08:00",
    petugasId: "usr-petugas-1",
  });
  const todayWarnings = getPeringatanOtomatis(todayJobNoBa, "2026-12-09");
  assert.equal(
    todayWarnings.some((w) => w.kode === "BA_BELUM_DIBUAT"),
    true,
  );
  assert.equal(
    todayWarnings.some((w) => w.kode === "VERIFIKASI_LEWAT_H1"),
    false,
  );

  const lateVerification = makePermohonan({
    id: "prm-late",
    status: "PENGOLAHAN_DATA",
    jadwal: "2026-12-06T09:30:00+08:00",
    petugasId: "usr-petugas-1",
  });
  const lateWarnings = getPeringatanOtomatis(lateVerification, "2026-12-09");
  assert.equal(
    lateWarnings.some((w) => w.kode === "VERIFIKASI_LEWAT_H1"),
    true,
  );
  assert.equal(
    lateWarnings.some((w) => w.kode === "BA_BELUM_DIBUAT"),
    false,
  );

  const verifiedDone = makePermohonan({
    id: "prm-ok",
    status: "BERKAS_DITUTUP",
    jadwal: "2026-12-03T10:00:00+08:00",
    petugasId: "usr-kjsb-1",
  });
  assert.equal(getPeringatanOtomatis(verifiedDone, "2026-12-09").length, 0);
});

test("findScheduleConflicts mendeteksi bentrok petugas di tanggal yang sama", () => {
  const p1 = makePermohonan({
    id: "p1",
    nomor: "001",
    status: "SURAT_TUGAS_TERBIT",
    petugasId: "usr-petugas-1",
    jadwal: "2026-12-11T09:00:00+08:00",
  });
  const p2 = makePermohonan({
    id: "p2",
    nomor: "002",
    status: "LUNAS",
    petugasId: "usr-petugas-1",
    jadwal: "2026-12-11T14:00:00+08:00",
  });
  const conflicts = findScheduleConflicts([p1, p2]);
  assert.deepEqual(conflicts.get("p1"), ["002"]);
  assert.deepEqual(conflicts.get("p2"), ["001"]);
});

test("computeKasiDashboardStats, getWeekBounds, dan generateNomorSuratTugas bekerja akurat", () => {
  const week = getWeekBounds("2026-12-09");
  assert.equal(week.monday, "2026-12-07");
  assert.equal(week.sunday, "2026-12-13");
  assert.equal(week.days.length, 7);

  const nomor = generateNomorSuratTugas(
    [
      {
        suratTugas: {
          nomorSuratTugas: "ST/2026/BPN-5203/002",
          tanggalSuratTugas: "2026-12-08",
          petugasId: "usr-petugas-1",
          petugasNama: "Budi",
          jenisPetugas: "ASN",
          sudahTte: true,
          diterbitkanOlehUserId: "usr-kasi-1",
          diterbitkanOlehNama: "Kasi",
          diterbitkanAt: "2026-12-08T08:00:00.000Z",
        },
      },
    ],
    2026,
  );
  assert.equal(nomor, "ST/2026/BPN-5203/003");

  const stats = computeKasiDashboardStats(
    [
      makePermohonan({
        id: "p-today",
        status: "SURAT_TUGAS_TERBIT",
        jadwal: "2026-12-09T10:00:00+08:00",
        petugasId: "usr-petugas-1",
      }),
      makePermohonan({
        id: "p-kartir",
        status: "PENGOLAHAN_DATA",
        jadwal: "2026-12-07T09:00:00+08:00",
        petugasId: "usr-petugas-1",
      }),
    ],
    "2026-12-09",
  );
  assert.equal(stats.totalPermohonan, 2);
  assert.equal(stats.jadwalHariIni.length, 1);
  assert.equal(stats.jadwalMingguIni.length, 2);
  assert.equal(stats.antrianVerifikasiKartir.length, 1);
  assert.equal(stats.berkasTerlambat.length, 2);
});

test("computePetugasScoringSummary dan generateLaporanCsv menghasilkan ringkasan & CSV valid", () => {
  const list: Permohonan[] = [
    makePermohonan({
      id: "p-done",
      nomor: "2026/BPN-5203/008",
      status: "BERKAS_DITUTUP",
      jenisPetugas: "KJSB",
      petugasId: "usr-kjsb-1",
      jadwal: "2026-12-03T10:00:00+08:00",
      verifikasiAt: "2026-12-04T07:00:00.000Z",
      penilaianPetugas: {
        skor: 5,
        catatan: "Sangat rapi dan tepat waktu.",
        dinilaiOlehUserId: "usr-kasi-1",
        dinilaiOlehNama: "Kasi",
        dinilaiAt: "2026-12-07T08:00:00.000Z",
      },
    }),
    makePermohonan({
      id: "p-late",
      nomor: "2026/BPN-5203/007",
      status: "PENGOLAHAN_DATA",
      jenisPetugas: "ASN",
      petugasId: "usr-petugas-1",
      jadwal: "2026-12-06T09:30:00+08:00",
    }),
  ];

  const logs: StatusLog[] = [
    {
      id: "l1",
      permohonanId: "p-late",
      nomorPermohonan: "2026/BPN-5203/007",
      dariStatus: "PENGOLAHAN_DATA",
      keStatus: "VERIFIKASI_GAGAL",
      olehUserId: "usr-kasi-1",
      olehNama: "Kasi",
      olehRole: "KASI",
      kapan: "2026-12-08T09:00:00.000Z",
      catatan: "Perlu perbaikan garis batas",
    },
  ];

  const scoring = computePetugasScoringSummary(users, list, logs, "2026-12-09");
  const kjsbRow = scoring.find((r) => r.user.id === "usr-kjsb-1");
  const budiRow = scoring.find((r) => r.user.id === "usr-petugas-1");

  assert.equal(kjsbRow?.tugasSelesai, 1);
  assert.equal(kjsbRow?.ketepatanWaktuPersen, 100);
  assert.equal(kjsbRow?.rataRataSkor, 5);
  assert.equal(budiRow?.verifikasiGagalCount, 1);
  assert.equal(budiRow?.ketepatanWaktuPersen, 0);

  const laporan = computeLaporanBulanan(
    list,
    users,
    logs,
    "2026-12",
    "2026-12-09",
  );
  assert.equal(laporan.totalBerkas, 2);
  assert.equal(laporan.daftarTunggakan.length, 1);

  const csv = generateLaporanCsv(laporan, "Desember 2026");
  assert.equal(csv.startsWith("\uFEFF"), true);
  assert.equal(csv.includes("REKAP PER STATUS"), true);
  assert.equal(csv.includes("2026/BPN-5203/007"), true);
});
