import { getJakartaDateStr } from './kasi';
import { extractDatePart } from './loket';
import type { Koordinat, Permohonan } from './types';

export const ALASAN_PENGUKURAN_GAGAL = [
  'Batas fisik tidak jelas / patok hilang',
  'Pemohon / saksi tidak hadir',
  'Lokasi sulit dijangkau atau kendala cuaca / keamanan',
  'Sengketa atau tumpang tindih hak',
  'Tanah dalam sita / perkara',
  'Status hukum belum jelas / kawasan hutan / aset negara',
] as const;

export type AlasanPengukuranGagal = (typeof ALASAN_PENGUKURAN_GAGAL)[number];

/**
 * Mengurutkan daftar tugas petugas ukur / KJSB menurut tanggal jadwal pengukuran
 * terdekat terlebih dahulu (ascending); berkas tanpa jadwal diletakkan di akhir.
 */
export function sortTugasByJadwalAsc(items: Permohonan[]): Permohonan[] {
  return [...items].sort((a, b) => {
    if (a.jadwal && b.jadwal) {
      return a.jadwal.localeCompare(b.jadwal) || a.nomor.localeCompare(b.nomor, 'id');
    }
    if (a.jadwal && !b.jadwal) return -1;
    if (!a.jadwal && b.jadwal) return 1;
    return a.nomor.localeCompare(b.nomor, 'id');
  });
}

/**
 * Menghasilkan URL peta eksternal dari link share location (jika valid) atau koordinat lat/lng.
 */
export function buildMapUrl(
  koordinat: Koordinat,
  shareLocationUrl?: string
): string {
  const trimmed = shareLocationUrl?.trim();
  if (trimmed && /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://www.google.com/maps/search/?api=1&query=${koordinat.lat},${koordinat.lng}`;
}

/**
 * Mengecek apakah pembuatan Berita Acara Pengukuran Lapangan melewati hari jadwal pengukuran.
 */
export function isBeritaAcaraTerlambat(
  jadwalIso: string | null,
  tanggalAcuan: string = getJakartaDateStr()
): boolean {
  const jadwalDate = extractDatePart(jadwalIso);
  if (!jadwalDate) return false;
  return tanggalAcuan > jadwalDate;
}

/**
 * Mengecek apakah seluruh kesiapan peta & titik sekutu pada Persiapan Pengukuran telah dicentang.
 */
export function allPersiapanChecked(input: {
  siapPetaKerja: boolean;
  siapBidangPersilSekitar: boolean;
  siapPetaKawasanHutan: boolean;
  siapPetaKawasanPerairan: boolean;
  siapTitikSekutu: boolean;
}): boolean {
  return (
    input.siapPetaKerja &&
    input.siapBidangPersilSekitar &&
    input.siapPetaKawasanHutan &&
    input.siapPetaKawasanPerairan &&
    input.siapTitikSekutu
  );
}

/**
 * Mengecek apakah seluruh syarat teknis Pengolahan Data (jalur ASN) telah dicentang.
 */
export function allPengolahanChecked(input: {
  checkBlockAdjustment: boolean;
  checkPemetaanSpasialNib: boolean;
  checkTidakOverlapKawasan: boolean;
}): boolean {
  return (
    input.checkBlockAdjustment &&
    input.checkPemetaanSpasialNib &&
    input.checkTidakOverlapKawasan
  );
}
