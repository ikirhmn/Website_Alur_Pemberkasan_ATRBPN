import L from "leaflet";
import type { StatusBadgeColor } from "../../domain/statusDisplay";
import type { Koordinat } from "../../domain/types";

export const DEFAULT_BANDUNG_CENTER: Koordinat = {
  lat: -8.6505,
  lng: 116.5317,
};

export interface PinStyle {
  fill: string;
  border: string;
  swatchClass: string;
}

export const PIN_STYLE_BY_COLOR: Record<StatusBadgeColor, PinStyle> = {
  gray: {
    fill: "#475569",
    border: "#1e293b",
    swatchClass: "bg-slate-600",
  },
  red: {
    fill: "#b91c1c",
    border: "#7f1d1d",
    swatchClass: "bg-red-700",
  },
  blue: {
    fill: "#1e40af",
    border: "#1e3a8a",
    swatchClass: "bg-blue-800",
  },
  yellow: {
    fill: "#b45309",
    border: "#78350f",
    swatchClass: "bg-amber-700",
  },
  purple: {
    fill: "#6d28d9",
    border: "#4c1d95",
    swatchClass: "bg-violet-700",
  },
  green: {
    fill: "#047857",
    border: "#064e3b",
    swatchClass: "bg-emerald-700",
  },
};

export function isValidKoordinat(
  koordinat: Koordinat | null | undefined,
): koordinat is Koordinat {
  if (!koordinat) return false;
  return (
    Number.isFinite(koordinat.lat) &&
    Number.isFinite(koordinat.lng) &&
    koordinat.lat >= -90 &&
    koordinat.lat <= 90 &&
    koordinat.lng >= -180 &&
    koordinat.lng <= 180
  );
}

export function formatKoordinatInputValue(koordinat: Koordinat): string {
  return `${koordinat.lat.toFixed(6)}, ${koordinat.lng.toFixed(6)}`;
}

export function createBaseLayers(): {
  street: L.TileLayer;
  satellite: L.TileLayer;
} {
  const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
  });

  const satellite = L.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      maxZoom: 19,
      attribution:
        "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, dan kontributor GIS",
    },
  );

  return { street, satellite };
}

export function createPinIcon(
  fill: string,
  border: string,
  active = false,
): L.DivIcon {
  const width = active ? 34 : 28;
  const height = active ? 44 : 36;

  // Menggunakan SVG statis tanpa interpolasi data pengguna
  const svg = [
    `<svg width="${width}" height="${height}" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">`,
    `<path d="M14 1.5C7.1 1.5 1.5 7.1 1.5 14C1.5 23.2 14 34.5 14 34.5C14 34.5 26.5 23.2 26.5 14C26.5 7.1 20.9 1.5 14 1.5Z" fill="${fill}" stroke="${border}" stroke-width="2"/>`,
    `<circle cx="14" cy="13.5" r="5" fill="#ffffff"/>`,
    `</svg>`,
  ].join("");

  return L.divIcon({
    html: svg,
    className: "bg-transparent border-0",
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 1],
    popupAnchor: [0, -(height - 4)],
  });
}
