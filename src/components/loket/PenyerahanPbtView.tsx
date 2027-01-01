import {
  useEffect,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FileX2,
  Mail,
  MessageCircle,
  Send,
  Upload,
} from "lucide-react";
import {
  buildKutipanPbtNotificationLinks,
  isValidBhumiUrl,
} from "../../domain/akhir";
import type { LampiranBerkas, Permohonan } from "../../domain/types";
import { maskNik } from "../../domain/workflow";
import type { SerahkanKutipanPbtInput } from "../../services/dataService";
import { formatDateTimeId } from "../../utils/formatters";
import { StatusBadge } from "../StatusBadge";
import { TermTooltip } from "../TermTooltip";

interface PenyerahanPbtViewProps {
  permohonanList: Permohonan[];
  initialSelectedId?: string;
  onSerahkanPbt: (
    permohonanId: string,
    input: SerahkanKutipanPbtInput,
  ) => Promise<Permohonan>;
  onOpenDetail: (permohonanId: string) => void;
}

type PbtQueueTab = "pbt" | "ditutup" | "selesai";

export function PenyerahanPbtView({
  permohonanList,
  initialSelectedId,
  onSerahkanPbt,
  onOpenDetail,
}: PenyerahanPbtViewProps) {
  const siapPbtList = useMemo(
    () => permohonanList.filter((p) => p.status === "VERIFIKASI_LOLOS"),
    [permohonanList],
  );
  const berkasDitutupList = useMemo(
    () => permohonanList.filter((p) => p.status === "BERKAS_DITUTUP"),
    [permohonanList],
  );
  const selesaiList = useMemo(
    () => permohonanList.filter((p) => p.status === "KUTIPAN_PBT_DISERAHKAN"),
    [permohonanList],
  );

  const [tab, setTab] = useState<PbtQueueTab>(() =>
    siapPbtList.length > 0
      ? "pbt"
      : berkasDitutupList.length > 0
        ? "ditutup"
        : "selesai",
  );
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      initialSelectedId &&
      permohonanList.some((p) => p.id === initialSelectedId)
    ) {
      return initialSelectedId;
    }
    return (
      siapPbtList[0]?.id ?? berkasDitutupList[0]?.id ?? selesaiList[0]?.id ?? ""
    );
  });

  useEffect(() => {
    if (!initialSelectedId) return;
    const match = permohonanList.find((p) => p.id === initialSelectedId);
    if (!match) return;
    setSelectedId(match.id);
    if (match.status === "VERIFIKASI_LOLOS") setTab("pbt");
    else if (match.status === "BERKAS_DITUTUP") setTab("ditutup");
    else if (match.status === "KUTIPAN_PBT_DISERAHKAN") setTab("selesai");
  }, [initialSelectedId, permohonanList]);

  const activeList = useMemo(() => {
    if (tab === "pbt") return siapPbtList;
    if (tab === "ditutup") return berkasDitutupList;
    return selesaiList;
  }, [tab, siapPbtList, berkasDitutupList, selesaiList]);

  const selected = useMemo(
    () => activeList.find((p) => p.id === selectedId) ?? activeList[0] ?? null,
    [activeList, selectedId],
  );

  const [fileKutipanPbt, setFileKutipanPbt] = useState<
    LampiranBerkas | undefined
  >(undefined);
  const [linkBhumi, setLinkBhumi] = useState("");
  const [penerimaNama, setPenerimaNama] = useState("");
  const [catatan, setCatatan] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) return;
    setFileKutipanPbt(selected.penyerahanPbt?.fileKutipanPbt);
    setLinkBhumi(selected.penyerahanPbt?.linkBhumiAtrBpn ?? "");
    setPenerimaNama(
      selected.penyerahanPbt?.penerimaNama ?? selected.namaPemohon,
    );
    setCatatan("");
    setErrorMessage(null);
  }, [selected?.id, selected?.status]);

  const notificationLinks = useMemo(() => {
    if (!selected) return null;
    const jenis =
      selected.status === "BERKAS_DITUTUP" ||
      selected.penyerahanPbt?.jenisPenyerahan === "BERKAS_DITUTUP"
        ? "BERKAS_DITUTUP"
        : "KUTIPAN_PBT";
    return buildKutipanPbtNotificationLinks(selected, {
      jenisPenyerahan: jenis,
      fileNama: fileKutipanPbt?.namaFile,
      linkBhumiAtrBpn: linkBhumi,
    });
  }, [selected, fileKutipanPbt, linkBhumi]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileKutipanPbt({
      id: `doc-pbt-${Date.now()}`,
      jenis: "kutipanPbt",
      namaFile: file.name,
      ukuranByte: file.size,
      tipeMime: file.type || "application/octet-stream",
      uploadedAt: new Date().toISOString(),
    });
    e.target.value = "";
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    if (selected.status === "VERIFIKASI_LOLOS") {
      if (linkBhumi.trim() && !isValidBhumiUrl(linkBhumi)) {
        setErrorMessage(
          "Tautan Bhumi ATR/BPN harus diawali dengan https:// atau http://.",
        );
        return;
      }
      if (!fileKutipanPbt && !linkBhumi.trim()) {
        setErrorMessage(
          "Unggah file Kutipan Peta Bidang Tanah (PBT) dan/atau isi tautan Bhumi ATR/BPN.",
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const updated = await onSerahkanPbt(selected.id, {
        fileKutipanPbt,
        linkBhumiAtrBpn: linkBhumi.trim() || undefined,
        penerimaNama,
        catatan,
      });
      setSuccessMessage(
        updated.penyerahanPbt?.jenisPenyerahan === "BERKAS_DITUTUP"
          ? `Berkas ditutup ${updated.nomor} telah diserahkan kepada ${
              updated.penyerahanPbt.penerimaNama ?? updated.namaPemohon
            }.`
          : `Hasil pengukuran berkas ${updated.nomor} berhasil diserahkan kepada ${
              updated.penyerahanPbt?.penerimaNama ?? updated.namaPemohon
            }.`,
      );
      setTab("selesai");
      setSelectedId(updated.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan penyerahan berkas.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="antrean space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <h2 className="text-xl font-bold text-slate-900">
          Serahkan Hasil ke Pemohon
        </h2>
        <p className="text-sm text-slate-700 mt-1">
          Unggah kutipan <TermTooltip term="PBT" /> atau tautan peta Bhumi
          ATR/BPN untuk berkas yang sudah lolos pemeriksaan, atau serahkan
          berkas yang ditutup ke pemohon.
        </p>
      </section>

      {successMessage && (
        <div
          role="status"
          className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-950 flex items-start gap-2.5"
        >
          <CheckCircle2
            className="w-5 h-5 text-blue-800 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <span>{successMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Daftar Antrian */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-2 border-b border-slate-200 bg-slate-50 grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setTab("pbt")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                tab === "pbt"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              Siap serah ({siapPbtList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("ditutup")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                tab === "ditutup"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              Ditutup ({berkasDitutupList.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("selesai")}
              className={`px-2 py-2 min-h-[42px] text-sm font-semibold rounded-lg cursor-pointer ${
                tab === "selesai"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              Selesai ({selesaiList.length})
            </button>
          </div>

          {activeList.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-600">
              {tab === "pbt"
                ? "Belum ada tugas. Tidak ada hasil siap diserahkan saat ini."
                : tab === "ditutup"
                  ? "Belum ada tugas. Tidak ada berkas ditutup yang menunggu diambil pemohon."
                  : "Belum ada riwayat berkas yang diserahkan."}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 max-h-[580px] overflow-y-auto">
              {activeList.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id);
                    setSuccessMessage(null);
                  }}
                  className={`w-full text-left p-4 space-y-2 transition-colors cursor-pointer ${
                    item.id === selected?.id
                      ? "bg-blue-50"
                      : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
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

        {/* Panel Penyerahan */}
        <div className="lg:col-span-8">
          {!selected ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-700">
              Pilih berkas dari antrean untuk menyerahkan hasil ke pemohon.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-base font-bold text-slate-900">
                      {selected.nomor}
                    </span>
                    <StatusBadge status={selected.status} />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 mt-1">
                    {selected.namaPemohon}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    NIK:{" "}
                    <span className="font-mono">{maskNik(selected.nik)}</span> ·
                    WA: <span className="font-mono">{selected.kontakWa}</span> ·{" "}
                    {selected.kontakEmail}
                  </p>
                  <p className="text-sm text-slate-600 mt-0.5">
                    {selected.alamatLokasi}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenDetail(selected.id)}
                  className="px-4 py-2 min-h-[42px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer self-start"
                >
                  Detail Berkas
                </button>
              </div>

              {selected.status === "KUTIPAN_PBT_DISERAHKAN" ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2 text-sm text-emerald-950">
                    <div className="flex items-center gap-2 font-bold">
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-700"
                        aria-hidden="true"
                      />
                      <span>
                        {selected.penyerahanPbt?.jenisPenyerahan ===
                        "BERKAS_DITUTUP"
                          ? "Berkas Ditutup Telah Diserahkan ke Pemohon"
                          : "Kutipan Peta Bidang Tanah (PBT) Telah Diserahkan"}
                      </span>
                    </div>

                    {selected.penyerahanPbt && (
                      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2">
                        <div>
                          <dt className="text-slate-600">Penerima</dt>
                          <dd className="font-semibold text-slate-900 mt-0.5">
                            {selected.penyerahanPbt.penerimaNama ??
                              selected.namaPemohon}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-600">Waktu penyerahan</dt>
                          <dd className="font-mono text-slate-900 mt-0.5">
                            {formatDateTimeId(
                              selected.penyerahanPbt.diserahkanAt,
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-blue-800">Petugas Loket</dt>
                          <dd className="text-slate-900 mt-0.5">
                            {selected.penyerahanPbt.diserahkanOlehNama}
                          </dd>
                        </div>
                        {selected.penyerahanPbt.fileKutipanPbt && (
                          <div>
                            <dt className="text-blue-800">File Kutipan PBT</dt>
                            <dd className="font-semibold text-slate-900 mt-0.5 break-all">
                              {selected.penyerahanPbt.fileKutipanPbt.namaFile}
                            </dd>
                          </div>
                        )}
                        {selected.penyerahanPbt.linkBhumiAtrBpn && (
                          <div className="sm:col-span-2">
                            <dt className="text-blue-800">
                              Tautan Bhumi ATR/BPN
                            </dt>
                            <dd className="mt-0.5">
                              <a
                                href={selected.penyerahanPbt.linkBhumiAtrBpn}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-mono text-blue-900 underline break-all"
                              >
                                <ExternalLink
                                  className="w-3.5 h-3.5 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  {selected.penyerahanPbt.linkBhumiAtrBpn}
                                </span>
                              </a>
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </div>

                  {notificationLinks && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={notificationLinks.waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg"
                      >
                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                        <span>Kirim Ulang via WhatsApp</span>
                      </a>
                      <a
                        href={notificationLinks.mailtoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        <span>Kirim via Email</span>
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                  {errorMessage && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2"
                    >
                      <AlertCircle
                        className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {selected.status === "BERKAS_DITUTUP" ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-2 text-sm">
                      <div className="flex items-center gap-2 text-base font-bold text-slate-900">
                        <FileX2
                          className="w-5 h-5 text-slate-700"
                          aria-hidden="true"
                        />
                        <span>Berkas Ditutup Siap Diserahkan ke Pemohon</span>
                      </div>
                      {selected.penutupanBerkas ? (
                        <>
                          <p>
                            <strong>
                              Nomor <TermTooltip term="Berita acara" />{" "}
                              Penutupan:
                            </strong>{" "}
                            <span className="font-mono">
                              {selected.penutupanBerkas.nomorBeritaAcara}
                            </span>{" "}
                            ({selected.penutupanBerkas.tanggalPenutupan})
                          </p>
                          <p>
                            <strong>Alasan:</strong>{" "}
                            {selected.penutupanBerkas.alasan}
                          </p>
                          {selected.penutupanBerkas.catatan && (
                            <p>
                              <strong>Catatan Kasi:</strong>{" "}
                              {selected.penutupanBerkas.catatan}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-slate-700">
                          Berkas telah ditutup oleh Kasi Survei &amp; Pemetaan
                          dan siap diserahkan kembali kepada pemohon di Loket.
                        </p>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Upload Kutipan PBT + Link Bhumi */}
                      <div className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <p className="text-sm font-bold text-slate-900">
                          1. Unggah Kutipan <TermTooltip term="PBT" /> (Gambar
                          Peta Bidang)
                        </p>
                        <p className="text-sm text-slate-600">
                          Unggah file gambar peta (PDF/gambar) dan/atau isi
                          tautan Bhumi ATR/BPN di bawah.
                        </p>
                        <div className="flex flex-wrap items-center gap-3 pt-1">
                          <label
                            htmlFor="loket-kutipan-pbt"
                            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg cursor-pointer"
                          >
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {fileKutipanPbt
                                ? "Ganti File Kutipan PBT"
                                : "Pilih File Kutipan PBT"}
                            </span>
                          </label>
                          <input
                            id="loket-kutipan-pbt"
                            type="file"
                            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/*"
                            onChange={handleFileChange}
                            className="sr-only"
                          />
                          <span className="text-sm text-slate-600 break-all">
                            {fileKutipanPbt
                              ? `Terlampir: ${fileKutipanPbt.namaFile}`
                              : "Belum ada file peta."}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="loket-bhumi-url"
                          className="block text-sm font-medium text-slate-800 mb-1.5"
                        >
                          2. Tautan Bhumi ATR/BPN (Opsional jika file sudah
                          diunggah)
                        </label>
                        <input
                          id="loket-bhumi-url"
                          type="url"
                          value={linkBhumi}
                          onChange={(e) => setLinkBhumi(e.target.value)}
                          placeholder="https://bhumi.atrbpn.go.id/peta?..."
                          className="w-full px-3 py-2.5 min-h-[44px] text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                        />
                      </div>
                    </>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="pbt-penerima"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Nama Penerima di Loket
                      </label>
                      <input
                        id="pbt-penerima"
                        type="text"
                        value={penerimaNama}
                        onChange={(e) => setPenerimaNama(e.target.value)}
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="pbt-catatan"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Catatan Penyerahan (Opsional)
                      </label>
                      <input
                        id="pbt-catatan"
                        type="text"
                        value={catatan}
                        onChange={(e) => setCatatan(e.target.value)}
                        placeholder="Nomor arsip loket atau keterangan penerima..."
                        className="w-full px-3 py-2.5 min-h-[44px] text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-800"
                      />
                    </div>
                  </div>

                  {/* Tombol Kirim Notifikasi WA / Email */}
                  {notificationLinks && (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <p className="text-sm font-bold text-slate-800">
                        Kirim Pemberitahuan ke Pemohon
                      </p>
                      <div className="flex flex-wrap gap-2.5">
                        <a
                          href={notificationLinks.waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-white hover:bg-blue-50 text-blue-900 border border-blue-300 text-sm font-semibold rounded-lg"
                        >
                          <MessageCircle
                            className="w-4 h-4 text-blue-800"
                            aria-hidden="true"
                          />
                          <span>Kirim via WhatsApp</span>
                        </a>
                        <a
                          href={notificationLinks.mailtoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-sm font-semibold rounded-lg"
                        >
                          <Mail className="w-4 h-4" aria-hidden="true" />
                          <span>Kirim via Email</span>
                        </a>
                      </div>
                      <pre className="text-sm text-slate-700 whitespace-pre-wrap font-sans bg-white border border-slate-200 rounded-lg p-3">
                        {notificationLinks.pesanTemplate}
                      </pre>
                    </div>
                  )}

                  <div className="flex flex-wrap justify-end pt-1">
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold rounded-lg cursor-pointer"
                    >
                      {selected.status === "BERKAS_DITUTUP" ? (
                        <Send className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <FileCheck2 className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {submitting
                          ? "Menyimpan Penyerahan..."
                          : "Serahkan hasil ke pemohon"}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
