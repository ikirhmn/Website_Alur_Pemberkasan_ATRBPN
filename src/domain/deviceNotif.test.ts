import test from "node:test";
import assert from "node:assert/strict";
import {
  buildDeviceNotificationPayload,
  filterNewNotifItemsForDevice,
  mergeDeliveredIds,
  resolveDeviceNotifState,
} from "./deviceNotif";
import type { NotifikasiViewItem } from "./types";

function makeNotif(overrides: Partial<NotifikasiViewItem>): NotifikasiViewItem {
  return {
    id: "ntf-1",
    targetRoles: ["PETUGAS_UKUR"],
    kategori: "TUGAS_BARU",
    prioritas: "tinggi",
    judul: "Anda mendapat berkas tugas ukur baru",
    pesan: "2026/BPN-5203/004 (Drs. Agus Setiawan) · Kel. Cijagra.",
    targetPath: "/tugas-saya?id=prm-004",
    createdAt: "2026-12-18T08:00:00+08:00",
    dibaca: false,
    sumber: "event",
    ...overrides,
  };
}

test("filterNewNotifItemsForDevice hanya mengambil notif belum dibaca dan belum pernah dikirim ke perangkat", () => {
  const list: NotifikasiViewItem[] = [
    makeNotif({ id: "n1", dibaca: true }),
    makeNotif({ id: "n2", dibaca: false }),
    makeNotif({ id: "n3", dibaca: false }),
    makeNotif({ id: "n4", dibaca: false }),
    makeNotif({ id: "n5", dibaca: false }),
  ];

  const picked = filterNewNotifItemsForDevice(list, ["n2"], 2);
  assert.deepEqual(
    picked.map((x) => x.id),
    ["n3", "n4"],
  );
});

test("mergeDeliveredIds menjaga keunikan dan membatasi jumlah ID tersimpan", () => {
  const merged = mergeDeliveredIds(["a", "b", "c"], ["b", "d", "e"], 4);
  assert.deepEqual(merged, ["b", "c", "d", "e"]);
});

test("buildDeviceNotificationPayload memformat judul, isi, tag, dan targetPath tanpa kode internal mentah", () => {
  const payload = buildDeviceNotificationPayload(makeNotif({}));
  assert.equal(payload.title, "Tugas Ukur Baru · BPN Ukur");
  assert.match(payload.body, /2026\/BPN-5203\/004/);
  assert.equal(payload.targetPath, "/tugas-saya?id=prm-004");
  assert.equal(payload.requireInteraction, true);
});

test("resolveDeviceNotifState mengenali iOS non-standalone, izin diblokir, aktif, dan nonaktif", () => {
  assert.equal(
    resolveDeviceNotifState({
      supported: false,
      permission: "unsupported",
      enabledByUser: false,
      isIOS: true,
      isStandalone: false,
    }),
    "ios-install-required",
  );

  assert.equal(
    resolveDeviceNotifState({
      supported: true,
      permission: "denied",
      enabledByUser: true,
      isIOS: false,
      isStandalone: false,
    }),
    "diblokir",
  );

  assert.equal(
    resolveDeviceNotifState({
      supported: true,
      permission: "granted",
      enabledByUser: true,
      isIOS: false,
      isStandalone: false,
    }),
    "aktif",
  );

  assert.equal(
    resolveDeviceNotifState({
      supported: true,
      permission: "granted",
      enabledByUser: false,
      isIOS: false,
      isStandalone: false,
    }),
    "nonaktif",
  );
});
