import type { StatusPermohonan, UserRole } from '../domain/types';

export type AppRouteKey =
  | 'beranda'
  | 'permohonan'
  | 'permohonan-detail'
  | 'lacak-permohonan'
  | 'loket-dashboard'
  | 'loket-permohonan-baru'
  | 'loket-validasi'
  | 'loket-penjadwalan'
  | 'loket-sps'
  | 'penyerahan-pbt'
  | 'kasi-dashboard'
  | 'kasi-penugasan'
  | 'kasi-jadwal'
  | 'verifikasi'
  | 'kasi-penutupan'
  | 'kasi-scoring'
  | 'kasi-laporan'
  | 'tugas-saya'
  | 'log-aktivitas'
  | 'admin-pengguna'
  | 'tv-live'
  | 'lacak-publik';

export interface NavItemConfig {
  key: AppRouteKey;
  path: string;
  label: string;
  description: string;
  allowedRoles: readonly UserRole[];
  section?:
    | 'Utama'
    | 'Layanan Loket'
    | 'Seksi Survei'
    | 'Pengukuran'
    | 'Pengaturan';
  filterStatuses?: readonly StatusPermohonan[];
}

export const SIDEBAR_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    key: 'tugas-saya',
    path: '/tugas-saya',
    label: 'Tugas saya',
    description: 'Berkas yang menunggu tindakan dari Anda saat ini',
    allowedRoles: ['LOKET', 'KASI', 'PETUGAS_UKUR', 'KJSB', 'ADMIN'],
    section: 'Utama',
  },
  {
    key: 'permohonan',
    path: '/permohonan',
    label: 'Semua berkas',
    description: 'Daftar seluruh permohonan pengukuran sesuai akses Anda',
    allowedRoles: ['LOKET', 'KASI', 'PETUGAS_UKUR', 'KJSB', 'ADMIN'],
    section: 'Utama',
  },
  {
    key: 'lacak-permohonan',
    path: '/lacak',
    label: 'Lacak berkas',
    description: 'Riwayat perjalanan berkas dari awal hingga selesai',
    allowedRoles: ['LOKET', 'KASI', 'PETUGAS_UKUR', 'KJSB', 'ADMIN'],
    section: 'Utama',
  },
  {
    key: 'loket-dashboard',
    path: '/loket',
    label: 'Ringkasan loket',
    description: 'Rekap jumlah berkas dan antrean loket',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
  },
  {
    key: 'loket-permohonan-baru',
    path: '/loket/permohonan-baru',
    label: 'Permohonan baru',
    description: 'Input data pemohon, lokasi bidang, dan scan berkas fisik',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
  },
  {
    key: 'loket-validasi',
    path: '/loket/validasi',
    label: 'Cek kelengkapan',
    description: 'Pemeriksaan kelengkapan syarat dokumen pemohon',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
  },
  {
    key: 'loket-penjadwalan',
    path: '/loket/penjadwalan',
    label: 'Atur jadwal ukur',
    description: 'Pilih tanggal hari kerja dan jenis petugas ukur',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
  },
  {
    key: 'loket-sps',
    path: '/loket/sps',
    label: 'Tagihan & bayar',
    description: 'Terbitkan tagihan biaya ukur dan catat pembayaran',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
  },
  {
    key: 'penyerahan-pbt',
    path: '/penyerahan-pbt',
    label: 'Serahkan hasil',
    description: 'Unggah peta bidang tanah dan serahkan hasil ke pemohon',
    allowedRoles: ['LOKET', 'ADMIN'],
    section: 'Layanan Loket',
    filterStatuses: ['VERIFIKASI_LOLOS', 'BERKAS_DITUTUP', 'KUTIPAN_PBT_DISERAHKAN'],
  },
  {
    key: 'kasi-dashboard',
    path: '/kasi',
    label: 'Ringkasan seksi',
    description: 'Rekap jadwal ukur, tunggakan, dan statistik berkas',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
  },
  {
    key: 'kasi-penugasan',
    path: '/kasi/penugasan',
    label: 'Tunjuk petugas',
    description: 'Penunjukan petugas ukur dan penerbitan surat tugas',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
  },
  {
    key: 'kasi-jadwal',
    path: '/kasi/jadwal',
    label: 'Jadwal ukur',
    description: 'Kalender mingguan jadwal petugas ukur',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
  },
  {
    key: 'verifikasi',
    path: '/verifikasi',
    label: 'Periksa gambar',
    description: 'Pemeriksaan gambar hasil pengukuran dari petugas',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
    filterStatuses: ['PENGOLAHAN_DATA', 'VERIFIKASI_LOLOS', 'VERIFIKASI_GAGAL'],
  },
  {
    key: 'kasi-penutupan',
    path: '/kasi/penutupan',
    label: 'Penutupan berkas',
    description: 'Berita acara penutupan berkas yang tidak dapat dilanjutkan',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
    filterStatuses: ['PENGUKURAN_GAGAL', 'VERIFIKASI_GAGAL', 'BERKAS_DITUTUP'],
  },
  {
    key: 'kasi-scoring',
    path: '/kasi/scoring',
    label: 'Nilai petugas',
    description: 'Penilaian kinerja ketepatan waktu petugas ukur',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
  },
  {
    key: 'kasi-laporan',
    path: '/kasi/laporan',
    label: 'Laporan',
    description: 'Rekap bulanan, daftar tunggakan, dan ekspor CSV',
    allowedRoles: ['KASI', 'ADMIN'],
    section: 'Seksi Survei',
  },
  {
    key: 'admin-pengguna',
    path: '/admin/pengguna',
    label: 'Kelola pengguna',
    description: 'Pengelolaan akun staf, alat ukur, dan metode ukur',
    allowedRoles: ['ADMIN'],
    section: 'Pengaturan',
  },
  {
    key: 'log-aktivitas',
    path: '/log-aktivitas',
    label: 'Log aktivitas',
    description: 'Catatan riwayat perubahan dan aktivitas pengguna',
    allowedRoles: ['ADMIN'],
    section: 'Pengaturan',
  },
  {
    key: 'tv-live',
    path: '/tv-live',
    label: 'TV Live Kantor',
    description: 'Layar pemantauan langsung alur berkas untuk TV utama kantor',
    allowedRoles: ['LOKET', 'KASI', 'PETUGAS_UKUR', 'KJSB', 'ADMIN'],
    section: 'Utama',
  },
  {
    key: 'lacak-publik',
    path: '/lacak-publik',
    label: 'Cek Status Berkas',
    description: 'Halaman pelacakan status permohonan untuk pemohon tanpa login',
    allowedRoles: ['LOKET', 'KASI', 'PETUGAS_UKUR', 'KJSB', 'ADMIN'],
    section: 'Utama',
  },
];

const SIDEBAR_KEYS_BY_ROLE: Record<UserRole, readonly AppRouteKey[]> = {
  LOKET: [
    'tugas-saya',
    'permohonan',
    'loket-permohonan-baru',
    'loket-sps',
    'penyerahan-pbt',
  ],
  KASI: [
    'tugas-saya',
    'permohonan',
    'kasi-penugasan',
    'verifikasi',
    'kasi-laporan',
  ],
  PETUGAS_UKUR: ['tugas-saya', 'permohonan', 'lacak-permohonan'],
  KJSB: ['tugas-saya', 'permohonan', 'lacak-permohonan'],
  ADMIN: [
    'tugas-saya',
    'permohonan',
    'admin-pengguna',
    'log-aktivitas',
    'kasi-dashboard',
  ],
};

export function getMenuForRole(role: UserRole): NavItemConfig[] {
  const keys = SIDEBAR_KEYS_BY_ROLE[role];
  return keys
    .map((key) => SIDEBAR_NAV_ITEMS.find((item) => item.key === key))
    .filter((item): item is NavItemConfig => Boolean(item));
}

export interface ParsedRoute {
  key: AppRouteKey;
  path: string;
  permohonanId?: string;
  nomor?: string;
}

export function parseHashRoute(rawHash: string): ParsedRoute {
  const cleaned = rawHash.replace(/^#/, '').trim();
  const [rawPathPart, rawQueryPart] = cleaned.split('?');
  const normalized = (rawPathPart ?? '').startsWith('/')
    ? rawPathPart
    : `/${rawPathPart ?? ''}`;

  let queryId: string | undefined;
  let queryNomor: string | undefined;
  if (rawQueryPart) {
    const params = new URLSearchParams(rawQueryPart);
    const idParam = params.get('id')?.trim();
    if (idParam) queryId = idParam;
    const nomorParam = params.get('nomor')?.trim();
    if (nomorParam) queryNomor = nomorParam;
  }

  if (normalized === '/lacak-publik' || normalized === '/cek-berkas') {
    return {
      key: 'lacak-publik',
      path: '/lacak-publik',
      permohonanId: queryId,
      nomor: queryNomor,
    };
  }

  if (
    normalized === '/' ||
    normalized === '' ||
    normalized === '/beranda' ||
    normalized === '/tugas-saya'
  ) {
    return { key: 'tugas-saya', path: '/tugas-saya', permohonanId: queryId };
  }

  if (normalized === '/validasi-loket') {
    return {
      key: 'loket-validasi',
      path: '/loket/validasi',
      permohonanId: queryId,
    };
  }

  if (normalized === '/penugasan') {
    return {
      key: 'kasi-penugasan',
      path: '/kasi/penugasan',
      permohonanId: queryId,
    };
  }

  if (normalized.startsWith('/permohonan/')) {
    const id = decodeURIComponent(
      normalized.slice('/permohonan/'.length).split('/')[0] ?? ''
    );
    if (id) {
      return {
        key: 'permohonan-detail',
        path: `/permohonan/${id}`,
        permohonanId: id,
      };
    }
  }

  const matched = SIDEBAR_NAV_ITEMS.find((item) => item.path === normalized);
  if (matched) {
    return {
      key: matched.key,
      path: matched.path,
      permohonanId: queryId,
    };
  }

  return { key: 'tugas-saya', path: '/tugas-saya' };
}

export interface RouteGuardResult {
  allowed: boolean;
  route: ParsedRoute;
  redirectedFrom?: string;
}

export function resolveRouteForRole(
  rawHash: string,
  role: UserRole
): RouteGuardResult {
  const parsed = parseHashRoute(rawHash);
  if (parsed.key === 'permohonan-detail') {
    return { allowed: true, route: parsed };
  }

  const navItem = SIDEBAR_NAV_ITEMS.find((item) => item.key === parsed.key);
  if (!navItem || !navItem.allowedRoles.includes(role)) {
    return {
      allowed: false,
      route: { key: 'tugas-saya', path: '/tugas-saya' },
      redirectedFrom: parsed.path,
    };
  }

  return { allowed: true, route: parsed };
}
