import { useMemo, useState } from "react";
import { RotateCcw, Search } from "lucide-react";
import {
  filterAuditLogs,
  getLogActionType,
  type AuditLogActionFilter,
} from "../domain/akhir";
import {
  PLAIN_STATUS_GROUPS,
  ROLE_PLAIN_LABELS,
  getStatusDisplay,
} from "../domain/statusDisplay";
import type { PublicUser, StatusLog } from "../domain/types";
import { formatDateTimeId } from "../utils/formatters";
import { StatusBadge } from "./StatusBadge";

interface AuditLogViewProps {
  logs: StatusLog[];
  users?: PublicUser[];
  loading?: boolean;
  onOpenPermohonan: (permohonanId: string) => void;
}

export function AuditLogView({
  logs,
  users = [],
  loading = false,
  onOpenPermohonan,
}: AuditLogViewProps) {
  const [search, setSearch] = useState("");
  const [userIdFilter, setUserIdFilter] = useState<string>("SEMUA");
  const [tanggalDari, setTanggalDari] = useState("");
  const [tanggalSampai, setTanggalSampai] = useState("");
  const [aksiFilter, setAksiFilter] = useState<AuditLogActionFilter>("SEMUA");

  const actorOptions = useMemo(() => {
    const map = new Map<string, { id: string; label: string }>();
    for (const u of users) {
      map.set(u.id, {
        id: u.id,
        label: `${u.nama} (${ROLE_PLAIN_LABELS[u.role]})`,
      });
    }
    for (const entry of logs) {
      if (!map.has(entry.olehUserId)) {
        map.set(entry.olehUserId, {
          id: entry.olehUserId,
          label: `${entry.olehNama} (${ROLE_PLAIN_LABELS[entry.olehRole]})`,
        });
      }
    }
    return [...map.values()].sort((a, b) =>
      a.label.localeCompare(b.label, "id"),
    );
  }, [users, logs]);

  const filteredLogs = useMemo(() => {
    const group = PLAIN_STATUS_GROUPS.find((g) => g.key === aksiFilter);
    if (group) {
      return logs.filter((entry) => {
        if (!group.statuses.includes(entry.keStatus)) return false;
        const baseMatches = filterAuditLogs([entry], {
          userId: userIdFilter,
          tanggalDari,
          tanggalSampai,
          aksi: "SEMUA",
          search,
        });
        return baseMatches.length > 0;
      });
    }
    return filterAuditLogs(logs, {
      userId: userIdFilter,
      tanggalDari,
      tanggalSampai,
      aksi: aksiFilter,
      search,
    });
  }, [logs, userIdFilter, tanggalDari, tanggalSampai, aksiFilter, search]);

  const hasActiveFilter =
    search.trim() !== "" ||
    userIdFilter !== "SEMUA" ||
    tanggalDari !== "" ||
    tanggalSampai !== "" ||
    aksiFilter !== "SEMUA";

  function handleResetFilters() {
    setSearch("");
    setUserIdFilter("SEMUA");
    setTanggalDari("");
    setTanggalSampai("");
    setAksiFilter("SEMUA");
  }

  return (
    <div className="admin space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Log Aktivitas</h2>
          <p className="text-sm text-slate-700 mt-0.5">
            Catatan lengkap seluruh aktivitas, perubahan status, perbaikan
            gambar, dan pembatalan otomatis.
          </p>
        </div>
        <p className="font-mono text-sm tabular-nums text-slate-600">
          Menampilkan {filteredLogs.length} dari {logs.length} catatan
        </p>
      </div>

      {/* Filter Multi-Kriteria Admin */}
      <section
        aria-label="Filter Log Aktivitas"
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label
              htmlFor="filter-log-user"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Filter Pengguna
            </label>
            <select
              id="filter-log-user"
              value={userIdFilter}
              onChange={(e) => setUserIdFilter(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              <option value="SEMUA">Semua Pengguna</option>
              {actorOptions.map((actor) => (
                <option key={actor.id} value={actor.id}>
                  {actor.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-log-aksi"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Filter Jenis Kejadian
            </label>
            <select
              id="filter-log-aksi"
              value={aksiFilter}
              onChange={(e) =>
                setAksiFilter(e.target.value as AuditLogActionFilter)
              }
              className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              <option value="SEMUA">Semua Kejadian</option>
              <option value="PERBAIKAN_PEMETAAN">Perlu perbaikan gambar</option>
              <option value="AUTO_BATAL">
                Batal otomatis (lewat batas bayar)
              </option>
              {PLAIN_STATUS_GROUPS.map((group) => (
                <option key={group.key} value={group.key}>
                  {group.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-log-dari"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Dari Tanggal (WITA)
            </label>
            <input
              id="filter-log-dari"
              type="date"
              value={tanggalDari}
              onChange={(e) => setTanggalDari(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>

          <div>
            <label
              htmlFor="filter-log-sampai"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Sampai Tanggal (WITA)
            </label>
            <input
              id="filter-log-sampai"
              type="date"
              value={tanggalSampai}
              onChange={(e) => setTanggalSampai(e.target.value)}
              className="w-full px-3 py-2 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-log"
              type="search"
              aria-label="Cari nomor permohonan, nama petugas, atau catatan"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor berkas, nama petugas, atau catatan..."
              className="w-full pl-9 pr-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Atur Ulang Filter</span>
            </button>
          )}
        </div>
      </section>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-700">
            Memuat catatan aktivitas...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              Belum ada catatan aktivitas yang sesuai dengan filter.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-sm font-semibold text-blue-800 hover:underline cursor-pointer"
              >
                Tampilkan seluruh catatan aktivitas
              </button>
            )}
          </div>
        ) : (
          filteredLogs.map((entry) => {
            const actionInfo = getLogActionType(entry);
            return (
              <div
                key={entry.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenPermohonan(entry.permohonanId)}
                      className="font-mono text-sm font-bold text-blue-800 hover:underline cursor-pointer tabular-nums"
                    >
                      {entry.nomorPermohonan}
                    </button>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm text-slate-600">
                      {entry.dariStatus
                        ? getStatusDisplay(entry.dariStatus).label
                        : "Awal"}{" "}
                      →
                    </span>
                    <StatusBadge status={entry.keStatus} />
                    {actionInfo.code === "PERBAIKAN_PEMETAAN" && (
                      <span className="px-2.5 py-0.5 text-sm font-semibold rounded-md border border-amber-300 bg-amber-50 text-amber-900">
                        Perlu perbaikan gambar
                      </span>
                    )}
                    {actionInfo.code === "AUTO_BATAL" && (
                      <span className="px-2.5 py-0.5 text-sm font-semibold rounded-md border border-red-300 bg-red-50 text-red-900">
                        Batal otomatis
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-900">{entry.catatan}</p>
                  <p className="text-sm text-slate-600">
                    {entry.olehNama} · {ROLE_PLAIN_LABELS[entry.olehRole]}
                  </p>
                </div>
                <time
                  dateTime={entry.kapan}
                  className="font-mono text-sm tabular-nums text-slate-600 shrink-0"
                >
                  {formatDateTimeId(entry.kapan)} WITA
                </time>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
