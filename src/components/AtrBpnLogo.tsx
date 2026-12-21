interface AtrBpnLogoProps {
  className?: string;
  onDark?: boolean;
  alt?: string;
}

/**
 * Logo resmi Kementerian Agraria dan Tata Ruang / Badan Pertanahan Nasional.
 * Menggunakan latar putih bulat halus saat dipasang di atas permukaan gelap
 * agar tulisan melingkar berwarna hitam tetap terbaca jelas.
 */
export function AtrBpnLogo({
  className = 'w-10 h-10',
  onDark = false,
  alt = 'Logo Kementerian ATR / BPN',
}: AtrBpnLogoProps) {
  return (
    <div
      className={`shrink-0 inline-flex items-center justify-center overflow-hidden ${
        onDark
          ? 'bg-white rounded-full p-0.5 ring-1 ring-white/30 shadow-xs'
          : ''
      } ${className}`}
    >
      <img
        src="/assets/aistudio/Logo_BPN-KemenATR__2017__e3dae7c7.png"
        alt={alt}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
