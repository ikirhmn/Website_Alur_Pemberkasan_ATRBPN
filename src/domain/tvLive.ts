import { getJakartaDateStr } from './kasi';
import { extractDatePart } from './loket';
import {
  getStatusDisplay,
  getStepperState,
  type StatusBadgeColor,
} from './statusDisplay';
import type {
  Permohonan,
  PublicUser,
  StatusLog,
  StatusPermohonan,
  TvLiveLogItem,
  TvLivePermohonanItem,
} from './types';

export interface TvLiveStageConfig {
  key: string;
  title: string;
  subtitle: string;
  tone: 'slate' | 'amber' | 'blue' | 'purple' | 'emerald' | 'teal';
  statuses: readonly StatusPermohonan[];
}

export const TV_LIVE_STAGES: readonly TvLiveStageConfig[] = [
  {
    key: 'masuk',
    title: 'Berkas Masuk & Cek',
    subtitle: 'Pemeriksaan syarat di loket',
    tone: 'slate',
    statuses: ['BERKAS_DITERIMA', 'TIDAK_LENGKAP', 'LENGKAP'],
  },
  {
    key: 'jadwal-bayar',
    title: 'Jadwal & Pembayaran',
    subtitle: 'Penjadwalan & tagihan biaya',
    tone: 'amber',
    statuses: ['JADWAL_DIPILIH', 'SPS_TERBIT', 'MENUNGGU_BAYAR'],
  },
  {
    key: 'siap-ukur',
    title: 'Siap Diukur',
    subtitle: 'Surat tugas & persiapan tim',
    tone: 'blue',
    statuses: ['LUNAS', 'SURAT_TUGAS_TERBIT'],
  },
  {
    key: 'olah-periksa',
    title: 'Ukur & Periksa Gambar',
    subtitle: 'Pengolahan data & cek bidang',
    tone: 'purple',
    statuses: ['PENGUKURAN_BERHASIL', 'PENGOLAHAN_DATA'],
  },
  {
    key: 'siap-diambil',
    title: 'Siap Diambil di Loket',
    subtitle: 'Hasil layanan siap diserahkan',
    tone: 'emerald',
    statuses: ['VERIFIKASI_LOLOS', 'BERKAS_DITUTUP'],
  },
  {
    key: 'selesai',
    title: 'Selesai Diserahkan',
    subtitle: 'Sudah diterima pemohon',
    tone: 'teal',
    statuses: ['KUTIPAN_PBT_DISERAHKAN'],
  },
];

export function extractLokasiSingkat(alamatLokasi: string): string {
  const parts = alamatLokasi
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return parts.slice(-2).join(', ');
  }
  return alamatLokasi.trim();
}

export function sanitizePermohonanForTvLive(
  permohonan: Permohonan,
  userNameMap: ReadonlyMap<string, string>
): TvLivePermohonanItem {
  const petugasNama = permohonan.petugasId
    ? userNameMap.get(permohonan.petugasId) ??
      permohonan.suratTugas?.petugasNama ??
      null
    : permohonan.suratTugas?.petugasNama ?? null;

  return {
    id: permohonan.id,
    nomor: permohonan.nomor,
    namaPemohon: permohonan.namaPemohon,
    lokasiSingkat: extractLokasiSingkat(permohonan.alamatLokasi),
    status: permohonan.status,
    jenisPetugas: permohonan.jenisPetugas,
    jadwal: permohonan.jadwal,
    petugasNama,
    nomorSuratTugas: permohonan.suratTugas?.nomorSuratTugas,
    perluPerbaikanPemetaan: permohonan.perluPerbaikanPemetaan,
    updatedAt: permohonan.updatedAt,
  };
}

export function sanitizeLogsForTvLive(
  logs: StatusLog[],
  limit = 8
): TvLiveLogItem[] {
  return [...logs]
    .sort((a, b) => b.kapan.localeCompare(a.kapan))
    .slice(0, limit)
    .map((log) => {
      const display = getStatusDisplay(log.keStatus);
      return {
        id: log.id,
        permohonanId: log.permohonanId,
        nomorPermohonan: log.nomorPermohonan,
        keStatus: log.keStatus,
        olehNama: log.olehNama,
        kapan: log.kapan,
        ringkasan: `${display.label} · oleh ${log.olehNama}`,
      };
    });
}

export interface TvLiveRow extends TvLivePermohonanItem {
  statusLabel: string;
  statusColor: StatusBadgeColor;
  stepNumber: number;
  stepTotal: number;
  stepLabel: string;
  isJadwalHariIni: boolean;
}

export interface TvLiveStageColumn extends TvLiveStageConfig {
  count: number;
  items: TvLiveRow[];
}

export interface TvLiveBoardData {
  kpis: {
    totalAktif: number;
    siapDiukurCount: number;
    sedangDiolahCount: number;
    siapDiambilCount: number;
    selesaiCount: number;
    jadwalHariIniCount: number;
  };
  pipelineStages: TvLiveStageColumn[];
  boardRows: TvLiveRow[];
  siapDiambilRows: TvLiveRow[];
  recentUpdates: TvLiveLogItem[];
}

function getRowPriority(status: StatusPermohonan, isToday: boolean): number {
  if (status === 'VERIFIKASI_LOLOS' || status === 'BERKAS_DITUTUP') return 0;
  if (isToday) return 1;
  if (status === 'SURAT_TUGAS_TERBIT' || status === 'LUNAS') return 2;
  if (status === 'PENGOLAHAN_DATA' || status === 'PENGUKURAN_BERHASIL') return 3;
  if (status === 'MENUNGGU_BAYAR' || status === 'SPS_TERBIT' || status === 'JADWAL_DIPILIH') return 4;
  if (status === 'BERKAS_DITERIMA' || status === 'LENGKAP' || status === 'TIDAK_LENGKAP') return 5;
  if (status === 'KUTIPAN_PBT_DISERAHKAN') return 6;
  return 7;
}

export function buildTvLiveBoardData(
  items: TvLivePermohonanItem[],
  logs: TvLiveLogItem[],
  todayDateStr: string = getJakartaDateStr()
): TvLiveBoardData {
  const enriched: TvLiveRow[] = items
    .filter((item) => item.status !== 'BATAL')
    .map((item) => {
      const display = getStatusDisplay(item.status);
      const dummyForStepper = {
        ...item,
        nik: '',
        kontakWa: '',
        kontakEmail: '',
        alamatLokasi: item.lokasiSingkat,
        koordinat: { lat: 0, lng: 0 },
        petugasId: null,
        createdAt: item.updatedAt,
      } as Permohonan;
      const { steps } = getStepperState(dummyForStepper);
      const activeStep =
        steps.find((s) => s.state === 'current') ??
        steps.filter((s) => s.state === 'done').slice(-1)[0] ??
        steps[0];
      const jadwalDate = extractDatePart(item.jadwal);
      return {
        ...item,
        statusLabel: display.label,
        statusColor: display.color,
        stepNumber: activeStep.number,
        stepTotal: steps.length,
        stepLabel: activeStep.label,
        isJadwalHariIni: Boolean(jadwalDate && jadwalDate === todayDateStr),
      };
    });

  const pipelineStages: TvLiveStageColumn[] = TV_LIVE_STAGES.map((stage) => {
    const matching = enriched
      .filter((row) => stage.statuses.includes(row.status))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return {
      ...stage,
      count: matching.length,
      items: matching,
    };
  });

  const boardRows = [...enriched].sort((a, b) => {
    const pa = getRowPriority(a.status, a.isJadwalHariIni);
    const pb = getRowPriority(b.status, b.isJadwalHariIni);
    if (pa !== pb) return pa - pb;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  const siapDiambilRows = enriched.filter(
    (r) => r.status === 'VERIFIKASI_LOLOS' || r.status === 'BERKAS_DITUTUP'
  );

  const totalAktif = enriched.filter(
    (r) => r.status !== 'KUTIPAN_PBT_DISERAHKAN'
  ).length;
  const siapDiukurCount = enriched.filter(
    (r) => r.status === 'LUNAS' || r.status === 'SURAT_TUGAS_TERBIT'
  ).length;
  const sedangDiolahCount = enriched.filter(
    (r) => r.status === 'PENGUKURAN_BERHASIL' || r.status === 'PENGOLAHAN_DATA'
  ).length;
  const siapDiambilCount = siapDiambilRows.length;
  const selesaiCount = enriched.filter(
    (r) => r.status === 'KUTIPAN_PBT_DISERAHKAN'
  ).length;
  const jadwalHariIniCount = enriched.filter((r) => r.isJadwalHariIni).length;

  return {
    kpis: {
      totalAktif,
      siapDiukurCount,
      sedangDiolahCount,
      siapDiambilCount,
      selesaiCount,
      jadwalHariIniCount,
    },
    pipelineStages,
    boardRows,
    siapDiambilRows,
    recentUpdates: logs,
  };
}

export function buildUserNameMap(users: Pick<PublicUser, 'id' | 'nama'>[]): Map<string, string> {
  return new Map(users.map((u) => [u.id, u.nama]));
}

export interface TvLiveLimits {
  stageItems: number;
  tableRows: number;
  siapDiambilItems: number;
  recentUpdateItems: number;
}

/**
 * Menghitung jumlah baris/kartu maksimal pada layar TV tetap (tanpa scroll)
 * berdasarkan tinggi viewport agar muat rapi di TV 720p, laptop, hingga TV 1080p.
 */
export function getTvLiveLimits(viewportHeight: number): TvLiveLimits {
  if (viewportHeight >= 1000) {
    return {
      stageItems: 4,
      tableRows: 7,
      siapDiambilItems: 4,
      recentUpdateItems: 4,
    };
  }
  if (viewportHeight >= 860) {
    return {
      stageItems: 3,
      tableRows: 5,
      siapDiambilItems: 3,
      recentUpdateItems: 3,
    };
  }
  return {
    stageItems: 2,
    tableRows: 4,
    siapDiambilItems: 2,
    recentUpdateItems: 2,
  };
}

/**
 * Memotong daftar menjadi halaman bergilir agar semua berkas tetap terlihat
 * secara bergantian di layar TV tanpa perlu menggulir halaman.
 */
export function sliceRotatingWindow<T>(
  items: readonly T[],
  tick: number,
  limit: number
): T[] {
  if (limit <= 0 || items.length === 0) return [];
  if (items.length <= limit) return [...items];
  const pages = Math.ceil(items.length / limit);
  const page = ((tick % pages) + pages) % pages;
  const start = page * limit;
  return items.slice(start, start + limit);
}
