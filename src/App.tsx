import { useCallback, useEffect, useMemo, useState } from "react";
import type { DeviceNotifEffectiveState } from "./domain/deviceNotif";
import type {
  MasterDataStore,
  NotifikasiViewItem,
  Permohonan,
  PublicUser,
  StatusLog,
  StatusPermohonan,
  ValidasiItemKey,
} from "./domain/types";
import {
  SIDEBAR_NAV_ITEMS,
  parseHashRoute,
  resolveRouteForRole,
  type ParsedRoute,
} from "./routing/routes";
import type {
  CreateMasterDataInput,
  CreatePermohonanInput,
  CreateUserInput,
  KonfirmasiBayarInput,
  MasterDataKategori,
  PenjadwalanInput,
  PenutupanBerkasInput,
  SerahkanKutipanPbtInput,
  SimpanPenilaianInput,
  SimpanPersiapanInput,
  SubmitBeritaAcaraInput,
  SubmitPengolahanAsnInput,
  SubmitPengolahanKjsbInput,
  TerbitkanSpsInput,
  TerbitkanSuratTugasInput,
  UpdateMasterDataInput,
  UpdateUserInput,
  VerifikasiKartirInput,
} from "./services/dataService";
import {
  deliverPendingDeviceNotifications,
  disableDeviceNotifications,
  getEffectiveDeviceNotifState,
  requestAndEnableDeviceNotifications,
  sendTestDeviceNotification,
} from "./services/deviceNotificationService";
import { DB_STORAGE_KEY, dataService } from "./services/localDataService";
import { AdminUsersView } from "./components/AdminUsersView";
import { AppShell } from "./components/AppShell";
import { AuditLogView } from "./components/AuditLogView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LacakPermohonanView } from "./components/LacakPermohonanView";
import { LacakPublikView } from "./components/LacakPublikView";
import { LoginView } from "./components/LoginView";
import { LandingView } from "./components/LandingView";
import { PermohonanDetailView } from "./components/PermohonanDetailView";
import { PermohonanListView } from "./components/PermohonanListView";
import { TugasSayaView } from "./components/TugasSayaView";
import { TvLiveView } from "./components/TvLiveView";
import { DashboardLoketView } from "./components/loket/DashboardLoketView";
import { PenjadwalanView } from "./components/loket/PenjadwalanView";
import { PenyerahanPbtView } from "./components/loket/PenyerahanPbtView";
import { PermohonanBaruView } from "./components/loket/PermohonanBaruView";
import { SpsView } from "./components/loket/SpsView";
import { ValidasiBerkasView } from "./components/loket/ValidasiBerkasView";
import { DashboardKasiView } from "./components/kasi/DashboardKasiView";
import { JadwalPengukuranView } from "./components/kasi/JadwalPengukuranView";
import { LaporanKasiView } from "./components/kasi/LaporanKasiView";
import { PenugasanKasiView } from "./components/kasi/PenugasanKasiView";
import { PenutupanBerkasView } from "./components/kasi/PenutupanBerkasView";
import { ScoringPetugasView } from "./components/kasi/ScoringPetugasView";
import { VerifikasiKartirView } from "./components/kasi/VerifikasiKartirView";

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<PublicUser | null>(null);
  const [rawHash, setRawHash] = useState<string>(() =>
    typeof window !== "undefined" ? window.location.hash : "#/tugas-saya",
  );
  const [redirectWarning, setRedirectWarning] = useState<string | null>(null);
  const [autoBatalBanner, setAutoBatalBanner] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [permohonanList, setPermohonanList] = useState<Permohonan[]>([]);
  const [allLogs, setAllLogs] = useState<StatusLog[]>([]);
  const [notifikasiItems, setNotifikasiItems] = useState<NotifikasiViewItem[]>(
    [],
  );
  const [deviceNotifState, setDeviceNotifState] =
    useState<DeviceNotifEffectiveState>("nonaktif");
  const [deviceNotifFeedback, setDeviceNotifFeedback] = useState<string | null>(
    null,
  );
  const [usersList, setUsersList] = useState<PublicUser[]>([]);
  const [petugasOptions, setPetugasOptions] = useState<PublicUser[]>([]);
  const [masterData, setMasterData] = useState<MasterDataStore>({
    alatUkur: [],
    metodeUkur: [],
  });
  const [dataLoading, setDataLoading] = useState(false);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => {
      setRawHash(window.location.hash);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }
    const onSwMessage = (event: MessageEvent) => {
      if (
        event.data &&
        event.data.type === "BPN_NOTIFICATION_CLICK" &&
        typeof event.data.targetPath === "string"
      ) {
        const normalized = event.data.targetPath.startsWith("/")
          ? event.data.targetPath
          : `/${event.data.targetPath}`;
        window.location.hash = `#${normalized}`;
        setRawHash(`#${normalized}`);
      }
    };
    navigator.serviceWorker.addEventListener("message", onSwMessage);
    return () =>
      navigator.serviceWorker.removeEventListener("message", onSwMessage);
  }, []);

  const loadWorkspaceData = useCallback(async (user: PublicUser) => {
    setDataLoading(true);
    setWorkspaceError(null);
    try {
      // Jalankan pemeriksaan auto-batal setiap aplikasi/sesi dimuat
      const autoCancelled = await dataService.runAutoBatal();
      if (autoCancelled.length > 0) {
        setAutoBatalBanner(
          `${autoCancelled.length} permohonan melewati batas waktu pembayaran dan otomatis dibatalkan (${autoCancelled
            .map((p) => p.nomor)
            .join(", ")}).`,
        );
      }

      const [permohonan, logs, master, notifs] = await Promise.all([
        dataService.listPermohonan(user),
        dataService.listStatusLogs(undefined, user),
        dataService.listMasterData(),
        dataService.listNotifikasi(user),
      ]);
      setPermohonanList(permohonan);
      setAllLogs(logs);
      setMasterData(master);
      setNotifikasiItems(notifs);
      setDeviceNotifState(getEffectiveDeviceNotifState(user.id));
      setDeviceNotifFeedback(null);
      void deliverPendingDeviceNotifications(user.id, notifs, (path) => {
        const normalized = path.startsWith("/") ? path : `/${path}`;
        window.location.hash = `#${normalized}`;
        setRawHash(`#${normalized}`);
      });

      if (user.role === "ADMIN") {
        const users = await dataService.listUsers(user);
        setUsersList(users);
      } else {
        setUsersList([]);
      }

      if (
        user.role === "LOKET" ||
        user.role === "KASI" ||
        user.role === "ADMIN"
      ) {
        const petugas = await dataService.listPetugasOptions(user);
        setPetugasOptions(petugas);
      } else {
        setPetugasOptions([]);
      }

      setLoadedUserId(user.id);
    } catch (err) {
      setWorkspaceError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data layanan pengukuran. Silakan coba muat ulang halaman.",
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    dataService.getCurrentUser().then(async (user) => {
      if (!active) return;
      if (user) {
        await loadWorkspaceData(user);
      }
      if (!active) return;
      setCurrentUser(user);
      setAuthReady(true);
    });
    return () => {
      active = false;
    };
  }, [loadWorkspaceData]);

  useEffect(() => {
    if (currentUser && loadedUserId !== currentUser.id) {
      void loadWorkspaceData(currentUser);
    } else if (!currentUser) {
      setPermohonanList([]);
      setAllLogs([]);
      setNotifikasiItems([]);
      setDeviceNotifState("nonaktif");
      setDeviceNotifFeedback(null);
      setUsersList([]);
      setPetugasOptions([]);
      setMasterData({ alatUkur: [], metodeUkur: [] });
      setLoadedUserId(null);
    }
  }, [currentUser, loadedUserId, loadWorkspaceData]);

  // Sinkronisasi notifikasi baru (polling 15 detik + storage lintas tab) & auto-batal berkala
  useEffect(() => {
    if (!currentUser) return;

    const syncLatestAndNotify = async () => {
      const [cancelled, notifs] = await Promise.all([
        dataService.runAutoBatal(),
        dataService.listNotifikasi(currentUser),
      ]);
      if (cancelled.length > 0) {
        const [permohonan, logs] = await Promise.all([
          dataService.listPermohonan(currentUser),
          dataService.listStatusLogs(undefined, currentUser),
        ]);
        setPermohonanList(permohonan);
        setAllLogs(logs);
        setAutoBatalBanner(
          `${cancelled.length} permohonan melewati tenggat bayar dan dibatalkan otomatis (${cancelled
            .map((p) => p.nomor)
            .join(", ")}).`,
        );
      }
      const latestNotifs =
        cancelled.length > 0
          ? await dataService.listNotifikasi(currentUser)
          : notifs;
      setNotifikasiItems(latestNotifs);
      setDeviceNotifState(getEffectiveDeviceNotifState(currentUser.id));
      await deliverPendingDeviceNotifications(
        currentUser.id,
        latestNotifs,
        (path) => {
          const normalized = path.startsWith("/") ? path : `/${path}`;
          window.location.hash = `#${normalized}`;
          setRawHash(`#${normalized}`);
        },
      );
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === DB_STORAGE_KEY) {
        void syncLatestAndNotify();
      }
    };
    window.addEventListener("storage", onStorage);

    const timer = window.setInterval(() => {
      void syncLatestAndNotify();
    }, 15_000);

    return () => {
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [currentUser]);

  const parsedRawRoute = useMemo(
    () => parseHashRoute(rawHash || "#/tugas-saya"),
    [rawHash],
  );

  const guardedRoute = useMemo(() => {
    if (!currentUser) return null;
    return resolveRouteForRole(rawHash || "#/tugas-saya", currentUser.role);
  }, [currentUser, rawHash]);

  useEffect(() => {
    if (!currentUser || !guardedRoute) return;
    if (!guardedRoute.allowed && guardedRoute.redirectedFrom) {
      setRedirectWarning(
        `Akses ke halaman "${guardedRoute.redirectedFrom}" dibatasi. Anda diarahkan ke Tugas saya.`,
      );
      const targetHash = `#${guardedRoute.route.path}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, [currentUser, guardedRoute]);

  function navigateTo(path: string) {
    setRedirectWarning(null);
    const normalized = path.startsWith("/") ? path : `/${path}`;
    window.location.hash = `#${normalized}`;
    setRawHash(`#${normalized}`);
  }

  const handlePublicLookup = useCallback(
    (nomor: string) => dataService.getPublicTrackingByNomor(nomor),
    [],
  );

  const handleLoadPublicSamples = useCallback(
    () => dataService.listPublicTrackingSampleNomors(),
    [],
  );

  const handleUpdatePublicUrlNomor = useCallback((nomor: string) => {
    const targetHash = nomor.trim()
      ? `#/lacak-publik?nomor=${encodeURIComponent(nomor.trim())}`
      : "#/lacak-publik";
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, "", targetHash);
    }
  }, []);

  async function refreshPermohonanAndLogs(user: PublicUser) {
    const [permohonan, logs, notifs] = await Promise.all([
      dataService.listPermohonan(user),
      dataService.listStatusLogs(undefined, user),
      dataService.listNotifikasi(user),
    ]);
    setPermohonanList(permohonan);
    setAllLogs(logs);
    setNotifikasiItems(notifs);
    await deliverPendingDeviceNotifications(user.id, notifs, navigateTo);
  }

  async function handleEnableDeviceNotif() {
    if (!currentUser) return;
    const res = await requestAndEnableDeviceNotifications(
      currentUser.id,
      notifikasiItems,
      navigateTo,
    );
    setDeviceNotifState(res.state);
    setDeviceNotifFeedback(res.message);
  }

  function handleDisableDeviceNotif() {
    if (!currentUser) return;
    const nextState = disableDeviceNotifications(currentUser.id);
    setDeviceNotifState(nextState);
    setDeviceNotifFeedback("Notifikasi HP dimatikan pada perangkat ini.");
  }

  async function handleTestDeviceNotif() {
    const ok = await sendTestDeviceNotification(navigateTo);
    setDeviceNotifFeedback(
      ok
        ? "Notifikasi percobaan dikirim ke perangkat ini."
        : "Gagal mengirim notifikasi percobaan. Periksa izin notifikasi browser.",
    );
  }

  async function handleSelectNotifikasi(item: NotifikasiViewItem) {
    if (!currentUser) return;
    setNotifikasiItems((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, dibaca: true } : n)),
    );
    await dataService.markNotifikasiDibaca(item.id, currentUser);
    navigateTo(item.targetPath);
  }

  async function handleMarkNotifRead(notifId: string) {
    if (!currentUser) return;
    setNotifikasiItems((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, dibaca: true } : n)),
    );
    await dataService.markNotifikasiDibaca(notifId, currentUser);
  }

  async function handleMarkAllNotifRead() {
    if (!currentUser) return;
    const unreadIds = notifikasiItems.filter((n) => !n.dibaca).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifikasiItems((prev) => prev.map((n) => ({ ...n, dibaca: true })));
    await dataService.markSemuaNotifikasiDibaca(unreadIds, currentUser);
  }

  async function handleLogin(
    email: string,
    password: string,
  ): Promise<PublicUser> {
    const user = await dataService.loginWithEmailPassword(email, password);
    setRedirectWarning(null);
    await loadWorkspaceData(user);
    setCurrentUser(user);
    const landing = "#/tugas-saya";
    window.location.hash = landing;
    setRawHash(landing);
    return user;
  }

  async function handleLogout(): Promise<void> {
    await dataService.logout();
    setCurrentUser(null);
    setLoadedUserId(null);
    setRedirectWarning(null);
    setAutoBatalBanner(null);
    window.location.hash = "#/masuk";
    setRawHash("#/masuk");
  }

  async function handleUbahStatus(
    permohonanId: string,
    statusBaru: StatusPermohonan,
    catatan: string,
  ): Promise<void> {
    if (!currentUser) return;
    const { permohonan, log } = await dataService.ubahStatus(
      permohonanId,
      statusBaru,
      catatan,
      currentUser,
    );
    setPermohonanList((prev) =>
      prev.map((item) => (item.id === permohonan.id ? permohonan : item)),
    );
    setAllLogs((prev) => [log, ...prev]);
    const notifs = await dataService.listNotifikasi(currentUser);
    setNotifikasiItems(notifs);
  }

  // Modul Loket handlers
  async function handleCreatePermohonan(
    input: CreatePermohonanInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const created = await dataService.createPermohonan(input, currentUser);
    await refreshPermohonanAndLogs(currentUser);
    return created;
  }

  async function handleSubmitValidasi(
    permohonanId: string,
    items: Record<ValidasiItemKey, boolean>,
    catatan: string,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const updated = await dataService.submitValidasiChecklist(
      permohonanId,
      items,
      catatan,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return updated;
  }

  async function handleSimpanPenjadwalan(
    permohonanId: string,
    input: PenjadwalanInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.simpanPenjadwalan(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleTerbitkanSps(
    permohonanId: string,
    input: TerbitkanSpsInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.terbitkanSps(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleKonfirmasiBayar(
    permohonanId: string,
    input: KonfirmasiBayarInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.konfirmasiBayarSps(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleRunAutoBatal(): Promise<Permohonan[]> {
    const cancelled = await dataService.runAutoBatal();
    if (currentUser) {
      await refreshPermohonanAndLogs(currentUser);
    }
    if (cancelled.length > 0) {
      setAutoBatalBanner(
        `${cancelled.length} permohonan melewati tenggat bayar dan otomatis dibatalkan (${cancelled
          .map((p) => p.nomor)
          .join(", ")}).`,
      );
    }
    return cancelled;
  }

  // Modul Kasi handlers
  async function handleTerbitkanSuratTugas(
    permohonanId: string,
    input: TerbitkanSuratTugasInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.terbitkanSuratTugas(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleSimpanPenilaian(
    permohonanId: string,
    input: SimpanPenilaianInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const updated = await dataService.simpanPenilaianPetugas(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return updated;
  }

  async function handleCreateUser(input: CreateUserInput): Promise<void> {
    if (!currentUser) return;
    const created = await dataService.createUser(input, currentUser);
    setUsersList((prev) =>
      [...prev, created].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    );
  }

  async function handleUpdateUser(
    userId: string,
    input: UpdateUserInput,
  ): Promise<void> {
    if (!currentUser) return;
    const updated = await dataService.updateUser(userId, input, currentUser);
    setUsersList((prev) =>
      prev
        .map((u) => (u.id === updated.id ? updated : u))
        .sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    );
  }

  async function handleDeleteUser(userId: string): Promise<void> {
    if (!currentUser) return;
    await dataService.deleteUser(userId, currentUser);
    setUsersList((prev) => prev.filter((u) => u.id !== userId));
  }

  // Modul Admin Master Data handlers
  async function handleCreateMasterItem(
    kategori: MasterDataKategori,
    input: CreateMasterDataInput,
  ): Promise<void> {
    if (!currentUser) return;
    await dataService.createMasterDataItem(kategori, input, currentUser);
    const updated = await dataService.listMasterData();
    setMasterData(updated);
  }

  async function handleUpdateMasterItem(
    kategori: MasterDataKategori,
    itemId: string,
    input: UpdateMasterDataInput,
  ): Promise<void> {
    if (!currentUser) return;
    await dataService.updateMasterDataItem(
      kategori,
      itemId,
      input,
      currentUser,
    );
    const updated = await dataService.listMasterData();
    setMasterData(updated);
  }

  async function handleDeleteMasterItem(
    kategori: MasterDataKategori,
    itemId: string,
  ): Promise<void> {
    if (!currentUser) return;
    await dataService.deleteMasterDataItem(kategori, itemId, currentUser);
    const updated = await dataService.listMasterData();
    setMasterData(updated);
  }

  // Modul Petugas Ukur & KJSB handlers
  async function handleSimpanPersiapan(
    permohonanId: string,
    input: SimpanPersiapanInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const updated = await dataService.simpanPersiapanPengukuran(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return updated;
  }

  async function handleSubmitBeritaAcara(
    permohonanId: string,
    input: SubmitBeritaAcaraInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.submitBeritaAcaraLapangan(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleSubmitPengolahanAsn(
    permohonanId: string,
    input: SubmitPengolahanAsnInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.submitPengolahanDataAsn(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleSubmitPengolahanKjsb(
    permohonanId: string,
    input: SubmitPengolahanKjsbInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.submitPengolahanDataKjsb(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  // Tahap Akhir: Verifikasi Gambar Kartir, Penutupan Berkas, Kutipan PBT
  async function handleVerifikasiKartir(
    permohonanId: string,
    input: VerifikasiKartirInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.verifikasiGambarKartir(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleTutupBerkas(
    permohonanId: string,
    input: PenutupanBerkasInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.tutupBerkas(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  async function handleSerahkanPbt(
    permohonanId: string,
    input: SerahkanKutipanPbtInput,
  ): Promise<Permohonan> {
    if (!currentUser) {
      throw new Error("Sesi pengguna tidak aktif.");
    }
    const { permohonan } = await dataService.serahkanKutipanPbt(
      permohonanId,
      input,
      currentUser,
    );
    await refreshPermohonanAndLogs(currentUser);
    return permohonan;
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-600">Memuat sesi layanan...</p>
      </div>
    );
  }

  if (parsedRawRoute.key === "lacak-publik") {
    return (
      <ErrorBoundary
        variant="fullscreen"
        resetKey={parsedRawRoute.nomor ?? "lacak-publik"}
        onGoHome={() => navigateTo(currentUser ? "/tugas-saya" : "/masuk")}
        homeLabel={
          currentUser ? "Kembali ke Tugas saya" : "Kembali ke halaman masuk"
        }
      >
        <LacakPublikView
          initialNomor={parsedRawRoute.nomor}
          isAuthenticated={Boolean(currentUser)}
          onLookup={handlePublicLookup}
          onLoadSamples={handleLoadPublicSamples}
          onBack={() => navigateTo(currentUser ? "/tugas-saya" : "/masuk")}
          onOpenTvLive={() => navigateTo("/tv-live")}
          onUpdateUrlNomor={handleUpdatePublicUrlNomor}
        />
      </ErrorBoundary>
    );
  }

  if (parsedRawRoute.key === "tv-live" && currentUser) {
    return (
      <ErrorBoundary
        variant="fullscreen"
        resetKey="tv-live"
        onGoHome={() => navigateTo(currentUser ? "/tugas-saya" : "/masuk")}
        homeLabel={
          currentUser ? "Kembali ke Tugas saya" : "Kembali ke halaman masuk"
        }
      >
        <TvLiveView
          isAuthenticated={Boolean(currentUser)}
          onLoadSnapshot={() => dataService.listTvLiveSnapshot()}
          onBack={() => navigateTo(currentUser ? "/tugas-saya" : "/masuk")}
        />
      </ErrorBoundary>
    );
  }

  if (!currentUser && ["", "#", "#/", "#/beranda"].includes(rawHash)) {
    return (
      <LandingView
        onLogin={() => navigateTo("/masuk")}
        onCekStatus={() => navigateTo("/lacak-publik")}
      />
    );
  }

  if (!currentUser || !guardedRoute) {
    return (
      <LoginView
        onLogin={handleLogin}
        onOpenTvLive={() => navigateTo("/tv-live")}
        onOpenLacakPublik={() => navigateTo("/lacak-publik")}
      />
    );
  }

  const activeRoute: ParsedRoute = guardedRoute.route;
  const navMeta = SIDEBAR_NAV_ITEMS.find((n) => n.key === activeRoute.key);
  const isWorkspaceLoading = dataLoading || loadedUserId !== currentUser.id;
  const canAccessLoket =
    currentUser.role === "LOKET" || currentUser.role === "ADMIN";
  const canAccessKasi =
    currentUser.role === "KASI" || currentUser.role === "ADMIN";

  const selectedPermohonan =
    activeRoute.key === "permohonan-detail" && activeRoute.permohonanId
      ? (permohonanList.find((p) => p.id === activeRoute.permohonanId) ?? null)
      : null;

  const selectedLogs = selectedPermohonan
    ? allLogs.filter((l) => l.permohonanId === selectedPermohonan.id)
    : [];

  const pageTitle =
    activeRoute.key === "permohonan-detail"
      ? selectedPermohonan
        ? `Detail ${selectedPermohonan.nomor}`
        : "Detail Berkas"
      : (navMeta?.label ?? "Tugas saya");

  return (
    <AppShell
      user={currentUser}
      activeRouteKey={activeRoute.key}
      pageTitle={pageTitle}
      redirectWarning={redirectWarning}
      notifikasiItems={notifikasiItems}
      deviceNotifState={deviceNotifState}
      deviceNotifFeedback={deviceNotifFeedback}
      onEnableDeviceNotif={() => void handleEnableDeviceNotif()}
      onDisableDeviceNotif={handleDisableDeviceNotif}
      onTestDeviceNotif={() => void handleTestDeviceNotif()}
      onSelectNotifikasi={(item) => void handleSelectNotifikasi(item)}
      onMarkAllNotifRead={() => void handleMarkAllNotifRead()}
      onDismissWarning={() => setRedirectWarning(null)}
      onNavigate={navigateTo}
      onLogout={handleLogout}
    >
      <ErrorBoundary
        variant="section"
        resetKey={activeRoute.path}
        onGoHome={() => navigateTo("/tugas-saya")}
      >
        {workspaceError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 flex items-start justify-between gap-3"
          >
            <span>{workspaceError}</span>
            <button
              type="button"
              onClick={() => void loadWorkspaceData(currentUser)}
              className="text-sm font-semibold text-red-800 hover:text-red-950 underline shrink-0 cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        )}

        {isWorkspaceLoading && (
          <div
            role="status"
            className="mb-4 px-4 py-3 rounded-xl bg-slate-100 border border-slate-200 text-sm font-medium text-slate-700"
          >
            Memuat data layanan pertanahan...
          </div>
        )}

        {(activeRoute.key === "tugas-saya" ||
          activeRoute.key === "beranda") && (
          <TugasSayaView
            user={currentUser}
            permohonanList={permohonanList}
            masterData={masterData}
            initialSelectedId={activeRoute.permohonanId}
            autoBatalBanner={autoBatalBanner}
            notifikasiItems={notifikasiItems}
            deviceNotifState={deviceNotifState}
            deviceNotifFeedback={deviceNotifFeedback}
            onEnableDeviceNotif={() => void handleEnableDeviceNotif()}
            onTestDeviceNotif={() => void handleTestDeviceNotif()}
            onSelectNotifikasi={(item) => void handleSelectNotifikasi(item)}
            onMarkNotifRead={(notifId) => void handleMarkNotifRead(notifId)}
            onDismissAutoBatalBanner={() => setAutoBatalBanner(null)}
            onOpenPermohonan={(id) => navigateTo(`/permohonan/${id}`)}
            onNavigate={navigateTo}
            onSimpanPersiapan={handleSimpanPersiapan}
            onSubmitBeritaAcara={handleSubmitBeritaAcara}
            onSubmitPengolahanAsn={handleSubmitPengolahanAsn}
            onSubmitPengolahanKjsb={handleSubmitPengolahanKjsb}
          />
        )}

        {activeRoute.key === "permohonan" && (
          <PermohonanListView
            title={navMeta?.label ?? "Semua berkas"}
            description={
              navMeta?.description ??
              "Daftar seluruh permohonan pengukuran sesuai akses Anda."
            }
            permohonanList={permohonanList}
            presetStatuses={navMeta?.filterStatuses}
            loading={isWorkspaceLoading}
            onOpenPermohonan={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "lacak-permohonan" && (
          <LacakPermohonanView
            permohonanList={permohonanList}
            logs={allLogs}
            currentUser={currentUser}
            loading={isWorkspaceLoading}
            initialSelectedId={activeRoute.permohonanId}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "loket-dashboard" && canAccessLoket && (
          <DashboardLoketView
            permohonanList={permohonanList}
            autoBatalBanner={autoBatalBanner}
            onDismissAutoBatalBanner={() => setAutoBatalBanner(null)}
            onNavigate={navigateTo}
            onRunAutoBatal={handleRunAutoBatal}
          />
        )}

        {activeRoute.key === "loket-permohonan-baru" && canAccessLoket && (
          <PermohonanBaruView
            existingPermohonan={permohonanList}
            onCreate={handleCreatePermohonan}
            onNavigateValidasi={(id) => navigateTo(`/loket/validasi?id=${id}`)}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "loket-validasi" && canAccessLoket && (
          <ValidasiBerkasView
            permohonanList={permohonanList}
            initialSelectedId={activeRoute.permohonanId}
            onSubmitValidasi={handleSubmitValidasi}
            onNavigatePenjadwalan={(id) =>
              navigateTo(`/loket/penjadwalan?id=${id}`)
            }
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "loket-penjadwalan" && canAccessLoket && (
          <PenjadwalanView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            initialSelectedId={activeRoute.permohonanId}
            onSimpanPenjadwalan={handleSimpanPenjadwalan}
            onNavigateSps={(id) => navigateTo(`/loket/sps?id=${id}`)}
          />
        )}

        {activeRoute.key === "loket-sps" && canAccessLoket && (
          <SpsView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            initialSelectedId={activeRoute.permohonanId}
            onTerbitkanSps={handleTerbitkanSps}
            onKonfirmasiBayar={handleKonfirmasiBayar}
            onRunAutoBatal={handleRunAutoBatal}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "penyerahan-pbt" && canAccessLoket && (
          <PenyerahanPbtView
            permohonanList={permohonanList}
            initialSelectedId={activeRoute.permohonanId}
            onSerahkanPbt={handleSerahkanPbt}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "kasi-dashboard" && canAccessKasi && (
          <DashboardKasiView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            onNavigate={navigateTo}
          />
        )}

        {activeRoute.key === "kasi-penugasan" && canAccessKasi && (
          <PenugasanKasiView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            initialSelectedId={activeRoute.permohonanId}
            onTerbitkanSuratTugas={handleTerbitkanSuratTugas}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "kasi-jadwal" && canAccessKasi && (
          <JadwalPengukuranView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
            onOpenPenugasan={(id) => navigateTo(`/kasi/penugasan?id=${id}`)}
          />
        )}

        {activeRoute.key === "verifikasi" && canAccessKasi && (
          <VerifikasiKartirView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            initialSelectedId={activeRoute.permohonanId}
            onVerifikasi={handleVerifikasiKartir}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
            onNavigatePenutupan={(id) => navigateTo(`/kasi/penutupan?id=${id}`)}
          />
        )}

        {activeRoute.key === "kasi-penutupan" && canAccessKasi && (
          <PenutupanBerkasView
            permohonanList={permohonanList}
            initialSelectedId={activeRoute.permohonanId}
            onTutupBerkas={handleTutupBerkas}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "kasi-scoring" && canAccessKasi && (
          <ScoringPetugasView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            logs={allLogs}
            onSimpanPenilaian={handleSimpanPenilaian}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "kasi-laporan" && canAccessKasi && (
          <LaporanKasiView
            permohonanList={permohonanList}
            petugasOptions={petugasOptions}
            logs={allLogs}
            onOpenDetail={(id) => navigateTo(`/permohonan/${id}`)}
          />
        )}

        {activeRoute.key === "permohonan-detail" && (
          <PermohonanDetailView
            permohonan={selectedPermohonan}
            logs={selectedLogs}
            currentUser={currentUser}
            loading={isWorkspaceLoading}
            onBack={() => navigateTo("/permohonan")}
            onNavigate={navigateTo}
            onUbahStatus={handleUbahStatus}
          />
        )}

        {activeRoute.key === "admin-pengguna" &&
          currentUser.role === "ADMIN" && (
            <AdminUsersView
              currentUser={currentUser}
              users={usersList}
              masterData={masterData}
              loading={isWorkspaceLoading}
              onCreateUser={handleCreateUser}
              onUpdateUser={handleUpdateUser}
              onDeleteUser={handleDeleteUser}
              onCreateMasterItem={handleCreateMasterItem}
              onUpdateMasterItem={handleUpdateMasterItem}
              onDeleteMasterItem={handleDeleteMasterItem}
            />
          )}

        {activeRoute.key === "log-aktivitas" &&
          currentUser.role === "ADMIN" && (
            <AuditLogView
              logs={allLogs}
              users={usersList}
              loading={isWorkspaceLoading}
              onOpenPermohonan={(id) => navigateTo(`/permohonan/${id}`)}
            />
          )}
      </ErrorBoundary>
    </AppShell>
  );
}
