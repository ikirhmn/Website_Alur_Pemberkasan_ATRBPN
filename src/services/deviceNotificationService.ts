import {
  buildDeviceNotificationPayload,
  filterNewNotifItemsForDevice,
  mergeDeliveredIds,
  resolveDeviceNotifState,
  type DeviceNotifEffectiveState,
  type DeviceNotifPermission,
  type DeviceNotifPreference,
  type DeviceNotificationPayload,
} from '../domain/deviceNotif';
import type { NotifikasiViewItem } from '../domain/types';

const PREF_STORAGE_PREFIX = 'bpn_device_notif_v1_';

function prefKey(userId: string): string {
  return `${PREF_STORAGE_PREFIX}${userId}`;
}

export function isIOSDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent.toLowerCase();
  const isTouchMac =
    ua.includes('macintosh') &&
    typeof window.navigator.maxTouchPoints === 'number' &&
    window.navigator.maxTouchPoints > 1;
  return /iphone|ipad|ipod/.test(ua) || isTouchMac;
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isDeviceNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getDeviceNotificationPermission(): DeviceNotifPermission {
  if (!isDeviceNotificationSupported()) return 'unsupported';
  return window.Notification.permission as DeviceNotifPermission;
}

export function readDeviceNotifPreference(userId: string): DeviceNotifPreference {
  if (typeof window === 'undefined' || !userId) {
    return {
      enabledByUser: false,
      deliveredIds: [],
      updatedAt: new Date(0).toISOString(),
    };
  }
  try {
    const raw = window.localStorage.getItem(prefKey(userId));
    if (!raw) {
      return {
        enabledByUser: false,
        deliveredIds: [],
        updatedAt: new Date(0).toISOString(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<DeviceNotifPreference>;
    return {
      enabledByUser: Boolean(parsed.enabledByUser),
      deliveredIds: Array.isArray(parsed.deliveredIds)
        ? parsed.deliveredIds.filter((x): x is string => typeof x === 'string')
        : [],
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return {
      enabledByUser: false,
      deliveredIds: [],
      updatedAt: new Date(0).toISOString(),
    };
  }
}

export function writeDeviceNotifPreference(
  userId: string,
  pref: DeviceNotifPreference
): void {
  if (typeof window === 'undefined' || !userId) return;
  try {
    window.localStorage.setItem(prefKey(userId), JSON.stringify(pref));
  } catch {
    // Abaikan kuota storage penuh
  }
}

export function getEffectiveDeviceNotifState(
  userId: string
): DeviceNotifEffectiveState {
  const pref = readDeviceNotifPreference(userId);
  return resolveDeviceNotifState({
    supported: isDeviceNotificationSupported(),
    permission: getDeviceNotificationPermission(),
    enabledByUser: pref.enabledByUser,
    isIOS: isIOSDevice(),
    isStandalone: isStandalonePwa(),
  });
}

async function getActiveSwRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 1200)),
    ]);
    return reg;
  } catch {
    return null;
  }
}

export async function showSystemNotification(
  payload: DeviceNotificationPayload,
  onNavigate?: (path: string) => void
): Promise<boolean> {
  if (!isDeviceNotificationSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;

  const reg = await getActiveSwRegistration();
  if (reg && 'showNotification' in reg) {
    try {
      await reg.showNotification(payload.title, {
        body: payload.body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: payload.tag,
        requireInteraction: payload.requireInteraction,
        data: { targetPath: payload.targetPath },
      });
      return true;
    } catch {
      // Lanjut ke fallback window.Notification jika SW gagal
    }
  }

  try {
    const notif = new window.Notification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      tag: payload.tag,
    });
    notif.onclick = () => {
      try {
        window.focus();
      } catch {
        // abaikan
      }
      if (onNavigate) {
        onNavigate(payload.targetPath);
      } else {
        window.location.hash = `#${payload.targetPath}`;
      }
      notif.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function requestAndEnableDeviceNotifications(
  userId: string,
  currentItems: readonly NotifikasiViewItem[] = [],
  onNavigate?: (path: string) => void
): Promise<{
  state: DeviceNotifEffectiveState;
  message: string;
}> {
  if (isIOSDevice() && !isStandalonePwa()) {
    return {
      state: 'ios-install-required',
      message:
        'Di iPhone/iPad, pasang aplikasi ke Layar Utama terlebih dahulu (tekan Bagikan -> Tambahkan ke Layar Utama), lalu buka dari ikon aplikasi untuk mengaktifkan notifikasi HP.',
    };
  }

  if (!isDeviceNotificationSupported()) {
    return {
      state: 'unsupported',
      message:
        'Browser di perangkat ini belum mendukung notifikasi sistem. Gunakan Chrome/Edge terbaru atau pasang aplikasi ke Layar Utama.',
    };
  }

  let permission = getDeviceNotificationPermission();
  if (permission === 'default') {
    permission = (await window.Notification.requestPermission()) as DeviceNotifPermission;
  }

  if (permission === 'denied') {
    writeDeviceNotifPreference(userId, {
      ...readDeviceNotifPreference(userId),
      enabledByUser: false,
      updatedAt: new Date().toISOString(),
    });
    return {
      state: 'diblokir',
      message:
        'Izin notifikasi diblokir oleh browser. Ketuk ikon gembok di bilah alamat situs lalu ubah Notifikasi ke "Izinkan".',
    };
  }

  if (permission !== 'granted') {
    return {
      state: 'nonaktif',
      message: 'Izin notifikasi belum disetujui.',
    };
  }

  // Tandai notifikasi yang sudah ada saat ini agar tidak membanjiri layar HP sekaligus,
  // lalu kirim 1 notifikasi konfirmasi bahwa notif HP sudah aktif.
  const prev = readDeviceNotifPreference(userId);
  const existingUnreadIds = currentItems.map((i) => i.id);
  writeDeviceNotifPreference(userId, {
    enabledByUser: true,
    deliveredIds: mergeDeliveredIds(prev.deliveredIds, existingUnreadIds),
    updatedAt: new Date().toISOString(),
  });

  await showSystemNotification(
    {
      title: 'Notifikasi HP Aktif · BPN Ukur',
      body: 'Siap menerima pemberitahuan tugas ukur baru dan jadwal lapangan di perangkat ini.',
      tag: 'bpn-ukur-enabled',
      targetPath: '/tugas-saya',
      requireInteraction: false,
    },
    onNavigate
  );

  return {
    state: 'aktif',
    message:
      'Notifikasi HP berhasil diaktifkan. Tugas baru akan langsung muncul sebagai pemberitahuan perangkat.',
  };
}

export function disableDeviceNotifications(userId: string): DeviceNotifEffectiveState {
  const prev = readDeviceNotifPreference(userId);
  writeDeviceNotifPreference(userId, {
    ...prev,
    enabledByUser: false,
    updatedAt: new Date().toISOString(),
  });
  return getEffectiveDeviceNotifState(userId);
}

export async function sendTestDeviceNotification(
  onNavigate?: (path: string) => void
): Promise<boolean> {
  return showSystemNotification(
    {
      title: 'Tes Notifikasi · BPN Ukur',
      body: 'Notifikasi HP berfungsi normal. Saat mendapat surat tugas ukur baru, pemberitahuan akan tampil seperti ini.',
      tag: `bpn-ukur-test-${Date.now()}`,
      targetPath: '/tugas-saya',
      requireInteraction: false,
    },
    onNavigate
  );
}

export async function deliverPendingDeviceNotifications(
  userId: string,
  items: readonly NotifikasiViewItem[],
  onNavigate?: (path: string) => void
): Promise<number> {
  if (getEffectiveDeviceNotifState(userId) !== 'aktif') return 0;

  const pref = readDeviceNotifPreference(userId);
  const fresh = filterNewNotifItemsForDevice(items, pref.deliveredIds, 3);
  if (fresh.length === 0) return 0;

  const sentIds: string[] = [];
  for (const item of fresh) {
    const ok = await showSystemNotification(
      buildDeviceNotificationPayload(item),
      onNavigate
    );
    if (ok) sentIds.push(item.id);
  }

  if (sentIds.length > 0) {
    writeDeviceNotifPreference(userId, {
      ...pref,
      deliveredIds: mergeDeliveredIds(pref.deliveredIds, sentIds),
      updatedAt: new Date().toISOString(),
    });
  }

  return sentIds.length;
}
