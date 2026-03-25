// ─── UTILITY FUNCTIONS ───────────────────────────────────────────────────────

export function distanceMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 3959;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const windDirLabel = (d: number): string => {
  const dirs = [
    "N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
    "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW",
  ];
  return dirs[Math.round(d / 22.5) % 16];
};

export const formatUTC = (d: Date): string =>
  `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}:${String(d.getUTCSeconds()).padStart(2, "0")}`;

export const formatDate = (d: Date): string =>
  `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

export const formatClock = (d: Date, useLocal: boolean): string => {
  if (useLocal) {
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
  }
  return formatUTC(d);
};

export const formatDateAny = (d: Date, useLocal: boolean): string => {
  if (useLocal) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  return formatDate(d);
};

export const formatTimeLabel = (d: Date, useLocal: boolean): string => {
  const date = formatDateAny(d, useLocal);
  const hours = useLocal ? d.getHours() : d.getUTCHours();
  const mins = useLocal ? d.getMinutes() : d.getUTCMinutes();
  const tz = useLocal ? getLocalTzAbbrev() : "UTC";
  return `${date} ${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")} ${tz}`;
};

export const getLocalTzAbbrev = (): string => {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date());
    return parts.find((p) => p.type === "timeZoneName")?.value || "Local";
  } catch {
    return "Local";
  }
};

export function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ─── WEB MERCATOR PROJECTION ────────────────────────────────────────────────
// Standard EPSG:3857 — aligns with OSM / Carto / Mapbox tile servers.

/** Convert lat/lng to absolute pixel coordinates in the global Web Mercator space */
export function latlngToMercatorPixel(
  lat: number,
  lng: number,
  zoom: number,
): { px: number; py: number } {
  const scale = 256 * Math.pow(2, zoom);
  const px = ((lng + 180) / 360) * scale;
  const latRad = (lat * Math.PI) / 180;
  const py = (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * scale;
  return { px, py };
}

/** Convert lat/lng to SVG pixel coordinates relative to a center point */
export function latLngToPixel(
  lat: number,
  lng: number,
  center: [number, number],
  zoom: number,
  width: number,
  height: number
): { x: number; y: number } {
  const c = latlngToMercatorPixel(center[0], center[1], zoom);
  const p = latlngToMercatorPixel(lat, lng, zoom);
  return {
    x: width / 2 + (p.px - c.px),
    y: height / 2 + (p.py - c.py),
  };
}

/** Get the tile coordinates that cover the visible SVG viewport */
export interface TileInfo {
  tx: number;   // tile x index
  ty: number;   // tile y index
  z: number;    // zoom level
  /** Position in SVG space where this tile's top-left corner lands */
  svgX: number;
  svgY: number;
  size: number; // tile size in SVG pixels (always 256)
}

export function getVisibleTiles(
  center: [number, number],
  zoom: number,
  width: number,
  height: number,
): TileInfo[] {
  const c = latlngToMercatorPixel(center[0], center[1], zoom);
  // Top-left corner of the viewport in global Mercator pixel space
  const vpLeft = c.px - width / 2;
  const vpTop = c.py - height / 2;

  const tileSize = 256;
  const maxTile = Math.pow(2, zoom);

  // Which tiles are visible
  const txMin = Math.max(0, Math.floor(vpLeft / tileSize));
  const txMax = Math.min(maxTile - 1, Math.floor((vpLeft + width) / tileSize));
  const tyMin = Math.max(0, Math.floor(vpTop / tileSize));
  const tyMax = Math.min(maxTile - 1, Math.floor((vpTop + height) / tileSize));

  const tiles: TileInfo[] = [];
  for (let ty = tyMin; ty <= tyMax; ty++) {
    for (let tx = txMin; tx <= txMax; tx++) {
      tiles.push({
        tx,
        ty,
        z: zoom,
        svgX: tx * tileSize - vpLeft,
        svgY: ty * tileSize - vpTop,
        size: tileSize,
      });
    }
  }
  return tiles;
}
