import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileCheck2,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { getJakartaDateStr } from '../../domain/kasi';
import {
  ALASAN_PENGUKURAN_GAGAL,
  isBeritaAcaraTerlambat,
} from '../../domain/lapangan';
import { extractDatePart } from '../../domain/loket';
import type {
  LampiranBerkas,
  MasterDataStore,
  Permohonan,
  PublicUser,
} from '../../domain/types';
import type {
  PatokInput,
  SubmitBeritaAcaraInput,
} from '../../services/dataService';
import { formatDateTimeId } from '../../utils/formatters';
import { TermTooltip } from '../TermTooltip';

interface FormBeritaAcaraLapanganProps {
  permohonan: Permohonan;
  currentUser: PublicUser;
  masterData: MasterDataStore;
  onSubmitBa: (
    permohonanId: string,
    input: SubmitBeritaAcaraInput
  ) => Promise<Permohonan>;
  onProceedToPengolahan?: () => void;
}

interface PatokDraft {
  key: string;
  idPatok: string;
  foto?: LampiranBerkas;
  alatUkurId: string;
  metodeUkurId: string;
}

export function FormBeritaAcaraLapangan({
  permohonan,
  currentUser,
  masterData,
  onSubmitBa,
  onProceedToPengolahan,
}: FormBeritaAcaraLapanganProps) {
  const activeAlat = masterData.alatUkur.filter((a) => a.aktif);
  const activeMetode = masterData.metodeUkur.filter((m) => m.aktif);
  const defaultAlatId =
    permohonan.persiapanPengukuran?.alatUkurId ?? activeAlat[0]?.id ?? '';
  const defaultMetodeId =
    permohonan.persiapanPengukuran?.metodeUkurId ?? activeMetode[0]?.id ?? '';

  const [tanggalPengukuran, setTanggalPengukuran] = useState(() =>
    getJakartaDateStr()
  );
  const [hasil, setHasil] = useState<'BERHASIL' | 'GAGAL'>('BERHASIL');
  const [patokList, setPatokList] = useState<PatokDraft[]>([
    {
      key: 'row-1',
      idPatok: 'P-1',
      alatUkurId: defaultAlatId,
      metodeUkurId: defaultMetodeId,
    },
  ]);
  const [sketsaBidang, setSketsaBidang] = useState<LampiranBerkas | undefined>(
    undefined
  );
  const [sketsaBidangBersebelahan, setSketsaBidangBersebelahan] = useState<
    LampiranBerkas | undefined
  >(undefined);
  const [alasanGagal, setAlasanGagal] = useState<string>(
    ALASAN_PENGUKURAN_GAGAL[0]
  );
  const [catatan, setCatatan] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setTanggalPengukuran(getJakartaDateStr());
    setHasil('BERHASIL');
    setPatokList([
      {
        key: `row-${Date.now()}`,
        idPatok: 'P-1',
        alatUkurId:
          permohonan.persiapanPengukuran?.alatUkurId ?? activeAlat[0]?.id ?? '',
        metodeUkurId:
          permohonan.persiapanPengukuran?.metodeUkurId ??
          activeMetode[0]?.id ??
          '',
      },
    ]);
    setSketsaBidang(undefined);
    setSketsaBidangBersebelahan(undefined);
    setAlasanGagal(ALASAN_PENGUKURAN_GAGAL[0]);
    setCatatan('');
    setErrorMessage(null);
  }, [permohonan.id, permohonan.status]);

  const jadwalDate = extractDatePart(permohonan.jadwal);
  const isTerlambat = isBeritaAcaraTerlambat(permohonan.jadwal, tanggalPengukuran);
  const canEdit = permohonan.status === 'SURAT_TUGAS_TERBIT';

  function handleAddPatok() {
    setPatokList((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${prev.length + 1}`,
        idPatok: `P-${prev.length + 1}`,
        alatUkurId: defaultAlatId,
        metodeUkurId: defaultMetodeId,
      },
    ]);
  }

  function handleRemovePatok(key: string) {
    setPatokList((prev) =>
      prev.length > 1 ? prev.filter((item) => item.key !== key) : prev
    );
  }

  function handlePatokPhotoChange(
    key: string,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const doc: LampiranBerkas = {
      id: `doc-ptk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      jenis: 'fotoPatokLapangan',
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || 'image/jpeg',
      uploadedAt: new Date().toISOString(),
    };
    setPatokList((prev) =>
      prev.map((row) => (row.key === key ? { ...row, foto: doc } : row))
    );
    e.target.value = '';
  }

  function handleSingleFileChange(
    jenis: 'sketsaBidang' | 'sketsaBidangBersebelahan',
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const doc: LampiranBerkas = {
      id: `doc-${jenis}-${Date.now()}`,
      jenis,
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || 'application/octet-stream',
      uploadedAt: new Date().toISOString(),
    };
    if (jenis === 'sketsaBidang') {
      setSketsaBidang(doc);
    } else {
      setSketsaBidangBersebelahan(doc);
    }
    e.target.value = '';
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (hasil === 'BERHASIL') {
      const missingPhoto = patokList.find((p) => !p.idPatok.trim() || !p.foto);
      if (missingPhoto) {
        setErrorMessage(
          `Lengkapi ID Patok dan unggah foto untuk patok ${missingPhoto.idPatok || 'yang kosong'}.`
        );
        return;
      }
      if (!sketsaBidang || !sketsaBidangBersebelahan) {
        setErrorMessage(
          'Unggah Sketsa Bidang dan Sketsa / Foto Bidang Bersebelahan sebelum mengirim berita acara.'
        );
        return;
      }

      setSubmitting(true);
      try {
        const resolvedPatok: PatokInput[] = patokList.map((p) => ({
          idPatok: p.idPatok.trim(),
          foto: p.foto!,
          alatUkurId: p.alatUkurId,
          metodeUkurId: p.metodeUkurId,
        }));
        await onSubmitBa(permohonan.id, {
          tanggalPengukuran,
          hasil: 'BERHASIL',
          patokList: resolvedPatok,
          sketsaBidang,
          sketsaBidangBersebelahan,
          catatan,
        });
        setSuccessMessage(
          'Berita acara lapangan berhasil disimpan. Lanjutkan ke tahap pengolahan gambar.'
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan Berita Acara Pengukuran Lapangan.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // GAGAL
    setSubmitting(true);
    try {
      await onSubmitBa(permohonan.id, {
        tanggalPengukuran,
        hasil: 'GAGAL',
        alasanGagal,
        catatan,
      });
      setSuccessMessage(
        'Laporan pengukuran gagal tercatat. Kasi akan meninjau untuk penutupan atau penugasan ulang berkas.'
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim Berita Acara Pengukuran Lapangan.'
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
          className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2
              className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span>{successMessage}</span>
          </div>
          {onProceedToPengolahan &&
            permohonan.status === 'PENGUKURAN_BERHASIL' && (
              <button
                type="button"
                onClick={onProceedToPengolahan}
                className="px-4 py-2 min-h-[40px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer self-start shrink-0"
              >
                Lanjut pengolahan gambar
              </button>
            )}
        </div>
      )}

      {!canEdit ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-sm">
          <p className="font-bold text-slate-900">
            Ringkasan <TermTooltip term="Berita acara" /> pengukuran lapangan
          </p>
          {permohonan.beritaAcaraLapangan ? (
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-slate-600">Tanggal pengukuran</dt>
                <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                  {permohonan.beritaAcaraLapangan.tanggalPengukuran}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Hasil pengukuran</dt>
                <dd className="font-bold text-slate-900 mt-0.5">
                  {permohonan.beritaAcaraLapangan.hasil === 'BERHASIL'
                    ? 'Berhasil diukur'
                    : 'Gagal diukur'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Petugas lapangan</dt>
                <dd className="text-slate-900 mt-0.5">
                  {permohonan.beritaAcaraLapangan.petugasNama}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Dibuat pada</dt>
                <dd className="font-mono text-slate-800 mt-0.5">
                  {formatDateTimeId(permohonan.beritaAcaraLapangan.dibuatAt)}
                </dd>
              </div>
              {permohonan.beritaAcaraLapangan.patokList && (
                <div className="sm:col-span-2">
                  <dt className="text-slate-600">Lampiran patok</dt>
                  <dd className="text-slate-900 mt-0.5">
                    {permohonan.beritaAcaraLapangan.patokList
                      .map(
                        (p) =>
                          `${p.idPatok} (${p.alatUkurNama} / ${p.metodeUkurNama}: ${p.foto.namaFile})`
                      )
                      .join('; ')}
                  </dd>
                </div>
              )}
              {permohonan.beritaAcaraLapangan.alasanGagal && (
                <div className="sm:col-span-2">
                  <dt className="text-slate-600">Alasan pengukuran gagal</dt>
                  <dd className="text-red-800 font-semibold mt-0.5">
                    {permohonan.beritaAcaraLapangan.alasanGagal}
                  </dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="text-sm text-slate-600">
              Formulir berita acara lapangan hanya bisa diisi ketika berkas sudah berstatus siap diukur.
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {isTerlambat && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-50 border border-red-300 text-sm text-red-900 flex items-start gap-2.5"
            >
              <AlertTriangle
                className="w-5 h-5 text-red-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold">
                  Peringatan: Berita acara dibuat melewati hari pengukuran
                </p>
                <p className="text-red-800 mt-0.5">
                  Jadwal pengukuran berkas ini adalah{' '}
                  <span className="font-mono font-semibold">{jadwalDate}</span>,
                  sedangkan tanggal berita acara tercatat{' '}
                  <span className="font-mono font-semibold">
                    {tanggalPengukuran}
                  </span>
                  . Keterlambatan ini otomatis tercatat di sistem.
                </p>
              </div>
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

          {/* Header Data Otomatis BA */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <label
                htmlFor="ba-tanggal"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Tanggal pengukuran <span className="text-red-600">*</span>
              </label>
              <input
                id="ba-tanggal"
                type="date"
                required
                value={tanggalPengukuran}
                onChange={(e) => setTanggalPengukuran(e.target.value)}
                className="w-full px-3 py-2 min-h-[44px] text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
              />
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-700">
                Nama petugas (Otomatis)
              </p>
              <p className="text-sm font-bold text-slate-900 mt-2">
                {currentUser.nama}
              </p>
            </div>

            <div>
              <p className="text-sm font-semibold text-slate-700">
                Nama pemohon (Otomatis)
              </p>
              <p className="text-sm font-bold text-slate-900 mt-2">
                {permohonan.namaPemohon}
              </p>
            </div>
          </div>

          {/* Pilihan Hasil BERHASIL / GAGAL */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-slate-900">
              Hasil pengukuran lapangan <span className="text-red-600">*</span>
            </legend>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                aria-pressed={hasil === 'BERHASIL'}
                onClick={() => setHasil('BERHASIL')}
                className={`py-3 px-4 min-h-[48px] rounded-xl border text-sm font-bold cursor-pointer transition-colors ${
                  hasil === 'BERHASIL'
                    ? 'bg-blue-800 border-blue-800 text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                Berhasil diukur
              </button>
              <button
                type="button"
                aria-pressed={hasil === 'GAGAL'}
                onClick={() => setHasil('GAGAL')}
                className={`py-3 px-4 min-h-[48px] rounded-xl border text-sm font-bold cursor-pointer transition-colors ${
                  hasil === 'GAGAL'
                    ? 'bg-red-700 border-red-700 text-white'
                    : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                Gagal diukur
              </button>
            </div>
          </fieldset>

          {hasil === 'BERHASIL' ? (
            <div className="space-y-5">
              {/* Lampiran Per Patok */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      Lampiran per patok ({patokList.length} titik)
                    </h4>
                    <p className="text-sm text-slate-600">
                      Lampirkan foto, metode ukur, dan alat ukur untuk setiap patok batas bidang.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPatok}
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah patok</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {patokList.map((patok, index) => (
                    <div
                      key={patok.key}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-800">
                          Patok #{index + 1}
                        </span>
                        {patokList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemovePatok(patok.key)}
                            aria-label={`Hapus patok ${patok.idPatok}`}
                            className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[38px] text-sm font-semibold text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label
                            htmlFor={`patok-id-${patok.key}`}
                            className="block text-sm font-medium text-slate-700 mb-1"
                          >
                            ID patok <span className="text-red-600">*</span>
                          </label>
                          <input
                            id={`patok-id-${patok.key}`}
                            type="text"
                            required
                            value={patok.idPatok}
                            onChange={(e) =>
                              setPatokList((prev) =>
                                prev.map((row) =>
                                  row.key === patok.key
                                    ? { ...row, idPatok: e.target.value }
                                    : row
                                )
                              )
                            }
                            placeholder="P-1"
                            className="w-full px-3 py-2 min-h-[44px] text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor={`patok-alat-${patok.key}`}
                            className="block text-sm font-medium text-slate-700 mb-1"
                          >
                            Alat ukur <span className="text-red-600">*</span>
                          </label>
                          <select
                            id={`patok-alat-${patok.key}`}
                            value={patok.alatUkurId}
                            onChange={(e) =>
                              setPatokList((prev) =>
                                prev.map((row) =>
                                  row.key === patok.key
                                    ? { ...row, alatUkurId: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="w-full px-3 py-2 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                          >
                            {activeAlat.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.nama}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`patok-metode-${patok.key}`}
                            className="block text-sm font-medium text-slate-700 mb-1"
                          >
                            Metode ukur <span className="text-red-600">*</span>
                          </label>
                          <select
                            id={`patok-metode-${patok.key}`}
                            value={patok.metodeUkurId}
                            onChange={(e) =>
                              setPatokList((prev) =>
                                prev.map((row) =>
                                  row.key === patok.key
                                    ? { ...row, metodeUkurId: e.target.value }
                                    : row
                                )
                              )
                            }
                            className="w-full px-3 py-2 min-h-[44px] text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                          >
                            {activeMetode.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.nama}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <label
                          htmlFor={`patok-foto-${patok.key}`}
                          className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                        >
                          <Camera className="w-4 h-4" aria-hidden="true" />
                          <span>
                            {patok.foto
                              ? `Ganti foto (${patok.idPatok})`
                              : `Unggah / Foto patok ${patok.idPatok}`}
                          </span>
                        </label>
                        <input
                          id={`patok-foto-${patok.key}`}
                          type="file"
                          accept="image/*,.pdf"
                          capture="environment"
                          onChange={(e) => handlePatokPhotoChange(patok.key, e)}
                          className="sr-only"
                        />
                        {patok.foto ? (
                          <span className="text-sm font-medium text-emerald-700 break-all">
                            {patok.foto.namaFile}
                          </span>
                        ) : (
                          <span className="text-sm text-slate-500">
                            Belum ada foto patok
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sketsa Bidang & Bidang Bersebelahan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <p className="text-sm font-bold text-slate-900">
                    Sketsa bidang tanah <span className="text-red-600">*</span>
                  </p>
                  <label
                    htmlFor="upload-sketsa-bidang"
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {sketsaBidang ? 'Ganti sketsa bidang' : 'Unggah sketsa bidang'}
                    </span>
                  </label>
                  <input
                    id="upload-sketsa-bidang"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => handleSingleFileChange('sketsaBidang', e)}
                    className="sr-only"
                  />
                  <p className="text-sm text-slate-600 break-all">
                    {sketsaBidang
                      ? `Terlampir: ${sketsaBidang.namaFile}`
                      : 'Format PDF/gambar sketsa hasil ukur.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <p className="text-sm font-bold text-slate-900">
                    Sketsa / Foto bidang bersebelahan{' '}
                    <span className="text-red-600">*</span>
                  </p>
                  <label
                    htmlFor="upload-bidang-sebelah"
                    className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                  >
                    <Upload className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {sketsaBidangBersebelahan
                        ? 'Ganti berkas bersebelahan'
                        : 'Unggah bidang bersebelahan'}
                    </span>
                  </label>
                  <input
                    id="upload-bidang-sebelah"
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) =>
                      handleSingleFileChange('sketsaBidangBersebelahan', e)
                    }
                    className="sr-only"
                  />
                  <p className="text-sm text-slate-600 break-all">
                    {sketsaBidangBersebelahan
                      ? `Terlampir: ${sketsaBidangBersebelahan.namaFile}`
                      : 'Dokumentasi batas dan bidang bersebelahan.'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-red-50/70 border border-red-200 space-y-3">
              <label
                htmlFor="ba-alasan-gagal"
                className="block text-sm font-semibold text-red-950"
              >
                Alasan pengukuran gagal <span className="text-red-700">*</span>
              </label>
              <select
                id="ba-alasan-gagal"
                value={alasanGagal}
                onChange={(e) => setAlasanGagal(e.target.value)}
                className="w-full px-3 py-2.5 min-h-[46px] text-sm bg-white border border-red-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-700"
              >
                {ALASAN_PENGUKURAN_GAGAL.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="ba-catatan"
              className="block text-sm font-medium text-slate-800 mb-1.5"
            >
              Catatan lapangan (Opsional)
            </label>
            <textarea
              id="ba-catatan"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Keterangan tambahan kondisi lapangan atau saksi batas..."
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] text-white text-sm font-semibold rounded-lg cursor-pointer disabled:opacity-60 ${
              hasil === 'BERHASIL'
                ? 'bg-blue-800 hover:bg-blue-900'
                : 'bg-red-700 hover:bg-red-800'
            }`}
          >
            <FileCheck2 className="w-4 h-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Menyimpan berita acara...'
                : hasil === 'BERHASIL'
                ? 'Kirim berita acara pengukuran berhasil'
                : 'Kirim berita acara pengukuran gagal'}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
