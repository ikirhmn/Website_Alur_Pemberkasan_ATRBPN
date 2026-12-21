import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BellRing,
  CheckCircle2,
  FilePlus2,
  AlertTriangle,
  Smartphone,
} from 'lucide-react';
import type { DeviceNotifEffectiveState } from '../domain/deviceNotif';
import { computeKasiDashboardStats, getJakartaDateStr } from '../domain/kasi';
import {
  getDetailPrimaryAction,
  getStepperState,
  getTugasSayaForRole,
} from '../domain/statusDisplay';
import type {
  MasterDataStore,
  NotifikasiViewItem,
  Permohonan,
  PublicUser,
} from '../domain/types';
import { maskNik } from '../domain/workflow';
import type {
  SimpanPersiapanInput,
  SubmitBeritaAcaraInput,
  SubmitPengolahanAsnInput,
  SubmitPengolahanKjsbInput,
} from '../services/dataService';
import { formatDateTimeId } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';
import { TermTooltip } from './TermTooltip';
import { ModulKjsbView } from './lapangan/ModulKjsbView';
import { ModulPetugasUkurView } from './lapangan/ModulPetugasUkurView';

interface TugasSayaViewProps {
  user: PublicUser;
  permohonanList: Permohonan[];
  masterData: MasterDataStore;
  initialSelectedId?: string;
  autoBatalBanner?: string | null;
  notifikasiItems?: NotifikasiViewItem[];
  deviceNotifState?: DeviceNotifEffectiveState;
  deviceNotifFeedback?: string | null;
  onEnableDeviceNotif?: () => void;
  onTestDeviceNotif?: () => void;
  onSelectNotifikasi?: (item: NotifikasiViewItem) => void;
  onMarkNotifRead?: (notifId: string) => void;
  onDismissAutoBatalBanner?: () => void;
  onOpenPermohonan: (id: string) => void;
  onNavigate: (path: string) => void;
  onSimpanPersiapan: (
    permohonanId: string,
    input: SimpanPersiapanInput
  ) => Promise<Permohonan>;
  onSubmitBeritaAcara: (
    permohonanId: string,
    input: SubmitBeritaAcaraInput
  ) => Promise<Permohonan>;
  onSubmitPengolahanAsn: (
    permohonanId: string,
    input: SubmitPengolahanAsnInput
  ) => Promise<Permohonan>;
  onSubmitPengolahanKjsb: (
    permohonanId: string,
    input: SubmitPengolahanKjsbInput
  ) => Promise<Permohonan>;
}

function getNextStepHint(item: Permohonan): string {
  switch (item.status) {
    case 'BERKAS_DITERIMA':
      return 'Periksa 8 syarat kelengkapan berkas fisik pemohon.';
    case 'TIDAK_LENGKAP':
      return 'Berkas dikembalikan. Cek ulang jika pemohon sudah melengkapi.';
    case 'LENGKAP':
      return 'Pilih tanggal hari kerja dan petugas ukur yang tersedia.';
    case 'JADWAL_DIPILIH':
      return item.jenisPetugas === 'KJSB'
        ? 'Catat penyelesaian proses untuk mitra KJSB.'
        : 'Terbitkan tagihan biaya ukur dan kirim ke pemohon.';
    case 'SPS_TERBIT':
    case 'MENUNGGU_BAYAR':
      return 'Konfirmasi pembayaran jika pemohon sudah menyetor.';
    case 'LUNAS':
      return 'Pilih petugas ukur yang tersedia dan terbitkan surat tugas.';
    case 'SURAT_TUGAS_TERBIT':
    case 'PENGUKURAN_BERHASIL':
      return 'Lengkapi berita acara lapangan dan data hasil pengukuran.';
    case 'PENGOLAHAN_DATA':
      return item.perluPerbaikanPemetaan
        ? 'Perbaiki gambar ukur sesuai catatan pemeriksaan Kasi.'
        : 'Periksa gambar ukur agar tidak tumpang tindih dengan bidang lain.';
    case 'VERIFIKASI_LOLOS':
      return 'Unggah peta bidang tanah dan serahkan hasilnya ke pemohon.';
    case 'BERKAS_DITUTUP':
      return 'Serahkan berita acara penutupan berkas ke pemohon.';
    case 'PENGUKURAN_GAGAL':
    case 'VERIFIKASI_GAGAL':
      return 'Tunjuk ulang petugas atau tutup berkas dengan berita acara.';
    case 'KUTIPAN_PBT_DISERAHKAN':
      return 'Layanan selesai dan hasil sudah diterima pemohon.';
    case 'BATAL':
      return 'Permohonan dibatalkan.';
  }
}

export function TugasSayaView({
  user,
  permohonanList,
  masterData,
  initialSelectedId,
  autoBatalBanner,
  notifikasiItems = [],
  deviceNotifState = 'nonaktif',
  deviceNotifFeedback,
  onEnableDeviceNotif,
  onTestDeviceNotif,
  onSelectNotifikasi,
  onMarkNotifRead,
  onDismissAutoBatalBanner,
  onOpenPermohonan,
  onNavigate,
  onSimpanPersiapan,
  onSubmitBeritaAcara,
  onSubmitPengolahanAsn,
  onSubmitPengolahanKjsb,
}: TugasSayaViewProps) {
  const [selectedQueueId, setSelectedQueueId] = useState<string>('SEMUA');
  const summary = getTugasSayaForRole(permohonanList, user);
  const todayStr = getJakartaDateStr();
  const kasiWarnings =
    user.role === 'KASI'
      ? computeKasiDashboardStats(permohonanList, todayStr).berkasTerlambat
      : [];

  const isFieldRole = user.role === 'PETUGAS_UKUR' || user.role === 'KJSB';
  const unreadNotifs = notifikasiItems.filter((n) => !n.dibaca);
  const activeQueue =
    selectedQueueId === 'SEMUA'
      ? null
      : summary.cards.find((c) => c.id === selectedQueueId) ?? null;
  const displayedItems = activeQueue
    ? activeQueue.items
    : summary.actionableItems;

  return (
    <div className="space-y-6">
      {/* Header Tugas Saya */}
      <section className="bg-white border border-slate-200/90 shadow-xs rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Tugas saya
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Halo, <span className="font-semibold text-slate-900">{user.nama}</span>.{' '}
              Berikut berkas yang perlu ditindaklanjuti hari ini.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(user.role === 'LOKET' || user.role === 'ADMIN') && (
              <button
                type="button"
                onClick={() => onNavigate('/loket/permohonan-baru')}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                <span>Permohonan baru</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/permohonan')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Semua berkas</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tautan cepat bersih dengan pemisah halus */}
        {(user.role === 'KASI' || user.role === 'LOKET') && (
          <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
            <span className="text-slate-600 font-medium">Akses cepat:</span>
            {user.role === 'KASI' && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('/kasi/jadwal')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Jadwal ukur
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/kasi/penutupan')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Penutupan berkas
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/kasi/scoring')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Nilai petugas
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/kasi')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Ringkasan &amp; grafik
                </button>
              </>
            )}
            {user.role === 'LOKET' && (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('/loket/validasi')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Cek kelengkapan
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/loket/penjadwalan')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Atur jadwal ukur
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/lacak')}
                  className="font-semibold text-slate-700 hover:text-blue-800 hover:underline underline-offset-4 cursor-pointer whitespace-nowrap"
                >
                  Lacak berkas
                </button>
              </>
            )}
          </div>
        )}
      </section>

      {autoBatalBanner && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{autoBatalBanner}</span>
          </div>
          {onDismissAutoBatalBanner && (
            <button
              type="button"
              onClick={onDismissAutoBatalBanner}
              className="text-sm font-semibold text-amber-900 hover:underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Aktivasi Notifikasi ke HP untuk Petugas Lapangan */}
      {isFieldRole && onEnableDeviceNotif && deviceNotifState !== 'aktif' && (
        <section
          aria-label="Aktifkan notifikasi ke HP"
          className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center shrink-0">
              <Smartphone
                className="w-5 h-5 text-blue-800"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Aktifkan notifikasi langsung ke HP Anda
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {deviceNotifState === 'diblokir'
                  ? 'Izin notifikasi sedang diblokir browser. Buka ikon gembok di bilah alamat situs lalu ubah Notifikasi ke Izinkan.'
                  : deviceNotifState === 'ios-install-required'
                  ? 'Di iPhone/iPad: tekan Bagikan lalu Tambahkan ke Layar Utama, kemudian buka dari ikon tersebut untuk mengaktifkan notif HP.'
                  : deviceNotifState === 'unsupported'
                  ? 'Browser perangkat ini belum mendukung notifikasi sistem.'
                  : 'Supaya berkas tugas ukur baru dan permintaan perbaikan gambar langsung berbunyi di HP saat Anda di lapangan.'}
              </p>
              {deviceNotifFeedback && (
                <p
                  role="status"
                  className="text-sm font-medium text-blue-900 pt-1"
                >
                  {deviceNotifFeedback}
                </p>
              )}
            </div>
          </div>

          {deviceNotifState === 'nonaktif' && (
            <button
              type="button"
              onClick={onEnableDeviceNotif}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <BellRing className="w-4 h-4" aria-hidden="true" />
              <span>Aktifkan Notif HP</span>
            </button>
          )}
        </section>
      )}

      {/* Sorotan Notifikasi Baru (khususnya berkas baru yang didapat petugas ukur) */}
      {isFieldRole && unreadNotifs.length > 0 && (
        <section
          aria-label="Pemberitahuan tugas ukur baru"
          className="bg-blue-50/90 border border-blue-200 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-blue-950 font-bold text-sm sm:text-base">
              <Bell className="w-4 h-4 text-blue-800 shrink-0" aria-hidden="true" />
              <span>
                {unreadNotifs.length} pemberitahuan berkas tugas untuk Anda
              </span>
            </div>
            {deviceNotifState === 'aktif' && (
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  Notif HP aktif
                </span>
                {onTestDeviceNotif && (
                  <button
                    type="button"
                    onClick={onTestDeviceNotif}
                    className="px-3.5 py-2 min-h-[44px] rounded-lg border border-blue-300 bg-white hover:bg-blue-50 text-sm font-semibold text-blue-900 cursor-pointer whitespace-nowrap"
                  >
                    Tes notif
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="divide-y divide-blue-200/70 bg-white border border-blue-200 rounded-lg overflow-hidden">
            {unreadNotifs.slice(0, 3).map((notif) => (
              <div
                key={notif.id}
                className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">
                    {notif.judul}
                  </p>
                  <p className="text-sm text-slate-600 line-clamp-2">
                    {notif.pesan}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onSelectNotifikasi && (
                    <button
                      type="button"
                      onClick={() => onSelectNotifikasi(notif)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <span>Buka berkas</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {onMarkNotifRead && (
                    <button
                      type="button"
                      onClick={() => onMarkNotifRead(notif.id)}
                      className="px-3 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold cursor-pointer whitespace-nowrap"
                    >
                      Tandai dibaca
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Strip Ringkasan Tugas Terpadu (Ringkas, Sejajar & Mudah Dipindai) */}
      <section
        aria-label="Ringkasan tugas saya"
        className={`bg-white border border-slate-200/90 shadow-xs rounded-xl overflow-hidden grid ${
          isFieldRole
            ? 'grid-cols-2 divide-x divide-slate-200'
            : summary.cards.length >= 4
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200'
            : 'grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200'
        }`}
      >
        {summary.cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.targetPath)}
            className="text-left p-4 sm:p-5 hover:bg-slate-50/90 transition-colors flex flex-col justify-between gap-2 cursor-pointer group"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span
                className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${
                  card.count > 0 ? 'text-blue-800' : 'text-slate-600'
                }`}
              >
                {card.count}
              </span>
              <ArrowRight
                className="w-4 h-4 text-slate-500 group-hover:text-blue-800 group-hover:translate-x-0.5 transition-all shrink-0"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 leading-snug">
                {card.title}
              </p>
              {!isFieldRole && (
                <p className="text-sm text-slate-600 mt-1 leading-snug">
                  {card.actionLabel}
                </p>
              )}
            </div>
          </button>
        ))}
      </section>

      {/* Peringatan Keterlambatan Kasi jika ada */}
      {user.role === 'KASI' && kasiWarnings.length > 0 && (
        <section className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-red-900 font-bold text-base">
            <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>
              {kasiWarnings.length} berkas melewati batas waktu{' '}
              <TermTooltip term="Berita acara" /> / <TermTooltip term="Verifikasi" />
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {kasiWarnings.slice(0, 4).map(({ permohonan }) => (
              <button
                key={permohonan.id}
                type="button"
                onClick={() => onOpenPermohonan(permohonan.id)}
                className="px-3.5 py-2 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-sm font-semibold text-red-900 cursor-pointer"
              >
                {permohonan.nomor} · {permohonan.namaPemohon}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Petugas Ukur & KJSB: Workspace Mobile-First Langsung */}
      {user.role === 'PETUGAS_UKUR' && (
        <ModulPetugasUkurView
          currentUser={user}
          permohonanList={permohonanList}
          masterData={masterData}
          initialSelectedId={initialSelectedId}
          onSimpanPersiapan={onSimpanPersiapan}
          onSubmitBeritaAcara={onSubmitBeritaAcara}
          onSubmitPengolahanData={onSubmitPengolahanAsn}
          onOpenDetail={onOpenPermohonan}
        />
      )}

      {user.role === 'KJSB' && (
        <ModulKjsbView
          currentUser={user}
          permohonanList={permohonanList}
          initialSelectedId={initialSelectedId}
          onSubmitKjsb={onSubmitPengolahanKjsb}
          onOpenDetail={onOpenPermohonan}
        />
      )}

      {/* Daftar Berkas Butuh Tindakan (Loket, Kasi, Admin) */}
      {(user.role === 'LOKET' ||
        user.role === 'KASI' ||
        user.role === 'ADMIN') && (
        <section className="bg-white border border-slate-200/90 shadow-xs rounded-xl overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  Daftar berkas butuh tindakan
                </h3>
                <p className="text-sm text-slate-600 mt-0.5">
                  Pilih berkas atau tekan tombol biru untuk langsung memproses langkah berikutnya.
                </p>
              </div>
              <span className="text-sm font-semibold text-slate-700 font-mono tabular-nums">
                {displayedItems.length} berkas
              </span>
            </div>

            {summary.actionableItems.length > 0 && (
              <div
                role="tablist"
                aria-label="Saring jenis tugas"
                className="flex flex-wrap items-center gap-1.5 pt-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedQueueId === 'SEMUA'}
                  onClick={() => setSelectedQueueId('SEMUA')}
                  className={`px-3.5 py-2 min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    selectedQueueId === 'SEMUA'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                  }`}
                >
                  Semua ({summary.actionableItems.length})
                </button>
                {summary.cards
                  .filter((card) => card.count > 0)
                  .map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedQueueId === card.id}
                      onClick={() => setSelectedQueueId(card.id)}
                      className={`px-3.5 py-2 min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        selectedQueueId === card.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      {card.title} ({card.count})
                    </button>
                  ))}
              </div>
            )}
          </div>

          {displayedItems.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <CheckCircle2
                className="w-10 h-10 text-emerald-600 mx-auto"
                aria-hidden="true"
              />
              <p className="text-base font-semibold text-slate-900">
                Belum ada tugas. Semua sudah beres.
              </p>
              <p className="text-sm text-slate-600">
                Anda tetap dapat melihat riwayat lengkap seluruh permohonan di menu Semua berkas.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {displayedItems.map((item) => {
                const actionPlan = getDetailPrimaryAction(item, user);
                const { steps } = getStepperState(item);
                const activeStep =
                  steps.find((s) => s.state === 'current') ??
                  steps[steps.length - 1];
                return (
                  <div
                    key={item.id}
                    className="p-5 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onOpenPermohonan(item.id)}
                          className="font-mono text-sm font-bold text-blue-800 hover:underline cursor-pointer tabular-nums"
                        >
                          {item.nomor}
                        </button>
                        <StatusBadge status={item.status} />
                        <span className="text-sm text-slate-600 whitespace-nowrap">
                          Tahap {activeStep.number}/7 · {activeStep.label}
                        </span>
                      </div>
                      <p className="text-base font-semibold text-slate-900">
                        {item.namaPemohon}{' '}
                        <span className="font-mono text-sm font-normal text-slate-600">
                          · NIK {maskNik(item.nik)}
                        </span>
                      </p>
                      <p className="text-sm text-slate-600">
                        {item.alamatLokasi}
                        {item.jadwal ? ` · Jadwal: ${formatDateTimeId(item.jadwal)} WIB` : ''}
                      </p>
                      <p className="text-sm font-medium text-blue-900">
                        Langkah berikutnya: {getNextStepHint(item)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {actionPlan.primaryAction ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate(actionPlan.primaryAction!.targetPath)
                          }
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>{actionPlan.primaryAction.label}</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenPermohonan(item.id)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <span>Lihat berkas</span>
                          <ArrowRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
