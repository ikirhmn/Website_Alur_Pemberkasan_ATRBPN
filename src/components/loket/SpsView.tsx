import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Mail,
  MessageSquare,
  Printer,
  Receipt,
  Upload,
} from "lucide-react";
import {
  buildSpsNotificationLinks,
  calculateSpsDates,
  formatRupiah,
  isHampirLewatTenggat,
} from "../../domain/loket";
import { getStatusDisplay } from "../../domain/statusDisplay";
import type {
  LampiranBerkas,
  Permohonan,
  PublicUser,
} from "../../domain/types";
import type {
  KonfirmasiBayarInput,
  TerbitkanSpsInput,
} from "../../services/dataService";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";
import { TandaTerimaModal } from "./TandaTerimaModal";

interface SpsViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  initialSelectedId?: string;
  onTerbitkanSps: (
    permohonanId: string,
    input: TerbitkanSpsInput,
  ) => Promise<Permohonan>;
  onKonfirmasiBayar: (
    permohonanId: string,
    input: KonfirmasiBayarInput,
  ) => Promise<Permohonan>;
  onRunAutoBatal: () => Promise<Permohonan[]>;
  onOpenDetail: (permohonanId: string) => void;
}

function formatDateTimeId(iso: string | undefined): string {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  }).format(new Date(iso));
}

export function SpsView({
  permohonanList,
  petugasOptions,
  initialSelectedId,
  onTerbitkanSps,
  onKonfirmasiBayar,
  onRunAutoBatal,
  onOpenDetail,
}: SpsViewProps) {
  const queueItems = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === "JADWAL_DIPILIH" ||
          p.status === "SPS_TERBIT" ||
          p.status === "MENUNGGU_BAYAR" ||
          p.status === "LUNAS" ||
          p.status === "BATAL",
      ),
    [permohonanList],
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    const firstActionable = queueItems.find(
      (p) =>
        p.status === "JADWAL_DIPILIH" ||
        p.status === "SPS_TERBIT" ||
        p.status === "MENUNGGU_BAYAR",
    );
    return firstActionable?.id ?? queueItems[0]?.id ?? "";
  });

  useEffect(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId, permohonanList]);

  const selected = useMemo(
    () => permohonanList.find((p) => p.id === selectedId) ?? null,
    [permohonanList, selectedId],
  );

  const [nomorSps, setNomorSps] = useState("");
  const [nominalStr, setNominalStr] = useState("");
  const [catatanSps, setCatatanSps] = useState("");

  const [ntpn, setNtpn] = useState("");
  const [buktiBayar, setBuktiBayar] = useState<LampiranBerkas | null>(null);
  const [catatanBayar, setCatatanBayar] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [tandaTerimaTarget, setTandaTerimaTarget] = useState<Permohonan | null>(
    null,
  );

  useEffect(() => {
    if (!selected) return;
    const seq = selected.nomor.split("/").pop() ?? "001";
    const year = new Date().getFullYear();
    setNomorSps(selected.sps?.nomorSps ?? `SPS/${year}/${seq}`);
    setNominalStr(selected.sps ? String(selected.sps.nominal) : "");
    setCatatanSps("");
    setNtpn(selected.sps?.ntpn ?? "");
    setBuktiBayar(selected.sps?.buktiBayar ?? null);
    setCatatanBayar("");
    setErrorMessage(null);
  }, [selected?.id, selected?.updatedAt]);

  const previewSpsDates = useMemo(() => {
    if (!selected?.jadwal) return null;
    try {
      return calculateSpsDates(selected.jadwal);
    } catch {
      return null;
    }
  }, [selected?.jadwal]);

  const notificationLinks = useMemo(() => {
    if (!selected || !selected.sps) return null;
    return buildSpsNotificationLinks(selected);
  }, [selected]);

  const parsedNominal = Number.parseInt(nominalStr.replace(/\D/g, ""), 10);

  function handleBuktiBayarSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBuktiBayar({
      id: `doc-pnbp-${Date.now()}`,
      jenis: "buktiBayarPnbp",
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || "application/octet-stream",
      uploadedAt: new Date().toISOString(),
    });
    e.target.value = "";
  }

  async function handleTerbitkanSpsSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMessage(null);
    setStatusFeedback(null);

    if (!nomorSps.trim()) {
      setErrorMessage("Nomor SPS wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedNominal) || parsedNominal <= 0) {
      setErrorMessage("Nominal SPS harus lebih besar dari 0.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onTerbitkanSps(selected.id, {
        nomorSps: nomorSps.trim(),
        nominal: parsedNominal,
        catatan: catatanSps,
      });
      setStatusFeedback(
        `Tagihan ${updated.sps?.nomorSps} diterbitkan. Status berubah menjadi Menunggu pembayaran dengan batas waktu H-1.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal menerbitkan tagihan.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleKonfirmasiBayarSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMessage(null);
    setStatusFeedback(null);

    if (!buktiBayar) {
      setErrorMessage("Unggah file bukti pembayaran terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onKonfirmasiBayar(selected.id, {
        ntpn: ntpn.trim() || undefined,
        buktiBayar,
        catatan: catatanBayar,
      });
      setStatusFeedback(
        `Pembayaran berkas ${updated.nomor} sudah dicatat. Status menjadi Siap diukur.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal mencatat pembayaran.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLanjutKjsb() {
    if (!selected) return;
    setErrorMessage(null);
    setStatusFeedback(null);
    setSubmitting(true);
    try {
      const updated = await onKonfirmasiBayar(selected.id, {
        catatan:
          catatanBayar.trim() ||
          "Pembayaran mengikuti mekanisme KJSB (tanpa tagihan BPN).",
      });
      setStatusFeedback(
        `Berkas KJSB ${updated.nomor} dilanjutkan ke tahap Siap diukur.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal melanjutkan status berkas KJSB.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleManualAutoBatalCheck() {
    setErrorMessage(null);
    const cancelled = await onRunAutoBatal();
    if (cancelled.length === 0) {
      setStatusFeedback(
        "Pemeriksaan batas waktu selesai: tidak ada berkas yang melewati batas bayar.",
      );
    } else {
      setStatusFeedback(
        `${cancelled.length} berkas melewati batas bayar dan otomatis dibatalkan (${cancelled
          .map((c) => c.nomor)
          .join(", ")}).`,
      );
    }
  }

  return (
    <div className="antrean space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Tagihan &amp; Pembayaran
          </h2>
          <p className="text-sm text-slate-700 mt-1">
            Terbitkan tagihan biaya ukur (<TermTooltip term="SPS" /> /{" "}
            <TermTooltip term="PNBP" />
            ), kirim pemberitahuan ke pemohon, dan catat pelunasan. Berkas{" "}
            <TermTooltip term="KJSB" /> langsung lanjut tanpa tagihan kantor.
          </p>
        </div>
        <button
          type="button"
          onClick={handleManualAutoBatalCheck}
          className="px-4 py-2 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg shrink-0 cursor-pointer"
        >
          Periksa batas waktu bayar
        </button>
      </section>

      {statusFeedback && (
        <div
          role="status"
          className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-950 flex items-start gap-2.5"
        >
          <CheckCircle2
            className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{statusFeedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Antrean SPS */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Antrean Tagihan &amp; Pembayaran
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {queueItems.length} berkas
            </span>
          </div>
          {queueItems.length === 0 ? (
            <p className="p-6 text-sm text-slate-600 text-center">
              Belum ada tugas. Tidak ada berkas pada tahap tagihan atau
              pembayaran.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[560px] overflow-y-auto">
              {queueItems.map((item) => {
                const nearDeadline = isHampirLewatTenggat(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setStatusFeedback(null);
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      item.id === selected?.id
                        ? "bg-blue-50"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1.5 truncate">
                      {item.namaPemohon}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1 text-sm text-slate-600">
                      <span>
                        {item.jenisPetugas === "KJSB"
                          ? "Petugas KJSB"
                          : item.jenisPetugas === "ASN"
                            ? "Petugas Ukur BPN"
                            : "Petugas belum dipilih"}
                      </span>
                      {nearDeadline && (
                        <span className="font-semibold text-amber-800">
                          Hampir lewat batas bayar
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Panel Detail SPS */}
        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
              Pilih berkas untuk mengelola tagihan dan pembayaran.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-base font-bold text-slate-900">
                      {selected.nomor}
                    </span>
                    <StatusBadge status={selected.status} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    {selected.namaPemohon}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Petugas:{" "}
                    <strong className="text-slate-900">
                      {selected.jenisPetugas === "KJSB"
                        ? "Petugas KJSB"
                        : selected.jenisPetugas === "ASN"
                          ? "Petugas Ukur BPN"
                          : "-"}
                    </strong>{" "}
                    · Jadwal Ukur:{" "}
                    <span className="font-mono tabular-nums">
                      {formatDateTimeId(selected.jadwal ?? undefined)} WITA
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selected.jadwal && (
                    <button
                      type="button"
                      onClick={() => setTandaTerimaTarget(selected)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Printer className="w-4 h-4" aria-hidden="true" />
                      <span>Tanda Terima</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selected.id)}
                    className="px-3.5 py-2 min-h-[40px] text-sm font-semibold text-blue-800 hover:underline cursor-pointer"
                  >
                    Buka Detail Berkas
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* KJSB: Tidak Terbitkan SPS */}
              {selected.status === "JADWAL_DIPILIH" &&
                selected.jenisPetugas === "KJSB" && (
                  <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-950 space-y-1">
                      <p className="font-bold">
                        Proses <TermTooltip term="KJSB" /> — Tagihan BPN Tidak
                        Diterbitkan
                      </p>
                      <p className="text-sm text-blue-900">
                        Pembayaran biaya pengukuran mengikuti proses KJSB. Klik
                        tombol di bawah jika sudah beres agar bisa ditugaskan.
                      </p>
                    </div>
                    <div>
                      <label
                        htmlFor="kjsb-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan Pembayaran KJSB (Opsional)
                      </label>
                      <input
                        id="kjsb-catatan"
                        type="text"
                        value={catatanBayar}
                        onChange={(e) => setCatatanBayar(e.target.value)}
                        placeholder="Contoh: Biaya pengukuran KJSB telah diselesaikan pemohon"
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleLanjutKjsb}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {submitting ? "Memproses..." : "Catat pembayaran"}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

              {/* ASN pada JADWAL_DIPILIH: Terbitkan SPS */}
              {selected.status === "JADWAL_DIPILIH" &&
                selected.jenisPetugas !== "KJSB" && (
                  <form
                    onSubmit={handleTerbitkanSpsSubmit}
                    className="space-y-4"
                  >
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-slate-600">
                          Tanggal Pemberitahuan Tagihan (H-7)
                        </p>
                        <p className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                          {previewSpsDates
                            ? `${formatDateTimeId(previewSpsDates.tanggalPemberitahuan)} WITA`
                            : "-"}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">
                          Batas Akhir Pembayaran (H-1)
                        </p>
                        <p className="font-mono font-bold text-amber-800 mt-0.5 tabular-nums">
                          {previewSpsDates
                            ? `${formatDateTimeId(previewSpsDates.tenggatBayar)} WITA`
                            : "-"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="sps-nomor"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Nomor Tagihan (<TermTooltip term="SPS" />){" "}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="sps-nomor"
                          type="text"
                          required
                          value={nomorSps}
                          onChange={(e) => setNomorSps(e.target.value)}
                          placeholder="SPS/2026/001"
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="sps-nominal"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Nominal Biaya (<TermTooltip term="PNBP" />, Rp){" "}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="sps-nominal"
                          type="text"
                          inputMode="numeric"
                          required
                          value={nominalStr}
                          onChange={(e) =>
                            setNominalStr(e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="850000"
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                        {Number.isFinite(parsedNominal) &&
                          parsedNominal > 0 && (
                            <p className="text-sm font-mono font-semibold text-blue-800 mt-1 tabular-nums">
                              {formatRupiah(parsedNominal)}
                            </p>
                          )}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="sps-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan Penerbitan Tagihan (Opsional)
                      </label>
                      <input
                        id="sps-catatan"
                        type="text"
                        value={catatanSps}
                        onChange={(e) => setCatatanSps(e.target.value)}
                        placeholder="Catatan tambahan penerbitan tagihan"
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <Receipt className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {submitting
                            ? "Menerbitkan Tagihan..."
                            : "Terbitkan tagihan"}
                        </span>
                      </button>
                    </div>
                  </form>
                )}

              {/* MENUNGGU_BAYAR / SPS_TERBIT: Notifikasi WA/Email + Input Bayar */}
              {(selected.status === "SPS_TERBIT" ||
                selected.status === "MENUNGGU_BAYAR") &&
                selected.sps && (
                  <div className="space-y-6">
                    {isHampirLewatTenggat(selected) && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-start gap-2"
                      >
                        <AlertTriangle
                          className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          Perhatian: Batas pembayaran H-1 semakin dekat. Segera
                          kirimkan pengingat ke pemohon agar berkas tidak
                          dibatalkan otomatis.
                        </span>
                      </div>
                    )}

                    {/* Info SPS */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm">
                      <div>
                        <p className="text-slate-600">
                          Nomor <TermTooltip term="SPS" />
                        </p>
                        <p className="font-mono font-bold text-slate-900 mt-0.5">
                          {selected.sps.nomorSps}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">
                          Biaya <TermTooltip term="PNBP" />
                        </p>
                        <p className="font-mono font-bold text-slate-900 mt-0.5 tabular-nums">
                          {formatRupiah(selected.sps.nominal)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Pemberitahuan (H-7)</p>
                        <p className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                          {formatDateTimeId(selected.sps.tanggalPemberitahuan)}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-600">Batas Bayar (H-1)</p>
                        <p className="font-mono font-bold text-red-700 mt-0.5 tabular-nums">
                          {formatDateTimeId(selected.sps.tenggatBayar)} WITA
                        </p>
                      </div>
                    </div>

                    {/* Tombol Kirim Pemberitahuan SPS */}
                    {notificationLinks && (
                      <div className="border border-slate-200 rounded-xl p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-sm font-bold text-slate-900">
                            Kirim Pemberitahuan Tagihan ke Pemohon
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            <a
                              href={notificationLinks.waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
                            >
                              <MessageSquare
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                              <span>Kirim via WhatsApp</span>
                            </a>
                            <a
                              href={notificationLinks.mailtoUrl}
                              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg"
                            >
                              <Mail className="w-4 h-4" aria-hidden="true" />
                              <span>Kirim via Email</span>
                            </a>
                          </div>
                        </div>
                        <pre className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap font-sans leading-relaxed">
                          {notificationLinks.messageText}
                        </pre>
                      </div>
                    )}

                    {/* Form Verifikasi Bayar PNBP */}
                    <form
                      onSubmit={handleKonfirmasiBayarSubmit}
                      className="border-t border-slate-200 pt-5 space-y-4"
                    >
                      <h4 className="text-sm font-bold text-slate-900">
                        Catat Pembayaran &amp; Unggah Bukti Setor
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="bayar-ntpn"
                            className="block text-sm font-medium text-slate-800 mb-1.5"
                          >
                            Kode Referensi Bayar / NTPN (Opsional)
                          </label>
                          <input
                            id="bayar-ntpn"
                            type="text"
                            value={ntpn}
                            onChange={(e) => setNtpn(e.target.value)}
                            placeholder="Contoh: NTPN-882910221"
                            className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                          />
                        </div>

                        <div>
                          <span className="block text-sm font-medium text-slate-800 mb-1.5">
                            Bukti Bayar <span className="text-red-600">*</span>
                          </span>
                          <div className="flex items-center gap-3">
                            <label
                              htmlFor="upload-bukti-pnbp"
                              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                            >
                              <Upload className="w-4 h-4" aria-hidden="true" />
                              <span>
                                {buktiBayar
                                  ? "Ganti Bukti Bayar"
                                  : "Unggah Bukti Bayar"}
                              </span>
                            </label>
                            <input
                              id="upload-bukti-pnbp"
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.webp,image/*,application/pdf"
                              onChange={handleBuktiBayarSelect}
                              className="sr-only"
                            />
                            {buktiBayar && (
                              <span className="text-sm text-blue-800 font-medium truncate">
                                {buktiBayar.namaFile}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="bayar-catatan"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Catatan Pembayaran (Opsional)
                        </label>
                        <input
                          id="bayar-catatan"
                          type="text"
                          value={catatanBayar}
                          onChange={(e) => setCatatanBayar(e.target.value)}
                          placeholder="Contoh: Setoran sudah masuk ke kas negara"
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                        >
                          <CheckCircle2
                            className="w-4 h-4"
                            aria-hidden="true"
                          />
                          <span>
                            {submitting ? "Menyimpan..." : "Catat pembayaran"}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>
                )}

              {(selected.status === "LUNAS" || selected.status === "BATAL") && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700 space-y-1">
                  <p className="font-semibold text-slate-900">
                    Status Berkas: {getStatusDisplay(selected.status).label}
                  </p>
                  {selected.sps && (
                    <p className="text-sm font-mono tabular-nums">
                      Tagihan {selected.sps.nomorSps} ·{" "}
                      {formatRupiah(selected.sps.nominal)}
                      {selected.sps.ntpn ? ` · NTPN ${selected.sps.ntpn}` : ""}
                      {selected.sps.buktiBayar
                        ? ` · Bukti: ${selected.sps.buktiBayar.namaFile}`
                        : ""}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {tandaTerimaTarget && (
        <TandaTerimaModal
          permohonan={tandaTerimaTarget}
          petugas={
            tandaTerimaTarget.petugasId
              ? petugasOptions.find((u) => u.id === tandaTerimaTarget.petugasId)
              : null
          }
          onClose={() => setTandaTerimaTarget(null)}
        />
      )}
    </div>
  );
}
