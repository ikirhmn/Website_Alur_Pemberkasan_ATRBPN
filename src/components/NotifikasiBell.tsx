import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Receipt,
  Smartphone,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { DeviceNotifEffectiveState } from '../domain/deviceNotif';
import { formatRelativeTimeId } from '../domain/notifikasi';
import type { NotifikasiKategori, NotifikasiViewItem } from '../domain/types';

interface NotifikasiBellProps {
  items: NotifikasiViewItem[];
  deviceNotifState?: DeviceNotifEffectiveState;
  deviceNotifFeedback?: string | null;
  onEnableDeviceNotif?: () => void;
  onDisableDeviceNotif?: () => void;
  onTestDeviceNotif?: () => void;
  onSelectItem: (item: NotifikasiViewItem) => void;
  onMarkAllRead: () => void;
}

const KATEGORI_LABEL: Record<NotifikasiKategori, string> = {
  TUGAS_BARU: 'Tugas baru',
  PERBAIKAN: 'Perlu tindak lanjut',
  JADWAL: 'Jadwal ukur',
  PEMBAYARAN: 'Pembayaran',
  VERIFIKASI: 'Pemeriksaan gambar',
  PENYERAHAN: 'Siap diserahkan',
  PERINGATAN: 'Peringatan',
};

function getKategoriIcon(kategori: NotifikasiKategori, prioritas: string) {
  const baseCls = 'w-4 h-4 shrink-0 mt-0.5';
  if (prioritas === 'tinggi' && kategori === 'PERINGATAN') {
    return <AlertTriangle className={`${baseCls} text-red-700`} aria-hidden="true" />;
  }
  switch (kategori) {
    case 'TUGAS_BARU':
      return <Sparkles className={`${baseCls} text-blue-700`} aria-hidden="true" />;
    case 'PERBAIKAN':
      return <Wrench className={`${baseCls} text-amber-700`} aria-hidden="true" />;
    case 'JADWAL':
      return <CalendarClock className={`${baseCls} text-blue-700`} aria-hidden="true" />;
    case 'PEMBAYARAN':
      return <Receipt className={`${baseCls} text-amber-700`} aria-hidden="true" />;
    case 'VERIFIKASI':
      return <ClipboardCheck className={`${baseCls} text-purple-700`} aria-hidden="true" />;
    case 'PENYERAHAN':
      return <FileCheck2 className={`${baseCls} text-emerald-700`} aria-hidden="true" />;
    case 'PERINGATAN':
      return <AlertTriangle className={`${baseCls} text-red-700`} aria-hidden="true" />;
  }
}

export function NotifikasiBell({
  items,
  deviceNotifState = 'nonaktif',
  deviceNotifFeedback,
  onEnableDeviceNotif,
  onDisableDeviceNotif,
  onTestDeviceNotif,
  onSelectItem,
  onMarkAllRead,
}: NotifikasiBellProps) {
  const [open, setOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<'semua' | 'belum'>('semua');
  const containerRef = useRef<HTMLDivElement>(null);

  const unreadCount = items.filter((i) => !i.dibaca).length;
  const hasUrgentUnread = items.some(
    (i) => !i.dibaca && i.prioritas === 'tinggi'
  );

  const visibleItems =
    filterMode === 'belum' ? items.filter((i) => !i.dibaca) : items;

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function handleItemClick(item: NotifikasiViewItem) {
    setOpen(false);
    onSelectItem(item);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `Notifikasi (${unreadCount} belum dibaca)`
            : 'Notifikasi'
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        className="relative inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
      >
        <Bell className="w-5 h-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            className={`absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full text-xs font-bold font-mono tabular-nums text-white flex items-center justify-center border-2 border-white ${
              hasUrgentUnread ? 'bg-red-600' : 'bg-blue-800'
            }`}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Pusat notifikasi"
          className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-[4.25rem] sm:top-full sm:mt-2 sm:w-[400px] max-h-[75vh] flex flex-col bg-white border border-slate-200 shadow-xl rounded-xl overflow-hidden z-50"
        >
          <div className="px-4 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Notifikasi</h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {unreadCount > 0
                  ? `${unreadCount} pemberitahuan belum dibaca`
                  : 'Semua pemberitahuan sudah dibaca'}
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-800 hover:bg-blue-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tandai semua dibaca</span>
              </button>
            )}
          </div>

          {onEnableDeviceNotif && (
            <div className="px-4 py-2.5 bg-blue-50/70 border-b border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 min-w-0">
                  {deviceNotifState === 'aktif' ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Smartphone
                      className="w-4 h-4 text-blue-800 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span className="text-xs font-semibold text-slate-800 leading-snug">
                    {deviceNotifState === 'aktif' && 'Notifikasi HP aktif'}
                    {deviceNotifState === 'nonaktif' &&
                      'Aktifkan notif ke HP / perangkat'}
                    {deviceNotifState === 'diblokir' &&
                      'Izin notif diblokir browser'}
                    {deviceNotifState === 'ios-install-required' &&
                      'Pasang ke Layar Utama untuk notif iPhone'}
                    {deviceNotifState === 'unsupported' &&
                      'Notifikasi perangkat tidak didukung'}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {deviceNotifState === 'nonaktif' && (
                    <button
                      type="button"
                      onClick={onEnableDeviceNotif}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-blue-800 hover:bg-blue-900 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                    >
                      <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Aktifkan</span>
                    </button>
                  )}
                  {deviceNotifState === 'aktif' && (
                    <>
                      {onTestDeviceNotif && (
                        <button
                          type="button"
                          onClick={onTestDeviceNotif}
                          className="px-2.5 py-1.5 rounded-md bg-white hover:bg-slate-100 border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
                        >
                          Tes notif
                        </button>
                      )}
                      {onDisableDeviceNotif && (
                        <button
                          type="button"
                          onClick={onDisableDeviceNotif}
                          className="px-2 py-1.5 rounded-md text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 cursor-pointer whitespace-nowrap"
                        >
                          Matikan
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {deviceNotifState === 'diblokir' && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ketuk ikon gembok di bilah alamat situs lalu ubah izin Notifikasi ke Izinkan.
                </p>
              )}
              {deviceNotifState === 'ios-install-required' && (
                <p className="text-xs text-slate-600 leading-relaxed">
                  Di Safari iPhone/iPad: tekan Bagikan lalu pilih Tambahkan ke Layar Utama.
                </p>
              )}
              {deviceNotifFeedback && (
                <p
                  role="status"
                  className="text-xs font-medium text-blue-900 leading-relaxed"
                >
                  {deviceNotifFeedback}
                </p>
              )}
            </div>
          )}

          <div
            role="tablist"
            aria-label="Saring notifikasi"
            className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'semua'}
              onClick={() => setFilterMode('semua')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === 'semua'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Semua ({items.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === 'belum'}
              onClick={() => setFilterMode('belum')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                filterMode === 'belum'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Belum dibaca ({unreadCount})
            </button>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100">
            {visibleItems.length === 0 ? (
              <div className="p-8 text-center space-y-1.5">
                <Bell
                  className="w-8 h-8 text-slate-300 mx-auto"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-800">
                  {filterMode === 'belum'
                    ? 'Tidak ada notifikasi yang belum dibaca'
                    : 'Belum ada notifikasi'}
                </p>
                <p className="text-xs text-slate-500">
                  Pemberitahuan tugas baru, jadwal ukur, dan batas waktu akan muncul di sini.
                </p>
              </div>
            ) : (
              visibleItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`w-full text-left px-4 py-3.5 transition-colors flex items-start gap-3 cursor-pointer ${
                    item.dibaca
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-blue-50/55 hover:bg-blue-50'
                  }`}
                >
                  {getKategoriIcon(item.kategori, item.prioritas)}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-600">
                        {KATEGORI_LABEL[item.kategori]}
                        {!item.dibaca && (
                          <span className="text-blue-800"> · Baru</span>
                        )}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {formatRelativeTimeId(item.createdAt)}
                      </span>
                    </div>
                    <p
                      className={`text-sm leading-snug ${
                        item.dibaca
                          ? 'font-semibold text-slate-800'
                          : 'font-bold text-slate-950'
                      }`}
                    >
                      {item.judul}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                      {item.pesan}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-800 pt-0.5">
                      <span>Buka berkas</span>
                      <ArrowRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
