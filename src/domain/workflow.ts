import type {
  Permohonan,
  PublicUser,
  StatusActor,
  StatusLog,
  StatusPermohonan,
  UserRole,
} from './types';

export const ROLE_LABELS: Record<UserRole, string> = {
  LOKET: 'Petugas Loket',
  KASI: 'Kepala Seksi Survei & Pemetaan',
  PETUGAS_UKUR: 'Petugas Ukur (ASN)',
  KJSB: 'Kantor Jasa Surveyor Berlisensi (KJSB)',
  ADMIN: 'Administrator Sistem',
};

export const STATUS_LABELS: Record<StatusPermohonan, string> = {
  BERKAS_DITERIMA: 'Berkas Diterima',
  TIDAK_LENGKAP: 'Tidak Lengkap',
  LENGKAP: 'Lengkap',
  JADWAL_DIPILIH: 'Jadwal Dipilih',
  SPS_TERBIT: 'SPS Terbit',
  MENUNGGU_BAYAR: 'Menunggu Bayar',
  BATAL: 'Batal',
  LUNAS: 'Lunas',
  SURAT_TUGAS_TERBIT: 'Surat Tugas Terbit',
  PENGUKURAN_BERHASIL: 'Pengukuran Berhasil',
  PENGUKURAN_GAGAL: 'Pengukuran Gagal',
  PENGOLAHAN_DATA: 'Pengolahan Data',
  VERIFIKASI_LOLOS: 'Verifikasi Lolos',
  VERIFIKASI_GAGAL: 'Verifikasi Gagal',
  BERKAS_DITUTUP: 'Berkas Ditutup',
  KUTIPAN_PBT_DISERAHKAN: 'Kutipan PBT Diserahkan',
};

export type StatusTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

export const STATUS_TONES: Record<StatusPermohonan, StatusTone> = {
  BERKAS_DITERIMA: 'info',
  TIDAK_LENGKAP: 'warning',
  LENGKAP: 'info',
  JADWAL_DIPILIH: 'info',
  SPS_TERBIT: 'info',
  MENUNGGU_BAYAR: 'warning',
  BATAL: 'danger',
  LUNAS: 'success',
  SURAT_TUGAS_TERBIT: 'info',
  PENGUKURAN_BERHASIL: 'success',
  PENGUKURAN_GAGAL: 'danger',
  PENGOLAHAN_DATA: 'info',
  VERIFIKASI_LOLOS: 'success',
  VERIFIKASI_GAGAL: 'danger',
  BERKAS_DITUTUP: 'neutral',
  KUTIPAN_PBT_DISERAHKAN: 'success',
};

/**
 * Graf transisi status yang sah sesuai alur layanan pengukuran terpadu BPN.
 */
export const VALID_TRANSITIONS: Record<StatusPermohonan, readonly StatusPermohonan[]> = {
  BERKAS_DITERIMA: ['LENGKAP', 'TIDAK_LENGKAP', 'BATAL'],
  TIDAK_LENGKAP: ['LENGKAP', 'BATAL'],
  LENGKAP: ['JADWAL_DIPILIH', 'BATAL'],
  JADWAL_DIPILIH: ['SPS_TERBIT', 'LUNAS', 'BATAL'],
  SPS_TERBIT: ['MENUNGGU_BAYAR', 'BATAL'],
  MENUNGGU_BAYAR: ['LUNAS', 'BATAL'],
  BATAL: [],
  LUNAS: ['SURAT_TUGAS_TERBIT'],
  SURAT_TUGAS_TERBIT: ['PENGUKURAN_BERHASIL', 'PENGUKURAN_GAGAL'],
  PENGUKURAN_GAGAL: ['JADWAL_DIPILIH', 'SURAT_TUGAS_TERBIT', 'BERKAS_DITUTUP', 'BATAL'],
  PENGUKURAN_BERHASIL: ['PENGOLAHAN_DATA'],
  PENGOLAHAN_DATA: ['VERIFIKASI_LOLOS', 'VERIFIKASI_GAGAL'],
  VERIFIKASI_GAGAL: ['PENGOLAHAN_DATA', 'SURAT_TUGAS_TERBIT', 'BERKAS_DITUTUP'],
  VERIFIKASI_LOLOS: ['BERKAS_DITUTUP', 'KUTIPAN_PBT_DISERAHKAN'],
  BERKAS_DITUTUP: ['KUTIPAN_PBT_DISERAHKAN'],
  KUTIPAN_PBT_DISERAHKAN: [],
};

/**
 * Status tujuan yang wajib menyertakan alasan/catatan non-kosong.
 */
export const STATUS_REQUIRES_NOTE: ReadonlySet<StatusPermohonan> = new Set([
  'TIDAK_LENGKAP',
  'BATAL',
  'PENGUKURAN_GAGAL',
  'VERIFIKASI_GAGAL',
]);

const LOKET_ROLE_TRANSITIONS: Partial<
  Record<StatusPermohonan, readonly StatusPermohonan[]>
> = {
  BERKAS_DITERIMA: ['LENGKAP', 'TIDAK_LENGKAP', 'BATAL'],
  TIDAK_LENGKAP: ['LENGKAP', 'BATAL'],
  LENGKAP: ['JADWAL_DIPILIH', 'BATAL'],
  JADWAL_DIPILIH: ['SPS_TERBIT', 'LUNAS', 'BATAL'],
  SPS_TERBIT: ['MENUNGGU_BAYAR', 'BATAL'],
  MENUNGGU_BAYAR: ['LUNAS', 'BATAL'],
  PENGUKURAN_GAGAL: ['JADWAL_DIPILIH', 'BATAL'],
  VERIFIKASI_LOLOS: ['KUTIPAN_PBT_DISERAHKAN'],
  BERKAS_DITUTUP: ['KUTIPAN_PBT_DISERAHKAN'],
};

const KASI_ROLE_TRANSITIONS: Partial<
  Record<StatusPermohonan, readonly StatusPermohonan[]>
> = {
  LUNAS: ['SURAT_TUGAS_TERBIT'],
  PENGUKURAN_GAGAL: ['SURAT_TUGAS_TERBIT', 'BERKAS_DITUTUP', 'BATAL'],
  PENGOLAHAN_DATA: ['VERIFIKASI_LOLOS', 'VERIFIKASI_GAGAL'],
  VERIFIKASI_GAGAL: ['PENGOLAHAN_DATA', 'SURAT_TUGAS_TERBIT', 'BERKAS_DITUTUP'],
  VERIFIKASI_LOLOS: ['BERKAS_DITUTUP'],
};

const ADMIN_ROLE_TRANSITIONS: Partial<
  Record<StatusPermohonan, readonly StatusPermohonan[]>
> = {
  ...LOKET_ROLE_TRANSITIONS,
  ...KASI_ROLE_TRANSITIONS,
  PENGUKURAN_GAGAL: ['JADWAL_DIPILIH', 'SURAT_TUGAS_TERBIT', 'BERKAS_DITUTUP', 'BATAL'],
  VERIFIKASI_LOLOS: ['BERKAS_DITUTUP', 'KUTIPAN_PBT_DISERAHKAN'],
};

/**
 * Hak peran untuk melakukan transisi status tertentu.
 */
export const ROLE_ALLOWED_TRANSITIONS: Record<
  UserRole,
  Partial<Record<StatusPermohonan, readonly StatusPermohonan[]>>
> = {
  LOKET: LOKET_ROLE_TRANSITIONS,
  KASI: KASI_ROLE_TRANSITIONS,
  PETUGAS_UKUR: {
    SURAT_TUGAS_TERBIT: ['PENGUKURAN_BERHASIL', 'PENGUKURAN_GAGAL'],
    PENGUKURAN_BERHASIL: ['PENGOLAHAN_DATA'],
    VERIFIKASI_GAGAL: ['PENGOLAHAN_DATA'],
  },
  KJSB: {
    SURAT_TUGAS_TERBIT: ['PENGUKURAN_BERHASIL', 'PENGUKURAN_GAGAL'],
    PENGUKURAN_BERHASIL: ['PENGOLAHAN_DATA'],
    VERIFIKASI_GAGAL: ['PENGOLAHAN_DATA'],
  },
  ADMIN: ADMIN_ROLE_TRANSITIONS,
};

export class WorkflowTransitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'WorkflowTransitionError';
  }
}

export function isValidTransition(
  dariStatus: StatusPermohonan,
  keStatus: StatusPermohonan
): boolean {
  return VALID_TRANSITIONS[dariStatus].includes(keStatus);
}

export function getAllowedTransitionsForRole(
  permohonan: Permohonan,
  user: Pick<PublicUser, 'id' | 'role'>
): StatusPermohonan[] {
  const roleMap = ROLE_ALLOWED_TRANSITIONS[user.role];
  const allowedByRole = roleMap[permohonan.status] ?? [];
  if (user.role === 'PETUGAS_UKUR') {
    if (permohonan.jenisPetugas !== 'ASN') return [];
    if (permohonan.petugasId !== user.id) return [];
  }
  if (user.role === 'KJSB') {
    if (permohonan.jenisPetugas !== 'KJSB') return [];
    if (permohonan.petugasId !== user.id) return [];
  }
  return allowedByRole.filter((target) => {
    if (!isValidTransition(permohonan.status, target)) return false;
    if (permohonan.status === 'JADWAL_DIPILIH') {
      if (target === 'LUNAS' && permohonan.jenisPetugas !== 'KJSB') {
        return false;
      }
      if (target === 'SPS_TERBIT' && permohonan.jenisPetugas === 'KJSB') {
        return false;
      }
    }
    return true;
  });
}

export function canUserViewPermohonan(
  permohonan: Permohonan,
  user: Pick<PublicUser, 'id' | 'role'>
): boolean {
  if (user.role === 'LOKET' || user.role === 'KASI' || user.role === 'ADMIN') {
    return true;
  }
  if (user.role === 'PETUGAS_UKUR') {
    return (
      permohonan.jenisPetugas === 'ASN' && permohonan.petugasId === user.id
    );
  }
  if (user.role === 'KJSB') {
    return (
      permohonan.jenisPetugas === 'KJSB' && permohonan.petugasId === user.id
    );
  }
  return false;
}

export interface UbahStatusOptions {
  enforceRole?: boolean;
  now?: string;
  logId?: string;
}

export interface UbahStatusResult {
  permohonanBaru: Permohonan;
  statusLog: StatusLog;
}

/**
 * Fungsi murni perubahan status permohonan.
 * Selalu memvalidasi transisi yang sah sesuai alur dan menghasilkan entri StatusLog.
 */
export function ubahStatus(
  permohonan: Permohonan,
  statusBaru: StatusPermohonan,
  catatan: string,
  aktor: StatusActor,
  options: UbahStatusOptions = {}
): UbahStatusResult {
  const { enforceRole = true, now = new Date().toISOString(), logId } = options;

  if (permohonan.status === statusBaru) {
    throw new WorkflowTransitionError(
      `Permohonan sudah berada pada status ${STATUS_LABELS[statusBaru]} (${statusBaru}).`
    );
  }

  if (!isValidTransition(permohonan.status, statusBaru)) {
    throw new WorkflowTransitionError(
      `Transisi status tidak valid: ${permohonan.status} -> ${statusBaru}.`
    );
  }

  if (enforceRole) {
    const allowedForRole = getAllowedTransitionsForRole(permohonan, aktor);
    if (!allowedForRole.includes(statusBaru)) {
      throw new WorkflowTransitionError(
        `Peran ${ROLE_LABELS[aktor.role]} (${aktor.role}) tidak berhak mengubah status dari ${permohonan.status} ke ${statusBaru}.`
      );
    }
  }

  const trimmedNote = catatan.trim();
  if (STATUS_REQUIRES_NOTE.has(statusBaru) && trimmedNote.length < 3) {
    throw new WorkflowTransitionError(
      `Catatan alasan wajib diisi (minimal 3 karakter) untuk status ${STATUS_LABELS[statusBaru]}.`
    );
  }

  const permohonanBaru: Permohonan = {
    ...permohonan,
    status: statusBaru,
    updatedAt: now,
  };

  const statusLog: StatusLog = {
    id:
      logId ??
      `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    permohonanId: permohonan.id,
    nomorPermohonan: permohonan.nomor,
    dariStatus: permohonan.status,
    keStatus: statusBaru,
    olehUserId: aktor.id,
    olehNama: aktor.nama,
    olehRole: aktor.role,
    kapan: now,
    catatan:
      trimmedNote ||
      `Status diubah dari ${STATUS_LABELS[permohonan.status]} ke ${STATUS_LABELS[statusBaru]}.`,
  };

  return { permohonanBaru, statusLog };
}

/**
 * Menyamarkan NIK sehingga hanya menampilkan 4 digit terakhir (contoh: ************0004).
 */
export function maskNik(nik: string): string {
  const digits = nik.replace(/\s+/g, '');
  if (!digits) return '----------------';
  if (digits.length <= 4) return digits;
  return '*'.repeat(digits.length - 4) + digits.slice(-4);
}

export function formatKoordinat(koordinat: { lat: number; lng: number }): string {
  return `${koordinat.lat.toFixed(6)}, ${koordinat.lng.toFixed(6)}`;
}

export function filterPermohonanList(
  items: Permohonan[],
  params: {
    search?: string;
    status?: StatusPermohonan | 'SEMUA';
  }
): Permohonan[] {
  const query = (params.search ?? '').trim().toLowerCase();
  const statusFilter = params.status ?? 'SEMUA';

  return items.filter((item) => {
    if (statusFilter !== 'SEMUA' && item.status !== statusFilter) {
      return false;
    }
    if (!query) return true;
    return (
      item.nomor.toLowerCase().includes(query) ||
      item.namaPemohon.toLowerCase().includes(query)
    );
  });
}
