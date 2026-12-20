import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileX2,
  Printer,
  XCircle,
} from 'lucide-react';
import {
  ALASAN_PENUTUPAN_BERKAS,
  generateNomorBaPenutupan,
} from '../../domain/akhir';
import { getJakartaDateStr } from '../../domain/kasi';
import { getStatusDisplay } from '../../domain/statusDisplay';
import type { Permohonan } from '../../domain/types';
import { maskNik } from '../../domain/workflow';
import type { PenutupanBerkasInput } from '../../services/dataService';
import { formatDateTimeId } from '../../utils/formatters';
import { StatusBadge } from '../StatusBadge';
import { TermTooltip } from '../TermTooltip';

interface PenutupanBerkasViewProps {
  permohonanList: Permohonan[];
  initialSelectedId?: string;
  onTutupBerkas: (
    permohonanId: string,
    input: PenutupanBerkasInput
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

export function PenutupanBerkasView({
  permohonanList,
  initialSelectedId,
  onTutupBerkas,
  onOpenDetail,
}: PenutupanBerkasViewProps) {
  const todayStr = getJakartaDateStr();

  const perluTutupList = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === 'PENGUKURAN_GAGAL' || p.status === 'VERIFIKASI_GAGAL'
      ),
    [permohonanList]
  );

  const sudahDitutupList = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === 'BERKAS_DITUTUP' ||
          p.penutupanBerkas !== undefined
      ),
    [permohonanList]
  );

  const [tab, setTab] = useState<'perlu' | 'riwayat'>('perlu');
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    return perluTutupList[0]?.id ?? sudahDitutupList[0]?.id ?? '';
  });

  useEffect(() => {
    if (!initialSelectedId) return;
    const match = permohonanList.find((p) => p.id === initialSelectedId);
    if (!match) return;
    setSelectedId(match.id);
    if (
      match.status === 'PENGUKURAN_GAGAL' ||
      match.status === 'VERIFIKASI_GAGAL'
    ) {
      setTab('perlu');
    } else {
      setTab('riwayat');
    }
  }, [initialSelectedId, permohonanList]);

  const activeList = tab === 'perlu' ? perluTutupList : sudahDitutupList;
  const selected = useMemo(
    () =>
      activeList.find((p) => p.id === selectedId) ?? activeList[0] ?? null,
    [activeList, selectedId]
  );

  const [nomorBa, setNomorBa] = useState('');
  const [tanggalPenutupan, setTanggalPenutupan] = useState(todayStr);
  const [alasan, setAlasan] = useState<string>(ALASAN_PENUTUPAN_BERKAS[0]);
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setNomorBa(
      selected.penutupanBerkas?.nomorBeritaAcara ??
        generateNomorBaPenutupan(permohonanList, todayStr)
    );
    setTanggalPenutupan(
      selected.penutupanBerkas?.tanggalPenutupan ?? todayStr
    );
    setAlasan(
      selected.penutupanBerkas?.alasan ??
        (selected.status === 'VERIFIKASI_GAGAL'
          ? ALASAN_PENUTUPAN_BERKAS[4]
          : ALASAN_PENUTUPAN_BERKAS[0])
    );
    setCatatan(selected.penutupanBerkas?.catatan ?? '');
    setErrorMessage(null);
  }, [selected?.id, selected?.status, todayStr, permohonanList]);

  function handlePrintBa() {
    document.body.classList.add('printing-ba-penutupan');
    const cleanup = () => {
      document.body.classList.remove('printing-ba-penutupan');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (!nomorBa.trim()) {
      setErrorMessage('Nomor Berita Acara Penutupan Berkas wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onTutupBerkas(selected.id, {
        nomorBeritaAcara: nomorBa,
        tanggalPenutupan,
        alasan,
        catatan,
      });
      setTab('riwayat');
      setSelectedId(updated.id);
      setSuccessMessage(
        `Berita Acara Penutupan Berkas ${updated.penutupanBerkas?.nomorBeritaAcara} diterbitkan. Berkas siap dikembalikan ke pemohon melalui Loket.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Gagal menerbitkan Berita Acara Penutupan Berkas.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Penutupan Berkas Pengukuran (<TermTooltip term="Berita acara" /> Penutupan)
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Terbitkan berita acara penutupan untuk berkas yang gagal diukur atau tidak lolos pemeriksaan gambar, cetak dokumennya, lalu teruskan ke loket agar diserahkan ke pemohon.
        </p>
      </section>

      {successMessage && (
        <div
          role="status"
          className="no-print p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex items-start gap-2.5"
        >
          <CheckCircle2
            className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="no-print lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-2 border-b border-slate-200 bg-slate-50 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setTab('perlu')}
              className={`px-3 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                tab === 'perlu'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Perlu ditutup ({perluTutupList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('riwayat')}
              className={`px-3 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                tab === 'riwayat'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sudah ditutup ({sudahDitutupList.length})
            </button>
          </div>

          {activeList.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              {tab === 'perlu'
                ? 'Belum ada tugas. Semua sudah beres.'
                : 'Belum ada riwayat berkas yang ditutup.'}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[560px] overflow-y-auto">
              {activeList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSuccessMessage(null);
                  }}
                  className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                    item.id === selected?.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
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

        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-600">
              Pilih berkas yang gagal pengukuran atau gagal pemeriksaan untuk membuat berita acara penutupan.
            </div>
          ) : (
            <>
              {(selected.status === 'PENGUKURAN_GAGAL' ||
                selected.status === 'VERIFIKASI_GAGAL') && (
                <section className="no-print bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {selected.nomor}
                        </span>
                        <StatusBadge status={selected.status} />
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1.5">
                        {selected.namaPemohon} — {selected.alamatLokasi}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenDetail(selected.id)}
                      className="px-3.5 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer self-start"
                    >
                      Lihat berkas
                    </button>
                  </div>

                  {/* Ringkasan Kegagalan Sebelumnya */}
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-950 flex items-start gap-2.5">
                    <XCircle
                      className="w-5 h-5 text-red-700 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <p className="font-bold">
                        Keterangan kegagalan ({selected.status === 'PENGUKURAN_GAGAL' ? 'Pengukuran gagal' : 'Pemeriksaan gambar gagal'})
                      </p>
                      <p>
                        {selected.status === 'PENGUKURAN_GAGAL'
                          ? selected.beritaAcaraLapangan?.alasanGagal ??
                            'Pengukuran lapangan dinyatakan gagal.'
                          : selected.verifikasiKartir?.catatan ??
                            'Pemeriksaan gambar dinyatakan gagal.'}
                      </p>
                    </div>
                  </div>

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

                  <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="ba-tutup-nomor"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Nomor berita acara penutupan{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="ba-tutup-nomor"
                          type="text"
                          value={nomorBa}
                          onChange={(e) => setNomorBa(e.target.value)}
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="ba-tutup-tanggal"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          Tanggal berita acara{' '}
                          <span className="text-red-600">*</span>
                        </label>
                        <input
                          id="ba-tutup-tanggal"
                          type="date"
                          value={tanggalPenutupan}
                          onChange={(e) => setTanggalPenutupan(e.target.value)}
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="ba-tutup-alasan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Alasan penutupan berkas{' '}
                        <span className="text-red-600">*</span>
                      </label>
                      <select
                        id="ba-tutup-alasan"
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
                      >
                        {ALASAN_PENUTUPAN_BERKAS.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="ba-tutup-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan tambahan berita acara
                      </label>
                      <textarea
                        id="ba-tutup-catatan"
                        rows={3}
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Jelaskan kronologi kegagalan dan arahan pengembalian berkas ke loket..."
                        className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>

                    <div className="flex flex-wrap justify-end gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        <FileX2 className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {submitting
                            ? 'Menutup berkas...'
                            : 'Terbitkan berita acara & tutup berkas'}
                        </span>
                      </button>
                    </div>
                  </form>
                </section>
              )}

              {/* Pratinjau & Cetak Berita Acara Penutupan Berkas */}
              <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="no-print px-5 py-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Pratinjau dokumen berita acara penutupan berkas
                    </h4>
                    <p className="text-sm text-slate-600">
                      {selected.penutupanBerkas
                        ? 'Dokumen resmi telah diterbitkan dan siap dicetak.'
                        : 'Pratinjau langsung sesuai isian formulir di atas.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrintBa}
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Cetak berita acara</span>
                  </button>
                </div>

                <div
                  id="ba-penutupan-printable"
                  className="p-6 sm:p-8 space-y-5 bg-white text-slate-900"
                >
                  <header className="border-b-2 border-slate-900 pb-4 text-center space-y-1">
                    <p className="text-sm font-semibold uppercase tracking-widest text-slate-600">
                      Kementerian Agraria dan Tata Ruang / Badan Pertanahan Nasional
                    </p>
                    <h3 className="text-lg font-bold uppercase">
                      Berita Acara Penutupan Berkas Permohonan Pengukuran
                    </h3>
                    <p className="font-mono text-sm text-slate-700">
                      Nomor BA:{' '}
                      {selected.penutupanBerkas?.nomorBeritaAcara ?? nomorBa}
                    </p>
                  </header>

                  <p className="text-sm leading-relaxed">
                    Pada tanggal{' '}
                    <strong className="font-mono">
                      {selected.penutupanBerkas?.tanggalPenutupan ??
                        tanggalPenutupan}
                    </strong>
                    , Seksi Survei dan Pemetaan Kantor Pertanahan menyatakan
                    penutupan berkas layanan pengukuran kadastral terhadap
                    permohonan berikut:
                  </p>

                  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm border border-slate-300 rounded-lg p-4 bg-slate-50/50">
                    <div>
                      <dt className="text-sm text-slate-600">Nomor permohonan</dt>
                      <dd className="font-mono font-bold">{selected.nomor}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Status berkas</dt>
                      <dd className="font-semibold">
                        {selected.penutupanBerkas
                          ? getStatusDisplay(selected.status).label
                          : `Belum ditutup (${getStatusDisplay(selected.status).label})`}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">Nama pemohon</dt>
                      <dd className="font-semibold">{selected.namaPemohon}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-slate-600">NIK (Disamarkan)</dt>
                      <dd className="font-mono">{maskNik(selected.nik)}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-sm text-slate-600">Lokasi bidang</dt>
                      <dd>{selected.alamatLokasi}</dd>
                    </div>
                  </dl>

                  <div className="space-y-2 text-sm">
                    <p className="text-sm font-bold uppercase tracking-wider text-slate-700">
                      Alasan penutupan berkas
                    </p>
                    <p className="p-3 rounded-lg border border-slate-200 bg-slate-50 font-medium">
                      {selected.penutupanBerkas?.alasan ?? alasan}
                    </p>
                    {(selected.penutupanBerkas?.catatan ?? catatan) && (
                      <>
                        <p className="text-sm font-bold uppercase tracking-wider text-slate-700 pt-1">
                          Catatan Seksi Survei &amp; Pemetaan
                        </p>
                        <p className="p-3 rounded-lg border border-slate-200">
                          {selected.penutupanBerkas?.catatan ?? catatan}
                        </p>
                      </>
                    )}
                  </div>

                  <footer className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-sm text-slate-600">
                    <p className="max-w-md">
                      Berkas dikembalikan ke Loket Pelayanan untuk diserahkan kembali kepada pemohon sesuai Surat Pernyataan Penutupan Berkas.
                    </p>
                    <div className="sm:text-right shrink-0">
                      <p className="font-semibold text-slate-900">
                        Kepala Seksi Survei dan Pemetaan
                      </p>
                      <p className="mt-1">
                        {selected.penutupanBerkas?.ditutupOlehNama ??
                          'Pejabat Penandatangan'}
                      </p>
                      {selected.penutupanBerkas && (
                        <p className="font-mono mt-0.5">
                          {formatDateTimeId(selected.penutupanBerkas.ditutupAt)}
                        </p>
                      )}
                    </div>
                  </footer>
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
