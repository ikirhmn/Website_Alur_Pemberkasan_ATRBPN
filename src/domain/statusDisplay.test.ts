import test from "node:test";
import assert from "node:assert/strict";
import {
  getDetailPrimaryAction,
  getStatusDisplay,
  getStepperState,
  getTugasSayaForRole,
} from "./statusDisplay";
import {
  STATUS_PERMOHONAN,
  type Permohonan,
  type StatusPermohonan,
} from "./types";

function makePermohonan(overrides: Partial<Permohonan> = {}): Permohonan {
  return {
    id: "prm-test-1",
    nomor: "BPN-2026-0099",
    namaPemohon: "Budi Santoso",
    nik: "5203011505800001",
    kontakWa: "081234567890",
    kontakEmail: "budi@contoh.id",
    alamatPemohon: "Jl. Merdeka No. 1",
    alamatLokasi: "Jl. Kebon Jeruk No. 5",
    koordinat: { lat: -6.9, lng: 107.6 },
    dokumen: [],
    status: "BERKAS_DITERIMA",
    jadwal: null,
    petugasId: null,
    jenisPetugas: null,
    createdAt: "2026-04-01T08:00:00.000Z",
    updatedAt: "2026-04-01T08:00:00.000Z",
    ...overrides,
  };
}

test("getStatusDisplay memetakan seluruh 16 status internal ke label dan warna bahasa biasa yang tepat", () => {
  const expected: Record<StatusPermohonan, { label: string; color: string }> = {
    BERKAS_DITERIMA: { label: "Berkas masuk", color: "gray" },
    TIDAK_LENGKAP: { label: "Berkas kurang, dikembalikan", color: "red" },
    LENGKAP: { label: "Menunggu jadwal / tagihan", color: "blue" },
    JADWAL_DIPILIH: { label: "Menunggu jadwal / tagihan", color: "blue" },
    SPS_TERBIT: { label: "Menunggu pembayaran", color: "yellow" },
    MENUNGGU_BAYAR: { label: "Menunggu pembayaran", color: "yellow" },
    BATAL: { label: "Dibatalkan", color: "red" },
    LUNAS: { label: "Siap diukur", color: "blue" },
    SURAT_TUGAS_TERBIT: { label: "Siap diukur", color: "blue" },
    PENGUKURAN_BERHASIL: {
      label: "Sedang diolah / diperiksa",
      color: "purple",
    },
    PENGOLAHAN_DATA: { label: "Sedang diolah / diperiksa", color: "purple" },
    PENGUKURAN_GAGAL: { label: "Ditutup", color: "gray" },
    VERIFIKASI_GAGAL: { label: "Ditutup", color: "gray" },
    BERKAS_DITUTUP: { label: "Ditutup", color: "gray" },
    VERIFIKASI_LOLOS: { label: "Hasil siap diserahkan", color: "green" },
    KUTIPAN_PBT_DISERAHKAN: { label: "Selesai", color: "green" },
  };

  for (const status of STATUS_PERMOHONAN) {
    assert.deepEqual(getStatusDisplay(status), expected[status]);
  }
});

test("getStepperState menghasilkan 7 langkah urut dan banner merah untuk berkas gagal/ditutup/batal", () => {
  const lunas = makePermohonan({ status: "LUNAS" });
  const lunasState = getStepperState(lunas);
  assert.equal(lunasState.steps.length, 7);
  assert.equal(lunasState.steps[0].label, "Terima berkas");
  assert.equal(lunasState.steps[6].label, "Serahkan hasil");
  assert.equal(lunasState.steps[2].state, "done");
  assert.equal(lunasState.steps[3].state, "current");
  assert.equal(lunasState.failureBanner, null);

  const ditutup = makePermohonan({
    status: "BERKAS_DITUTUP",
    penutupanBerkas: {
      nomorBeritaAcara: "BA/01",
      tanggalPenutupan: "2026-04-10",
      alasan: "Sengketa batas di lapangan",
      catatan: "Pemohon dan saksi batas belum sepakat.",
      statusSebelumTutup: "PENGUKURAN_GAGAL",
      ditutupOlehUserId: "usr-kasi",
      ditutupOlehNama: "Kasi",
      ditutupAt: "2026-04-10T10:00:00.000Z",
    },
  });
  const ditutupState = getStepperState(ditutup);
  assert.equal(ditutupState.failureBanner?.show, true);
  assert.equal(
    ditutupState.failureBanner?.reason,
    "Pemohon dan saksi batas belum sepakat.",
  );
});

test("getDetailPrimaryAction mengembalikan satu tombol utama sesuai peran atau keterangan Menunggu", () => {
  const loketUser = { id: "usr-loket", role: "LOKET" as const };
  const kasiUser = { id: "usr-kasi", role: "KASI" as const };
  const ukurUser = { id: "usr-ukur-1", role: "PETUGAS_UKUR" as const };

  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "BERKAS_DITERIMA" }),
      loketUser,
    ).primaryAction?.label,
    "Cek kelengkapan berkas",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "BERKAS_DITERIMA" }),
      kasiUser,
    ).waitingText,
    "Menunggu Petugas Loket",
  );

  assert.equal(
    getDetailPrimaryAction(makePermohonan({ status: "LENGKAP" }), loketUser)
      .primaryAction?.label,
    "Atur jadwal ukur",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "JADWAL_DIPILIH" }),
      loketUser,
    ).primaryAction?.label,
    "Terbitkan tagihan",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "MENUNGGU_BAYAR" }),
      loketUser,
    ).primaryAction?.label,
    "Catat pembayaran",
  );
  assert.equal(
    getDetailPrimaryAction(makePermohonan({ status: "LUNAS" }), kasiUser)
      .primaryAction?.label,
    "Tunjuk petugas ukur",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({
        status: "SURAT_TUGAS_TERBIT",
        jenisPetugas: "ASN",
        petugasId: "usr-ukur-1",
      }),
      ukurUser,
    ).primaryAction?.label,
    "Isi berita acara",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "PENGOLAHAN_DATA" }),
      kasiUser,
    ).primaryAction?.label,
    "Periksa gambar",
  );
  assert.equal(
    getDetailPrimaryAction(
      makePermohonan({ status: "VERIFIKASI_LOLOS" }),
      loketUser,
    ).primaryAction?.label,
    "Serahkan hasil ke pemohon",
  );
});

test("getTugasSayaForRole hanya menampilkan berkas yang membutuhkan tindakan peran tersebut", () => {
  const list: Permohonan[] = [
    makePermohonan({ id: "p1", status: "BERKAS_DITERIMA" }),
    makePermohonan({ id: "p2", status: "LUNAS" }),
    makePermohonan({
      id: "p3",
      status: "SURAT_TUGAS_TERBIT",
      petugasId: "usr-ukur-1",
    }),
    makePermohonan({ id: "p4", status: "PENGOLAHAN_DATA" }),
    makePermohonan({ id: "p5", status: "VERIFIKASI_LOLOS" }),
    makePermohonan({ id: "p6", status: "KUTIPAN_PBT_DISERAHKAN" }),
  ];

  const loketTugas = getTugasSayaForRole(list, {
    id: "usr-loket",
    role: "LOKET",
  });
  assert.deepEqual(loketTugas.actionableItems.map((i) => i.id).sort(), [
    "p1",
    "p5",
  ]);

  const kasiTugas = getTugasSayaForRole(list, { id: "usr-kasi", role: "KASI" });
  assert.deepEqual(kasiTugas.actionableItems.map((i) => i.id).sort(), [
    "p2",
    "p4",
  ]);
});
