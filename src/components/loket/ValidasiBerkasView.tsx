import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Mail,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import {
  VALIDASI_CHECKLIST_ITEMS,
  allValidasiChecked,
  createEmptyValidasiItems,
  normalizeWhatsappPhone,
} from '../../domain/loket';
import { getStatusDisplay } from '../../domain/statusDisplay';
import {
  VALIDASI_ITEM_KEYS,
  type Permohonan,
  type ValidasiItemKey,
} from '../../domain/types';
import { formatKoordinat, maskNik } from '../../domain/workflow';
import { StatusBadge } from '../StatusBadge';
import { TermTooltip } from '../TermTooltip';

interface ValidasiBerkasViewProps {
  permohonanList: Permohonan[];
  initialSelectedId?: string;
  onSubmitValidasi: (
    permohonanId: string,
    items: Record<ValidasiItemKey, boolean>,
    catatan: string
  ) => Promise<Permohonan>;
  onNavigatePenjadwalan: (permohonanId: string) => void;
  onOpenDetail: (permohonanId: string) => void;
}

const DOKUMEN_LABELS: Record<string, string> = {
  suratPermohonan: 'Surat Permohonan',
  ktp: 'Scan KTP',
  cuplikanLokasi: 'Cuplikan Lokasi',
  fotoBatasPermanen: 'Foto Batas Permanen',
  suratPernyataanTandaBatas: 'Surat Pernyataan Tanda Batas',
  suratPernyataanPenutupanBerkas: 'Surat Pernyataan Penutupan Berkas',
  buktiBayarPnbp: 'Bukti Bayar Biaya Layanan',
};

export function ValidasiBerkasView({
  permohonanList,
  initialSelectedId,
  onSubmitValidasi,
  onNavigatePenjadwalan,
  onOpenDetail,
}: ValidasiBerkasViewProps) {
  const queueItems = useMemo(
    () =>
      permohonanList.filter(
        (p) =>
          p.status === 'BERKAS_DITERIMA' ||
          p.status === 'TIDAK_LENGKAP' ||
          p.status === 'LENGKAP'
      ),
    [permohonanList]
  );

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    const firstPending = queueItems.find(
      (p) => p.status === 'BERKAS_DITERIMA' || p.status === 'TIDAK_LENGKAP'
    );
    return firstPending?.id ?? queueItems[0]?.id ?? '';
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
    [permohonanList, selectedId]
  );

  const [items, setItems] = useState<Record<ValidasiItemKey, boolean>>(() =>
    createEmptyValidasiItems()
  );
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    permohonan: Permohonan;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!selected) return;
    if (selected.validasiChecklist?.items) {
      setItems({ ...selected.validasiChecklist.items });
      setCatatan(selected.validasiChecklist.catatan ?? '');
    } else {
      setItems(createEmptyValidasiItems());
      setCatatan('');
    }
    setErrorMessage(null);
  }, [selected?.id, selected?.updatedAt]);

  const allChecked = allValidasiChecked(items);
  const checkedCount = VALIDASI_ITEM_KEYS.filter((k) => items[k]).length;
  const canSubmitSelected =
    selected &&
    (selected.status === 'BERKAS_DITERIMA' ||
      selected.status === 'TIDAK_LENGKAP');

  function toggleItem(key: ValidasiItemKey) {
    setItems((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleCheckAll() {
    setItems({
      a: true,
      b: true,
      c: true,
      d: true,
      e: true,
      f: true,
      g: true,
      h: true,
    });
  }

  async function handleSubmit() {
    if (!selected) return;
    setErrorMessage(null);
    setSuccessInfo(null);

    if (!allChecked && catatan.trim().length < 3) {
      setErrorMessage(
        'Catatan kekurangan berkas wajib diisi (minimal 3 karakter) sebelum mengembalikan berkas ke pemohon.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await onSubmitValidasi(selected.id, items, catatan);
      setSuccessInfo({
        permohonan: updated,
        message:
          updated.status === 'LENGKAP'
            ? `Berkas ${updated.nomor} dinyatakan lengkap dan siap diatur jadwal ukurnya.`
            : `Berkas ${updated.nomor} masih kurang dan ditandai dikembalikan ke pemohon.`,
      });
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan hasil pengecekan berkas.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  const mapsTestUrl = selected
    ? selected.shareLocationUrl ||
      `https://www.google.com/maps?q=${selected.koordinat.lat},${selected.koordinat.lng}`
    : '';
  const waTestUrl = selected
    ? `https://wa.me/${normalizeWhatsappPhone(selected.kontakWa)}?text=${encodeURIComponent(
        `Halo Bapak/Ibu ${selected.namaPemohon}, Loket BPN menguji kontak WhatsApp untuk permohonan ${selected.nomor}.`
      )}`
    : '';
  const mailTestUrl = selected
    ? `mailto:${encodeURIComponent(selected.kontakEmail)}?subject=${encodeURIComponent(
        `Uji Kontak Permohonan ${selected.nomor}`
      )}`
    : '';

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Cek Kelengkapan Berkas (a–h)
        </h2>
        <p className="text-sm text-slate-700 mt-1">
          Semua 8 syarat wajib dicentang agar berkas bisa dijadwalkan. Jika ada yang belum lengkap, isi catatan dan kembalikan berkas ke pemohon. Termasuk pemeriksaan surat pernyataan tidak menuntut pengembalian <TermTooltip term="PNBP" />.
        </p>
      </section>

      {successInfo && (
        <div
          role="status"
          className={`p-4 rounded-xl border text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
            successInfo.permohonan.status === 'LENGKAP'
              ? 'bg-blue-50 border-blue-200 text-blue-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {successInfo.permohonan.status === 'LENGKAP' ? (
              <CheckCircle2
                className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <RotateCcw
                className="w-5 h-5 text-amber-700 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{successInfo.message}</span>
          </div>
          {successInfo.permohonan.status === 'LENGKAP' && (
            <button
              type="button"
              onClick={() => onNavigatePenjadwalan(successInfo.permohonan.id)}
              className="px-4 py-2.5 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg shrink-0 cursor-pointer"
            >
              Atur jadwal ukur
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Antrean Berkas */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Antrean Pengecekan Loket
            </h3>
            <span className="font-mono text-sm font-semibold text-slate-700 tabular-nums">
              {queueItems.length} berkas
            </span>
          </div>
          {queueItems.length === 0 ? (
            <p className="p-6 text-sm text-slate-600 text-center">
              Belum ada tugas. Semua berkas sudah dicek kelengkapannya.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
              {queueItems.map((item) => {
                const isSelected = item.id === selected?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setSuccessInfo(null);
                    }}
                    className={`w-full text-left p-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50' : 'hover:bg-slate-50'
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
                    {item.dikembalikanKePemohon && (
                      <p className="text-sm font-semibold text-amber-800 mt-1.5">
                        Dikembalikan ke pemohon
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Panel Pemeriksaan Detail */}
        <div className="lg:col-span-8 space-y-5">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
              Pilih berkas dari daftar di samping untuk memulai pengecekan kelengkapan.
            </div>
          ) : (
            <>
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono text-base font-bold text-slate-900">
                        {selected.nomor}
                      </span>
                      <StatusBadge status={selected.status} />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">
                      {selected.namaPemohon}
                    </h3>
                    <p className="text-sm text-slate-600 font-mono tabular-nums mt-0.5">
                      NIK: {maskNik(selected.nik)}
                    </p>
                    {selected.dikembalikanKePemohon && (
                      <p className="text-sm font-semibold text-amber-800 mt-1.5">
                        Status pengembalian: Berkas sedang dikembalikan ke pemohon untuk diperbaiki
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(selected.id)}
                    className="text-sm font-semibold text-blue-800 hover:underline self-start cursor-pointer"
                  >
                    Buka Detail Berkas
                  </button>
                </div>

                {/* Uji Kontak & Koordinat */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-2">
                    <p className="text-sm font-bold text-slate-800">
                      Uji Kontak Pemohon
                    </p>
                    <p className="text-sm text-slate-700 font-mono tabular-nums">
                      WA: {selected.kontakWa} · Email: {selected.kontakEmail}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={waTestUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-sm font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
                      >
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                        <span>Tes WhatsApp</span>
                      </a>
                      <a
                        href={mailTestUrl}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-sm font-medium text-slate-800 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        <span>Tes Email</span>
                      </a>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-sm font-bold text-slate-800">
                      Periksa Lokasi Bidang
                    </p>
                    <p className="text-sm text-slate-700 font-mono tabular-nums">
                      {formatKoordinat(selected.koordinat)}
                    </p>
                    <a
                      href={mapsTestUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-sm font-medium text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg"
                    >
                      <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      <span>Cek Koordinat / Share Location</span>
                    </a>
                  </div>
                </div>

                {/* Daftar Dokumen Terlampir */}
                <div className="pt-3 border-t border-slate-200">
                  <p className="text-sm font-bold text-slate-800 mb-2">
                    Scan Berkas Terlampir ({selected.dokumen?.length ?? 0})
                  </p>
                  {selected.dokumen && selected.dokumen.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {selected.dokumen.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                        >
                          <FileText
                            className="w-4 h-4 text-slate-500 shrink-0"
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">
                              {DOKUMEN_LABELS[doc.jenis] ?? doc.jenis}
                            </p>
                            <p className="text-slate-600 truncate">
                              {doc.namaFile}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Belum ada file scan yang diunggah pada berkas ini.
                    </p>
                  )}
                </div>
              </section>

              {/* Checklist 8 Butir a–h */}
              <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Daftar Periksa Kelengkapan (a–h)
                    </h3>
                    <p className="text-sm text-slate-600 mt-0.5 font-mono tabular-nums">
                      {checkedCount} / 8 butir tercentang
                    </p>
                  </div>
                  {canSubmitSelected && (
                    <button
                      type="button"
                      onClick={handleCheckAll}
                      className="px-3.5 py-2 min-h-[40px] text-sm font-semibold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                    >
                      Centang Semua (a–h)
                    </button>
                  )}
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2"
                  >
                    <AlertCircle
                      className="w-4 h-4 shrink-0 mt-0.5 text-red-700"
                      aria-hidden="true"
                    />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="space-y-2">
                  {VALIDASI_CHECKLIST_ITEMS.map((item) => {
                    const checked = items[item.key];
                    return (
                      <label
                        key={item.key}
                        className={`flex items-start gap-3 p-3.5 min-h-[48px] rounded-xl border transition-colors ${
                          canSubmitSelected ? 'cursor-pointer' : 'opacity-80'
                        } ${
                          checked
                            ? 'bg-blue-50/70 border-blue-300'
                            : 'bg-white border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={!canSubmitSelected}
                          checked={checked}
                          onChange={() => toggleItem(item.key)}
                          className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-800 focus:ring-blue-800 shrink-0"
                        />
                        <span className="text-sm text-slate-800 leading-snug">
                          <span className="font-mono font-bold text-slate-900 mr-1.5">
                            {item.kode}.
                          </span>
                          {item.label}
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="validasi-catatan"
                    className="block text-sm font-medium text-slate-800 mb-1.5"
                  >
                    Catatan Pemeriksaan{' '}
                    {!allChecked && (
                      <span className="text-red-600">
                        (Wajib diisi jika berkas dikembalikan)
                      </span>
                    )}
                  </label>
                  <textarea
                    id="validasi-catatan"
                    rows={3}
                    disabled={!canSubmitSelected}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder={
                      allChecked
                        ? 'Opsional: catatan tambahan pemeriksaan loket'
                        : 'Jelaskan syarat yang masih kurang untuk disampaikan kepada pemohon'
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800 disabled:bg-slate-50"
                  />
                </div>

                {canSubmitSelected ? (
                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    {allChecked ? (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {submitting
                            ? 'Menyimpan...'
                            : 'Tandai Berkas Lengkap'}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handleSubmit}
                        className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {submitting
                            ? 'Menyimpan...'
                            : 'Kembalikan ke Pemohon'}
                        </span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                    <p className="text-sm text-slate-700">
                      Status saat ini:{' '}
                      <span className="font-semibold">
                        {getStatusDisplay(selected.status).label}
                      </span>
                      .
                    </p>
                    {selected.status === 'LENGKAP' && (
                      <button
                        type="button"
                        onClick={() => onNavigatePenjadwalan(selected.id)}
                        className="px-4 py-2 min-h-[42px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
                      >
                        Atur jadwal ukur
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
