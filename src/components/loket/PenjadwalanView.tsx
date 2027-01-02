import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Printer,
  UserCheck,
} from "lucide-react";
import {
  extractDatePart,
  getAsnAvailabilityForDate,
  isWeekday,
} from "../../domain/loket";
import type { JenisPetugas, Permohonan, PublicUser } from "../../domain/types";
import type { PenjadwalanInput } from "../../services/dataService";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";
import { TandaTerimaModal } from "./TandaTerimaModal";

interface PenjadwalanViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  initialSelectedId?: string;
  onSimpanPenjadwalan: (
    permohonanId: string,
    input: PenjadwalanInput,
  ) => Promise<Permohonan>;
  onNavigateSps: (permohonanId: string) => void;
}

const TIME_SLOTS = ["09:00", "10:30", "13:00", "14:30"] as const;

function getNextWeekdayDate(): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + 8);
  while (dt.getDay() === 0 || dt.getDay() === 6) {
    dt.setDate(dt.getDate() + 1);
  }
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function PenjadwalanView({
  permohonanList,
  petugasOptions,
  initialSelectedId,
  onSimpanPenjadwalan,
  onNavigateSps,
}: PenjadwalanViewProps) {
  const queueItems = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === "LENGKAP" ||
          p.status === "PENGUKURAN_GAGAL" ||
          p.status === "JADWAL_DIPILIH",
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
    const firstReady = queueItems.find(
      (p) => p.status === "LENGKAP" || p.status === "PENGUKURAN_GAGAL",
    );
    return firstReady?.id ?? queueItems[0]?.id ?? "";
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

  const [tanggal, setTanggal] = useState<string>(() => getNextWeekdayDate());
  const [jam, setJam] = useState<string>("09:00");
  const [jenisPetugas, setJenisPetugas] = useState<JenisPetugas>("ASN");
  const [petugasId, setPetugasId] = useState<string>("");
  const [catatan, setCatatan] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedPermohonan, setSavedPermohonan] = useState<Permohonan | null>(
    null,
  );
  const [tandaTerimaTarget, setTandaTerimaTarget] = useState<Permohonan | null>(
    null,
  );

  useEffect(() => {
    if (!selected) return;
    const existingDate = extractDatePart(selected.jadwal);
    setTanggal(existingDate ?? getNextWeekdayDate());
    setJenisPetugas(selected.jenisPetugas ?? "ASN");
    setPetugasId(selected.petugasId ?? "");
    setCatatan("");
    setErrorMessage(null);
  }, [selected?.id]);

  const dateIsWeekday = isWeekday(tanggal);

  const asnAvailability = useMemo(() => {
    if (!dateIsWeekday) return [];
    return getAsnAvailabilityForDate(
      petugasOptions,
      permohonanList,
      tanggal,
      selected?.id,
    );
  }, [dateIsWeekday, petugasOptions, permohonanList, tanggal, selected?.id]);

  const availableAsn = useMemo(
    () => asnAvailability.filter((a) => a.available),
    [asnAvailability],
  );

  const kjsbOptions = useMemo(
    () => petugasOptions.filter((u) => u.aktif && u.role === "KJSB"),
    [petugasOptions],
  );

  // Sinkronkan pilihan default petugas saat tanggal atau jenisPetugas berubah
  useEffect(() => {
    if (jenisPetugas === "ASN") {
      const stillAvailable = availableAsn.some((a) => a.user.id === petugasId);
      if (!stillAvailable) {
        setPetugasId(availableAsn[0]?.user.id ?? "");
      }
    } else {
      const stillKjsb = kjsbOptions.some((u) => u.id === petugasId);
      if (!stillKjsb) {
        setPetugasId(kjsbOptions[0]?.id ?? "");
      }
    }
  }, [jenisPetugas, availableAsn, kjsbOptions, petugasId]);

  const canScheduleSelected =
    selected &&
    (selected.status === "LENGKAP" || selected.status === "PENGUKURAN_GAGAL");

  const allAsnFull =
    jenisPetugas === "ASN" && dateIsWeekday && availableAsn.length === 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setErrorMessage(null);
    setSavedPermohonan(null);

    if (!dateIsWeekday) {
      setErrorMessage(
        "Tanggal pengukuran hanya diperbolehkan pada hari kerja (Senin–Jumat). Akhir pekan ditolak.",
      );
      return;
    }

    if (!petugasId) {
      setErrorMessage(
        jenisPetugas === "ASN"
          ? "Tidak ada petugas ASN yang tersedia pada tanggal tersebut. Silakan pilih tanggal lain atau gunakan KJSB."
          : "Pilih petugas pelaksana KJSB terlebih dahulu.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onSimpanPenjadwalan(selected.id, {
        tanggal,
        jam,
        jenisPetugas,
        petugasId,
        catatan,
      });
      setSavedPermohonan(updated);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal menyimpan jadwal ukur.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function findPetugasFor(p: Permohonan): PublicUser | null {
    if (!p.petugasId) return null;
    return petugasOptions.find((u) => u.id === p.petugasId) ?? null;
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Atur Jadwal Ukur &amp; Tanda Terima Berkas
        </h2>
        <p className="text-sm text-slate-700 mt-1">
          Pilih tanggal hari kerja (Senin–Jumat) dan jenis petugas (Petugas Ukur
          BPN atau <TermTooltip term="KJSB" />
          ). Sistem memeriksa bentrok jadwal secara otomatis.
        </p>
      </section>

      {savedPermohonan && (
        <div
          role="status"
          className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Jadwal berkas {savedPermohonan.nomor} telah disimpan.
              </p>
              <p className="text-sm text-blue-900 mt-0.5">
                Silakan cetak Tanda Terima Berkas untuk pemohon atau lanjutkan
                ke penerbitan tagihan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setTandaTerimaTarget(savedPermohonan)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-900 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak Tanda Terima Berkas</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateSps(savedPermohonan.id)}
              className="px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              Terbitkan tagihan
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Antrean Siap Dijadwalkan */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Berkas Perlu / Sudah Jadwal
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {queueItems.length} berkas
            </span>
          </div>
          {queueItems.length === 0 ? (
            <p className="p-6 text-sm text-slate-600 text-center">
              Belum ada tugas. Tidak ada berkas yang menunggu jadwal ukur.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
              {queueItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSavedPermohonan(null);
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
                  <p className="text-sm text-slate-600 mt-0.5 truncate">
                    {item.alamatLokasi}
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Form Penjadwalan */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
              Pilih berkas dari antrean untuk menetapkan jadwal pengukuran.
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-base font-bold text-slate-900">
                      {selected.nomor}
                    </span>
                    <StatusBadge status={selected.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {selected.namaPemohon} — {selected.alamatLokasi}
                  </p>
                </div>

                {selected.jadwal && (
                  <button
                    type="button"
                    onClick={() => setTandaTerimaTarget(selected)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg shrink-0 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Cetak Tanda Terima</span>
                  </button>
                )}
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3.5 rounded-md bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2"
                >
                  <AlertCircle
                    className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                    aria-hidden="true"
                  />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="jadwal-tanggal"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Tanggal Pengukuran (Senin–Jumat){" "}
                    <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="jadwal-tanggal"
                    type="date"
                    disabled={!canScheduleSelected}
                    value={tanggal}
                    onChange={(e) => setTanggal(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 disabled:bg-slate-50"
                  />
                  {tanggal && !dateIsWeekday && (
                    <p
                      role="alert"
                      className="text-sm font-medium text-red-700 mt-1.5"
                    >
                      Akhir pekan (Sabtu/Minggu) ditolak. Pilih hari
                      Senin–Jumat.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="jadwal-jam"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Sesi Waktu (WITA)
                  </label>
                  <select
                    id="jadwal-jam"
                    disabled={!canScheduleSelected}
                    value={jam}
                    onChange={(e) => setJam(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800 disabled:bg-slate-50"
                  >
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot} WITA
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Pilihan Jenis Petugas */}
              <div className="space-y-2">
                <span className="block text-sm font-medium text-slate-800">
                  Jenis Petugas Pelaksana
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(["ASN", "KJSB"] as const).map((type) => {
                    const active = jenisPetugas === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        disabled={!canScheduleSelected}
                        onClick={() => setJenisPetugas(type)}
                        className={`p-3.5 min-h-[52px] text-left rounded-xl border transition-colors cursor-pointer disabled:opacity-70 ${
                          active
                            ? "bg-blue-50 border-blue-800 text-blue-950"
                            : "bg-white border-slate-300 text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        <p className="text-sm font-bold">
                          {type === "ASN"
                            ? "Petugas Ukur BPN (ASN)"
                            : "Petugas Swasta (KJSB)"}
                        </p>
                        <p className="text-sm text-slate-600 mt-0.5">
                          {type === "ASN"
                            ? "Menggunakan tagihan resmi dengan batas bayar H-1."
                            : "Pembayaran langsung melalui petugas KJSB."}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ketersediaan ASN atau Pilihan KJSB */}
              {jenisPetugas === "ASN" ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-800">
                      Ketersediaan Petugas Ukur pada{" "}
                      <span className="font-mono tabular-nums">{tanggal}</span>
                    </span>
                    <span className="font-mono text-sm text-slate-700 tabular-nums">
                      {availableAsn.length} dari {asnAvailability.length}{" "}
                      tersedia
                    </span>
                  </div>

                  {allAsnFull && (
                    <div
                      role="alert"
                      className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle
                          className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <p className="font-semibold">
                            Seluruh petugas ukur BPN penuh pada tanggal ini.
                          </p>
                          <p className="text-sm text-amber-900 mt-0.5">
                            Disarankan mengalihkan penjadwalan ke{" "}
                            <TermTooltip term="KJSB" /> agar jadwal pemohon
                            tidak tertunda.
                          </p>
                        </div>
                      </div>
                      {canScheduleSelected && (
                        <button
                          type="button"
                          onClick={() => setJenisPetugas("KJSB")}
                          className="px-4 py-2 min-h-[42px] bg-amber-700 hover:bg-amber-800 text-white text-sm font-semibold rounded-lg shrink-0 cursor-pointer"
                        >
                          Alihkan ke KJSB
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2">
                    {asnAvailability.map((entry) => {
                      const isChosen = petugasId === entry.user.id;
                      return (
                        <label
                          key={entry.user.id}
                          className={`flex items-center justify-between gap-3 p-3.5 min-h-[50px] rounded-xl border ${
                            !entry.available
                              ? "bg-slate-50 border-slate-200 opacity-70 cursor-not-allowed"
                              : isChosen
                                ? "bg-blue-50 border-blue-800 cursor-pointer"
                                : "bg-white border-slate-200 hover:bg-slate-50 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="radio"
                              name="petugas-asn"
                              disabled={
                                !canScheduleSelected || !entry.available
                              }
                              checked={isChosen}
                              onChange={() => setPetugasId(entry.user.id)}
                              className="h-4 w-4 text-blue-800 focus:ring-blue-800"
                            />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {entry.user.nama}
                              </p>
                              <p className="text-sm text-slate-600 truncate">
                                {entry.user.email}
                              </p>
                            </div>
                          </div>
                          {entry.available ? (
                            <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-800 shrink-0">
                              <UserCheck
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                              Tersedia
                            </span>
                          ) : (
                            <span className="text-sm font-medium text-red-700 font-mono shrink-0">
                              Bentrok ({entry.conflictingNomor})
                            </span>
                          )}
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <label
                    htmlFor="petugas-kjsb"
                    className="block text-sm font-medium text-slate-800"
                  >
                    Pilih Kantor / Petugas <TermTooltip term="KJSB" />
                  </label>
                  <select
                    id="petugas-kjsb"
                    disabled={!canScheduleSelected}
                    value={petugasId}
                    onChange={(e) => setPetugasId(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800 disabled:bg-slate-50"
                  >
                    {kjsbOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nama} ({u.email})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label
                  htmlFor="jadwal-catatan"
                  className="block text-sm font-medium text-slate-800 mb-1.5"
                >
                  Catatan Penjadwalan (Opsional)
                </label>
                <input
                  id="jadwal-catatan"
                  type="text"
                  disabled={!canScheduleSelected}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Pemohon hadir mendampingi penunjukan batas"
                  className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 disabled:bg-slate-50"
                />
              </div>

              {canScheduleSelected ? (
                <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={submitting || !dateIsWeekday || !petugasId}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {submitting ? "Menyimpan Jadwal..." : "Tetapkan Jadwal"}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-700">
                    Jadwal telah ditetapkan. Lanjutkan ke penerbitan tagihan
                    atau cetak ulang tanda terima.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigateSps(selected.id)}
                    className="px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    Terbitkan tagihan
                  </button>
                </div>
              )}
            </form>
          )}
        </div>
      </div>

      {tandaTerimaTarget && (
        <TandaTerimaModal
          permohonan={tandaTerimaTarget}
          petugas={findPetugasFor(tandaTerimaTarget)}
          onClose={() => setTandaTerimaTarget(null)}
        />
      )}
    </div>
  );
}
