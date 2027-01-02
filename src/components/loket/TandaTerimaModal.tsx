import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Printer, X } from "lucide-react";
import QRCode from "qrcode";
import { buildPublicTrackingUrl } from "../../domain/lacakPublik";
import { calculateSpsDates, formatRupiah } from "../../domain/loket";
import type { Permohonan, PublicUser } from "../../domain/types";
import { formatKoordinat, maskNik } from "../../domain/workflow";
import { AtrBpnLogo } from "../AtrBpnLogo";

interface TandaTerimaModalProps {
  permohonan: Permohonan;
  petugas?: PublicUser | null;
  onClose: () => void;
}

function formatDateTimeId(iso: string | null): string {
  if (!iso) return "Belum ditetapkan";
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Makassar",
  }).format(new Date(iso));
}

export function TandaTerimaModal({
  permohonan,
  petugas,
  onClose,
}: TandaTerimaModalProps) {
  const trackingUrl = useMemo(
    () => buildPublicTrackingUrl(permohonan.nomor),
    [permohonan.nomor],
  );
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState(false);

  useEffect(() => {
    let active = true;
    setQrError(false);
    QRCode.toDataURL(trackingUrl, {
      width: 160,
      margin: 1,
      errorCorrectionLevel: "M",
      color: {
        dark: "#0f172a",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrError(true);
      });
    return () => {
      active = false;
    };
  }, [trackingUrl]);

  const spsDates =
    permohonan.jadwal && permohonan.jenisPetugas !== "KJSB"
      ? permohonan.sps
        ? {
            tenggatBayar: permohonan.sps.tenggatBayar,
            tanggalPemberitahuan: permohonan.sps.tanggalPemberitahuan,
          }
        : calculateSpsDates(permohonan.jadwal)
      : null;

  function handlePrint() {
    document.body.classList.add("printing-tanda-terima");
    const cleanup = () => {
      document.body.classList.remove("printing-tanda-terima");
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    window.print();
    setTimeout(cleanup, 1000);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tanda-terima-title"
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-300 rounded-lg max-w-2xl w-full shadow-lg overflow-hidden my-auto">
        {/* Toolbar non-cetak */}
        <div className="no-print px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold text-slate-800">
            Pratinjau Cetak Tanda Terima Berkas
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup jendela tanda terima"
              className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-sm font-medium rounded-md cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Tutup</span>
            </button>
          </div>
        </div>

        {/* Dokumen Resmi Tercetak */}
        <div
          id="tanda-terima-printable"
          className="p-6 sm:p-8 space-y-6 bg-white"
        >
          <header className="border-b-2 border-slate-900 pb-4 flex items-center gap-4">
            <AtrBpnLogo className="w-14 h-14 sm:w-16 sm:h-16" />
            <div className="flex-1 text-center space-y-1 pr-0 sm:pr-14">
              <p className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-slate-700">
                Kementerian Agraria dan Tata Ruang / Badan Pertanahan Nasional
              </p>
              <h2
                id="tanda-terima-title"
                className="text-base sm:text-lg font-bold text-slate-900 uppercase"
              >
                Tanda Terima Berkas Layanan Pengukuran Terjadwal
              </h2>
              <p className="text-sm font-mono text-slate-700 tabular-nums">
                Nomor Permohonan: {permohonan.nomor}
              </p>
            </div>
          </header>

          <section className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <p className="text-sm text-slate-500">Nama Pemohon</p>
              <p className="font-semibold text-slate-900">
                {permohonan.namaPemohon}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">NIK (Disamarkan)</p>
              <p className="font-mono font-medium text-slate-900 tabular-nums">
                {maskNik(permohonan.nik)}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Kontak Pemohon</p>
              <p className="font-mono text-sm text-slate-800 tabular-nums">
                WA {permohonan.kontakWa} · {permohonan.kontakEmail}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Koordinat Lokasi</p>
              <p className="font-mono text-sm text-slate-800 tabular-nums">
                {formatKoordinat(permohonan.koordinat)}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm text-slate-500">Lokasi Bidang Tanah</p>
              <p className="text-slate-900">{permohonan.alamatLokasi}</p>
            </div>
          </section>

          <section className="border border-slate-300 rounded-md p-4 bg-slate-50/60 space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              Jadwal Pengukuran & Pembayaran SPS
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div>
                <p className="text-sm text-slate-500">
                  Jadwal Pengukuran Lapangan
                </p>
                <p className="font-semibold text-slate-900">
                  {formatDateTimeId(permohonan.jadwal)} WITA
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Petugas Pelaksana</p>
                <p className="font-semibold text-slate-900">
                  {permohonan.jenisPetugas ?? "-"}
                  {petugas ? ` — ${petugas.nama}` : ""}
                </p>
              </div>

              {permohonan.jenisPetugas === "KJSB" ? (
                <div className="sm:col-span-2">
                  <p className="text-sm text-slate-500">
                    Ketentuan Pembayaran SPS
                  </p>
                  <p className="text-sm text-slate-800">
                    Menggunakan petugas KJSB: SPS BPN tidak diterbitkan.
                    Pembayaran biaya pengukuran mengikuti mekanisme KJSB.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-sm text-slate-500">
                      Jadwal Pemberitahuan SPS (H-7)
                    </p>
                    <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {spsDates
                        ? formatDateTimeId(spsDates.tanggalPemberitahuan)
                        : "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">
                      Batas Akhir Pembayaran SPS (H-1)
                    </p>
                    <p className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                      {spsDates ? formatDateTimeId(spsDates.tenggatBayar) : "-"}{" "}
                      WITA
                    </p>
                  </div>
                  {permohonan.sps && (
                    <div className="sm:col-span-2 pt-2 border-t border-slate-200 flex flex-wrap justify-between gap-2 text-sm">
                      <span>
                        Nomor SPS:{" "}
                        <strong className="font-mono">
                          {permohonan.sps.nomorSps}
                        </strong>
                      </span>
                      <span>
                        Nominal PNBP:{" "}
                        <strong className="font-mono tabular-nums">
                          {formatRupiah(permohonan.sps.nominal)}
                        </strong>
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          <footer className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-5 text-sm text-slate-600">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="shrink-0 flex flex-col items-center gap-1">
                <div className="w-24 h-24 rounded-lg border border-slate-300 bg-white p-1 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Code pelacakan berkas ${permohonan.nomor}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-slate-500 text-center leading-tight">
                      {qrError ? "QR gagal dimuat" : "Memuat QR..."}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold text-slate-700 text-center">
                  Pindai cek status
                </span>
              </div>

              <div className="space-y-1.5 min-w-0">
                <p className="leading-relaxed">
                  Pindai QR Code di samping atau kunjungi halaman{" "}
                  <strong className="text-slate-900">Cek Status Berkas</strong>{" "}
                  dengan nomor{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {permohonan.nomor}
                  </span>
                  .
                </p>
                <p className="text-xs leading-relaxed text-slate-600">
                  Catatan: Apabila SPS tidak dibayar hingga batas waktu H-1
                  sebelum jadwal ukur, permohonan dibatalkan otomatis sesuai
                  ketentuan pelayanan.
                </p>
                <a
                  href={`#/lacak-publik?nomor=${encodeURIComponent(permohonan.nomor)}`}
                  onClick={onClose}
                  className="no-print inline-flex items-center gap-1 text-xs font-semibold text-blue-800 hover:text-blue-950 underline"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Buka halaman Lacak Publik</span>
                </a>
              </div>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <p className="font-medium text-slate-700">
                Dicetak oleh Loket BPN
              </p>
              <p className="font-mono tabular-nums mt-1">
                {new Intl.DateTimeFormat("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: false,
                  timeZone: "Asia/Makassar",
                }).format(new Date())}{" "}
                WITA
              </p>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
