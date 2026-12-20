import { useState, type ReactNode } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FileBarChart2,
  FileCheck2,
  FilePlus2,
  FileText,
  FileX2,
  History,
  Inbox,
  LogOut,
  Menu,
  Monitor,
  Receipt,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { DeviceNotifEffectiveState } from '../domain/deviceNotif';
import { ROLE_PLAIN_LABELS } from '../domain/statusDisplay';
import type { NotifikasiViewItem, PublicUser } from '../domain/types';
import {
  getMenuForRole,
  type AppRouteKey,
  type NavItemConfig,
} from '../routing/routes';
import { NotifikasiBell } from './NotifikasiBell';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  user: PublicUser;
  activeRouteKey: AppRouteKey;
  pageTitle: string;
  redirectWarning: string | null;
  notifikasiItems: NotifikasiViewItem[];
  deviceNotifState?: DeviceNotifEffectiveState;
  deviceNotifFeedback?: string | null;
  onEnableDeviceNotif?: () => void;
  onDisableDeviceNotif?: () => void;
  onTestDeviceNotif?: () => void;
  onSelectNotifikasi: (item: NotifikasiViewItem) => void;
  onMarkAllNotifRead: () => void;
  onDismissWarning: () => void;
  onNavigate: (path: string) => void;
  onLogout: () => Promise<void>;
  children: ReactNode;
}

function getNavIcon(key: AppRouteKey) {
  const cls = 'w-4 h-4 shrink-0';
  switch (key) {
    case 'tugas-saya':
    case 'beranda':
      return <CheckSquare className={cls} aria-hidden="true" />;
    case 'permohonan':
      return <FileText className={cls} aria-hidden="true" />;
    case 'lacak-permohonan':
      return <Activity className={cls} aria-hidden="true" />;
    case 'loket-dashboard':
      return <Inbox className={cls} aria-hidden="true" />;
    case 'loket-permohonan-baru':
      return <FilePlus2 className={cls} aria-hidden="true" />;
    case 'loket-validasi':
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case 'loket-penjadwalan':
      return <CalendarClock className={cls} aria-hidden="true" />;
    case 'loket-sps':
      return <Receipt className={cls} aria-hidden="true" />;
    case 'kasi-dashboard':
      return <BarChart3 className={cls} aria-hidden="true" />;
    case 'kasi-penugasan':
      return <UserCheck className={cls} aria-hidden="true" />;
    case 'kasi-jadwal':
      return <CalendarDays className={cls} aria-hidden="true" />;
    case 'kasi-penutupan':
      return <FileX2 className={cls} aria-hidden="true" />;
    case 'kasi-scoring':
      return <Award className={cls} aria-hidden="true" />;
    case 'kasi-laporan':
      return <FileBarChart2 className={cls} aria-hidden="true" />;
    case 'penyerahan-pbt':
      return <FileCheck2 className={cls} aria-hidden="true" />;
    case 'verifikasi':
      return <ClipboardCheck className={cls} aria-hidden="true" />;
    case 'admin-pengguna':
      return <Users className={cls} aria-hidden="true" />;
    case 'log-aktivitas':
      return <History className={cls} aria-hidden="true" />;
    default:
      return <FileText className={cls} aria-hidden="true" />;
  }
}

export function AppShell({
  user,
  activeRouteKey,
  pageTitle,
  redirectWarning,
  notifikasiItems,
  deviceNotifState,
  deviceNotifFeedback,
  onEnableDeviceNotif,
  onDisableDeviceNotif,
  onTestDeviceNotif,
  onSelectNotifikasi,
  onMarkAllNotifRead,
  onDismissWarning,
  onNavigate,
  onLogout,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuItems = getMenuForRole(user.role);

  function handleSelectNav(item: NavItemConfig) {
    onNavigate(item.path);
    setMobileMenuOpen(false);
  }

  const initials = user.nama
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const todayFormatted = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      <div className="px-5 py-5 border-b border-slate-800/80 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <svg
            viewBox="0 0 36 36"
            className="w-9 h-9 shrink-0"
            aria-hidden="true"
          >
            <rect x="2" y="2" width="32" height="32" rx="9" fill="#1E40AF" />
            <path
              d="M9 12.5L18 9L27 12.5V23.5L18 27L9 23.5V12.5Z"
              stroke="#93C5FD"
              strokeWidth="1.6"
              fill="none"
            />
            <path
              d="M18 9V27M9 18H27"
              stroke="#E2E8F0"
              strokeWidth="1.4"
              strokeDasharray="2 2"
            />
            <circle cx="18" cy="18" r="2.6" fill="#FDE68A" />
          </svg>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight text-white truncate">
              Pengukuran BPN
            </p>
            <p className="text-sm text-slate-400 truncate">
              Kantor Pertanahan
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-2 text-slate-300 hover:text-white rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        aria-label="Navigasi utama"
        className="flex-1 px-3 py-5 space-y-1 overflow-y-auto"
      >
        {menuItems.map((item) => {
          const isActive =
            activeRouteKey === item.key ||
            (activeRouteKey === 'permohonan-detail' &&
              item.key === 'permohonan');
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectNav(item)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-xl text-sm font-semibold text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              {getNavIcon(item.key)}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800/80 space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 text-blue-200 text-sm font-bold flex items-center justify-center shrink-0"
          >
            {initials || 'BP'}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">
              {user.nama}
            </p>
            <p className="text-sm text-slate-400 truncate">
              {ROLE_PLAIN_LABELS[user.role]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 min-h-[44px] text-sm font-semibold text-slate-100 bg-slate-900 hover:bg-slate-800 border border-slate-800 rounded-xl transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f3f6fa] text-slate-900 flex">
      {/* Sidebar Desktop */}
      <aside className="no-print hidden lg:block w-64 shrink-0 border-r border-slate-200">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <button
            type="button"
            aria-label="Tutup latar menu"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Konten Utama */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-sm border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-sm sm:text-base">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                Layanan Pengukuran
              </span>
              <span
                className="hidden sm:inline text-slate-300"
                aria-hidden="true"
              >
                /
              </span>
              <h1 className="font-bold text-slate-900 truncate">{pageTitle}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
            <span className="hidden xl:inline text-sm text-slate-500 whitespace-nowrap">
              {todayFormatted}
            </span>
            <span
              className="hidden xl:inline h-4 w-px bg-slate-200"
              aria-hidden="true"
            />
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => onNavigate('/tv-live')}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] text-sm font-semibold text-slate-800 hover:text-blue-900 bg-slate-100 hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Monitor className="w-4 h-4 text-blue-800" aria-hidden="true" />
              <span className="hidden sm:inline">TV Live Kantor</span>
              <span className="sm:hidden">TV</span>
            </button>
            <NotifikasiBell
              items={notifikasiItems}
              deviceNotifState={deviceNotifState}
              deviceNotifFeedback={deviceNotifFeedback}
              onEnableDeviceNotif={onEnableDeviceNotif}
              onDisableDeviceNotif={onDisableDeviceNotif}
              onTestDeviceNotif={onTestDeviceNotif}
              onSelectItem={onSelectNotifikasi}
              onMarkAllRead={onMarkAllNotifRead}
            />
            <div className="hidden md:block text-right text-sm">
              <p className="font-semibold text-slate-900 whitespace-nowrap">
                {user.nama}
              </p>
              <p className="text-slate-500 whitespace-nowrap">
                {ROLE_PLAIN_LABELS[user.role]}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 min-h-[44px] text-sm font-semibold text-slate-800 hover:text-slate-950 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {redirectWarning && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 flex items-start justify-between gap-3"
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className="w-5 h-5 shrink-0 mt-0.5 text-amber-800"
                  aria-hidden="true"
                />
                <span>{redirectWarning}</span>
              </div>
              <button
                type="button"
                onClick={onDismissWarning}
                aria-label="Tutup peringatan akses"
                className="text-sm font-semibold text-amber-900 hover:text-amber-950 shrink-0 px-2 py-1 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          )}

          {children}
        </main>
        <OfflineIndicator />
      </div>
    </div>
  );
}
