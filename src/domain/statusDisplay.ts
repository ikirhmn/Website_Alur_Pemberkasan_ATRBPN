import type { Permohonan, PublicUser, StatusLog, StatusPermohonan, UserRole } from './types';

export type StatusBadgeColor =
  | 'gray'
  | 'red'
  | 'blue'
  | 'yellow'
  | 'purple'
  | 'green';

export interface StatusDisplayInfo {
  label: string;
  color: StatusBadgeColor;
}

export const STATUS_DISPLAY_MAP: Record<StatusPermohonan, StatusDisplayInfo> = {
  BERKAS_DITERIMA: { label: 'Berkas masuk', color: 'gray' },
  TIDAK_LENGKAP: { label: 'Berkas kurang, dikembalikan', color: 'red' },
  LENGKAP: { label: 'Menunggu jadwal / tagihan', color: 'blue' },
  JADWAL_DIPILIH: { label: 'Menunggu jadwal / tagihan', color: 'blue' },
  SPS_TERBIT: { label: 'Menunggu pembayaran', color: 'yellow' },
  MENUNGGU_BAYAR: { label: 'Menunggu pembayaran', color: 'yellow' },
  BATAL: { label: 'Dibatalkan', color: 'red' },
  LUNAS: { label: 'Siap diukur', color: 'blue' },
  SURAT_TUGAS_TERBIT: { label: 'Siap diukur', color: 'blue' },
  PENGUKURAN_BERHASIL: { label: 'Sedang diolah / diperiksa', color: 'purple' },
  PENGOLAHAN_DATA: { label: 'Sedang diolah / diperiksa', color: 'purple' },
  PENGUKURAN_GAGAL: { label: 'Ditutup', color: 'gray' },
  VERIFIKASI_GAGAL: { label: 'Ditutup', color: 'gray' },
  BERKAS_DITUTUP: { label: 'Ditutup', color: 'gray' },
  VERIFIKASI_LOLOS: { label: 'Hasil siap diserahkan', color: 'green' },
  KUTIPAN_PBT_DISERAHKAN: { label: 'Selesai', color: 'green' },
};

export function getStatusDisplay(status: StatusPermohonan): StatusDisplayInfo {
  return STATUS_DISPLAY_MAP[status];
}

export interface PlainStatusGroup {
  key: string;
  label: string;
  color: StatusBadgeColor;
  statuses: readonly StatusPermohonan[];
}

export const PLAIN_STATUS_GROUPS: readonly PlainStatusGroup[] = [
  {
    key: 'berkas_masuk',
    label: 'Berkas masuk',
    color: 'gray',
    statuses: ['BERKAS_DITERIMA'],
  },
  {
    key: 'berkas_kurang',
    label: 'Berkas kurang, dikembalikan',
    color: 'red',
    statuses: ['TIDAK_LENGKAP'],
  },
  {
    key: 'menunggu_jadwal_tagihan',
    label: 'Menunggu jadwal / tagihan',
    color: 'blue',
    statuses: ['LENGKAP', 'JADWAL_DIPILIH'],
  },
  {
    key: 'menunggu_pembayaran',
    label: 'Menunggu pembayaran',
    color: 'yellow',
    statuses: ['SPS_TERBIT', 'MENUNGGU_BAYAR'],
  },
  {
    key: 'siap_diukur',
    label: 'Siap diukur',
    color: 'blue',
    statuses: ['LUNAS', 'SURAT_TUGAS_TERBIT'],
  },
  {
    key: 'sedang_diolah_diperiksa',
    label: 'Sedang diolah / diperiksa',
    color: 'purple',
    statuses: ['PENGUKURAN_BERHASIL', 'PENGOLAHAN_DATA'],
  },
  {
    key: 'hasil_siap_diserahkan',
    label: 'Hasil siap diserahkan',
    color: 'green',
    statuses: ['VERIFIKASI_LOLOS'],
  },
  {
    key: 'selesai',
    label: 'Selesai',
    color: 'green',
    statuses: ['KUTIPAN_PBT_DISERAHKAN'],
  },
  {
    key: 'ditutup',
    label: 'Ditutup',
    color: 'gray',
    statuses: ['PENGUKURAN_GAGAL', 'VERIFIKASI_GAGAL', 'BERKAS_DITUTUP'],
  },
  {
    key: 'dibatalkan',
    label: 'Dibatalkan',
    color: 'red',
    statuses: ['BATAL'],
  },
];

export const ROLE_PLAIN_LABELS: Record<UserRole, string> = {
  LOKET: 'Petugas Loket',
  KASI: 'Kasi Survei & Pemetaan',
  PETUGAS_UKUR: 'Petugas Ukur',
  KJSB: 'Petugas KJSB',
  ADMIN: 'Admin',
};

export interface StepItem {
  number: number;
  label: string;
  state: 'done' | 'current' | 'pending';
}

export interface FailureBannerInfo {
  show: boolean;
  title: string;
  reason: string;
}

export interface StepperDetailState {
  steps: StepItem[];
  failureBanner: FailureBannerInfo | null;
}

const SEVEN_STEPS = [
  'Terima berkas',
  'Atur jadwal',
  'Tagihan',
  'Tunjuk petugas',
  'Ukur di lapangan',
  'Periksa gambar',
  'Serahkan hasil',
] as const;

export function getStepperState(
  permohonan: Permohonan,
  logs: StatusLog[] = []
): StepperDetailState {
  const st = permohonan.status;

  let currentStep: number | null = 1;
  let completedUpTo = 0;

  switch (st) {
    case 'BERKAS_DITERIMA':
    case 'TIDAK_LENGKAP':
      currentStep = 1;
      completedUpTo = 0;
      break;
    case 'LENGKAP':
      currentStep = 2;
      completedUpTo = 1;
      break;
    case 'JADWAL_DIPILIH':
    case 'SPS_TERBIT':
    case 'MENUNGGU_BAYAR':
      currentStep = 3;
      completedUpTo = 2;
      break;
    case 'LUNAS':
      currentStep = 4;
      completedUpTo = 3;
      break;
    case 'SURAT_TUGAS_TERBIT':
    case 'PENGUKURAN_BERHASIL':
      currentStep = 5;
      completedUpTo = 4;
      break;
    case 'PENGOLAHAN_DATA':
      currentStep = 6;
      completedUpTo = 5;
      break;
    case 'VERIFIKASI_LOLOS':
      currentStep = 7;
      completedUpTo = 6;
      break;
    case 'KUTIPAN_PBT_DISERAHKAN':
      currentStep = null;
      completedUpTo = 7;
      break;
    case 'BATAL':
      currentStep = null;
      completedUpTo = permohonan.sps ? 2 : permohonan.jadwal ? 1 : 0;
      break;
    case 'PENGUKURAN_GAGAL':
      currentStep = null;
      completedUpTo = 4;
      break;
    case 'VERIFIKASI_GAGAL':
      currentStep = null;
      completedUpTo = 5;
      break;
    case 'BERKAS_DITUTUP':
      currentStep = null;
      completedUpTo = permohonan.verifikasiKartir
        ? 5
        : permohonan.beritaAcaraLapangan
        ? 4
        : 6;
      break;
  }

  const steps: StepItem[] = SEVEN_STEPS.map((label, idx) => {
    const stepNum = idx + 1;
    const state: StepItem['state'] =
      stepNum <= completedUpTo
        ? 'done'
        : currentStep === stepNum
        ? 'current'
        : 'pending';
    return {
      number: stepNum,
      label,
      state,
    };
  });

  let failureBanner: FailureBannerInfo | null = null;
  if (
    st === 'BATAL' ||
    st === 'PENGUKURAN_GAGAL' ||
    st === 'VERIFIKASI_GAGAL' ||
    st === 'BERKAS_DITUTUP'
  ) {
    const latestFailureLog = logs.find(
      (l) =>
        l.keStatus === st ||
        l.keStatus === 'PENGUKURAN_GAGAL' ||
        l.keStatus === 'VERIFIKASI_GAGAL' ||
        l.keStatus === 'BERKAS_DITUTUP' ||
        l.keStatus === 'BATAL'
    );
    const reason =
      permohonan.penutupanBerkas?.catatan ||
      permohonan.penutupanBerkas?.alasan ||
      permohonan.verifikasiKartir?.catatan ||
      permohonan.beritaAcaraLapangan?.alasanGagal ||
      latestFailureLog?.catatan ||
      (st === 'BATAL'
        ? 'Permohonan dibatalkan.'
        : 'Berkas ditutup dan tidak dilanjutkan ke tahap berikutnya.');

    failureBanner = {
      show: true,
      title:
        st === 'BATAL'
          ? 'Permohonan Dibatalkan'
          : st === 'PENGUKURAN_GAGAL'
          ? 'Pengukuran Lapangan Gagal / Ditutup'
          : st === 'VERIFIKASI_GAGAL'
          ? 'Pemeriksaan Gambar Gagal / Ditutup'
          : 'Berkas Ditutup',
      reason,
    };
  }

  return { steps, failureBanner };
}

export interface DetailActionButton {
  label: string;
  targetPath: string;
}

export interface DetailSecondaryAction {
  id: string;
  label: string;
  targetPath?: string;
  statusTarget?: StatusPermohonan;
}

export interface DetailActionPlan {
  primaryAction: DetailActionButton | null;
  waitingText: string | null;
  secondaryActions: DetailSecondaryAction[];
}

export function getDetailPrimaryAction(
  permohonan: Permohonan,
  user: Pick<PublicUser, 'id' | 'role'>
): DetailActionPlan {
  const st = permohonan.status;
  const role = user.role;
  const isLoket = role === 'LOKET' || role === 'ADMIN';
  const isKasi = role === 'KASI' || role === 'ADMIN';
  const isAssignedPetugas =
    (role === 'PETUGAS_UKUR' &&
      permohonan.jenisPetugas === 'ASN' &&
      permohonan.petugasId === user.id) ||
    (role === 'KJSB' &&
      permohonan.jenisPetugas === 'KJSB' &&
      permohonan.petugasId === user.id);

  const secondaryActions: DetailSecondaryAction[] = [];
  if (isKasi && (st === 'PENGUKURAN_GAGAL' || st === 'VERIFIKASI_GAGAL' || st === 'VERIFIKASI_LOLOS')) {
    secondaryActions.push({
      id: 'tutup-berkas',
      label: 'Tutup berkas',
      targetPath: `/kasi/penutupan?id=${permohonan.id}`,
    });
  }
  if (
    isLoket &&
    (st === 'BERKAS_DITERIMA' ||
      st === 'TIDAK_LENGKAP' ||
      st === 'LENGKAP' ||
      st === 'JADWAL_DIPILIH' ||
      st === 'SPS_TERBIT' ||
      st === 'MENUNGGU_BAYAR' ||
      st === 'PENGUKURAN_GAGAL')
  ) {
    secondaryActions.push({
      id: 'batalkan',
      label: 'Batalkan berkas',
      statusTarget: 'BATAL',
    });
  }

  switch (st) {
    case 'BERKAS_DITERIMA':
    case 'TIDAK_LENGKAP':
      return isLoket
        ? {
            primaryAction: {
              label: 'Cek kelengkapan berkas',
              targetPath: `/loket/validasi?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'LENGKAP':
      return isLoket
        ? {
            primaryAction: {
              label: 'Atur jadwal ukur',
              targetPath: `/loket/penjadwalan?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'JADWAL_DIPILIH':
      return isLoket
        ? {
            primaryAction: {
              label:
                permohonan.jenisPetugas === 'KJSB'
                  ? 'Catat pembayaran'
                  : 'Terbitkan tagihan',
              targetPath: `/loket/sps?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'SPS_TERBIT':
    case 'MENUNGGU_BAYAR':
      return isLoket
        ? {
            primaryAction: {
              label: 'Catat pembayaran',
              targetPath: `/loket/sps?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'LUNAS':
      return isKasi
        ? {
            primaryAction: {
              label: 'Tunjuk petugas ukur',
              targetPath: `/kasi/penugasan?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Kasi Survei & Pemetaan',
            secondaryActions,
          };

    case 'SURAT_TUGAS_TERBIT':
    case 'PENGUKURAN_BERHASIL':
      if (isAssignedPetugas) {
        return {
          primaryAction: {
            label: 'Isi berita acara',
            targetPath: `/tugas-saya?id=${permohonan.id}`,
          },
          waitingText: null,
          secondaryActions,
        };
      }
      return {
        primaryAction: null,
        waitingText:
          permohonan.jenisPetugas === 'KJSB'
            ? 'Menunggu Petugas KJSB'
            : 'Menunggu Petugas Ukur',
        secondaryActions,
      };

    case 'PENGOLAHAN_DATA':
      if (permohonan.perluPerbaikanPemetaan) {
        if (isAssignedPetugas) {
          return {
            primaryAction: {
              label: 'Isi berita acara',
              targetPath: `/tugas-saya?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          };
        }
        return {
          primaryAction: null,
          waitingText:
            permohonan.jenisPetugas === 'KJSB'
              ? 'Menunggu Petugas KJSB'
              : 'Menunggu Petugas Ukur',
          secondaryActions,
        };
      }
      return isKasi
        ? {
            primaryAction: {
              label: 'Periksa gambar',
              targetPath: `/verifikasi?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Kasi Survei & Pemetaan',
            secondaryActions,
          };

    case 'VERIFIKASI_LOLOS':
      return isLoket
        ? {
            primaryAction: {
              label: 'Serahkan hasil ke pemohon',
              targetPath: `/penyerahan-pbt?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'BERKAS_DITUTUP':
      return isLoket
        ? {
            primaryAction: {
              label: 'Serahkan hasil ke pemohon',
              targetPath: `/penyerahan-pbt?id=${permohonan.id}`,
            },
            waitingText: null,
            secondaryActions,
          }
        : {
            primaryAction: null,
            waitingText: 'Menunggu Petugas Loket',
            secondaryActions,
          };

    case 'PENGUKURAN_GAGAL':
    case 'VERIFIKASI_GAGAL':
      if (isKasi) {
        return {
          primaryAction: {
            label: 'Tunjuk petugas ukur',
            targetPath: `/kasi/penugasan?id=${permohonan.id}`,
          },
          waitingText: null,
          secondaryActions,
        };
      }
      if (isLoket && st === 'PENGUKURAN_GAGAL') {
        return {
          primaryAction: {
            label: 'Atur jadwal ukur',
            targetPath: `/loket/penjadwalan?id=${permohonan.id}`,
          },
          waitingText: null,
          secondaryActions,
        };
      }
      return {
        primaryAction: null,
        waitingText: 'Menunggu Kasi Survei & Pemetaan',
        secondaryActions,
      };

    case 'KUTIPAN_PBT_DISERAHKAN':
      return {
        primaryAction: null,
        waitingText: 'Permohonan selesai',
        secondaryActions,
      };

    case 'BATAL':
      return {
        primaryAction: null,
        waitingText: 'Permohonan dibatalkan',
        secondaryActions,
      };
  }
}

export interface TugasSayaCard {
  id: string;
  title: string;
  count: number;
  countLabel: string;
  actionLabel: string;
  targetPath: string;
  items: Permohonan[];
}

export interface TugasSayaSummary {
  cards: TugasSayaCard[];
  actionableItems: Permohonan[];
}

export function getTugasSayaForRole(
  permohonanList: Permohonan[],
  user: Pick<PublicUser, 'id' | 'role'>
): TugasSayaSummary {
  const byId = new Map<string, Permohonan>();
  const addItems = (items: Permohonan[]) => {
    for (const item of items) {
      byId.set(item.id, item);
    }
  };

  if (user.role === 'LOKET') {
    const belumDicek = permohonanList.filter(
      (p) => p.status === 'BERKAS_DITERIMA' || p.status === 'TIDAK_LENGKAP'
    );
    const perluJadwal = permohonanList.filter((p) => p.status === 'LENGKAP');
    const perluTagihan = permohonanList.filter((p) => p.status === 'JADWAL_DIPILIH');
    const menungguBayar = permohonanList.filter(
      (p) => p.status === 'SPS_TERBIT' || p.status === 'MENUNGGU_BAYAR'
    );
    const siapSerah = permohonanList.filter(
      (p) => p.status === 'VERIFIKASI_LOLOS' || p.status === 'BERKAS_DITUTUP'
    );

    addItems([
      ...belumDicek,
      ...perluJadwal,
      ...perluTagihan,
      ...menungguBayar,
      ...siapSerah,
    ]);

    return {
      cards: [
        {
          id: 'belum-dicek',
          title: 'Berkas baru belum dicek',
          count: belumDicek.length,
          countLabel: `${belumDicek.length} berkas belum dicek kelengkapannya`,
          actionLabel: 'Cek kelengkapan berkas',
          targetPath: '/loket/validasi',
          items: belumDicek,
        },
        {
          id: 'perlu-jadwal',
          title: 'Berkas perlu dijadwalkan',
          count: perluJadwal.length,
          countLabel: `${perluJadwal.length} berkas perlu diatur jadwal ukur`,
          actionLabel: 'Atur jadwal ukur',
          targetPath: '/loket/penjadwalan',
          items: perluJadwal,
        },
        {
          id: 'perlu-tagihan',
          title: 'Berkas perlu tagihan',
          count: perluTagihan.length,
          countLabel: `${perluTagihan.length} berkas menunggu penerbitan tagihan`,
          actionLabel: 'Terbitkan tagihan',
          targetPath: '/loket/sps',
          items: perluTagihan,
        },
        {
          id: 'menunggu-bayar',
          title: 'Menunggu pembayaran',
          count: menungguBayar.length,
          countLabel: `${menungguBayar.length} berkas menunggu pembayaran`,
          actionLabel: 'Catat pembayaran',
          targetPath: '/loket/sps',
          items: menungguBayar,
        },
        {
          id: 'siap-serah',
          title: 'Hasil siap diserahkan',
          count: siapSerah.length,
          countLabel: `${siapSerah.length} hasil siap diserahkan ke pemohon`,
          actionLabel: 'Serahkan hasil ke pemohon',
          targetPath: '/penyerahan-pbt',
          items: siapSerah,
        },
      ],
      actionableItems: [...byId.values()],
    };
  }

  if (user.role === 'KASI') {
    const belumAdaPetugas = permohonanList.filter((p) => p.status === 'LUNAS');
    const gambarMenungguDiperiksa = permohonanList.filter(
      (p) => p.status === 'PENGOLAHAN_DATA' && !p.perluPerbaikanPemetaan
    );
    const perluDitutup = permohonanList.filter(
      (p) => p.status === 'PENGUKURAN_GAGAL' || p.status === 'VERIFIKASI_GAGAL'
    );

    addItems([...belumAdaPetugas, ...gambarMenungguDiperiksa, ...perluDitutup]);

    return {
      cards: [
        {
          id: 'belum-ada-petugas',
          title: 'Sudah lunas, belum ada petugas',
          count: belumAdaPetugas.length,
          countLabel: `${belumAdaPetugas.length} berkas menunggu penunjukan petugas`,
          actionLabel: 'Tunjuk petugas ukur',
          targetPath: '/kasi/penugasan',
          items: belumAdaPetugas,
        },
        {
          id: 'periksa-gambar',
          title: 'Gambar menunggu diperiksa',
          count: gambarMenungguDiperiksa.length,
          countLabel: `${gambarMenungguDiperiksa.length} berkas menunggu diperiksa`,
          actionLabel: 'Periksa gambar',
          targetPath: '/verifikasi',
          items: gambarMenungguDiperiksa,
        },
        {
          id: 'perlu-ditutup',
          title: 'Berkas perlu ditutup',
          count: perluDitutup.length,
          countLabel: `${perluDitutup.length} berkas perlu ditutup`,
          actionLabel: 'Buka penutupan berkas',
          targetPath: '/kasi/penutupan',
          items: perluDitutup,
        },
      ],
      actionableItems: [...byId.values()],
    };
  }

  if (user.role === 'PETUGAS_UKUR' || user.role === 'KJSB') {
    const tugasUkur = permohonanList.filter(
      (p) =>
        p.status === 'SURAT_TUGAS_TERBIT' || p.status === 'PENGUKURAN_BERHASIL'
    );
    const gambarPerluDiperbaiki = permohonanList.filter(
      (p) =>
        p.status === 'VERIFIKASI_GAGAL' ||
        (p.status === 'PENGOLAHAN_DATA' && p.perluPerbaikanPemetaan === true)
    );

    addItems([...tugasUkur, ...gambarPerluDiperbaiki]);

    return {
      cards: [
        {
          id: 'tugas-ukur-saya',
          title: 'Tugas ukur milik Anda',
          count: tugasUkur.length,
          countLabel: `${tugasUkur.length} tugas pengukuran lapangan`,
          actionLabel: 'Isi berita acara',
          targetPath: '/tugas-saya',
          items: tugasUkur,
        },
        {
          id: 'perbaiki-gambar',
          title: 'Gambar perlu diperbaiki',
          count: gambarPerluDiperbaiki.length,
          countLabel: `${gambarPerluDiperbaiki.length} gambar perlu diperbaiki`,
          actionLabel: 'Perbaiki gambar',
          targetPath: '/tugas-saya',
          items: gambarPerluDiperbaiki,
        },
      ],
      actionableItems: [...byId.values()],
    };
  }

  // ADMIN
  const tugasLoket = permohonanList.filter((p) =>
    [
      'BERKAS_DITERIMA',
      'TIDAK_LENGKAP',
      'LENGKAP',
      'JADWAL_DIPILIH',
      'SPS_TERBIT',
      'MENUNGGU_BAYAR',
      'VERIFIKASI_LOLOS',
      'BERKAS_DITUTUP',
    ].includes(p.status)
  );
  const tugasKasi = permohonanList.filter(
    (p) =>
      p.status === 'LUNAS' ||
      p.status === 'PENGUKURAN_GAGAL' ||
      p.status === 'VERIFIKASI_GAGAL' ||
      (p.status === 'PENGOLAHAN_DATA' && !p.perluPerbaikanPemetaan)
  );
  const tugasLapangan = permohonanList.filter(
    (p) =>
      p.status === 'SURAT_TUGAS_TERBIT' ||
      p.status === 'PENGUKURAN_BERHASIL' ||
      (p.status === 'PENGOLAHAN_DATA' && p.perluPerbaikanPemetaan === true)
  );

  addItems([...tugasLoket, ...tugasKasi, ...tugasLapangan]);

  return {
    cards: [
      {
        id: 'admin-loket',
        title: 'Antrean petugas loket',
        count: tugasLoket.length,
        countLabel: `${tugasLoket.length} berkas di loket`,
        actionLabel: 'Buka semua berkas',
        targetPath: '/permohonan',
        items: tugasLoket,
      },
      {
        id: 'admin-kasi',
        title: 'Menunggu tindakan Kasi',
        count: tugasKasi.length,
        countLabel: `${tugasKasi.length} berkas menunggu Kasi`,
        actionLabel: 'Buka ringkasan Kasi',
        targetPath: '/kasi',
        items: tugasKasi,
      },
      {
        id: 'admin-lapangan',
        title: 'Sedang dikerjakan petugas ukur',
        count: tugasLapangan.length,
        countLabel: `${tugasLapangan.length} berkas di lapangan`,
        actionLabel: 'Lihat jadwal ukur',
        targetPath: '/kasi/jadwal',
        items: tugasLapangan,
      },
    ],
    actionableItems: [...byId.values()],
  };
}
