import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, X } from 'lucide-react';
import { PLAIN_STATUS_GROUPS, getStepperState } from '../domain/statusDisplay';
import type { Permohonan, StatusPermohonan } from '../domain/types';
import { filterPermohonanList, formatKoordinat, maskNik } from '../domain/workflow';
import { formatDateTimeId } from '../utils/formatters';
import { StatusBadge } from './StatusBadge';

interface PermohonanListViewProps {
  title: string;
  description: string;
  permohonanList: Permohonan[];
  presetStatuses?: readonly StatusPermohonan[];
  loading: boolean;
  onOpenPermohonan: (id: string) => void;
}

export function PermohonanListView({
  title,
  description,
  permohonanList,
  presetStatuses,
  loading,
  onOpenPermohonan,
}: PermohonanListViewProps) {
  const [search, setSearch] = useState('');
  const [statusGroupFilter, setStatusGroupFilter] = useState<string>('SEMUA');

  const scopedItems = useMemo(() => {
    if (!presetStatuses || presetStatuses.length === 0) {
      return permohonanList;
    }
    return permohonanList.filter((item) => presetStatuses.includes(item.status));
  }, [permohonanList, presetStatuses]);

  const groupOptions = useMemo(() => {
    if (!presetStatuses || presetStatuses.length === 0) {
      return PLAIN_STATUS_GROUPS;
    }
    return PLAIN_STATUS_GROUPS.filter((group) =>
      group.statuses.some((st) => presetStatuses.includes(st))
    );
  }, [presetStatuses]);

  const filteredItems = useMemo(() => {
    const base = filterPermohonanList(scopedItems, {
      search,
      status: 'SEMUA',
    });
    if (statusGroupFilter === 'SEMUA') return base;
    const selectedGroup = PLAIN_STATUS_GROUPS.find(
      (g) => g.key === statusGroupFilter
    );
    if (!selectedGroup) return base;
    return base.filter((item) => selectedGroup.statuses.includes(item.status));
  }, [scopedItems, search, statusGroupFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{title}</h2>
          <p className="text-sm sm:text-base text-slate-700 mt-1">{description}</p>
        </div>
        <p className="text-sm font-mono tabular-nums text-slate-700">
          Menampilkan {filteredItems.length} dari {scopedItems.length} berkas
        </p>
      </div>

      {/* Filter & Pencarian */}
      <section
        aria-label="Filter dan pencarian permohonan"
        className="bg-white border border-slate-200/90 shadow-xs rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-4"
      >
        <div className="sm:col-span-7">
          <label
            htmlFor="cari-permohonan"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            Cari nomor berkas atau nama pemohon
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="cari-permohonan"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor berkas atau nama pemohon..."
              className="w-full pl-9 pr-9 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Hapus kata kunci pencarian"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="sm:col-span-5">
          <label
            htmlFor="filter-status"
            className="block text-sm font-semibold text-slate-800 mb-1.5"
          >
            Saring status berkas
          </label>
          <select
            id="filter-status"
            value={statusGroupFilter}
            onChange={(e) => setStatusGroupFilter(e.target.value)}
            className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            <option value="SEMUA">Semua status</option>
            {groupOptions.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="h-5 bg-slate-100 rounded w-1/3" />
          <div className="h-10 bg-slate-100 rounded" />
          <div className="h-10 bg-slate-100 rounded" />
          <div className="h-10 bg-slate-100 rounded" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <CheckCircle2
            className="w-9 h-9 text-slate-400 mx-auto"
            aria-hidden="true"
          />
          <p className="text-base font-semibold text-slate-900">
            {search || statusGroupFilter !== 'SEMUA'
              ? 'Tidak ada berkas yang cocok dengan pencarian Anda.'
              : 'Belum ada berkas permohonan.'}
          </p>
          <p className="text-sm text-slate-600">
            Ubah kata kunci pencarian atau pilih status lain untuk melihat data.
          </p>
          {(search || statusGroupFilter !== 'SEMUA') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setStatusGroupFilter('SEMUA');
              }}
              className="mt-2 inline-flex items-center px-4 py-2 min-h-[44px] text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Atur ulang saringan
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Tampilan Tabel Desktop (md+) */}
          <div className="hidden md:block bg-white border border-slate-200/90 shadow-xs rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-sm font-semibold text-slate-700">
                    <th scope="col" className="py-3.5 px-4">
                      Nomor berkas
                    </th>
                    <th scope="col" className="py-3.5 px-4">
                      Pemohon &amp; NIK
                    </th>
                    <th scope="col" className="py-3.5 px-4">
                      Lokasi bidang
                    </th>
                    <th scope="col" className="py-3.5 px-4">
                      Petugas &amp; jadwal
                    </th>
                    <th scope="col" className="py-3.5 px-4">
                      Status &amp; tahap
                    </th>
                    <th scope="col" className="py-3.5 px-4 text-right">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredItems.map((item) => {
                    const { steps } = getStepperState(item);
                    const activeStep = steps.find((s) => s.state === 'current');
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-4 px-4 align-top whitespace-nowrap">
                          <p className="font-mono font-bold text-slate-900 tabular-nums">
                            {item.nomor}
                          </p>
                          <p className="text-sm text-slate-500 tabular-nums mt-0.5">
                            {formatDateTimeId(item.updatedAt)}
                          </p>
                        </td>
                        <td className="py-4 px-4 align-top">
                          <p className="font-semibold text-slate-900">
                            {item.namaPemohon}
                          </p>
                          <p className="font-mono text-sm text-slate-500 tabular-nums mt-0.5">
                            NIK {maskNik(item.nik)}
                          </p>
                        </td>
                        <td className="py-4 px-4 align-top max-w-xs">
                          <p className="text-slate-800 line-clamp-2">
                            {item.alamatLokasi}
                          </p>
                          <p className="font-mono text-sm text-slate-500 tabular-nums mt-0.5">
                            {formatKoordinat(item.koordinat)}
                          </p>
                        </td>
                        <td className="py-4 px-4 align-top whitespace-nowrap">
                          <p className="text-sm font-medium text-slate-900">
                            {item.jenisPetugas ?? 'Belum ditetapkan'}
                          </p>
                          <p className="text-sm text-slate-500 tabular-nums mt-0.5">
                            {formatDateTimeId(item.jadwal)}
                          </p>
                        </td>
                        <td className="py-4 px-4 align-top whitespace-nowrap space-y-1">
                          <StatusBadge status={item.status} />
                          {activeStep && (
                            <p className="text-sm text-slate-500">
                              Tahap {activeStep.number}/7 · {activeStep.label}
                            </p>
                          )}
                        </td>
                        <td className="py-4 px-4 align-top text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onOpenPermohonan(item.id)}
                            aria-label={`Detail permohonan ${item.nomor}`}
                            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer"
                          >
                            <span>Buka</span>
                            <ArrowRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tampilan Kartu Responsif Mobile (< md) */}
          <div className="md:hidden space-y-3">
            {filteredItems.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {item.nomor}
                    </p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {item.namaPemohon}
                    </p>
                  </div>
                  <span className="font-mono text-sm text-slate-700 tabular-nums shrink-0">
                    {item.jenisPetugas ?? '-'}
                  </span>
                </div>

                <div className="text-sm text-slate-700 space-y-1 border-t border-slate-100 pt-3">
                  <p className="font-mono tabular-nums text-slate-600">
                    NIK: {maskNik(item.nik)}
                  </p>
                  <p>{item.alamatLokasi}</p>
                  <p className="font-mono tabular-nums text-slate-600">
                    Koordinat: {formatKoordinat(item.koordinat)}
                  </p>
                  <p className="tabular-nums text-slate-600">
                    Jadwal: {formatDateTimeId(item.jadwal)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <StatusBadge status={item.status} />
                  <button
                    type="button"
                    onClick={() => onOpenPermohonan(item.id)}
                    aria-label={`Detail permohonan ${item.nomor}`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer shrink-0"
                  >
                    <span>Buka</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
