import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Pencil,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { MasterDataItem, MasterDataStore } from '../domain/types';
import type {
  CreateMasterDataInput,
  MasterDataKategori,
  UpdateMasterDataInput,
} from '../services/dataService';

interface AdminMasterDataPanelProps {
  masterData: MasterDataStore;
  onCreateItem: (
    kategori: MasterDataKategori,
    input: CreateMasterDataInput
  ) => Promise<void>;
  onUpdateItem: (
    kategori: MasterDataKategori,
    itemId: string,
    input: UpdateMasterDataInput
  ) => Promise<void>;
  onDeleteItem: (
    kategori: MasterDataKategori,
    itemId: string
  ) => Promise<void>;
}

interface MasterFormModalState {
  mode: 'create' | 'edit';
  kategori: MasterDataKategori;
  itemId?: string;
  kode: string;
  nama: string;
  keterangan: string;
  aktif: boolean;
}

export function AdminMasterDataPanel({
  masterData,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
}: AdminMasterDataPanelProps) {
  const [modal, setModal] = useState<MasterFormModalState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kategori: MasterDataKategori;
    item: MasterDataItem;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function openCreate(kategori: MasterDataKategori) {
    const existing = masterData[kategori];
    const prefix = kategori === 'alatUkur' ? 'ALT' : 'MTD';
    const nextCode = `${prefix}-${String(existing.length + 1).padStart(2, '0')}`;
    setFormError(null);
    setModal({
      mode: 'create',
      kategori,
      kode: nextCode,
      nama: '',
      keterangan: '',
      aktif: true,
    });
  }

  function openEdit(kategori: MasterDataKategori, item: MasterDataItem) {
    setFormError(null);
    setModal({
      mode: 'edit',
      kategori,
      itemId: item.id,
      kode: item.kode,
      nama: item.nama,
      keterangan: item.keterangan ?? '',
      aktif: item.aktif,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!modal) return;
    setFormError(null);
    setSubmitting(true);
    try {
      const label =
        modal.kategori === 'alatUkur' ? 'Alat Ukur' : 'Metode Ukur';
      if (modal.mode === 'create') {
        await onCreateItem(modal.kategori, {
          kode: modal.kode,
          nama: modal.nama,
          keterangan: modal.keterangan,
          aktif: modal.aktif,
        });
        setBannerMsg({
          type: 'success',
          text: `${label} "${modal.nama.trim()}" berhasil ditambahkan.`,
        });
      } else if (modal.itemId) {
        await onUpdateItem(modal.kategori, modal.itemId, {
          kode: modal.kode,
          nama: modal.nama,
          keterangan: modal.keterangan,
          aktif: modal.aktif,
        });
        setBannerMsg({
          type: 'success',
          text: `${label} "${modal.nama.trim()}" berhasil diperbarui.`,
        });
      }
      setModal(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal menyimpan master data.'
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleAktif(
    kategori: MasterDataKategori,
    item: MasterDataItem
  ) {
    setBannerMsg(null);
    try {
      await onUpdateItem(kategori, item.id, { aktif: !item.aktif });
      setBannerMsg({
        type: 'success',
        text: `Status "${item.nama}" diubah menjadi ${
          !item.aktif ? 'Aktif' : 'Nonaktif'
        }.`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengubah status.',
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await onDeleteItem(deleteTarget.kategori, deleteTarget.item.id);
      setBannerMsg({
        type: 'success',
        text: `Item "${deleteTarget.item.nama}" telah dihapus.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setBannerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus item.',
      });
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  function renderSection(
    kategori: MasterDataKategori,
    title: string,
    subtitle: string,
    addLabel: string,
    items: MasterDataItem[]
  ) {
    const Icon = kategori === 'alatUkur' ? Wrench : Compass;
    return (
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Icon className="w-5 h-5 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-sm text-slate-600 mt-0.5">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openCreate(kategori)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{addLabel}</span>
          </button>
        </div>

        {items.length === 0 ? (
          <p className="p-6 text-sm text-slate-600 text-center">
            Belum ada data terdaftar.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {items.map((item) => (
              <div
                key={item.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-mono font-bold text-slate-700 tabular-nums">
                      {item.kode}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        item.aktif ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {item.aktif ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    {item.nama}
                  </p>
                  {item.keterangan && (
                    <p className="text-sm text-slate-600">{item.keterangan}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(kategori, item)}
                    aria-label={`Ubah ${item.nama}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[40px] text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAktif(kategori, item)}
                    className="px-3 py-1.5 min-h-[40px] text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    {item.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ kategori, item })}
                    aria-label={`Hapus ${item.nama}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[40px] text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {bannerMsg && (
        <div
          role={bannerMsg.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
            bannerMsg.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMsg.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{bannerMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="text-sm font-medium underline shrink-0 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {renderSection(
        'alatUkur',
        'Master Data Alat Ukur',
        'Daftar instrumen pengukuran kadastral yang tampil pada dropdown Persiapan & Berita Acara Petugas Ukur.',
        'Tambah Alat Ukur',
        masterData.alatUkur
      )}

      {renderSection(
        'metodeUkur',
        'Master Data Metode Ukur',
        'Daftar metode pengukuran lapangan yang dipilih oleh Petugas Ukur.',
        'Tambah Metode Ukur',
        masterData.metodeUkur
      )}

      {modal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="master-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="master-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {modal.mode === 'create' ? 'Tambah' : 'Ubah'}{' '}
                {modal.kategori === 'alatUkur' ? 'Alat Ukur' : 'Metode Ukur'}
              </h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                aria-label="Tutup modal master data"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="master-kode"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Kode
                </label>
                <input
                  id="master-kode"
                  type="text"
                  required
                  value={modal.kode}
                  onChange={(e) => setModal({ ...modal, kode: e.target.value })}
                  placeholder={modal.kategori === 'alatUkur' ? 'ALT-05' : 'MTD-05'}
                  className="w-full px-3 py-2 min-h-[44px] text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="master-nama"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Nama {modal.kategori === 'alatUkur' ? 'Alat Ukur' : 'Metode Ukur'}
                </label>
                <input
                  id="master-nama"
                  type="text"
                  required
                  value={modal.nama}
                  onChange={(e) => setModal({ ...modal, nama: e.target.value })}
                  placeholder={
                    modal.kategori === 'alatUkur'
                      ? 'Contoh: Total Station Leica TS07'
                      : 'Contoh: Drone Fotogrametri RTK'
                  }
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="master-keterangan"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Keterangan Teknis (Opsional)
                </label>
                <input
                  id="master-keterangan"
                  type="text"
                  value={modal.keterangan}
                  onChange={(e) =>
                    setModal({ ...modal, keterangan: e.target.value })
                  }
                  placeholder="Keterangan spesifikasi atau catatan penggunaan"
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <input
                  id="master-aktif"
                  type="checkbox"
                  checked={modal.aktif}
                  onChange={(e) =>
                    setModal({ ...modal, aktif: e.target.checked })
                  }
                  className="w-4 h-4 text-blue-800 border-slate-300 rounded focus:ring-blue-800"
                />
                <label
                  htmlFor="master-aktif"
                  className="text-sm font-medium text-slate-700"
                >
                  Aktif (tampil pada pilihan petugas ukur)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="px-4 py-2 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-master-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-6 space-y-4">
            <h3
              id="delete-master-title"
              className="text-base font-bold text-slate-900"
            >
              Hapus Master Data
            </h3>
            <p className="text-sm text-slate-600">
              Apakah Anda yakin ingin menghapus{' '}
              <span className="font-semibold text-slate-900">
                {deleteTarget.item.nama}
              </span>{' '}
              ({deleteTarget.item.kode})?
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 min-h-[44px] text-sm font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-md cursor-pointer"
              >
                {submitting ? 'Menghapus...' : 'Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
