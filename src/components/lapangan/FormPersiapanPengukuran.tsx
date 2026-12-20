import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck } from 'lucide-react';
import type { MasterDataStore, Permohonan } from '../../domain/types';
import type { SimpanPersiapanInput } from '../../services/dataService';
import { formatDateTimeId } from '../../utils/formatters';
import { TermTooltip } from '../TermTooltip';

interface FormPersiapanPengukuranProps {
  permohonan: Permohonan;
  masterData: MasterDataStore;
  onSimpan: (
    permohonanId: string,
    input: SimpanPersiapanInput
  ) => Promise<Permohonan>;
  onProceedToBa?: () => void;
}

export function FormPersiapanPengukuran({
  permohonan,
  masterData,
  onSimpan,
  onProceedToBa,
}: FormPersiapanPengukuranProps) {
  const activeAlat = masterData.alatUkur.filter((a) => a.aktif);
  const activeMetode = masterData.metodeUkur.filter((m) => m.aktif);

  const [alatUkurId, setAlatUkurId] = useState(
    () =>
      permohonan.persiapanPengukuran?.alatUkurId ?? activeAlat[0]?.id ?? ''
  );
  const [metodeUkurId, setMetodeUkurId] = useState(
    () =>
      permohonan.persiapanPengukuran?.metodeUkurId ?? activeMetode[0]?.id ?? ''
  );
  const [siapPetaKerja, setSiapPetaKerja] = useState(
    () => permohonan.persiapanPengukuran?.siapPetaKerja ?? false
  );
  const [siapBidangPersilSekitar, setSiapBidangPersilSekitar] = useState(
    () => permohonan.persiapanPengukuran?.siapBidangPersilSekitar ?? false
  );
  const [siapPetaKawasanHutan, setSiapPetaKawasanHutan] = useState(
    () => permohonan.persiapanPengukuran?.siapPetaKawasanHutan ?? false
  );
  const [siapPetaKawasanPerairan, setSiapPetaKawasanPerairan] = useState(
    () => permohonan.persiapanPengukuran?.siapPetaKawasanPerairan ?? false
  );
  const [siapTitikSekutu, setSiapTitikSekutu] = useState(
    () => permohonan.persiapanPengukuran?.siapTitikSekutu ?? false
  );
  const [catatan, setCatatan] = useState(
    () => permohonan.persiapanPengukuran?.catatan ?? ''
  );

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setAlatUkurId(
      permohonan.persiapanPengukuran?.alatUkurId ?? activeAlat[0]?.id ?? ''
    );
    setMetodeUkurId(
      permohonan.persiapanPengukuran?.metodeUkurId ?? activeMetode[0]?.id ?? ''
    );
    setSiapPetaKerja(permohonan.persiapanPengukuran?.siapPetaKerja ?? false);
    setSiapBidangPersilSekitar(
      permohonan.persiapanPengukuran?.siapBidangPersilSekitar ?? false
    );
    setSiapPetaKawasanHutan(
      permohonan.persiapanPengukuran?.siapPetaKawasanHutan ?? false
    );
    setSiapPetaKawasanPerairan(
      permohonan.persiapanPengukuran?.siapPetaKawasanPerairan ?? false
    );
    setSiapTitikSekutu(
      permohonan.persiapanPengukuran?.siapTitikSekutu ?? false
    );
    setCatatan(permohonan.persiapanPengukuran?.catatan ?? '');
    setErrorMessage(null);
    setSuccessMessage(null);
  }, [permohonan.id]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!alatUkurId || !metodeUkurId) {
      setErrorMessage('Pilih alat ukur dan metode ukur terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onSimpan(permohonan.id, {
        alatUkurId,
        metodeUkurId,
        siapPetaKerja,
        siapBidangPersilSekitar,
        siapPetaKawasanHutan,
        siapPetaKawasanPerairan,
        siapTitikSekutu,
        catatan,
      });
      setSuccessMessage(
        `Persiapan pengukuran tersimpan (${updated.persiapanPengukuran?.alatUkurNama} · ${updated.persiapanPengukuran?.metodeUkurNama}).`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan persiapan pengukuran.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {permohonan.persiapanPengukuran && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
          Terakhir disimpan pada{' '}
          <span className="font-mono font-semibold">
            {formatDateTimeId(permohonan.persiapanPengukuran.disimpanAt)}
          </span>{' '}
          oleh {permohonan.persiapanPengukuran.disimpanOlehNama}.
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{successMessage}</span>
          </div>
          {onProceedToBa && permohonan.status === 'SURAT_TUGAS_TERBIT' && (
            <button
              type="button"
              onClick={onProceedToBa}
              className="px-4 py-2 min-h-[40px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer self-start shrink-0"
            >
              Lanjut isi berita acara
            </button>
          )}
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
            htmlFor="prep-alat-ukur"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Alat ukur utama <span className="text-red-600">*</span>
          </label>
          <select
            id="prep-alat-ukur"
            value={alatUkurId}
            onChange={(e) => setAlatUkurId(e.target.value)}
            className="w-full px-3 py-2.5 min-h-[46px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            {activeAlat.length === 0 && (
              <option value="">Master alat ukur kosong</option>
            )}
            {activeAlat.map((a) => (
              <option key={a.id} value={a.id}>
                {a.kode} · {a.nama}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="prep-metode-ukur"
            className="block text-sm font-medium text-slate-800 mb-1.5"
          >
            Metode ukur <span className="text-red-600">*</span>
          </label>
          <select
            id="prep-metode-ukur"
            value={metodeUkurId}
            onChange={(e) => setMetodeUkurId(e.target.value)}
            className="w-full px-3 py-2.5 min-h-[46px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
          >
            {activeMetode.length === 0 && (
              <option value="">Master metode ukur kosong</option>
            )}
            {activeMetode.map((m) => (
              <option key={m.id} value={m.id}>
                {m.kode} · {m.nama}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-slate-900 mb-1">
          Daftar periksa kesiapan peta &amp; titik bantu
        </legend>

        <label
          htmlFor="prep-peta-kerja"
          className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
            siapPetaKerja
              ? 'bg-blue-50/70 border-blue-700'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <input
            id="prep-peta-kerja"
            type="checkbox"
            checked={siapPetaKerja}
            onChange={(e) => setSiapPetaKerja(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
          />
          <span className="text-sm font-medium text-slate-900">
            Peta kerja lokasi bidang sudah disiapkan
          </span>
        </label>

        <label
          htmlFor="prep-persil-sekitar"
          className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
            siapBidangPersilSekitar
              ? 'bg-blue-50/70 border-blue-700'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <input
            id="prep-persil-sekitar"
            type="checkbox"
            checked={siapBidangPersilSekitar}
            onChange={(e) => setSiapBidangPersilSekitar(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
          />
          <span className="text-sm font-medium text-slate-900">
            Data bidang tanah sekitar sudah tersedia
          </span>
        </label>

        <label
          htmlFor="prep-kawasan-hutan"
          className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
            siapPetaKawasanHutan
              ? 'bg-blue-50/70 border-blue-700'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <input
            id="prep-kawasan-hutan"
            type="checkbox"
            checked={siapPetaKawasanHutan}
            onChange={(e) => setSiapPetaKawasanHutan(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
          />
          <span className="text-sm font-medium text-slate-900">
            Peta kawasan hutan siap untuk pengecekan batas
          </span>
        </label>

        <label
          htmlFor="prep-kawasan-perairan"
          className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
            siapPetaKawasanPerairan
              ? 'bg-blue-50/70 border-blue-700'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <input
            id="prep-kawasan-perairan"
            type="checkbox"
            checked={siapPetaKawasanPerairan}
            onChange={(e) => setSiapPetaKawasanPerairan(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
          />
          <span className="text-sm font-medium text-slate-900">
            Peta kawasan perairan / sempadan sungai siap dicek
          </span>
        </label>

        <label
          htmlFor="prep-titik-sekutu"
          className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer transition-colors ${
            siapTitikSekutu
              ? 'bg-blue-50/70 border-blue-700'
              : 'bg-white border-slate-200 hover:bg-slate-50'
          }`}
        >
          <input
            id="prep-titik-sekutu"
            type="checkbox"
            checked={siapTitikSekutu}
            onChange={(e) => setSiapTitikSekutu(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
          />
          <span className="text-sm font-medium text-slate-900">
            Titik sekutu untuk <TermTooltip term="Block adjustment" /> telah disiapkan
          </span>
        </label>
      </fieldset>

      <div>
        <label
          htmlFor="prep-catatan"
          className="block text-sm font-medium text-slate-800 mb-1.5"
        >
          Catatan persiapan lapangan
        </label>
        <textarea
          id="prep-catatan"
          rows={3}
          value={catatan}
          onChange={(e) => setCatatan(e.target.value)}
          placeholder="Catatan kondisi jaringan ukur, akses jalan menuju lokasi, atau perlengkapan tambahan..."
          className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
      >
        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
        <span>
          {submitting
            ? 'Menyimpan persiapan...'
            : 'Simpan persiapan pengukuran'}
        </span>
      </button>
    </form>
  );
}
