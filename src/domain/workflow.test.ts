import test from "node:test";
import assert from "node:assert/strict";
import type { Permohonan, StatusActor } from "./types";
import {
  WorkflowTransitionError,
  canUserViewPermohonan,
  filterPermohonanList,
  getAllowedTransitionsForRole,
  isValidTransition,
  maskNik,
  ubahStatus,
} from "./workflow";

const samplePermohonan: Permohonan = {
  id: "prm-1",
  nomor: "2026/BPN-5203/001",
  namaPemohon: "Haji Darmawan",
  nik: "5203011205880004",
  kontakWa: "081234567890",
  kontakEmail: "darmawan@example.com",
  alamatLokasi: "Jl. Cihampelas No. 45, Bandung",
  koordinat: { lat: -6.8965, lng: 107.6041 },
  status: "BERKAS_DITERIMA",
  jenisPetugas: null,
  jadwal: null,
  petugasId: null,
  createdAt: "2026-12-01T08:00:00.000Z",
  updatedAt: "2026-12-01T08:00:00.000Z",
};

const loketActor: StatusActor = {
  id: "usr-loket",
  nama: "Siti Rahmawati",
  role: "LOKET",
};

const kasiActor: StatusActor = {
  id: "usr-kasi",
  nama: "Ir. Hendra Wijaya, M.T.",
  role: "KASI",
};

const petugasAsnActor: StatusActor = {
  id: "usr-petugas",
  nama: "Budi Santoso, S.T.",
  role: "PETUGAS_UKUR",
};

const kjsbActor: StatusActor = {
  id: "usr-kjsb",
  nama: "Rina Kusuma",
  role: "KJSB",
};

test("maskNik menyamarkan seluruh digit kecuali 4 digit terakhir", () => {
  assert.equal(maskNik("5203011205880004"), "************0004");
  assert.equal(maskNik("1234"), "1234");
  assert.equal(maskNik(""), "----------------");
});

test("isValidTransition memvalidasi alur status BPN dengan benar", () => {
  assert.equal(isValidTransition("BERKAS_DITERIMA", "LENGKAP"), true);
  assert.equal(isValidTransition("BERKAS_DITERIMA", "TIDAK_LENGKAP"), true);
  assert.equal(isValidTransition("BERKAS_DITERIMA", "LUNAS"), false);
  assert.equal(isValidTransition("BATAL", "LENGKAP"), false);
  assert.equal(
    isValidTransition("KUTIPAN_PBT_DISERAHKAN", "BERKAS_DITUTUP"),
    false,
  );
});

test("ubahStatus memperbarui status, timestamp, dan menulis StatusLog", () => {
  const { permohonanBaru, statusLog } = ubahStatus(
    samplePermohonan,
    "LENGKAP",
    "Dokumen alas hak dan KTP sesuai.",
    loketActor,
    { now: "2026-12-02T09:30:00.000Z", logId: "log-test-1" },
  );

  assert.equal(permohonanBaru.status, "LENGKAP");
  assert.equal(permohonanBaru.updatedAt, "2026-12-02T09:30:00.000Z");
  assert.equal(statusLog.id, "log-test-1");
  assert.equal(statusLog.permohonanId, "prm-1");
  assert.equal(statusLog.dariStatus, "BERKAS_DITERIMA");
  assert.equal(statusLog.keStatus, "LENGKAP");
  assert.equal(statusLog.olehUserId, "usr-loket");
  assert.equal(statusLog.olehRole, "LOKET");
  assert.equal(statusLog.catatan, "Dokumen alas hak dan KTP sesuai.");
});

test("ubahStatus menolak transisi tidak valid dan tidak menulis log", () => {
  assert.throws(
    () =>
      ubahStatus(
        samplePermohonan,
        "SURAT_TUGAS_TERBIT",
        "Langsung tugas",
        loketActor,
      ),
    WorkflowTransitionError,
  );
});

test("ubahStatus menolak transisi yang bukan hak role aktor", () => {
  assert.throws(
    () => ubahStatus(samplePermohonan, "LENGKAP", "Dicoba Kasi", kasiActor),
    WorkflowTransitionError,
  );
});

test("ubahStatus mewajibkan catatan untuk status penolakan atau gagal", () => {
  assert.throws(
    () => ubahStatus(samplePermohonan, "TIDAK_LENGKAP", " ", loketActor),
    WorkflowTransitionError,
  );
});

test("canUserViewPermohonan dan getAllowedTransitionsForRole membatasi ASN vs KJSB", () => {
  const asnJob: Permohonan = {
    ...samplePermohonan,
    status: "SURAT_TUGAS_TERBIT",
    jenisPetugas: "ASN",
    petugasId: "usr-petugas",
  };
  const unassignedAsnJob: Permohonan = {
    ...samplePermohonan,
    status: "LUNAS",
    jenisPetugas: "ASN",
    petugasId: null,
  };
  const otherAsnJob: Permohonan = {
    ...samplePermohonan,
    status: "SURAT_TUGAS_TERBIT",
    jenisPetugas: "ASN",
    petugasId: "usr-petugas-lain",
  };

  assert.equal(canUserViewPermohonan(asnJob, petugasAsnActor), true);
  assert.equal(canUserViewPermohonan(unassignedAsnJob, petugasAsnActor), false);
  assert.equal(canUserViewPermohonan(otherAsnJob, petugasAsnActor), false);
  assert.equal(canUserViewPermohonan(asnJob, kjsbActor), false);
  assert.deepEqual(getAllowedTransitionsForRole(asnJob, petugasAsnActor), [
    "PENGUKURAN_BERHASIL",
    "PENGUKURAN_GAGAL",
  ]);
  assert.deepEqual(getAllowedTransitionsForRole(asnJob, kjsbActor), []);
});

test("filterPermohonanList memfilter berdasarkan status dan pencarian nomor atau nama", () => {
  const list: Permohonan[] = [
    samplePermohonan,
    {
      ...samplePermohonan,
      id: "prm-2",
      nomor: "2026/BPN-5203/002",
      namaPemohon: "Surya Pratama",
      status: "LUNAS",
    },
  ];

  assert.equal(filterPermohonanList(list, { status: "LUNAS" }).length, 1);
  assert.equal(filterPermohonanList(list, { search: "darmawan" }).length, 1);
  assert.equal(filterPermohonanList(list, { search: "002" }).length, 1);
  assert.equal(
    filterPermohonanList(list, { search: "darmawan", status: "LUNAS" }).length,
    0,
  );
});

test("Transisi Tahap 5: LOKET menyerahkan Kutipan PBT dari VERIFIKASI_LOLOS, KASI menutup berkas gagal", () => {
  const adminActor: StatusActor = {
    id: "usr-admin",
    nama: "Ahmad Fauzi",
    role: "ADMIN",
  };

  const verifLolosJob: Permohonan = {
    ...samplePermohonan,
    status: "VERIFIKASI_LOLOS",
  };
  assert.equal(
    isValidTransition("VERIFIKASI_LOLOS", "KUTIPAN_PBT_DISERAHKAN"),
    true,
  );
  assert.deepEqual(getAllowedTransitionsForRole(verifLolosJob, loketActor), [
    "KUTIPAN_PBT_DISERAHKAN",
  ]);
  assert.deepEqual(getAllowedTransitionsForRole(verifLolosJob, kasiActor), [
    "BERKAS_DITUTUP",
  ]);
  assert.deepEqual(getAllowedTransitionsForRole(verifLolosJob, adminActor), [
    "BERKAS_DITUTUP",
    "KUTIPAN_PBT_DISERAHKAN",
  ]);

  const ukurGagalJob: Permohonan = {
    ...samplePermohonan,
    status: "PENGUKURAN_GAGAL",
  };
  assert.equal(isValidTransition("PENGUKURAN_GAGAL", "BERKAS_DITUTUP"), true);
  assert.equal(
    getAllowedTransitionsForRole(ukurGagalJob, kasiActor).includes(
      "BERKAS_DITUTUP",
    ),
    true,
  );

  const verifGagalJob: Permohonan = {
    ...samplePermohonan,
    status: "VERIFIKASI_GAGAL",
  };
  assert.equal(isValidTransition("VERIFIKASI_GAGAL", "BERKAS_DITUTUP"), true);
  assert.equal(
    getAllowedTransitionsForRole(verifGagalJob, kasiActor).includes(
      "BERKAS_DITUTUP",
    ),
    true,
  );
});
