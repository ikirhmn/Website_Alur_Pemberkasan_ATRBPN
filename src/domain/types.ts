export const USER_ROLES = [
  'LOKET',
  'KASI',
  'PETUGAS_UKUR',
  'KJSB',
  'ADMIN',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const STATUS_PERMOHONAN = [
  'BERKAS_DITERIMA',
  'TIDAK_LENGKAP',
  'LENGKAP',
  'JADWAL_DIPILIH',
  'SPS_TERBIT',
  'MENUNGGU_BAYAR',
  'BATAL',
  'LUNAS',
  'SURAT_TUGAS_TERBIT',
  'PENGUKURAN_BERHASIL',
  'PENGUKURAN_GAGAL',
  'PENGOLAHAN_DATA',
  'VERIFIKASI_LOLOS',
  'VERIFIKASI_GAGAL',
  'BERKAS_DITUTUP',
  'KUTIPAN_PBT_DISERAHKAN',
] as const;

export type StatusPermohonan = (typeof STATUS_PERMOHONAN)[number];

export type JenisPetugas = 'ASN' | 'KJSB';

export interface User {
  id: string;
  nama: string;
  email: string;
  password: string;
  role: UserRole;
  aktif: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<User, 'password'>;

export interface Koordinat {
  lat: number;
  lng: number;
}

export const DOKUMEN_JENIS = [
  'suratPermohonan',
  'ktp',
  'cuplikanLokasi',
  'fotoBatasPermanen',
  'suratPernyataanTandaBatas',
  'suratPernyataanPenutupanBerkas',
  'buktiBayarPnbp',
  'suratTugasTte',
  'fotoPatokLapangan',
  'sketsaBidang',
  'sketsaBidangBersebelahan',
  'gambarKartir',
  'baPeningkatanKualitasData',
  'baLapanganKjsb',
  'baPenutupanBerkas',
  'kutipanPbt',
] as const;

export type JenisDokumen = (typeof DOKUMEN_JENIS)[number];

export interface LampiranBerkas {
  id: string;
  jenis: JenisDokumen;
  namaFile: string;
  ukuranByte: number;
  tipeMime: string;
  uploadedAt: string;
}

export interface MasterDataItem {
  id: string;
  kode: string;
  nama: string;
  keterangan?: string;
  aktif: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MasterDataStore {
  alatUkur: MasterDataItem[];
  metodeUkur: MasterDataItem[];
}

export interface PersiapanPengukuran {
  alatUkurId: string;
  alatUkurNama: string;
  metodeUkurId: string;
  metodeUkurNama: string;
  siapPetaKerja: boolean;
  siapBidangPersilSekitar: boolean;
  siapPetaKawasanHutan: boolean;
  siapPetaKawasanPerairan: boolean;
  siapTitikSekutu: boolean;
  catatan: string;
  disimpanOlehUserId: string;
  disimpanOlehNama: string;
  disimpanAt: string;
}

export interface PatokLampiran {
  id: string;
  idPatok: string;
  foto: LampiranBerkas;
  alatUkurId: string;
  alatUkurNama: string;
  metodeUkurId: string;
  metodeUkurNama: string;
}

export interface BeritaAcaraLapangan {
  tanggalPengukuran: string;
  petugasId: string;
  petugasNama: string;
  namaPemohon: string;
  hasil: 'BERHASIL' | 'GAGAL';
  patokList?: PatokLampiran[];
  sketsaBidang?: LampiranBerkas;
  sketsaBidangBersebelahan?: LampiranBerkas;
  alasanGagal?: string;
  catatan?: string;
  terlambat: boolean;
  dibuatAt: string;
}

export interface PengolahanData {
  versi: 'ASN' | 'KJSB';
  gambarKartir: LampiranBerkas;
  beritaAcara: LampiranBerkas;
  checkBlockAdjustment?: boolean;
  checkPemetaanSpasialNib?: boolean;
  checkTidakOverlapKawasan?: boolean;
  catatan?: string;
  disimpanOlehUserId: string;
  disimpanOlehNama: string;
  disimpanAt: string;
}

export const VALIDASI_ITEM_KEYS = [
  'a',
  'b',
  'c',
  'd',
  'e',
  'f',
  'g',
  'h',
] as const;

export type ValidasiItemKey = (typeof VALIDASI_ITEM_KEYS)[number];

export interface ValidasiChecklistState {
  items: Record<ValidasiItemKey, boolean>;
  catatan: string;
  dikembalikanKePemohon: boolean;
  checkedAt: string;
  checkedByUserId: string;
  checkedByNama: string;
}

export interface DataSps {
  nomorSps: string;
  nominal: number;
  tenggatBayar: string;
  tanggalPemberitahuan: string;
  terbitAt: string;
  ntpn?: string;
  dibayarAt?: string;
  buktiBayar?: LampiranBerkas;
}

export interface SuratTugas {
  nomorSuratTugas: string;
  tanggalSuratTugas: string;
  petugasId: string;
  petugasNama: string;
  jenisPetugas: JenisPetugas;
  recommendedPetugasId?: string;
  alasanGantiPetugas?: string;
  fileTte?: LampiranBerkas;
  sudahTte: boolean;
  diterbitkanOlehUserId: string;
  diterbitkanOlehNama: string;
  diterbitkanAt: string;
}

export type SkorPetugasValue = 1 | 2 | 3 | 4 | 5;

export interface PenilaianPetugas {
  skor: SkorPetugasValue;
  catatan: string;
  dinilaiOlehUserId: string;
  dinilaiOlehNama: string;
  dinilaiAt: string;
}

export type KeputusanVerifikasiKartir =
  | 'LOLOS'
  | 'PERBAIKAN_PEMETAAN'
  | 'GAGAL';

export interface VerifikasiKartir {
  keputusan: KeputusanVerifikasiKartir;
  tidakTumpangTindih: boolean;
  catatan: string;
  diverifikasiOlehUserId: string;
  diverifikasiOlehNama: string;
  diverifikasiAt: string;
}

export interface PenutupanBerkas {
  nomorBeritaAcara: string;
  tanggalPenutupan: string;
  alasan: string;
  catatan: string;
  statusSebelumTutup: StatusPermohonan;
  ditutupOlehUserId: string;
  ditutupOlehNama: string;
  ditutupAt: string;
}

export interface KutipanPbtPenyerahan {
  jenisPenyerahan: 'KUTIPAN_PBT' | 'BERKAS_DITUTUP';
  fileKutipanPbt?: LampiranBerkas;
  linkBhumiAtrBpn?: string;
  penerimaNama: string;
  catatan?: string;
  diserahkanOlehUserId: string;
  diserahkanOlehNama: string;
  diserahkanAt: string;
}

export interface Permohonan {
  id: string;
  nomor: string;
  namaPemohon: string;
  nik: string;
  kontakWa: string;
  kontakEmail: string;
  alamatPemohon?: string;
  alamatLokasi: string;
  koordinat: Koordinat;
  shareLocationUrl?: string;
  status: StatusPermohonan;
  jenisPetugas: JenisPetugas | null;
  jadwal: string | null;
  petugasId: string | null;
  dokumen?: LampiranBerkas[];
  validasiChecklist?: ValidasiChecklistState;
  dikembalikanKePemohon?: boolean;
  sps?: DataSps;
  suratTugas?: SuratTugas;
  persiapanPengukuran?: PersiapanPengukuran;
  beritaAcaraLapangan?: BeritaAcaraLapangan;
  pengolahanData?: PengolahanData;
  perluPerbaikanPemetaan?: boolean;
  catatanPerbaikanPemetaan?: string;
  beritaAcaraLapanganAt?: string;
  verifikasiAt?: string;
  verifikasiKartir?: VerifikasiKartir;
  penutupanBerkas?: PenutupanBerkas;
  penyerahanPbt?: KutipanPbtPenyerahan;
  penilaianPetugas?: PenilaianPetugas;
  createdAt: string;
  updatedAt: string;
}

export interface StatusLog {
  id: string;
  permohonanId: string;
  nomorPermohonan: string;
  dariStatus: StatusPermohonan | null;
  keStatus: StatusPermohonan;
  olehUserId: string;
  olehNama: string;
  olehRole: UserRole;
  kapan: string;
  catatan: string;
}

export interface StatusActor {
  id: string;
  nama: string;
  role: UserRole;
}

export type NotifikasiKategori =
  | 'TUGAS_BARU'
  | 'PERBAIKAN'
  | 'JADWAL'
  | 'PEMBAYARAN'
  | 'VERIFIKASI'
  | 'PENYERAHAN'
  | 'PERINGATAN';

export type NotifikasiPrioritas = 'tinggi' | 'sedang' | 'info';

export interface AppNotifikasi {
  id: string;
  targetUserId?: string;
  targetRoles: UserRole[];
  kategori: NotifikasiKategori;
  prioritas: NotifikasiPrioritas;
  judul: string;
  pesan: string;
  permohonanId?: string;
  nomorPermohonan?: string;
  targetPath: string;
  createdAt: string;
}

export interface NotifikasiViewItem extends AppNotifikasi {
  dibaca: boolean;
  sumber: 'event' | 'pengingat';
}

export interface TvLivePermohonanItem {
  id: string;
  nomor: string;
  namaPemohon: string;
  lokasiSingkat: string;
  status: StatusPermohonan;
  jenisPetugas: JenisPetugas | null;
  jadwal: string | null;
  petugasNama: string | null;
  nomorSuratTugas?: string;
  perluPerbaikanPemetaan?: boolean;
  updatedAt: string;
}

export interface TvLiveLogItem {
  id: string;
  permohonanId: string;
  nomorPermohonan: string;
  keStatus: StatusPermohonan;
  olehNama: string;
  kapan: string;
  ringkasan: string;
}

