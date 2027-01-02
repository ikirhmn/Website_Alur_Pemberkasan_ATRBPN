import test from "node:test";
import assert from "node:assert/strict";
import {
  buildReminderNotifications,
  formatRelativeTimeId,
  isNotifikasiForUser,
  mergeNotificationsForUser,
} from "./notifikasi";
import type { AppNotifikasi, Permohonan } from "./types";

function makePermohonan(overrides: Partial<Permohonan> = {}): Permohonan {
  return {
    id: "prm-1",
    nomor: "2026/BPN-5203/010",
    namaPemohon: "Sari Wulandari",
    nik: "5203011505800001",
    kontakWa: "081234567890",
    kontakEmail: "sari@contoh.id",
    alamatLokasi: "Jl. Cihampelas No. 10, Bandung",
    koordinat: { lat: -6.89, lng: 107.6 },
    status: "SURAT_TUGAS_TERBIT",
    jenisPetugas: "ASN",
    jadwal: "2026-12-17T09:00:00+08:00",
    petugasId: "usr-petugas-1",
    createdAt: "2026-12-10T02:00:00.000Z",
    updatedAt: "2026-12-16T08:00:00.000Z",
    ...overrides,
  };
}

test("isNotifikasiForUser memfilter berdasarkan targetUserId atau targetRoles", () => {
  const targeted: AppNotifikasi = {
    id: "n1",
    targetUserId: "usr-petugas-1",
    targetRoles: ["PETUGAS_UKUR"],
    kategori: "TUGAS_BARU",
    prioritas: "tinggi",
    judul: "Tugas baru",
    pesan: "Berkas baru",
    targetPath: "/tugas-saya",
    createdAt: "2026-12-17T01:00:00.000Z",
  };

  assert.equal(
    isNotifikasiForUser(targeted, {
      id: "usr-petugas-1",
      role: "PETUGAS_UKUR",
    }),
    true,
  );
  assert.equal(
    isNotifikasiForUser(targeted, {
      id: "usr-petugas-2",
      role: "PETUGAS_UKUR",
    }),
    false,
  );

  const roleBroadcast: AppNotifikasi = {
    ...targeted,
    id: "n2",
    targetUserId: undefined,
    targetRoles: ["KASI"],
  };
  assert.equal(
    isNotifikasiForUser(roleBroadcast, { id: "usr-kasi-1", role: "KASI" }),
    true,
  );
  assert.equal(
    isNotifikasiForUser(roleBroadcast, { id: "usr-loket-1", role: "LOKET" }),
    false,
  );
});

test("buildReminderNotifications menghasilkan pengingat jadwal hari ini dan BA terlambat untuk Petugas Ukur", () => {
  const petugas = { id: "usr-petugas-1", role: "PETUGAS_UKUR" as const };
  const todayItem = makePermohonan({
    id: "prm-today",
    nomor: "2026/BPN-5203/011",
    jadwal: "2026-12-17T09:00:00+08:00",
  });
  const lateItem = makePermohonan({
    id: "prm-late",
    nomor: "2026/BPN-5203/012",
    jadwal: "2026-12-15T09:00:00+08:00",
  });
  const otherPetugasItem = makePermohonan({
    id: "prm-other",
    nomor: "2026/BPN-5203/013",
    petugasId: "usr-petugas-2",
    jadwal: "2026-12-17T09:00:00+08:00",
  });

  const reminders = buildReminderNotifications(
    [todayItem, lateItem, otherPetugasItem],
    petugas,
    "2026-12-17",
  );

  assert.equal(reminders.length, 2);
  assert.equal(
    reminders.some(
      (r) => r.kategori === "JADWAL" && r.permohonanId === "prm-today",
    ),
    true,
  );
  assert.equal(
    reminders.some(
      (r) => r.kategori === "PERINGATAN" && r.permohonanId === "prm-late",
    ),
    true,
  );
  assert.equal(
    reminders.some((r) => r.permohonanId === "prm-other"),
    false,
  );
});

test("mergeNotificationsForUser menggabungkan notifikasi event + pengingat, tidak menduplikasi, dan menghitung unread", () => {
  const petugas = { id: "usr-petugas-1", role: "PETUGAS_UKUR" as const };
  const stored: AppNotifikasi[] = [
    {
      id: "evt-1",
      targetUserId: "usr-petugas-1",
      targetRoles: ["PETUGAS_UKUR"],
      kategori: "TUGAS_BARU",
      prioritas: "tinggi",
      judul: "Anda mendapat berkas tugas ukur baru",
      pesan: "2026/BPN-5203/014 siap diukur.",
      permohonanId: "prm-future",
      nomorPermohonan: "2026/BPN-5203/014",
      targetPath: "/tugas-saya?id=prm-future",
      createdAt: "2026-12-17T03:00:00.000Z",
    },
  ];
  const futureItem = makePermohonan({
    id: "prm-future",
    nomor: "2026/BPN-5203/014",
    jadwal: "2026-12-21T09:00:00+08:00",
  });
  const perbaikanItem = makePermohonan({
    id: "prm-rev",
    nomor: "2026/BPN-5203/015",
    status: "PENGOLAHAN_DATA",
    perluPerbaikanPemetaan: true,
    catatanPerbaikanPemetaan: "Perbaiki batas timur.",
  });

  const mergedUnread = mergeNotificationsForUser(
    stored,
    [futureItem, perbaikanItem],
    [],
    petugas,
    "2026-12-17",
  );
  // evt-1 menggantikan rem-tugas-aktif untuk prm-future (tidak duplikat), perbaikanItem tetap muncul
  assert.equal(mergedUnread.items.length, 2);
  assert.equal(mergedUnread.unreadCount, 2);

  const mergedOneRead = mergeNotificationsForUser(
    stored,
    [futureItem, perbaikanItem],
    ["evt-1"],
    petugas,
    "2026-12-17",
  );
  assert.equal(mergedOneRead.unreadCount, 1);
  assert.equal(mergedOneRead.items[0].dibaca, false);
  assert.equal(mergedOneRead.items[1].dibaca, true);
});

test("formatRelativeTimeId menghasilkan label waktu bahasa Indonesia", () => {
  const base = Date.parse("2026-12-17T10:00:00.000Z");
  assert.equal(
    formatRelativeTimeId("2026-12-17T09:59:40.000Z", base),
    "Baru saja",
  );
  assert.equal(
    formatRelativeTimeId("2026-12-17T09:45:00.000Z", base),
    "15 menit lalu",
  );
  assert.equal(
    formatRelativeTimeId("2026-12-17T07:00:00.000Z", base),
    "3 jam lalu",
  );
});
