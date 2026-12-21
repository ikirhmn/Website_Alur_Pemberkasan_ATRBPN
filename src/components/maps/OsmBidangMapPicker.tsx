import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  Loader2,
  LocateFixed,
} from 'lucide-react';
import { buildMapUrl } from '../../domain/lapangan';
import type { Koordinat } from '../../domain/types';
import {
  DEFAULT_BANDUNG_CENTER,
  PIN_STYLE_BY_COLOR,
  createBaseLayers,
  createPinIcon,
  formatKoordinatInputValue,
  isValidKoordinat,
} from './leafletHelpers';

interface OsmBidangMapPickerProps {
  koordinat: Koordinat | null;
  shareLocationUrl?: string;
  onChangeKoordinat: (koordinat: Koordinat) => void;
}

interface GpsFeedback {
  tone: 'success' | 'error';
  text: string;
}

export function OsmBidangMapPicker({
  koordinat,
  shareLocationUrl,
  onChangeKoordinat,
}: OsmBidangMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChangeKoordinat);
  onChangeRef.current = onChangeKoordinat;

  const [locating, setLocating] = useState(false);
  const [gpsFeedback, setGpsFeedback] = useState<GpsFeedback | null>(null);

  const validPin = isValidKoordinat(koordinat) ? koordinat : null;
  const pinLat = validPin?.lat ?? null;
  const pinLng = validPin?.lng ?? null;
  const externalMapUrl = validPin
    ? buildMapUrl(validPin, shareLocationUrl)
    : undefined;

  function placeOrMoveMarker(map: L.Map, next: Koordinat) {
    const icon = createPinIcon(
      PIN_STYLE_BY_COLOR.blue.fill,
      PIN_STYLE_BY_COLOR.blue.border,
      true
    );
    if (!markerRef.current) {
      const marker = L.marker([next.lat, next.lng], {
        icon,
        draggable: true,
        title: 'Titik lokasi bidang tanah — geser untuk menyesuaikan',
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const rounded: Koordinat = {
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
        };
        setGpsFeedback({
          tone: 'success',
          text: `Pin berhasil digeser ke ${formatKoordinatInputValue(rounded)}.`,
        });
        onChangeRef.current(rounded);
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([next.lat, next.lng]);
    }
  }

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const initialCenter =
      pinLat !== null && pinLng !== null
        ? { lat: pinLat, lng: pinLng }
        : DEFAULT_BANDUNG_CENTER;
    const initialZoom = pinLat !== null && pinLng !== null ? 16 : 12;

    const { street, satellite } = createBaseLayers();
    const map = L.map(el, {
      center: [initialCenter.lat, initialCenter.lng],
      zoom: initialZoom,
      layers: [street],
      zoomControl: true,
    });

    L.control
      .layers(
        {
          'Peta Jalan': street,
          'Citra Satelit': satellite,
        },
        undefined,
        { position: 'topright' }
      )
      .addTo(map);

    map.on('click', (event: L.LeafletMouseEvent) => {
      const next: Koordinat = {
        lat: Number(event.latlng.lat.toFixed(6)),
        lng: Number(event.latlng.lng.toFixed(6)),
      };
      placeOrMoveMarker(map, next);
      setGpsFeedback({
        tone: 'success',
        text: `Titik pin dipindahkan ke ${formatKoordinatInputValue(next)}.`,
      });
      onChangeRef.current(next);
    });

    mapRef.current = map;

    if (pinLat !== null && pinLng !== null) {
      placeOrMoveMarker(map, { lat: pinLat, lng: pinLng });
    }

    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    resizeObserver?.observe(el);

    return () => {
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      markerRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, []);

  // Sinkronisasi marker saat koordinat diubah lewat input teks atau GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pinLat === null || pinLng === null) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    placeOrMoveMarker(map, { lat: pinLat, lng: pinLng });
  }, [pinLat, pinLng]);

  function handleFocusPin() {
    const map = mapRef.current;
    if (!map || pinLat === null || pinLng === null) return;
    map.setView([pinLat, pinLng], Math.max(map.getZoom(), 16), {
      animate: true,
    });
  }

  function handleGetGpsLocation() {
    setGpsFeedback(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsFeedback({
        tone: 'error',
        text: 'Perangkat atau browser ini tidak mendukung pengambilan lokasi GPS. Silakan klik titik pada peta atau ketik koordinat.',
      });
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const next: Koordinat = {
          lat: Number(position.coords.latitude.toFixed(6)),
          lng: Number(position.coords.longitude.toFixed(6)),
        };
        const accuracy = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : null;

        setGpsFeedback({
          tone: 'success',
          text: accuracy
            ? `Lokasi GPS berhasil diambil (akurasi sekitar ±${accuracy} meter). Geser pin jika perlu penyesuaian.`
            : 'Lokasi GPS berhasil diambil. Geser pin jika perlu penyesuaian.',
        });

        onChangeRef.current(next);
        if (mapRef.current) {
          placeOrMoveMarker(mapRef.current, next);
          mapRef.current.setView([next.lat, next.lng], 17, { animate: true });
        }
      },
      (err) => {
        setLocating(false);
        let text =
          'Tidak dapat memperoleh lokasi GPS saat ini. Silakan klik titik pada peta atau ketik koordinat manual.';
        if (err.code === err.PERMISSION_DENIED) {
          text =
            'Izin lokasi ditolak oleh browser. Aktifkan izin lokasi pada pengaturan browser Anda atau pilih titik langsung pada peta.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          text =
            'Sinyal lokasi perangkat belum tersedia. Pastikan GPS aktif atau pilih titik secara manual pada peta.';
        } else if (err.code === err.TIMEOUT) {
          text =
            'Waktu pencarian sinyal GPS habis. Coba lagi di area terbuka atau klik titik pada peta.';
        }
        setGpsFeedback({ tone: 'error', text });
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  }

  return (
    <div className="space-y-3">
      {/* Bar Tombol GPS & Kontrol Pin */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleGetGpsLocation}
          disabled={locating}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-blue-800 hover:bg-blue-900 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {locating ? 'Mengambil lokasi GPS...' : 'Ambil lokasi GPS saya'}
          </span>
        </button>

        {validPin && (
          <button
            type="button"
            onClick={handleFocusPin}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Crosshair className="w-4 h-4 text-slate-600" aria-hidden="true" />
            <span>Fokus ke pin</span>
          </button>
        )}

        {externalMapUrl && (
          <a
            href={externalMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-blue-800 text-sm font-semibold transition-colors"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
            <span>Buka di Google Maps</span>
          </a>
        )}
      </div>

      {gpsFeedback && (
        <div
          role={gpsFeedback.tone === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
            gpsFeedback.tone === 'error'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-950'
          }`}
        >
          {gpsFeedback.tone === 'error' ? (
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5 text-amber-700"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700"
              aria-hidden="true"
            />
          )}
          <span>{gpsFeedback.text}</span>
        </div>
      )}

      {/* Peta Interaktif OpenStreetMap + Leaflet */}
      <div className="relative z-0 isolate w-full h-[300px] sm:h-[340px] rounded-xl overflow-hidden border border-slate-300 bg-slate-100">
        <div
          ref={containerRef}
          aria-label="Peta interaktif OpenStreetMap untuk memilih titik bidang tanah"
          className="w-full h-full"
        />
      </div>

      <p className="text-sm text-slate-600">
        Klik pada peta atau geser pin biru untuk menentukan koordinat bidang tanah. Gunakan tombol lapisan di kanan atas peta untuk beralih ke Citra Satelit (gratis, tanpa API key).
      </p>
    </div>
  );
}
