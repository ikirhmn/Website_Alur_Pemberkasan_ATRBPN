import test from "node:test";
import assert from "node:assert/strict";
import type { Permohonan, PublicUser } from "./types";
import {
  allValidasiChecked,
  buildSpsNotificationLinks,
  calculateSpsDates,
  computeLoketDashboardStats,
  createEmptyValidasiItems,
  findOverdueMenungguBayar,
  generateNomorPermohonan,
  getAsnAvailabilityForDate,
  isHampirLewatTenggat,
  isValidNik16,
  isWeekday,
  parseKoordinatInput,
} from "./loket";
import { ubahStatus } from "./workflow";

const basePermohonan: Permohonan = {
  id: "prm-100",
  nomor: "2026/BPN-5203/008",
  namaPemohon: "Surya Hadi",
  nik: "5203011205880004",
  kontakWa: "081234567890",
  kontakEmail: "surya@mail.id",
  alamatLokasi: "Jl. Merdeka No. 10",
  koordinat: { lat: -6.91, lng: 107.61 },
  status: "JADWAL_DIPILIH",
  jenisPetugas: "ASN",
  jadwal: "2026-12-16T09:00:00+08:00",
  petugasId: "usr-petugas-1",
  createdAt: "2026-12-01T08:00:00.000Z",
  updatedAt: "2026-12-01T08:00:00.000Z",
};

test("isValidNik16 dan generateNomorPermohonan bekerja akurat", () => {
  assert.equal(isValidNik16("5203011205880004"), true);
  assert.equal(isValidNik16("520301120588000"), false);
  assert.equal(isValidNik16("520301120588000a"), false);

  assert.equal(
    generateNomorPermohonan([{ nomor: "2026/BPN-5203/008" }], 2026),
    "2026/BPN-5203/009",
  );
  assert.equal(generateNomorPermohonan([], 2026), "2026/BPN-5203/001");
});

test("parseKoordinatInput mengurai koordinat langsung maupun link Google Maps", () => {
  const direct = parseKoordinatInput("-6.890241, 107.596812");
  assert.deepEqual(direct?.koordinat, { lat: -6.890241, lng: 107.596812 });

  const gmapsAt = parseKoordinatInput(
    "https://www.google.com/maps/@-6.917500,107.619100,17z",
  );
  assert.deepEqual(gmapsAt?.koordinat, { lat: -6.9175, lng: 107.6191 });
  assert.equal(
    gmapsAt?.shareLocationUrl,
    "https://www.google.com/maps/@-6.917500,107.619100,17z",
  );

  const gmapsQ = parseKoordinatInput(
    "https://maps.google.com/?q=-6.85912,107.595441",
  );
  assert.deepEqual(gmapsQ?.koordinat, { lat: -6.85912, lng: 107.595441 });

  assert.equal(parseKoordinatInput("bukan koordinat"), null);
});

test("allValidasiChecked hanya bernilai true jika a-h semua dicentang", () => {
  const items = createEmptyValidasiItems();
  assert.equal(allValidasiChecked(items), false);
  items.a = items.b = items.c = items.d = items.e = items.f = items.g = true;
  assert.equal(allValidasiChecked(items), false);
  items.h = true;
  assert.equal(allValidasiChecked(items), true);
});

test("isWeekday menerima Senin-Jumat dan menolak Sabtu-Minggu", () => {
  assert.equal(isWeekday("2026-12-11"), true); // Jumat
  assert.equal(isWeekday("2026-12-12"), false); // Sabtu
  assert.equal(isWeekday("2026-12-13"), false); // Minggu
  assert.equal(isWeekday("2026-12-14"), true); // Senin
});

test("getAsnAvailabilityForDate mendeteksi bentrok jadwal ASN", () => {
  const users: PublicUser[] = [
    {
      id: "usr-petugas-1",
      nama: "Budi Santoso",
      email: "petugas@bpn.go.id",
      role: "PETUGAS_UKUR",
      aktif: true,
      createdAt: "2026-11-01T00:00:00.000Z",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
  ];
  const busy = getAsnAvailabilityForDate(users, [basePermohonan], "2026-12-16");
  assert.equal(busy[0].available, false);
  assert.equal(busy[0].conflictingNomor, "2026/BPN-5203/008");

  const free = getAsnAvailabilityForDate(users, [basePermohonan], "2026-12-17");
  assert.equal(free[0].available, true);
});

test("calculateSpsDates menghitung tenggat H-1 dan pemberitahuan H-7", () => {
  const res = calculateSpsDates("2026-12-16T09:00:00+08:00");
  assert.equal(res.tenggatBayar.startsWith("2026-12-15"), true);
  assert.equal(res.tanggalPemberitahuan.startsWith("2026-12-09"), true);
});

test("buildSpsNotificationLinks menghasilkan link wa.me dan mailto lengkap", () => {
  const withSps: Permohonan = {
    ...basePermohonan,
    status: "MENUNGGU_BAYAR",
    sps: {
      nomorSps: "SPS/2026/008",
      nominal: 850000,
      tenggatBayar: "2026-12-15T16:00:00+08:00",
      tanggalPemberitahuan: "2026-12-09T09:00:00+08:00",
      terbitAt: "2026-12-09T09:00:00+08:00",
    },
  };
  const links = buildSpsNotificationLinks(withSps);
  assert.equal(
    links.waUrl.startsWith("https://wa.me/6281234567890?text="),
    true,
  );
  assert.equal(
    links.mailtoUrl.startsWith("mailto:surya%40mail.id?subject="),
    true,
  );
  assert.equal(links.messageText.includes("SPS/2026/008"), true);
});

test("findOverdueMenungguBayar dan isHampirLewatTenggat mendeteksi tenggat SPS", () => {
  const overdueItem: Permohonan = {
    ...basePermohonan,
    id: "prm-overdue",
    status: "MENUNGGU_BAYAR",
    sps: {
      nomorSps: "SPS/2026/099",
      nominal: 500000,
      tenggatBayar: "2026-12-08T16:00:00+08:00",
      tanggalPemberitahuan: "2026-12-02T09:00:00+08:00",
      terbitAt: "2026-12-02T09:00:00+08:00",
    },
  };
  const almostItem: Permohonan = {
    ...basePermohonan,
    id: "prm-almost",
    status: "MENUNGGU_BAYAR",
    sps: {
      nomorSps: "SPS/2026/100",
      nominal: 500000,
      tenggatBayar: "2026-12-11T16:00:00+08:00",
      tanggalPemberitahuan: "2026-12-05T09:00:00+08:00",
      terbitAt: "2026-12-05T09:00:00+08:00",
    },
  };

  const now = "2026-12-09T10:00:00+08:00";
  assert.equal(
    findOverdueMenungguBayar([overdueItem, almostItem], now).length,
    1,
  );
  assert.equal(isHampirLewatTenggat(almostItem, now), true);
  assert.equal(isHampirLewatTenggat(overdueItem, now), false);

  const stats = computeLoketDashboardStats([overdueItem, almostItem], now);
  assert.equal(stats.countByStatus.MENUNGGU_BAYAR, 2);
  assert.equal(stats.hampirLewatTenggat.length, 1);
});

test("KJSB dapat langsung lanjut dari JADWAL_DIPILIH ke LUNAS tanpa SPS lewat ubahStatus", () => {
  const kjsbScheduled: Permohonan = {
    ...basePermohonan,
    jenisPetugas: "KJSB",
    status: "JADWAL_DIPILIH",
  };
  const { permohonanBaru } = ubahStatus(
    kjsbScheduled,
    "LUNAS",
    "Pembayaran mengikuti mekanisme KJSB.",
    { id: "usr-loket-1", nama: "Siti", role: "LOKET" },
  );
  assert.equal(permohonanBaru.status, "LUNAS");
});
