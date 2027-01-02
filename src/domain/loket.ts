import {
  STATUS_PERMOHONAN,
  VALIDASI_ITEM_KEYS,
  type Koordinat,
  type Permohonan,
  type PublicUser,
  type StatusPermohonan,
  type ValidasiItemKey,
} from "./types";

export interface ValidasiChecklistDefinition {
  key: ValidasiItemKey;
  kode: string;
  label: string;
}

export const VALIDASI_CHECKLIST_ITEMS: readonly ValidasiChecklistDefinition[] =
  [
    {
      key: "a",
      kode: "a",
      label: "Surat permohonan terisi lengkap dan ditandatangani",
    },
    {
      key: "b",
      kode: "b",
      label: "Nama dan NIK sesuai KTP/Dukcapil",
    },
    {
      key: "c",
      kode: "c",
      label: "Email/WhatsApp berhasil dites",
    },
    {
      key: "d",
      kode: "d",
      label: "Koordinat/share location dapat diakses",
    },
    {
      key: "e",
      kode: "e",
      label: "Foto patok adalah batas/patok permanen",
    },
    {
      key: "f",
      kode: "f",
      label: "Jumlah foto patok sesuai jumlah titik batas dan tidak duplikat",
    },
    {
      key: "g",
      kode: "g",
      label:
        "Surat Pernyataan Penutupan Berkas dan Tidak Menuntut Pengembalian PNBP lengkap, bertanggal, bertanda tangan, bermaterai",
    },
    {
      key: "h",
      kode: "h",
      label:
        "Surat Pernyataan Pemasangan Tanda Batas dan Persetujuan Pemilik Berbatasan ada",
    },
  ];

export function createEmptyValidasiItems(): Record<ValidasiItemKey, boolean> {
  return {
    a: false,
    b: false,
    c: false,
    d: false,
    e: false,
    f: false,
    g: false,
    h: false,
  };
}

export function allValidasiChecked(
  items: Record<ValidasiItemKey, boolean>,
): boolean {
  return VALIDASI_ITEM_KEYS.every((k) => items[k] === true);
}

export function isValidNik16(nik: string): boolean {
  return /^\d{16}$/.test(nik.trim());
}

export function generateNomorPermohonan(
  existing: Pick<Permohonan, "nomor">[],
  year = new Date().getFullYear(),
): string {
  const prefix = `${year}/BPN-5203/`;
  let maxSeq = 0;
  for (const item of existing) {
    if (item.nomor.startsWith(prefix)) {
      const seqPart = item.nomor.slice(prefix.length);
      const parsed = Number.parseInt(seqPart, 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  const nextSeq = String(maxSeq + 1).padStart(3, "0");
  return `${prefix}${nextSeq}`;
}

export interface ParsedKoordinatResult {
  koordinat: Koordinat;
  shareLocationUrl?: string;
}

/**
 * Mengurai koordinat dari format "lat, lng" atau link share location Google Maps.
 */
export function parseKoordinatInput(raw: string): ParsedKoordinatResult | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isUrl = /^https?:\/\//i.test(trimmed);

  // Format langsung: "-6.890241, 107.596812" atau "-6.890241 107.596812"
  const directMatch = trimmed.match(
    /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/,
  );
  if (directMatch) {
    const lat = Number.parseFloat(directMatch[1]);
    const lng = Number.parseFloat(directMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { koordinat: { lat, lng } };
    }
  }

  // Format URL Google Maps: @lat,lng atau ?q=lat,lng atau ll=lat,lng
  const urlPatterns = [
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /[?&](?:q|ll|query|destination)=(-?\d{1,2}\.\d+)(?:%2C|,|\s)+(-?\d{1,3}\.\d+)/i,
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
  ];

  for (const regex of urlPatterns) {
    const match = trimmed.match(regex);
    if (match) {
      const lat = Number.parseFloat(match[1]);
      const lng = Number.parseFloat(match[2]);
      if (isValidLatLng(lat, lng)) {
        return {
          koordinat: { lat, lng },
          shareLocationUrl: isUrl ? trimmed : undefined,
        };
      }
    }
  }

  return null;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Memastikan tanggal YYYY-MM-DD jatuh pada hari kerja Senin–Jumat.
 */
export function isWeekday(dateStr: string): boolean {
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return false;
  }
  const dayOfWeek = dt.getUTCDay(); // 0 = Minggu, 6 = Sabtu
  return dayOfWeek >= 1 && dayOfWeek <= 5;
}

export function extractDatePart(isoOrDate: string | null): string | null {
  if (!isoOrDate) return null;
  const match = isoOrDate.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

export interface AsnAvailabilityItem {
  user: PublicUser;
  available: boolean;
  conflictingNomor?: string;
}

export function getAsnAvailabilityForDate(
  users: PublicUser[],
  permohonanList: Permohonan[],
  dateStr: string,
  excludePermohonanId?: string,
): AsnAvailabilityItem[] {
  const activeAsn = users.filter((u) => u.aktif && u.role === "PETUGAS_UKUR");

  return activeAsn.map((user) => {
    const conflict = permohonanList.find((p) => {
      if (p.id === excludePermohonanId) return false;
      if (p.status === "BATAL") return false;
      if (p.jenisPetugas !== "ASN" || p.petugasId !== user.id) return false;
      return extractDatePart(p.jadwal) === dateStr;
    });

    return {
      user,
      available: !conflict,
      conflictingNomor: conflict?.nomor,
    };
  });
}

export interface CalculatedSpsDates {
  tenggatBayar: string;
  tanggalPemberitahuan: string;
}

function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map((v) => Number.parseInt(v, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/**
 * Menghitung tenggat bayar SPS = H-1 jadwal ukur dan tanggal pemberitahuan = H-7 jadwal ukur.
 */
export function calculateSpsDates(jadwalIso: string): CalculatedSpsDates {
  const datePart = extractDatePart(jadwalIso);
  if (!datePart) {
    throw new Error("Jadwal pengukuran belum ditetapkan.");
  }
  const hMinus1 = addDaysToDateStr(datePart, -1);
  const hMinus7 = addDaysToDateStr(datePart, -7);

  return {
    tenggatBayar: `${hMinus1}T16:00:00+08:00`,
    tanggalPemberitahuan: `${hMinus7}T09:00:00+08:00`,
  };
}

export function formatRupiah(nominal: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(nominal);
}

export function normalizeWhatsappPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith("8")) {
    return `62${digits}`;
  }
  return digits;
}

export interface SpsNotificationLinks {
  waUrl: string;
  mailtoUrl: string;
  subject: string;
  messageText: string;
}

export function buildSpsNotificationLinks(
  permohonan: Permohonan,
): SpsNotificationLinks {
  const nomorSps = permohonan.sps?.nomorSps ?? "-";
  const nominalText = permohonan.sps
    ? formatRupiah(permohonan.sps.nominal)
    : "-";
  const tenggatText = permohonan.sps?.tenggatBayar
    ? new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Makassar",
      }).format(new Date(permohonan.sps.tenggatBayar))
    : "-";
  const jadwalText = permohonan.jadwal
    ? new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "Asia/Makassar",
      }).format(new Date(permohonan.jadwal))
    : "-";

  const subject = `Pemberitahuan Pembayaran SPS Pengukuran · ${permohonan.nomor}`;
  const messageText = [
    `Yth. Bapak/Ibu ${permohonan.namaPemohon},`,
    "",
    "Berikut kami sampaikan Surat Perintah Setor (SPS) Layanan Pengukuran Terjadwal Kantor Pertanahan:",
    `- Nomor Permohonan: ${permohonan.nomor}`,
    `- Nomor SPS: ${nomorSps}`,
    `- Nominal PNBP: ${nominalText}`,
    `- Batas Pembayaran (H-1): ${tenggatText} WITA`,
    `- Jadwal Pengukuran: ${jadwalText} WITA`,
    `- Lokasi Bidang: ${permohonan.alamatLokasi}`,
    "",
    "Mohon segera melakukan pembayaran sebelum tenggat agar jadwal pengukuran tidak dibatalkan otomatis oleh sistem.",
    "",
    "Hormat kami,",
    "Loket Pelayanan Kantor Pertanahan (BPN)",
  ].join("\n");

  const waDigits = normalizeWhatsappPhone(permohonan.kontakWa);
  const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(
    messageText,
  )}`;
  const mailtoUrl = `mailto:${encodeURIComponent(
    permohonan.kontakEmail,
  )}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(
    messageText,
  )}`;

  return { waUrl, mailtoUrl, subject, messageText };
}

export function findOverdueMenungguBayar(
  permohonanList: Permohonan[],
  nowIso: string = new Date().toISOString(),
): Permohonan[] {
  const nowMs = new Date(nowIso).getTime();
  return permohonanList.filter((p) => {
    if (p.status !== "MENUNGGU_BAYAR") return false;
    if (!p.sps?.tenggatBayar) return false;
    const deadlineMs = new Date(p.sps.tenggatBayar).getTime();
    return Number.isFinite(deadlineMs) && deadlineMs < nowMs;
  });
}

export function isHampirLewatTenggat(
  permohonan: Permohonan,
  nowIso: string = new Date().toISOString(),
  thresholdHours = 120,
): boolean {
  if (permohonan.status !== "MENUNGGU_BAYAR") return false;
  if (!permohonan.sps?.tenggatBayar) return false;
  const nowMs = new Date(nowIso).getTime();
  const deadlineMs = new Date(permohonan.sps.tenggatBayar).getTime();
  if (!Number.isFinite(deadlineMs)) return false;
  const diffHours = (deadlineMs - nowMs) / (1000 * 60 * 60);
  return diffHours >= 0 && diffHours <= thresholdHours;
}

export interface LoketDashboardStats {
  countByStatus: Record<StatusPermohonan, number>;
  belumDicek: Permohonan[];
  menungguBayar: Permohonan[];
  hampirLewatTenggat: Permohonan[];
  siapJadwal: Permohonan[];
  siapSps: Permohonan[];
}

export function computeLoketDashboardStats(
  permohonanList: Permohonan[],
  nowIso: string = new Date().toISOString(),
): LoketDashboardStats {
  const countByStatus = {} as Record<StatusPermohonan, number>;
  for (const st of STATUS_PERMOHONAN) {
    countByStatus[st] = 0;
  }
  for (const item of permohonanList) {
    countByStatus[item.status] = (countByStatus[item.status] ?? 0) + 1;
  }

  const belumDicek = permohonanList.filter(
    (p) => p.status === "BERKAS_DITERIMA" || p.status === "TIDAK_LENGKAP",
  );
  const menungguBayar = permohonanList.filter(
    (p) => p.status === "MENUNGGU_BAYAR" || p.status === "SPS_TERBIT",
  );
  const hampirLewatTenggat = permohonanList.filter((p) =>
    isHampirLewatTenggat(p, nowIso),
  );
  const siapJadwal = permohonanList.filter(
    (p) => p.status === "LENGKAP" || p.status === "PENGUKURAN_GAGAL",
  );
  const siapSps = permohonanList.filter((p) => p.status === "JADWAL_DIPILIH");

  return {
    countByStatus,
    belumDicek,
    menungguBayar,
    hampirLewatTenggat,
    siapJadwal,
    siapSps,
  };
}
