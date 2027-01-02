import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import {
  generateNomorSuratTugas,
  getJakartaDateStr,
  recommendPetugasForPermohonan,
} from "../../domain/kasi";
import type {
  LampiranBerkas,
  Permohonan,
  PublicUser,
} from "../../domain/types";
import type { TerbitkanSuratTugasInput } from "../../services/dataService";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";

interface PenugasanKasiViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  initialSelectedId?: string;
  onTerbitkanSuratTugas: (
    permohonanId: string,
    input: TerbitkanSuratTugasInput,
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

export function PenugasanKasiView({
  permohonanList,
  petugasOptions,
  initialSelectedId,
  onTerbitkanSuratTugas,
  onOpenDetail,
}: PenugasanKasiViewProps) {
  const queueItems = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === "LUNAS" ||
          p.status === "PENGUKURAN_GAGAL" ||
          p.status === "VERIFIKASI_GAGAL" ||
          p.status === "SURAT_TUGAS_TERBIT",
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
    const firstLunas = queueItems.find(
      (p) =>
        p.status === "LUNAS" ||
        p.status === "PENGUKURAN_GAGAL" ||
        p.status === "VERIFIKASI_GAGAL",
    );
    return firstLunas?.id ?? queueItems[0]?.id ?? "";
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

  const recommendation = useMemo(() => {
    if (!selected) return null;
    return recommendPetugasForPermohonan(
      selected,
      petugasOptions,
      permohonanList,
    );
  }, [selected, petugasOptions, permohonanList]);

  const [nomorSuratTugas, setNomorSuratTugas] = useState("");
  const [tanggalSuratTugas, setTanggalSuratTugas] = useState(() =>
    getJakartaDateStr(),
  );
  const [petugasId, setPetugasId] = useState("");
  const [alasanGantiPetugas, setAlasanGantiPetugas] = useState("");
  const [fileTte, setFileTte] = useState<LampiranBerkas | undefined>(undefined);
  const [sudahTte, setSudahTte] = useState(false);
  const [catatan, setCatatan] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setNomorSuratTugas(
      selected.suratTugas?.nomorSuratTugas ??
        generateNomorSuratTugas(permohonanList),
    );
    setTanggalSuratTugas(
      selected.suratTugas?.tanggalSuratTugas ?? getJakartaDateStr(),
    );
    setPetugasId(
      selected.suratTugas?.petugasId ??
        recommendation?.recommendedUser?.id ??
        selected.petugasId ??
        "",
    );
    setAlasanGantiPetugas(selected.suratTugas?.alasanGantiPetugas ?? "");
    setFileTte(selected.suratTugas?.fileTte);
    setSudahTte(selected.suratTugas?.sudahTte ?? false);
    setCatatan("");
    setErrorMessage(null);
  }, [selected?.id, selected?.status, recommendation?.recommendedUser?.id]);

  const canIssueSuratTugas =
    selected &&
    (selected.status === "LUNAS" ||
      selected.status === "PENGUKURAN_GAGAL" ||
      selected.status === "VERIFIKASI_GAGAL");

  const recommendedId = recommendation?.recommendedUser?.id;
  const isReplacedFromRecommendation = Boolean(
    recommendedId && petugasId && petugasId !== recommendedId,
  );

  function handleTteFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileTte({
      id: `doc-tte-${Date.now()}`,
      jenis: "suratTugasTte",
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || "application/pdf",
      uploadedAt: new Date().toISOString(),
    });
    setSudahTte(true);
    e.target.value = "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!nomorSuratTugas.trim()) {
      setErrorMessage("Nomor Surat Tugas wajib diisi.");
      return;
    }
    if (!petugasId) {
      setErrorMessage("Pilih petugas ukur yang akan ditugaskan.");
      return;
    }
    if (isReplacedFromRecommendation && alasanGantiPetugas.trim().length < 3) {
      setErrorMessage(
        "Karena petugas diganti dari saran sistem, alasan penggantian wajib diisi minimal 3 karakter.",
      );
      return;
    }
    if (!sudahTte && !fileTte) {
      setErrorMessage(
        "Unggah berkas Surat Tugas bertanda tangan elektronik atau centang konfirmasi sudah ditandatangani.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onTerbitkanSuratTugas(selected.id, {
        nomorSuratTugas: nomorSuratTugas.trim(),
        tanggalSuratTugas,
        petugasId,
        recommendedPetugasId: recommendedId,
        alasanGantiPetugas: isReplacedFromRecommendation
          ? alasanGantiPetugas.trim()
          : undefined,
        fileTte,
        sudahTte,
        catatan,
      });
      setSuccessMessage(
        `Surat Tugas ${updated.suratTugas?.nomorSuratTugas} berhasil diterbitkan untuk ${updated.suratTugas?.petugasNama}. Berkas kini siap diukur di lapangan.`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal menerbitkan Surat Tugas.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="antrean space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Tunjuk Petugas Ukur &amp; <TermTooltip term="Surat tugas" />
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Untuk berkas yang sudah lunas, sistem menyarankan petugas yang
          tersedia pada tanggal ukur dengan beban paling sedikit. Anda dapat
          mengganti petugas dengan mengisi alasan.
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
        {/* Daftar Antrean Penugasan */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Antrean penugasan
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-600 tabular-nums">
              {queueItems.length} berkas
            </span>
          </div>
          {queueItems.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-600">
              Belum ada tugas. Semua sudah beres.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[580px] overflow-y-auto">
              {queueItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSuccessMessage(null);
                  }}
                  className={`w-full text-left p-4 transition-colors cursor-pointer ${
                    item.id === selected?.id
                      ? "bg-blue-50/70"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {item.nomor}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1.5 truncate">
                    {item.namaPemohon}
                  </p>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {item.jenisPetugas ?? "ASN"} · Jadwal:{" "}
                    {formatDateTimeId(item.jadwal)}
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Form Penugasan & Surat Tugas */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              Pilih berkas dari daftar untuk menunjuk petugas ukur dan
              menerbitkan Surat Tugas.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {selected.nomor}
                    </span>
                    <StatusBadge status={selected.status} />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1.5">
                    {selected.namaPemohon}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Lokasi: {selected.alamatLokasi}
                  </p>
                  <p className="text-sm text-slate-600 font-mono tabular-nums mt-0.5">
                    Jadwal ukur: {formatDateTimeId(selected.jadwal)} WITA ·
                    Jalur: {selected.jenisPetugas ?? "ASN"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDetail(selected.id)}
                  className="text-sm font-semibold text-blue-800 hover:text-blue-950 underline self-start cursor-pointer min-h-[40px]"
                >
                  Lihat berkas lengkap
                </button>
              </div>

              {canIssueSuratTugas ? (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2"
                    >
                      <AlertCircle
                        className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                        aria-hidden="true"
                      />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {/* Rekomendasi Otomatis */}
                  {recommendation?.recommendedUser && (
                    <div className="p-4 rounded-xl bg-blue-50/80 border border-blue-200 text-sm text-blue-950 flex items-start gap-2.5">
                      <Sparkles
                        className="w-4 h-4 text-blue-800 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="font-bold">
                          Saran petugas dari sistem (beban paling sedikit):{" "}
                          {recommendation.recommendedUser.nama}
                        </p>
                        <p className="text-blue-900 mt-0.5">
                          Dipilih dari petugas yang jadwalnya tidak bentrok dan
                          tugas aktifnya paling sedikit. Anda dapat menggantinya
                          di bawah ini dengan mengisi alasan.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Daftar Kandidat Petugas */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        Pilih petugas ukur ({selected.jenisPetugas ?? "ASN"})
                      </span>
                      <span className="text-sm text-slate-600">
                        Diurutkan berdasarkan ketersediaan &amp; beban kerja
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {recommendation?.candidates.map((cand) => {
                        const isSelected = petugasId === cand.user.id;
                        const isRec = cand.user.id === recommendedId;
                        return (
                          <label
                            key={cand.user.id}
                            className={`flex items-center justify-between gap-3 p-4 min-h-[52px] rounded-xl border ${
                              !cand.available
                                ? "bg-slate-50 border-slate-200 opacity-70 cursor-not-allowed"
                                : isSelected
                                  ? "bg-blue-50/70 border-blue-800 cursor-pointer"
                                  : "bg-white border-slate-200 hover:bg-slate-50 cursor-pointer"
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <input
                                type="radio"
                                name="petugas-penugasan"
                                disabled={!cand.available}
                                checked={isSelected}
                                onChange={() => setPetugasId(cand.user.id)}
                                className="h-4 w-4 text-blue-800 focus:ring-blue-800"
                              />
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {cand.user.nama}
                                  {isRec && (
                                    <span className="ml-2 text-sm font-semibold text-blue-800">
                                      (Saran sistem)
                                    </span>
                                  )}
                                </p>
                                <p className="text-sm text-slate-600 font-mono tabular-nums">
                                  Beban aktif: {cand.activeWorkload} tugas ·{" "}
                                  {cand.user.email}
                                </p>
                              </div>
                            </div>

                            {cand.available ? (
                              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 shrink-0">
                                <UserCheck
                                  className="w-4 h-4"
                                  aria-hidden="true"
                                />
                                Tersedia
                              </span>
                            ) : (
                              <span className="text-sm font-semibold text-red-700 font-mono shrink-0">
                                Bentrok ({cand.conflictingNomor})
                              </span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {isReplacedFromRecommendation && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                      <label
                        htmlFor="alasan-ganti-petugas"
                        className="block text-sm font-semibold text-amber-950"
                      >
                        Alasan mengganti saran petugas{" "}
                        <span className="text-red-700">*</span>
                      </label>
                      <input
                        id="alasan-ganti-petugas"
                        type="text"
                        required
                        value={alasanGantiPetugas}
                        onChange={(e) => setAlasanGantiPetugas(e.target.value)}
                        placeholder="Contoh: Petugas pengganti lebih menguasai area kecamatan lokasi"
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-700"
                      />
                    </div>
                  )}

                  {/* Data Surat Tugas & TTE */}
                  <div className="border-t border-slate-200 pt-4 space-y-4">
                    <h4 className="text-sm font-bold text-slate-900">
                      Detail <TermTooltip term="Surat tugas" /> &amp; tanda
                      tangan elektronik (<TermTooltip term="TTE" />)
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="st-nomor"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Nomor surat tugas{" "}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="st-nomor"
                          type="text"
                          required
                          value={nomorSuratTugas}
                          onChange={(e) => setNomorSuratTugas(e.target.value)}
                          placeholder="ST/2026/BPN-5203/003"
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="st-tanggal"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Tanggal surat tugas{" "}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="st-tanggal"
                          type="date"
                          required
                          value={tanggalSuratTugas}
                          onChange={(e) => setTanggalSuratTugas(e.target.value)}
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <p className="text-sm font-semibold text-slate-800">
                        Lengkapi salah satu atau keduanya sebelum menerbitkan
                        surat tugas:
                      </p>

                      <div className="flex flex-wrap items-center gap-3">
                        <label
                          htmlFor="upload-st-tte"
                          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                        >
                          <Upload className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {fileTte
                              ? "Ganti file surat tugas bertanda tangan"
                              : "Unggah surat tugas bertanda tangan"}
                          </span>
                        </label>
                        <input
                          id="upload-st-tte"
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"
                          onChange={handleTteFileChange}
                          className="sr-only"
                        />
                        {fileTte && (
                          <span className="text-sm font-medium text-blue-800">
                            Terlampir: {fileTte.namaFile}
                          </span>
                        )}
                      </div>

                      <label className="flex items-center gap-2.5 pt-1 cursor-pointer min-h-[44px]">
                        <input
                          type="checkbox"
                          checked={sudahTte}
                          onChange={(e) => setSudahTte(e.target.checked)}
                          className="h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800"
                        />
                        <span className="text-sm font-medium text-slate-900">
                          Surat tugas sudah ditandatangani secara elektronik (
                          <TermTooltip term="TTE" />)
                        </span>
                      </label>
                    </div>

                    <div>
                      <label
                        htmlFor="st-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan penugasan (Opsional)
                      </label>
                      <input
                        id="st-catatan"
                        type="text"
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Arahan tambahan untuk petugas ukur"
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {submitting
                          ? "Menerbitkan surat tugas..."
                          : "Tunjuk petugas ukur & terbitkan surat tugas"}
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-blue-800 font-bold">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Surat tugas sudah diterbitkan</span>
                    </div>
                    {selected.suratTugas ? (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2">
                        <div>
                          <dt className="text-slate-600">Nomor surat tugas</dt>
                          <dd className="font-mono font-bold text-slate-900 mt-0.5">
                            {selected.suratTugas.nomorSuratTugas}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">Tanggal terbit</dt>
                          <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                            {selected.suratTugas.tanggalSuratTugas}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">Petugas ditunjuk</dt>
                          <dd className="font-semibold text-slate-900 mt-0.5">
                            {selected.suratTugas.petugasNama} (
                            {selected.suratTugas.jenisPetugas})
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">
                            Tanda tangan elektronik
                          </dt>
                          <dd className="font-semibold text-emerald-700 mt-0.5">
                            {selected.suratTugas.sudahTte
                              ? "Sudah ditandatangani"
                              : "Menunggu tanda tangan"}
                            {selected.suratTugas.fileTte
                              ? ` · ${selected.suratTugas.fileTte.namaFile}`
                              : ""}
                          </dd>
                        </div>
                        {selected.suratTugas.alasanGantiPetugas && (
                          <div className="sm:col-span-2">
                            <dt className="text-slate-600">
                              Alasan penggantian petugas
                            </dt>
                            <dd className="text-slate-800 mt-0.5">
                              {selected.suratTugas.alasanGantiPetugas}
                            </dd>
                          </div>
                        )}
                      </dl>
                    ) : (
                      <p className="text-sm text-slate-600">
                        Berkas sudah siap diukur di lapangan.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
