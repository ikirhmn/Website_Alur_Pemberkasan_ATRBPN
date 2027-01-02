import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  ExternalLink,
  MapPin,
  Phone,
  Search,
} from "lucide-react";
import { getJakartaDateStr } from "../../domain/kasi";
import {
  buildMapUrl,
  isBeritaAcaraTerlambat,
  sortTugasByJadwalAsc,
} from "../../domain/lapangan";
import type {
  MasterDataStore,
  Permohonan,
  PublicUser,
} from "../../domain/types";
import { formatKoordinat, maskNik } from "../../domain/workflow";
import type {
  SimpanPersiapanInput,
  SubmitBeritaAcaraInput,
  SubmitPengolahanAsnInput,
} from "../../services/dataService";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";
import { FormBeritaAcaraLapangan } from "./FormBeritaAcaraLapangan";
import { FormPengolahanDataAsn } from "./FormPengolahanDataAsn";
import { FormPersiapanPengukuran } from "./FormPersiapanPengukuran";

interface ModulPetugasUkurViewProps {
  currentUser: PublicUser;
  permohonanList: Permohonan[];
  masterData: MasterDataStore;
  initialSelectedId?: string;
  onSimpanPersiapan: (
    permohonanId: string,
    input: SimpanPersiapanInput,
  ) => Promise<Permohonan>;
  onSubmitBeritaAcara: (
    permohonanId: string,
    input: SubmitBeritaAcaraInput,
  ) => Promise<Permohonan>;
  onSubmitPengolahanData: (
    permohonanId: string,
    input: SubmitPengolahanAsnInput,
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

type FieldTab = "persiapan" | "berita-acara" | "pengolahan";

export function ModulPetugasUkurView({
  currentUser,
  permohonanList,
  masterData,
  initialSelectedId,
  onSimpanPersiapan,
  onSubmitBeritaAcara,
  onSubmitPengolahanData,
  onOpenDetail,
}: ModulPetugasUkurViewProps) {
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
  const [activeTab, setActiveTab] = useState<FieldTab>("persiapan");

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

  useEffect(() => {
    if (!selected) return;
    if (
      selected.status === "PENGUKURAN_BERHASIL" ||
      selected.status === "VERIFIKASI_GAGAL" ||
      selected.status === "PENGOLAHAN_DATA"
    ) {
      setActiveTab("pengolahan");
    } else if (selected.persiapanPengukuran) {
      setActiveTab("berita-acara");
    } else {
      setActiveTab("persiapan");
    }
  }, [selected?.id, selected?.status, selected?.perluPerbaikanPemetaan]);

  function handleSelectTask(id: string) {
    setSelectedId(id);
    setMobileDetailOpen(true);
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Daftar tugas pengukuran lapangan
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Diurutkan dari jadwal ukur terdekat · Petugas:{" "}
          <span className="font-semibold text-slate-900">
            {currentUser.nama}
          </span>
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daftar Tugas Saya */}
        <section
          aria-label="Daftar Tugas Saya"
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
                Perlu dikerjakan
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
                aria-label="Cari nomor, pemohon, atau lokasi"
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
                        <span>Berita acara melewati hari ukur</span>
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

        {/* Workspace Tugas Terpilih */}
        <section
          aria-label="Detail dan Formulir Lapangan"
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
              <span>Kembali ke daftar tugas</span>
            </button>
          </div>

          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              Pilih salah satu tugas pengukuran untuk mengisi persiapan, berita
              acara, atau pengolahan gambar.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Header Ringkasan Lokasi & Peta */}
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

                {/* Tab Tahapan Pekerjaan Lapangan */}
                <div
                  role="tablist"
                  aria-label="Tahapan pekerjaan lapangan"
                  className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl"
                >
                  {(
                    [
                      ["persiapan", "1. Persiapan", true],
                      [
                        "berita-acara",
                        "2. Berita acara",
                        Boolean(
                          selected.persiapanPengukuran ||
                          selected.beritaAcaraLapangan,
                        ),
                      ],
                      [
                        "pengolahan",
                        "3. Pengolahan",
                        selected.beritaAcaraLapangan?.hasil === "BERHASIL" ||
                          [
                            "PENGUKURAN_BERHASIL",
                            "VERIFIKASI_GAGAL",
                            "PENGOLAHAN_DATA",
                          ].includes(selected.status),
                      ],
                    ] as const
                  ).map(([kunci, label, terbuka]) => (
                    <button
                      key={kunci}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === kunci}
                      disabled={!terbuka}
                      onClick={() => setActiveTab(kunci)}
                      className={`px-2 py-2.5 min-h-[44px] text-sm font-semibold rounded-lg transition-colors ${
                        activeTab === kunci
                          ? "bg-white text-slate-900 shadow-sm"
                          : "text-slate-600"
                      } ${terbuka ? "cursor-pointer" : "opacity-40 cursor-not-allowed"}`}
                    >
                      {terbuka ? label : `🔒 ${label}`}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Tahap berikutnya terbuka setelah tahap sebelumnya disimpan.
                </p>
              </div>

              <div className="p-4 sm:p-6">
                {activeTab === "persiapan" && (
                  <FormPersiapanPengukuran
                    permohonan={selected}
                    masterData={masterData}
                    onSimpan={onSimpanPersiapan}
                    onProceedToBa={() => setActiveTab("berita-acara")}
                  />
                )}

                {activeTab === "berita-acara" && (
                  <FormBeritaAcaraLapangan
                    permohonan={selected}
                    currentUser={currentUser}
                    masterData={masterData}
                    onSubmitBa={onSubmitBeritaAcara}
                    onProceedToPengolahan={() => setActiveTab("pengolahan")}
                  />
                )}

                {activeTab === "pengolahan" && (
                  <FormPengolahanDataAsn
                    permohonan={selected}
                    onSubmitPengolahan={onSubmitPengolahanData}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
