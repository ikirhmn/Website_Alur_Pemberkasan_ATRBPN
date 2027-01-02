import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTvLiveBoardData,
  buildUserNameMap,
  extractLokasiSingkat,
  getTvLiveLimits,
  sanitizeLogsForTvLive,
  sanitizePermohonanForTvLive,
  sliceRotatingWindow,
} from "./tvLive";
import type { Permohonan, StatusLog } from "./types";

function makePermohonan(overrides: Partial<Permohonan> = {}): Permohonan {
  return {
    id: "prm-1",
    nomor: "2026/BPN-5203/001",
    namaPemohon: "H. Darmawan Putra",
    nik: "5203011205780004",
    kontakWa: "081234567801",
    kontakEmail: "darmawan@mail.id",
    alamatPemohon: "Jl. Pribadi Rahasia No. 99",
    alamatLokasi: "Jl. Sukajadi No. 112, Kel. Pasteur, Kec. Sukajadi",
    koordinat: { lat: -6.89, lng: 107.59 },
    status: "BERKAS_DITERIMA",
    jenisPetugas: null,
    jadwal: null,
    petugasId: null,
    createdAt: "2026-12-10T02:00:00.000Z",
    updatedAt: "2026-12-10T02:00:00.000Z",
    ...overrides,
  };
}

test("sanitizePermohonanForTvLive menyembunyikan data sensitif (NIK, WA, email) dan meringkas lokasi", () => {
  const userMap = buildUserNameMap([
    { id: "usr-petugas-1", nama: "Budi Santoso, S.T." },
  ]);
  const raw = makePermohonan({
    status: "SURAT_TUGAS_TERBIT",
    jenisPetugas: "ASN",
    petugasId: "usr-petugas-1",
    jadwal: "2026-12-17T09:00:00+08:00",
  });

  const sanitized = sanitizePermohonanForTvLive(
    raw,
    userMap,
  ) as unknown as Record<string, unknown>;
  assert.equal("nik" in sanitized, false);
  assert.equal("kontakWa" in sanitized, false);
  assert.equal("kontakEmail" in sanitized, false);
  assert.equal("alamatPemohon" in sanitized, false);
  assert.equal(sanitized.lokasiSingkat, "Kel. Pasteur, Kec. Sukajadi");
  assert.equal(sanitized.petugasNama, "Budi Santoso, S.T.");
});

test("buildTvLiveBoardData mengelompokkan alur 6 tahap dengan label bahasa biasa dan menghitung KPI", () => {
  const userMap = buildUserNameMap([
    { id: "usr-petugas-1", nama: "Budi Santoso, S.T." },
  ]);
  const list = [
    makePermohonan({ id: "p1", nomor: "001", status: "BERKAS_DITERIMA" }),
    makePermohonan({ id: "p2", nomor: "002", status: "MENUNGGU_BAYAR" }),
    makePermohonan({
      id: "p3",
      nomor: "003",
      status: "SURAT_TUGAS_TERBIT",
      petugasId: "usr-petugas-1",
      jadwal: "2026-12-17T09:00:00+08:00",
    }),
    makePermohonan({ id: "p4", nomor: "004", status: "PENGOLAHAN_DATA" }),
    makePermohonan({ id: "p5", nomor: "005", status: "VERIFIKASI_LOLOS" }),
    makePermohonan({
      id: "p6",
      nomor: "006",
      status: "KUTIPAN_PBT_DISERAHKAN",
    }),
    makePermohonan({ id: "p7", nomor: "007", status: "BATAL" }),
  ].map((p) => sanitizePermohonanForTvLive(p, userMap));

  const logs: StatusLog[] = [
    {
      id: "l1",
      permohonanId: "p5",
      nomorPermohonan: "005",
      dariStatus: "PENGOLAHAN_DATA",
      keStatus: "VERIFIKASI_LOLOS",
      olehUserId: "usr-kasi-1",
      olehNama: "Ir. Hendra",
      olehRole: "KASI",
      kapan: "2026-12-17T08:00:00.000Z",
      catatan: "Lolos verifikasi.",
    },
  ];

  const board = buildTvLiveBoardData(
    list,
    sanitizeLogsForTvLive(logs),
    "2026-12-17",
  );

  assert.equal(board.pipelineStages.length, 6);
  assert.equal(board.kpis.totalAktif, 5); // p1..p5 aktif (p6 selesai, p7 batal)
  assert.equal(board.kpis.siapDiukurCount, 1);
  assert.equal(board.kpis.sedangDiolahCount, 1);
  assert.equal(board.kpis.siapDiambilCount, 1);
  assert.equal(board.kpis.selesaiCount, 1);
  assert.equal(board.kpis.jadwalHariIniCount, 1);

  assert.equal(board.siapDiambilRows.length, 1);
  assert.equal(board.siapDiambilRows[0].statusLabel, "Hasil siap diserahkan");
  assert.equal(
    board.boardRows.some((r) => r.status === "BATAL"),
    false,
  );
  assert.equal(extractLokasiSingkat("Jl. A, Kec. B"), "Jl. A, Kec. B");
});

test("getTvLiveLimits dan sliceRotatingWindow menjaga tampilan TV Live tetap 1 layar penuh", () => {
  const hd = getTvLiveLimits(720);
  const laptop = getTvLiveLimits(900);
  const fullHd = getTvLiveLimits(1080);

  assert.equal(hd.stageItems < laptop.stageItems, true);
  assert.equal(laptop.stageItems < fullHd.stageItems, true);
  assert.equal(hd.tableRows < fullHd.tableRows, true);

  const items = ["A", "B", "C", "D", "E"];
  assert.deepEqual(sliceRotatingWindow(items, 0, 2), ["A", "B"]);
  assert.deepEqual(sliceRotatingWindow(items, 1, 2), ["C", "D"]);
  assert.deepEqual(sliceRotatingWindow(items, 2, 2), ["E"]);
  assert.deepEqual(sliceRotatingWindow(items, 3, 2), ["A", "B"]);
  assert.deepEqual(sliceRotatingWindow(items, 0, 10), items);
  assert.deepEqual(sliceRotatingWindow([], 0, 2), []);
});
