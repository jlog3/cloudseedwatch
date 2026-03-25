// ─── OPENSKY NETWORK FLIGHT API ─────────────────────────────────────────────
// Free, no auth for anonymous bounding box queries. Rate limit: 10s between calls.
// Returns real ADS-B positions in WGS-84 lat/lng.
// https://openskynetwork.github.io/opensky-api/rest.html

import { KNOWN_SEEDING_AIRCRAFT } from "./constants";
import type { Flight } from "./constants";

const BASE = "https://opensky-network.org/api/states/all";

/** Bounding box half-size in degrees (~2° ≈ 140mi at mid-latitudes) */
const BBOX_DEG = 2.0;

// State vector array indices from OpenSky
const IDX = {
  icao24: 0,
  callsign: 1,
  origin_country: 2,
  longitude: 5,
  latitude: 6,
  baro_altitude: 7,  // meters
  on_ground: 8,
  velocity: 9,       // m/s
  true_track: 10,    // degrees clockwise from north
  vertical_rate: 11,
  geo_altitude: 13,  // meters
  squawk: 14,
} as const;

/** Known seeder callsigns for quick lookup */
const SEEDER_SET = new Set(
  KNOWN_SEEDING_AIRCRAFT.map((a) => a.callsign.toUpperCase())
);
const SEEDER_MAP = Object.fromEntries(
  KNOWN_SEEDING_AIRCRAFT.map((a) => [a.callsign.toUpperCase(), a])
);

export interface FlightAPIResult {
  flights: Flight[];
  fetchedAt: number;
  fromAPI: boolean;
}

/**
 * Fetch real aircraft positions from OpenSky Network within a bounding box
 * around the given coordinates. Returns Flight[] compatible with our existing
 * interface.
 */
export async function fetchFlights(
  lat: number,
  lng: number
): Promise<FlightAPIResult> {
  const lamin = (lat - BBOX_DEG).toFixed(4);
  const lamax = (lat + BBOX_DEG).toFixed(4);
  const lomin = (lng - BBOX_DEG).toFixed(4);
  const lomax = (lng + BBOX_DEG).toFixed(4);

  const url = `${BASE}?lamin=${lamin}&lamax=${lamax}&lomin=${lomin}&lomax=${lomax}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`OpenSky ${res.status}: ${res.statusText}`);
  const json = await res.json();

  const states: any[][] = json.states || [];
  if (states.length === 0) {
    return { flights: [], fetchedAt: Date.now(), fromAPI: true };
  }

  const flights: Flight[] = [];

  for (const sv of states) {
    const latitude = sv[IDX.latitude];
    const longitude = sv[IDX.longitude];
    const onGround = sv[IDX.on_ground];

    // Skip aircraft on the ground or with no position
    if (onGround || latitude == null || longitude == null) continue;

    const rawCallsign = (sv[IDX.callsign] || "").trim().toUpperCase();
    if (!rawCallsign) continue;

    const isSeeder = SEEDER_SET.has(rawCallsign);
    const seederInfo = isSeeder ? SEEDER_MAP[rawCallsign] : null;

    // Altitude: prefer geometric, fall back to barometric (convert m → ft)
    const altMeters = sv[IDX.geo_altitude] ?? sv[IDX.baro_altitude] ?? 0;
    const altFeet = Math.round(altMeters * 3.28084);

    // Speed: m/s → knots
    const speedMs = sv[IDX.velocity] ?? 0;
    const speedKts = Math.round(speedMs * 1.94384);

    const heading = Math.round(sv[IDX.true_track] ?? 0);
    const squawk = sv[IDX.squawk] || (isSeeder ? "1200" : "----");

    // Build a short trail from current position + heading (extrapolate backwards)
    const trail: { lat: number; lng: number }[] = [];
    for (let t = 4; t >= 0; t--) {
      trail.push({
        lat: latitude - Math.cos((heading * Math.PI) / 180) * 0.008 * t,
        lng: longitude - Math.sin((heading * Math.PI) / 180) * 0.008 * t,
      });
    }

    flights.push({
      id: sv[IDX.icao24] || `OS_${flights.length}`,
      callsign: rawCallsign,
      lat: latitude,
      lng: longitude,
      heading,
      altitude: altFeet,
      speed: speedKts,
      isKnownSeeder: isSeeder,
      operator: seederInfo?.operator || guessOperator(rawCallsign),
      type: seederInfo?.type || "Unknown",
      trail,
      squawk,
    });
  }

  // Sort: seeders first, then by altitude descending
  flights.sort((a, b) => {
    if (a.isKnownSeeder !== b.isKnownSeeder) return a.isKnownSeeder ? -1 : 1;
    return b.altitude - a.altitude;
  });

  return { flights, fetchedAt: Date.now(), fromAPI: true };
}

/** Rough operator guess from N-number prefix patterns */
function guessOperator(callsign: string): string {
  if (callsign.startsWith("N")) return "General Aviation (US)";
  if (callsign.startsWith("C-")) return "General Aviation (Canada)";
  // Airline-style 3-letter codes
  if (/^[A-Z]{3}\d/.test(callsign)) return "Commercial";
  return "General Aviation";
}
