import { useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { ROLE_PLAIN_LABELS } from "../domain/statusDisplay";
import {
  USER_ROLES,
  type MasterDataStore,
  type PublicUser,
  type UserRole,
} from "../domain/types";
import type {
  CreateMasterDataInput,
  CreateUserInput,
  MasterDataKategori,
  UpdateMasterDataInput,
  UpdateUserInput,
} from "../services/dataService";
import { formatDateShortId } from "../utils/formatters";
import { AdminMasterDataPanel } from "./AdminMasterDataPanel";

interface AdminUsersViewProps {
  currentUser: PublicUser;
  users: PublicUser[];
  masterData: MasterDataStore;
  loading: boolean;
  onCreateUser: (input: CreateUserInput) => Promise<void>;
  onUpdateUser: (userId: string, input: UpdateUserInput) => Promise<void>;
  onDeleteUser: (userId: string) => Promise<void>;
  onCreateMasterItem: (
    kategori: MasterDataKategori,
    input: CreateMasterDataInput,
  ) => Promise<void>;
  onUpdateMasterItem: (
    kategori: MasterDataKategori,
    itemId: string,
    input: UpdateMasterDataInput,
  ) => Promise<void>;
  onDeleteMasterItem: (
    kategori: MasterDataKategori,
    itemId: string,
  ) => Promise<void>;
}

interface UserFormState {
  mode: "create" | "edit";
  userId?: string;
  nama: string;
  email: string;
  password: string;
  role: UserRole;
  aktif: boolean;
}

export function AdminUsersView({
  currentUser,
  users,
  masterData,
  loading,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onCreateMasterItem,
  onUpdateMasterItem,
  onDeleteMasterItem,
}: AdminUsersViewProps) {
  const [activeTab, setActiveTab] = useState<"pengguna" | "master">("pengguna");
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<UserRole | "SEMUA">("SEMUA");
  const [formModal, setFormModal] = useState<UserFormState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PublicUser | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "SEMUA" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.nama.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter]);

  function openCreateModal() {
    setFormError(null);
    setFormModal({
      mode: "create",
      nama: "",
      email: "",
      password: "",
      role: "LOKET",
      aktif: true,
    });
  }

  function openEditModal(target: PublicUser) {
    setFormError(null);
    setFormModal({
      mode: "edit",
      userId: target.id,
      nama: target.nama,
      email: target.email,
      password: "",
      role: target.role,
      aktif: target.aktif,
    });
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (!formModal) return;

    setFormError(null);
    setSubmitting(true);
    try {
      if (formModal.mode === "create") {
        await onCreateUser({
          nama: formModal.nama,
          email: formModal.email,
          password: formModal.password,
          role: formModal.role,
          aktif: formModal.aktif,
        });
        setBannerMsg({
          type: "success",
          text: `Pengguna ${formModal.nama.trim()} berhasil ditambahkan.`,
        });
      } else if (formModal.userId) {
        await onUpdateUser(formModal.userId, {
          nama: formModal.nama,
          email: formModal.email,
          password: formModal.password || undefined,
          role: formModal.role,
          aktif: formModal.aktif,
        });
        setBannerMsg({
          type: "success",
          text: `Data pengguna ${formModal.nama.trim()} berhasil diperbarui.`,
        });
      }
      setFormModal(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal menyimpan data pengguna.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleAktif(target: PublicUser) {
    setBannerMsg(null);
    try {
      await onUpdateUser(target.id, { aktif: !target.aktif });
      setBannerMsg({
        type: "success",
        text: `Status pengguna ${target.nama} diubah menjadi ${
          !target.aktif ? "Aktif" : "Nonaktif"
        }.`,
      });
    } catch (err) {
      setBannerMsg({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Gagal memperbarui status pengguna.",
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await onDeleteUser(deleteTarget.id);
      setBannerMsg({
        type: "success",
        text: `Pengguna ${deleteTarget.nama} telah dihapus.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      setBannerMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Gagal menghapus pengguna.",
      });
      setDeleteTarget(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="admin space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Administrasi Sistem & Master Data
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Kelola akun pengguna dashboard serta master data alat ukur dan
            metode ukur lapangan.
          </p>
        </div>

        {activeTab === "pengguna" && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Tambah Pengguna</span>
          </button>
        )}
      </div>

      {/* Segmented Tabs Admin */}
      <div
        role="tablist"
        aria-label="Bagian halaman Admin"
        className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "pengguna"}
          onClick={() => setActiveTab("pengguna")}
          className={`px-4 py-2 min-h-[40px] text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "pengguna"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-700 hover:text-slate-900"
          }`}
        >
          Pengguna &amp; Peran ({users.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "master"}
          onClick={() => setActiveTab("master")}
          className={`px-4 py-2 min-h-[40px] text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
            activeTab === "master"
              ? "bg-white text-slate-900 shadow-sm"
              : "text-slate-700 hover:text-slate-900"
          }`}
        >
          Daftar Alat &amp; Metode Ukur (
          {masterData.alatUkur.length + masterData.metodeUkur.length})
        </button>
      </div>

      {activeTab === "master" ? (
        <AdminMasterDataPanel
          masterData={masterData}
          onCreateItem={onCreateMasterItem}
          onUpdateItem={onUpdateMasterItem}
          onDeleteItem={onDeleteMasterItem}
        />
      ) : (
        <>
          {bannerMsg && (
            <div
              role={bannerMsg.type === "error" ? "alert" : "status"}
              className={`p-3.5 rounded-xl border text-sm flex items-center justify-between gap-3 ${
                bannerMsg.type === "error"
                  ? "bg-red-50 border-red-200 text-red-900"
                  : "bg-blue-50 border-blue-200 text-blue-950"
              }`}
            >
              <div className="flex items-center gap-2">
                {bannerMsg.type === "error" ? (
                  <AlertCircle
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <CheckCircle2
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{bannerMsg.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                aria-label="Tutup notifikasi"
                className="text-sm font-medium underline shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {/* Filter & Pencarian */}
          <section className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-7">
              <label
                htmlFor="cari-user"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Cari Nama atau Email
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="cari-user"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama staf atau alamat email..."
                  className="w-full pl-9 pr-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
                />
              </div>
            </div>

            <div className="sm:col-span-5">
              <label
                htmlFor="filter-role"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Filter Peran
              </label>
              <select
                id="filter-role"
                value={roleFilter}
                onChange={(e) =>
                  setRoleFilter(e.target.value as UserRole | "SEMUA")
                }
                className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800 focus:border-blue-800"
              >
                <option value="SEMUA">Semua Peran</option>
                {USER_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_PLAIN_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </section>

          {loading ? (
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <div className="h-10 bg-slate-100 rounded" />
              <div className="h-10 bg-slate-100 rounded" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                Tidak ada pengguna yang sesuai dengan pencarian.
              </p>
            </div>
          ) : (
            <>
              {/* Tabel Desktop */}
              <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 whitespace-nowrap">
                        <th scope="col" className="py-3.5 px-4">
                          Nama Lengkap
                        </th>
                        <th scope="col" className="py-3.5 px-4">
                          Email
                        </th>
                        <th scope="col" className="py-3.5 px-4">
                          Peran
                        </th>
                        <th scope="col" className="py-3.5 px-4">
                          Status Akun
                        </th>
                        <th scope="col" className="py-3.5 px-4">
                          Terdaftar
                        </th>
                        <th scope="col" className="py-3.5 px-4 text-right">
                          Tindakan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-sm">
                      {filteredUsers.map((u) => {
                        const isSelf = u.id === currentUser.id;
                        return (
                          <tr key={u.id} className="hover:bg-slate-50">
                            <td className="py-3.5 px-4 font-semibold text-slate-900">
                              {u.nama}
                              {isSelf && (
                                <span className="ml-2 text-sm font-normal text-slate-600">
                                  (Anda)
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 font-mono text-sm text-slate-700 whitespace-nowrap">
                              {u.email}
                            </td>
                            <td className="py-3.5 px-4 text-slate-800">
                              {ROLE_PLAIN_LABELS[u.role]}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`text-sm font-semibold ${
                                  u.aktif ? "text-emerald-700" : "text-red-700"
                                }`}
                              >
                                {u.aktif ? "Aktif" : "Nonaktif"}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-sm text-slate-600 tabular-nums whitespace-nowrap">
                              {formatDateShortId(u.createdAt)}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                aria-label={`Ubah pengguna ${u.nama}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                              >
                                <Pencil
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ubah</span>
                              </button>

                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => handleToggleAktif(u)}
                                aria-label={`${u.aktif ? "Nonaktifkan" : "Aktifkan"} pengguna ${u.nama}`}
                                className="inline-flex items-center px-3 py-1.5 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                              >
                                {u.aktif ? "Nonaktifkan" : "Aktifkan"}
                              </button>

                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setDeleteTarget(u)}
                                aria-label={`Hapus pengguna ${u.nama}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[44px] text-sm font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed rounded-lg cursor-pointer"
                              >
                                <Trash2
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Hapus</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Kartu Mobile */}
              <div className="md:hidden space-y-3">
                {filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <article
                      key={u.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            {u.nama}
                          </p>
                          <p className="font-mono text-sm text-slate-600 mt-0.5">
                            {u.email}
                          </p>
                        </div>
                        <span
                          className={`text-sm font-semibold ${
                            u.aktif ? "text-emerald-700" : "text-red-700"
                          }`}
                        >
                          {u.aktif ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>

                      <p className="text-sm text-slate-700">
                        {ROLE_PLAIN_LABELS[u.role]}
                      </p>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                        <button
                          type="button"
                          onClick={() => openEditModal(u)}
                          aria-label={`Ubah pengguna ${u.nama}`}
                          className="flex-1 min-h-[44px] text-sm font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleAktif(u)}
                          aria-label={`${u.aktif ? "Nonaktifkan" : "Aktifkan"} pengguna ${u.nama}`}
                          className="flex-1 min-h-[44px] text-sm font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-lg disabled:opacity-40"
                        >
                          {u.aktif ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => setDeleteTarget(u)}
                          aria-label={`Hapus pengguna ${u.nama}`}
                          className="min-h-[44px] px-3 text-sm font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg disabled:opacity-40"
                        >
                          Hapus
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      {/* Modal Tambah / Ubah Pengguna */}
      {formModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="user-modal-title"
                className="text-lg font-bold text-slate-900"
              >
                {formModal.mode === "create"
                  ? "Tambah Pengguna Baru"
                  : "Ubah Data Pengguna"}
              </h3>
              <button
                type="button"
                onClick={() => setFormModal(null)}
                aria-label="Tutup modal pengguna"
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

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="user-nama"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="user-nama"
                  type="text"
                  required
                  value={formModal.nama}
                  onChange={(e) =>
                    setFormModal({ ...formModal, nama: e.target.value })
                  }
                  placeholder="Contoh: Andi Wijaya, S.T."
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="user-email"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Alamat Email
                </label>
                <input
                  id="user-email"
                  type="email"
                  required
                  value={formModal.email}
                  onChange={(e) =>
                    setFormModal({ ...formModal, email: e.target.value })
                  }
                  placeholder="nama@bpn.go.id"
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="user-password"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  {formModal.mode === "create"
                    ? "Kata Sandi"
                    : "Kata Sandi Baru (Kosongkan jika tidak diubah)"}
                </label>
                <input
                  id="user-password"
                  type="password"
                  required={formModal.mode === "create"}
                  value={formModal.password}
                  onChange={(e) =>
                    setFormModal({ ...formModal, password: e.target.value })
                  }
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                />
              </div>

              <div>
                <label
                  htmlFor="user-role"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Peran Pengguna
                </label>
                <select
                  id="user-role"
                  value={formModal.role}
                  onChange={(e) =>
                    setFormModal({
                      ...formModal,
                      role: e.target.value as UserRole,
                    })
                  }
                  className="w-full px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-800"
                >
                  {USER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_PLAIN_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2.5 pt-1">
                <input
                  id="user-aktif"
                  type="checkbox"
                  checked={formModal.aktif}
                  onChange={(e) =>
                    setFormModal({ ...formModal, aktif: e.target.checked })
                  }
                  className="w-4 h-4 text-blue-800 border-slate-300 rounded focus:ring-blue-800"
                />
                <label
                  htmlFor="user-aktif"
                  className="text-sm font-medium text-slate-700"
                >
                  Akun berstatus aktif (dapat login)
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setFormModal(null)}
                  className="px-4 py-2 min-h-[44px] text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 min-h-[44px] text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {submitting ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-sm p-6 space-y-4">
            <h3
              id="delete-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Hapus Pengguna
            </h3>
            <p className="text-sm text-slate-600">
              Apakah Anda yakin ingin menghapus akun{" "}
              <span className="font-semibold text-slate-900">
                {deleteTarget.nama}
              </span>{" "}
              ({deleteTarget.email})?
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
                {submitting ? "Menghapus..." : "Hapus Akun"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
