import test from "node:test";
import assert from "node:assert/strict";
import {
  ALASAN_PENUTUPAN_BERKAS,
  buildKutipanPbtNotificationLinks,
  filterAuditLogs,
  generateNomorBaPenutupan,
  getLogActionType,
  getTrackingPhases,
  isValidBhumiUrl,
} from "./akhir";
import type { Permohonan, StatusLog } from "./types";

const samplePermohonan: Permohonan = {
  id: "prm-test-1",
  nomor: "2026/BPN-5203/099",
  namaPemohon: "Siti Aminah",
  nik: "5203011205780004",
  kontakWa: "081234567890",
  kontakEmail: "siti.aminah@mail.id",
  alamatLokasi: "Jl. Riau No. 45, Bandung",
  koordinat: { lat: -6.905977, lng: 107.613144 },
  status: "VERIFIKASI_LOLOS",
  jenisPetugas: "ASN",
  jadwal: "2026-12-11T09:00:00+08:00",
  petugasId: "usr-petugas-1",
  createdAt: "2026-12-01T02:00:00.000Z",
  updatedAt: "2026-12-09T02:00:00.000Z",
};

test("ALASAN_PENUTUPAN_BERKAS tersedia dan generateNomorBaPenutupan menghasilkan nomor urut", () => {
  assert.equal(ALASAN_PENUTUPAN_BERKAS.length, 6);
  const nomor1 = generateNomorBaPenutupan([samplePermohonan], "2026-12-09");
  assert.equal(nomor1, "BA-TUTUP/2026/BPN-5203/001");

  const closed: Permohonan = {
    ...samplePermohonan,
    penutupanBerkas: {
      nomorBeritaAcara: nomor1,
      tanggalPenutupan: "2026-12-09",
      alasan: ALASAN_PENUTUPAN_BERKAS[0],
      catatan: "Patok tidak ada",
      statusSebelumTutup: "PENGUKURAN_GAGAL",
      ditutupOlehUserId: "usr-kasi-1",
      ditutupOlehNama: "Ir. Hendra Wijaya, M.T.",
      ditutupAt: "2026-12-09T04:00:00.000Z",
    },
  };
  const nomor2 = generateNomorBaPenutupan([closed], "2026-12-09");
  assert.equal(nomor2, "BA-TUTUP/2026/BPN-5203/002");
});

test("isValidBhumiUrl dan buildKutipanPbtNotificationLinks menghasilkan tautan WA & Email valid", () => {
  assert.equal(
    isValidBhumiUrl("https://bhumi.atrbpn.go.id/peta?nib=123"),
    true,
  );
  assert.equal(isValidBhumiUrl("bukan-url"), false);

  const links = buildKutipanPbtNotificationLinks(samplePermohonan, {
    jenisPenyerahan: "KUTIPAN_PBT",
    fileNama: "kutipan-pbt-099.pdf",
    linkBhumiAtrBpn: "https://bhumi.atrbpn.go.id/peta?nib=123",
  });
  assert.ok(links.waUrl.startsWith("https://wa.me/6281234567890?text="));
  assert.ok(links.mailtoUrl.startsWith("mailto:siti.aminah%40mail.id"));
  assert.ok(
    links.pesanTemplate.includes("https://bhumi.atrbpn.go.id/peta?nib=123"),
  );
});

test("filterAuditLogs memfilter berdasarkan user, tanggal Jakarta, jenis aksi, dan kata kunci", () => {
  const logs: StatusLog[] = [
    {
      id: "l1",
      permohonanId: "prm-1",
      nomorPermohonan: "2026/BPN-5203/001",
      dariStatus: "PENGOLAHAN_DATA",
      keStatus: "PENGOLAHAN_DATA",
      olehUserId: "usr-kasi-1",
      olehNama: "Ir. Hendra Wijaya, M.T.",
      olehRole: "KASI",
      kapan: "2026-12-09T02:00:00.000Z", // 09:00 WITA -> 2026-12-09
      catatan: "Perlu Perbaikan Pemetaan: geser garis batas utara.",
    },
    {
      id: "l2",
      permohonanId: "prm-2",
      nomorPermohonan: "2026/BPN-5203/002",
      dariStatus: "MENUNGGU_BAYAR",
      keStatus: "BATAL",
      olehUserId: "system-autobatal",
      olehNama: "Sistem Auto-Batal",
      olehRole: "LOKET",
      kapan: "2026-12-08T10:00:00.000Z", // 17:00 WITA -> 2026-12-08
      catatan: "Melewati tenggat bayar SPS",
    },
  ];

  assert.equal(getLogActionType(logs[0]).code, "PERBAIKAN_PEMETAAN");
  assert.equal(getLogActionType(logs[1]).code, "AUTO_BATAL");

  assert.equal(filterAuditLogs(logs, { userId: "usr-kasi-1" }).length, 1);
  assert.equal(filterAuditLogs(logs, { aksi: "PERBAIKAN_PEMETAAN" }).length, 1);
  assert.equal(filterAuditLogs(logs, { aksi: "AUTO_BATAL" }).length, 1);
  assert.equal(
    filterAuditLogs(logs, {
      tanggalDari: "2026-12-09",
      tanggalSampai: "2026-12-09",
    }).length,
    1,
  );
});

test("getTrackingPhases menandai fase selesai dan fase berjalan dengan akurat", () => {
  const mid = getTrackingPhases("PENGOLAHAN_DATA");
  assert.equal(mid[2].completed, true);
  assert.equal(mid[3].current, true);

  const done = getTrackingPhases("KUTIPAN_PBT_DISERAHKAN");
  assert.equal(
    done.every((p) => p.completed),
    true,
  );
});
