import { extractDatePart } from "./loket";
import type { Permohonan, StatusLog, StatusPermohonan } from "./types";
import { STATUS_LABELS } from "./workflow";

export const ALASAN_PENUTUPAN_BERKAS = [
  "Batas bidang tanah tidak dapat dipastikan / patok tidak terpasang",
  "Pemohon atau saksi berbatasan tidak hadir melebihi batas penjadwalan ulang",
  "Terdapat sengketa batas, tumpang tindih hak, atau tanah dalam perkara / sita",
  "Bidang masuk kawasan hutan, perairan, atau aset negara yang dikecualikan",
  "Perbaikan gambar kartir / pemetaan tetap tidak memenuhi syarat verifikasi teknis",
  "Permohonan penutupan berkas atas permintaan pemohon / tidak menuntut PNBP",
] as const;

export type AlasanPenutupanBerkas = (typeof ALASAN_PENUTUPAN_BERKAS)[number];

/**
 * Menghasilkan nomor Berita Acara Penutupan Berkas secara berurutan.
 */
export function generateNomorBaPenutupan(
  existingList: Permohonan[],
  tanggalIso: string,
): string {
  const year = /^\d{4}/.test(tanggalIso) ? tanggalIso.slice(0, 4) : "2026";
  const count = existingList.filter((p) => Boolean(p.penutupanBerkas)).length;
  const seq = String(count + 1).padStart(3, "0");
  return `BA-TUTUP/${year}/BPN-5203/${seq}`;
}

export function isValidBhumiUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  return /^https?:\/\/.+/i.test(trimmed);
}

/**
 * Membangun tautan WhatsApp (wa.me) dan Email (mailto:) pemberitahuan Kutipan PBT / penyerahan berkas.
 */
export function buildKutipanPbtNotificationLinks(
  permohonan: Permohonan,
  options: {
    jenisPenyerahan: "KUTIPAN_PBT" | "BERKAS_DITUTUP";
    fileNama?: string;
    linkBhumiAtrBpn?: string;
  },
): {
  waUrl: string;
  mailtoUrl: string;
  pesanTemplate: string;
} {
  const digits = permohonan.kontakWa.replace(/\D+/g, "");
  const normalizedPhone = digits.startsWith("0")
    ? `62${digits.slice(1)}`
    : digits.startsWith("62")
      ? digits
      : `62${digits}`;

  const linkLine = options.linkBhumiAtrBpn?.trim()
    ? `Tautan Bhumi ATR/BPN: ${options.linkBhumiAtrBpn.trim()}`
    : "";
  const fileLine = options.fileNama?.trim()
    ? `Dokumen: ${options.fileNama.trim()}`
    : "";

  const pesanTemplate =
    options.jenisPenyerahan === "KUTIPAN_PBT"
      ? [
          `Yth. Bapak/Ibu ${permohonan.namaPemohon},`,
          ``,
          `Kutipan Peta Bidang Tanah (PBT) untuk permohonan pengukuran nomor ${permohonan.nomor} di ${permohonan.alamatLokasi} telah selesai dan siap diserahkan.`,
          fileLine,
          linkLine,
          ``,
          `Silakan mengambil berkas/kutipan resmi di Loket Pelayanan Kantor Pertanahan pada hari kerja (Senin–Jumat, 08.00–15.30 WITA) dengan membawa tanda terima asli & KTP.`,
          `Hormat kami, Loket Pelayanan Pertanahan.`,
        ]
          .filter(Boolean)
          .join("\n")
      : [
          `Yth. Bapak/Ibu ${permohonan.namaPemohon},`,
          ``,
          `Permohonan pengukuran nomor ${permohonan.nomor} di ${permohonan.alamatLokasi} telah dilakukan penutupan berkas sesuai Berita Acara Penutupan Berkas.`,
          permohonan.penutupanBerkas?.alasan
            ? `Alasan: ${permohonan.penutupanBerkas.alasan}`
            : "",
          ``,
          `Silakan hadir di Loket Pelayanan Kantor Pertanahan untuk menerima salinan Berita Acara Penutupan Berkas.`,
          `Hormat kami, Loket Pelayanan Pertanahan.`,
        ]
          .filter(Boolean)
          .join("\n");

  const waUrl = `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(
    pesanTemplate,
  )}`;

  const subject =
    options.jenisPenyerahan === "KUTIPAN_PBT"
      ? `Kutipan PBT Siap Diserahkan - ${permohonan.nomor}`
      : `Berita Acara Penutupan Berkas - ${permohonan.nomor}`;

  const mailtoUrl = `mailto:${encodeURIComponent(
    permohonan.kontakEmail,
  )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    pesanTemplate,
  )}`;

  return { waUrl, mailtoUrl, pesanTemplate };
}

export type AuditLogActionFilter =
  | "SEMUA"
  | "PERBAIKAN_PEMETAAN"
  | "AUTO_BATAL"
  | StatusPermohonan;

export interface LogActionTypeInfo {
  code: string;
  label: string;
}

export function getLogActionType(log: StatusLog): LogActionTypeInfo {
  if (log.olehUserId === "system-autobatal" && log.keStatus === "BATAL") {
    return { code: "AUTO_BATAL", label: "Auto-Batal Tenggat SPS" };
  }
  if (
    log.dariStatus === "PENGOLAHAN_DATA" &&
    log.keStatus === "PENGOLAHAN_DATA"
  ) {
    if (log.catatan.toLowerCase().includes("perbaikan")) {
      return {
        code: "PERBAIKAN_PEMETAAN",
        label: "Perlu Perbaikan Pemetaan",
      };
    }
    return {
      code: "PENGOLAHAN_DATA",
      label: "Pengiriman Ulang Pengolahan Data",
    };
  }
  return {
    code: log.keStatus,
    label: STATUS_LABELS[log.keStatus],
  };
}

export interface AuditLogFilterParams {
  userId?: string;
  tanggalDari?: string;
  tanggalSampai?: string;
  aksi?: AuditLogActionFilter;
  search?: string;
}

export function filterAuditLogs(
  logs: StatusLog[],
  params: AuditLogFilterParams,
): StatusLog[] {
  const query = (params.search ?? "").trim().toLowerCase();
  const userId =
    params.userId && params.userId !== "SEMUA" ? params.userId : null;
  const aksi = params.aksi && params.aksi !== "SEMUA" ? params.aksi : null;
  const dari = params.tanggalDari?.trim() || null;
  const sampai = params.tanggalSampai?.trim() || null;

  return logs.filter((entry) => {
    if (userId && entry.olehUserId !== userId) {
      return false;
    }

    if (aksi) {
      const actionInfo = getLogActionType(entry);
      if (aksi === "AUTO_BATAL" || aksi === "PERBAIKAN_PEMETAAN") {
        if (actionInfo.code !== aksi) return false;
      } else if (entry.keStatus !== aksi) {
        return false;
      }
    }

    const logDate = extractDatePart(entry.kapan);
    if (dari && (!logDate || logDate < dari)) {
      return false;
    }
    if (sampai && (!logDate || logDate > sampai)) {
      return false;
    }

    if (query) {
      const match =
        entry.nomorPermohonan.toLowerCase().includes(query) ||
        entry.olehNama.toLowerCase().includes(query) ||
        entry.catatan.toLowerCase().includes(query) ||
        STATUS_LABELS[entry.keStatus].toLowerCase().includes(query);
      if (!match) return false;
    }

    return true;
  });
}

export interface ProgressPhaseInfo {
  id: string;
  label: string;
  completed: boolean;
  current: boolean;
}

/**
 * Mengembalikan ringkasan fase alur permohonan untuk halaman Lacak Permohonan.
 */
export function getTrackingPhases(
  status: StatusPermohonan,
): ProgressPhaseInfo[] {
  const rankMap: Record<StatusPermohonan, number> = {
    BERKAS_DITERIMA: 1,
    TIDAK_LENGKAP: 1,
    LENGKAP: 1,
    JADWAL_DIPILIH: 2,
    SPS_TERBIT: 2,
    MENUNGGU_BAYAR: 2,
    LUNAS: 2,
    BATAL: 2,
    SURAT_TUGAS_TERBIT: 3,
    PENGUKURAN_BERHASIL: 3,
    PENGUKURAN_GAGAL: 3,
    PENGOLAHAN_DATA: 4,
    VERIFIKASI_LOLOS: 4,
    VERIFIKASI_GAGAL: 4,
    BERKAS_DITUTUP: 5,
    KUTIPAN_PBT_DISERAHKAN: 5,
  };
  const currentRank = rankMap[status];
  const isTerminal =
    status === "KUTIPAN_PBT_DISERAHKAN" ||
    status === "BERKAS_DITUTUP" ||
    status === "BATAL";

  const phases = [
    { id: "loket", label: "1. Penerimaan & Validasi", rank: 1 },
    { id: "jadwal", label: "2. Jadwal & PNBP", rank: 2 },
    { id: "lapangan", label: "3. Surat Tugas & Ukur", rank: 3 },
    { id: "verifikasi", label: "4. Pengolahan & Verifikasi Kartir", rank: 4 },
    { id: "serah", label: "5. Penutupan / Penyerahan PBT", rank: 5 },
  ];

  return phases.map((phase) => ({
    id: phase.id,
    label: phase.label,
    completed: isTerminal
      ? phase.rank <= currentRank
      : phase.rank < currentRank,
    current: !isTerminal && phase.rank === currentRank,
  }));
}
