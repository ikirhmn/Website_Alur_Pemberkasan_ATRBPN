import type { NotifikasiKategori, NotifikasiViewItem } from './types';

export type DeviceNotifPermission =
  | 'default'
  | 'granted'
  | 'denied'
  | 'unsupported';

export type DeviceNotifEffectiveState =
  | 'aktif'
  | 'nonaktif'
  | 'diblokir'
  | 'ios-install-required'
  | 'unsupported';

export interface DeviceNotifPreference {
  enabledByUser: boolean;
  deliveredIds: string[];
  updatedAt: string;
}

export interface DeviceNotificationPayload {
  title: string;
  body: string;
  tag: string;
  targetPath: string;
  requireInteraction: boolean;
}

const KATEGORI_PREFIX: Record<NotifikasiKategori, string> = {
  TUGAS_BARU: 'Tugas Ukur Baru',
  PERBAIKAN: 'Perlu Perbaikan',
  JADWAL: 'Jadwal Pengukuran',
  PEMBAYARAN: 'Tagihan Pembayaran',
  VERIFIKASI: 'Pemeriksaan Gambar',
  PENYERAHAN: 'Siap Diserahkan',
  PERINGATAN: 'Peringatan Berkas',
};

export function filterNewNotifItemsForDevice(
  items: readonly NotifikasiViewItem[],
  deliveredIds: readonly string[],
  limit = 3
): NotifikasiViewItem[] {
  const deliveredSet = new Set(deliveredIds);
  const unreadFresh = items.filter(
    (item) => !item.dibaca && !deliveredSet.has(item.id)
  );
  return unreadFresh.slice(0, Math.max(0, limit));
}

export function mergeDeliveredIds(
  existing: readonly string[],
  newlyDelivered: readonly string[],
  maxKeep = 100
): string[] {
  const merged = [...existing];
  const seen = new Set(merged);
  for (const id of newlyDelivered) {
    if (id && !seen.has(id)) {
      seen.add(id);
      merged.push(id);
    }
  }
  if (merged.length <= maxKeep) return merged;
  return merged.slice(merged.length - maxKeep);
}

export function buildDeviceNotificationPayload(
  item: NotifikasiViewItem
): DeviceNotificationPayload {
  const prefix = KATEGORI_PREFIX[item.kategori] ?? 'Info Layanan';
  return {
    title: `${prefix} · BPN Ukur`,
    body: `${item.judul}\n${item.pesan}`,
    tag: `bpn-ukur-${item.id}`,
    targetPath: item.targetPath || '/tugas-saya',
    requireInteraction: item.prioritas === 'tinggi',
  };
}

export function resolveDeviceNotifState(params: {
  supported: boolean;
  permission: DeviceNotifPermission;
  enabledByUser: boolean;
  isIOS: boolean;
  isStandalone: boolean;
}): DeviceNotifEffectiveState {
  if (params.isIOS && !params.isStandalone) {
    return 'ios-install-required';
  }
  if (!params.supported || params.permission === 'unsupported') {
    return 'unsupported';
  }
  if (params.permission === 'denied') {
    return 'diblokir';
  }
  if (params.permission === 'granted' && params.enabledByUser) {
    return 'aktif';
  }
  return 'nonaktif';
}
