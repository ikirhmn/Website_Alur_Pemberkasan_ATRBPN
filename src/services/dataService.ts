import type {
  JenisPetugas,
  Koordinat,
  LampiranBerkas,
  MasterDataItem,
  MasterDataStore,
  NotifikasiViewItem,
  Permohonan,
  PublicUser,
  SkorPetugasValue,
  StatusLog,
  StatusPermohonan,
  TvLiveLogItem,
  TvLivePermohonanItem,
  UserRole,
  ValidasiItemKey,
} from '../domain/types';
import type { PublicTrackingResult } from '../domain/lacakPublik';

export interface TvLiveSnapshot {
  items: TvLivePermohonanItem[];
  logs: TvLiveLogItem[];
  updatedAt: string;
}

export interface CreateUserInput {
  nama: string;
  email: string;
  password: string;
  role: UserRole;
  aktif: boolean;
}

export interface UpdateUserInput {
  nama?: string;
  email?: string;
  password?: string;
  role?: UserRole;
  aktif?: boolean;
}

export interface DemoAccountInfo {
  role: UserRole;
  nama: string;
  email: string;
  password: string;
}

export interface UbahStatusServiceResult {
  permohonan: Permohonan;
  log: StatusLog;
}

export interface CreatePermohonanInput {
  namaPemohon: string;
  nik: string;
  kontakWa: string;
  kontakEmail: string;
  alamatPemohon: string;
  alamatLokasi: string;
  koordinat: Koordinat;
  shareLocationUrl?: string;
  dokumen: LampiranBerkas[];
}

export interface PenjadwalanInput {
  tanggal: string;
  jam: string;
  jenisPetugas: JenisPetugas;
  petugasId: string;
  catatan?: string;
}

export interface TerbitkanSpsInput {
  nomorSps: string;
  nominal: number;
  catatan?: string;
}

export interface KonfirmasiBayarInput {
  ntpn?: string;
  buktiBayar?: LampiranBerkas;
  catatan?: string;
}

export interface TerbitkanSuratTugasInput {
  nomorSuratTugas: string;
  tanggalSuratTugas: string;
  petugasId: string;
  recommendedPetugasId?: string;
  alasanGantiPetugas?: string;
  fileTte?: LampiranBerkas;
  sudahTte: boolean;
  catatan?: string;
}

export interface SimpanPenilaianInput {
  skor: SkorPetugasValue;
  catatan: string;
}

export type MasterDataKategori = 'alatUkur' | 'metodeUkur';

export interface CreateMasterDataInput {
  kode: string;
  nama: string;
  keterangan?: string;
  aktif: boolean;
}

export interface UpdateMasterDataInput {
  kode?: string;
  nama?: string;
  keterangan?: string;
  aktif?: boolean;
}

export interface SimpanPersiapanInput {
  alatUkurId: string;
  metodeUkurId: string;
  siapPetaKerja: boolean;
  siapBidangPersilSekitar: boolean;
  siapPetaKawasanHutan: boolean;
  siapPetaKawasanPerairan: boolean;
  siapTitikSekutu: boolean;
  catatan: string;
}

export interface PatokInput {
  idPatok: string;
  foto: LampiranBerkas;
  alatUkurId: string;
  metodeUkurId: string;
}

export interface SubmitBeritaAcaraInput {
  tanggalPengukuran: string;
  hasil: 'BERHASIL' | 'GAGAL';
  patokList?: PatokInput[];
  sketsaBidang?: LampiranBerkas;
  sketsaBidangBersebelahan?: LampiranBerkas;
  alasanGagal?: string;
  catatan?: string;
}

export interface SubmitPengolahanAsnInput {
  gambarKartir: LampiranBerkas;
  checkBlockAdjustment: boolean;
  checkPemetaanSpasialNib: boolean;
  checkTidakOverlapKawasan: boolean;
  beritaAcaraKualitasData: LampiranBerkas;
  catatan?: string;
}

export interface SubmitPengolahanKjsbInput {
  tanggalPengukuran: string;
  gambarKartir: LampiranBerkas;
  beritaAcaraKjsb: LampiranBerkas;
  catatan?: string;
}

export interface VerifikasiKartirInput {
  keputusan: 'LOLOS' | 'PERBAIKAN_PEMETAAN' | 'GAGAL';
  tidakTumpangTindih: boolean;
  catatan: string;
}

export interface PenutupanBerkasInput {
  nomorBeritaAcara: string;
  tanggalPenutupan: string;
  alasan: string;
  catatan?: string;
}

export interface SerahkanKutipanPbtInput {
  fileKutipanPbt?: LampiranBerkas;
  linkBhumiAtrBpn?: string;
  penerimaNama?: string;
  catatan?: string;
}

/**
 * Kontrak layanan data yang terpisah dari lapisan UI.
 * Implementasi dapat diganti dari LocalDataService ke Firebase Auth + Firestore
 * tanpa mengubah komponen React.
 */
export interface IDataService {
  getCurrentUser(): Promise<PublicUser | null>;
  loginWithEmailPassword(email: string, password: string): Promise<PublicUser>;
  logout(): Promise<void>;
  getDemoAccounts(): DemoAccountInfo[];

  listPermohonan(currentUser: PublicUser): Promise<Permohonan[]>;
  getPermohonanById(id: string, currentUser: PublicUser): Promise<Permohonan | null>;
  listStatusLogs(permohonanId?: string, aktor?: PublicUser): Promise<StatusLog[]>;
  ubahStatus(
    permohonanId: string,
    statusBaru: StatusPermohonan,
    catatan: string,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;

  // Modul Loket
  listPetugasOptions(aktor: PublicUser): Promise<PublicUser[]>;
  createPermohonan(
    input: CreatePermohonanInput,
    aktor: PublicUser
  ): Promise<Permohonan>;
  submitValidasiChecklist(
    permohonanId: string,
    items: Record<ValidasiItemKey, boolean>,
    catatan: string,
    aktor: PublicUser
  ): Promise<Permohonan>;
  simpanPenjadwalan(
    permohonanId: string,
    input: PenjadwalanInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  terbitkanSps(
    permohonanId: string,
    input: TerbitkanSpsInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  konfirmasiBayarSps(
    permohonanId: string,
    input: KonfirmasiBayarInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  runAutoBatal(nowIso?: string): Promise<Permohonan[]>;

  // Modul Kasi
  terbitkanSuratTugas(
    permohonanId: string,
    input: TerbitkanSuratTugasInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  simpanPenilaianPetugas(
    permohonanId: string,
    input: SimpanPenilaianInput,
    aktor: PublicUser
  ): Promise<Permohonan>;

  // Modul Petugas Ukur & KJSB
  simpanPersiapanPengukuran(
    permohonanId: string,
    input: SimpanPersiapanInput,
    aktor: PublicUser
  ): Promise<Permohonan>;
  submitBeritaAcaraLapangan(
    permohonanId: string,
    input: SubmitBeritaAcaraInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  submitPengolahanDataAsn(
    permohonanId: string,
    input: SubmitPengolahanAsnInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  submitPengolahanDataKjsb(
    permohonanId: string,
    input: SubmitPengolahanKjsbInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;

  // Tahap 5: Verifikasi Kartir, Penutupan Berkas, & Kutipan PBT
  verifikasiGambarKartir(
    permohonanId: string,
    input: VerifikasiKartirInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  tutupBerkas(
    permohonanId: string,
    input: PenutupanBerkasInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;
  serahkanKutipanPbt(
    permohonanId: string,
    input: SerahkanKutipanPbtInput,
    aktor: PublicUser
  ): Promise<UbahStatusServiceResult>;

  // Master Data Alat & Metode Ukur
  listMasterData(): Promise<MasterDataStore>;
  createMasterDataItem(
    kategori: MasterDataKategori,
    input: CreateMasterDataInput,
    aktor: PublicUser
  ): Promise<MasterDataItem>;
  updateMasterDataItem(
    kategori: MasterDataKategori,
    itemId: string,
    input: UpdateMasterDataInput,
    aktor: PublicUser
  ): Promise<MasterDataItem>;
  deleteMasterDataItem(
    kategori: MasterDataKategori,
    itemId: string,
    aktor: PublicUser
  ): Promise<void>;

  // Admin User CRUD
  listUsers(aktor: PublicUser): Promise<PublicUser[]>;
  createUser(input: CreateUserInput, aktor: PublicUser): Promise<PublicUser>;
  updateUser(
    userId: string,
    input: UpdateUserInput,
    aktor: PublicUser
  ): Promise<PublicUser>;
  deleteUser(userId: string, aktor: PublicUser): Promise<void>;

  // Notifikasi & TV Live
  listNotifikasi(
    user: PublicUser,
    todayDateStr?: string
  ): Promise<NotifikasiViewItem[]>;
  markNotifikasiDibaca(notifId: string, user: PublicUser): Promise<void>;
  markSemuaNotifikasiDibaca(
    notifIds: string[],
    user: PublicUser
  ): Promise<void>;
  listTvLiveSnapshot(): Promise<TvLiveSnapshot>;
  getPublicTrackingByNomor(nomor: string): Promise<PublicTrackingResult | null>;
  listPublicTrackingSampleNomors(): Promise<string[]>;
}
