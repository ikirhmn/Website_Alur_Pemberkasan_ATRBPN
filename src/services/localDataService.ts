import type {
  AppNotifikasi,
  BeritaAcaraLapangan,
  KutipanPbtPenyerahan,
  LampiranBerkas,
  MasterDataItem,
  MasterDataStore,
  NotifikasiViewItem,
  PatokLampiran,
  PengolahanData,
  PenutupanBerkas,
  Permohonan,
  PublicUser,
  StatusLog,
  StatusPermohonan,
  User,
  ValidasiItemKey,
  VerifikasiKartir,
} from "../domain/types";
import { isValidBhumiUrl } from "../domain/akhir";
import {
  allPengolahanChecked,
  isBeritaAcaraTerlambat,
} from "../domain/lapangan";
import {
  allValidasiChecked,
  calculateSpsDates,
  extractDatePart,
  findOverdueMenungguBayar,
  generateNomorPermohonan,
  getAsnAvailabilityForDate,
  isValidNik16,
  isWeekday,
} from "../domain/loket";
import { getJakartaDateStr, isValidSkorPetugas } from "../domain/kasi";
import { mergeNotificationsForUser } from "../domain/notifikasi";
import {
  buildUserNameMap,
  sanitizeLogsForTvLive,
  sanitizePermohonanForTvLive,
} from "../domain/tvLive";
import {
  findPermohonanByNomor,
  sanitizePermohonanForPublicTracking,
  type PublicTrackingResult,
} from "../domain/lacakPublik";
import {
  canUserViewPermohonan,
  ubahStatus as transitionPermohonanStatus,
} from "../domain/workflow";
import type {
  CreateMasterDataInput,
  CreatePermohonanInput,
  CreateUserInput,
  DemoAccountInfo,
  IDataService,
  KonfirmasiBayarInput,
  MasterDataKategori,
  PenjadwalanInput,
  PenutupanBerkasInput,
  SerahkanKutipanPbtInput,
  SimpanPenilaianInput,
  SimpanPersiapanInput,
  SubmitBeritaAcaraInput,
  SubmitPengolahanAsnInput,
  SubmitPengolahanKjsbInput,
  TerbitkanSpsInput,
  TerbitkanSuratTugasInput,
  TvLiveSnapshot,
  UbahStatusServiceResult,
  UpdateMasterDataInput,
  UpdateUserInput,
  VerifikasiKartirInput,
} from "./dataService";
import {
  SEED_ALAT_UKUR,
  SEED_METODE_UKUR,
  SEED_NOTIFIKASI,
  SEED_PERMOHONAN,
  SEED_STATUS_LOGS,
  SEED_USERS,
} from "./seedData";

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createMemoryStorage(): StorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

export interface PersistedDatabase {
  users: User[];
  permohonan: Permohonan[];
  logs: StatusLog[];
  masterData: MasterDataStore;
  notifikasi: AppNotifikasi[];
  notifikasiReadByUser: Record<string, string[]>;
}

export const DB_STORAGE_KEY = "bpn_pengukuran_db_v2";
const SESSION_STORAGE_KEY = "bpn_pengukuran_session_v1";

function toPublicUser(user: User): PublicUser {
  const { password: _password, ...rest } = user;
  return rest;
}

function cloneDefaultMasterData(): MasterDataStore {
  return {
    alatUkur: SEED_ALAT_UKUR.map((item) => ({ ...item })),
    metodeUkur: SEED_METODE_UKUR.map((item) => ({ ...item })),
  };
}

function cloneDefaultNotifikasi(): AppNotifikasi[] {
  return SEED_NOTIFIKASI.map((n) => ({
    ...n,
    targetRoles: [...n.targetRoles],
  }));
}

function appendNotifList(
  existing: AppNotifikasi[],
  ...items: AppNotifikasi[]
): AppNotifikasi[] {
  return [...items, ...existing].slice(0, 200);
}

function cloneSeedDatabase(): PersistedDatabase {
  return {
    users: SEED_USERS.map((u) => ({ ...u })),
    permohonan: SEED_PERMOHONAN.map((p) => ({
      ...p,
      koordinat: { ...p.koordinat },
      sps: p.sps ? { ...p.sps } : undefined,
      suratTugas: p.suratTugas ? { ...p.suratTugas } : undefined,
      persiapanPengukuran: p.persiapanPengukuran
        ? { ...p.persiapanPengukuran }
        : undefined,
      beritaAcaraLapangan: p.beritaAcaraLapangan
        ? { ...p.beritaAcaraLapangan }
        : undefined,
      pengolahanData: p.pengolahanData ? { ...p.pengolahanData } : undefined,
      penilaianPetugas: p.penilaianPetugas
        ? { ...p.penilaianPetugas }
        : undefined,
      dokumen: p.dokumen ? p.dokumen.map((d) => ({ ...d })) : undefined,
      validasiChecklist: p.validasiChecklist
        ? {
            ...p.validasiChecklist,
            items: { ...p.validasiChecklist.items },
          }
        : undefined,
    })),
    logs: SEED_STATUS_LOGS.map((l) => ({ ...l })),
    masterData: cloneDefaultMasterData(),
    notifikasi: cloneDefaultNotifikasi(),
    notifikasiReadByUser: {},
  };
}

export class LocalDataService implements IDataService {
  private readonly storage: StorageAdapter;
  private readonly seedFactory: () => PersistedDatabase;

  constructor(
    storage?: StorageAdapter,
    seedFactory: () => PersistedDatabase = cloneSeedDatabase,
  ) {
    if (storage) {
      this.storage = storage;
    } else if (typeof window !== "undefined" && window.localStorage) {
      this.storage = window.localStorage;
    } else {
      this.storage = createMemoryStorage();
    }
    this.seedFactory = seedFactory;
    this.ensureSeeded();
  }

  private ensureSeeded(): PersistedDatabase {
    const raw = this.storage.getItem(DB_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
        if (
          Array.isArray(parsed.users) &&
          Array.isArray(parsed.permohonan) &&
          Array.isArray(parsed.logs)
        ) {
          const defaults = cloneDefaultMasterData();
          const hasAlat = Array.isArray(parsed.masterData?.alatUkur);
          const hasMetode = Array.isArray(parsed.masterData?.metodeUkur);
          const hasNotif = Array.isArray(parsed.notifikasi);
          const hasReadMap =
            parsed.notifikasiReadByUser !== null &&
            typeof parsed.notifikasiReadByUser === "object";
          const hydrated: PersistedDatabase = {
            users: parsed.users,
            permohonan: parsed.permohonan,
            logs: parsed.logs,
            masterData: {
              alatUkur: hasAlat
                ? parsed.masterData!.alatUkur
                : defaults.alatUkur,
              metodeUkur: hasMetode
                ? parsed.masterData!.metodeUkur
                : defaults.metodeUkur,
            },
            notifikasi: hasNotif
              ? parsed.notifikasi!
              : cloneDefaultNotifikasi(),
            notifikasiReadByUser: hasReadMap
              ? (parsed.notifikasiReadByUser as Record<string, string[]>)
              : {},
          };
          if (!hasAlat || !hasMetode || !hasNotif || !hasReadMap) {
            this.storage.setItem(DB_STORAGE_KEY, JSON.stringify(hydrated));
          }
          return hydrated;
        }
      } catch {
        // Fallback to seed if corrupted
      }
    }
    const fresh = this.seedFactory();
    this.storage.setItem(DB_STORAGE_KEY, JSON.stringify(fresh));
    return fresh;
  }

  private readDb(): PersistedDatabase {
    return this.ensureSeeded();
  }

  private writeDb(db: PersistedDatabase): void {
    this.storage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  }

  private assertActiveActor(aktor: PublicUser): void {
    if (!aktor.aktif) {
      throw new Error(
        "Akun Anda berstatus nonaktif dan tidak dapat melakukan tindakan.",
      );
    }
  }

  private assertLoketOrAdmin(aktor: PublicUser): void {
    this.assertActiveActor(aktor);
    if (aktor.role !== "LOKET" && aktor.role !== "ADMIN") {
      throw new Error(
        "Hanya peran LOKET atau ADMIN yang berhak mengakses Modul Loket.",
      );
    }
  }

  private assertKasiOrAdmin(aktor: PublicUser): void {
    this.assertActiveActor(aktor);
    if (aktor.role !== "KASI" && aktor.role !== "ADMIN") {
      throw new Error(
        "Hanya peran KASI atau ADMIN yang berhak mengakses Modul Kasi.",
      );
    }
  }

  private assertLoketKasiOrAdmin(aktor: PublicUser): void {
    this.assertActiveActor(aktor);
    if (
      aktor.role !== "LOKET" &&
      aktor.role !== "KASI" &&
      aktor.role !== "ADMIN"
    ) {
      throw new Error("Peran Anda tidak berhak mengakses daftar petugas.");
    }
  }

  private assertAdmin(aktor: PublicUser): void {
    this.assertActiveActor(aktor);
    if (aktor.role !== "ADMIN") {
      throw new Error(
        "Hanya Administrator yang berhak mengelola data pengguna.",
      );
    }
  }

  getDemoAccounts(): DemoAccountInfo[] {
    const primaryIds = new Set([
      "usr-loket-1",
      "usr-kasi-1",
      "usr-petugas-1",
      "usr-kjsb-1",
      "usr-admin-1",
    ]);
    return SEED_USERS.filter((u) => primaryIds.has(u.id)).map((u) => ({
      role: u.role,
      nama: u.nama,
      email: u.email,
      password: u.password,
    }));
  }

  async getCurrentUser(): Promise<PublicUser | null> {
    const userId = this.storage.getItem(SESSION_STORAGE_KEY);
    if (!userId) return null;
    const db = this.readDb();
    const found = db.users.find((u) => u.id === userId);
    if (!found || !found.aktif) {
      this.storage.removeItem(SESSION_STORAGE_KEY);
      return null;
    }
    return toPublicUser(found);
  }

  async loginWithEmailPassword(
    email: string,
    password: string,
  ): Promise<PublicUser> {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new Error("Email dan kata sandi wajib diisi.");
    }

    const db = this.readDb();
    const user = db.users.find(
      (u) => u.email.toLowerCase() === normalizedEmail,
    );
    if (!user || user.password !== password) {
      throw new Error("Email atau kata sandi tidak sesuai.");
    }
    if (!user.aktif) {
      throw new Error(
        "Akun Anda berstatus nonaktif. Hubungi Administrator untuk mengaktifkan kembali.",
      );
    }

    this.storage.setItem(SESSION_STORAGE_KEY, user.id);
    return toPublicUser(user);
  }

  async logout(): Promise<void> {
    this.storage.removeItem(SESSION_STORAGE_KEY);
  }

  async listPermohonan(currentUser: PublicUser): Promise<Permohonan[]> {
    const db = this.readDb();
    return db.permohonan
      .filter((item) => canUserViewPermohonan(item, currentUser))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getPermohonanById(
    id: string,
    currentUser: PublicUser,
  ): Promise<Permohonan | null> {
    const db = this.readDb();
    const found = db.permohonan.find((item) => item.id === id);
    if (!found) return null;
    if (!canUserViewPermohonan(found, currentUser)) {
      return null;
    }
    return found;
  }

  async listStatusLogs(
    permohonanId?: string,
    aktor?: PublicUser,
  ): Promise<StatusLog[]> {
    const db = this.readDb();
    let allowedIds: Set<string> | null = null;
    if (aktor && (aktor.role === "PETUGAS_UKUR" || aktor.role === "KJSB")) {
      allowedIds = new Set(
        db.permohonan
          .filter((p) => canUserViewPermohonan(p, aktor))
          .map((p) => p.id),
      );
    }

    const filtered = db.logs.filter((log) => {
      if (permohonanId && log.permohonanId !== permohonanId) return false;
      if (allowedIds && !allowedIds.has(log.permohonanId)) return false;
      return true;
    });
    return [...filtered].sort((a, b) => b.kapan.localeCompare(a.kapan));
  }

  async ubahStatus(
    permohonanId: string,
    statusBaru: StatusPermohonan,
    catatan: string,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Data permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!canUserViewPermohonan(current, aktor)) {
      throw new Error("Anda tidak memiliki akses terhadap permohonan ini.");
    }

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      current,
      statusBaru,
      catatan,
      {
        id: aktor.id,
        nama: aktor.nama,
        role: aktor.role,
      },
    );

    const nextPermohonan = [...db.permohonan];
    nextPermohonan[idx] = permohonanBaru;

    this.writeDb({
      ...db,
      permohonan: nextPermohonan,
      logs: [statusLog, ...db.logs],
    });

    return { permohonan: permohonanBaru, log: statusLog };
  }

  async listPetugasOptions(aktor: PublicUser): Promise<PublicUser[]> {
    this.assertLoketKasiOrAdmin(aktor);
    const db = this.readDb();
    return db.users
      .filter(
        (u) => u.aktif && (u.role === "PETUGAS_UKUR" || u.role === "KJSB"),
      )
      .map(toPublicUser)
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }

  async createPermohonan(
    input: CreatePermohonanInput,
    aktor: PublicUser,
  ): Promise<Permohonan> {
    this.assertLoketOrAdmin(aktor);

    const namaPemohon = input.namaPemohon.trim();
    const nik = input.nik.trim();
    const kontakWa = input.kontakWa.trim();
    const kontakEmail = input.kontakEmail.trim();
    const alamatPemohon = input.alamatPemohon.trim();
    const alamatLokasi = input.alamatLokasi.trim();

    if (!namaPemohon) throw new Error("Nama pemohon wajib diisi.");
    if (!isValidNik16(nik)) throw new Error("NIK harus tepat 16 digit angka.");
    if (!kontakWa || kontakWa.replace(/\D/g, "").length < 9) {
      throw new Error("Nomor WhatsApp pemohon tidak valid.");
    }
    if (!kontakEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(kontakEmail)) {
      throw new Error("Format email pemohon tidak valid.");
    }
    if (!alamatPemohon) throw new Error("Alamat pemohon wajib diisi.");
    if (!alamatLokasi) throw new Error("Alamat lokasi bidang wajib diisi.");

    const requiredDocs = [
      "suratPermohonan",
      "ktp",
      "cuplikanLokasi",
      "fotoBatasPermanen",
      "suratPernyataanTandaBatas",
      "suratPernyataanPenutupanBerkas",
    ] as const;

    for (const jenis of requiredDocs) {
      if (!input.dokumen.some((d) => d.jenis === jenis)) {
        throw new Error(`Dokumen wajib belum diunggah: ${jenis}.`);
      }
    }

    const db = this.readDb();
    const now = new Date().toISOString();
    const nomor = generateNomorPermohonan(
      db.permohonan,
      new Date().getFullYear(),
    );
    const id = `prm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const newPermohonan: Permohonan = {
      id,
      nomor,
      namaPemohon,
      nik,
      kontakWa,
      kontakEmail,
      alamatPemohon,
      alamatLokasi,
      koordinat: { ...input.koordinat },
      shareLocationUrl: input.shareLocationUrl,
      status: "BERKAS_DITERIMA",
      jenisPetugas: null,
      jadwal: null,
      petugasId: null,
      dokumen: input.dokumen.map((d) => ({ ...d })),
      dikembalikanKePemohon: false,
      createdAt: now,
      updatedAt: now,
    };

    const initialLog: StatusLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      permohonanId: id,
      nomorPermohonan: nomor,
      dariStatus: null,
      keStatus: "BERKAS_DITERIMA",
      olehUserId: aktor.id,
      olehNama: aktor.nama,
      olehRole: aktor.role,
      kapan: now,
      catatan: `Permohonan baru diterima di Loket (${input.dokumen.length} berkas lampiran).`,
    };

    const newNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["LOKET"],
      kategori: "TUGAS_BARU",
      prioritas: "sedang",
      judul: "Berkas permohonan baru masuk",
      pesan: `${nomor} (${namaPemohon}) diterima di loket dan menunggu cek kelengkapan.`,
      permohonanId: id,
      nomorPermohonan: nomor,
      targetPath: `/loket/validasi?id=${id}`,
      createdAt: now,
    };

    this.writeDb({
      ...db,
      permohonan: [newPermohonan, ...db.permohonan],
      logs: [initialLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, newNotif),
    });

    return newPermohonan;
  }

  async submitValidasiChecklist(
    permohonanId: string,
    items: Record<ValidasiItemKey, boolean>,
    catatan: string,
    aktor: PublicUser,
  ): Promise<Permohonan> {
    this.assertLoketOrAdmin(aktor);
    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    const allOk = allValidasiChecked(items);
    const trimmedNote = catatan.trim();

    if (!allOk && trimmedNote.length < 3) {
      throw new Error(
        "Catatan kekurangan berkas wajib diisi (minimal 3 karakter) apabila ada item checklist yang tidak terpenuhi.",
      );
    }

    const now = new Date().toISOString();
    const checklistState = {
      items: { ...items },
      catatan: trimmedNote,
      dikembalikanKePemohon: !allOk,
      checkedAt: now,
      checkedByUserId: aktor.id,
      checkedByNama: aktor.nama,
    };

    const targetStatus: StatusPermohonan = allOk ? "LENGKAP" : "TIDAK_LENGKAP";
    let updatedPermohonan: Permohonan = {
      ...current,
      validasiChecklist: checklistState,
      dikembalikanKePemohon: !allOk,
      updatedAt: now,
    };

    let nextLogs = db.logs;

    if (current.status !== targetStatus) {
      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        updatedPermohonan,
        targetStatus,
        allOk
          ? trimmedNote || "Seluruh 8 item checklist validasi berkas terpenuhi."
          : `${trimmedNote} (Status berkas: dikembalikan ke pemohon)`,
        { id: aktor.id, nama: aktor.nama, role: aktor.role },
        { now },
      );
      updatedPermohonan = {
        ...permohonanBaru,
        validasiChecklist: checklistState,
        dikembalikanKePemohon: !allOk,
      };
      nextLogs = [statusLog, ...db.logs];
    } else {
      const noteLog: StatusLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        permohonanId: current.id,
        nomorPermohonan: current.nomor,
        dariStatus: current.status,
        keStatus: current.status,
        olehUserId: aktor.id,
        olehNama: aktor.nama,
        olehRole: aktor.role,
        kapan: now,
        catatan: `Pembaruan checklist validasi (dikembalikan ke pemohon): ${trimmedNote}`,
      };
      nextLogs = [noteLog, ...db.logs];
    }

    const nextList = [...db.permohonan];
    nextList[idx] = updatedPermohonan;
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: nextLogs,
    });

    return updatedPermohonan;
  }

  async simpanPenjadwalan(
    permohonanId: string,
    input: PenjadwalanInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertLoketOrAdmin(aktor);

    if (!isWeekday(input.tanggal)) {
      throw new Error(
        "Tanggal pengukuran hanya diperbolehkan pada hari kerja Senin–Jumat (akhir pekan ditolak).",
      );
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    const selectedPetugas = db.users.find(
      (u) => u.id === input.petugasId && u.aktif,
    );
    if (!selectedPetugas) {
      throw new Error(
        "Petugas ukur yang dipilih tidak ditemukan atau nonaktif.",
      );
    }

    if (input.jenisPetugas === "ASN") {
      if (selectedPetugas.role !== "PETUGAS_UKUR") {
        throw new Error("Petugas yang dipilih bukan Petugas Ukur ASN.");
      }
      const availability = getAsnAvailabilityForDate(
        db.users.map(toPublicUser),
        db.permohonan,
        input.tanggal,
        permohonanId,
      );
      const match = availability.find((a) => a.user.id === selectedPetugas.id);
      if (!match || !match.available) {
        throw new Error(
          `Petugas ASN ${selectedPetugas.nama} sudah memiliki jadwal di tanggal ${input.tanggal} (${match?.conflictingNomor ?? "bentrok"}). Pilih petugas lain atau gunakan KJSB.`,
        );
      }
    } else if (selectedPetugas.role !== "KJSB") {
      throw new Error("Petugas yang dipilih bukan mitra KJSB.");
    }

    const jamStr = input.jam || "09:00";
    const jadwalIso = `${input.tanggal}T${jamStr}:00+08:00`;

    const prepared: Permohonan = {
      ...current,
      jenisPetugas: input.jenisPetugas,
      petugasId: selectedPetugas.id,
      jadwal: jadwalIso,
    };

    const note =
      input.catatan?.trim() ||
      `Jadwal pengukuran ditetapkan pada ${input.tanggal} pukul ${jamStr} WITA (${input.jenisPetugas}: ${selectedPetugas.nama}).`;

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      prepared,
      "JADWAL_DIPILIH",
      note,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;

    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
    });

    return { permohonan: permohonanBaru, log: statusLog };
  }

  async terbitkanSps(
    permohonanId: string,
    input: TerbitkanSpsInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertLoketOrAdmin(aktor);

    const nomorSps = input.nomorSps.trim();
    if (!nomorSps) {
      throw new Error("Nomor SPS wajib diisi.");
    }
    if (!Number.isFinite(input.nominal) || input.nominal <= 0) {
      throw new Error("Nominal SPS harus lebih besar dari Rp 0.");
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (current.jenisPetugas === "KJSB") {
      throw new Error(
        "Permohonan dengan petugas KJSB tidak menerbitkan SPS (pembayaran mengikuti proses KJSB).",
      );
    }
    if (!current.jadwal) {
      throw new Error(
        "Jadwal pengukuran belum ditetapkan sebelum menerbitkan SPS.",
      );
    }

    const { tenggatBayar, tanggalPemberitahuan } = calculateSpsDates(
      current.jadwal,
    );
    const now = new Date().toISOString();
    const now1 = now;
    const now2 = now;

    const withSps: Permohonan = {
      ...current,
      sps: {
        nomorSps,
        nominal: input.nominal,
        tenggatBayar,
        tanggalPemberitahuan,
        terbitAt: now1,
      },
    };

    // Langkah 1: JADWAL_DIPILIH -> SPS_TERBIT via ubahStatus
    const step1 = transitionPermohonanStatus(
      withSps,
      "SPS_TERBIT",
      input.catatan?.trim() ||
        `SPS ${nomorSps} diterbitkan sebesar Rp ${input.nominal.toLocaleString("id-ID")}.`,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now: now1, logId: `log-${Date.now()}-sps1` },
    );

    // Langkah 2: SPS_TERBIT -> MENUNGGU_BAYAR via ubahStatus
    const step2 = transitionPermohonanStatus(
      step1.permohonanBaru,
      "MENUNGGU_BAYAR",
      `Menunggu pembayaran PNBP sebelum tenggat H-1 (${tenggatBayar.slice(0, 10)}).`,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now: now2, logId: `log-${Date.now()}-sps2` },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = step2.permohonanBaru;

    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [step2.statusLog, step1.statusLog, ...db.logs],
    });

    return { permohonan: step2.permohonanBaru, log: step2.statusLog };
  }

  async konfirmasiBayarSps(
    permohonanId: string,
    input: KonfirmasiBayarInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertLoketOrAdmin(aktor);

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    const now = new Date().toISOString();

    if (
      current.jenisPetugas === "KJSB" &&
      current.status === "JADWAL_DIPILIH"
    ) {
      const note =
        input.catatan?.trim() ||
        "Proses pembayaran mengikuti mekanisme KJSB; status dilanjut menjadi LUNAS.";
      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        current,
        "LUNAS",
        note,
        { id: aktor.id, nama: aktor.nama, role: aktor.role },
        { now },
      );
      const nextList = [...db.permohonan];
      nextList[idx] = permohonanBaru;
      const lunasNotif: AppNotifikasi = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        targetRoles: ["KASI"],
        kategori: "PEMBAYARAN",
        prioritas: "sedang",
        judul: "Berkas lunas siap ditunjuk petugas",
        pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) sudah selesai administrasi pembayaran dan menunggu penunjukan petugas ukur.`,
        permohonanId: permohonanBaru.id,
        nomorPermohonan: permohonanBaru.nomor,
        targetPath: `/kasi/penugasan?id=${permohonanBaru.id}`,
        createdAt: now,
      };
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
        notifikasi: appendNotifList(db.notifikasi, lunasNotif),
      });
      return { permohonan: permohonanBaru, log: statusLog };
    }

    if (!input.buktiBayar) {
      throw new Error("Bukti pembayaran PNBP wajib diunggah.");
    }

    const prepared: Permohonan = {
      ...current,
      sps: current.sps
        ? {
            ...current.sps,
            ntpn: input.ntpn?.trim() || undefined,
            dibayarAt: now,
            buktiBayar: input.buktiBayar,
          }
        : undefined,
    };

    const note =
      input.catatan?.trim() ||
      `Pembayaran PNBP lunas (${input.buktiBayar.namaFile}${
        input.ntpn?.trim() ? `, NTPN: ${input.ntpn.trim()}` : ""
      }).`;

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      prepared,
      "LUNAS",
      note,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;

    const lunasNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["KASI"],
      kategori: "PEMBAYARAN",
      prioritas: "sedang",
      judul: "Pembayaran lunas, siap tunjuk petugas ukur",
      pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) telah melunasi biaya ukur dan siap diterbitkan surat tugas.`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/kasi/penugasan?id=${permohonanBaru.id}`,
      createdAt: now,
    };

    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, lunasNotif),
    });

    return { permohonan: permohonanBaru, log: statusLog };
  }

  async runAutoBatal(
    nowIso: string = new Date().toISOString(),
  ): Promise<Permohonan[]> {
    const db = this.readDb();
    const overdue = findOverdueMenungguBayar(db.permohonan, nowIso);
    if (overdue.length === 0) return [];

    const nextPermohonan = [...db.permohonan];
    const newLogs: StatusLog[] = [];
    const cancelled: Permohonan[] = [];

    for (const item of overdue) {
      const idx = nextPermohonan.findIndex((p) => p.id === item.id);
      if (idx === -1) continue;

      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        nextPermohonan[idx],
        "BATAL",
        `Otomatis dibatalkan (auto-batal) karena melewati tenggat pembayaran SPS (${item.sps?.tenggatBayar ?? "-"}).`,
        {
          id: "system-autobatal",
          nama: "Sistem Auto-Batal",
          role: "LOKET",
        },
        {
          enforceRole: false,
          now: nowIso,
          logId: `log-autobatal-${item.id}-${Date.now()}`,
        },
      );

      nextPermohonan[idx] = permohonanBaru;
      newLogs.push(statusLog);
      cancelled.push(permohonanBaru);
    }

    const autoBatalNotifs: AppNotifikasi[] = cancelled.map((item) => ({
      id: `ntf-autobatal-${item.id}-${Date.now()}`,
      targetRoles: ["LOKET", "KASI"],
      kategori: "PERINGATAN",
      prioritas: "tinggi",
      judul: `Berkas dibatalkan otomatis: ${item.nomor}`,
      pesan: `${item.namaPemohon} melewati batas waktu pembayaran tagihan dan dibatalkan oleh sistem.`,
      permohonanId: item.id,
      nomorPermohonan: item.nomor,
      targetPath: `/permohonan/${item.id}`,
      createdAt: nowIso,
    }));

    this.writeDb({
      ...db,
      permohonan: nextPermohonan,
      logs: [...newLogs, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, ...autoBatalNotifs),
    });

    return cancelled;
  }

  async terbitkanSuratTugas(
    permohonanId: string,
    input: TerbitkanSuratTugasInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertKasiOrAdmin(aktor);

    const nomorSuratTugas = input.nomorSuratTugas.trim();
    const tanggalSuratTugas = input.tanggalSuratTugas.trim();
    if (!nomorSuratTugas) {
      throw new Error("Nomor Surat Tugas wajib diisi.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalSuratTugas)) {
      throw new Error("Tanggal Surat Tugas tidak valid.");
    }
    if (!input.sudahTte && !input.fileTte) {
      throw new Error(
        "Unggah dokumen Surat Tugas bertanda tangan (TTE) atau centang konfirmasi Sudah TTE.",
      );
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (
      current.status !== "LUNAS" &&
      current.status !== "PENGUKURAN_GAGAL" &&
      current.status !== "VERIFIKASI_GAGAL"
    ) {
      throw new Error(
        "Surat Tugas hanya dapat diterbitkan untuk permohonan berstatus LUNAS atau penugasan ulang.",
      );
    }

    const selectedPetugas = db.users.find(
      (u) => u.id === input.petugasId && u.aktif,
    );
    if (!selectedPetugas) {
      throw new Error(
        "Petugas ukur yang dipilih tidak ditemukan atau nonaktif.",
      );
    }

    const expectedJenis = current.jenisPetugas ?? "ASN";
    if (expectedJenis === "ASN" && selectedPetugas.role !== "PETUGAS_UKUR") {
      throw new Error(
        "Permohonan ASN harus ditugaskan kepada Petugas Ukur ASN.",
      );
    }
    if (expectedJenis === "KJSB" && selectedPetugas.role !== "KJSB") {
      throw new Error("Permohonan KJSB harus ditugaskan kepada mitra KJSB.");
    }

    if (
      input.recommendedPetugasId &&
      input.petugasId !== input.recommendedPetugasId &&
      (!input.alasanGantiPetugas || input.alasanGantiPetugas.trim().length < 3)
    ) {
      throw new Error(
        "Alasan penggantian petugas wajib diisi (minimal 3 karakter) apabila mengganti rekomendasi sistem.",
      );
    }

    const jadwalDate = extractDatePart(current.jadwal);
    if (expectedJenis === "ASN" && jadwalDate) {
      const availability = getAsnAvailabilityForDate(
        db.users.map(toPublicUser),
        db.permohonan,
        jadwalDate,
        current.id,
      );
      const match = availability.find((a) => a.user.id === selectedPetugas.id);
      if (!match || !match.available) {
        throw new Error(
          `Petugas ${selectedPetugas.nama} memiliki jadwal bentrok di tanggal ${jadwalDate} (${match?.conflictingNomor ?? "bentrok"}).`,
        );
      }
    }

    const now = new Date().toISOString();
    const alasanGanti = input.alasanGantiPetugas?.trim() || undefined;
    const prepared: Permohonan = {
      ...current,
      jenisPetugas: expectedJenis,
      petugasId: selectedPetugas.id,
      suratTugas: {
        nomorSuratTugas,
        tanggalSuratTugas,
        petugasId: selectedPetugas.id,
        petugasNama: selectedPetugas.nama,
        jenisPetugas: expectedJenis,
        recommendedPetugasId: input.recommendedPetugasId,
        alasanGantiPetugas: alasanGanti,
        fileTte: input.fileTte,
        sudahTte: input.sudahTte || Boolean(input.fileTte),
        diterbitkanOlehUserId: aktor.id,
        diterbitkanOlehNama: aktor.nama,
        diterbitkanAt: now,
      },
    };

    const noteParts = [
      `Surat Tugas ${nomorSuratTugas} (${tanggalSuratTugas}) diterbitkan untuk ${selectedPetugas.nama}.`,
      input.fileTte
        ? `Dokumen TTE: ${input.fileTte.namaFile}.`
        : "Status: Sudah TTE.",
      alasanGanti ? `Alasan ganti petugas: ${alasanGanti}.` : "",
      input.catatan?.trim() ?? "",
    ].filter(Boolean);

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      prepared,
      "SURAT_TUGAS_TERBIT",
      noteParts.join(" "),
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;

    const petugasNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetUserId: selectedPetugas.id,
      targetRoles: [selectedPetugas.role],
      kategori: "TUGAS_BARU",
      prioritas: "tinggi",
      judul: "Anda mendapat berkas tugas ukur baru",
      pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) · ${permohonanBaru.alamatLokasi}.${
        jadwalDate ? ` Jadwal: ${jadwalDate}.` : ""
      } Surat Tugas ${nomorSuratTugas}.`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/tugas-saya?id=${permohonanBaru.id}`,
      createdAt: now,
    };

    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, petugasNotif),
    });

    return { permohonan: permohonanBaru, log: statusLog };
  }

  async simpanPenilaianPetugas(
    permohonanId: string,
    input: SimpanPenilaianInput,
    aktor: PublicUser,
  ): Promise<Permohonan> {
    this.assertKasiOrAdmin(aktor);

    if (!isValidSkorPetugas(input.skor)) {
      throw new Error("Skor penilaian harus berupa angka bulat 1 sampai 5.");
    }
    const trimmedNote = input.catatan.trim();
    if (trimmedNote.length < 3) {
      throw new Error(
        "Catatan penilaian petugas wajib diisi minimal 3 karakter.",
      );
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!current.petugasId) {
      throw new Error(
        "Permohonan belum memiliki petugas ukur yang ditugaskan.",
      );
    }

    const now = new Date().toISOString();
    const updated: Permohonan = {
      ...current,
      penilaianPetugas: {
        skor: input.skor,
        catatan: trimmedNote,
        dinilaiOlehUserId: aktor.id,
        dinilaiOlehNama: aktor.nama,
        dinilaiAt: now,
      },
      updatedAt: now,
    };

    const nextList = [...db.permohonan];
    nextList[idx] = updated;
    this.writeDb({ ...db, permohonan: nextList });
    return updated;
  }

  async simpanPersiapanPengukuran(
    permohonanId: string,
    input: SimpanPersiapanInput,
    aktor: PublicUser,
  ): Promise<Permohonan> {
    if (aktor.role !== "PETUGAS_UKUR") {
      throw new Error(
        "Hanya Petugas Ukur (ASN) yang dapat mengisi formulir Persiapan Pengukuran.",
      );
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!canUserViewPermohonan(current, aktor)) {
      throw new Error("Permohonan ini tidak ditugaskan kepada Anda.");
    }

    const alat = db.masterData.alatUkur.find((a) => a.id === input.alatUkurId);
    const metode = db.masterData.metodeUkur.find(
      (m) => m.id === input.metodeUkurId,
    );
    if (!alat || !alat.aktif) {
      throw new Error("Pilih alat ukur aktif dari master data.");
    }
    if (!metode || !metode.aktif) {
      throw new Error("Pilih metode ukur aktif dari master data.");
    }

    const now = new Date().toISOString();
    const updated: Permohonan = {
      ...current,
      persiapanPengukuran: {
        alatUkurId: alat.id,
        alatUkurNama: alat.nama,
        metodeUkurId: metode.id,
        metodeUkurNama: metode.nama,
        siapPetaKerja: input.siapPetaKerja,
        siapBidangPersilSekitar: input.siapBidangPersilSekitar,
        siapPetaKawasanHutan: input.siapPetaKawasanHutan,
        siapPetaKawasanPerairan: input.siapPetaKawasanPerairan,
        siapTitikSekutu: input.siapTitikSekutu,
        catatan: input.catatan.trim(),
        disimpanOlehUserId: aktor.id,
        disimpanOlehNama: aktor.nama,
        disimpanAt: now,
      },
      updatedAt: now,
    };

    const nextList = [...db.permohonan];
    nextList[idx] = updated;
    this.writeDb({ ...db, permohonan: nextList });
    return updated;
  }

  async submitBeritaAcaraLapangan(
    permohonanId: string,
    input: SubmitBeritaAcaraInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    if (aktor.role !== "PETUGAS_UKUR") {
      throw new Error(
        "Hanya Petugas Ukur (ASN) yang berhak mengirim Berita Acara Pengukuran Lapangan.",
      );
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.tanggalPengukuran)) {
      throw new Error("Tanggal pengukuran tidak valid.");
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!canUserViewPermohonan(current, aktor)) {
      throw new Error("Permohonan ini tidak ditugaskan kepada Anda.");
    }
    if (current.status !== "SURAT_TUGAS_TERBIT") {
      throw new Error(
        "Berita Acara Pengukuran Lapangan hanya dapat dibuat untuk berkas berstatus SURAT_TUGAS_TERBIT.",
      );
    }

    const now = new Date().toISOString();
    const terlambat = isBeritaAcaraTerlambat(
      current.jadwal,
      input.tanggalPengukuran,
    );

    if (input.hasil === "BERHASIL") {
      const patokInputs = input.patokList ?? [];
      if (patokInputs.length === 0) {
        throw new Error("Minimal 1 lampiran patok wajib ditambahkan.");
      }

      const resolvedPatok: PatokLampiran[] = [];
      const newDocs: LampiranBerkas[] = [];

      for (let i = 0; i < patokInputs.length; i += 1) {
        const p = patokInputs[i];
        if (!p.idPatok.trim()) {
          throw new Error(`ID Patok ke-${i + 1} wajib diisi.`);
        }
        if (!p.foto) {
          throw new Error(`Foto patok ${p.idPatok} wajib diunggah.`);
        }
        const alat = db.masterData.alatUkur.find((a) => a.id === p.alatUkurId);
        const metode = db.masterData.metodeUkur.find(
          (m) => m.id === p.metodeUkurId,
        );
        if (!alat || !metode) {
          throw new Error(
            `Alat ukur dan metode ukur pada patok ${p.idPatok} wajib dipilih.`,
          );
        }
        resolvedPatok.push({
          id: `ptk-${Date.now()}-${i}`,
          idPatok: p.idPatok.trim(),
          foto: { ...p.foto },
          alatUkurId: alat.id,
          alatUkurNama: alat.nama,
          metodeUkurId: metode.id,
          metodeUkurNama: metode.nama,
        });
        newDocs.push({ ...p.foto });
      }

      if (!input.sketsaBidang) {
        throw new Error("Sketsa bidang wajib diunggah.");
      }
      if (!input.sketsaBidangBersebelahan) {
        throw new Error("Sketsa / foto bidang bersebelahan wajib diunggah.");
      }
      newDocs.push(
        { ...input.sketsaBidang },
        { ...input.sketsaBidangBersebelahan },
      );

      const beritaAcara: BeritaAcaraLapangan = {
        tanggalPengukuran: input.tanggalPengukuran,
        petugasId: aktor.id,
        petugasNama: aktor.nama,
        namaPemohon: current.namaPemohon,
        hasil: "BERHASIL",
        patokList: resolvedPatok,
        sketsaBidang: { ...input.sketsaBidang },
        sketsaBidangBersebelahan: { ...input.sketsaBidangBersebelahan },
        catatan: input.catatan?.trim() || undefined,
        terlambat,
        dibuatAt: now,
      };

      const prepared: Permohonan = {
        ...current,
        beritaAcaraLapangan: beritaAcara,
        beritaAcaraLapanganAt: now,
        dokumen: [...(current.dokumen ?? []), ...newDocs],
      };

      const note = [
        `BA Pengukuran Lapangan (${input.tanggalPengukuran}): BERHASIL (${resolvedPatok.length} patok).`,
        terlambat
          ? "Peringatan: BA dibuat melewati hari jadwal pengukuran."
          : "",
        input.catatan?.trim() ?? "",
      ]
        .filter(Boolean)
        .join(" ");

      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        prepared,
        "PENGUKURAN_BERHASIL",
        note,
        { id: aktor.id, nama: aktor.nama, role: aktor.role },
        { now },
      );

      const nextList = [...db.permohonan];
      nextList[idx] = permohonanBaru;
      const baOkNotif: AppNotifikasi = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        targetRoles: ["KASI"],
        kategori: "JADWAL",
        prioritas: "info",
        judul: `Pengukuran lapangan selesai: ${permohonanBaru.nomor}`,
        pesan: `${aktor.nama} telah mengirim berita acara lapangan (${resolvedPatok.length} patok) untuk ${permohonanBaru.namaPemohon}.`,
        permohonanId: permohonanBaru.id,
        nomorPermohonan: permohonanBaru.nomor,
        targetPath: `/permohonan/${permohonanBaru.id}`,
        createdAt: now,
      };
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
        notifikasi: appendNotifList(db.notifikasi, baOkNotif),
      });
      return { permohonan: permohonanBaru, log: statusLog };
    }

    // Hasil GAGAL
    const alasan = input.alasanGagal?.trim() ?? "";
    if (alasan.length < 3) {
      throw new Error("Alasan pengukuran gagal wajib dipilih dari daftar.");
    }

    const beritaAcaraGagal: BeritaAcaraLapangan = {
      tanggalPengukuran: input.tanggalPengukuran,
      petugasId: aktor.id,
      petugasNama: aktor.nama,
      namaPemohon: current.namaPemohon,
      hasil: "GAGAL",
      alasanGagal: alasan,
      catatan: input.catatan?.trim() || undefined,
      terlambat,
      dibuatAt: now,
    };

    const preparedGagal: Permohonan = {
      ...current,
      beritaAcaraLapangan: beritaAcaraGagal,
      beritaAcaraLapanganAt: now,
    };

    const noteGagal = [
      `BA Pengukuran Lapangan (${input.tanggalPengukuran}) GAGAL: ${alasan}.`,
      input.catatan?.trim() ?? "",
      terlambat ? "(Dibuat melewati hari pengukuran)" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      preparedGagal,
      "PENGUKURAN_GAGAL",
      noteGagal,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;
    const baGagalNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["KASI"],
      kategori: "PERINGATAN",
      prioritas: "tinggi",
      judul: `Pengukuran gagal di lapangan: ${permohonanBaru.nomor}`,
      pesan: `${aktor.nama} melaporkan kendala (${alasan}). Tentukan penugasan ulang atau penutupan berkas.`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/kasi/penutupan?id=${permohonanBaru.id}`,
      createdAt: now,
    };
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, baGagalNotif),
    });
    return { permohonan: permohonanBaru, log: statusLog };
  }

  async submitPengolahanDataAsn(
    permohonanId: string,
    input: SubmitPengolahanAsnInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    if (aktor.role !== "PETUGAS_UKUR") {
      throw new Error(
        "Hanya Petugas Ukur (ASN) yang dapat mengirim Pengolahan Data jalur ASN.",
      );
    }

    if (!input.gambarKartir) {
      throw new Error("Gambar Kartir / Gambar Ukur wajib diunggah.");
    }
    if (!allPengolahanChecked(input)) {
      throw new Error(
        "Seluruh checklist pengolahan data (block adjustment, pemetaan spasial NIB, dan bebas overlap kawasan) wajib dicentang.",
      );
    }
    if (!input.beritaAcaraKualitasData) {
      throw new Error("Berita Acara Peningkatan Kualitas Data wajib diunggah.");
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!canUserViewPermohonan(current, aktor)) {
      throw new Error("Permohonan ini tidak ditugaskan kepada Anda.");
    }
    const isResubmitPerbaikan =
      current.status === "PENGOLAHAN_DATA" &&
      current.perluPerbaikanPemetaan === true;

    if (
      current.status !== "PENGUKURAN_BERHASIL" &&
      current.status !== "VERIFIKASI_GAGAL" &&
      !isResubmitPerbaikan
    ) {
      throw new Error(
        "Pengolahan Data hanya tersedia setelah status PENGUKURAN_BERHASIL, perbaikan pemetaan, atau VERIFIKASI_GAGAL.",
      );
    }

    const now = new Date().toISOString();
    const pengolahan: PengolahanData = {
      versi: "ASN",
      gambarKartir: { ...input.gambarKartir },
      beritaAcara: { ...input.beritaAcaraKualitasData },
      checkBlockAdjustment: input.checkBlockAdjustment,
      checkPemetaanSpasialNib: input.checkPemetaanSpasialNib,
      checkTidakOverlapKawasan: input.checkTidakOverlapKawasan,
      catatan: input.catatan?.trim() || undefined,
      disimpanOlehUserId: aktor.id,
      disimpanOlehNama: aktor.nama,
      disimpanAt: now,
    };

    const prepared: Permohonan = {
      ...current,
      pengolahanData: pengolahan,
      perluPerbaikanPemetaan: false,
      catatanPerbaikanPemetaan: undefined,
      dokumen: [
        ...(current.dokumen ?? []),
        { ...input.gambarKartir },
        { ...input.beritaAcaraKualitasData },
      ],
    };

    const note = [
      isResubmitPerbaikan
        ? `Perbaikan pemetaan ASN selesai diunggah ulang (Kartir: ${input.gambarKartir.namaFile}, BA Kualitas Data: ${input.beritaAcaraKualitasData.namaFile}). Masuk kembali ke antrian verifikasi Kasi.`
        : `Pengolahan data ASN selesai (Kartir: ${input.gambarKartir.namaFile}, BA Kualitas Data: ${input.beritaAcaraKualitasData.namaFile}). Masuk antrian verifikasi Kasi.`,
      input.catatan?.trim() ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    if (isResubmitPerbaikan) {
      const updatedPermohonan: Permohonan = {
        ...prepared,
        status: "PENGOLAHAN_DATA",
        updatedAt: now,
      };
      const statusLog: StatusLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        permohonanId: current.id,
        nomorPermohonan: current.nomor,
        dariStatus: "PENGOLAHAN_DATA",
        keStatus: "PENGOLAHAN_DATA",
        olehUserId: aktor.id,
        olehNama: aktor.nama,
        olehRole: aktor.role,
        kapan: now,
        catatan: note,
      };
      const nextList = [...db.permohonan];
      nextList[idx] = updatedPermohonan;
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
      });
      return { permohonan: updatedPermohonan, log: statusLog };
    }

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      prepared,
      "PENGOLAHAN_DATA",
      note,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;
    const olahNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["KASI"],
      kategori: "VERIFIKASI",
      prioritas: "sedang",
      judul: "Gambar ukur siap diperiksa",
      pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) selesai diolah ${aktor.nama} dan masuk antrean pemeriksaan.`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/verifikasi?id=${permohonanBaru.id}`,
      createdAt: now,
    };
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, olahNotif),
    });
    return { permohonan: permohonanBaru, log: statusLog };
  }

  async submitPengolahanDataKjsb(
    permohonanId: string,
    input: SubmitPengolahanKjsbInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    if (aktor.role !== "KJSB") {
      throw new Error(
        "Hanya mitra KJSB yang dapat mengunggah dokumen jalur KJSB.",
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.tanggalPengukuran)) {
      throw new Error("Tanggal pengukuran KJSB tidak valid.");
    }
    if (!input.gambarKartir) {
      throw new Error("Gambar Kartir (versi KJSB) wajib diunggah.");
    }
    if (!input.beritaAcaraKjsb) {
      throw new Error("Berita Acara (versi KJSB) wajib diunggah.");
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (!canUserViewPermohonan(current, aktor)) {
      throw new Error("Permohonan ini tidak ditugaskan kepada KJSB Anda.");
    }
    const isResubmitPerbaikan =
      current.status === "PENGOLAHAN_DATA" &&
      current.perluPerbaikanPemetaan === true;

    if (
      current.status !== "SURAT_TUGAS_TERBIT" &&
      current.status !== "PENGUKURAN_BERHASIL" &&
      current.status !== "VERIFIKASI_GAGAL" &&
      !isResubmitPerbaikan
    ) {
      throw new Error(
        "Berkas KJSB hanya dapat diunggah saat status SURAT_TUGAS_TERBIT, PENGUKURAN_BERHASIL, perbaikan pemetaan, atau VERIFIKASI_GAGAL.",
      );
    }

    const now = new Date().toISOString();
    const now1 = now;
    const now2 = now;
    const terlambat = isBeritaAcaraTerlambat(
      current.jadwal,
      input.tanggalPengukuran,
    );

    const baKjsb: BeritaAcaraLapangan = current.beritaAcaraLapangan ?? {
      tanggalPengukuran: input.tanggalPengukuran,
      petugasId: aktor.id,
      petugasNama: aktor.nama,
      namaPemohon: current.namaPemohon,
      hasil: "BERHASIL",
      catatan: input.catatan?.trim() || undefined,
      terlambat,
      dibuatAt: now1,
    };

    const pengolahan: PengolahanData = {
      versi: "KJSB",
      gambarKartir: { ...input.gambarKartir },
      beritaAcara: { ...input.beritaAcaraKjsb },
      catatan: input.catatan?.trim() || undefined,
      disimpanOlehUserId: aktor.id,
      disimpanOlehNama: aktor.nama,
      disimpanAt: now2,
    };

    const prepared: Permohonan = {
      ...current,
      beritaAcaraLapangan: baKjsb,
      beritaAcaraLapanganAt: current.beritaAcaraLapanganAt ?? now1,
      pengolahanData: pengolahan,
      perluPerbaikanPemetaan: false,
      catatanPerbaikanPemetaan: undefined,
      dokumen: [
        ...(current.dokumen ?? []),
        { ...input.gambarKartir },
        { ...input.beritaAcaraKjsb },
      ],
    };

    const actor = { id: aktor.id, nama: aktor.nama, role: aktor.role };

    if (current.status === "SURAT_TUGAS_TERBIT") {
      const step1 = transitionPermohonanStatus(
        prepared,
        "PENGUKURAN_BERHASIL",
        `Pengukuran lapangan KJSB selesai pada ${input.tanggalPengukuran} (BA: ${input.beritaAcaraKjsb.namaFile}).`,
        actor,
        { now: now1, logId: `log-${Date.now()}-kjsb1` },
      );
      const step2 = transitionPermohonanStatus(
        step1.permohonanBaru,
        "PENGOLAHAN_DATA",
        [
          `Gambar Kartir & Berita Acara versi KJSB diunggah (${input.gambarKartir.namaFile}). Masuk antrian verifikasi Kasi.`,
          input.catatan?.trim() ?? "",
        ]
          .filter(Boolean)
          .join(" "),
        actor,
        { now: now2, logId: `log-${Date.now()}-kjsb2` },
      );

      const nextList = [...db.permohonan];
      nextList[idx] = step2.permohonanBaru;
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [step2.statusLog, step1.statusLog, ...db.logs],
      });
      return { permohonan: step2.permohonanBaru, log: step2.statusLog };
    }

    if (isResubmitPerbaikan) {
      const updatedPermohonan: Permohonan = {
        ...prepared,
        status: "PENGOLAHAN_DATA",
        updatedAt: now2,
      };
      const statusLog: StatusLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        permohonanId: current.id,
        nomorPermohonan: current.nomor,
        dariStatus: "PENGOLAHAN_DATA",
        keStatus: "PENGOLAHAN_DATA",
        olehUserId: aktor.id,
        olehNama: aktor.nama,
        olehRole: aktor.role,
        kapan: now2,
        catatan: [
          `Perbaikan Gambar Kartir & Berita Acara versi KJSB diunggah ulang (${input.gambarKartir.namaFile}). Kembali masuk antrian verifikasi Kasi.`,
          input.catatan?.trim() ?? "",
        ]
          .filter(Boolean)
          .join(" "),
      };
      const nextList = [...db.permohonan];
      nextList[idx] = updatedPermohonan;
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
      });
      return { permohonan: updatedPermohonan, log: statusLog };
    }

    const res = transitionPermohonanStatus(
      prepared,
      "PENGOLAHAN_DATA",
      [
        `Gambar Kartir & Berita Acara versi KJSB diunggah (${input.gambarKartir.namaFile}). Masuk antrian verifikasi Kasi.`,
        input.catatan?.trim() ?? "",
      ]
        .filter(Boolean)
        .join(" "),
      actor,
      { now: now2 },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = res.permohonanBaru;
    const kjsbNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["KASI"],
      kategori: "VERIFIKASI",
      prioritas: "sedang",
      judul: "Gambar ukur KJSB siap diperiksa",
      pesan: `${res.permohonanBaru.nomor} (${res.permohonanBaru.namaPemohon}) telah diunggah ${aktor.nama} dan masuk antrean pemeriksaan.`,
      permohonanId: res.permohonanBaru.id,
      nomorPermohonan: res.permohonanBaru.nomor,
      targetPath: `/verifikasi?id=${res.permohonanBaru.id}`,
      createdAt: now2,
    };
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [res.statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, kjsbNotif),
    });
    return { permohonan: res.permohonanBaru, log: res.statusLog };
  }

  async verifikasiGambarKartir(
    permohonanId: string,
    input: VerifikasiKartirInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertKasiOrAdmin(aktor);

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (current.status !== "PENGOLAHAN_DATA") {
      throw new Error(
        "Verifikasi Gambar Kartir hanya tersedia untuk berkas berstatus PENGOLAHAN_DATA.",
      );
    }

    const now = new Date().toISOString();
    const trimmedNote = input.catatan.trim();

    if (input.keputusan === "LOLOS") {
      if (!input.tidakTumpangTindih) {
        throw new Error(
          "Centang konfirmasi bahwa bidang tidak tumpang tindih dengan bidang terdaftar sebelum memilih LOLOS.",
        );
      }

      const verifikasi: VerifikasiKartir = {
        keputusan: "LOLOS",
        tidakTumpangTindih: true,
        catatan:
          trimmedNote ||
          "Gambar Kartir lolos verifikasi dan dipastikan tidak tumpang tindih dengan bidang terdaftar.",
        diverifikasiOlehUserId: aktor.id,
        diverifikasiOlehNama: aktor.nama,
        diverifikasiAt: now,
      };

      const prepared: Permohonan = {
        ...current,
        verifikasiKartir: verifikasi,
        verifikasiAt: now,
        perluPerbaikanPemetaan: false,
        catatanPerbaikanPemetaan: undefined,
      };

      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        prepared,
        "VERIFIKASI_LOLOS",
        verifikasi.catatan,
        { id: aktor.id, nama: aktor.nama, role: aktor.role },
        { now },
      );

      const nextList = [...db.permohonan];
      nextList[idx] = permohonanBaru;
      const lolosNotif: AppNotifikasi = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        targetRoles: ["LOKET"],
        kategori: "PENYERAHAN",
        prioritas: "tinggi",
        judul: "Hasil pengukuran siap diserahkan ke pemohon",
        pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) lolos pemeriksaan Kasi dan siap diserahkan melalui loket.`,
        permohonanId: permohonanBaru.id,
        nomorPermohonan: permohonanBaru.nomor,
        targetPath: `/penyerahan-pbt?id=${permohonanBaru.id}`,
        createdAt: now,
      };
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
        notifikasi: appendNotifList(db.notifikasi, lolosNotif),
      });
      return { permohonan: permohonanBaru, log: statusLog };
    }

    if (trimmedNote.length < 3) {
      throw new Error(
        "Catatan verifikasi wajib diisi (minimal 3 karakter) untuk Perlu Perbaikan Pemetaan maupun GAGAL.",
      );
    }

    if (input.keputusan === "PERBAIKAN_PEMETAAN") {
      const verifikasi: VerifikasiKartir = {
        keputusan: "PERBAIKAN_PEMETAAN",
        tidakTumpangTindih: input.tidakTumpangTindih,
        catatan: trimmedNote,
        diverifikasiOlehUserId: aktor.id,
        diverifikasiOlehNama: aktor.nama,
        diverifikasiAt: now,
      };

      const updated: Permohonan = {
        ...current,
        status: "PENGOLAHAN_DATA",
        verifikasiKartir: verifikasi,
        perluPerbaikanPemetaan: true,
        catatanPerbaikanPemetaan: trimmedNote,
        updatedAt: now,
      };

      const statusLog: StatusLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        permohonanId: current.id,
        nomorPermohonan: current.nomor,
        dariStatus: "PENGOLAHAN_DATA",
        keStatus: "PENGOLAHAN_DATA",
        olehUserId: aktor.id,
        olehNama: aktor.nama,
        olehRole: aktor.role,
        kapan: now,
        catatan: `Perlu Perbaikan Pemetaan: ${trimmedNote}`,
      };

      const nextList = [...db.permohonan];
      nextList[idx] = updated;
      const targetOfficerRole =
        current.jenisPetugas === "KJSB" ? "KJSB" : "PETUGAS_UKUR";
      const perbaikanNotif: AppNotifikasi = {
        id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        targetUserId: current.petugasId ?? undefined,
        targetRoles: [targetOfficerRole],
        kategori: "PERBAIKAN",
        prioritas: "tinggi",
        judul: "Perbaikan gambar ukur diminta Kasi",
        pesan: `${current.nomor} (${current.namaPemohon}): ${trimmedNote}`,
        permohonanId: current.id,
        nomorPermohonan: current.nomor,
        targetPath: `/tugas-saya?id=${current.id}`,
        createdAt: now,
      };
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
        notifikasi: appendNotifList(db.notifikasi, perbaikanNotif),
      });
      return { permohonan: updated, log: statusLog };
    }

    // GAGAL
    const verifikasiGagal: VerifikasiKartir = {
      keputusan: "GAGAL",
      tidakTumpangTindih: input.tidakTumpangTindih,
      catatan: trimmedNote,
      diverifikasiOlehUserId: aktor.id,
      diverifikasiOlehNama: aktor.nama,
      diverifikasiAt: now,
    };

    const preparedGagal: Permohonan = {
      ...current,
      verifikasiKartir: verifikasiGagal,
      verifikasiAt: now,
      perluPerbaikanPemetaan: false,
      catatanPerbaikanPemetaan: undefined,
    };

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      preparedGagal,
      "VERIFIKASI_GAGAL",
      trimmedNote,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;
    const targetOfficerRole =
      current.jenisPetugas === "KJSB" ? "KJSB" : "PETUGAS_UKUR";
    const gagalNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetUserId: current.petugasId ?? undefined,
      targetRoles: [targetOfficerRole, "KASI"],
      kategori: "PERINGATAN",
      prioritas: "tinggi",
      judul: `Pemeriksaan gambar gagal: ${permohonanBaru.nomor}`,
      pesan: `${permohonanBaru.namaPemohon}: ${trimmedNote}`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/permohonan/${permohonanBaru.id}`,
      createdAt: now,
    };
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, gagalNotif),
    });
    return { permohonan: permohonanBaru, log: statusLog };
  }

  async tutupBerkas(
    permohonanId: string,
    input: PenutupanBerkasInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertKasiOrAdmin(aktor);

    const nomorBeritaAcara = input.nomorBeritaAcara.trim();
    const tanggalPenutupan = input.tanggalPenutupan.trim();
    const alasan = input.alasan.trim();
    const catatan = input.catatan?.trim() ?? "";

    if (!nomorBeritaAcara) {
      throw new Error("Nomor Berita Acara Penutupan Berkas wajib diisi.");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalPenutupan)) {
      throw new Error("Tanggal penutupan berkas tidak valid.");
    }
    if (alasan.length < 3) {
      throw new Error("Alasan penutupan berkas wajib dipilih.");
    }

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (
      current.status !== "PENGUKURAN_GAGAL" &&
      current.status !== "VERIFIKASI_GAGAL"
    ) {
      throw new Error(
        "Penutupan berkas hanya dapat dilakukan untuk permohonan berstatus PENGUKURAN_GAGAL atau VERIFIKASI_GAGAL.",
      );
    }

    const now = new Date().toISOString();
    const penutupan: PenutupanBerkas = {
      nomorBeritaAcara,
      tanggalPenutupan,
      alasan,
      catatan: catatan || alasan,
      statusSebelumTutup: current.status,
      ditutupOlehUserId: aktor.id,
      ditutupOlehNama: aktor.nama,
      ditutupAt: now,
    };

    const prepared: Permohonan = {
      ...current,
      penutupanBerkas: penutupan,
    };

    const logNote = [
      `BA Penutupan Berkas ${nomorBeritaAcara} (${tanggalPenutupan}): ${alasan}.`,
      catatan,
    ]
      .filter(Boolean)
      .join(" ");

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      prepared,
      "BERKAS_DITUTUP",
      logNote,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;
    const tutupNotif: AppNotifikasi = {
      id: `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      targetRoles: ["LOKET"],
      kategori: "PENYERAHAN",
      prioritas: "sedang",
      judul: "Berkas ditutup siap diserahkan ke pemohon",
      pesan: `${permohonanBaru.nomor} (${permohonanBaru.namaPemohon}) telah ditutup oleh Kasi dan siap diambil melalui loket.`,
      permohonanId: permohonanBaru.id,
      nomorPermohonan: permohonanBaru.nomor,
      targetPath: `/penyerahan-pbt?id=${permohonanBaru.id}`,
      createdAt: now,
    };
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
      notifikasi: appendNotifList(db.notifikasi, tutupNotif),
    });
    return { permohonan: permohonanBaru, log: statusLog };
  }

  async serahkanKutipanPbt(
    permohonanId: string,
    input: SerahkanKutipanPbtInput,
    aktor: PublicUser,
  ): Promise<UbahStatusServiceResult> {
    this.assertLoketOrAdmin(aktor);

    const db = this.readDb();
    const idx = db.permohonan.findIndex((p) => p.id === permohonanId);
    if (idx === -1) {
      throw new Error("Permohonan tidak ditemukan.");
    }

    const current = db.permohonan[idx];
    if (
      current.status !== "VERIFIKASI_LOLOS" &&
      current.status !== "BERKAS_DITUTUP"
    ) {
      throw new Error(
        "Penyerahan hanya tersedia untuk berkas berstatus VERIFIKASI_LOLOS (Kutipan PBT) atau BERKAS_DITUTUP.",
      );
    }

    const now = new Date().toISOString();
    const penerimaNama = input.penerimaNama?.trim() || current.namaPemohon;
    const catatan = input.catatan?.trim() || undefined;
    const linkBhumi = input.linkBhumiAtrBpn?.trim() || undefined;

    if (current.status === "VERIFIKASI_LOLOS") {
      if (linkBhumi && !isValidBhumiUrl(linkBhumi)) {
        throw new Error(
          "Tautan Bhumi ATR/BPN harus berupa URL valid (diawali https:// atau http://).",
        );
      }
      if (!input.fileKutipanPbt && !linkBhumi) {
        throw new Error(
          "Unggah file Kutipan Peta Bidang Tanah (PBT) dan/atau isi tautan Bhumi ATR/BPN terlebih dahulu.",
        );
      }

      const penyerahan: KutipanPbtPenyerahan = {
        jenisPenyerahan: "KUTIPAN_PBT",
        fileKutipanPbt: input.fileKutipanPbt
          ? { ...input.fileKutipanPbt }
          : undefined,
        linkBhumiAtrBpn: linkBhumi,
        penerimaNama,
        catatan,
        diserahkanOlehUserId: aktor.id,
        diserahkanOlehNama: aktor.nama,
        diserahkanAt: now,
      };

      const prepared: Permohonan = {
        ...current,
        penyerahanPbt: penyerahan,
        dokumen: input.fileKutipanPbt
          ? [...(current.dokumen ?? []), { ...input.fileKutipanPbt }]
          : current.dokumen,
      };

      const logNote = [
        `Kutipan PBT diserahkan kepada ${penerimaNama}.`,
        input.fileKutipanPbt ? `File: ${input.fileKutipanPbt.namaFile}.` : "",
        linkBhumi ? `Tautan Bhumi: ${linkBhumi}.` : "",
        catatan ?? "",
      ]
        .filter(Boolean)
        .join(" ");

      const { permohonanBaru, statusLog } = transitionPermohonanStatus(
        prepared,
        "KUTIPAN_PBT_DISERAHKAN",
        logNote,
        { id: aktor.id, nama: aktor.nama, role: aktor.role },
        { now },
      );

      const nextList = [...db.permohonan];
      nextList[idx] = permohonanBaru;
      this.writeDb({
        ...db,
        permohonan: nextList,
        logs: [statusLog, ...db.logs],
      });
      return { permohonan: permohonanBaru, log: statusLog };
    }

    // BERKAS_DITUTUP -> Serahkan ke Pemohon
    const penyerahanTutup: KutipanPbtPenyerahan = {
      jenisPenyerahan: "BERKAS_DITUTUP",
      penerimaNama,
      catatan,
      diserahkanOlehUserId: aktor.id,
      diserahkanOlehNama: aktor.nama,
      diserahkanAt: now,
    };

    const preparedTutup: Permohonan = {
      ...current,
      penyerahanPbt: penyerahanTutup,
    };

    const logNoteTutup = [
      `Berkas ditutup (${current.penutupanBerkas?.nomorBeritaAcara ?? "BA Penutupan"}) telah diserahkan kepada pemohon (${penerimaNama}).`,
      catatan ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    const { permohonanBaru, statusLog } = transitionPermohonanStatus(
      preparedTutup,
      "KUTIPAN_PBT_DISERAHKAN",
      logNoteTutup,
      { id: aktor.id, nama: aktor.nama, role: aktor.role },
      { now },
    );

    const nextList = [...db.permohonan];
    nextList[idx] = permohonanBaru;
    this.writeDb({
      ...db,
      permohonan: nextList,
      logs: [statusLog, ...db.logs],
    });
    return { permohonan: permohonanBaru, log: statusLog };
  }

  async listMasterData(): Promise<MasterDataStore> {
    const db = this.readDb();
    return {
      alatUkur: [...db.masterData.alatUkur].sort((a, b) =>
        a.kode.localeCompare(b.kode, "id"),
      ),
      metodeUkur: [...db.masterData.metodeUkur].sort((a, b) =>
        a.kode.localeCompare(b.kode, "id"),
      ),
    };
  }

  async createMasterDataItem(
    kategori: MasterDataKategori,
    input: CreateMasterDataInput,
    aktor: PublicUser,
  ): Promise<MasterDataItem> {
    this.assertAdmin(aktor);
    const kode = input.kode.trim().toUpperCase();
    const nama = input.nama.trim();
    if (!kode) {
      throw new Error("Kode master data wajib diisi.");
    }
    if (!nama) {
      throw new Error("Nama master data wajib diisi.");
    }

    const db = this.readDb();
    const currentList = db.masterData[kategori];
    if (currentList.some((i) => i.kode.toUpperCase() === kode)) {
      throw new Error(`Kode "${kode}" sudah digunakan pada daftar ini.`);
    }

    const now = new Date().toISOString();
    const prefix = kategori === "alatUkur" ? "alat" : "met";
    const created: MasterDataItem = {
      id: `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kode,
      nama,
      keterangan: input.keterangan?.trim() || undefined,
      aktif: input.aktif,
      createdAt: now,
      updatedAt: now,
    };

    this.writeDb({
      ...db,
      masterData: {
        ...db.masterData,
        [kategori]: [...currentList, created],
      },
    });
    return created;
  }

  async updateMasterDataItem(
    kategori: MasterDataKategori,
    itemId: string,
    input: UpdateMasterDataInput,
    aktor: PublicUser,
  ): Promise<MasterDataItem> {
    this.assertAdmin(aktor);
    const db = this.readDb();
    const currentList = db.masterData[kategori];
    const idx = currentList.findIndex((i) => i.id === itemId);
    if (idx === -1) {
      throw new Error("Item master data tidak ditemukan.");
    }

    const existing = currentList[idx];
    const nextKode =
      input.kode !== undefined
        ? input.kode.trim().toUpperCase()
        : existing.kode;
    const nextNama =
      input.nama !== undefined ? input.nama.trim() : existing.nama;
    if (!nextKode) throw new Error("Kode master data tidak boleh kosong.");
    if (!nextNama) throw new Error("Nama master data tidak boleh kosong.");

    if (
      currentList.some(
        (i) => i.id !== itemId && i.kode.toUpperCase() === nextKode,
      )
    ) {
      throw new Error(`Kode "${nextKode}" sudah digunakan oleh item lain.`);
    }

    const updated: MasterDataItem = {
      ...existing,
      kode: nextKode,
      nama: nextNama,
      keterangan:
        input.keterangan !== undefined
          ? input.keterangan.trim() || undefined
          : existing.keterangan,
      aktif: input.aktif !== undefined ? input.aktif : existing.aktif,
      updatedAt: new Date().toISOString(),
    };

    const nextList = [...currentList];
    nextList[idx] = updated;
    this.writeDb({
      ...db,
      masterData: {
        ...db.masterData,
        [kategori]: nextList,
      },
    });
    return updated;
  }

  async deleteMasterDataItem(
    kategori: MasterDataKategori,
    itemId: string,
    aktor: PublicUser,
  ): Promise<void> {
    this.assertAdmin(aktor);
    const db = this.readDb();
    const currentList = db.masterData[kategori];
    if (!currentList.some((i) => i.id === itemId)) {
      throw new Error("Item master data tidak ditemukan.");
    }
    this.writeDb({
      ...db,
      masterData: {
        ...db.masterData,
        [kategori]: currentList.filter((i) => i.id !== itemId),
      },
    });
  }

  async listUsers(aktor: PublicUser): Promise<PublicUser[]> {
    this.assertAdmin(aktor);
    const db = this.readDb();
    return db.users
      .map(toPublicUser)
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  }

  async createUser(
    input: CreateUserInput,
    aktor: PublicUser,
  ): Promise<PublicUser> {
    this.assertAdmin(aktor);
    const nama = input.nama.trim();
    const email = input.email.trim().toLowerCase();
    const password = input.password;

    if (!nama) {
      throw new Error("Nama lengkap wajib diisi.");
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Format email tidak valid.");
    }
    if (!password || password.length < 6) {
      throw new Error("Kata sandi minimal 6 karakter.");
    }

    const db = this.readDb();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      throw new Error("Email sudah terdaftar pada pengguna lain.");
    }

    const now = new Date().toISOString();
    const newUser: User = {
      id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nama,
      email,
      password,
      role: input.role,
      aktif: input.aktif,
      createdAt: now,
      updatedAt: now,
    };

    this.writeDb({
      ...db,
      users: [...db.users, newUser],
    });

    return toPublicUser(newUser);
  }

  async updateUser(
    userId: string,
    input: UpdateUserInput,
    aktor: PublicUser,
  ): Promise<PublicUser> {
    this.assertAdmin(aktor);
    const db = this.readDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      throw new Error("Pengguna tidak ditemukan.");
    }

    const existing = db.users[idx];
    const nextNama =
      input.nama !== undefined ? input.nama.trim() : existing.nama;
    const nextEmail =
      input.email !== undefined
        ? input.email.trim().toLowerCase()
        : existing.email;

    if (!nextNama) {
      throw new Error("Nama lengkap tidak boleh kosong.");
    }
    if (!nextEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
      throw new Error("Format email tidak valid.");
    }
    if (
      db.users.some(
        (u) => u.id !== userId && u.email.toLowerCase() === nextEmail,
      )
    ) {
      throw new Error("Email sudah digunakan oleh pengguna lain.");
    }

    if (
      userId === aktor.id &&
      (input.aktif === false || (input.role && input.role !== "ADMIN"))
    ) {
      throw new Error(
        "Tidak dapat menonaktifkan atau menurunkan peran akun Administrator yang sedang digunakan.",
      );
    }

    const nextPassword =
      input.password && input.password.trim().length > 0
        ? input.password
        : existing.password;

    if (
      input.password &&
      input.password.trim().length > 0 &&
      input.password.length < 6
    ) {
      throw new Error("Kata sandi baru minimal 6 karakter.");
    }

    const updated: User = {
      ...existing,
      nama: nextNama,
      email: nextEmail,
      password: nextPassword,
      role: input.role ?? existing.role,
      aktif: input.aktif !== undefined ? input.aktif : existing.aktif,
      updatedAt: new Date().toISOString(),
    };

    const nextUsers = [...db.users];
    nextUsers[idx] = updated;
    this.writeDb({ ...db, users: nextUsers });

    return toPublicUser(updated);
  }

  async deleteUser(userId: string, aktor: PublicUser): Promise<void> {
    this.assertAdmin(aktor);
    if (userId === aktor.id) {
      throw new Error("Tidak dapat menghapus akun yang sedang aktif login.");
    }
    const db = this.readDb();
    const exists = db.users.some((u) => u.id === userId);
    if (!exists) {
      throw new Error("Pengguna tidak ditemukan.");
    }
    this.writeDb({
      ...db,
      users: db.users.filter((u) => u.id !== userId),
    });
  }

  async listNotifikasi(
    user: PublicUser,
    todayDateStr: string = getJakartaDateStr(),
  ): Promise<NotifikasiViewItem[]> {
    this.assertActiveActor(user);
    const db = this.readDb();
    const visiblePermohonan = db.permohonan.filter((item) =>
      canUserViewPermohonan(item, user),
    );
    const readIds = db.notifikasiReadByUser[user.id] ?? [];
    const { items } = mergeNotificationsForUser(
      db.notifikasi,
      visiblePermohonan,
      readIds,
      user,
      todayDateStr,
    );
    return items;
  }

  async markNotifikasiDibaca(notifId: string, user: PublicUser): Promise<void> {
    this.assertActiveActor(user);
    const db = this.readDb();
    const existing = new Set(db.notifikasiReadByUser[user.id] ?? []);
    if (existing.has(notifId)) return;
    existing.add(notifId);
    this.writeDb({
      ...db,
      notifikasiReadByUser: {
        ...db.notifikasiReadByUser,
        [user.id]: [...existing],
      },
    });
  }

  async markSemuaNotifikasiDibaca(
    notifIds: string[],
    user: PublicUser,
  ): Promise<void> {
    this.assertActiveActor(user);
    const db = this.readDb();
    const existing = new Set(db.notifikasiReadByUser[user.id] ?? []);
    for (const id of notifIds) {
      if (id) existing.add(id);
    }
    this.writeDb({
      ...db,
      notifikasiReadByUser: {
        ...db.notifikasiReadByUser,
        [user.id]: [...existing],
      },
    });
  }

  async listTvLiveSnapshot(): Promise<TvLiveSnapshot> {
    const db = this.readDb();
    const userMap = buildUserNameMap(db.users);
    return {
      items: db.permohonan.map((p) => sanitizePermohonanForTvLive(p, userMap)),
      logs: sanitizeLogsForTvLive(db.logs, 8),
      updatedAt: new Date().toISOString(),
    };
  }

  async getPublicTrackingByNomor(
    nomor: string,
  ): Promise<PublicTrackingResult | null> {
    const db = this.readDb();
    const matched = findPermohonanByNomor(db.permohonan, nomor);
    if (!matched) return null;
    return sanitizePermohonanForPublicTracking(matched, db.logs);
  }

  async listPublicTrackingSampleNomors(): Promise<string[]> {
    const db = this.readDb();
    return [...db.permohonan]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 3)
      .map((p) => p.nomor);
  }
}

export const dataService: IDataService = new LocalDataService();
