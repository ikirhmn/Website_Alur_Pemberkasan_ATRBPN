import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FilePlus2,
  MapPin,
  Trash2,
  Upload,
} from "lucide-react";
import {
  generateNomorPermohonan,
  isValidNik16,
  parseKoordinatInput,
} from "../../domain/loket";
import type {
  JenisDokumen,
  LampiranBerkas,
  Permohonan,
} from "../../domain/types";
import { formatKoordinat } from "../../domain/workflow";
import type { CreatePermohonanInput } from "../../services/dataService";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";
import { OsmBidangMapPicker } from "../maps/OsmBidangMapPicker";
import { formatKoordinatInputValue } from "../maps/leafletHelpers";

interface PermohonanBaruViewProps {
  existingPermohonan: Permohonan[];
  onCreate: (input: CreatePermohonanInput) => Promise<Permohonan>;
  onNavigateValidasi: (permohonanId: string) => void;
  onOpenDetail: (permohonanId: string) => void;
}

interface DokumenSlotConfig {
  jenis: Exclude<JenisDokumen, "buktiBayarPnbp">;
  label: string;
  helper: string;
  multiple?: boolean;
}

const REQUIRED_DOKUMEN_SLOTS: readonly DokumenSlotConfig[] = [
  {
    jenis: "suratPermohonan",
    label: "Surat Permohonan Pengukuran",
    helper:
      "Scan formulir permohonan yang telah diisi lengkap dan ditandatangani pemohon.",
  },
  {
    jenis: "ktp",
    label: "Scan KTP Pemohon",
    helper: "Fotokopi/scan KTP elektronik yang masih berlaku.",
  },
  {
    jenis: "cuplikanLokasi",
    label: "Cuplikan Lokasi Bidang",
    helper: "Tangkapan layar peta/share location bidang tanah yang dimohon.",
  },
  {
    jenis: "fotoBatasPermanen",
    label: "Foto Batas / Patok Permanen",
    helper: "Dapat mengunggah lebih dari 1 foto sesuai jumlah titik batas.",
    multiple: true,
  },
  {
    jenis: "suratPernyataanTandaBatas",
    label: "Surat Pernyataan Pemasangan Tanda Batas",
    helper: "Memuat persetujuan pemilik tanah yang berbatasan.",
  },
  {
    jenis: "suratPernyataanPenutupanBerkas",
    label: "Surat Pernyataan Penutupan Berkas & Pengembalian Biaya",
    helper: "Lengkap, bertanggal, bertanda tangan, dan bermaterai.",
  },
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function PermohonanBaruView({
  existingPermohonan,
  onCreate,
  onNavigateValidasi,
  onOpenDetail,
}: PermohonanBaruViewProps) {
  const previewNomor = useMemo(
    () => generateNomorPermohonan(existingPermohonan),
    [existingPermohonan],
  );

  const [namaPemohon, setNamaPemohon] = useState("");
  const [step, setStep] = useState(1);
  const [nik, setNik] = useState("");
  const [kontakWa, setKontakWa] = useState("");
  const [kontakEmail, setKontakEmail] = useState("");
  const [alamatPemohon, setAlamatPemohon] = useState("");
  const [alamatLokasi, setAlamatLokasi] = useState("");
  const [koordinatInput, setKoordinatInput] = useState("");

  const [dokumenByJenis, setDokumenByJenis] = useState<
    Partial<Record<Exclude<JenisDokumen, "buktiBayarPnbp">, LampiranBerkas[]>>
  >({});

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdPermohonan, setCreatedPermohonan] = useState<Permohonan | null>(
    null,
  );

  const parsedKoordinat = useMemo(
    () => parseKoordinatInput(koordinatInput),
    [koordinatInput],
  );

  const nikValid = isValidNik16(nik);
  function pindah(target: number) {
    const wajib: [number, boolean, string][] = [
      [1, !namaPemohon.trim(), "Nama lengkap pemohon"],
      [1, !nikValid, "NIK (16 digit)"],
      [1, !kontakWa.trim(), "Nomor WhatsApp"],
      [1, !kontakEmail.trim(), "Alamat email"],
      [1, !alamatPemohon.trim(), "Alamat domisili"],
      [2, !alamatLokasi.trim(), "Alamat lokasi bidang"],
      [2, !parsedKoordinat, "Koordinat atau link lokasi yang valid"],
    ];
    for (let n = 1; n < target; n++) {
      const kurang = wajib.filter(([s, kosong]) => s === n && kosong);
      if (kurang.length > 0) {
        setStep(n);
        setErrorMessage(kurang.map(([, , label]) => label).join("\n"));
        return;
      }
    }
    setErrorMessage(null);
    setStep(target);
  }

  function handleFileSelect(
    jenis: Exclude<JenisDokumen, "buktiBayarPnbp">,
    multiple: boolean | undefined,
    e: ChangeEvent<HTMLInputElement>,
  ) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const now = new Date().toISOString();
    const mapped: LampiranBerkas[] = Array.from(files).map((file, idx) => ({
      id: `doc-${jenis}-${Date.now()}-${idx}`,
      jenis,
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || "application/octet-stream",
      uploadedAt: now,
    }));

    setDokumenByJenis((prev) => ({
      ...prev,
      [jenis]: multiple ? [...(prev[jenis] ?? []), ...mapped] : mapped,
    }));
    e.target.value = "";
  }

  function handleRemoveFile(
    jenis: Exclude<JenisDokumen, "buktiBayarPnbp">,
    fileId: string,
  ) {
    setDokumenByJenis((prev) => ({
      ...prev,
      [jenis]: (prev[jenis] ?? []).filter((f) => f.id !== fileId),
    }));
  }

  function handleResetForm() {
    setStep(1);
    setNamaPemohon("");
    setNik("");
    setKontakWa("");
    setKontakEmail("");
    setAlamatPemohon("");
    setAlamatLokasi("");
    setKoordinatInput("");
    setDokumenByJenis({});
    setErrorMessage(null);
    setCreatedPermohonan(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!namaPemohon.trim()) {
      setErrorMessage("Nama lengkap pemohon wajib diisi.");
      return;
    }
    if (!nikValid) {
      setErrorMessage("NIK wajib terdiri dari tepat 16 digit angka.");
      return;
    }
    if (!kontakWa.trim() || !kontakEmail.trim()) {
      setErrorMessage("Nomor WhatsApp dan alamat email pemohon wajib diisi.");
      return;
    }
    if (!alamatPemohon.trim()) {
      setErrorMessage("Alamat domisili pemohon wajib diisi.");
      return;
    }
    if (!alamatLokasi.trim()) {
      setErrorMessage("Alamat lokasi bidang tanah wajib diisi.");
      return;
    }
    if (!parsedKoordinat) {
      setErrorMessage(
        "Koordinat atau link share location Google Maps tidak valid. Contoh: -6.890241, 107.596812 atau URL Google Maps yang memuat koordinat.",
      );
      return;
    }

    const missingSlots = REQUIRED_DOKUMEN_SLOTS.filter(
      (slot) => (dokumenByJenis[slot.jenis] ?? []).length === 0,
    );
    if (missingSlots.length > 0) {
      setErrorMessage(
        `Unggah seluruh 6 berkas persyaratan terlebih dahulu. Belum diunggah: ${missingSlots
          .map((s) => s.label)
          .join(", ")}.`,
      );
      return;
    }

    const allDokumen: LampiranBerkas[] = REQUIRED_DOKUMEN_SLOTS.flatMap(
      (slot) => dokumenByJenis[slot.jenis] ?? [],
    );

    setSubmitting(true);
    try {
      const created = await onCreate({
        namaPemohon: namaPemohon.trim(),
        nik: nik.trim(),
        kontakWa: kontakWa.trim(),
        kontakEmail: kontakEmail.trim(),
        alamatPemohon: alamatPemohon.trim(),
        alamatLokasi: alamatLokasi.trim(),
        koordinat: parsedKoordinat.koordinat,
        shareLocationUrl: parsedKoordinat.shareLocationUrl,
        dokumen: allDokumen,
      });
      setCreatedPermohonan(created);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal menyimpan permohonan baru.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Preview Nomor Otomatis */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Permohonan Baru</h2>
          <p className="text-sm text-slate-700 mt-1">
            Input berkas fisik yang diserahkan pemohon di loket. Nomor berkas
            dibuat otomatis dengan status awal berkas masuk.
          </p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 shrink-0 space-y-1.5">
          <p className="text-sm text-slate-600">Nomor Berkas Berikutnya</p>
          <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
            {createdPermohonan ? createdPermohonan.nomor : previewNomor}
          </p>
          <StatusBadge status="BERKAS_DITERIMA" />
        </div>
      </section>

      {createdPermohonan && (
        <section
          role="status"
          className="bg-blue-50 border border-blue-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <h3 className="text-base font-bold text-blue-950">
                Berkas Berhasil Diterima
              </h3>
              <p className="text-sm text-blue-900">
                Berkas atas nama{" "}
                <span className="font-semibold">
                  {createdPermohonan.namaPemohon}
                </span>{" "}
                telah terdaftar dengan nomor{" "}
                <span className="font-mono font-bold">
                  {createdPermohonan.nomor}
                </span>{" "}
                (status: Berkas masuk).
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigateValidasi(createdPermohonan.id)}
              className="px-4 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
            >
              Cek kelengkapan berkas
            </button>
            <button
              type="button"
              onClick={() => onOpenDetail(createdPermohonan.id)}
              className="px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Lihat Detail Berkas
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              className="px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium rounded-lg transition-colors cursor-pointer"
            >
              Input Permohonan Baru Lagi
            </button>
          </div>
        </section>
      )}

      {!createdPermohonan && (
        <form
          onSubmit={handleSubmit}
          className="wizard space-y-6"
          data-step={step}
          noValidate
        >
          <div className="grid grid-cols-3 gap-2">
            {["Data pemohon", "Lokasi bidang", "Unggah berkas"].map(
              (label, i) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => pindah(i + 1)}
                  className="text-left cursor-pointer"
                >
                  <span
                    className={`block h-1.5 rounded-full ${step > i ? "bg-blue-600" : "bg-slate-200"}`}
                  />
                  <span
                    className={`block mt-2 text-sm ${step === i + 1 ? "font-bold text-blue-800" : "text-slate-500"}`}
                  >
                    {i + 1}. {label}
                  </span>
                </button>
              ),
            )}
          </div>
          {errorMessage && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-sm"
              onClick={() => setErrorMessage(null)}
              onKeyDown={(e) => e.key === "Escape" && setErrorMessage(null)}
            >
              <div
                role="alertdialog"
                aria-modal="true"
                aria-label="Periksa lagi isian"
                className="muncul w-full max-w-sm bg-white p-7 text-center shadow-2xl"
                style={{ borderRadius: 28 }}
                onClick={(e) => e.stopPropagation()}
              >
                <span className="mx-auto w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                  <AlertCircle className="w-7 h-7" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  Periksa lagi isian
                </h3>
                <ul className="mt-4 space-y-2 text-left">
                  {errorMessage.split("\n").map((teks) => (
                    <li
                      key={teks}
                      className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm text-slate-700"
                    >
                      {teks}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setErrorMessage(null)}
                  className="mt-6 w-full min-h-[46px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Oke, saya lengkapi
                </button>
              </div>
            </div>
          )}

          {/* Bagian 1: Data Pemohon */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                1. Identitas Pemohon
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Sesuai KTP elektronik dan formulir permohonan fisik.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="pemohon-nama"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Nama Lengkap Pemohon <span className="text-red-600">*</span>
                </label>
                <input
                  id="pemohon-nama"
                  type="text"
                  required
                  value={namaPemohon}
                  onChange={(e) => setNamaPemohon(e.target.value)}
                  placeholder="Contoh: Ir. Bambang Hermawan"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="pemohon-nik"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  NIK (16 Digit) <span className="text-red-600">*</span>
                </label>
                <input
                  id="pemohon-nik"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  value={nik}
                  onChange={(e) => setNik(e.target.value.replace(/\D/g, ""))}
                  placeholder="5203011505800001"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
                <p
                  className={`text-sm mt-1 font-mono tabular-nums ${
                    nik.length === 0
                      ? "text-slate-600"
                      : nikValid
                        ? "text-emerald-700"
                        : "text-amber-700"
                  }`}
                >
                  {nik.length}/16 digit{" "}
                  {nikValid ? "— Format NIK valid" : "— Harus 16 digit angka"}
                </p>
              </div>

              <div>
                <label
                  htmlFor="pemohon-wa"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Nomor WhatsApp Aktif <span className="text-red-600">*</span>
                </label>
                <input
                  id="pemohon-wa"
                  type="tel"
                  required
                  value={kontakWa}
                  onChange={(e) => setKontakWa(e.target.value)}
                  placeholder="081234567890"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="pemohon-email"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Alamat Email Pemohon <span className="text-red-600">*</span>
                </label>
                <input
                  id="pemohon-email"
                  type="email"
                  required
                  value={kontakEmail}
                  onChange={(e) => setKontakEmail(e.target.value)}
                  placeholder="pemohon@contoh.id"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="pemohon-alamat"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Alamat Domisili Pemohon{" "}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="pemohon-alamat"
                  rows={2}
                  required
                  value={alamatPemohon}
                  onChange={(e) => setAlamatPemohon(e.target.value)}
                  placeholder="Alamat lengkap sesuai KTP pemohon"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>
            </div>
          </section>

          {/* Bagian 2: Lokasi Bidang */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                2. Lokasi Bidang Tanah
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Masukkan alamat bidang dan koordinat langsung atau tautan share
                location Google Maps.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="bidang-alamat"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Alamat Lokasi Bidang Tanah{" "}
                  <span className="text-red-600">*</span>
                </label>
                <textarea
                  id="bidang-alamat"
                  rows={2}
                  required
                  value={alamatLokasi}
                  onChange={(e) => setAlamatLokasi(e.target.value)}
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="bidang-koordinat"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Koordinat atau Link Share Location{" "}
                  <span className="text-red-600">*</span>
                </label>
                <input
                  id="bidang-koordinat"
                  type="text"
                  required
                  value={koordinatInput}
                  onChange={(e) => setKoordinatInput(e.target.value)}
                  placeholder="-6.890241, 107.596812 atau https://maps.google.com/?q=-6.890241,107.596812"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
                {koordinatInput.trim().length > 0 && (
                  <div className="mt-2 flex items-center gap-2 text-sm">
                    <MapPin
                      className={`w-4 h-4 shrink-0 ${
                        parsedKoordinat ? "text-emerald-700" : "text-amber-700"
                      }`}
                      aria-hidden="true"
                    />
                    {parsedKoordinat ? (
                      <span className="text-emerald-800 font-medium">
                        Koordinat terdeteksi:{" "}
                        <span className="font-mono tabular-nums">
                          {formatKoordinat(parsedKoordinat.koordinat)}
                        </span>
                      </span>
                    ) : (
                      <span className="text-amber-800">
                        Format belum dikenali. Gunakan format &ldquo;lat,
                        lng&rdquo; atau tautan Google Maps yang menyertakan
                        angka koordinat.
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="pt-1">
                <OsmBidangMapPicker
                  koordinat={parsedKoordinat?.koordinat ?? null}
                  shareLocationUrl={parsedKoordinat?.shareLocationUrl}
                  onChangeKoordinat={(next) =>
                    setKoordinatInput(formatKoordinatInputValue(next))
                  }
                />
              </div>
            </div>
          </section>

          {/* Bagian 3: Unggah Scan Berkas */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                3. Unggah Scan Berkas Persyaratan
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                Seluruh 6 dokumen wajib dilampirkan, termasuk pernyataan tidak
                menuntut pengembalian biaya (<TermTooltip term="PNBP" />
                ).
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {REQUIRED_DOKUMEN_SLOTS.map((slot) => {
                const files = dokumenByJenis[slot.jenis] ?? [];
                const inputId = `upload-${slot.jenis}`;
                return (
                  <div
                    key={slot.jenis}
                    className="border border-slate-200 rounded-xl p-4 bg-slate-50/70 space-y-2.5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <label
                          htmlFor={inputId}
                          className="text-sm font-semibold text-slate-900"
                        >
                          {slot.label} <span className="text-red-600">*</span>
                        </label>
                        {files.length > 0 && (
                          <span className="text-sm font-semibold text-blue-800 whitespace-nowrap">
                            {files.length} berkas
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mt-1">
                        {slot.helper}
                      </p>
                    </div>

                    {files.length > 0 && (
                      <ul className="space-y-1.5">
                        {files.map((file) => (
                          <li
                            key={file.id}
                            className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-800 truncate">
                                {file.namaFile}
                              </p>
                              <p className="text-slate-600 font-mono text-sm tabular-nums">
                                {formatFileSize(file.ukuranByte)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveFile(slot.jenis, file.id)
                              }
                              aria-label={`Hapus ${file.namaFile}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div>
                      <label
                        htmlFor={inputId}
                        className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[42px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-sm font-semibold cursor-pointer transition-colors"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {files.length > 0
                            ? slot.multiple
                              ? "Tambah Foto Patok"
                              : "Ganti Berkas"
                            : "Pilih File Scan"}
                        </span>
                      </label>
                      <input
                        id={inputId}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,image/*,application/pdf"
                        multiple={Boolean(slot.multiple)}
                        onChange={(e) =>
                          handleFileSelect(slot.jenis, slot.multiple, e)
                        }
                        className="sr-only"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={step === 1 ? handleResetForm : () => setStep(step - 1)}
              className="px-5 min-h-[46px] bg-white border border-slate-200 text-slate-700 text-sm font-semibold rounded-lg cursor-pointer"
            >
              {step === 1 ? "Reset" : "Kembali"}
            </button>
            {step < 3 ? (
              <button
                key="lanjut"
                type="button"
                onClick={() => pindah(step + 1)}
                className="px-7 min-h-[46px] bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Lanjut
              </button>
            ) : (
              <button
                key="simpan"
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 min-h-[46px] bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <FilePlus2 className="w-4 h-4" aria-hidden="true" />
                {submitting ? "Menyimpan..." : "Simpan & terima berkas"}
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
