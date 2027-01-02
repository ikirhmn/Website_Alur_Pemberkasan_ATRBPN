import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Layers,
  MapPin,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { buildMapUrl } from "../../domain/lapangan";
import type {
  KeputusanVerifikasiKartir,
  Permohonan,
  PublicUser,
} from "../../domain/types";
import { formatKoordinat, maskNik } from "../../domain/workflow";
import type { VerifikasiKartirInput } from "../../services/dataService";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";

interface VerifikasiKartirViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  initialSelectedId?: string;
  onVerifikasi: (
    permohonanId: string,
    input: VerifikasiKartirInput,
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
  onNavigatePenutupan?: (permohonanId: string) => void;
}

type QueueTab = "antrian" | "perbaikan" | "selesai";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VerifikasiKartirView({
  permohonanList,
  petugasOptions,
  initialSelectedId,
  onVerifikasi,
  onOpenDetail,
  onNavigatePenutupan,
}: VerifikasiKartirViewProps) {
  const petugasMap = useMemo(
    () => new Map(petugasOptions.map((u) => [u.id, u.nama])),
    [petugasOptions],
  );

  const antrianList = useMemo(
    () =>
      permohonanList.filter(
        (p) => p.status === "PENGOLAHAN_DATA" && !p.perluPerbaikanPemetaan,
      ),
    [permohonanList],
  );

  const perbaikanList = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === "PENGOLAHAN_DATA" && p.perluPerbaikanPemetaan === true,
      ),
    [permohonanList],
  );

  const selesaiList = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === "VERIFIKASI_LOLOS" || p.status === "VERIFIKASI_GAGAL",
      ),
    [permohonanList],
  );

  const [queueTab, setQueueTab] = useState<QueueTab>("antrian");
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    return (
      antrianList[0]?.id ?? perbaikanList[0]?.id ?? selesaiList[0]?.id ?? ""
    );
  });

  useEffect(() => {
    if (!initialSelectedId) return;
    const match = permohonanList.find((p) => p.id === initialSelectedId);
    if (!match) return;
    setSelectedId(match.id);
    if (match.status === "PENGOLAHAN_DATA" && match.perluPerbaikanPemetaan) {
      setQueueTab("perbaikan");
    } else if (match.status === "PENGOLAHAN_DATA") {
      setQueueTab("antrian");
    } else if (
      match.status === "VERIFIKASI_LOLOS" ||
      match.status === "VERIFIKASI_GAGAL"
    ) {
      setQueueTab("selesai");
    }
  }, [initialSelectedId, permohonanList]);

  const activeList = useMemo(() => {
    if (queueTab === "antrian") return antrianList;
    if (queueTab === "perbaikan") return perbaikanList;
    return selesaiList;
  }, [queueTab, antrianList, perbaikanList, selesaiList]);

  const selected = useMemo(
    () => activeList.find((p) => p.id === selectedId) ?? activeList[0] ?? null,
    [activeList, selectedId],
  );

  const [keputusan, setKeputusan] =
    useState<KeputusanVerifikasiKartir>("LOLOS");
  const [tidakTumpangTindih, setTidakTumpangTindih] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setKeputusan("LOLOS");
    setTidakTumpangTindih(false);
    setCatatan("");
    setErrorMessage(null);
  }, [selected?.id, selected?.status, selected?.perluPerbaikanPemetaan]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (keputusan === "LOLOS" && !tidakTumpangTindih) {
      setErrorMessage(
        "Centang kotak konfirmasi bahwa bidang tidak tumpang tindih dengan bidang terdaftar sebelum menyatakan lolos.",
      );
      return;
    }

    if (
      (keputusan === "PERBAIKAN_PEMETAAN" || keputusan === "GAGAL") &&
      catatan.trim().length < 3
    ) {
      setErrorMessage(
        "Catatan perbaikan atau alasan kegagalan wajib diisi (minimal 3 karakter).",
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onVerifikasi(selected.id, {
        keputusan,
        tidakTumpangTindih,
        catatan,
      });
      if (keputusan === "PERBAIKAN_PEMETAAN") {
        setQueueTab("perbaikan");
        setSelectedId(updated.id);
        setSuccessMessage(
          `Berkas ${updated.nomor} dikembalikan ke petugas (${
            updated.jenisPetugas ?? "ASN"
          }) untuk perbaikan pemetaan dan muncul kembali di Tugas saya petugas.`,
        );
      } else if (keputusan === "LOLOS") {
        setQueueTab("selesai");
        setSelectedId(updated.id);
        setSuccessMessage(
          `Pemeriksaan gambar berkas ${updated.nomor} dinyatakan lolos. Hasil kini siap diserahkan oleh loket.`,
        );
      } else {
        setQueueTab("selesai");
        setSelectedId(updated.id);
        setSuccessMessage(
          `Pemeriksaan gambar berkas ${updated.nomor} dinyatakan gagal. Lanjutkan ke penutupan berkas.`,
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan hasil pemeriksaan gambar.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Periksa <TermTooltip term="Gambar kartir" /> (Petugas Ukur &amp;{" "}
          <TermTooltip term="KJSB" />)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Periksa gambar hasil pengukuran dan{" "}
          <TermTooltip term="Berita acara" /> dari petugas kantor maupun mitra{" "}
          <TermTooltip term="KJSB" />. Pastikan bidang tidak tumpang tindih
          sebelum meloloskan ke tahap penyerahan hasil.
        </p>
      </section>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex items-start gap-2.5"
        >
          <CheckCircle2
            className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Antrian */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-2 border-b border-slate-200 bg-slate-50 grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setQueueTab("antrian")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                queueTab === "antrian"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Antrean ({antrianList.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab("perbaikan")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                queueTab === "perbaikan"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Perbaikan ({perbaikanList.length})
            </button>
            <button
              type="button"
              onClick={() => setQueueTab("selesai")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                queueTab === "selesai"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Selesai ({selesaiList.length})
            </button>
          </div>

          {activeList.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              {queueTab === "antrian"
                ? "Belum ada tugas. Semua sudah beres."
                : queueTab === "perbaikan"
                  ? "Tidak ada berkas yang sedang menunggu perbaikan pemetaan."
                  : "Belum ada riwayat pemeriksaan pada daftar ini."}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
              {activeList.map((item) => {
                const isSelected = item.id === selected?.id;
                const petugasNama = item.petugasId
                  ? (petugasMap.get(item.petugasId) ?? item.petugasId)
                  : "-";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setSuccessMessage(null);
                    }}
                    className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.namaPemohon}
                    </p>
                    <p className="text-sm text-slate-600 truncate">
                      {item.jenisPetugas ?? "ASN"} · {petugasNama}
                    </p>
                    {item.perluPerbaikanPemetaan && (
                      <p className="text-sm font-semibold text-amber-800">
                        Menunggu perbaikan petugas
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Detail Berkas & Keputusan Verifikasi */}
        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              Pilih berkas dari antrean di sebelah kiri untuk meninjau gambar
              hasil ukur dan berita acara.
            </div>
          ) : (
            <>
              {/* Ringkasan Identitas & Lokasi */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {selected.nomor}
                      </span>
                      <StatusBadge status={selected.status} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1.5">
                      {selected.namaPemohon}
                    </h3>
                    <p className="text-sm font-mono text-slate-600 mt-0.5">
                      NIK: {maskNik(selected.nik)} · Jalur:{" "}
                      {selected.jenisPetugas ?? "ASN"} · Pelaksana:{" "}
                      {selected.petugasId
                        ? (petugasMap.get(selected.petugasId) ??
                          selected.petugasId)
                        : "-"}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={buildMapUrl(
                        selected.koordinat,
                        selected.shareLocationUrl,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Peta bidang</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(selected.id)}
                      className="px-3.5 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Lihat berkas
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-slate-700">
                  <div className="flex items-start gap-2">
                    <MapPin
                      className="w-4 h-4 text-blue-800 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {selected.alamatLokasi}
                      </p>
                      <p className="font-mono text-slate-600 mt-0.5">
                        {formatKoordinat(selected.koordinat)}
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-slate-600">Jadwal pengukuran</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      {formatDateTimeId(selected.jadwal)} WITA
                    </p>
                  </div>
                </div>

                {selected.perluPerbaikanPemetaan &&
                  selected.catatanPerbaikanPemetaan && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 flex items-start gap-2.5">
                      <RotateCcw
                        className="w-4 h-4 text-amber-800 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-bold">
                          Sedang menunggu perbaikan pemetaan dari petugas
                        </p>
                        <p className="mt-0.5">
                          Catatan Kasi: {selected.catatanPerbaikanPemetaan}
                        </p>
                      </div>
                    </div>
                  )}
              </section>

              {/* Tinjauan Gambar Kartir & Berita Acara */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Layers
                        className="w-4 h-4 text-blue-800"
                        aria-hidden="true"
                      />
                      <h4 className="text-sm font-bold text-slate-900">
                        <TermTooltip term="Gambar kartir" /> / Gambar ukur
                      </h4>
                    </div>
                    {selected.pengolahanData && (
                      <span className="font-mono text-sm font-bold px-2.5 py-0.5 rounded-lg border border-slate-300 bg-slate-50 text-slate-800">
                        Versi {selected.pengolahanData.versi}
                      </span>
                    )}
                  </div>

                  {selected.pengolahanData ? (
                    <div className="space-y-3 text-sm">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                        <p className="font-semibold text-slate-900 break-all">
                          {selected.pengolahanData.gambarKartir.namaFile}
                        </p>
                        <p className="font-mono text-slate-600">
                          {selected.pengolahanData.gambarKartir.tipeMime} ·{" "}
                          {formatBytes(
                            selected.pengolahanData.gambarKartir.ukuranByte,
                          )}
                        </p>
                        <p className="text-slate-600">
                          Diunggah oleh{" "}
                          {selected.pengolahanData.disimpanOlehNama} (
                          {formatDateTimeId(selected.pengolahanData.disimpanAt)}
                          )
                        </p>
                      </div>

                      <div className="p-3 rounded-lg border border-slate-200 space-y-1">
                        <p className="text-slate-600 font-medium">
                          {selected.pengolahanData.versi === "ASN"
                            ? "Berita Acara Peningkatan Kualitas Data"
                            : "Berita Acara KJSB"}
                        </p>
                        <p className="font-semibold text-slate-900 break-all">
                          {selected.pengolahanData.beritaAcara.namaFile}
                        </p>
                      </div>

                      {selected.pengolahanData.versi === "ASN" && (
                        <ul className="space-y-1.5 text-slate-700">
                          <li className="flex items-center gap-2">
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              <TermTooltip term="Block adjustment" />:{" "}
                              {selected.pengolahanData.checkBlockAdjustment
                                ? "Sudah dicek"
                                : "Belum"}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Pemetaan spasial NIB:{" "}
                              {selected.pengolahanData.checkPemetaanSpasialNib
                                ? "Lengkap"
                                : "Belum"}
                            </span>
                          </li>
                          <li className="flex items-center gap-2">
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Kawasan hutan/perairan:{" "}
                              {selected.pengolahanData.checkTidakOverlapKawasan
                                ? "Tidak tumpang tindih"
                                : "Belum"}
                            </span>
                          </li>
                        </ul>
                      )}

                      {selected.pengolahanData.catatan && (
                        <p className="text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-200">
                          <strong>Catatan petugas:</strong>{" "}
                          {selected.pengolahanData.catatan}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Data pengolahan gambar tercatat sedang diperiksa
                      {selected.verifikasiAt
                        ? ` (terakhir diperbarui ${formatDateTimeId(selected.updatedAt)}).`
                        : "."}{" "}
                      Buka detail berkas bila perlu melihat riwayat lengkap.
                    </p>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                    <FileText
                      className="w-4 h-4 text-blue-800"
                      aria-hidden="true"
                    />
                    <h4 className="text-sm font-bold text-slate-900">
                      <TermTooltip term="Berita acara" /> pengukuran lapangan
                    </h4>
                  </div>

                  {selected.beritaAcaraLapangan ? (
                    <div className="space-y-3 text-sm">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-slate-600">Tanggal ukur</p>
                          <p className="font-mono font-semibold text-slate-900">
                            {selected.beritaAcaraLapangan.tanggalPengukuran}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-600">Hasil lapangan</p>
                          <p className="font-semibold text-emerald-700">
                            {selected.beritaAcaraLapangan.hasil === "BERHASIL"
                              ? "Berhasil diukur"
                              : "Gagal diukur"}
                          </p>
                        </div>
                      </div>

                      {selected.beritaAcaraLapangan.terlambat && (
                        <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-800 flex items-center gap-2">
                          <AlertTriangle
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            Berita acara dibuat melewati hari jadwal ukur
                          </span>
                        </div>
                      )}

                      {selected.beritaAcaraLapangan.patokList &&
                        selected.beritaAcaraLapangan.patokList.length > 0 && (
                          <div>
                            <p className="text-slate-600 font-medium mb-1">
                              Titik patok terlampir (
                              {selected.beritaAcaraLapangan.patokList.length})
                            </p>
                            <ul className="space-y-1.5">
                              {selected.beritaAcaraLapangan.patokList.map(
                                (ptk) => (
                                  <li
                                    key={ptk.id}
                                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                                  >
                                    <span className="font-mono font-semibold text-slate-900">
                                      {ptk.idPatok}
                                    </span>
                                    <span className="text-slate-600 truncate">
                                      {ptk.alatUkurNama} · {ptk.metodeUkurNama}
                                    </span>
                                  </li>
                                ),
                              )}
                            </ul>
                          </div>
                        )}

                      {(selected.beritaAcaraLapangan.sketsaBidang ||
                        selected.beritaAcaraLapangan
                          .sketsaBidangBersebelahan) && (
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                          {selected.beritaAcaraLapangan.sketsaBidang && (
                            <p className="truncate">
                              <strong>Sketsa bidang:</strong>{" "}
                              {
                                selected.beritaAcaraLapangan.sketsaBidang
                                  .namaFile
                              }
                            </p>
                          )}
                          {selected.beritaAcaraLapangan
                            .sketsaBidangBersebelahan && (
                            <p className="truncate">
                              <strong>Bidang bersebelahan:</strong>{" "}
                              {
                                selected.beritaAcaraLapangan
                                  .sketsaBidangBersebelahan.namaFile
                              }
                            </p>
                          )}
                        </div>
                      )}

                      {selected.beritaAcaraLapangan.catatan && (
                        <p className="text-slate-700">
                          <strong>Catatan berita acara:</strong>{" "}
                          {selected.beritaAcaraLapangan.catatan}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Waktu pembuatan berita acara lapangan tercatat pada:{" "}
                      <span className="font-mono">
                        {formatDateTimeId(
                          selected.beritaAcaraLapanganAt ?? null,
                        )}
                      </span>
                      .
                    </p>
                  )}
                </div>
              </section>

              {/* Form Keputusan Verifikasi Kasi */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
                {selected.status === "PENGOLAHAN_DATA" ? (
                  <form
                    onSubmit={handleSubmit}
                    className="space-y-5"
                    noValidate
                  >
                    <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3">
                      <ClipboardCheck
                        className="w-5 h-5 text-blue-800"
                        aria-hidden="true"
                      />
                      <div>
                        <h4 className="text-base font-bold text-slate-900">
                          Keputusan <TermTooltip term="Verifikasi" /> gambar
                        </h4>
                        <p className="text-sm text-slate-600">
                          Pilih lolos, kembalikan untuk perbaikan pemetaan, atau
                          dinyatakan gagal.
                        </p>
                      </div>
                    </div>

                    {errorMessage && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2"
                      >
                        <AlertCircle
                          className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <fieldset className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <legend className="text-sm font-semibold text-slate-800 mb-2">
                        Pilih hasil pemeriksaan
                      </legend>
                      {(
                        [
                          {
                            value: "LOLOS",
                            title: "Lolos pemeriksaan",
                            desc: "Hasil siap diserahkan kepada pemohon di loket.",
                            tone: "blue",
                          },
                          {
                            value: "PERBAIKAN_PEMETAAN",
                            title: "Perlu perbaikan pemetaan",
                            desc: "Kembali ke daftar Tugas saya petugas untuk diperbaiki.",
                            tone: "amber",
                          },
                          {
                            value: "GAGAL",
                            title: "Tidak lolos / gagal",
                            desc: "Lanjutkan ke penutupan berkas dan pengembalian ke pemohon.",
                            tone: "red",
                          },
                        ] as const
                      ).map((opt) => {
                        const active = keputusan === opt.value;
                        const activeClasses =
                          opt.tone === "blue"
                            ? "bg-blue-50 border-blue-800 text-blue-950"
                            : opt.tone === "amber"
                              ? "bg-amber-50 border-amber-700 text-amber-950"
                              : "bg-red-50 border-red-700 text-red-950";
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setKeputusan(opt.value)}
                            aria-pressed={active}
                            className={`p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                              active
                                ? activeClasses
                                : "bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
                            }`}
                          >
                            <p className="text-sm font-bold">{opt.title}</p>
                            <p className="text-sm opacity-90 mt-1">
                              {opt.desc}
                            </p>
                          </button>
                        );
                      })}
                    </fieldset>

                    <label
                      htmlFor="chk-tidak-tumpang-tindih"
                      className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer ${
                        tidakTumpangTindih
                          ? "bg-blue-50/70 border-blue-800"
                          : "bg-slate-50 border-slate-300 hover:bg-slate-100"
                      }`}
                    >
                      <input
                        id="chk-tidak-tumpang-tindih"
                        type="checkbox"
                        checked={tidakTumpangTindih}
                        onChange={(e) =>
                          setTidakTumpangTindih(e.target.checked)
                        }
                        className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
                      />
                      <div>
                        <span className="text-sm font-semibold text-slate-900">
                          Konfirmasi bidang tidak tumpang tindih dengan bidang
                          terdaftar{" "}
                          {keputusan === "LOLOS" && (
                            <span className="text-red-700">*</span>
                          )}
                        </span>
                        <p className="text-sm text-slate-600 mt-0.5">
                          Wajib dicentang agar hasil dapat dinyatakan lolos dan
                          diserahkan ke pemohon.
                        </p>
                      </div>
                    </label>

                    <div>
                      <label
                        htmlFor="verifikasi-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan pemeriksaan{" "}
                        {keputusan !== "LOLOS" ? (
                          <span className="text-red-700">(Wajib diisi)</span>
                        ) : (
                          <span className="text-slate-500 font-normal">
                            (Opsional)
                          </span>
                        )}
                      </label>
                      <textarea
                        id="verifikasi-catatan"
                        rows={3}
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder={
                          keputusan === "PERBAIKAN_PEMETAAN"
                            ? "Tuliskan bagian gambar atau batas bidang yang wajib diperbaiki petugas..."
                            : keputusan === "GAGAL"
                              ? "Tuliskan alasan kegagalan pemeriksaan (misalnya tumpang tindih bidang terdaftar)..."
                              : "Catatan kelolosan pemeriksaan gambar..."
                        }
                        className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>

                    <div className="flex flex-wrap justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <ClipboardCheck
                          className="w-4 h-4"
                          aria-hidden="true"
                        />
                        <span>
                          {submitting
                            ? "Menyimpan keputusan..."
                            : "Periksa gambar & simpan keputusan"}
                        </span>
                      </button>
                    </div>
                  </form>
                ) : selected.status === "VERIFIKASI_LOLOS" ? (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-sm text-emerald-950">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span>
                        Gambar dinyatakan lolos — Hasil siap diserahkan
                      </span>
                    </div>
                    {selected.verifikasiKartir && (
                      <p className="text-sm text-emerald-900">
                        Diperiksa oleh{" "}
                        {selected.verifikasiKartir.diverifikasiOlehNama} pada{" "}
                        {formatDateTimeId(
                          selected.verifikasiKartir.diverifikasiAt,
                        )}{" "}
                        — {selected.verifikasiKartir.catatan}
                      </p>
                    )}
                    <p className="text-sm text-emerald-800">
                      Berkas sudah masuk ke antrean loket untuk penyerahan{" "}
                      <TermTooltip term="PBT" /> kepada pemohon.
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3 text-sm text-red-950">
                    <div className="flex items-center gap-2 font-bold">
                      <XCircle
                        className="w-5 h-5 text-red-700"
                        aria-hidden="true"
                      />
                      <span>
                        Pemeriksaan gambar gagal — Perlu penutupan berkas
                      </span>
                    </div>
                    {selected.verifikasiKartir && (
                      <p className="text-sm text-red-900">
                        Catatan: {selected.verifikasiKartir.catatan}
                      </p>
                    )}
                    {onNavigatePenutupan && (
                      <button
                        type="button"
                        onClick={() => onNavigatePenutupan(selected.id)}
                        className="px-4 py-2.5 min-h-[44px] bg-red-700 hover:bg-red-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Buat berita acara penutupan berkas
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
