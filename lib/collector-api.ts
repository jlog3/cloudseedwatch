// ─── COLLECTOR API CLIENT ────────────────────────────────────────────────────
// Talks to the cloudseeding-collector's read-only REST server (serve.js).
//
// This is the bridge that was missing: the website previously fetched live
// Open-Meteo + OpenSky directly in the browser and never touched the collector,
// so all the collector's historical depth (compacted hourly flight data, the
// preservation/event engine, long-term correlation) was invisible to users.
//
// When NEXT_PUBLIC_COLLECTOR_API is set, the Dashboard prefers this client and
// only falls back to the direct live APIs when the collector is unreachable.
//
// Set in cloudseedwatch/.env.local:
//   NEXT_PUBLIC_COLLECTOR_API=https://your-collector.up.railway.app

import type { Flight, HourlyWeather, Weather } from "./constants";

const BASE = (process.env.NEXT_PUBLIC_COLLECTOR_API || "").replace(/\/$/, "");

/** Is a collector configured at all? */
export function collectorConfigured(): boolean {
  return BASE.length > 0;
}

/** Short timeout wrapper so an unreachable collector fails fast to fallback. */
async function getJSON(pathname: string, timeoutMs = 6000): Promise<any> {
  if (!BASE) throw new Error("No collector API configured");
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}${pathname}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`Collector ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// ─── Types mirroring serve.js responses (only the fields we consume) ──────────

interface CorrelateRow {
  hour: string;            // canonical "YYYY-MM-DDTHH:00:00" (UTC)
  cloud_cover: number;
  cloud_cover_low: number;
  cloud_cover_mid: number;
  cloud_cover_high: number;
  precip_rate: number;
  precip_prob: number;
  humidity: number;
  temperature: number;
  wind_speed: number;
  wind_dir: number;
  flights_total: number;
  flights_seeders: number;
  seeder_callsigns: string[];
}

export interface CollectorCorrelateResult {
  hourly: HourlyWeather[];          // 24 (or `hours`) entries, oldest → newest
  current: Weather;                 // derived from the newest hour
  /** Per-hour flight counts aligned to `hourly` (index = same hour). */
  flightCounts: { total: number; seeders: number; callsigns: string[] }[];
  timestamps: string[];             // canonical hour keys aligned to `hourly`
  source: "collector";
}

// ─── /api/correlate → weather + per-hour flight counts ────────────────────────
// This single endpoint backs the whole timeline: real hourly weather AND the
// number of flights / known seeders the collector saw near this location each
// hour. That is exactly the historical signal the browser-only path could not
// provide (it only had the last live poll).

export async function fetchCorrelateFromCollector(
  lat: number,
  lng: number,
  hours = 24,
): Promise<CollectorCorrelateResult> {
  const json = await getJSON(
    `/api/correlate?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&hours=${hours}`,
  );
  const rows: CorrelateRow[] = json.data || [];
  if (rows.length === 0) throw new Error("Collector returned no correlation data");

  const hourly: HourlyWeather[] = [];
  const flightCounts: CollectorCorrelateResult["flightCounts"] = [];
  const timestamps: string[] = [];

  for (const r of rows) {
    // canonical hour key is UTC "...THH:00:00"; show HH:00 (parse as UTC)
    const hh = r.hour.slice(11, 13);
    hourly.push({
      hour: `${hh}:00`,
      temp: Math.round(r.temperature ?? 0),
      humidity: Math.round(r.humidity ?? 0),
      precip: Math.round((r.precip_rate ?? 0) * 10) / 10,
      cloud: Math.round(r.cloud_cover ?? 0),
      cloudLow: Math.round(r.cloud_cover_low ?? 0),
      cloudMid: Math.round(r.cloud_cover_mid ?? 0),
      cloudHigh: Math.round(r.cloud_cover_high ?? 0),
      wind: Math.round(r.wind_speed ?? 0),
      windDir: Math.round(r.wind_dir ?? 0),
      precipProb: Math.round(r.precip_prob ?? 0),
    });
    flightCounts.push({
      total: r.flights_total ?? 0,
      seeders: r.flights_seeders ?? 0,
      callsigns: r.seeder_callsigns ?? [],
    });
    timestamps.push(r.hour);
  }

  const lastIdx = hourly.length - 1;
  const last = hourly[lastIdx];
  const current: Weather = {
    temperature: last.temp,
    humidity: last.humidity,
    windSpeed: last.wind,
    windDir: last.windDir,
    precipRate: last.precip,
    precipProb: last.precipProb,
    cloudCover: last.cloud,
    // Pressure/dewpoint/visibility aren't in the correlate payload; the
    // collector stores them but this endpoint omits them. Reasonable neutral
    // defaults — the live-weather fallback path fills these when available.
    pressure: 1013,
    dewpoint: Math.max(0, last.temp - Math.round((100 - last.humidity) / 5)),
    visibility: 10,
    cloudBase: 5000,
    cloudTop: last.cloudHigh > 50 ? 35000 : 18000,
  };

  return { hourly, current, flightCounts, timestamps, source: "collector" };
}

// ─── /api/flights → recent seeding-altitude detail near a point ───────────────
// Maps the collector's stored rows into the Flight shape the map/sidebar use.
// Returns the most recent snapshot's worth of aircraft (the latest poll_time).

interface CollectorFlightRow {
  poll_time: string;
  icao24: string;
  callsign: string;
  lat: number;
  lng: number;
  altitude_ft: number;
  speed_kts: number;
  heading: number;
  vertical_rate: number;
  squawk: string;
  is_known_seeder: number;
  operator: string;
  aircraft_type: string;
}

function rowToFlight(r: CollectorFlightRow): Flight {
  const heading = Math.round(r.heading ?? 0);
  // Extrapolate a short trail backwards along the heading (same approach the
  // live flights-api uses) so the map's trail rendering still works.
  const trail: { lat: number; lng: number }[] = [];
  for (let t = 4; t >= 0; t--) {
    trail.push({
      lat: r.lat - Math.cos((heading * Math.PI) / 180) * 0.008 * t,
      lng: r.lng - Math.sin((heading * Math.PI) / 180) * 0.008 * t,
    });
  }
  return {
    id: r.icao24 || `${r.callsign}_${r.poll_time}`,
    callsign: r.callsign,
    lat: r.lat,
    lng: r.lng,
    heading,
    altitude: Math.round(r.altitude_ft ?? 0),
    speed: Math.round(r.speed_kts ?? 0),
    isKnownSeeder: !!r.is_known_seeder,
    operator: r.operator || "Unknown",
    type: r.aircraft_type || "Unknown",
    trail,
    squawk: r.squawk || "----",
  };
}

export interface CollectorFlightsResult {
  flights: Flight[];
  /** poll_time of the snapshot these flights came from, if any. */
  snapshotTime: string | null;
  source: "collector";
}

export async function fetchFlightsFromCollector(
  lat: number,
  lng: number,
  radius = 2,
  hours = 6,
): Promise<CollectorFlightsResult> {
  const json = await getJSON(
    `/api/flights?lat=${lat.toFixed(4)}&lng=${lng.toFixed(4)}&radius=${radius}&hours=${hours}`,
  );
  const snapshots: { time: string; flights: CollectorFlightRow[] }[] = json.data || [];
  if (snapshots.length === 0) {
    return { flights: [], snapshotTime: null, source: "collector" };
  }
  // serve.js groups by poll_time ascending; take the most recent snapshot.
  const latest = snapshots[snapshots.length - 1];
  const flights = latest.flights
    .map(rowToFlight)
    .sort((a, b) => {
      if (a.isKnownSeeder !== b.isKnownSeeder) return a.isKnownSeeder ? -1 : 1;
      return b.altitude - a.altitude;
    });
  return { flights, snapshotTime: latest.time, source: "collector" };
}
