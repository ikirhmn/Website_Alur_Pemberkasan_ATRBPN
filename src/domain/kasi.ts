import { extractDatePart, getAsnAvailabilityForDate } from "./loket";
import {
  STATUS_PERMOHONAN,
  type Permohonan,
  type PublicUser,
  type SkorPetugasValue,
  type StatusLog,
  type StatusPermohonan,
} from "./types";
import { STATUS_LABELS } from "./workflow";

const ACTIVE_WORKLOAD_STATUSES: ReadonlySet<StatusPermohonan> = new Set([
  "LUNAS",
  "SURAT_TUGAS_TERBIT",
  "PENGUKURAN_BERHASIL",
  "PENGOLAHAN_DATA",
  "VERIFIKASI_GAGAL",
]);

const BA_LAPANGAN_DONE_STATUSES: ReadonlySet<StatusPermohonan> = new Set([
  "PENGUKURAN_BERHASIL",
  "PENGOLAHAN_DATA",
  "VERIFIKASI_LOLOS",
  "VERIFIKASI_GAGAL",
  "BERKAS_DITUTUP",
  "KUTIPAN_PBT_DISERAHKAN",
]);

const VERIFIKASI_SELESAI_STATUSES: ReadonlySet<StatusPermohonan> = new Set([
  "VERIFIKASI_LOLOS",
  "BERKAS_DITUTUP",
  "KUTIPAN_PBT_DISERAHKAN",
  "BATAL",
]);

export function getJakartaDateStr(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getJakartaMonthStr(date: Date = new Date()): string {
  return getJakartaDateStr(date).slice(0, 7);
}

export function addDaysToYmd(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export interface WeekBounds {
  monday: string;
  sunday: string;
  days: string[];
}

export function getWeekBounds(dateStr: string): WeekBounds {
  const [y, m, d] = dateStr.split("-").map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 = Minggu, 1 = Senin ... 6 = Sabtu
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDaysToYmd(dateStr, diffToMonday);
  const days: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(addDaysToYmd(monday, i));
  }
  return {
    monday,
    sunday: days[6],
    days,
  };
}

export function generateNomorSuratTugas(
  existing: Pick<Permohonan, "suratTugas">[],
  year = new Date().getFullYear(),
): string {
  const prefix = `ST/${year}/BPN-5203/`;
  let maxSeq = 0;
  for (const item of existing) {
    const nomor = item.suratTugas?.nomorSuratTugas;
    if (nomor && nomor.startsWith(prefix)) {
      const seq = Number.parseInt(nomor.slice(prefix.length), 10);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(3, "0")}`;
}

export function computePetugasWorkload(
  petugasId: string,
  permohonanList: Permohonan[],
  excludePermohonanId?: string,
): number {
  return permohonanList.filter(
    (p) =>
      p.id !== excludePermohonanId &&
      p.petugasId === petugasId &&
      ACTIVE_WORKLOAD_STATUSES.has(p.status),
  ).length;
}

export interface PetugasRecommendationCandidate {
  user: PublicUser;
  available: boolean;
  conflictingNomor?: string;
  activeWorkload: number;
}

export interface PetugasRecommendationResult {
  recommendedUser: PublicUser | null;
  candidates: PetugasRecommendationCandidate[];
}

export function recommendPetugasForPermohonan(
  permohonan: Permohonan,
  users: PublicUser[],
  permohonanList: Permohonan[],
): PetugasRecommendationResult {
  if (permohonan.jenisPetugas === "KJSB") {
    const activeKjsb = users
      .filter((u) => u.aktif && u.role === "KJSB")
      .map((user) => ({
        user,
        available: true,
        activeWorkload: computePetugasWorkload(
          user.id,
          permohonanList,
          permohonan.id,
        ),
      }))
      .sort(
        (a, b) =>
          a.activeWorkload - b.activeWorkload ||
          a.user.nama.localeCompare(b.user.nama, "id"),
      );

    const assignedMatch = permohonan.petugasId
      ? (activeKjsb.find((c) => c.user.id === permohonan.petugasId)?.user ??
        null)
      : null;

    return {
      recommendedUser: assignedMatch ?? activeKjsb[0]?.user ?? null,
      candidates: activeKjsb,
    };
  }

  const jadwalDate = extractDatePart(permohonan.jadwal) ?? "";
  const availability = getAsnAvailabilityForDate(
    users,
    permohonanList,
    jadwalDate,
    permohonan.id,
  );

  const candidates: PetugasRecommendationCandidate[] = availability
    .map((entry) => ({
      user: entry.user,
      available: jadwalDate ? entry.available : true,
      conflictingNomor: entry.conflictingNomor,
      activeWorkload: computePetugasWorkload(
        entry.user.id,
        permohonanList,
        permohonan.id,
      ),
    }))
    .sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (a.activeWorkload !== b.activeWorkload) {
        return a.activeWorkload - b.activeWorkload;
      }
      return a.user.nama.localeCompare(b.user.nama, "id");
    });

  const firstAvailable = candidates.find((c) => c.available)?.user ?? null;

  return {
    recommendedUser: firstAvailable,
    candidates,
  };
}

export type PeringatanKode = "BA_BELUM_DIBUAT" | "VERIFIKASI_LEWAT_H1";

export interface PeringatanKasi {
  kode: PeringatanKode;
  label: string;
  detail: string;
}

export function hasBeritaAcaraLapangan(permohonan: Permohonan): boolean {
  return (
    Boolean(permohonan.beritaAcaraLapanganAt) ||
    BA_LAPANGAN_DONE_STATUSES.has(permohonan.status)
  );
}

/**
 * Menghasilkan daftar peringatan otomatis (badge merah) untuk Kasi:
 * 1. Berita Acara Lapangan belum dibuat di hari yang sama dengan pengukuran (atau sudah lewat).
 * 2. Verifikasi belum dilakukan sampai H+1 setelah jadwal ukur.
 */
export function getPeringatanOtomatis(
  permohonan: Permohonan,
  todayDateStr: string = getJakartaDateStr(),
): PeringatanKasi[] {
  if (permohonan.status === "BATAL") return [];
  const jadwalDate = extractDatePart(permohonan.jadwal);
  if (!jadwalDate) return [];

  const warnings: PeringatanKasi[] = [];

  // 1. BA Lapangan belum dibuat pada hari pengukuran (jadwalDate <= todayDateStr)
  if (
    todayDateStr >= jadwalDate &&
    !hasBeritaAcaraLapangan(permohonan) &&
    ["LUNAS", "SURAT_TUGAS_TERBIT", "PENGUKURAN_GAGAL"].includes(
      permohonan.status,
    )
  ) {
    warnings.push({
      kode: "BA_BELUM_DIBUAT",
      label: "BA Lapangan Belum Dibuat",
      detail: `Jadwal pengukuran ${jadwalDate} belum dilengkapi Berita Acara Lapangan.`,
    });
  }

  // 2. Verifikasi belum dilakukan sampai H+1 setelah jadwal ukur
  const hPlus1 = addDaysToYmd(jadwalDate, 1);
  if (
    todayDateStr >= hPlus1 &&
    !VERIFIKASI_SELESAI_STATUSES.has(permohonan.status) &&
    [
      "LUNAS",
      "SURAT_TUGAS_TERBIT",
      "PENGUKURAN_BERHASIL",
      "PENGUKURAN_GAGAL",
      "PENGOLAHAN_DATA",
      "VERIFIKASI_GAGAL",
    ].includes(permohonan.status)
  ) {
    warnings.push({
      kode: "VERIFIKASI_LEWAT_H1",
      label: "Verifikasi Lewat H+1",
      detail: `Batas verifikasi H+1 (${hPlus1}) setelah jadwal ukur ${jadwalDate} telah terlewati.`,
    });
  }

  return warnings;
}

export function findScheduleConflicts(
  permohonanList: Permohonan[],
): Map<string, string[]> {
  const grouped = new Map<string, Permohonan[]>();
  for (const item of permohonanList) {
    if (item.status === "BATAL" || !item.petugasId || !item.jadwal) continue;
    const datePart = extractDatePart(item.jadwal);
    if (!datePart) continue;
    const key = `${item.petugasId}::${datePart}`;
    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }

  const conflicts = new Map<string, string[]>();
  for (const list of grouped.values()) {
    if (list.length > 1) {
      for (const item of list) {
        const others = list.filter((o) => o.id !== item.id).map((o) => o.nomor);
        conflicts.set(item.id, others);
      }
    }
  }
  return conflicts;
}

export interface KasiDashboardStats {
  totalPermohonan: number;
  jadwalHariIni: Permohonan[];
  jadwalMingguIni: Permohonan[];
  antrianVerifikasiKartir: Permohonan[];
  berkasTerlambat: Array<{
    permohonan: Permohonan;
    peringatan: PeringatanKasi[];
  }>;
  siapPenugasan: Permohonan[];
  countByStatus: Record<StatusPermohonan, number>;
}

export function computeKasiDashboardStats(
  permohonanList: Permohonan[],
  todayDateStr: string = getJakartaDateStr(),
): KasiDashboardStats {
  const { monday, sunday } = getWeekBounds(todayDateStr);
  const countByStatus = {} as Record<StatusPermohonan, number>;
  for (const st of STATUS_PERMOHONAN) {
    countByStatus[st] = 0;
  }

  const jadwalHariIni: Permohonan[] = [];
  const jadwalMingguIni: Permohonan[] = [];
  const antrianVerifikasiKartir: Permohonan[] = [];
  const siapPenugasan: Permohonan[] = [];
  const berkasTerlambat: Array<{
    permohonan: Permohonan;
    peringatan: PeringatanKasi[];
  }> = [];

  for (const item of permohonanList) {
    countByStatus[item.status] = (countByStatus[item.status] ?? 0) + 1;

    const jadwalDate = extractDatePart(item.jadwal);
    if (jadwalDate && item.status !== "BATAL") {
      if (jadwalDate === todayDateStr) {
        jadwalHariIni.push(item);
      }
      if (jadwalDate >= monday && jadwalDate <= sunday) {
        jadwalMingguIni.push(item);
      }
    }

    if (
      item.status === "PENGOLAHAN_DATA" ||
      item.status === "VERIFIKASI_GAGAL"
    ) {
      antrianVerifikasiKartir.push(item);
    }

    if (item.status === "LUNAS") {
      siapPenugasan.push(item);
    }

    const warnings = getPeringatanOtomatis(item, todayDateStr);
    if (warnings.length > 0) {
      berkasTerlambat.push({ permohonan: item, peringatan: warnings });
    }
  }

  return {
    totalPermohonan: permohonanList.length,
    jadwalHariIni,
    jadwalMingguIni,
    antrianVerifikasiKartir,
    berkasTerlambat,
    siapPenugasan,
    countByStatus,
  };
}

export interface PetugasScoringRow {
  user: PublicUser;
  totalDitugaskan: number;
  tugasSelesai: number;
  ketepatanWaktuPersen: number | null;
  verifikasiGagalCount: number;
  rataRataSkor: number | null;
  jumlahDinilai: number;
  pekerjaan: Permohonan[];
}

const SELESAI_PETUGAS_STATUSES: ReadonlySet<StatusPermohonan> = new Set([
  "VERIFIKASI_LOLOS",
  "BERKAS_DITUTUP",
  "KUTIPAN_PBT_DISERAHKAN",
]);

export function computePetugasScoringSummary(
  users: PublicUser[],
  permohonanList: Permohonan[],
  logs: StatusLog[],
  todayDateStr: string = getJakartaDateStr(),
): PetugasScoringRow[] {
  const officers = users.filter(
    (u) => u.role === "PETUGAS_UKUR" || u.role === "KJSB",
  );

  return officers.map((user) => {
    const assigned = permohonanList.filter(
      (p) => p.petugasId === user.id && p.status !== "BATAL",
    );
    const assignedIds = new Set(assigned.map((p) => p.id));

    const selesaiList = assigned.filter((p) =>
      SELESAI_PETUGAS_STATUSES.has(p.status),
    );

    // Ketepatan waktu: persentase pekerjaan selesai (atau sudah diukur/diverifikasi) yang tidak melewati H+1
    let onTimeCount = 0;
    let evaluatedTimingCount = 0;
    for (const item of assigned) {
      const jadwalDate = extractDatePart(item.jadwal);
      if (!jadwalDate) continue;
      const hPlus1 = addDaysToYmd(jadwalDate, 1);

      if (SELESAI_PETUGAS_STATUSES.has(item.status)) {
        evaluatedTimingCount += 1;
        const doneDate = extractDatePart(item.verifikasiAt ?? item.updatedAt);
        if (!doneDate || doneDate <= hPlus1) {
          onTimeCount += 1;
        }
      } else if (todayDateStr > hPlus1) {
        evaluatedTimingCount += 1;
      }
    }

    const ketepatanWaktuPersen =
      evaluatedTimingCount > 0
        ? Math.round((onTimeCount / evaluatedTimingCount) * 100)
        : null;

    const failedLogIds = new Set(
      logs
        .filter(
          (l) =>
            assignedIds.has(l.permohonanId) &&
            l.keStatus === "VERIFIKASI_GAGAL",
        )
        .map((l) => l.permohonanId),
    );
    for (const item of assigned) {
      if (item.status === "VERIFIKASI_GAGAL") {
        failedLogIds.add(item.id);
      }
    }

    const scored = assigned.filter((p) => p.penilaianPetugas !== undefined);
    const totalSkor = scored.reduce(
      (sum, p) => sum + (p.penilaianPetugas?.skor ?? 0),
      0,
    );
    const rataRataSkor =
      scored.length > 0
        ? Math.round((totalSkor / scored.length) * 10) / 10
        : null;

    return {
      user,
      totalDitugaskan: assigned.length,
      tugasSelesai: selesaiList.length,
      ketepatanWaktuPersen,
      verifikasiGagalCount: failedLogIds.size,
      rataRataSkor,
      jumlahDinilai: scored.length,
      pekerjaan: assigned,
    };
  });
}

export interface LaporanPetugasRow {
  petugasId: string;
  nama: string;
  role: string;
  totalTugas: number;
  selesai: number;
  berjalan: number;
  verifikasiGagal: number;
  rataRataSkor: number | null;
}

export interface LaporanTunggakanRow {
  permohonan: Permohonan;
  petugasNama: string;
  peringatan: PeringatanKasi[];
}

export interface LaporanBulananData {
  bulan: string;
  totalBerkas: number;
  rekapPerStatus: Array<{
    status: StatusPermohonan;
    label: string;
    jumlah: number;
  }>;
  rekapPerPetugas: LaporanPetugasRow[];
  daftarTunggakan: LaporanTunggakanRow[];
}

function getPermohonanMonth(item: Permohonan): string {
  const source = item.jadwal ?? item.createdAt;
  return source.slice(0, 7);
}

export function computeLaporanBulanan(
  permohonanList: Permohonan[],
  users: PublicUser[],
  logs: StatusLog[],
  monthFilter: string,
  todayDateStr: string = getJakartaDateStr(),
): LaporanBulananData {
  const filtered =
    monthFilter === "SEMUA"
      ? permohonanList
      : permohonanList.filter((p) => getPermohonanMonth(p) === monthFilter);

  const countMap = new Map<StatusPermohonan, number>();
  for (const st of STATUS_PERMOHONAN) countMap.set(st, 0);
  for (const item of filtered) {
    countMap.set(item.status, (countMap.get(item.status) ?? 0) + 1);
  }

  const rekapPerStatus = STATUS_PERMOHONAN.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    jumlah: countMap.get(status) ?? 0,
  }));

  const scoringRows = computePetugasScoringSummary(
    users,
    filtered,
    logs,
    todayDateStr,
  );

  const rekapPerPetugas: LaporanPetugasRow[] = scoringRows.map((row) => ({
    petugasId: row.user.id,
    nama: row.user.nama,
    role: row.user.role,
    totalTugas: row.totalDitugaskan,
    selesai: row.tugasSelesai,
    berjalan: row.totalDitugaskan - row.tugasSelesai,
    verifikasiGagal: row.verifikasiGagalCount,
    rataRataSkor: row.rataRataSkor,
  }));

  const userMap = new Map(users.map((u) => [u.id, u.nama]));
  const daftarTunggakan: LaporanTunggakanRow[] = [];
  for (const item of filtered) {
    const warnings = getPeringatanOtomatis(item, todayDateStr);
    if (warnings.length > 0) {
      daftarTunggakan.push({
        permohonan: item,
        petugasNama: item.petugasId
          ? (userMap.get(item.petugasId) ?? item.petugasId)
          : "Belum ditugaskan",
        peringatan: warnings,
      });
    }
  }

  return {
    bulan: monthFilter,
    totalBerkas: filtered.length,
    rekapPerStatus,
    rekapPerPetugas,
    daftarTunggakan,
  };
}

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function generateLaporanCsv(
  laporan: LaporanBulananData,
  periodeLabel: string,
): string {
  const lines: string[] = [];

  lines.push(
    [
      "LAPORAN SEKSI SURVEI DAN PEMETAAN (BPN)",
      `Periode: ${periodeLabel}`,
      `Total Berkas: ${laporan.totalBerkas}`,
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  lines.push("");

  lines.push("REKAP PER STATUS");
  lines.push(
    ["Kode Status", "Label Status", "Jumlah"].map(escapeCsvCell).join(","),
  );
  for (const row of laporan.rekapPerStatus) {
    lines.push(
      [row.status, row.label, row.jumlah].map(escapeCsvCell).join(","),
    );
  }
  lines.push("");

  lines.push("REKAP PER PETUGAS");
  lines.push(
    [
      "Nama Petugas",
      "Peran",
      "Total Tugas",
      "Selesai",
      "Dalam Proses",
      "Verifikasi Gagal",
      "Rata-rata Skor (1-5)",
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  for (const row of laporan.rekapPerPetugas) {
    lines.push(
      [
        row.nama,
        row.role,
        row.totalTugas,
        row.selesai,
        row.berjalan,
        row.verifikasiGagal,
        row.rataRataSkor ?? "-",
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }
  lines.push("");

  lines.push("DAFTAR TUNGGAKAN & PERINGATAN");
  lines.push(
    [
      "Nomor Permohonan",
      "Pemohon",
      "Status",
      "Jadwal Ukur",
      "Petugas",
      "Peringatan",
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  for (const item of laporan.daftarTunggakan) {
    lines.push(
      [
        item.permohonan.nomor,
        item.permohonan.namaPemohon,
        item.permohonan.status,
        item.permohonan.jadwal ?? "-",
        item.petugasNama,
        item.peringatan.map((w) => w.label).join("; "),
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  return `\uFEFF${lines.join("\r\n")}`;
}

export function isValidSkorPetugas(skor: number): skor is SkorPetugasValue {
  return Number.isInteger(skor) && skor >= 1 && skor <= 5;
}
