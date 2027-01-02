import { getJakartaDateStr, getPeringatanOtomatis } from "./kasi";
import { extractDatePart, isHampirLewatTenggat } from "./loket";
import type {
  AppNotifikasi,
  NotifikasiPrioritas,
  NotifikasiViewItem,
  Permohonan,
  PublicUser,
} from "./types";
import { canUserViewPermohonan } from "./workflow";

const PRIORITY_RANK: Record<NotifikasiPrioritas, number> = {
  tinggi: 0,
  sedang: 1,
  info: 2,
};

export function isNotifikasiForUser(
  notif: Pick<AppNotifikasi, "targetUserId" | "targetRoles">,
  user: Pick<PublicUser, "id" | "role">,
): boolean {
  if (notif.targetUserId) {
    return notif.targetUserId === user.id;
  }
  return notif.targetRoles.includes(user.role);
}

export function buildReminderNotifications(
  permohonanList: Permohonan[],
  user: Pick<PublicUser, "id" | "role">,
  todayDateStr: string = getJakartaDateStr(),
  nowIso: string = `${todayDateStr}T12:00:00+08:00`,
): AppNotifikasi[] {
  const reminders: AppNotifikasi[] = [];

  for (const p of permohonanList) {
    if (!canUserViewPermohonan(p, user)) continue;
    if (p.status === "BATAL" || p.status === "KUTIPAN_PBT_DISERAHKAN") continue;

    const jadwalDate = extractDatePart(p.jadwal);

    if (user.role === "PETUGAS_UKUR" || user.role === "KJSB") {
      if (p.status === "SURAT_TUGAS_TERBIT") {
        if (jadwalDate && jadwalDate === todayDateStr) {
          reminders.push({
            id: `rem-jadwal-hari-ini-${p.id}-${todayDateStr}`,
            targetUserId: user.id,
            targetRoles: [user.role],
            kategori: "JADWAL",
            prioritas: "tinggi",
            judul: `Jadwal ukur hari ini: ${p.nomor}`,
            pesan: `${p.namaPemohon} · ${p.alamatLokasi}. Jangan lupa isi berita acara setelah pengukuran.`,
            permohonanId: p.id,
            nomorPermohonan: p.nomor,
            targetPath: `/tugas-saya?id=${p.id}`,
            createdAt: p.jadwal ?? p.updatedAt,
          });
        } else if (
          jadwalDate &&
          todayDateStr > jadwalDate &&
          !p.beritaAcaraLapanganAt
        ) {
          reminders.push({
            id: `rem-ba-terlambat-${p.id}`,
            targetUserId: user.id,
            targetRoles: [user.role],
            kategori: "PERINGATAN",
            prioritas: "tinggi",
            judul: `Berita acara belum dibuat: ${p.nomor}`,
            pesan: `Jadwal pengukuran (${jadwalDate}) sudah lewat. Segera lengkapi berita acara lapangan.`,
            permohonanId: p.id,
            nomorPermohonan: p.nomor,
            targetPath: `/tugas-saya?id=${p.id}`,
            createdAt: p.updatedAt,
          });
        } else {
          reminders.push({
            id: `rem-tugas-aktif-${p.id}`,
            targetUserId: user.id,
            targetRoles: [user.role],
            kategori: "TUGAS_BARU",
            prioritas: "sedang",
            judul: `Tugas pengukuran aktif: ${p.nomor}`,
            pesan: `${p.namaPemohon} · ${p.alamatLokasi}${jadwalDate ? ` · Jadwal ${jadwalDate}` : ""}.`,
            permohonanId: p.id,
            nomorPermohonan: p.nomor,
            targetPath: `/tugas-saya?id=${p.id}`,
            createdAt: p.suratTugas?.diterbitkanAt ?? p.updatedAt,
          });
        }
      }

      if (p.status === "PENGUKURAN_BERHASIL" && user.role === "PETUGAS_UKUR") {
        reminders.push({
          id: `rem-olah-data-${p.id}`,
          targetUserId: user.id,
          targetRoles: ["PETUGAS_UKUR"],
          kategori: "PERBAIKAN",
          prioritas: "sedang",
          judul: `Lanjutkan pengolahan data: ${p.nomor}`,
          pesan: `Berita acara ${p.namaPemohon} sudah selesai. Unggah gambar ukur untuk diperiksa Kasi.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/tugas-saya?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      }

      if (
        (p.status === "PENGOLAHAN_DATA" && p.perluPerbaikanPemetaan) ||
        p.status === "VERIFIKASI_GAGAL"
      ) {
        reminders.push({
          id: `rem-perbaikan-${p.id}`,
          targetUserId: user.id,
          targetRoles: [user.role],
          kategori: "PERBAIKAN",
          prioritas: "tinggi",
          judul: `Perlu perbaikan gambar: ${p.nomor}`,
          pesan:
            p.catatanPerbaikanPemetaan ||
            p.verifikasiKartir?.catatan ||
            `Cek catatan pemeriksaan Kasi untuk berkas ${p.namaPemohon}.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/tugas-saya?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      }
      continue;
    }

    if (user.role === "KASI") {
      const warnings = getPeringatanOtomatis(p, todayDateStr);
      if (warnings.length > 0) {
        reminders.push({
          id: `rem-kasi-late-${p.id}`,
          targetRoles: ["KASI"],
          kategori: "PERINGATAN",
          prioritas: "tinggi",
          judul: `Terlambat: ${p.nomor} (${warnings[0].label})`,
          pesan: `${p.namaPemohon} · ${warnings[0].detail}`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/permohonan/${p.id}`,
          createdAt: p.updatedAt,
        });
      }
      if (p.status === "LUNAS") {
        reminders.push({
          id: `rem-kasi-penugasan-${p.id}`,
          targetRoles: ["KASI"],
          kategori: "TUGAS_BARU",
          prioritas: "sedang",
          judul: `Siap tunjuk petugas ukur: ${p.nomor}`,
          pesan: `${p.namaPemohon} sudah melunasi tagihan dan menunggu penerbitan surat tugas.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/kasi/penugasan?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      }
      if (p.status === "PENGOLAHAN_DATA" && !p.perluPerbaikanPemetaan) {
        reminders.push({
          id: `rem-kasi-verifikasi-${p.id}`,
          targetRoles: ["KASI"],
          kategori: "VERIFIKASI",
          prioritas: "sedang",
          judul: `Gambar ukur siap diperiksa: ${p.nomor}`,
          pesan: `${p.namaPemohon} menunggu pemeriksaan tidak tumpang tindih bidang.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/verifikasi?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      }
      continue;
    }

    if (user.role === "LOKET") {
      if (p.status === "BERKAS_DITERIMA") {
        reminders.push({
          id: `rem-loket-cek-${p.id}`,
          targetRoles: ["LOKET"],
          kategori: "TUGAS_BARU",
          prioritas: "sedang",
          judul: `Berkas baru belum dicek: ${p.nomor}`,
          pesan: `${p.namaPemohon} · ${p.alamatLokasi} menunggu cek kelengkapan 8 syarat.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/loket/validasi?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      } else if (
        p.status === "MENUNGGU_BAYAR" &&
        isHampirLewatTenggat(p, nowIso)
      ) {
        reminders.push({
          id: `rem-loket-sps-${p.id}`,
          targetRoles: ["LOKET"],
          kategori: "PEMBAYARAN",
          prioritas: "tinggi",
          judul: `Batas pembayaran hampir habis: ${p.nomor}`,
          pesan: `${p.namaPemohon} belum menyelesaikan pembayaran tagihan sebelum tenggat.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/loket/sps?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      } else if (
        p.status === "VERIFIKASI_LOLOS" ||
        p.status === "BERKAS_DITUTUP"
      ) {
        reminders.push({
          id: `rem-loket-serah-${p.id}`,
          targetRoles: ["LOKET"],
          kategori: "PENYERAHAN",
          prioritas: "tinggi",
          judul: `Hasil siap diserahkan: ${p.nomor}`,
          pesan: `${p.namaPemohon} menunggu penyerahan hasil layanan di loket.`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/penyerahan-pbt?id=${p.id}`,
          createdAt: p.updatedAt,
        });
      }
      continue;
    }

    if (user.role === "ADMIN") {
      const warnings = getPeringatanOtomatis(p, todayDateStr);
      if (warnings.length > 0) {
        reminders.push({
          id: `rem-admin-late-${p.id}`,
          targetRoles: ["ADMIN"],
          kategori: "PERINGATAN",
          prioritas: "tinggi",
          judul: `Perlu perhatian: ${p.nomor} (${warnings[0].label})`,
          pesan: `${p.namaPemohon} · ${warnings[0].detail}`,
          permohonanId: p.id,
          nomorPermohonan: p.nomor,
          targetPath: `/permohonan/${p.id}`,
          createdAt: p.updatedAt,
        });
      }
    }
  }

  return reminders;
}

export function mergeNotificationsForUser(
  storedNotifs: AppNotifikasi[],
  permohonanList: Permohonan[],
  readNotifIds: readonly string[],
  user: Pick<PublicUser, "id" | "role">,
  todayDateStr: string = getJakartaDateStr(),
  nowIso?: string,
): { items: NotifikasiViewItem[]; unreadCount: number } {
  const readSet = new Set(readNotifIds);
  const relevantStored = storedNotifs.filter((n) =>
    isNotifikasiForUser(n, user),
  );

  const storedKeys = new Set(
    relevantStored
      .filter((n) => n.permohonanId)
      .map((n) => `${n.permohonanId}::${n.kategori}`),
  );

  const reminders = buildReminderNotifications(
    permohonanList,
    user,
    todayDateStr,
    nowIso,
  ).filter((rem) => {
    if (!rem.permohonanId) return true;
    return !storedKeys.has(`${rem.permohonanId}::${rem.kategori}`);
  });

  const combined: NotifikasiViewItem[] = [
    ...relevantStored.map((n) => ({
      ...n,
      dibaca: readSet.has(n.id),
      sumber: "event" as const,
    })),
    ...reminders.map((r) => ({
      ...r,
      dibaca: readSet.has(r.id),
      sumber: "pengingat" as const,
    })),
  ];

  combined.sort((a, b) => {
    if (a.dibaca !== b.dibaca) return a.dibaca ? 1 : -1;
    const dateDiff = b.createdAt.localeCompare(a.createdAt);
    if (dateDiff !== 0) return dateDiff;
    return PRIORITY_RANK[a.prioritas] - PRIORITY_RANK[b.prioritas];
  });

  const unreadCount = combined.filter((n) => !n.dibaca).length;
  return { items: combined, unreadCount };
}

export function formatRelativeTimeId(
  iso: string,
  nowMs: number = Date.now(),
): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "-";
  const diffMin = Math.floor((nowMs - ts) / 60_000);
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays <= 7) return `${diffDays} hari lalu`;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(ts));
}
