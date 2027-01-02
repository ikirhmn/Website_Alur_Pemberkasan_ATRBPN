import test from "node:test";
import assert from "node:assert/strict";
import { getMenuForRole, parseHashRoute, resolveRouteForRole } from "./routes";

test("getMenuForRole menghasilkan maksimal 5 item menu per role dimulai dari Tugas saya", () => {
  for (const role of [
    "LOKET",
    "KASI",
    "PETUGAS_UKUR",
    "KJSB",
    "ADMIN",
  ] as const) {
    const items = getMenuForRole(role);
    assert.ok(items.length <= 5, `Menu ${role} harus <= 5 item`);
    assert.equal(items[0]?.key, "tugas-saya");
    assert.equal(items[0]?.label, "Tugas saya");
  }

  const loketKeys = getMenuForRole("LOKET").map((i) => i.key);
  const kasiKeys = getMenuForRole("KASI").map((i) => i.key);
  const petugasKeys = getMenuForRole("PETUGAS_UKUR").map((i) => i.key);
  const kjsbKeys = getMenuForRole("KJSB").map((i) => i.key);
  const adminKeys = getMenuForRole("ADMIN").map((i) => i.key);

  assert.deepEqual(loketKeys, [
    "tugas-saya",
    "permohonan",
    "loket-permohonan-baru",
    "loket-sps",
    "penyerahan-pbt",
  ]);
  assert.deepEqual(kasiKeys, [
    "tugas-saya",
    "permohonan",
    "kasi-penugasan",
    "verifikasi",
    "kasi-laporan",
  ]);
  assert.deepEqual(petugasKeys, [
    "tugas-saya",
    "permohonan",
    "lacak-permohonan",
  ]);
  assert.deepEqual(kjsbKeys, ["tugas-saya", "permohonan", "lacak-permohonan"]);
  assert.deepEqual(adminKeys, [
    "tugas-saya",
    "permohonan",
    "admin-pengguna",
    "log-aktivitas",
    "kasi-dashboard",
  ]);
});

test("resolveRouteForRole mengarahkan keluar user yang mengakses route terlarang ke /tugas-saya", () => {
  const loketToAdmin = resolveRouteForRole("#/admin/pengguna", "LOKET");
  assert.equal(loketToAdmin.allowed, false);
  assert.equal(loketToAdmin.route.path, "/tugas-saya");
  assert.equal(loketToAdmin.redirectedFrom, "/admin/pengguna");

  const loketToKasi = resolveRouteForRole("#/kasi/penugasan", "LOKET");
  assert.equal(loketToKasi.allowed, false);
  assert.equal(loketToKasi.route.path, "/tugas-saya");
  assert.equal(loketToKasi.redirectedFrom, "/kasi/penugasan");

  const petugasToVerifikasi = resolveRouteForRole(
    "#/verifikasi",
    "PETUGAS_UKUR",
  );
  assert.equal(petugasToVerifikasi.allowed, false);
  assert.equal(petugasToVerifikasi.route.path, "/tugas-saya");

  const petugasToScoring = resolveRouteForRole(
    "#/kasi/scoring",
    "PETUGAS_UKUR",
  );
  assert.equal(petugasToScoring.allowed, false);
  assert.equal(petugasToScoring.route.path, "/tugas-saya");

  const kasiToLoket = resolveRouteForRole("#/loket/permohonan-baru", "KASI");
  assert.equal(kasiToLoket.allowed, false);
  assert.equal(kasiToLoket.route.path, "/tugas-saya");
  assert.equal(kasiToLoket.redirectedFrom, "/loket/permohonan-baru");

  const kasiToKasi = resolveRouteForRole("#/kasi/laporan", "KASI");
  assert.equal(kasiToKasi.allowed, true);
  assert.equal(kasiToKasi.route.key, "kasi-laporan");

  const adminToKasi = resolveRouteForRole(
    "#/kasi/penugasan?id=prm-004",
    "ADMIN",
  );
  assert.equal(adminToKasi.allowed, true);
  assert.equal(adminToKasi.route.key, "kasi-penugasan");
  assert.equal(adminToKasi.route.permohonanId, "prm-004");
});

test("parseHashRoute mendukung alias tugas-saya, beranda, query id, serta route lama", () => {
  assert.equal(parseHashRoute("#/").key, "tugas-saya");
  assert.equal(parseHashRoute("#/beranda").key, "tugas-saya");
  assert.equal(
    parseHashRoute("#/tugas-saya?id=prm-005").permohonanId,
    "prm-005",
  );

  const parsed = parseHashRoute("#/loket/penjadwalan?id=prm-008");
  assert.equal(parsed.key, "loket-penjadwalan");
  assert.equal(parsed.permohonanId, "prm-008");

  const legacyLoket = parseHashRoute("#/validasi-loket");
  assert.equal(legacyLoket.key, "loket-validasi");

  const legacyPenugasan = parseHashRoute("#/penugasan?id=prm-004");
  assert.equal(legacyPenugasan.key, "kasi-penugasan");
  assert.equal(legacyPenugasan.permohonanId, "prm-004");

  const publicTrack = parseHashRoute(
    "#/lacak-publik?nomor=2026%2FBPN-5203%2F001",
  );
  assert.equal(publicTrack.key, "lacak-publik");
  assert.equal(publicTrack.nomor, "2026/BPN-5203/001");

  const publicAlias = parseHashRoute(
    "#/cek-berkas?nomor=2026%2FBPN-5203%2F002",
  );
  assert.equal(publicAlias.key, "lacak-publik");
  assert.equal(publicAlias.nomor, "2026/BPN-5203/002");
});

test("Route guards tetap melindungi seluruh route sekunder per role", () => {
  for (const role of [
    "LOKET",
    "KASI",
    "PETUGAS_UKUR",
    "KJSB",
    "ADMIN",
  ] as const) {
    assert.equal(resolveRouteForRole("#/lacak", role).allowed, true);
    assert.equal(resolveRouteForRole("#/tugas-saya", role).allowed, true);
    assert.equal(resolveRouteForRole("#/permohonan", role).allowed, true);
  }

  assert.equal(resolveRouteForRole("#/loket/validasi", "LOKET").allowed, true);
  assert.equal(
    resolveRouteForRole("#/loket/penjadwalan", "LOKET").allowed,
    true,
  );
  assert.equal(resolveRouteForRole("#/loket/validasi", "KASI").allowed, false);

  assert.equal(resolveRouteForRole("#/verifikasi", "KASI").allowed, true);
  assert.equal(resolveRouteForRole("#/verifikasi", "ADMIN").allowed, true);
  assert.equal(resolveRouteForRole("#/verifikasi", "LOKET").allowed, false);
  assert.equal(resolveRouteForRole("#/verifikasi", "KJSB").allowed, false);

  assert.equal(resolveRouteForRole("#/kasi/penutupan", "KASI").allowed, true);
  assert.equal(resolveRouteForRole("#/kasi/scoring", "KASI").allowed, true);
  assert.equal(resolveRouteForRole("#/kasi/penutupan", "LOKET").allowed, false);

  assert.equal(resolveRouteForRole("#/penyerahan-pbt", "LOKET").allowed, true);
  assert.equal(resolveRouteForRole("#/penyerahan-pbt", "ADMIN").allowed, true);
  assert.equal(resolveRouteForRole("#/penyerahan-pbt", "KASI").allowed, false);
  assert.equal(
    resolveRouteForRole("#/penyerahan-pbt", "PETUGAS_UKUR").allowed,
    false,
  );

  assert.equal(resolveRouteForRole("#/log-aktivitas", "ADMIN").allowed, true);
  assert.equal(resolveRouteForRole("#/log-aktivitas", "KASI").allowed, false);
  assert.equal(resolveRouteForRole("#/log-aktivitas", "LOKET").allowed, false);
});
