import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, Award, CheckCircle2, Star } from 'lucide-react';
import {
  computePetugasScoringSummary,
  getJakartaDateStr,
  isValidSkorPetugas,
} from '../../domain/kasi';
import type {
  Permohonan,
  PublicUser,
  SkorPetugasValue,
  StatusLog,
} from '../../domain/types';
import type { SimpanPenilaianInput } from '../../services/dataService';
import { formatDateTimeId } from '../../utils/formatters';
import { StatusBadge } from '../StatusBadge';
import { TermTooltip } from '../TermTooltip';

interface ScoringPetugasViewProps {
  permohonanList: Permohonan[];
  petugasOptions: PublicUser[];
  logs: StatusLog[];
  onSimpanPenilaian: (
    permohonanId: string,
    input: SimpanPenilaianInput
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

const SCORABLE_PRIORITY: ReadonlyArray<string> = [
  'KUTIPAN_PBT_DISERAHKAN',
  'BERKAS_DITUTUP',
  'VERIFIKASI_LOLOS',
  'PENGOLAHAN_DATA',
  'VERIFIKASI_GAGAL',
  'PENGUKURAN_BERHASIL',
  'SURAT_TUGAS_TERBIT',
];

export function ScoringPetugasView({
  permohonanList,
  petugasOptions,
  logs,
  onSimpanPenilaian,
  onOpenDetail,
}: ScoringPetugasViewProps) {
  const todayStr = getJakartaDateStr();

  const summaryRows = useMemo(
    () =>
      computePetugasScoringSummary(petugasOptions, permohonanList, logs, todayStr),
    [petugasOptions, permohonanList, logs, todayStr]
  );

  const petugasMap = useMemo(
    () => new Map(petugasOptions.map((u) => [u.id, u])),
    [petugasOptions]
  );

  const scorableJobs = useMemo(() => {
    return permohonanList
      .filter((p) => Boolean(p.petugasId) && p.status !== 'BATAL')
      .sort((a, b) => {
        const idxA = SCORABLE_PRIORITY.indexOf(a.status);
        const idxB = SCORABLE_PRIORITY.indexOf(b.status);
        const rankA = idxA === -1 ? 99 : idxA;
        const rankB = idxB === -1 ? 99 : idxB;
        return rankA - rankB || a.nomor.localeCompare(b.nomor, 'id');
      });
  }, [permohonanList]);

  const [selectedJobId, setSelectedJobId] = useState<string>(
    () => scorableJobs[0]?.id ?? ''
  );

  useEffect(() => {
    if (!selectedJobId && scorableJobs.length > 0) {
      setSelectedJobId(scorableJobs[0].id);
    }
  }, [selectedJobId, scorableJobs]);

  const selectedJob = useMemo(
    () => scorableJobs.find((p) => p.id === selectedJobId) ?? null,
    [scorableJobs, selectedJobId]
  );

  const [skor, setSkor] = useState<SkorPetugasValue>(5);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedJob) return;
    setSkor(selectedJob.penilaianPetugas?.skor ?? 5);
    setCatatan(selectedJob.penilaianPetugas?.catatan ?? '');
    setErrorMessage(null);
  }, [selectedJob?.id, selectedJob?.penilaianPetugas?.dinilaiAt]);

  function handleSelectOfficer(officerId: string) {
    const row = summaryRows.find((r) => r.user.id === officerId);
    const preferredJob =
      row?.pekerjaan.find((j) =>
        ['KUTIPAN_PBT_DISERAHKAN', 'BERKAS_DITUTUP', 'VERIFIKASI_LOLOS'].includes(
          j.status
        )
      ) ?? row?.pekerjaan[0];
    if (preferredJob) {
      setSelectedJobId(preferredJob.id);
      setSuccessMessage(null);
      const formEl = document.getElementById('form-scoring-petugas');
      formEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!isValidSkorPetugas(skor)) {
      setErrorMessage('Skor penilaian harus bernilai 1 sampai 5.');
      return;
    }
    if (catatan.trim().length < 3) {
      setErrorMessage('Catatan penilaian wajib diisi minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onSimpanPenilaian(selectedJob.id, {
        skor,
        catatan: catatan.trim(),
      });
      const officerName = updated.petugasId
        ? petugasMap.get(updated.petugasId)?.nama ?? updated.petugasId
        : 'Petugas';
      setSuccessMessage(
        `Penilaian skor ${skor}/5 untuk ${officerName} pada berkas ${updated.nomor} berhasil disimpan.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menyimpan penilaian petugas.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Nilai kinerja petugas ukur
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Rekap jumlah tugas selesai, ketepatan waktu, jumlah hasil <TermTooltip term="Verifikasi" /> gagal, dan pemberian nilai 1–5 per pekerjaan.
        </p>
      </section>

      {/* Tabel Rekap Kinerja per Petugas */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-blue-800" aria-hidden="true" />
            <h3 className="text-sm font-bold text-slate-900">
              Rekap kinerja per petugas
            </h3>
          </div>
          <span className="font-mono text-sm text-slate-600 tabular-nums">
            {summaryRows.length} petugas terdaftar
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-sm font-semibold text-slate-700">
                <th className="py-3 px-4">Petugas &amp; peran</th>
                <th className="py-3 px-4 text-right">Total tugas</th>
                <th className="py-3 px-4 text-right">Tugas selesai</th>
                <th className="py-3 px-4 text-right">Ketepatan waktu</th>
                <th className="py-3 px-4 text-right">Pemeriksaan gagal</th>
                <th className="py-3 px-4 text-right">Rata-rata nilai</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {summaryRows.map((row) => (
                <tr key={row.user.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-slate-900">{row.user.nama}</p>
                    <p className="text-sm text-slate-600">
                      {row.user.role === 'KJSB' ? (
                        <TermTooltip term="KJSB" />
                      ) : (
                        'Petugas Ukur Kantor'
                      )}
                      {!row.user.aktif ? ' · Nonaktif' : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                    {row.totalDitugaskan}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-blue-800">
                    {row.tugasSelesai}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-800">
                    {row.ketepatanWaktuPersen !== null
                      ? `${row.ketepatanWaktuPersen}%`
                      : '-'}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    <span
                      className={
                        row.verifikasiGagalCount > 0
                          ? 'font-bold text-red-700'
                          : 'text-slate-700'
                      }
                    >
                      {row.verifikasiGagalCount}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                    {row.rataRataSkor !== null ? (
                      <span className="font-bold text-slate-900">
                        {row.rataRataSkor} / 5{' '}
                        <span className="text-sm font-normal text-slate-600">
                          ({row.jumlahDinilai})
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-500">Belum dinilai</span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      type="button"
                      disabled={row.pekerjaan.length === 0}
                      onClick={() => handleSelectOfficer(row.user.id)}
                      className="px-3.5 py-2 min-h-[40px] text-sm font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 disabled:opacity-40 disabled:cursor-not-allowed border border-blue-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      {row.pekerjaan.length > 0 ? 'Beri / edit nilai' : 'Belum ada tugas'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Form Penilaian Per Pekerjaan */}
      <section
        id="form-scoring-petugas"
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-slate-200 pb-3">
          <h3 className="text-base font-bold text-slate-900">
            Formulir nilai kinerja per pekerjaan (Skor 1–5)
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Pilih berkas permohonan yang telah ditugaskan, lalu berikan nilai 1–5 beserta catatan evaluasinya.
          </p>
        </div>

        {successMessage && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex items-start gap-2"
          >
            <CheckCircle2
              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{successMessage}</span>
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

        {scorableJobs.length === 0 ? (
          <p className="text-sm text-slate-600">
            Belum ada tugas. Semua sudah beres.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="scoring-pilih-berkas"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Pilih pekerjaan / berkas permohonan
              </label>
              <select
                id="scoring-pilih-berkas"
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  setSuccessMessage(null);
                }}
                className="w-full px-3 py-2.5 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
              >
                {scorableJobs.map((job) => {
                  const officerName = job.petugasId
                    ? petugasMap.get(job.petugasId)?.nama ?? job.petugasId
                    : '-';
                  const existingScore = job.penilaianPetugas
                    ? ` [Nilai: ${job.penilaianPetugas.skor}/5]`
                    : ' [Belum dinilai]';
                  return (
                    <option key={job.id} value={job.id}>
                      {job.nomor} — {job.namaPemohon} ({officerName}){existingScore}
                    </option>
                  );
                })}
              </select>
            </div>

            {selectedJob && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">
                      {selectedJob.nomor}
                    </span>
                    <StatusBadge status={selectedJob.status} />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Petugas:{' '}
                    {selectedJob.petugasId
                      ? petugasMap.get(selectedJob.petugasId)?.nama ??
                        selectedJob.petugasId
                      : '-'}
                  </p>
                  <p className="text-slate-600">
                    Pemohon: {selectedJob.namaPemohon} · Jadwal:{' '}
                    {formatDateTimeId(selectedJob.jadwal)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDetail(selectedJob.id)}
                  className="text-sm font-semibold text-blue-800 hover:text-blue-950 underline self-start cursor-pointer min-h-[40px]"
                >
                  Lihat berkas
                </button>
              </div>
            )}

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-slate-800">
                Pilih nilai kinerja (1 = Kurang, 5 = Sangat baik){' '}
                <span className="text-red-600">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {([1, 2, 3, 4, 5] as const).map((val) => {
                  const active = skor === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSkor(val)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border text-sm font-bold cursor-pointer ${
                        active
                          ? 'bg-blue-800 border-blue-800 text-white'
                          : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          active ? 'fill-white text-white' : 'text-amber-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-mono">{val}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="scoring-catatan"
                className="block text-sm font-medium text-slate-800 mb-1.5"
              >
                Catatan penilaian <span className="text-red-600">*</span>
              </label>
              <textarea
                id="scoring-catatan"
                rows={3}
                required
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Pengukuran tepat waktu, gambar kartir rapi, dan dokumentasi patok batas lengkap."
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                <Award className="w-4 h-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Menyimpan penilaian...'
                    : 'Simpan nilai petugas'}
                </span>
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
