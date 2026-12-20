import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Layers, Upload } from 'lucide-react';
import type { LampiranBerkas, Permohonan } from '../../domain/types';
import type { SubmitPengolahanAsnInput } from '../../services/dataService';
import { formatDateTimeId } from '../../utils/formatters';
import { TermTooltip } from '../TermTooltip';

interface FormPengolahanDataAsnProps {
  permohonan: Permohonan;
  onSubmitPengolahan: (
    permohonanId: string,
    input: SubmitPengolahanAsnInput
  ) => Promise<Permohonan>;
}

export function FormPengolahanDataAsn({
  permohonan,
  onSubmitPengolahan,
}: FormPengolahanDataAsnProps) {
  const [gambarKartir, setGambarKartir] = useState<LampiranBerkas | undefined>(
    undefined
  );
  const [beritaAcaraKualitasData, setBeritaAcaraKualitasData] = useState<
    LampiranBerkas | undefined
  >(undefined);
  const [checkBlockAdjustment, setCheckBlockAdjustment] = useState(false);
  const [checkPemetaanSpasialNib, setCheckPemetaanSpasialNib] = useState(false);
  const [checkTidakOverlapKawasan, setCheckTidakOverlapKawasan] =
    useState(false);
  const [catatan, setCatatan] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setGambarKartir(undefined);
    setBeritaAcaraKualitasData(undefined);
    setCheckBlockAdjustment(false);
    setCheckPemetaanSpasialNib(false);
    setCheckTidakOverlapKawasan(false);
    setCatatan('');
    setErrorMessage(null);
  }, [permohonan.id, permohonan.status, permohonan.perluPerbaikanPemetaan]);

  const isPerbaikanPemetaan =
    permohonan.status === 'PENGOLAHAN_DATA' &&
    permohonan.perluPerbaikanPemetaan === true;

  const canSubmit =
    permohonan.status === 'PENGUKURAN_BERHASIL' ||
    permohonan.status === 'VERIFIKASI_GAGAL' ||
    isPerbaikanPemetaan;

  function handleFileUpload(
    target: 'gambarKartir' | 'baPeningkatanKualitasData',
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const doc: LampiranBerkas = {
      id: `doc-${target}-${Date.now()}`,
      jenis: target,
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || 'application/octet-stream',
      uploadedAt: new Date().toISOString(),
    };
    if (target === 'gambarKartir') {
      setGambarKartir(doc);
    } else {
      setBeritaAcaraKualitasData(doc);
    }
    e.target.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!gambarKartir) {
      setErrorMessage(
        'Unggah Gambar Kartir / Gambar Ukur (PDF, DWG, atau gambar) terlebih dahulu.'
      );
      return;
    }
    if (
      !checkBlockAdjustment ||
      !checkPemetaanSpasialNib ||
      !checkTidakOverlapKawasan
    ) {
      setErrorMessage(
        'Ketiga daftar periksa teknis pengolahan data wajib dicentang.'
      );
      return;
    }
    if (!beritaAcaraKualitasData) {
      setErrorMessage(
        'Unggah Berita Acara Peningkatan Kualitas Data terlebih dahulu.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitPengolahan(permohonan.id, {
        gambarKartir,
        checkBlockAdjustment,
        checkPemetaanSpasialNib,
        checkTidakOverlapKawasan,
        beritaAcaraKualitasData,
        catatan,
      });
      setSuccessMessage(
        'Pengolahan gambar selesai dikirim. Berkas kini masuk ke antrean pemeriksaan Kasi.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim dokumen pengolahan data.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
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

      {!canSubmit ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-sm">
          <p className="font-bold text-slate-900">Status pengolahan gambar</p>
          {permohonan.pengolahanData ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-1">
              <div>
                <dt className="text-slate-600">
                  <TermTooltip term="Gambar kartir" /> / Ukur
                </dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {permohonan.pengolahanData.gambarKartir.namaFile}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">BA peningkatan kualitas data</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {permohonan.pengolahanData.beritaAcara.namaFile}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Diunggah oleh</dt>
                <dd className="text-slate-900 mt-0.5">
                  {permohonan.pengolahanData.disimpanOlehNama}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Waktu unggah</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {formatDateTimeId(permohonan.pengolahanData.disimpanAt)}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="text-sm text-slate-600">
              Formulir pengolahan gambar hanya terbuka setelah berita acara pengukuran lapangan dinyatakan berhasil.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {isPerbaikanPemetaan && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-amber-50 border border-amber-300 text-sm text-amber-950 space-y-1"
            >
              <p className="font-bold">
                Perlu perbaikan pemetaan dari Kasi
              </p>
              <p>
                {permohonan.catatanPerbaikanPemetaan ||
                  'Silakan perbaiki gambar kartir dan unggah ulang untuk diperiksa kembali oleh Kasi.'}
              </p>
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

          {/* Unggah Gambar Kartir / Ukur */}
          <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
            <p className="text-sm font-bold text-slate-900">
              1. Unggah <TermTooltip term="Gambar kartir" /> / Gambar ukur (PDF / DWG / Gambar){' '}
              <span className="text-red-600">*</span>
            </p>
            <label
              htmlFor="asn-gambar-kartir"
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {gambarKartir ? 'Ganti gambar kartir' : 'Pilih file gambar kartir'}
              </span>
            </label>
            <input
              id="asn-gambar-kartir"
              type="file"
              accept=".pdf,.dwg,.dxf,.jpg,.jpeg,.png,application/pdf,image/*"
              onChange={(e) => handleFileUpload('gambarKartir', e)}
              className="sr-only"
            />
            <p className="text-sm text-slate-600 break-all">
              {gambarKartir
                ? `Terlampir: ${gambarKartir.namaFile}`
                : 'Belum ada file gambar kartir / gambar ukur.'}
            </p>
          </div>

          {/* Checklist Kualitas Data */}
          <fieldset className="space-y-2.5">
            <legend className="text-sm font-bold text-slate-900 mb-1">
              2. Pemeriksaan teknis pengolahan data{' '}
              <span className="text-red-600">*</span>
            </legend>

            <label
              htmlFor="chk-block-adjustment"
              className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer ${
                checkBlockAdjustment
                  ? 'bg-blue-50/70 border-blue-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                id="chk-block-adjustment"
                type="checkbox"
                checked={checkBlockAdjustment}
                onChange={(e) => setCheckBlockAdjustment(e.target.checked)}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
              />
              <span className="text-sm font-medium text-slate-900">
                Hasil <TermTooltip term="Block adjustment" /> telah dihitung dan memenuhi toleransi
              </span>
            </label>

            <label
              htmlFor="chk-pemetaan-nib"
              className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer ${
                checkPemetaanSpasialNib
                  ? 'bg-blue-50/70 border-blue-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                id="chk-pemetaan-nib"
                type="checkbox"
                checked={checkPemetaanSpasialNib}
                onChange={(e) => setCheckPemetaanSpasialNib(e.target.checked)}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
              />
              <span className="text-sm font-medium text-slate-900">
                Pemetaan spasial Nomor Identifikasi Bidang (NIB) sudah lengkap
              </span>
            </label>

            <label
              htmlFor="chk-tidak-overlap"
              className={`flex items-start gap-3 p-3.5 min-h-[52px] rounded-xl border cursor-pointer ${
                checkTidakOverlapKawasan
                  ? 'bg-blue-50/70 border-blue-700'
                  : 'bg-white border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                id="chk-tidak-overlap"
                type="checkbox"
                checked={checkTidakOverlapKawasan}
                onChange={(e) => setCheckTidakOverlapKawasan(e.target.checked)}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
              />
              <span className="text-sm font-medium text-slate-900">
                Tidak tumpang tindih dengan kawasan hutan, perairan, atau kawasan khusus
              </span>
            </label>
          </fieldset>

          {/* Unggah BA Peningkatan Kualitas Data */}
          <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
            <p className="text-sm font-bold text-slate-900">
              3. Unggah <TermTooltip term="Berita acara" /> peningkatan kualitas data{' '}
              <span className="text-red-600">*</span>
            </p>
            <label
              htmlFor="asn-ba-kualitas"
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>
                {beritaAcaraKualitasData
                  ? 'Ganti file berita acara'
                  : 'Unggah BA peningkatan kualitas data'}
              </span>
            </label>
            <input
              id="asn-ba-kualitas"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"
              onChange={(e) => handleFileUpload('baPeningkatanKualitasData', e)}
              className="sr-only"
            />
            <p className="text-sm text-slate-600 break-all">
              {beritaAcaraKualitasData
                ? `Terlampir: ${beritaAcaraKualitasData.namaFile}`
                : 'Format PDF atau hasil pindai berita acara.'}
            </p>
          </div>

          <div>
            <label
              htmlFor="olah-catatan"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Catatan pengolahan data (Opsional)
            </label>
            <textarea
              id="olah-catatan"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan hasil adjustment atau luas hasil ukur..."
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
                ? 'Mengirim ke pemeriksaan Kasi...'
                : 'Kirim hasil pengolahan gambar'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
