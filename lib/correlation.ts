// ─── CORRELATION ENGINE ─────────────────────────────────────────────────────
// Maintains a rolling 24-hour flight snapshot cache and computes
// per-hour correlation metrics between flight activity and weather changes.
// This is the core analytical layer for detecting cloud seeding patterns.

import type { Flight, HourlyWeather, NearbyZone } from "./constants";
import { SEEDING_ZONES } from "./constants";
import { distanceMiles } from "./utils";

// ─── Types ──────────────────────────────────────────────────────────────────

/** A snapshot of flights seen at a particular hour */
export interface FlightSnapshot {
  hour: number;           // 0-23 index matching HourlyWeather
  timestamp: number;      // when this was captured (ms since epoch)
  flights: Flight[];
  seederCount: number;
  totalCount: number;
  seedersInZone: Flight[];
}

/** Per-hour correlation metrics combining flight + weather data */
export interface HourlyCorrelation {
  hour: string;              // "14:00"
  hourIndex: number;         // 0-23
  // Weather metrics
  cloudCover: number;        // 0-100
  cloudDelta: number;        // change from previous hour
  precipProb: number;        // 0-100
  precipRate: number;        // mm/h
  precipDelta: number;       // change from previous hour
  humidity: number;
  // Flight metrics
  totalFlights: number;
  seederCount: number;
  seedersInZone: number;
  // Correlation
  hasData: boolean;          // do we have real flight data for this hour?
  correlationScore: number;  // 0-100 composite
  flags: string[];           // human-readable event flags
}

/** A detected seeding event — the key output */
export interface SeedingEvent {
  id: string;
  timestamp: string;         // ISO or display string
  hourIndex: number;
  type: "seeder_entered" | "cloud_increase" | "precip_onset" | "pattern_match";
  severity: "low" | "medium" | "high";
  summary: string;
  details: string;
  seederCallsigns: string[];
  cloudBefore: number;
  cloudAfter: number;
  precipBefore: number;
  precipAfter: number;
}

// ─── Flight History Cache ───────────────────────────────────────────────────

/** Bucket index from a Date: which of the 24 hourly slots does it fall in? */
function hourBucket(now: Date, captured: Date): number {
  const diffMs = now.getTime() - captured.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);
  // hourIndex 23 = now, 22 = 1h ago, 0 = 23h ago
  const bucket = 23 - Math.floor(Math.min(23, Math.max(0, diffHours)));
  return bucket;
}

/**
 * Insert a new flight poll into the history map.
 * Each hour bucket keeps only the most recent snapshot.
 */
export function cacheFlightSnapshot(
  history: Map<number, FlightSnapshot>,
  flights: Flight[],
  nearbyZones: NearbyZone[],
): Map<number, FlightSnapshot> {
  const now = new Date();
  const bucket = 23; // current poll is always "now"

  const seedersInZone = flights.filter(
    (f) =>
      f.isKnownSeeder &&
      SEEDING_ZONES.some(
        (z) => distanceMiles(f.lat, f.lng, z.lat, z.lng) < z.radius
      )
  );

  const snapshot: FlightSnapshot = {
    hour: bucket,
    timestamp: now.getTime(),
    flights,
    seederCount: flights.filter((f) => f.isKnownSeeder).length,
    totalCount: flights.length,
    seedersInZone,
  };

  const next = new Map(history);
  next.set(bucket, snapshot);

  // Age existing snapshots: shift older ones down if enough time has passed
  // This happens naturally as time progresses — each new poll only writes to bucket 23
  // Older buckets were captured when they were bucket 23, so they stay put.
  // We just need to re-index on the hour boundary.
  const cutoff = now.getTime() - 24 * 60 * 60 * 1000;
  for (const [k, v] of next) {
    if (v.timestamp < cutoff) next.delete(k);
    else {
      const correctBucket = hourBucket(now, new Date(v.timestamp));
      if (correctBucket !== k) {
        next.delete(k);
        next.set(correctBucket, { ...v, hour: correctBucket });
      }
    }
  }

  return next;
}

/** Get the flights for a specific timeline slot, or null if no data */
export function getFlightsForHour(
  history: Map<number, FlightSnapshot>,
  hourIndex: number
): FlightSnapshot | null {
  return history.get(hourIndex) || null;
}

// ─── Correlation Computation ────────────────────────────────────────────────

/**
 * Build the full 24-hour correlation timeline from weather data + flight cache.
 */
export function buildCorrelationTimeline(
  hourlyWeather: HourlyWeather[],
  flightHistory: Map<number, FlightSnapshot>,
): HourlyCorrelation[] {
  return hourlyWeather.map((w, i) => {
    const prev = i > 0 ? hourlyWeather[i - 1] : w;
    const snapshot = flightHistory.get(i);

    const cloudDelta = w.cloud - prev.cloud;
    const precipDelta = w.precip - prev.precip;

    const flags: string[] = [];

    // Flag: seeder present this hour
    if (snapshot && snapshot.seederCount > 0) {
      flags.push(`${snapshot.seederCount} seeder(s) detected`);
    }

    // Flag: significant cloud increase
    if (cloudDelta > 15) {
      flags.push(`Cloud +${cloudDelta}%`);
    }

    // Flag: precipitation onset (was dry, now wet)
    if (prev.precip === 0 && w.precip > 0) {
      flags.push("Precip onset");
    }

    // Flag: seeder was present in a PRIOR hour and weather changed
    for (let lookback = 1; lookback <= 3; lookback++) {
      const priorSnapshot = flightHistory.get(i - lookback);
      if (priorSnapshot && priorSnapshot.seederCount > 0 && cloudDelta > 10) {
        flags.push(`Seeder ${lookback}h prior → cloud increase`);
        break;
      }
    }

    // Composite correlation score for this hour
    let score = 0;
    if (w.cloud > 60) score += 15;
    if (w.humidity > 60) score += 10;
    if (w.precipProb > 30) score += 10;
    if (snapshot?.seederCount && snapshot.seederCount > 0) score += 25;
    if (snapshot?.seedersInZone && snapshot.seedersInZone.length > 0) score += 20;
    if (cloudDelta > 15) score += 10;
    if (prev.precip === 0 && w.precip > 0) score += 10;

    return {
      hour: w.hour,
      hourIndex: i,
      cloudCover: w.cloud,
      cloudDelta,
      precipProb: w.precipProb,
      precipRate: w.precip,
      precipDelta,
      humidity: w.humidity,
      totalFlights: snapshot?.totalCount ?? 0,
      seederCount: snapshot?.seederCount ?? 0,
      seedersInZone: snapshot?.seedersInZone.length ?? 0,
      hasData: !!snapshot,
      correlationScore: Math.min(100, score),
      flags,
    };
  });
}

// ─── Seeding Event Detection ────────────────────────────────────────────────

/**
 * Scan the correlation timeline for notable seeding-indicative patterns.
 */
export function detectSeedingEvents(
  timeline: HourlyCorrelation[],
  flightHistory: Map<number, FlightSnapshot>,
): SeedingEvent[] {
  const events: SeedingEvent[] = [];

  for (let i = 1; i < timeline.length; i++) {
    const curr = timeline[i];
    const prev = timeline[i - 1];

    // Pattern: seeder entered this hour (wasn't in previous)
    if (curr.seederCount > 0 && prev.seederCount === 0 && curr.hasData && prev.hasData) {
      const snapshot = flightHistory.get(i);
      const callsigns = snapshot?.flights
        .filter((f) => f.isKnownSeeder)
        .map((f) => f.callsign) || [];

      events.push({
        id: `enter_${i}`,
        timestamp: curr.hour,
        hourIndex: i,
        type: "seeder_entered",
        severity: "medium",
        summary: `Seeder aircraft entered area`,
        details: `${callsigns.join(", ")} detected at ${curr.hour}. Cloud cover: ${curr.cloudCover}%, Precip prob: ${curr.precipProb}%`,
        seederCallsigns: callsigns,
        cloudBefore: prev.cloudCover,
        cloudAfter: curr.cloudCover,
        precipBefore: prev.precipRate,
        precipAfter: curr.precipRate,
      });
    }

    // Pattern: cloud cover jumped >20% after seeder was present 1-3h ago
    if (curr.cloudDelta > 20) {
      for (let lb = 1; lb <= 3 && i - lb >= 0; lb++) {
        const priorSnap = flightHistory.get(i - lb);
        if (priorSnap && priorSnap.seederCount > 0) {
          const callsigns = priorSnap.flights
            .filter((f) => f.isKnownSeeder)
            .map((f) => f.callsign);

          events.push({
            id: `cloud_${i}_${lb}`,
            timestamp: curr.hour,
            hourIndex: i,
            type: "cloud_increase",
            severity: curr.cloudDelta > 35 ? "high" : "medium",
            summary: `Cloud +${curr.cloudDelta}% after seeder activity`,
            details: `Cloud cover rose from ${prev.cloudCover}% to ${curr.cloudCover}% — ${callsigns.join(", ")} was in area ${lb}h prior`,
            seederCallsigns: callsigns,
            cloudBefore: prev.cloudCover,
            cloudAfter: curr.cloudCover,
            precipBefore: prev.precipRate,
            precipAfter: curr.precipRate,
          });
          break;
        }
      }
    }

    // Pattern: precipitation onset following seeder presence
    if (prev.precipRate === 0 && curr.precipRate > 0) {
      for (let lb = 1; lb <= 4 && i - lb >= 0; lb++) {
        const priorSnap = flightHistory.get(i - lb);
        if (priorSnap && priorSnap.seederCount > 0) {
          const callsigns = priorSnap.flights
            .filter((f) => f.isKnownSeeder)
            .map((f) => f.callsign);

          events.push({
            id: `precip_${i}_${lb}`,
            timestamp: curr.hour,
            hourIndex: i,
            type: "precip_onset",
            severity: "high",
            summary: `Precipitation began ${lb}h after seeder`,
            details: `Precip onset at ${curr.hour} (${curr.precipRate} mm/h). ${callsigns.join(", ")} was in area at ${timeline[i - lb].hour}`,
            seederCallsigns: callsigns,
            cloudBefore: timeline[i - lb].cloudCover,
            cloudAfter: curr.cloudCover,
            precipBefore: 0,
            precipAfter: curr.precipRate,
          });
          break;
        }
      }
    }
  }

  // Deduplicate by id
  const seen = new Set<string>();
  return events.filter((e) => {
    if (seen.has(e.id)) return false;
    seen.add(e.id);
    return true;
  });
}
