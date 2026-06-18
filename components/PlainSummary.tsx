"use client";

import { Btn, StatusPill, levelFromScore, type Level } from "./ui";
import type { NearbyZone } from "@/lib/constants";

// ─── PlainSummary ─────────────────────────────────────────────────────────────
// The answer-first hero of the resident-facing flow. It states, in plain
// language, what's happening near the user right now — leading with verifiable
// facts (how many known seeding aircraft are nearby) and treating the
// correlation score as a *lead, not a verdict*. Everything heavier (the map,
// charts, raw tables) lives below and behind this, reached on demand.
//
// Accessible + colorblind-safe by construction: a real heading, the Phase-A
// StatusPill (word + symbol + color, no meaning on hue alone), plain-language
// stats, a native <details> for "how this works", and a single clear action.

interface PlainSummaryProps {
  locationName: string;
  correlationScore: number; // 0–100
  seedersInZoneCount: number; // known seeding aircraft currently in an active zone
  flightsInRangeCount: number; // any aircraft within ~30 mi right now
  nearbyZones: NearbyZone[];
  cloudCover: number; // %
  precipProb: number; // %
  hoursWithFlightData: number; // data sufficiency (of 24)
  dataLive: boolean; // live feed vs estimated
  onSeeDetails: () => void; // e.g. switch to the full data tables
}

// Plain words for the signal strength — friendlier than "elevated / high".
const PLAIN_SIGNAL: Record<Level, string> = {
  none: "No signal",
  low: "Low",
  medium: "Notable",
  high: "Strong",
};

// A calm accent per level (decorative only — the StatusPill carries meaning).
const ACCENT: Record<Level, string> = {
  none: "#64748b",
  low: "#60a5fa",
  medium: "#fbbf24",
  high: "#f87171",
};

export function PlainSummary({
  locationName,
  correlationScore,
  seedersInZoneCount,
  flightsInRangeCount,
  nearbyZones,
  cloudCover,
  precipProb,
  hoursWithFlightData,
  dataLive,
  onSeeDetails,
}: PlainSummaryProps) {
  const enoughData = hoursWithFlightData >= 2;
  const activeZone =
    nearbyZones.find((z) => z.status?.includes("Active")) ?? null;

  // Signal level. Presence of known seeders nearby raises it (a verifiable fact),
  // but never states seeding as confirmed.
  let level: Level = enoughData ? levelFromScore(correlationScore) : "none";
  if (seedersInZoneCount > 0) {
    level = correlationScore > 50 ? "high" : "medium";
  }

  let headline: string;
  let meaning: string;
  let signalWord = PLAIN_SIGNAL[level];

  if (!enoughData) {
    signalWord = "Collecting";
    headline = `We don't have enough recent data to assess ${locationName} yet.`;
    meaning =
      "Flight and weather data are still coming in. Check back shortly, or open the full data to see what's been collected so far.";
  } else if (seedersInZoneCount > 0) {
    headline = `${seedersInZoneCount} known seeding aircraft ${seedersInZoneCount === 1 ? "is" : "are"} flying near ${locationName} right now.`;
    meaning =
      "Aircraft positions are a fact; seeding itself isn't confirmed. This is the strongest signal this tool tracks — open the details to see the flights and the weather around them.";
  } else if (level === "high" || level === "medium") {
    headline = `Conditions near ${locationName} loosely match cloud-seeding patterns.`;
    meaning =
      "No known seeding aircraft are nearby right now, so this is a pattern, not proof. Open the details to see what's driving it.";
  } else {
    headline = `No signs of active cloud seeding near ${locationName} right now.`;
    meaning =
      flightsInRangeCount === 0
        ? "No aircraft are within about 30 miles right now, and the weather pattern looks ordinary."
        : "No known seeding aircraft are nearby, and the weather pattern looks ordinary.";
  }

  const stats: string[] = [
    `${cloudCover}% cloud cover`,
    `${precipProb}% chance of rain`,
    activeZone
      ? `Nearest active program: ${activeZone.name}${activeZone.distance != null ? ` (${Math.round(activeZone.distance)} mi)` : ""}`
      : "No active programs within range",
  ];

  return (
    <section
      aria-labelledby="plain-summary-heading"
      className="mx-4 mt-4 mb-1 rounded-xl border border-slate-700/60 bg-slate-900/70 backdrop-blur-sm overflow-hidden"
      style={{ borderLeft: `4px solid ${ACCENT[level]}` }}
    >
      <div className="px-5 py-4">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <StatusPill level={level} value={signalWord} />
              {!dataLive && (
                <span className="text-[10px] text-slate-500">
                  based on estimated data
                </span>
              )}
            </div>
            <h2
              id="plain-summary-heading"
              style={{ fontFamily: "'DM Sans', sans-serif" }}
              className="text-[17px] sm:text-lg font-bold text-slate-100 leading-snug tracking-tight m-0"
            >
              {headline}
            </h2>
            <p className="text-[12px] text-slate-400 leading-relaxed mt-2 max-w-prose">
              {meaning}
            </p>
          </div>

          <div className="shrink-0">
            <Btn
              active
              onClick={onSeeDetails}
              label="See the full data and weather behind this assessment"
              className="px-3.5 py-2"
            >
              See the full data
            </Btn>
          </div>
        </div>

        {/* Plain-language facts. Each is text first — no meaning rides on color. */}
        <ul className="flex flex-wrap gap-x-5 gap-y-1.5 mt-3.5 list-none p-0 m-0">
          {stats.map((s) => (
            <li
              key={s}
              className="text-[11px] text-slate-300 tabular-nums flex items-center gap-1.5"
            >
              <span aria-hidden="true" className="text-slate-600">
                •
              </span>
              {s}
            </li>
          ))}
        </ul>

        {/* Progressive disclosure: native <details> is keyboard- and
            screen-reader-accessible with no extra wiring. */}
        <details className="mt-3 group">
          <summary className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer select-none inline-flex items-center gap-1 w-fit">
            <span className="transition-transform group-open:rotate-90" aria-hidden="true">
              ▸
            </span>
            How is this detected?
          </summary>
          <p className="text-[11px] text-slate-500 leading-relaxed mt-2 max-w-prose">
            This tool lines up two public data sources — aircraft tracked by
            ADS-B and hour-by-hour weather — and looks for the fingerprint of
            cloud seeding: known seeding aircraft flying through seedable clouds,
            followed by changes in precipitation. A higher signal flags a
            pattern worth a closer look. It is not proof that seeding occurred.
          </p>
        </details>
      </div>
    </section>
  );
}
