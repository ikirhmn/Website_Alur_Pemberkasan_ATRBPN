import test from "node:test";
import assert from "node:assert/strict";
import type { LampiranBerkas } from "../domain/types";
import { createEmptyValidasiItems } from "../domain/loket";
import { LocalDataService, createMemoryStorage } from "./localDataService";
import { createFullTestSeed } from "./testFixtures";

function makeDummyDocs(): LampiranBerkas[] {
  const now = "2026-12-09T08:00:00.000Z";
  return [
    {
      id: "d1",
      jenis: "suratPermohonan",
      namaFile: "surat.pdf",
      ukuranByte: 1024,
      tipeMime: "application/pdf",
      uploadedAt: now,
    },
    {
      id: "d2",
      jenis: "ktp",
      namaFile: "ktp.jpg",
      ukuranByte: 1024,
      tipeMime: "image/jpeg",
      uploadedAt: now,
    },
    {
      id: "d3",
      jenis: "cuplikanLokasi",
      namaFile: "lokasi.png",
      ukuranByte: 1024,
      tipeMime: "image/png",
      uploadedAt: now,
    },
    {
      id: "d4",
      jenis: "fotoBatasPermanen",
      namaFile: "patok1.jpg",
      ukuranByte: 1024,
      tipeMime: "image/jpeg",
      uploadedAt: now,
    },
    {
      id: "d5",
      jenis: "suratPernyataanTandaBatas",
      namaFile: "tanda_batas.pdf",
      ukuranByte: 1024,
      tipeMime: "application/pdf",
      uploadedAt: now,
    },
    {
      id: "d6",
      jenis: "suratPernyataanPenutupanBerkas",
      namaFile: "penutupan.pdf",
      ukuranByte: 1024,
      tipeMime: "application/pdf",
      uploadedAt: now,
    },
  ];
}

test("LocalDataService menyediakan 5 akun demo (1 per role) dan 2 permohonan awal bersih", async () => {
  const service = new LocalDataService(createMemoryStorage());
  const demoAccounts = service.getDemoAccounts();
  assert.equal(demoAccounts.length, 5);
  assert.deepEqual(demoAccounts.map((d) => d.role).sort(), [
    "ADMIN",
    "KASI",
    "KJSB",
    "LOKET",
    "PETUGAS_UKUR",
  ]);

  const admin = await service.loginWithEmailPassword(
    "admin@bpn.go.id",
    "demo123",
  );
  const allPermohonan = await service.listPermohonan(admin);
  assert.equal(allPermohonan.length, 2);
  assert.deepEqual(allPermohonan.map((p) => p.status).sort(), [
    "BERKAS_DITERIMA",
    "LUNAS",
  ]);
});

test("Login menolak kredensial salah dan akun nonaktif", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  await assert.rejects(
    () => service.loginWithEmailPassword("loket@bpn.go.id", "salah"),
    /tidak sesuai/,
  );

  const admin = await service.loginWithEmailPassword(
    "admin@bpn.go.id",
    "demo123",
  );
  const created = await service.createUser(
    {
      nama: "Staf Nonaktif",
      email: "nonaktif@bpn.go.id",
      password: "password123",
      role: "LOKET",
      aktif: false,
    },
    admin,
  );
  assert.equal(created.aktif, false);
  await service.logout();

  await assert.rejects(
    () => service.loginWithEmailPassword("nonaktif@bpn.go.id", "password123"),
    /nonaktif/,
  );
});

test("Alur end-to-end Modul Loket: Permohonan Baru -> Validasi -> Penjadwalan -> SPS -> Lunas", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const loket = await service.loginWithEmailPassword(
    "loket@bpn.go.id",
    "demo123",
  );

  // 1. Permohonan Baru
  const created = await service.createPermohonan(
    {
      namaPemohon: "Dewi Anggraini",
      nik: "5203011205880099",
      kontakWa: "081299887766",
      kontakEmail: "dewi@mail.id",
      alamatPemohon: "Jl. Riau No. 5, Bandung",
      alamatLokasi: "Jl. Pelajar Pejuang No. 18, Bandung",
      koordinat: { lat: -6.925, lng: 107.621 },
      dokumen: makeDummyDocs(),
    },
    loket,
  );
  assert.equal(created.nomor, "2026/BPN-5203/009");
  assert.equal(created.status, "BERKAS_DITERIMA");

  // 2a. Validasi gagal -> TIDAK_LENGKAP + dikembalikanKePemohon
  const partialItems = createEmptyValidasiItems();
  partialItems.a = true;
  await assert.rejects(
    () => service.submitValidasiChecklist(created.id, partialItems, "", loket),
    /wajib diisi/,
  );
  const incomplete = await service.submitValidasiChecklist(
    created.id,
    partialItems,
    "Foto patok kurang jelas.",
    loket,
  );
  assert.equal(incomplete.status, "TIDAK_LENGKAP");
  assert.equal(incomplete.dikembalikanKePemohon, true);

  // 2b. Validasi lengkap semua (a-h) -> LENGKAP
  const fullItems = {
    a: true,
    b: true,
    c: true,
    d: true,
    e: true,
    f: true,
    g: true,
    h: true,
  };
  const complete = await service.submitValidasiChecklist(
    created.id,
    fullItems,
    "Semua berkas lengkap.",
    loket,
  );
  assert.equal(complete.status, "LENGKAP");
  assert.equal(complete.dikembalikanKePemohon, false);

  // 3. Penjadwalan menolak akhir pekan dan bentrok ASN, menerima Senin-Jumat
  await assert.rejects(
    () =>
      service.simpanPenjadwalan(
        created.id,
        {
          tanggal: "2026-12-12", // Sabtu
          jam: "09:00",
          jenisPetugas: "ASN",
          petugasId: "usr-petugas-1",
        },
        loket,
      ),
    /Senin–Jumat/,
  );

  // Bentrok dengan prm-005 di tanggal 2026-12-11
  await assert.rejects(
    () =>
      service.simpanPenjadwalan(
        created.id,
        {
          tanggal: "2026-12-11",
          jam: "09:00",
          jenisPetugas: "ASN",
          petugasId: "usr-petugas-1",
        },
        loket,
      ),
    /bentrok|sudah memiliki jadwal/i,
  );

  const scheduled = await service.simpanPenjadwalan(
    created.id,
    {
      tanggal: "2026-12-18", // Jumat bebas
      jam: "09:00",
      jenisPetugas: "ASN",
      petugasId: "usr-petugas-1",
    },
    loket,
  );
  assert.equal(scheduled.permohonan.status, "JADWAL_DIPILIH");

  // 4. Terbitkan SPS -> SPS_TERBIT lalu MENUNGGU_BAYAR
  const spsRes = await service.terbitkanSps(
    created.id,
    { nomorSps: "SPS/2026/009", nominal: 650000 },
    loket,
  );
  assert.equal(spsRes.permohonan.status, "MENUNGGU_BAYAR");
  assert.equal(
    spsRes.permohonan.sps?.tenggatBayar.startsWith("2026-12-17"),
    true,
  );
  assert.equal(
    spsRes.permohonan.sps?.tanggalPemberitahuan.startsWith("2026-12-11"),
    true,
  );

  // 5. Konfirmasi bayar dengan bukti bayar -> LUNAS
  const lunasRes = await service.konfirmasiBayarSps(
    created.id,
    {
      ntpn: "NTPN-998877",
      buktiBayar: {
        id: "bb-1",
        jenis: "buktiBayarPnbp",
        namaFile: "struk_pnbp.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: "2026-12-10T09:00:00.000Z",
      },
    },
    loket,
  );
  assert.equal(lunasRes.permohonan.status, "LUNAS");

  const logs = await service.listStatusLogs(created.id);
  assert.equal(
    logs.some((l) => l.keStatus === "SPS_TERBIT"),
    true,
  );
  assert.equal(
    logs.some((l) => l.keStatus === "MENUNGGU_BAYAR"),
    true,
  );
  assert.equal(
    logs.some((l) => l.keStatus === "LUNAS"),
    true,
  );
});

test("runAutoBatal membatalkan permohonan MENUNGGU_BAYAR yang melewati tenggat dan mencatat StatusLog", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  // prm-003 punya tenggatBayar 2026-12-13T16:00:00+08:00
  const before = await service.runAutoBatal("2026-12-10T10:00:00+08:00");
  assert.equal(before.length, 0);

  const cancelled = await service.runAutoBatal("2026-12-14T08:00:00+08:00");
  assert.equal(cancelled.length, 1);
  assert.equal(cancelled[0].id, "prm-003");
  assert.equal(cancelled[0].status, "BATAL");

  const logs = await service.listStatusLogs("prm-003");
  assert.equal(logs[0].keStatus, "BATAL");
  assert.match(logs[0].catatan, /auto-batal/i);
});

test("Admin CRUD user hanya dapat dilakukan oleh ADMIN", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const loket = await service.loginWithEmailPassword(
    "loket@bpn.go.id",
    "demo123",
  );
  await assert.rejects(() => service.listUsers(loket), /Administrator/);

  const admin = await service.loginWithEmailPassword(
    "admin@bpn.go.id",
    "demo123",
  );
  const newUser = await service.createUser(
    {
      nama: "Petugas Baru",
      email: "petugas2@bpn.go.id",
      password: "password123",
      role: "PETUGAS_UKUR",
      aktif: true,
    },
    admin,
  );

  const updated = await service.updateUser(
    newUser.id,
    { nama: "Petugas Baru S.T.", aktif: false },
    admin,
  );
  assert.equal(updated.nama, "Petugas Baru S.T.");
  assert.equal(updated.aktif, false);

  await service.deleteUser(newUser.id, admin);
  const usersAfter = await service.listUsers(admin);
  assert.equal(
    usersAfter.some((u) => u.id === newUser.id),
    false,
  );
});

test("Modul Kasi: terbitkanSuratTugas (auto-pick + ganti petugas dengan alasan + TTE) dan simpanPenilaianPetugas", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const loket = await service.loginWithEmailPassword(
    "loket@bpn.go.id",
    "demo123",
  );
  await assert.rejects(
    () =>
      service.terbitkanSuratTugas(
        "prm-004",
        {
          nomorSuratTugas: "ST/2026/BPN-5203/099",
          tanggalSuratTugas: "2026-12-09",
          petugasId: "usr-petugas-2",
          sudahTte: true,
        },
        loket,
      ),
    /KASI atau ADMIN/,
  );

  const kasi = await service.loginWithEmailPassword(
    "kasi@bpn.go.id",
    "demo123",
  );

  // Wajib TTE atau fileTte
  await assert.rejects(
    () =>
      service.terbitkanSuratTugas(
        "prm-004",
        {
          nomorSuratTugas: "ST/2026/BPN-5203/003",
          tanggalSuratTugas: "2026-12-09",
          petugasId: "usr-petugas-2",
          recommendedPetugasId: "usr-petugas-2",
          sudahTte: false,
        },
        kasi,
      ),
    /TTE/,
  );

  // Ganti dari rekomendasi tanpa alasan harus ditolak
  await assert.rejects(
    () =>
      service.terbitkanSuratTugas(
        "prm-004",
        {
          nomorSuratTugas: "ST/2026/BPN-5203/003",
          tanggalSuratTugas: "2026-12-09",
          petugasId: "usr-petugas-3",
          recommendedPetugasId: "usr-petugas-2",
          alasanGantiPetugas: "",
          sudahTte: true,
        },
        kasi,
      ),
    /Alasan penggantian/,
  );

  // Terbitkan Surat Tugas dengan alasan ganti petugas + sudahTte
  const res = await service.terbitkanSuratTugas(
    "prm-004",
    {
      nomorSuratTugas: "ST/2026/BPN-5203/003",
      tanggalSuratTugas: "2026-12-09",
      petugasId: "usr-petugas-3",
      recommendedPetugasId: "usr-petugas-2",
      alasanGantiPetugas: "Wahyu lebih dekat ke lokasi Kec. Lengkong",
      sudahTte: true,
    },
    kasi,
  );
  assert.equal(res.permohonan.status, "SURAT_TUGAS_TERBIT");
  assert.equal(res.permohonan.petugasId, "usr-petugas-3");
  assert.equal(
    res.permohonan.suratTugas?.nomorSuratTugas,
    "ST/2026/BPN-5203/003",
  );
  assert.equal(res.log.keStatus, "SURAT_TUGAS_TERBIT");

  // Simpan skor petugas 1-5 + catatan
  const scored = await service.simpanPenilaianPetugas(
    "prm-008",
    { skor: 5, catatan: "Hasil pengukuran presisi dan cepat." },
    kasi,
  );
  assert.equal(scored.penilaianPetugas?.skor, 5);
  assert.equal(
    scored.penilaianPetugas?.catatan,
    "Hasil pengukuran presisi dan cepat.",
  );
});

test("Master Data Admin: CRUD alat ukur dan metode ukur hanya oleh ADMIN", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const initialMaster = await service.listMasterData();
  assert.equal(initialMaster.alatUkur.length >= 4, true);
  assert.equal(initialMaster.metodeUkur.length >= 4, true);

  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );
  await assert.rejects(
    () =>
      service.createMasterDataItem(
        "alatUkur",
        { kode: "ALT-99", nama: "Ilegal", aktif: true },
        petugas,
      ),
    /Administrator/,
  );

  const admin = await service.loginWithEmailPassword(
    "admin@bpn.go.id",
    "demo123",
  );
  const createdAlat = await service.createMasterDataItem(
    "alatUkur",
    {
      kode: "ALT-05",
      nama: "Total Station Leica TS07",
      keterangan: "Akurasi 1 detik",
      aktif: true,
    },
    admin,
  );
  assert.equal(createdAlat.kode, "ALT-05");

  const updatedAlat = await service.updateMasterDataItem(
    "alatUkur",
    createdAlat.id,
    { aktif: false },
    admin,
  );
  assert.equal(updatedAlat.aktif, false);

  await service.deleteMasterDataItem("alatUkur", createdAlat.id, admin);
  const afterDelete = await service.listMasterData();
  assert.equal(
    afterDelete.alatUkur.some((a) => a.id === createdAlat.id),
    false,
  );
});

test("Modul Petugas Ukur (ASN): hanya melihat tugas sendiri, Persiapan -> BA Berhasil (multi patok) -> Pengolahan Data", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );

  const myTasks = await service.listPermohonan(petugas);
  // prm-004 (petugasId null) & prm-006 (KJSB) tidak boleh terlihat oleh Budi
  assert.equal(
    myTasks.some((p) => p.id === "prm-004"),
    false,
  );
  assert.equal(
    myTasks.some((p) => p.id === "prm-006"),
    false,
  );
  assert.equal(
    myTasks.some((p) => p.id === "prm-005"),
    true,
  );

  // 1. Simpan Persiapan Pengukuran pada prm-005
  const prepped = await service.simpanPersiapanPengukuran(
    "prm-005",
    {
      alatUkurId: "alat-gnss-rtk",
      metodeUkurId: "met-rtk-ntrip",
      siapPetaKerja: true,
      siapBidangPersilSekitar: true,
      siapPetaKawasanHutan: true,
      siapPetaKawasanPerairan: true,
      siapTitikSekutu: true,
      catatan: "Semua peta dasar dan base RTK siap digunakan.",
    },
    petugas,
  );
  assert.equal(
    prepped.persiapanPengukuran?.alatUkurNama,
    "GNSS RTK (Base & Rover)",
  );

  // 2. Submit Berita Acara Lapangan BERHASIL (2 patok + sketsa) -> PENGUKURAN_BERHASIL
  const now = "2026-12-11T12:00:00.000Z";
  const baRes = await service.submitBeritaAcaraLapangan(
    "prm-005",
    {
      tanggalPengukuran: "2026-12-11",
      hasil: "BERHASIL",
      patokList: [
        {
          idPatok: "P-1",
          foto: {
            id: "f-p1",
            jenis: "fotoPatokLapangan",
            namaFile: "patok_p1.jpg",
            ukuranByte: 1024,
            tipeMime: "image/jpeg",
            uploadedAt: now,
          },
          alatUkurId: "alat-gnss-rtk",
          metodeUkurId: "met-rtk-ntrip",
        },
        {
          idPatok: "P-2",
          foto: {
            id: "f-p2",
            jenis: "fotoPatokLapangan",
            namaFile: "patok_p2.jpg",
            ukuranByte: 1024,
            tipeMime: "image/jpeg",
            uploadedAt: now,
          },
          alatUkurId: "alat-total-station",
          metodeUkurId: "met-terestris",
        },
      ],
      sketsaBidang: {
        id: "sk-1",
        jenis: "sketsaBidang",
        namaFile: "sketsa_bidang.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      sketsaBidangBersebelahan: {
        id: "sk-2",
        jenis: "sketsaBidangBersebelahan",
        namaFile: "bidang_sebelah.jpg",
        ukuranByte: 2048,
        tipeMime: "image/jpeg",
        uploadedAt: now,
      },
      catatan: "Pengukuran selesai lancar, 2 titik patok terpasang.",
    },
    petugas,
  );
  assert.equal(baRes.permohonan.status, "PENGUKURAN_BERHASIL");
  assert.equal(baRes.permohonan.beritaAcaraLapangan?.patokList?.length, 2);
  assert.equal(baRes.permohonan.beritaAcaraLapangan?.terlambat, false);

  // 3. Submit Pengolahan Data -> PENGOLAHAN_DATA
  const olahRes = await service.submitPengolahanDataAsn(
    "prm-005",
    {
      gambarKartir: {
        id: "gk-1",
        jenis: "gambarKartir",
        namaFile: "kartir_005.dwg",
        ukuranByte: 4096,
        tipeMime: "application/acad",
        uploadedAt: now,
      },
      checkBlockAdjustment: true,
      checkPemetaanSpasialNib: true,
      checkTidakOverlapKawasan: true,
      beritaAcaraKualitasData: {
        id: "baq-1",
        jenis: "baPeningkatanKualitasData",
        namaFile: "ba_kualitas_data_005.pdf",
        ukuranByte: 3072,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
    },
    petugas,
  );
  assert.equal(olahRes.permohonan.status, "PENGOLAHAN_DATA");
  assert.equal(olahRes.permohonan.pengolahanData?.versi, "ASN");
});

test("Modul KJSB: hanya melihat tugas KJSB-nya dan unggah Kartir + BA (versi KJSB) menjadi PENGOLAHAN_DATA", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const kjsb = await service.loginWithEmailPassword(
    "kjsb@bpn.go.id",
    "demo123",
  );

  const kjsbTasks = await service.listPermohonan(kjsb);
  assert.equal(
    kjsbTasks.every(
      (p) => p.jenisPetugas === "KJSB" && p.petugasId === kjsb.id,
    ),
    true,
  );
  assert.equal(
    kjsbTasks.some((p) => p.id === "prm-006"),
    true,
  );
  assert.equal(
    kjsbTasks.some((p) => p.id === "prm-005"),
    false,
  );

  const now = "2026-12-09T15:00:00.000Z";
  const res = await service.submitPengolahanDataKjsb(
    "prm-006",
    {
      tanggalPengukuran: "2026-12-09",
      gambarKartir: {
        id: "gk-kjsb",
        jenis: "gambarKartir",
        namaFile: "kartir_kjsb_006.pdf",
        ukuranByte: 4096,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      beritaAcaraKjsb: {
        id: "ba-kjsb",
        jenis: "baLapanganKjsb",
        namaFile: "ba_kjsb_006.pdf",
        ukuranByte: 3072,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      catatan: "Pengukuran & pengolahan data KJSB lengkap.",
    },
    kjsb,
  );
  assert.equal(res.permohonan.status, "PENGOLAHAN_DATA");
  assert.equal(res.permohonan.pengolahanData?.versi, "KJSB");

  const logs = await service.listStatusLogs("prm-006");
  assert.equal(logs[0].keStatus, "PENGOLAHAN_DATA");
  assert.equal(
    logs.some((l) => l.keStatus === "PENGUKURAN_BERHASIL"),
    true,
  );
});

test("Tahap 5 Verifikasi Kartir: LOLOS wajib tidak tumpang tindih, Perbaikan Pemetaan dapat diunggah ulang ASN & KJSB, GAGAL -> VERIFIKASI_GAGAL", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const kasi = await service.loginWithEmailPassword(
    "kasi@bpn.go.id",
    "demo123",
  );
  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );

  // prm-007 berstatus PENGOLAHAN_DATA milik usr-petugas-1
  // 1. LOLOS tanpa centang tidakTumpangTindih harus ditolak
  await assert.rejects(
    () =>
      service.verifikasiGambarKartir(
        "prm-007",
        {
          keputusan: "LOLOS",
          tidakTumpangTindih: false,
          catatan: "Coba lolos tanpa cek tumpang tindih",
        },
        kasi,
      ),
    /tumpang tindih/i,
  );

  // 2. Perlu Perbaikan Pemetaan -> tetap PENGOLAHAN_DATA dengan flag perluPerbaikanPemetaan
  const perbaikan = await service.verifikasiGambarKartir(
    "prm-007",
    {
      keputusan: "PERBAIKAN_PEMETAAN",
      tidakTumpangTindih: true,
      catatan: "Perbaiki garis batas utara yang bergeser 0.4 meter.",
    },
    kasi,
  );
  assert.equal(perbaikan.permohonan.status, "PENGOLAHAN_DATA");
  assert.equal(perbaikan.permohonan.perluPerbaikanPemetaan, true);
  assert.match(
    perbaikan.permohonan.catatanPerbaikanPemetaan ?? "",
    /0\.4 meter/,
  );

  // 3. Petugas Ukur ASN mengunggah ulang pengolahan data
  const now = "2026-12-09T10:00:00.000Z";
  const resubmitted = await service.submitPengolahanDataAsn(
    "prm-007",
    {
      gambarKartir: {
        id: "gk-rev-1",
        jenis: "gambarKartir",
        namaFile: "kartir_007_revisi.dwg",
        ukuranByte: 4096,
        tipeMime: "application/acad",
        uploadedAt: now,
      },
      checkBlockAdjustment: true,
      checkPemetaanSpasialNib: true,
      checkTidakOverlapKawasan: true,
      beritaAcaraKualitasData: {
        id: "ba-rev-1",
        jenis: "baPeningkatanKualitasData",
        namaFile: "ba_kualitas_007_rev.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      catatan: "Batas utara sudah disesuaikan.",
    },
    petugas,
  );
  assert.equal(resubmitted.permohonan.status, "PENGOLAHAN_DATA");
  assert.equal(resubmitted.permohonan.perluPerbaikanPemetaan, false);

  // 4. Kasi menyatakan LOLOS -> VERIFIKASI_LOLOS
  const lolos = await service.verifikasiGambarKartir(
    "prm-007",
    {
      keputusan: "LOLOS",
      tidakTumpangTindih: true,
      catatan: "Hasil perbaikan sesuai dan bebas tumpang tindih.",
    },
    kasi,
  );
  assert.equal(lolos.permohonan.status, "VERIFIKASI_LOLOS");

  // 5. Uji KJSB juga bisa perbaikan pemetaan dan GAGAL -> VERIFIKASI_GAGAL
  const kjsb = await service.loginWithEmailPassword(
    "kjsb@bpn.go.id",
    "demo123",
  );
  await service.submitPengolahanDataKjsb(
    "prm-006",
    {
      tanggalPengukuran: "2026-12-09",
      gambarKartir: {
        id: "gk-kjsb-1",
        jenis: "gambarKartir",
        namaFile: "kartir_kjsb_006.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      beritaAcaraKjsb: {
        id: "ba-kjsb-1",
        jenis: "baLapanganKjsb",
        namaFile: "ba_kjsb_006.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
    },
    kjsb,
  );
  const kjsbGagal = await service.verifikasiGambarKartir(
    "prm-006",
    {
      keputusan: "GAGAL",
      tidakTumpangTindih: false,
      catatan: "Bidang bertampalan dengan SHM terdaftar di sisi timur.",
    },
    kasi,
  );
  assert.equal(kjsbGagal.permohonan.status, "VERIFIKASI_GAGAL");
});

test("Tahap 5 Penutupan Berkas (KASI) -> BERKAS_DITUTUP -> Serahkan ke Pemohon (LOKET) + Kutipan PBT", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const kasi = await service.loginWithEmailPassword(
    "kasi@bpn.go.id",
    "demo123",
  );
  const loket = await service.loginWithEmailPassword(
    "loket@bpn.go.id",
    "demo123",
  );
  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );

  // Gagalkan pengukuran prm-005 -> PENGUKURAN_GAGAL
  await service.submitBeritaAcaraLapangan(
    "prm-005",
    {
      tanggalPengukuran: "2026-12-11",
      hasil: "GAGAL",
      alasanGagal: "Pemohon/saksi berbatasan tidak hadir di lokasi pengukuran",
      catatan: "Sudah ditunggu 2 jam namun saksi batas tidak hadir.",
    },
    petugas,
  );

  // Kasi menutup berkas prm-005 -> BERKAS_DITUTUP
  const closed = await service.tutupBerkas(
    "prm-005",
    {
      nomorBeritaAcara: "BA-TUTUP/2026/BPN-5203/001",
      tanggalPenutupan: "2026-12-12",
      alasan:
        "Pemohon atau saksi berbatasan tidak hadir melebihi batas penjadwalan ulang",
      catatan: "Berkas ditutup dan diserahkan ke loket untuk diambil pemohon.",
    },
    kasi,
  );
  assert.equal(closed.permohonan.status, "BERKAS_DITUTUP");
  assert.equal(
    closed.permohonan.penutupanBerkas?.nomorBeritaAcara,
    "BA-TUTUP/2026/BPN-5203/001",
  );

  // Loket menyerahkan berkas ditutup ke pemohon
  const handedClosed = await service.serahkanKutipanPbt(
    "prm-005",
    {
      penerimaNama: "Hj. Kartini Wulandari",
      catatan: "Pemohon telah menerima salinan BA Penutupan Berkas.",
    },
    loket,
  );
  assert.equal(handedClosed.permohonan.status, "KUTIPAN_PBT_DISERAHKAN");
  assert.equal(
    handedClosed.permohonan.penyerahanPbt?.jenisPenyerahan,
    "BERKAS_DITUTUP",
  );

  // Verifikasi Lolos -> Kutipan PBT oleh Loket
  await service.verifikasiGambarKartir(
    "prm-007",
    {
      keputusan: "LOLOS",
      tidakTumpangTindih: true,
      catatan: "Siap cetak kutipan PBT.",
    },
    kasi,
  );

  await assert.rejects(
    () =>
      service.serahkanKutipanPbt("prm-007", { penerimaNama: "Yuniar" }, loket),
    /file Kutipan|Bhumi/i,
  );

  const pbtRes = await service.serahkanKutipanPbt(
    "prm-007",
    {
      fileKutipanPbt: {
        id: "pbt-007",
        jenis: "kutipanPbt",
        namaFile: "kutipan_pbt_007.pdf",
        ukuranByte: 5120,
        tipeMime: "application/pdf",
        uploadedAt: "2026-12-09T11:00:00.000Z",
      },
      linkBhumiAtrBpn: "https://bhumi.atrbpn.go.id/peta?nib=52030001",
      penerimaNama: "Yuniar Permatasari",
      catatan: "Kutipan PBT diserahkan + tautan Bhumi dikirim via WA.",
    },
    loket,
  );
  assert.equal(pbtRes.permohonan.status, "KUTIPAN_PBT_DISERAHKAN");
  assert.equal(pbtRes.permohonan.penyerahanPbt?.jenisPenyerahan, "KUTIPAN_PBT");
  assert.equal(
    pbtRes.permohonan.penyerahanPbt?.linkBhumiAtrBpn,
    "https://bhumi.atrbpn.go.id/peta?nib=52030001",
  );
});

test("RBAC listStatusLogs membatasi log milik Petugas Ukur dan KJSB", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );
  const kjsb = await service.loginWithEmailPassword(
    "kjsb@bpn.go.id",
    "demo123",
  );

  const petugasLogs = await service.listStatusLogs(undefined, petugas);
  // prm-001 (BERKAS_DITERIMA) & prm-006 (KJSB) tidak boleh muncul
  assert.equal(
    petugasLogs.some((l) => l.permohonanId === "prm-001"),
    false,
  );
  assert.equal(
    petugasLogs.some((l) => l.permohonanId === "prm-006"),
    false,
  );
  assert.equal(
    petugasLogs.some((l) => l.permohonanId === "prm-005"),
    true,
  );

  const kjsbLogs = await service.listStatusLogs(undefined, kjsb);
  assert.equal(
    kjsbLogs.some((l) => l.permohonanId === "prm-005"),
    false,
  );
  assert.equal(
    kjsbLogs.some((l) => l.permohonanId === "prm-006"),
    true,
  );
});

test("End-to-End Penuh: BERKAS_DITERIMA -> KUTIPAN_PBT_DISERAHKAN tanpa transisi buntu", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const loket = await service.loginWithEmailPassword(
    "loket@bpn.go.id",
    "demo123",
  );
  const kasi = await service.loginWithEmailPassword(
    "kasi@bpn.go.id",
    "demo123",
  );
  const petugas = await service.loginWithEmailPassword(
    "petugas@bpn.go.id",
    "demo123",
  );
  const now = "2026-12-09T12:00:00.000Z";

  // 1. Loket terima berkas
  const p1 = await service.createPermohonan(
    {
      namaPemohon: "Eko Purnomo E2E",
      nik: "5203011205880777",
      kontakWa: "081234567777",
      kontakEmail: "eko.e2e@mail.id",
      alamatPemohon: "Jl. Merdeka No. 1, Bandung",
      alamatLokasi: "Jl. Braga No. 99, Bandung",
      koordinat: { lat: -6.9175, lng: 107.6095 },
      dokumen: makeDummyDocs(),
    },
    loket,
  );
  assert.equal(p1.status, "BERKAS_DITERIMA");

  // 2. Loket validasi -> LENGKAP
  const p2 = await service.submitValidasiChecklist(
    p1.id,
    { a: true, b: true, c: true, d: true, e: true, f: true, g: true, h: true },
    "Berkas lengkap semua.",
    loket,
  );
  assert.equal(p2.status, "LENGKAP");

  // 3. Loket penjadwalan -> JADWAL_DIPILIH (pilih Senin 2026-12-21 untuk Budi Santoso)
  const p3 = await service.simpanPenjadwalan(
    p1.id,
    {
      tanggal: "2026-12-21",
      jam: "09:00",
      jenisPetugas: "ASN",
      petugasId: "usr-petugas-1",
    },
    loket,
  );
  assert.equal(p3.permohonan.status, "JADWAL_DIPILIH");

  // 4. Loket SPS -> SPS_TERBIT -> MENUNGGU_BAYAR -> LUNAS
  const p4 = await service.terbitkanSps(
    p1.id,
    { nomorSps: "SPS/2026/E2E", nominal: 550000 },
    loket,
  );
  assert.equal(p4.permohonan.status, "MENUNGGU_BAYAR");

  const p5 = await service.konfirmasiBayarSps(
    p1.id,
    {
      ntpn: "NTPN-E2E-123",
      buktiBayar: {
        id: "bb-e2e",
        jenis: "buktiBayarPnbp",
        namaFile: "bukti_e2e.pdf",
        ukuranByte: 1024,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
    },
    loket,
  );
  assert.equal(p5.permohonan.status, "LUNAS");

  // 5. Kasi penugasan & Surat Tugas TTE -> SURAT_TUGAS_TERBIT
  const p6 = await service.terbitkanSuratTugas(
    p1.id,
    {
      nomorSuratTugas: "ST/2026/BPN-5203/E2E",
      tanggalSuratTugas: "2026-12-09",
      petugasId: "usr-petugas-1",
      sudahTte: true,
    },
    kasi,
  );
  assert.equal(p6.permohonan.status, "SURAT_TUGAS_TERBIT");

  // 6. Petugas Ukur Persiapan -> BA Lapangan -> PENGUKURAN_BERHASIL -> PENGOLAHAN_DATA
  await service.simpanPersiapanPengukuran(
    p1.id,
    {
      alatUkurId: "alat-gnss-rtk",
      metodeUkurId: "met-rtk-ntrip",
      siapPetaKerja: true,
      siapBidangPersilSekitar: true,
      siapPetaKawasanHutan: true,
      siapPetaKawasanPerairan: true,
      siapTitikSekutu: true,
      catatan: "Siap ukur.",
    },
    petugas,
  );

  const p7 = await service.submitBeritaAcaraLapangan(
    p1.id,
    {
      tanggalPengukuran: "2026-12-21",
      hasil: "BERHASIL",
      patokList: [
        {
          idPatok: "P1",
          foto: {
            id: "f-e2e-1",
            jenis: "fotoPatokLapangan",
            namaFile: "p1.jpg",
            ukuranByte: 1024,
            tipeMime: "image/jpeg",
            uploadedAt: now,
          },
          alatUkurId: "alat-gnss-rtk",
          metodeUkurId: "met-rtk-ntrip",
        },
      ],
      sketsaBidang: {
        id: "sk-e2e-1",
        jenis: "sketsaBidang",
        namaFile: "sketsa.pdf",
        ukuranByte: 1024,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      sketsaBidangBersebelahan: {
        id: "sk-e2e-2",
        jenis: "sketsaBidangBersebelahan",
        namaFile: "sebelah.jpg",
        ukuranByte: 1024,
        tipeMime: "image/jpeg",
        uploadedAt: now,
      },
    },
    petugas,
  );
  assert.equal(p7.permohonan.status, "PENGUKURAN_BERHASIL");

  const p8 = await service.submitPengolahanDataAsn(
    p1.id,
    {
      gambarKartir: {
        id: "gk-e2e-1",
        jenis: "gambarKartir",
        namaFile: "kartir_e2e.dwg",
        ukuranByte: 2048,
        tipeMime: "application/acad",
        uploadedAt: now,
      },
      checkBlockAdjustment: true,
      checkPemetaanSpasialNib: true,
      checkTidakOverlapKawasan: true,
      beritaAcaraKualitasData: {
        id: "ba-e2e-1",
        jenis: "baPeningkatanKualitasData",
        namaFile: "ba_e2e.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
    },
    petugas,
  );
  assert.equal(p8.permohonan.status, "PENGOLAHAN_DATA");

  // 7. Kasi Perbaikan Pemetaan -> Petugas Unggah Ulang -> Kasi Verifikasi Lolos -> VERIFIKASI_LOLOS
  await service.verifikasiGambarKartir(
    p1.id,
    {
      keputusan: "PERBAIKAN_PEMETAAN",
      tidakTumpangTindih: true,
      catatan: "Lengkapi keterangan NIB bidang tetangga.",
    },
    kasi,
  );

  await service.submitPengolahanDataAsn(
    p1.id,
    {
      gambarKartir: {
        id: "gk-e2e-2",
        jenis: "gambarKartir",
        namaFile: "kartir_e2e_v2.dwg",
        ukuranByte: 2048,
        tipeMime: "application/acad",
        uploadedAt: now,
      },
      checkBlockAdjustment: true,
      checkPemetaanSpasialNib: true,
      checkTidakOverlapKawasan: true,
      beritaAcaraKualitasData: {
        id: "ba-e2e-2",
        jenis: "baPeningkatanKualitasData",
        namaFile: "ba_e2e_v2.pdf",
        ukuranByte: 2048,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
    },
    petugas,
  );

  const p9 = await service.verifikasiGambarKartir(
    p1.id,
    {
      keputusan: "LOLOS",
      tidakTumpangTindih: true,
      catatan: "Verifikasi gambar kartir lolos.",
    },
    kasi,
  );
  assert.equal(p9.permohonan.status, "VERIFIKASI_LOLOS");

  // 8. Loket serahkan Kutipan PBT -> KUTIPAN_PBT_DISERAHKAN
  const p10 = await service.serahkanKutipanPbt(
    p1.id,
    {
      fileKutipanPbt: {
        id: "pbt-e2e",
        jenis: "kutipanPbt",
        namaFile: "kutipan_pbt_e2e.pdf",
        ukuranByte: 3072,
        tipeMime: "application/pdf",
        uploadedAt: now,
      },
      linkBhumiAtrBpn: "https://bhumi.atrbpn.go.id/e2e",
      penerimaNama: "Eko Purnomo E2E",
    },
    loket,
  );
  assert.equal(p10.permohonan.status, "KUTIPAN_PBT_DISERAHKAN");

  const finalLogs = await service.listStatusLogs(p1.id);
  const statusesInOrder = [...finalLogs].reverse().map((l) => l.keStatus);
  assert.deepEqual(statusesInOrder, [
    "BERKAS_DITERIMA",
    "LENGKAP",
    "JADWAL_DIPILIH",
    "SPS_TERBIT",
    "MENUNGGU_BAYAR",
    "LUNAS",
    "SURAT_TUGAS_TERBIT",
    "PENGUKURAN_BERHASIL",
    "PENGOLAHAN_DATA",
    "PENGOLAHAN_DATA",
    "PENGOLAHAN_DATA",
    "VERIFIKASI_LOLOS",
    "KUTIPAN_PBT_DISERAHKAN",
  ]);
});

test("Notifikasi: Kasi menerbitkan surat tugas mengirim notif tugas baru ke petugas ukur dan mendukung tandai dibaca", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const kasi = await service.loginWithEmailPassword(
    "kasi@bpn.go.id",
    "demo123",
  );
  const dedi = await service.loginWithEmailPassword(
    "dedi.ukur@bpn.go.id",
    "demo123",
  );

  const beforeDedi = await service.listNotifikasi(dedi, "2026-12-08");
  assert.equal(
    beforeDedi.some((n) => n.permohonanId === "prm-004"),
    false,
  );

  await service.terbitkanSuratTugas(
    "prm-004",
    {
      nomorSuratTugas: "ST/2026/BPN-5203/099",
      tanggalSuratTugas: "2026-12-08",
      petugasId: dedi.id,
      recommendedPetugasId: dedi.id,
      sudahTte: true,
    },
    kasi,
  );

  const afterDedi = await service.listNotifikasi(dedi, "2026-12-08");
  const notifTugas = afterDedi.find(
    (n) => n.permohonanId === "prm-004" && n.kategori === "TUGAS_BARU",
  );
  assert.ok(
    notifTugas,
    "Petugas ukur yang ditunjuk wajib menerima notifikasi tugas baru",
  );
  assert.equal(notifTugas.dibaca, false);
  assert.match(notifTugas.judul, /tugas ukur baru/i);

  await service.markNotifikasiDibaca(notifTugas.id, dedi);
  const afterRead = await service.listNotifikasi(dedi, "2026-12-08");
  assert.equal(afterRead.find((n) => n.id === notifTugas.id)?.dibaca, true);
});

test("TV Live snapshot menyediakan seluruh berkas non-sensitif tanpa NIK dan kontak pribadi", async () => {
  const service = new LocalDataService(
    createMemoryStorage(),
    createFullTestSeed,
  );
  const snapshot = await service.listTvLiveSnapshot();
  assert.equal(snapshot.items.length, 8);
  assert.equal(snapshot.logs.length > 0, true);
  const first = snapshot.items[0] as unknown as Record<string, unknown>;
  assert.equal("nik" in first, false);
  assert.equal("kontakWa" in first, false);
  assert.equal("kontakEmail" in first, false);
});
