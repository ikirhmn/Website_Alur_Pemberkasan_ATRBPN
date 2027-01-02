import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Search,
} from "lucide-react";
import { getLogActionType, getTrackingPhases } from "../domain/akhir";
import { buildMapUrl } from "../domain/lapangan";
import {
  PLAIN_STATUS_GROUPS,
  ROLE_PLAIN_LABELS,
  getStatusDisplay,
} from "../domain/statusDisplay";
import type { Permohonan, PublicUser, StatusLog } from "../domain/types";
import { formatKoordinat, maskNik } from "../domain/workflow";
import { formatDateTimeId } from "../utils/formatters";
import { StatusBadge } from "./StatusBadge";

interface LacakPermohonanViewProps {
  permohonanList: Permohonan[];
  logs: StatusLog[];
  currentUser: PublicUser;
  loading: boolean;
  initialSelectedId?: string;
  onOpenDetail: (permohonanId: string) => void;
}

export function LacakPermohonanView({
  permohonanList,
  logs,
  currentUser,
  loading,
  initialSelectedId,
  onOpenDetail,
}: LacakPermohonanViewProps) {
  const [search, setSearch] = useState("");
  const [statusGroupFilter, setStatusGroupFilter] = useState<string>("SEMUA");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const activeGroup = PLAIN_STATUS_GROUPS.find(
      (g) => g.key === statusGroupFilter,
    );
    return permohonanList.filter((p) => {
      if (activeGroup && !activeGroup.statuses.includes(p.status)) {
        return false;
      }
      if (!q) return true;
      return (
        p.nomor.toLowerCase().includes(q) ||
        p.namaPemohon.toLowerCase().includes(q) ||
        p.alamatLokasi.toLowerCase().includes(q)
      );
    });
  }, [permohonanList, search, statusGroupFilter]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    return permohonanList[0]?.id ?? "";
  });

  useEffect(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      setSelectedId(initialSelectedId);
      return;
    }
    if (
      filteredList.length > 0 &&
      !filteredList.some((p) => p.id === selectedId)
    ) {
      setSelectedId(filteredList[0].id);
    }
  }, [initialSelectedId, permohonanList, filteredList, selectedId]);

  const selected = useMemo(
    () =>
      filteredList.find((p) => p.id === selectedId) ?? filteredList[0] ?? null,
    [filteredList, selectedId],
  );

  const timelineLogs = useMemo(() => {
    if (!selected) return [];
    const matching = logs.filter((l) => l.permohonanId === selected.id);
    return sortOrder === "asc" ? [...matching].reverse() : matching;
  }, [logs, selected, sortOrder]);

  const phases = useMemo(
    () => (selected ? getTrackingPhases(selected.status) : []),
    [selected],
  );

  if (loading) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
        Memuat riwayat pelacakan berkas...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-xl font-bold text-slate-900">Lacak Berkas</h2>
        <p className="text-sm text-slate-700 mt-1">
          Pantau riwayat perjalanan setiap berkas dari awal diterima hingga
          selesai sesuai akses{" "}
          <span className="font-semibold text-slate-900">
            {ROLE_PLAIN_LABELS[currentUser.role]}
          </span>
          .
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Permohonan */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Cari nomor berkas atau nama pemohon"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor / pemohon / lokasi..."
                className="w-full pl-9 pr-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <select
              aria-label="Filter status lacak berkas"
              value={statusGroupFilter}
              onChange={(e) => setStatusGroupFilter(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              <option value="SEMUA">
                Semua Status ({permohonanList.length})
              </option>
              {PLAIN_STATUS_GROUPS.map((group) => (
                <option key={group.key} value={group.key}>
                  {group.label}
                </option>
              ))}
            </select>
          </div>

          {filteredList.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-700">
              Belum ada berkas yang cocok dengan pencarian Anda.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
              {filteredList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left p-4 space-y-2 transition-colors cursor-pointer ${
                    item.id === selected?.id
                      ? "bg-blue-50"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {item.nomor}
                    </span>
                    <StatusBadge status={item.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {item.namaPemohon}
                  </p>
                  <p className="text-sm text-slate-600 truncate">
                    {item.alamatLokasi}
                  </p>
                </button>
              ))}
            </div>
          )}
        </aside>

        {/* Timeline Detail */}
        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
              Pilih salah satu berkas untuk melihat riwayat perjalanannya.
            </div>
          ) : (
            <>
              <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-base font-bold text-slate-900">
                        {selected.nomor}
                      </span>
                      <StatusBadge status={selected.status} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">
                      {selected.namaPemohon}
                    </h3>
                    <p className="text-sm text-slate-700 mt-0.5 flex flex-wrap items-center gap-2">
                      <span className="font-mono">
                        NIK: {maskNik(selected.nik)}
                      </span>
                      <span>·</span>
                      <span>
                        {selected.jenisPetugas === "KJSB"
                          ? "Petugas KJSB"
                          : selected.jenisPetugas === "ASN"
                            ? "Petugas Ukur BPN"
                            : "Petugas belum ditentukan"}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2 shrink-0">
                    <a
                      href={buildMapUrl(
                        selected.koordinat,
                        selected.shareLocationUrl,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Peta Bidang</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(selected.id)}
                      className="px-4 py-2 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      Buka Detail Berkas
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
                      <p className="font-mono text-sm text-slate-600 mt-0.5">
                        {formatKoordinat(selected.koordinat)}
                      </p>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-slate-600">Jadwal Pengukuran</p>
                    <p className="font-mono font-semibold text-slate-900 mt-0.5">
                      {selected.jadwal
                        ? `${formatDateTimeId(selected.jadwal)} WITA`
                        : "Belum dijadwalkan"}
                    </p>
                  </div>
                </div>

                {/* Progress 5 Fase Layanan */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                  {phases.map((phase) => (
                    <div
                      key={phase.id}
                      className={`p-3 rounded-lg border text-sm ${
                        phase.completed
                          ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                          : phase.current
                            ? "bg-blue-800 border-blue-800 text-white"
                            : "bg-slate-50 border-slate-200 text-slate-600"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-semibold">
                        {phase.completed ? (
                          <CheckCircle2
                            className="w-4 h-4 text-emerald-700 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="w-4 h-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{phase.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Timeline Riwayat */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50">
                  <div>
                    <h4 className="text-base font-bold text-slate-900">
                      Riwayat ({timelineLogs.length} catatan)
                    </h4>
                    <p className="text-sm text-slate-600 mt-0.5">
                      Catatan lengkap siapa melakukan apa dan kapan dilakukan.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <ArrowDownUp className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {sortOrder === "asc"
                        ? "Urutan: Terlama → Terbaru"
                        : "Urutan: Terbaru → Terlama"}
                    </span>
                  </button>
                </div>

                {timelineLogs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-700">
                    Belum ada catatan riwayat untuk berkas ini.
                  </div>
                ) : (
                  <ol className="p-5 sm:p-6 space-y-0">
                    {timelineLogs.map((entry, idx) => {
                      const actionInfo = getLogActionType(entry);
                      const isLast = idx === timelineLogs.length - 1;
                      return (
                        <li
                          key={entry.id}
                          className="relative pl-7 pb-6 last:pb-0"
                        >
                          {!isLast && (
                            <span
                              aria-hidden="true"
                              className="absolute left-[9px] top-4 bottom-0 w-0.5 bg-slate-200"
                            />
                          )}
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-1.5 w-5 h-5 rounded-full border-2 border-blue-800 bg-white flex items-center justify-center"
                          >
                            <span className="w-2 h-2 rounded-full bg-blue-800" />
                          </span>

                          <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-sm">
                                <span className="font-medium text-slate-600">
                                  {entry.dariStatus
                                    ? getStatusDisplay(entry.dariStatus).label
                                    : "Awal"}
                                  {" →"}
                                </span>
                                <StatusBadge status={entry.keStatus} />
                                {actionInfo.code === "PERBAIKAN_PEMETAAN" && (
                                  <span className="px-2.5 py-0.5 text-sm font-semibold rounded-md border border-amber-300 bg-amber-50 text-amber-900">
                                    Perlu perbaikan gambar
                                  </span>
                                )}
                                {actionInfo.code === "AUTO_BATAL" && (
                                  <span className="px-2.5 py-0.5 text-sm font-semibold rounded-md border border-red-300 bg-red-50 text-red-900">
                                    Batal otomatis (lewat batas bayar)
                                  </span>
                                )}
                              </div>

                              <time
                                dateTime={entry.kapan}
                                className="font-mono text-sm tabular-nums text-slate-600"
                              >
                                {formatDateTimeId(entry.kapan)} WITA
                              </time>
                            </div>

                            <p className="text-sm text-slate-900 leading-relaxed">
                              {entry.catatan}
                            </p>

                            <p className="text-sm text-slate-700">
                              Oleh{" "}
                              <span className="font-semibold text-slate-900">
                                {entry.olehNama}
                              </span>{" "}
                              · {ROLE_PLAIN_LABELS[entry.olehRole]}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
