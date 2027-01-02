import test from "node:test";
import assert from "node:assert/strict";
import type { Permohonan } from "./types";
import {
  ALASAN_PENGUKURAN_GAGAL,
  allPengolahanChecked,
  allPersiapanChecked,
  buildMapUrl,
  isBeritaAcaraTerlambat,
  sortTugasByJadwalAsc,
} from "./lapangan";

const basePermohonan: Permohonan = {
  id: "p-1",
  nomor: "2026/BPN-5203/001",
  namaPemohon: "Pemohon Uji",
  nik: "5203011205780001",
  kontakWa: "081234567890",
  kontakEmail: "pemohon@mail.id",
  alamatLokasi: "Jl. Uji No. 1",
  koordinat: { lat: -6.91, lng: 107.61 },
  status: "SURAT_TUGAS_TERBIT",
  jenisPetugas: "ASN",
  jadwal: "2026-12-11T09:00:00+08:00",
  petugasId: "usr-petugas-1",
  createdAt: "2026-12-01T01:00:00.000Z",
  updatedAt: "2026-12-01T01:00:00.000Z",
};

test("sortTugasByJadwalAsc mengurutkan tanggal ukur tercepat terlebih dahulu", () => {
  const list: Permohonan[] = [
    { ...basePermohonan, id: "p-late", jadwal: "2026-12-14T10:00:00+08:00" },
    { ...basePermohonan, id: "p-none", jadwal: null },
    { ...basePermohonan, id: "p-early", jadwal: "2026-12-06T09:30:00+08:00" },
  ];
  const sorted = sortTugasByJadwalAsc(list);
  assert.deepEqual(
    sorted.map((p) => p.id),
    ["p-early", "p-late", "p-none"],
  );
});

test("buildMapUrl memakai shareLocationUrl jika valid atau koordinat Google Maps", () => {
  assert.equal(
    buildMapUrl({ lat: -6.865412, lng: 107.630988 }),
    "https://www.google.com/maps/search/?api=1&query=-6.865412,107.630988",
  );
  assert.equal(
    buildMapUrl(
      { lat: -6.865412, lng: 107.630988 },
      "https://maps.app.goo.gl/xyz123",
    ),
    "https://maps.app.goo.gl/xyz123",
  );
});

test("isBeritaAcaraTerlambat mendeteksi jika tanggal BA melewati jadwal ukur", () => {
  assert.equal(
    isBeritaAcaraTerlambat("2026-12-09T13:30:00+08:00", "2026-12-09"),
    false,
  );
  assert.equal(
    isBeritaAcaraTerlambat("2026-12-09T13:30:00+08:00", "2026-12-10"),
    true,
  );
  assert.equal(isBeritaAcaraTerlambat(null, "2026-12-10"), false);
});

test("ALASAN_PENGUKURAN_GAGAL berisi 6 alasan resmi dan helper checklist bekerja akurat", () => {
  assert.equal(ALASAN_PENGUKURAN_GAGAL.length, 6);
  assert.equal(
    allPersiapanChecked({
      siapPetaKerja: true,
      siapBidangPersilSekitar: true,
      siapPetaKawasanHutan: true,
      siapPetaKawasanPerairan: true,
      siapTitikSekutu: true,
    }),
    true,
  );
  assert.equal(
    allPersiapanChecked({
      siapPetaKerja: true,
      siapBidangPersilSekitar: true,
      siapPetaKawasanHutan: false,
      siapPetaKawasanPerairan: true,
      siapTitikSekutu: true,
    }),
    false,
  );
  assert.equal(
    allPengolahanChecked({
      checkBlockAdjustment: true,
      checkPemetaanSpasialNib: true,
      checkTidakOverlapKawasan: true,
    }),
    true,
  );
});
