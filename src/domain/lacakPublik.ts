import { getTrackingPhases, type ProgressPhaseInfo } from './akhir';
import {
  getStatusDisplay,
  getStepperState,
  type StatusBadgeColor,
  type StepItem,
} from './statusDisplay';
import { extractLokasiSingkat } from './tvLive';
import type {
  JenisPetugas,
  Permohonan,
  StatusLog,
  StatusPermohonan,
} from './types';

export interface PublicTrackingLogItem {
  id: string;
  keStatus: StatusPermohonan;
  statusLabel: string;
  kapan: string;
  ringkasan: string;
}

export interface PublicTrackingResult {
  nomor: string;
  namaPemohonMasked: string;
  lokasiSingkat: string;
  status: StatusPermohonan;
  statusLabel: string;
  statusColor: StatusBadgeColor;
  jenisPetugas: JenisPetugas | null;
  jadwal: string | null;
  tenggatBayar: string | null;
  perluPerbaikanPemetaan: boolean;
  isTerminalError: boolean;
  terminalBannerText?: string;
  steps: StepItem[];
  activeStepNumber: number;
  phases: ProgressPhaseInfo[];
  riwayat: PublicTrackingLogItem[];
  updatedAt: string;
}

const TITLE_PREFIXES = new Set([
  'h.',
  'hj.',
  'dr.',
  'drs.',
  'dra.',
  'ir.',
  'prof.',
  'kh.',
]);

/**
 * Menyamarkan nama pemohon agar tetap mudah dikenali pemilik berkas
 * tanpa menampilkan identitas lengkap di halaman pelacakan publik.
 */
export function maskNamaPemohon(nama: string): string {
  const cleaned = nama.trim().replace(/\s+/g, ' ');
  if (!cleaned) return '-';

  return cleaned
    .split(' ')
    .map((word) => {
      const lower = word.toLowerCase();
      if (TITLE_PREFIXES.has(lower)) {
        return word;
      }
      if (word.length <= 1) {
        return word;
      }
      return `${word.charAt(0)}***`;
    })
    .join(' ');
}

/**
 * Membangun tautan langsung ke halaman Lacak Publik (digunakan pada QR code tanda terima).
 */
export function buildPublicTrackingUrl(nomor: string, origin?: string): string {
  const cleanNomor = nomor.trim();
  const baseOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  return `${baseOrigin}/#/lacak-publik?nomor=${encodeURIComponent(cleanNomor)}`;
}

/**
 * Menormalisasi nomor permohonan untuk pencocokan bebas spasi/huruf besar-kecil.
 */
export function normalizeNomorPermohonan(raw: string): string {
  return raw.trim().replace(/\s+/g, '').toUpperCase();
}

export function findPermohonanByNomor(
  list: readonly Permohonan[],
  rawNomor: string
): Permohonan | null {
  const target = normalizeNomorPermohonan(rawNomor);
  if (!target) return null;
  return (
    list.find((item) => normalizeNomorPermohonan(item.nomor) === target) ?? null
  );
}

const PUBLIC_STATUS_DESCRIPTIONS: Record<StatusPermohonan, string> = {
  BERKAS_DITERIMA: 'Berkas permohonan telah diterima di loket pelayanan.',
  TIDAK_LENGKAP:
    'Berkas perlu dilengkapi kembali sesuai catatan pemeriksaan loket.',
  LENGKAP: 'Berkas dinyatakan lengkap dan menunggu penjadwalan pengukuran.',
  JADWAL_DIPILIH: 'Jadwal pengukuran telah ditentukan, menunggu tagihan biaya.',
  SPS_TERBIT: 'Surat Perintah Setor (SPS) telah diterbitkan.',
  MENUNGGU_BAYAR:
    'Menunggu pembayaran biaya pengukuran sebelum batas waktu berakhir.',
  BATAL: 'Permohonan dibatalkan karena melewati batas waktu pembayaran.',
  LUNAS: 'Pembayaran telah dikonfirmasi dan berkas siap dijadwalkan ke petugas.',
  SURAT_TUGAS_TERBIT:
    'Surat tugas petugas ukur telah diterbitkan. Tim siap turun ke lapangan.',
  PENGUKURAN_BERHASIL:
    'Pengukuran lapangan selesai dan masuk tahap pengolahan data.',
  PENGOLAHAN_DATA:
    'Gambar hasil ukur sedang diolah dan diperiksa oleh seksi survei.',
  PENGUKURAN_GAGAL:
    'Pengukuran lapangan tidak dapat diselesaikan. Menunggu penutupan berkas.',
  VERIFIKASI_GAGAL:
    'Hasil pemeriksaan belum memenuhi syarat teknis. Menunggu penutupan berkas.',
  BERKAS_DITUTUP:
    'Berkas ditutup. Silakan ambil salinan berita acara di loket pelayanan.',
  VERIFIKASI_LOLOS:
    'Hasil pengukuran selesai diperiksa dan siap diambil di loket pelayanan.',
  KUTIPAN_PBT_DISERAHKAN:
    'Kutipan Peta Bidang Tanah (PBT) telah diserahkan kepada pemohon.',
};

/**
 * Menyaring data permohonan & riwayat menjadi versi publik bebas data pribadi
 * (tanpa NIK, nomor WA, email, alamat lengkap, nama staf, maupun catatan internal).
 */
export function sanitizePermohonanForPublicTracking(
  permohonan: Permohonan,
  allLogs: readonly StatusLog[]
): PublicTrackingResult {
  const display = getStatusDisplay(permohonan.status);
  const stepper = getStepperState(permohonan);
  const activeStep =
    stepper.steps.find((s) => s.state === 'current') ??
    stepper.steps.filter((s) => s.state === 'done').slice(-1)[0] ??
    stepper.steps[0];
  const phases = getTrackingPhases(permohonan.status);

  const matchingLogs = allLogs
    .filter((l) => l.permohonanId === permohonan.id)
    .sort((a, b) => a.kapan.localeCompare(b.kapan));

  const riwayat: PublicTrackingLogItem[] = matchingLogs.map((log) => {
    const logDisplay = getStatusDisplay(log.keStatus);
    return {
      id: log.id,
      keStatus: log.keStatus,
      statusLabel: logDisplay.label,
      kapan: log.kapan,
      ringkasan:
        PUBLIC_STATUS_DESCRIPTIONS[log.keStatus] ?? logDisplay.label,
    };
  });

  const showTenggatBayar =
    (permohonan.status === 'SPS_TERBIT' ||
      permohonan.status === 'MENUNGGU_BAYAR') &&
    Boolean(permohonan.sps?.tenggatBayar);

  return {
    nomor: permohonan.nomor,
    namaPemohonMasked: maskNamaPemohon(permohonan.namaPemohon),
    lokasiSingkat: extractLokasiSingkat(permohonan.alamatLokasi),
    status: permohonan.status,
    statusLabel: display.label,
    statusColor: display.color,
    jenisPetugas: permohonan.jenisPetugas,
    jadwal: permohonan.jadwal,
    tenggatBayar: showTenggatBayar
      ? permohonan.sps?.tenggatBayar ?? null
      : null,
    perluPerbaikanPemetaan: Boolean(permohonan.perluPerbaikanPemetaan),
    isTerminalError: Boolean(stepper.failureBanner?.show),
    terminalBannerText: stepper.failureBanner?.show
      ? PUBLIC_STATUS_DESCRIPTIONS[permohonan.status]
      : undefined,
    steps: stepper.steps,
    activeStepNumber: activeStep.number,
    phases,
    riwayat,
    updatedAt: permohonan.updatedAt,
  };
}
