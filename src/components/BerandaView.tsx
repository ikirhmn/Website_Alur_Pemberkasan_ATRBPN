import { ArrowRight } from 'lucide-react';
import type { Permohonan, PublicUser } from '../domain/types';
import {
  ROLE_LABELS,
  getAllowedTransitionsForRole,
  maskNik,
} from '../domain/workflow';
import { formatDateTimeId } from '../utils/formatters';
import { StatusIndicator } from './StatusIndicator';

interface BerandaViewProps {
  user: PublicUser;
  permohonanList: Permohonan[];
  onOpenPermohonan: (id: string) => void;
  onNavigateList: () => void;
  onNavigateUsers?: () => void;
}

export function BerandaView({
  user,
  permohonanList,
  onOpenPermohonan,
  onNavigateList,
  onNavigateUsers,
}: BerandaViewProps) {
  const perluTindakan = permohonanList.filter(
    (p) => getAllowedTransitionsForRole(p, user).length > 0
  );
  const prosesLapangan = permohonanList.filter((p) =>
    [
      'SURAT_TUGAS_TERBIT',
      'PENGUKURAN_BERHASIL',
      'PENGUKURAN_GAGAL',
      'PENGOLAHAN_DATA',
      'VERIFIKASI_GAGAL',
    ].includes(p.status)
  );
  const selesai = permohonanList.filter((p) =>
    ['VERIFIKASI_LOLOS', 'BERKAS_DITUTUP', 'KUTIPAN_PBT_DISERAHKAN'].includes(
      p.status
    )
  );

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {ROLE_LABELS[user.role]}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
              Selamat datang, {user.nama}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Ringkasan permohonan pengukuran kadastral yang berada dalam
              kewenangan Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {user.role === 'ADMIN' && onNavigateUsers && (
              <button
                type="button"
                onClick={onNavigateUsers}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Kelola Pengguna</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onNavigateList}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Lihat Semua Permohonan</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Strip Metrik Ringkasan */}
      <section
        aria-label="Ringkasan statistik permohonan"
        className="grid grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Dalam Akses
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {permohonanList.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Berkas permohonan</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">
            Perlu Tindakan Anda
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-2">
            {perluTindakan.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Siap diproses lanjut</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">
            Lapangan &amp; Pengolahan
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {prosesLapangan.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Sedang diukur / diolah</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500">
            Lolos / Siap Serah
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-2">
            {selesai.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Verifikasi akhir &amp; PBT</p>
        </div>
      </section>

      {/* Daftar Prioritas */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {user.role === 'ADMIN'
                ? 'Pembaruan Permohonan Terbaru'
                : 'Antrean Perlu Tindakan'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {user.role === 'ADMIN'
                ? 'Ringkasan berkas terkini lintas tahapan layanan.'
                : 'Permohonan yang menunggu pembaruan status dari peran Anda.'}
            </p>
          </div>
        </div>

        {(user.role === 'ADMIN' ? permohonanList.slice(0, 5) : perluTindakan)
          .length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              Tidak ada antrean yang menunggu tindakan langsung saat ini.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Anda tetap dapat memantau seluruh berkas pada menu Daftar Permohonan.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {(user.role === 'ADMIN'
              ? permohonanList.slice(0, 5)
              : perluTindakan
            ).map((item) => (
              <div
                key={item.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                      {item.nomor}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-sm font-medium text-slate-800">
                      {item.namaPemohon}
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      NIK {maskNik(item.nik)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 truncate">
                    {item.alamatLokasi}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5">
                    <StatusIndicator status={item.status} />
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      Jadwal: {formatDateTimeId(item.jadwal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPermohonan(item.id)}
                  aria-label={`Buka detail ${item.nomor}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <span>Proses Berkas</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
