// ─── OPEN-METEO WEATHER API ─────────────────────────────────────────────────
// Free, no key required. Returns real hourly data for any lat/lng.
// Uses &past_days=1&forecast_days=1 to get ~48h, we take the most recent 24.

import type { Weather, HourlyWeather } from "./constants";

const BASE = "https://api.open-meteo.com/v1/forecast";

const HOURLY_VARS = [
  "temperature_2m",
  "relative_humidity_2m",
  "precipitation",
  "precipitation_probability",
  "cloud_cover",
  "cloud_cover_low",
  "cloud_cover_mid",
  "cloud_cover_high",
  "wind_speed_10m",
  "wind_direction_10m",
  "pressure_msl",
  "dewpoint_2m",
  "visibility",
  "weather_code",
].join(",");

export interface WeatherAPIResult {
  current: Weather;
  hourly: HourlyWeather[];
  /** ISO timestamps aligned to the hourly entries */
  timestamps: string[];
  fetchedAt: number;
}

/**
 * Fetch real weather data from Open-Meteo for a given location.
 * Returns the most recent 24 hours of hourly data + a "current" snapshot
 * derived from the hour closest to now.
 */
export async function fetchWeatherData(
  lat: number,
  lng: number
): Promise<WeatherAPIResult> {
  const url =
    `${BASE}?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&hourly=${HOURLY_VARS}` +
    `&past_days=1&forecast_days=1` +
    `&temperature_unit=fahrenheit` +
    `&wind_speed_unit=mph` +
    `&precipitation_unit=mm` +
    `&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Open-Meteo ${res.status}: ${res.statusText}`);
  const json = await res.json();

  if (json.error) throw new Error(json.reason || "Open-Meteo error");

  const h = json.hourly;
  const times: string[] = h.time; // ISO strings like "2026-03-24T14:00"

  // Find the index closest to "now"
  const now = Date.now();
  let nowIdx = 0;
  let minDiff = Infinity;
  for (let i = 0; i < times.length; i++) {
    const diff = Math.abs(new Date(times[i]).getTime() - now);
    if (diff < minDiff) {
      minDiff = diff;
      nowIdx = i;
    }
  }

  // Take 24 entries ending at nowIdx (inclusive)
  const startIdx = Math.max(0, nowIdx - 23);
  const endIdx = nowIdx + 1;

  const hourly: HourlyWeather[] = [];
  const timestamps: string[] = [];

  for (let i = startIdx; i < endIdx && i < times.length; i++) {
    const t = new Date(times[i]);
    hourly.push({
      hour: `${String(t.getHours()).padStart(2, "0")}:00`,
      temp: Math.round(h.temperature_2m[i] ?? 0),
      humidity: Math.round(h.relative_humidity_2m[i] ?? 0),
      precip: Math.round((h.precipitation[i] ?? 0) * 10) / 10,
      cloud: Math.round(h.cloud_cover[i] ?? 0),
      cloudLow: Math.round(h.cloud_cover_low[i] ?? 0),
      cloudMid: Math.round(h.cloud_cover_mid[i] ?? 0),
      cloudHigh: Math.round(h.cloud_cover_high[i] ?? 0),
      wind: Math.round(h.wind_speed_10m[i] ?? 0),
      windDir: Math.round(h.wind_direction_10m[i] ?? 0),
      precipProb: Math.round(h.precipitation_probability[i] ?? 0),
    });
    timestamps.push(times[i]);
  }

  // Pad to exactly 24 entries if we got fewer (e.g. near midnight)
  while (hourly.length < 24) {
    hourly.unshift({
      hour: "--:--",
      temp: 0, humidity: 0, precip: 0, cloud: 0,
      cloudLow: 0, cloudMid: 0, cloudHigh: 0,
      wind: 0, windDir: 0, precipProb: 0,
    });
    timestamps.unshift("");
  }

  // Current conditions = the "now" hour
  const ci = nowIdx;
  const current: Weather = {
    temperature: Math.round(h.temperature_2m[ci] ?? 0),
    humidity: Math.round(h.relative_humidity_2m[ci] ?? 0),
    windSpeed: Math.round(h.wind_speed_10m[ci] ?? 0),
    windDir: Math.round(h.wind_direction_10m[ci] ?? 0),
    precipRate: Math.round((h.precipitation[ci] ?? 0) * 10) / 10,
    precipProb: Math.round(h.precipitation_probability[ci] ?? 0),
    cloudCover: Math.round(h.cloud_cover[ci] ?? 0),
    pressure: Math.round(h.pressure_msl[ci] ?? 1013),
    dewpoint: Math.round(h.dewpoint_2m[ci] ?? 0),
    visibility: Math.round((h.visibility[ci] ?? 10000) / 1609.34), // meters → miles
    // Cloud base/top not available from Open-Meteo forecast — estimate from cloud layers
    cloudBase: estimateCloudBase(
      h.temperature_2m[ci] ?? 60,
      h.dewpoint_2m[ci] ?? 40
    ),
    cloudTop: estimateCloudTop(
      h.cloud_cover_high[ci] ?? 0,
      h.cloud_cover_mid[ci] ?? 0
    ),
  };

  return { current, hourly, timestamps, fetchedAt: Date.now() };
}

/** Rough cloud base estimate using temp/dewpoint spread (Espy's equation) */
function estimateCloudBase(tempF: number, dewpointF: number): number {
  const spread = tempF - dewpointF;
  // ~222ft per 1°F spread
  return Math.round(Math.max(1000, spread * 222));
}

/** Rough cloud top estimate from high/mid cloud presence */
function estimateCloudTop(highPct: number, midPct: number): number {
  if (highPct > 50) return 35000 + Math.round(highPct * 50);
  if (midPct > 50) return 20000 + Math.round(midPct * 100);
  return 15000;
}
