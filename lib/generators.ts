import { seededRandom } from "./utils";
import { KNOWN_SEEDING_AIRCRAFT } from "./constants";
import type { Location, Flight, Weather, HourlyWeather } from "./constants";

// ─── MOCK FLIGHT GENERATOR (until ADS-B integration) ────────────────────────

export function generateFlights(center: Location, seed: number = 42): Flight[] {
  const rng = seededRandom(seed);
  const count = 10;
  const flights: Flight[] = [];

  for (let i = 0; i < count; i++) {
    const isSeeder = i < 3;
    const src = isSeeder ? KNOWN_SEEDING_AIRCRAFT[i % KNOWN_SEEDING_AIRCRAFT.length] : null;
    const angle = rng() * Math.PI * 2;
    const dist = rng() * 0.5;
    const lat = center.lat + Math.cos(angle) * dist;
    const lng = center.lng + Math.sin(angle) * dist * 1.3;
    const heading = Math.round(rng() * 360);

    const trail: { lat: number; lng: number }[] = [];
    for (let t = 4; t >= 0; t--) {
      trail.push({
        lat: lat - Math.cos((heading * Math.PI) / 180) * 0.01 * t,
        lng: lng - Math.sin((heading * Math.PI) / 180) * 0.01 * t,
      });
    }

    flights.push({
      id: `FL${i}_${seed}`,
      callsign: src
        ? src.callsign
        : `N${100 + Math.floor(rng() * 900)}${String.fromCharCode(65 + Math.floor(rng() * 26))}${String.fromCharCode(65 + Math.floor(rng() * 26))}`,
      lat,
      lng,
      heading,
      altitude: Math.round(5000 + rng() * 25000),
      speed: Math.round(120 + rng() * 280),
      isKnownSeeder: isSeeder,
      operator: src ? src.operator : "General Aviation",
      type: src
        ? src.type
        : ["Cessna 172", "Piper Cherokee", "Beech Baron", "Cirrus SR22"][Math.floor(rng() * 4)],
      trail,
      squawk: isSeeder
        ? "1200"
        : String(1200 + Math.floor(rng() * 6600)).padStart(4, "0"),
    });
  }

  return flights;
}

// ─── SATELLITE FRAME GENERATION FROM REAL DATA ──────────────────────────────
// Converts real hourly cloud cover values into visual cloud mass parameters
// that the SimulatedMap SVG can render.

export interface SatelliteFrame {
  hour: number;
  clouds: { cx: number; cy: number; rx: number; ry: number; opacity: number; color: string }[];
  coverage: number;
  irTemp: number;
}

/**
 * Generate 24 satellite frames driven by real hourly cloud data.
 * Each frame's cloud masses are positioned pseudo-randomly but their
 * density/opacity scales with the actual cloud_cover percentage.
 */
export function buildSatelliteFrames(hourly: HourlyWeather[]): SatelliteFrame[] {
  return hourly.map((h, idx) => {
    const rng = seededRandom(idx * 137 + 7919);
    const totalCover = h.cloud;
    // More clouds → more masses and higher opacity
    const numClouds = Math.max(2, Math.round((totalCover / 100) * 9));
    const drift = idx * 0.015; // slight drift over time

    const clouds = Array.from({ length: numClouds }, () => {
      const layer = rng();
      let color: string;
      let baseOpacity: number;

      if (layer < 0.33 && h.cloudHigh > 20) {
        // High thin cirrus — faint white
        color = "rgba(200,215,240,";
        baseOpacity = 0.12 + (h.cloudHigh / 100) * 0.25;
      } else if (layer < 0.66 && h.cloudMid > 20) {
        // Mid-level — moderate gray-blue
        color = "rgba(150,170,200,";
        baseOpacity = 0.15 + (h.cloudMid / 100) * 0.35;
      } else {
        // Low thick cloud — bright white
        color = "rgba(220,230,245,";
        baseOpacity = 0.2 + (h.cloudLow / 100) * 0.45;
      }

      // Scale opacity by total coverage
      const opacity = Math.min(0.65, baseOpacity * (totalCover / 100 + 0.3));

      return {
        cx: rng() * 100 + drift * 80,
        cy: rng() * 100 - drift * 15,
        rx: 8 + rng() * 22 * (totalCover / 100 + 0.2),
        ry: 5 + rng() * 16 * (totalCover / 100 + 0.2),
        opacity: Math.round(opacity * 100) / 100,
        color,
      };
    });

    // IR temperature estimate — higher cloud cover means colder tops
    const irTemp = Math.round(h.temp * 0.3 - totalCover * 0.3 - 10);

    return {
      hour: idx,
      clouds,
      coverage: totalCover,
      irTemp,
    };
  });
}

/**
 * Build timeline bar heights from real hourly data.
 * Uses a composite of cloud cover + precipitation probability.
 */
export function buildTimelineBars(hourly: HourlyWeather[]): number[] {
  return hourly.map((h) => {
    // Blend: 60% cloud cover, 40% precip probability — normalized to 0..1
    const raw = (h.cloud / 100) * 0.6 + (h.precipProb / 100) * 0.4;
    return Math.max(0.08, Math.min(1, raw * 0.85 + 0.15));
  });
}

// ─── FALLBACK GENERATORS (used when API is unavailable) ─────────────────────

export function generateWeatherFallback(seed: number = 42): Weather {
  const rng = seededRandom(seed);
  return {
    temperature: Math.round(35 + rng() * 50),
    humidity: Math.round(30 + rng() * 60),
    windSpeed: Math.round(3 + rng() * 25),
    windDir: Math.round(rng() * 360),
    precipRate: Math.round(rng() * 3 * 10) / 10,
    precipProb: Math.round(rng() * 100),
    cloudCover: Math.round(20 + rng() * 80),
    pressure: Math.round(1005 + rng() * 25),
    dewpoint: Math.round(25 + rng() * 40),
    visibility: Math.round(3 + rng() * 7),
    cloudBase: Math.round(3000 + rng() * 12000),
    cloudTop: Math.round(18000 + rng() * 20000),
  };
}

export function generateHourlyFallback(seed: number = 100): HourlyWeather[] {
  const rng = seededRandom(seed);
  return Array.from({ length: 24 }, (_, i) => ({
    hour: `${String(i).padStart(2, "0")}:00`,
    temp: Math.round(32 + rng() * 20 + Math.sin((i / 24) * Math.PI * 2 - 1) * 10),
    humidity: Math.round(40 + rng() * 30 + Math.sin((i / 12) * Math.PI) * 15),
    precip: Math.max(0, Math.round((rng() * 2 - 0.7) * 10) / 10),
    cloud: Math.round(30 + rng() * 50 + Math.sin((i / 8) * Math.PI) * 20),
    cloudLow: Math.round(20 + rng() * 40),
    cloudMid: Math.round(15 + rng() * 35),
    cloudHigh: Math.round(10 + rng() * 30),
    wind: Math.round(5 + rng() * 15),
    windDir: Math.round(rng() * 360),
    precipProb: Math.round(rng() * 60),
  }));
}

export function generateSatelliteFramesFallback(seed: number = 300): SatelliteFrame[] {
  const hourly = generateHourlyFallback(seed);
  return buildSatelliteFrames(hourly);
}
