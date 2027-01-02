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
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Layers,
  MapPin,
  Phone,
  Search,
  Upload,
} from "lucide-react";
import { getJakartaDateStr } from "../../domain/kasi";
import {
  buildMapUrl,
  isBeritaAcaraTerlambat,
  sortTugasByJadwalAsc,
} from "../../domain/lapangan";
import { getStatusDisplay } from "../../domain/statusDisplay";
import type {
  LampiranBerkas,
  Permohonan,
  PublicUser,
} from "../../domain/types";
import { formatKoordinat, maskNik } from "../../domain/workflow";
import type { SubmitPengolahanKjsbInput } from "../../services/dataService";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";

interface ModulKjsbViewProps {
  currentUser: PublicUser;
  permohonanList: Permohonan[];
  initialSelectedId?: string;
  onSubmitKjsb: (
    permohonanId: string,
    input: SubmitPengolahanKjsbInput,
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

export function ModulKjsbView({
  currentUser,
  permohonanList,
  initialSelectedId,
  onSubmitKjsb,
  onOpenDetail,
}: ModulKjsbViewProps) {
  const todayStr = getJakartaDateStr();
  const [filterMode, setFilterMode] = useState<"aktif" | "semua">("aktif");
  const [search, setSearch] = useState("");

  const sortedTasks = useMemo(
    () => sortTugasByJadwalAsc(permohonanList),
    [permohonanList],
  );

  const visibleTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedTasks.filter((p) => {
      if (filterMode === "aktif") {
        const isActive =
          p.status === "SURAT_TUGAS_TERBIT" ||
          p.status === "PENGUKURAN_BERHASIL" ||
          p.status === "VERIFIKASI_GAGAL" ||
          (p.status === "PENGOLAHAN_DATA" && p.perluPerbaikanPemetaan === true);
        if (!isActive) return false;
      }
      if (!q) return true;
      return (
        p.nomor.toLowerCase().includes(q) ||
        p.namaPemohon.toLowerCase().includes(q) ||
        p.alamatLokasi.toLowerCase().includes(q)
      );
    });
  }, [sortedTasks, filterMode, search]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      sortedTasks.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    const firstActive = sortedTasks.find(
      (p) =>
        p.status === "SURAT_TUGAS_TERBIT" ||
        p.status === "PENGUKURAN_BERHASIL" ||
        p.status === "VERIFIKASI_GAGAL" ||
        (p.status === "PENGOLAHAN_DATA" && p.perluPerbaikanPemetaan === true),
    );
    return firstActive?.id ?? sortedTasks[0]?.id ?? "";
  });

  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(() =>
    Boolean(initialSelectedId),
  );

  useEffect(() => {
    if (
      initialSelectedId &&
      sortedTasks.some((p) => p.id === initialSelectedId)
    ) {
      setSelectedId(initialSelectedId);
      setMobileDetailOpen(true);
      return;
    }
    if (
      sortedTasks.length > 0 &&
      !sortedTasks.some((p) => p.id === selectedId)
    ) {
      const firstActive = sortedTasks.find(
        (p) =>
          p.status === "SURAT_TUGAS_TERBIT" ||
          p.status === "PENGUKURAN_BERHASIL" ||
          p.status === "VERIFIKASI_GAGAL" ||
          (p.status === "PENGOLAHAN_DATA" && p.perluPerbaikanPemetaan === true),
      );
      setSelectedId(firstActive?.id ?? sortedTasks[0].id);
    }
  }, [initialSelectedId, sortedTasks, selectedId]);

  const selected = useMemo(
    () => sortedTasks.find((p) => p.id === selectedId) ?? null,
    [sortedTasks, selectedId],
  );

  const [tanggalPengukuran, setTanggalPengukuran] = useState(todayStr);
  const [gambarKartir, setGambarKartir] = useState<LampiranBerkas | undefined>(
    undefined,
  );
  const [beritaAcaraKjsb, setBeritaAcaraKjsb] = useState<
    LampiranBerkas | undefined
  >(undefined);
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setTanggalPengukuran(todayStr);
    setGambarKartir(undefined);
    setBeritaAcaraKjsb(undefined);
    setCatatan("");
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [selected?.id, todayStr]);

  const isPerbaikanPemetaan = Boolean(
    selected &&
    selected.status === "PENGOLAHAN_DATA" &&
    selected.perluPerbaikanPemetaan === true,
  );

  const canUpload = Boolean(
    selected &&
    (selected.status === "SURAT_TUGAS_TERBIT" ||
      selected.status === "PENGUKURAN_BERHASIL" ||
      selected.status === "VERIFIKASI_GAGAL" ||
      isPerbaikanPemetaan),
  );

  const terlambatWarning = selected
    ? isBeritaAcaraTerlambat(selected.jadwal, tanggalPengukuran)
    : false;

  function handleSelectTask(id: string) {
    setSelectedId(id);
    setMobileDetailOpen(true);
  }

  function handleFileUpload(
    target: "gambarKartir" | "baLapanganKjsb",
    e: ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const doc: LampiranBerkas = {
      id: `doc-kjsb-${target}-${Date.now()}`,
      jenis: target,
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || "application/octet-stream",
      uploadedAt: new Date().toISOString(),
    };
    if (target === "gambarKartir") {
      setGambarKartir(doc);
    } else {
      setBeritaAcaraKjsb(doc);
    }
    e.target.value = "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalPengukuran)) {
      setErrorMessage("Tanggal pelaksanaan pengukuran wajib diisi.");
      return;
    }
    if (!gambarKartir) {
      setErrorMessage("Unggah Gambar Kartir terlebih dahulu.");
      return;
    }
    if (!beritaAcaraKjsb) {
      setErrorMessage("Unggah Berita Acara terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitKjsb(selected.id, {
        tanggalPengukuran,
        gambarKartir,
        beritaAcaraKjsb,
        catatan,
      });
      setSuccessMessage(
        "Gambar kartir dan berita acara berhasil diunggah. Berkas kini masuk antrean pemeriksaan Kasi.",
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah dokumen pengukuran KJSB.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Daftar tugas pengukuran mitra <TermTooltip term="KJSB" />
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Menampilkan permohonan yang ditugaskan kepada{" "}
          <span className="font-semibold text-slate-900">
            {currentUser.nama}
          </span>
          . Unggah <TermTooltip term="Gambar kartir" /> dan{" "}
          <TermTooltip term="Berita acara" /> untuk diteruskan ke pemeriksaan
          Kasi.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daftar Berkas Ditugaskan */}
        <section
          aria-label="Daftar Tugas KJSB"
          className={`lg:col-span-4 space-y-3 ${
            mobileDetailOpen ? "hidden lg:block" : "block"
          }`}
        >
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterMode("aktif")}
                className={`flex-1 py-2 min-h-[42px] text-sm font-semibold rounded-md cursor-pointer ${
                  filterMode === "aktif"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Perlu diunggah
              </button>
              <button
                type="button"
                onClick={() => setFilterMode("semua")}
                className={`flex-1 py-2 min-h-[42px] text-sm font-semibold rounded-md cursor-pointer ${
                  filterMode === "semua"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Semua ({sortedTasks.length})
              </button>
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari nomor, pemohon, atau lokasi KJSB"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor / pemohon / lokasi..."
                className="w-full pl-9 pr-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>
          </div>

          {visibleTasks.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 text-center text-sm text-slate-600">
              Belum ada tugas. Semua sudah beres.
            </div>
          ) : (
            <div className="space-y-3">
              {visibleTasks.map((item) => {
                const isSelected = item.id === selected?.id;
                const isLateBa =
                  item.status === "SURAT_TUGAS_TERBIT" &&
                  isBeritaAcaraTerlambat(item.jadwal, todayStr);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTask(item.id)}
                    className={`w-full text-left bg-white border rounded-xl p-4 space-y-2 transition-colors cursor-pointer ${
                      isSelected
                        ? "border-blue-800 ring-1 ring-blue-800 bg-blue-50/40"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {item.nomor}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>

                    <p className="text-sm font-bold text-slate-900">
                      {item.namaPemohon}
                    </p>

                    <p className="text-sm text-slate-600 line-clamp-2">
                      {item.alamatLokasi}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600 pt-1">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-blue-800 tabular-nums">
                        <Calendar className="w-4 h-4" aria-hidden="true" />
                        {formatDateTimeId(item.jadwal)}
                      </span>
                      {item.suratTugas?.nomorSuratTugas && (
                        <span className="font-mono text-slate-600">
                          · {item.suratTugas.nomorSuratTugas}
                        </span>
                      )}
                    </div>

                    {isLateBa && (
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-sm font-semibold text-red-800">
                        <AlertTriangle
                          className="w-4 h-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>Melewati jadwal pengukuran</span>
                      </div>
                    )}
                    {item.status === "PENGOLAHAN_DATA" &&
                      item.perluPerbaikanPemetaan && (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-sm font-semibold text-amber-900">
                          <AlertTriangle
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Perlu perbaikan gambar</span>
                        </div>
                      )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Detail Berkas & Unggah Dokumen KJSB */}
        <section
          aria-label="Detail dan Unggah Dokumen KJSB"
          className={`lg:col-span-8 space-y-4 ${
            mobileDetailOpen ? "block" : "hidden lg:block"
          }`}
        >
          <div className="lg:hidden">
            <button
              type="button"
              onClick={() => setMobileDetailOpen(false)}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Kembali ke daftar berkas</span>
            </button>
          </div>

          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              Pilih salah satu berkas penugasan untuk mengunggah gambar kartir
              dan berita acara.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Ringkasan Berkas & Peta */}
              <div className="p-4 sm:p-6 border-b border-slate-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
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
                      NIK: {maskNik(selected.nik)}
                      {selected.suratTugas?.nomorSuratTugas ? (
                        <>
                          {" "}
                          · <TermTooltip term="Surat tugas" />:{" "}
                          {selected.suratTugas.nomorSuratTugas}
                        </>
                      ) : null}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDetail(selected.id)}
                    className="text-sm font-semibold text-blue-800 hover:text-blue-950 underline self-start cursor-pointer min-h-[40px]"
                  >
                    Lihat berkas &amp; riwayat
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <MapPin
                        className="w-4 h-4 text-blue-800"
                        aria-hidden="true"
                      />
                      <span>Lokasi bidang &amp; koordinat</span>
                    </p>
                    <p className="text-slate-900">{selected.alamatLokasi}</p>
                    <p className="font-mono text-slate-700 tabular-nums">
                      {formatKoordinat(selected.koordinat)}
                    </p>
                  </div>

                  <div className="space-y-2 sm:text-right flex flex-col sm:items-end justify-between">
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-700 flex items-center sm:justify-end gap-1.5">
                        <Phone
                          className="w-4 h-4 text-slate-500"
                          aria-hidden="true"
                        />
                        <span>Kontak pemohon</span>
                      </p>
                      <p className="font-mono text-slate-900 tabular-nums">
                        {selected.kontakWa}
                      </p>
                      <p className="font-mono text-blue-800 font-semibold">
                        Jadwal: {formatDateTimeId(selected.jadwal)} WITA
                      </p>
                    </div>

                    <a
                      href={buildMapUrl(
                        selected.koordinat,
                        selected.shareLocationUrl,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] w-full sm:w-auto bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg whitespace-nowrap"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Buka peta lokasi</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Form Unggah KJSB */}
              <div className="p-4 sm:p-6 space-y-5">
                {successMessage && (
                  <div
                    role="status"
                    className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex items-start gap-2"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{successMessage}</span>
                  </div>
                )}

                {!canUpload ? (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                    <p className="font-bold text-slate-900">
                      Dokumen pengukuran <TermTooltip term="KJSB" />
                    </p>
                    {selected.pengolahanData ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-1">
                        <div>
                          <dt className="text-slate-600">
                            <TermTooltip term="Gambar kartir" />
                          </dt>
                          <dd className="font-semibold text-slate-900 mt-0.5 break-all">
                            {selected.pengolahanData.gambarKartir.namaFile}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">
                            <TermTooltip term="Berita acara" />
                          </dt>
                          <dd className="font-semibold text-slate-900 mt-0.5 break-all">
                            {selected.pengolahanData.beritaAcara.namaFile}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">Diunggah oleh</dt>
                          <dd className="text-slate-900 mt-0.5">
                            {selected.pengolahanData.disimpanOlehNama}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">Waktu unggah</dt>
                          <dd className="font-mono text-slate-800 mt-0.5">
                            {formatDateTimeId(
                              selected.pengolahanData.disimpanAt,
                            )}
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p className="text-sm text-slate-600">
                        Status berkas saat ini adalah{" "}
                        <span className="font-semibold">
                          {getStatusDisplay(selected.status).label}
                        </span>{" "}
                        dan tidak memerlukan unggahan dokumen saat ini.
                      </p>
                    )}
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmit}
                    className="space-y-5"
                    noValidate
                  >
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        Unggah <TermTooltip term="Gambar kartir" /> &amp;{" "}
                        <TermTooltip term="Berita acara" /> (
                        <TermTooltip term="KJSB" />)
                      </h4>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Setelah dokumen dikirim, berkas otomatis masuk ke
                        antrean pemeriksaan Kasi.
                      </p>
                    </div>

                    {isPerbaikanPemetaan && (
                      <div
                        role="alert"
                        className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 space-y-1"
                      >
                        <p className="font-bold">
                          Perlu perbaikan pemetaan dari Kasi
                        </p>
                        <p>
                          {selected.catatanPerbaikanPemetaan ||
                            "Silakan perbaiki gambar kartir dan unggah ulang untuk diperiksa kembali oleh Kasi."}
                        </p>
                      </div>
                    )}

                    {terlambatWarning && (
                      <div
                        role="alert"
                        className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
                      >
                        <AlertTriangle
                          className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>
                          <strong>Peringatan keterlambatan:</strong> Tanggal
                          pengukuran ({tanggalPengukuran}) melewati jadwal
                          pengukuran yang ditetapkan.
                        </span>
                      </div>
                    )}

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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="kjsb-tanggal"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Tanggal pengukuran lapangan
                        </label>
                        <input
                          id="kjsb-tanggal"
                          type="date"
                          value={tanggalPengukuran}
                          onChange={(e) => setTanggalPengukuran(e.target.value)}
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div>
                        <p className="block text-sm font-medium text-slate-800 mb-1.5">
                          Pelaksana KJSB
                        </p>
                        <input
                          type="text"
                          readOnly
                          value={currentUser.nama}
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-200 bg-slate-50 text-slate-700 rounded-lg"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <p className="text-sm font-bold text-slate-900">
                        1. <TermTooltip term="Gambar kartir" /> / Gambar ukur
                        (Versi KJSB) <span className="text-red-600">*</span>
                      </p>
                      <label
                        htmlFor="kjsb-gambar-kartir"
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {gambarKartir
                            ? "Ganti gambar kartir"
                            : "Pilih file gambar kartir"}
                        </span>
                      </label>
                      <input
                        id="kjsb-gambar-kartir"
                        type="file"
                        accept=".pdf,.dwg,.dxf,.jpg,.jpeg,.png,application/pdf,image/*"
                        onChange={(e) => handleFileUpload("gambarKartir", e)}
                        className="sr-only"
                      />
                      <p className="text-sm text-slate-600 break-all">
                        {gambarKartir
                          ? `Terlampir: ${gambarKartir.namaFile}`
                          : "Format PDF, DWG, DXF, atau gambar."}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <p className="text-sm font-bold text-slate-900">
                        2. <TermTooltip term="Berita acara" /> pengukuran &amp;
                        kualitas data (Versi KJSB){" "}
                        <span className="text-red-600">*</span>
                      </p>
                      <label
                        htmlFor="kjsb-berita-acara"
                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {beritaAcaraKjsb
                            ? "Ganti file berita acara"
                            : "Pilih file berita acara"}
                        </span>
                      </label>
                      <input
                        id="kjsb-berita-acara"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"
                        onChange={(e) => handleFileUpload("baLapanganKjsb", e)}
                        className="sr-only"
                      />
                      <p className="text-sm text-slate-600 break-all">
                        {beritaAcaraKjsb
                          ? `Terlampir: ${beritaAcaraKjsb.namaFile}`
                          : "Format PDF atau hasil pindai berita acara resmi KJSB."}
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="kjsb-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan lapangan (Opsional)
                      </label>
                      <textarea
                        id="kjsb-catatan"
                        rows={2}
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Catatan hasil ukur atau koordinat patok..."
                        className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <Layers className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {submitting
                          ? "Mengirim dokumen..."
                          : "Kirim dokumen ke pemeriksaan Kasi"}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
