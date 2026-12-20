import { useEffect, useId, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';

export const TECHNICAL_TERM_DEFINITIONS = {
  SPS: 'Surat Perintah Setor: tagihan biaya ukur yang harus dibayar pemohon.',
  PNBP: 'Pemasukan negara dari biaya layanan.',
  'Surat tugas': 'Surat resmi penugasan petugas ukur untuk permohonan ini.',
  'Berita acara': 'Catatan resmi hasil pengukuran di lapangan.',
  'Gambar kartir': 'Gambar hasil pengukuran bidang tanah.',
  'Block adjustment':
    'Menyelaraskan gambar dengan bidang tetangga yang sudah terdaftar.',
  Verifikasi: 'Pemeriksaan gambar oleh Kasi agar tidak menimpa bidang lain.',
  PBT: 'Peta Bidang Tanah, hasil akhir yang diterima pemohon.',
  KJSB: 'Kantor Jasa Surveyor Berlisensi, surveyor swasta pengganti jika petugas ukur BPN penuh.',
  TTE: 'Tanda tangan elektronik.',
} as const;

export type TechnicalTermKey = keyof typeof TECHNICAL_TERM_DEFINITIONS;

interface TermTooltipProps {
  term: TechnicalTermKey;
  label?: string;
  className?: string;
}

export function TermTooltip({ term, label, className }: TermTooltipProps) {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const open = hovered || pinned;
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipId = useId();
  const definition = TECHNICAL_TERM_DEFINITIONS[term];
  const displayLabel = label === undefined ? term : label;

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setPinned(false);
        setHovered(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPinned(false);
        setHovered(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <span
      ref={containerRef}
      className={`relative inline-flex items-center gap-1 align-middle ${className ?? ''}`}
    >
      {displayLabel !== '' && <span>{displayLabel}</span>}
      <span
        role="button"
        tabIndex={0}
        aria-label={`Penjelasan istilah ${term}: ${definition}`}
        aria-expanded={open}
        aria-describedby={open ? tooltipId : undefined}
        title={definition}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => {
          setHovered(false);
          setPinned(false);
        }}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setPinned((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            setPinned((prev) => !prev);
          }
        }}
        className={`inline-flex items-center justify-center w-5 h-5 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-800 cursor-help shrink-0 ${
          className
            ? 'hover:opacity-80'
            : 'text-slate-600 hover:text-blue-900 hover:bg-blue-50'
        }`}
      >
        <HelpCircle className="w-4 h-4" aria-hidden="true" />
      </span>

      {open && (
        <span
          id={tooltipId}
          role="tooltip"
          className="fixed sm:absolute z-50 left-4 right-4 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 bottom-4 sm:bottom-full sm:mb-2 sm:w-72 p-3 rounded-lg bg-slate-900 text-white text-sm font-normal leading-snug shadow-lg pointer-events-none"
        >
          <span className="font-semibold block text-blue-200 mb-0.5">{term}</span>
          <span>{definition}</span>
        </span>
      )}
    </span>
  );
}
