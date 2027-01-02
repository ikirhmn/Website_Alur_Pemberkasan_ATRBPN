import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  XCircle,
} from "lucide-react";
import { buildMapUrl } from "../domain/lapangan";
import {
  ROLE_PLAIN_LABELS,
  getDetailPrimaryAction,
  getStatusDisplay,
  getStepperState,
} from "../domain/statusDisplay";
import type {
  Permohonan,
  PublicUser,
  StatusLog,
  StatusPermohonan,
} from "../domain/types";
import {
  STATUS_REQUIRES_NOTE,
  formatKoordinat,
  getAllowedTransitionsForRole,
  maskNik,
} from "../domain/workflow";
import { formatDateTimeId } from "../utils/formatters";
import { StatusBadge } from "./StatusBadge";
import { TermTooltip } from "./TermTooltip";
import { OsmSebaranBidangMap } from "./maps/OsmSebaranBidangMap";

interface PermohonanDetailViewProps {
  permohonan: Permohonan | null;
  logs: StatusLog[];
  currentUser: PublicUser;
  loading: boolean;
  onBack: () => void;
  onNavigate: (path: string) => void;
  onUbahStatus: (
    permohonanId: string,
    statusBaru: StatusPermohonan,
    catatan: string,
  ) => Promise<void>;
}

export function PermohonanDetailView({
  permohonan,
  logs,
  currentUser,
  loading,
  onBack,
  onNavigate,
  onUbahStatus,
}: PermohonanDetailViewProps) {
  const allowedNext = permohonan
    ? getAllowedTransitionsForRole(permohonan, currentUser)
    : [];

  const [lainnyaOpen, setLainnyaOpen] = useState(false);
  const [tab, setTab] = useState("data");
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<StatusPermohonan | "">(
    allowedNext[0] ?? "",
  );
  const [catatan, setCatatan] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setSelectedStatus(allowedNext[0] ?? "");
    setCatatan("");
    setError(null);
    setLainnyaOpen(false);
    setManualModalOpen(false);
  }, [permohonan?.id, permohonan?.status]);

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="h-6 bg-slate-100 rounded w-1/3" />
        <div className="h-24 bg-slate-100 rounded" />
      </div>
    );
  }

  if (!permohonan) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
        <h2 className="text-lg font-bold text-slate-900">
          Berkas tidak ditemukan atau di luar akses Anda
        </h2>
        <p className="text-sm text-slate-700">
          Berkas mungkin tidak tersedia atau tidak ditugaskan kepada Anda.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Semua berkas</span>
        </button>
      </div>
    );
  }

  const { steps, failureBanner } = getStepperState(permohonan, logs);
  const actionPlan = getDetailPrimaryAction(permohonan, currentUser);
  const isNoteRequired =
    selectedStatus !== "" && STATUS_REQUIRES_NOTE.has(selectedStatus);
  const activeStep = steps.find((s) => s.state === "current");

  async function handleSubmitStatus(e: FormEvent) {
    e.preventDefault();
    if (!permohonan || !selectedStatus) return;

    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await onUbahStatus(permohonan.id, selectedStatus, catatan);
      setCatatan("");
      setManualModalOpen(false);
      setSuccessMsg(
        `Status berkas diperbarui menjadi ${getStatusDisplay(selectedStatus).label}.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status berkas.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleSelectSecondary(
    action: (typeof actionPlan.secondaryActions)[number],
  ) {
    setLainnyaOpen(false);
    if (action.targetPath) {
      onNavigate(action.targetPath);
      return;
    }
    if (action.statusTarget) {
      setSelectedStatus(action.statusTarget);
      setCatatan("");
      setError(null);
      setManualModalOpen(true);
    }
  }

  return (
    <div className="detail space-y-6" data-tab={tab}>
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-sm font-semibold text-slate-800 hover:text-slate-950 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali</span>
        </button>
      </div>

      {/* Stepper Horizontal 7 Langkah */}
      <section
        aria-label="Tahapan proses permohonan"
        className="bg-white border border-slate-200/90 shadow-xs rounded-xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <h2 className="text-sm font-semibold text-slate-700">
            Tahapan layanan pengukuran (7 langkah)
          </h2>
          {activeStep && (
            <span className="text-sm font-semibold text-blue-800">
              Posisi saat ini: Tahap {activeStep.number} dari 7 (
              {activeStep.label})
            </span>
          )}
        </div>
        <div className="overflow-x-auto pb-1">
          <ol className="grid grid-cols-7 gap-2 min-w-[680px]">
            {steps.map((step, index) => {
              const isDone = step.state === "done";
              const isCurrent = step.state === "current";
              return (
                <li
                  key={step.number}
                  className="relative flex flex-col items-center text-center"
                >
                  {index < steps.length - 1 && (
                    <span
                      aria-hidden="true"
                      className={`hidden sm:block absolute top-4 left-1/2 w-full h-0.5 ${
                        isDone ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                  )}
                  <span
                    className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                      isDone
                        ? "bg-emerald-600 text-white"
                        : isCurrent
                          ? "bg-blue-800 text-white ring-4 ring-blue-100"
                          : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      step.number
                    )}
                  </span>
                  <span
                    className={`mt-2 text-sm leading-tight px-1 ${
                      isDone
                        ? "font-semibold text-emerald-800"
                        : isCurrent
                          ? "font-bold text-blue-900"
                          : "font-medium text-slate-500"
                    }`}
                  >
                    {step.label}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {/* Banner Merah jika Berkas Ditutup atau Dibatalkan */}
      {failureBanner && (
        <div
          role="alert"
          className="bg-red-50 border border-red-300 rounded-xl p-5 flex items-start gap-3 text-red-950"
        >
          <XCircle
            className="w-6 h-6 text-red-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-red-900">
              {failureBanner.title}
            </h3>
            <p className="text-sm text-red-900">
              Alasan: {failureBanner.reason}
            </p>
          </div>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex items-start gap-2.5"
        >
          <CheckCircle2
            className="w-5 h-5 shrink-0 text-emerald-700 mt-0.5"
            aria-hidden="true"
          />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Header Ringkasan & Satu Tombol Aksi Utama */}
      <section className="bg-white border border-slate-200/90 shadow-xs rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-5 pb-5 border-b border-slate-200">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
                {permohonan.nomor}
              </span>
              <StatusBadge status={permohonan.status} />
            </div>
            <h2 className="text-2xl font-bold text-slate-900">
              {permohonan.namaPemohon}
            </h2>
            <p className="text-sm text-slate-700">
              NIK: <span className="font-mono">{maskNik(permohonan.nik)}</span>{" "}
              · Diperbarui {formatDateTimeId(permohonan.updatedAt)} WITA
            </p>
          </div>

          {/* Satu Tombol Aksi Utama + Menu Lainnya */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {actionPlan.primaryAction ? (
              <button
                type="button"
                onClick={() => onNavigate(actionPlan.primaryAction!.targetPath)}
                className="px-6 py-3 min-h-[48px] text-base font-bold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer"
              >
                {actionPlan.primaryAction.label}
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-slate-100 border border-slate-300 text-sm font-semibold text-slate-800">
                <Clock className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>{actionPlan.waitingText}</span>
              </div>
            )}

            {(actionPlan.secondaryActions.length > 0 ||
              allowedNext.length > 0) && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setLainnyaOpen((prev) => !prev)}
                  aria-expanded={lainnyaOpen}
                  className="inline-flex items-center gap-1.5 px-4 py-3 min-h-[48px] text-sm font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg cursor-pointer"
                >
                  <span>Lainnya</span>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                </button>

                {lainnyaOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-xl bg-white border border-slate-200 shadow-lg py-1.5 z-30">
                    {actionPlan.secondaryActions.map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => handleSelectSecondary(sec)}
                        className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        {sec.label}
                      </button>
                    ))}
                    {allowedNext.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setLainnyaOpen(false);
                          setManualModalOpen(true);
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 border-t border-slate-100 cursor-pointer"
                      >
                        Ubah status manual
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Form Ubah Status / Batalkan saat dipilih dari Menu Lainnya */}
        {manualModalOpen && allowedNext.length > 0 && (
          <form
            onSubmit={handleSubmitStatus}
            className="p-5 rounded-xl bg-slate-50 border border-slate-300 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Tindakan lanjutan berkas
              </h3>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="text-sm font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2"
              >
                <AlertCircle
                  className="w-4 h-4 shrink-0 text-red-700 mt-0.5"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="status-baru"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Pilih langkah berikutnya
                </label>
                <select
                  id="status-baru"
                  value={selectedStatus}
                  onChange={(e) =>
                    setSelectedStatus(e.target.value as StatusPermohonan)
                  }
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                >
                  {allowedNext.map((st) => (
                    <option key={st} value={st}>
                      {getStatusDisplay(st).label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="catatan-status"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Catatan {isNoteRequired ? "(Wajib diisi)" : "(Opsional)"}
                </label>
                <input
                  id="catatan-status"
                  type="text"
                  required={isNoteRequired}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Tuliskan alasan atau catatan..."
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !selectedStatus}
                className="px-5 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {submitting ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </div>
          </form>
        )}
        <div className="flex gap-1 p-1 bg-slate-100 rounded-full w-fit">
          {[
            ["data", "Data pemohon"],
            ["peta", "Peta lokasi"],
            ["riwayat", "Riwayat"],
          ].map(([kunci, label]) => (
            <button
              key={kunci}
              type="button"
              onClick={() => setTab(kunci)}
              aria-pressed={tab === kunci}
              className={`px-5 min-h-[42px] rounded-full text-sm font-bold cursor-pointer ${tab === kunci ? "bg-blue-950 text-white" : "text-slate-600"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {/* Rincian Data Pemohon & Bidang (Ringkas & Mudah Dipindai) */}
        <dl className="d-data grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
          <div>
            <dt className="text-sm font-medium text-slate-500">
              Nomor WhatsApp
            </dt>
            <dd className="font-mono tabular-nums text-slate-900 font-semibold mt-1">
              {permohonan.kontakWa}
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">Alamat email</dt>
            <dd className="text-slate-900 font-medium mt-1 break-all">
              {permohonan.kontakEmail}
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">
              Pelaksana pengukuran{" "}
              {permohonan.jenisPetugas === "KJSB" && (
                <TermTooltip term="KJSB" />
              )}
            </dt>
            <dd className="text-slate-900 font-medium mt-1">
              {permohonan.jenisPetugas === "KJSB"
                ? "KJSB (Surveyor swasta)"
                : permohonan.jenisPetugas === "ASN"
                  ? "Petugas Ukur BPN (ASN)"
                  : "Belum ditentukan"}
              {permohonan.suratTugas?.petugasNama
                ? ` · ${permohonan.suratTugas.petugasNama}`
                : ""}
            </dd>
          </div>

          <div className="sm:col-span-2">
            <dt className="text-sm font-medium text-slate-500">
              Lokasi bidang tanah
            </dt>
            <dd className="text-slate-900 font-medium mt-1">
              {permohonan.alamatLokasi}
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">
              Titik koordinat
            </dt>
            <dd className="font-mono tabular-nums text-slate-900 mt-1 space-y-1.5">
              <div>{formatKoordinat(permohonan.koordinat)}</div>
              <a
                href={buildMapUrl(
                  permohonan.koordinat,
                  permohonan.shareLocationUrl,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-sans font-semibold text-blue-800 hover:text-blue-950 underline"
              >
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                <span>Buka peta lokasi</span>
              </a>
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">Jadwal ukur</dt>
            <dd className="tabular-nums text-slate-900 font-medium mt-1">
              {permohonan.jadwal
                ? `${formatDateTimeId(permohonan.jadwal)} WITA`
                : "Belum dijadwalkan"}
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">
              Tagihan (<TermTooltip term="SPS" label="SPS" /> &amp;{" "}
              <TermTooltip term="PNBP" label="PNBP" />)
            </dt>
            <dd className="text-slate-900 font-medium mt-1">
              {permohonan.sps
                ? `${permohonan.sps.nomorSps} · Rp ${permohonan.sps.nominal.toLocaleString("id-ID")}`
                : "Belum diterbitkan"}
            </dd>
          </div>

          <div>
            <dt className="text-sm font-medium text-slate-500">
              <TermTooltip term="Surat tugas" label="Surat tugas" /> &amp;{" "}
              <TermTooltip term="PBT" label="PBT" />
            </dt>
            <dd className="text-slate-900 font-medium mt-1">
              {permohonan.penyerahanPbt?.linkBhumiAtrBpn
                ? "Hasil PBT sudah diserahkan"
                : permohonan.suratTugas?.nomorSuratTugas
                  ? permohonan.suratTugas.nomorSuratTugas
                  : "Belum terbit"}
            </dd>
          </div>
        </dl>

        {/* Pratinjau Peta Lokasi Bidang (Gratis · OpenStreetMap) */}
        <div className="d-peta space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">
              Peta lokasi bidang tanah
            </h3>
            <a
              href={buildMapUrl(
                permohonan.koordinat,
                permohonan.shareLocationUrl,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-800 hover:text-blue-950 underline"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
              <span>Buka navigasi di Google Maps</span>
            </a>
          </div>
          <OsmSebaranBidangMap
            permohonanList={[permohonan]}
            heightClassName="h-[240px] sm:h-[260px]"
            showLegendAndControls={false}
            singlePinZoom={16}
          />
        </div>
      </section>

      {/* Riwayat (Timeline Vertikal StatusLog) */}
      <section className="d-riwayat bg-white border border-slate-200/90 shadow-xs rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Riwayat</h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Jejak lengkap petugas yang memproses berkas dari awal hingga
              akhir.
            </p>
          </div>
          <span className="font-mono text-sm tabular-nums text-slate-600">
            {logs.length} catatan
          </span>
        </div>

        {logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            Belum ada catatan riwayat untuk berkas ini.
          </div>
        ) : (
          <ol className="p-5 sm:p-6 space-y-5">
            {logs.map((entry, idx) => (
              <li key={entry.id} className="relative pl-7">
                {idx < logs.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-[7px] top-4 bottom-[-20px] w-0.5 bg-slate-200"
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 top-1.5 w-4 h-4 rounded-full border-2 ${
                    idx === 0
                      ? "bg-blue-800 border-blue-200"
                      : "bg-white border-slate-300"
                  }`}
                />

                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {entry.olehNama}
                      </span>
                      <span className="text-sm text-slate-500">
                        · {ROLE_PLAIN_LABELS[entry.olehRole]}
                      </span>
                    </div>
                    <time
                      dateTime={entry.kapan}
                      className="font-mono text-sm tabular-nums text-slate-500"
                    >
                      {formatDateTimeId(entry.kapan)} WITA
                    </time>
                  </div>

                  <div className="flex flex-wrap items-start gap-2.5">
                    <StatusBadge status={entry.keStatus} />
                    <p className="text-sm text-slate-700 leading-relaxed pt-0.5">
                      {entry.catatan}
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
