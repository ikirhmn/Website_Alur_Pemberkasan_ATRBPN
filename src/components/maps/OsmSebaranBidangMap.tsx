import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize2 } from "lucide-react";
import { buildMapUrl } from "../../domain/lapangan";
import {
  getStatusDisplay,
  type StatusBadgeColor,
} from "../../domain/statusDisplay";
import type { Permohonan, PublicUser } from "../../domain/types";
import { formatKoordinat } from "../../domain/workflow";
import { formatDateTimeId } from "../../utils/formatters";
import {
  DEFAULT_BANDUNG_CENTER,
  PIN_STYLE_BY_COLOR,
  createBaseLayers,
  createPinIcon,
  isValidKoordinat,
} from "./leafletHelpers";

interface OsmSebaranBidangMapProps {
  permohonanList: Permohonan[];
  petugasOptions?: PublicUser[];
  onOpenPermohonan?: (permohonanId: string) => void;
  heightClassName?: string;
  showLegendAndControls?: boolean;
  singlePinZoom?: number;
}

type FilterStatusKey =
  | "SEMUA"
  | "PROSES_LOKET"
  | "SIAP_UKUR"
  | "DIOLAH_DIPERIKSA"
  | "SELESAI"
  | "DITUTUP_BATAL";

const LEGEND_ITEMS: readonly {
  color: StatusBadgeColor;
  label: string;
}[] = [
  { color: "gray", label: "Masuk / ditutup" },
  { color: "blue", label: "Terjadwal / siap diukur" },
  { color: "yellow", label: "Menunggu bayar" },
  { color: "purple", label: "Diolah / diperiksa" },
  { color: "green", label: "Siap diserahkan / selesai" },
  { color: "red", label: "Perlu perbaikan / batal" },
];

const FILTER_OPTIONS: readonly { value: FilterStatusKey; label: string }[] = [
  { value: "SEMUA", label: "Semua status" },
  { value: "PROSES_LOKET", label: "Masuk, jadwal & pembayaran" },
  { value: "SIAP_UKUR", label: "Siap diukur" },
  { value: "DIOLAH_DIPERIKSA", label: "Sedang diolah / diperiksa" },
  { value: "SELESAI", label: "Hasil siap / selesai" },
  { value: "DITUTUP_BATAL", label: "Ditutup / dibatalkan" },
];

function matchesFilter(item: Permohonan, filter: FilterStatusKey): boolean {
  if (filter === "SEMUA") return true;
  if (filter === "PROSES_LOKET") {
    return (
      item.status === "BERKAS_DITERIMA" ||
      item.status === "TIDAK_LENGKAP" ||
      item.status === "LENGKAP" ||
      item.status === "JADWAL_DIPILIH" ||
      item.status === "SPS_TERBIT" ||
      item.status === "MENUNGGU_BAYAR"
    );
  }
  if (filter === "SIAP_UKUR") {
    return item.status === "LUNAS" || item.status === "SURAT_TUGAS_TERBIT";
  }
  if (filter === "DIOLAH_DIPERIKSA") {
    return (
      item.status === "PENGUKURAN_BERHASIL" || item.status === "PENGOLAHAN_DATA"
    );
  }
  if (filter === "SELESAI") {
    return (
      item.status === "VERIFIKASI_LOLOS" ||
      item.status === "KUTIPAN_PBT_DISERAHKAN"
    );
  }
  return (
    item.status === "PENGUKURAN_GAGAL" ||
    item.status === "VERIFIKASI_GAGAL" ||
    item.status === "BERKAS_DITUTUP" ||
    item.status === "BATAL"
  );
}

const POPUP_BADGE_CLASSES: Record<StatusBadgeColor, string> = {
  gray: "bg-slate-100 text-slate-800 border-slate-300",
  red: "bg-red-50 text-red-800 border-red-200",
  blue: "bg-blue-50 text-blue-800 border-blue-200",
  yellow: "bg-amber-50 text-amber-900 border-amber-200",
  purple: "bg-violet-50 text-violet-900 border-violet-200",
  green: "bg-emerald-50 text-emerald-900 border-emerald-200",
};

function buildSafePopupElement(
  item: Permohonan,
  petugasNama: string | null,
  onOpenPermohonan?: (id: string) => void,
): HTMLElement {
  const display = getStatusDisplay(item.status);
  const root = document.createElement("div");
  root.className =
    "font-sans space-y-2 text-slate-900 min-w-[220px] max-w-[260px]";

  const nomorEl = document.createElement("div");
  nomorEl.className = "font-mono text-xs font-bold text-slate-700 tabular-nums";
  nomorEl.textContent = item.nomor;
  root.appendChild(nomorEl);

  const namaEl = document.createElement("div");
  namaEl.className = "text-sm font-bold text-slate-900 leading-snug";
  namaEl.textContent = item.namaPemohon;
  root.appendChild(namaEl);

  const badgeEl = document.createElement("span");
  badgeEl.className = `inline-block px-2 py-0.5 text-xs font-semibold rounded border ${POPUP_BADGE_CLASSES[display.color]}`;
  badgeEl.textContent = display.label;
  root.appendChild(badgeEl);

  const alamatEl = document.createElement("p");
  alamatEl.className = "text-xs text-slate-700 leading-relaxed m-0";
  alamatEl.textContent = item.alamatLokasi;
  root.appendChild(alamatEl);

  const metaEl = document.createElement("div");
  metaEl.className = "text-xs text-slate-600 space-y-0.5 tabular-nums";

  if (item.jadwal) {
    const jadwalEl = document.createElement("div");
    jadwalEl.textContent = `Jadwal: ${formatDateTimeId(item.jadwal)} WITA`;
    metaEl.appendChild(jadwalEl);
  }
  if (petugasNama) {
    const petugasEl = document.createElement("div");
    petugasEl.textContent = `Petugas: ${petugasNama}`;
    metaEl.appendChild(petugasEl);
  }
  const coordEl = document.createElement("div");
  coordEl.className = "font-mono";
  coordEl.textContent = formatKoordinat(item.koordinat);
  metaEl.appendChild(coordEl);
  root.appendChild(metaEl);

  const actionsEl = document.createElement("div");
  actionsEl.className = "pt-1 flex flex-wrap items-center gap-2";

  if (onOpenPermohonan) {
    const detailBtn = document.createElement("button");
    detailBtn.type = "button";
    detailBtn.className =
      "px-3 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold cursor-pointer border-0";
    detailBtn.textContent = "Lihat detail berkas";
    detailBtn.addEventListener("click", () => onOpenPermohonan(item.id));
    actionsEl.appendChild(detailBtn);
  }

  const extLink = document.createElement("a");
  extLink.href = buildMapUrl(item.koordinat, item.shareLocationUrl);
  extLink.target = "_blank";
  extLink.rel = "noopener noreferrer";
  extLink.className =
    "px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-blue-800 text-xs font-semibold no-underline";
  extLink.textContent = "Buka Maps";
  actionsEl.appendChild(extLink);

  root.appendChild(actionsEl);
  return root;
}

export function OsmSebaranBidangMap({
  permohonanList,
  petugasOptions = [],
  onOpenPermohonan,
  heightClassName = "h-[380px] sm:h-[420px]",
  showLegendAndControls = true,
  singlePinZoom = 16,
}: OsmSebaranBidangMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onOpenRef = useRef(onOpenPermohonan);
  onOpenRef.current = onOpenPermohonan;

  const [statusFilter, setStatusFilter] = useState<FilterStatusKey>("SEMUA");

  const petugasById = useMemo(() => {
    const dict: Record<string, string> = {};
    for (const user of petugasOptions) {
      dict[user.id] = user.nama;
    }
    return dict;
  }, [petugasOptions]);

  const validItems = useMemo(
    () => permohonanList.filter((item) => isValidKoordinat(item.koordinat)),
    [permohonanList],
  );

  const visibleItems = useMemo(
    () => validItems.filter((item) => matchesFilter(item, statusFilter)),
    [validItems, statusFilter],
  );

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const { street, satellite } = createBaseLayers();
    const map = L.map(el, {
      center: [DEFAULT_BANDUNG_CENTER.lat, DEFAULT_BANDUNG_CENTER.lng],
      zoom: 12,
      layers: [street],
      zoomControl: true,
    });

    if (showLegendAndControls) {
      L.control
        .layers(
          {
            "Peta Jalan": street,
            "Citra Satelit": satellite,
          },
          undefined,
          { position: "topright" },
        )
        .addTo(map);
    }

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => map.invalidateSize())
        : null;
    resizeObserver?.observe(el);

    return () => {
      window.clearTimeout(timer);
      resizeObserver?.disconnect();
      layerGroupRef.current = null;
      mapRef.current = null;
      map.remove();
    };
  }, [showLegendAndControls]);

  function fitVisibleBounds(map: L.Map, items: Permohonan[]) {
    if (items.length === 0) {
      map.setView([DEFAULT_BANDUNG_CENTER.lat, DEFAULT_BANDUNG_CENTER.lng], 12);
      return;
    }
    if (items.length === 1) {
      const only = items[0];
      map.setView([only.koordinat.lat, only.koordinat.lng], singlePinZoom);
      return;
    }
    const bounds = L.latLngBounds(
      items.map(
        (item) => [item.koordinat.lat, item.koordinat.lng] as [number, number],
      ),
    );
    map.fitBounds(bounds, { padding: [48, 48], maxZoom: 16 });
  }

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const item of visibleItems) {
      const display = getStatusDisplay(item.status);
      const pinStyle = PIN_STYLE_BY_COLOR[display.color];
      const icon = createPinIcon(pinStyle.fill, pinStyle.border, false);

      const marker = L.marker([item.koordinat.lat, item.koordinat.lng], {
        icon,
        title: `${item.nomor} — ${item.namaPemohon} (${display.label})`,
      });

      const petugasNama = item.petugasId
        ? (petugasById[item.petugasId] ?? null)
        : null;

      marker.bindPopup(() =>
        buildSafePopupElement(item, petugasNama, onOpenRef.current),
      );
      marker.addTo(group);
    }

    fitVisibleBounds(map, visibleItems);
  }, [visibleItems, petugasById, singlePinZoom]);

  return (
    <div className="space-y-3">
      {showLegendAndControls && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label
              htmlFor="filter-sebaran-status"
              className="text-sm font-medium text-slate-700"
            >
              Saring pin:
            </label>
            <select
              id="filter-sebaran-status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as FilterStatusKey)
              }
              className="px-3 py-2 min-h-[44px] text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800"
            >
              {FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="text-sm text-slate-600 tabular-nums">
              {visibleItems.length} dari {validItems.length} titik ditampilkan
            </span>
          </div>

          {visibleItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                if (mapRef.current) {
                  mapRef.current.closePopup();
                  fitVisibleBounds(mapRef.current, visibleItems);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold cursor-pointer self-start sm:self-auto"
            >
              <Maximize2
                className="w-4 h-4 text-slate-600"
                aria-hidden="true"
              />
              <span>Tampilkan semua</span>
            </button>
          )}
        </div>
      )}

      <div
        className={`relative z-0 isolate w-full ${heightClassName} rounded-xl overflow-hidden border border-slate-300 bg-slate-100`}
      >
        <div
          ref={containerRef}
          aria-label="Peta sebaran bidang pengukuran OpenStreetMap"
          className="w-full h-full"
        />
      </div>

      {showLegendAndControls && (
        <ul
          aria-label="Keterangan warna pin status berkas"
          className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700"
        >
          {LEGEND_ITEMS.map((entry) => (
            <li key={entry.color} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`w-3 h-3 rounded-full shrink-0 border border-black/15 ${PIN_STYLE_BY_COLOR[entry.color].swatchClass}`}
              />
              <span>{entry.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
