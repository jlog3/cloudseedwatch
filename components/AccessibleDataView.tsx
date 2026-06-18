"use client";

// ─── ACCESSIBLE DATA VIEW ─────────────────────────────────────────────────────
// The non-visual backbone of CloudSeedWatch.
//
// The map is a great experience for sighted users, but it is the ONLY path to
// the data — and a click/hover SVG is unusable for screen-reader users, people
// with no vision, and is hostile to keyboard-only and low-vision users. This
// component is a parallel, equal representation of EVERYTHING the map conveys,
// expressed as semantic HTML tables a screen reader can navigate natively.
//
// Design principles enforced here:
//   1. Every datum has at least two sensory channels. Status is never carried
//      by color alone — each cell pairs a text label + a symbol/shape, so it
//      survives colorblindness, grayscale, and screen readers.
//   2. Real <table> semantics: <caption>, scope="col"/"row" headers, so a
//      screen reader announces "Cloud cover, 14:00, 65 percent" in context.
//   3. Sortable headers are real <button>s inside <th aria-sort>, fully
//      keyboard operable, with state announced.
//   4. A polite live region announces refreshes and sort changes without
//      stealing focus.
//   5. Nothing here depends on the map, mouse, or pointer events.
//
// It consumes the SAME derived data the RightPanel/map already compute, so the
// two views can never disagree.

import { useMemo, useRef, useState, useEffect, useId } from "react";
import type { Flight, NearbyZone, HourlyWeather } from "@/lib/constants";
import type { HourlyCorrelation, SeedingEvent } from "@/lib/correlation";
import { windDirLabel } from "@/lib/utils";

// ─── Non-color status encoding ────────────────────────────────────────────────
// Each level carries a word AND a symbol. Color (if shown at all) is the THIRD,
// redundant channel — removing it loses nothing.

type Level = "none" | "low" | "medium" | "high";

const LEVEL_META: Record<Level, { label: string; symbol: string; srLabel: string }> = {
  none: { label: "None", symbol: "—", srLabel: "none" },
  low: { label: "Low", symbol: "▁", srLabel: "low" },
  medium: { label: "Elevated", symbol: "▄", srLabel: "elevated" },
  high: { label: "High", symbol: "█", srLabel: "high" },
};

function scoreLevel(score: number): Level {
  if (score <= 0) return "none";
  if (score > 50) return "high";
  if (score > 25) return "medium";
  return "low";
}

function severityLevel(s: SeedingEvent["severity"]): Level {
  return s === "high" ? "high" : s === "medium" ? "medium" : "low";
}

/**
 * A status pill that encodes meaning in text + symbol (+ optional muted color).
 * The symbol is aria-hidden because the adjacent word already conveys it; this
 * avoids a screen reader reading a meaningless glyph.
 */
function StatusCell({ level, value }: { level: Level; value?: string }) {
  const m = LEVEL_META[level];
  return (
    <span className="csd-status" data-level={level}>
      <span aria-hidden="true" className="csd-status-symbol">{m.symbol}</span>
      <span>{value ?? m.label}</span>
    </span>
  );
}

// ─── Sortable table scaffolding ──────────────────────────────────────────────

type SortDir = "ascending" | "descending" | "none";

interface SortState {
  key: string;
  dir: Exclude<SortDir, "none">;
}

function SortHeader({
  label,
  sortKey,
  sort,
  onSort,
  scope = "col",
  numeric = false,
}: {
  label: string;
  sortKey: string;
  sort: SortState | null;
  onSort: (key: string) => void;
  scope?: "col" | "row";
  numeric?: boolean;
}) {
  const active = sort?.key === sortKey;
  const ariaSort: SortDir = active ? sort!.dir : "none";
  return (
    <th scope={scope} aria-sort={ariaSort} className={numeric ? "csd-num" : undefined}>
      <button
        type="button"
        className="csd-sortbtn"
        onClick={() => onSort(sortKey)}
      >
        <span>{label}</span>
        {/* Arrow is decorative; aria-sort already announces the state */}
        <span aria-hidden="true" className="csd-sortarrow">
          {active ? (sort!.dir === "ascending" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}

function useSorted<T>(rows: T[], sort: SortState | null, getVal: (row: T, key: string) => string | number) {
  return useMemo(() => {
    if (!sort) return rows;
    const sorted = [...rows].sort((a, b) => {
      const av = getVal(a, sort.key);
      const bv = getVal(b, sort.key);
      if (av < bv) return -1;
      if (av > bv) return 1;
      return 0;
    });
    if (sort.dir === "descending") sorted.reverse();
    return sorted;
  }, [rows, sort, getVal]);
}

// ─── Component ────────────────────────────────────────────────────────────────

interface AccessibleDataViewProps {
  locationName: string;
  lat: number;
  lng: number;
  selectedHourLabel: string;
  correlationTimeline: HourlyCorrelation[];
  hourlyWeather: HourlyWeather[];
  flightsInRange: Flight[];
  nearbyZones: NearbyZone[];
  seedingEvents: SeedingEvent[];
  dataSourceLabel: string;
  /** Called when the user activates a row's "focus this hour" / "focus flight". */
  onFocusHour?: (hourIndex: number) => void;
  onFocusFlight?: (flight: Flight) => void;
  onFocusZone?: (zone: NearbyZone) => void;
}

export function AccessibleDataView({
  locationName,
  lat,
  lng,
  selectedHourLabel,
  correlationTimeline,
  hourlyWeather,
  flightsInRange,
  nearbyZones,
  seedingEvents,
  dataSourceLabel,
  onFocusHour,
  onFocusFlight,
  onFocusZone,
}: AccessibleDataViewProps) {
  const liveRef = useRef<HTMLDivElement | null>(null);
  const headingId = useId();

  // Announce data refreshes politely (does not move focus).
  const prevSummary = useRef("");
  useEffect(() => {
    const summary =
      `${flightsInRange.length} aircraft in range, ` +
      `${flightsInRange.filter((f) => f.isKnownSeeder).length} known seeders, ` +
      `${seedingEvents.length} detected events`;
    if (liveRef.current && summary !== prevSummary.current) {
      liveRef.current.textContent = `Data updated for ${locationName}: ${summary}.`;
      prevSummary.current = summary;
    }
  }, [flightsInRange, seedingEvents, locationName]);

  // ── Sort state per table ──
  const [weatherSort, setWeatherSort] = useState<SortState | null>(null);
  const [flightSort, setFlightSort] = useState<SortState | null>({ key: "seeder", dir: "descending" });
  const [zoneSort, setZoneSort] = useState<SortState | null>({ key: "distance", dir: "ascending" });

  const announceSort = (label: string, dir: string) => {
    if (liveRef.current) liveRef.current.textContent = `Sorted by ${label}, ${dir}.`;
  };
  const toggleSort = (
    setter: React.Dispatch<React.SetStateAction<SortState | null>>,
    key: string,
    label: string,
  ) =>
    setter((prev) => {
      const dir: "ascending" | "descending" =
        prev?.key === key && prev.dir === "ascending" ? "descending" : "ascending";
      announceSort(label, dir);
      return { key, dir };
    });

  // ── Weather + correlation, joined by hour (one row per hour) ──
  const weatherRows = useMemo(
    () =>
      correlationTimeline.map((c, i) => ({
        index: i,
        hour: c.hour,
        cloud: c.cloudCover,
        cloudDelta: c.cloudDelta,
        precip: c.precipRate,
        precipProb: c.precipProb,
        humidity: hourlyWeather[i]?.humidity ?? 0,
        wind: hourlyWeather[i]?.wind ?? 0,
        windDir: hourlyWeather[i]?.windDir ?? 0,
        flights: c.hasData ? c.totalFlights : null,
        seeders: c.hasData ? c.seederCount : null,
        score: c.correlationScore,
        flags: c.flags,
      })),
    [correlationTimeline, hourlyWeather],
  );

  const sortedWeather = useSorted(weatherRows, weatherSort, (r, k) => {
    switch (k) {
      case "hour": return r.index;
      case "cloud": return r.cloud;
      case "precip": return r.precip;
      case "score": return r.score;
      case "seeders": return r.seeders ?? -1;
      default: return r.index;
    }
  });

  const sortedFlights = useSorted(flightsInRange, flightSort, (f, k) => {
    switch (k) {
      case "callsign": return f.callsign;
      case "altitude": return f.altitude;
      case "speed": return f.speed;
      case "seeder": return f.isKnownSeeder ? 1 : 0;
      case "operator": return f.operator;
      default: return f.callsign;
    }
  });

  const sortedZones = useSorted(nearbyZones, zoneSort, (z, k) => {
    switch (k) {
      case "distance": return z.distance;
      case "name": return z.name;
      case "status": return z.status;
      case "type": return z.type;
      default: return z.distance;
    }
  });

  const seederCount = flightsInRange.filter((f) => f.isKnownSeeder).length;

  return (
    <section className="csd-a11y" aria-labelledby={headingId}>
      {/* Polite live region — announcements only, visually hidden */}
      <div ref={liveRef} className="csd-sr-only" role="status" aria-live="polite" aria-atomic="true" />

      <header className="csd-a11y-head">
        <h2 id={headingId}>Data tables for {locationName}</h2>
        <p className="csd-a11y-sub">
          {lat.toFixed(4)}°N, {Math.abs(lng).toFixed(4)}°W. Source: {dataSourceLabel}. This is a
          complete, non-visual equivalent of the map. Currently focused hour: {selectedHourLabel}.
        </p>
      </header>

      {/* Skip links so keyboard users jump straight to a table */}
      <nav aria-label="Jump to data table" className="csd-a11y-skips">
        <a href="#csd-tbl-summary">Summary</a>
        <a href="#csd-tbl-weather">Hourly weather &amp; correlation</a>
        <a href="#csd-tbl-flights">Aircraft in range</a>
        <a href="#csd-tbl-zones">Nearby seeding zones</a>
        <a href="#csd-tbl-events">Detected events</a>
      </nav>

      {/* ─── Summary ─────────────────────────────────────────────────────────── */}
      <table id="csd-tbl-summary" className="csd-table">
        <caption>Current summary for {locationName}</caption>
        <tbody>
          <tr>
            <th scope="row">Aircraft in range</th>
            <td className="csd-num">{flightsInRange.length}</td>
          </tr>
          <tr>
            <th scope="row">Known seeder aircraft in range</th>
            <td className="csd-num">
              {seederCount}{" "}
              <StatusCell level={seederCount > 0 ? "high" : "none"} value={seederCount > 0 ? "present" : "none"} />
            </td>
          </tr>
          <tr>
            <th scope="row">Nearest seeding zone</th>
            <td>
              {sortedZones[0]
                ? `${sortedZones[0].name} — ${sortedZones[0].distance} miles (${sortedZones[0].status})`
                : "none"}
            </td>
          </tr>
          <tr>
            <th scope="row">Detected seeding-indicative events</th>
            <td className="csd-num">{seedingEvents.length}</td>
          </tr>
        </tbody>
      </table>

      {/* ─── Hourly weather + correlation ────────────────────────────────────── */}
      <table id="csd-tbl-weather" className="csd-table">
        <caption>
          Hourly weather and correlation — last {weatherRows.length} hours.
          Correlation combines cloud change, precipitation, and nearby seeder presence;
          it indicates co-occurrence, not proof of causation.
        </caption>
        <thead>
          <tr>
            <SortHeader label="Hour" sortKey="hour" sort={weatherSort} onSort={(k) => toggleSort(setWeatherSort, k, "hour")} />
            <SortHeader label="Cloud cover %" sortKey="cloud" numeric sort={weatherSort} onSort={(k) => toggleSort(setWeatherSort, k, "cloud cover")} />
            <th scope="col" className="csd-num">Change</th>
            <SortHeader label="Precip mm/h" sortKey="precip" numeric sort={weatherSort} onSort={(k) => toggleSort(setWeatherSort, k, "precipitation")} />
            <th scope="col" className="csd-num">Precip prob %</th>
            <th scope="col" className="csd-num">Humidity %</th>
            <th scope="col">Wind</th>
            <th scope="col" className="csd-num">Aircraft</th>
            <SortHeader label="Seeders" sortKey="seeders" numeric sort={weatherSort} onSort={(k) => toggleSort(setWeatherSort, k, "seeders")} />
            <SortHeader label="Correlation" sortKey="score" sort={weatherSort} onSort={(k) => toggleSort(setWeatherSort, k, "correlation")} />
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {sortedWeather.map((r) => {
            const deltaText =
              r.cloudDelta > 0 ? `up ${r.cloudDelta}` : r.cloudDelta < 0 ? `down ${Math.abs(r.cloudDelta)}` : "no change";
            return (
              <tr key={r.index}>
                <th scope="row">
                  {onFocusHour ? (
                    <button type="button" className="csd-linkbtn" onClick={() => onFocusHour(r.index)}>
                      {r.hour}
                    </button>
                  ) : (
                    r.hour
                  )}
                </th>
                <td className="csd-num">{r.cloud}</td>
                <td className="csd-num">
                  <span aria-hidden="true">{r.cloudDelta > 0 ? "▲" : r.cloudDelta < 0 ? "▼" : "·"}</span>
                  <span className="csd-sr-only">{deltaText}</span>
                  <span aria-hidden="true"> {r.cloudDelta !== 0 ? Math.abs(r.cloudDelta) : ""}</span>
                </td>
                <td className="csd-num">{r.precip.toFixed(1)}</td>
                <td className="csd-num">{r.precipProb}</td>
                <td className="csd-num">{r.humidity}</td>
                <td>{r.wind} mph {windDirLabel(r.windDir)}</td>
                <td className="csd-num">{r.flights ?? <span className="csd-nodata">no data</span>}</td>
                <td className="csd-num">
                  {r.seeders == null ? (
                    <span className="csd-nodata">no data</span>
                  ) : (
                    <>
                      {r.seeders}{" "}
                      {r.seeders > 0 && <StatusCell level="high" value="seeder" />}
                    </>
                  )}
                </td>
                <td>
                  <StatusCell level={scoreLevel(r.score)} value={`${r.score}/100 ${LEVEL_META[scoreLevel(r.score)].label}`} />
                </td>
                <td>
                  {r.flags.length > 0 ? r.flags.join("; ") : <span className="csd-nodata">—</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* ─── Aircraft in range ───────────────────────────────────────────────── */}
      <table id="csd-tbl-flights" className="csd-table">
        <caption>
          Aircraft currently within about 30 miles — {sortedFlights.length} total, {seederCount} known seeders.
        </caption>
        <thead>
          <tr>
            <SortHeader label="Callsign" sortKey="callsign" sort={flightSort} onSort={(k) => toggleSort(setFlightSort, k, "callsign")} />
            <SortHeader label="Type" sortKey="seeder" sort={flightSort} onSort={(k) => toggleSort(setFlightSort, k, "aircraft type")} />
            <SortHeader label="Operator" sortKey="operator" sort={flightSort} onSort={(k) => toggleSort(setFlightSort, k, "operator")} />
            <SortHeader label="Altitude ft" sortKey="altitude" numeric sort={flightSort} onSort={(k) => toggleSort(setFlightSort, k, "altitude")} />
            <SortHeader label="Speed kts" sortKey="speed" numeric sort={flightSort} onSort={(k) => toggleSort(setFlightSort, k, "speed")} />
            <th scope="col" className="csd-num">Heading</th>
            <th scope="col">Known seeder</th>
          </tr>
        </thead>
        <tbody>
          {sortedFlights.length === 0 ? (
            <tr>
              <td colSpan={7} className="csd-empty">No aircraft in range at this time.</td>
            </tr>
          ) : (
            sortedFlights.map((f) => (
              <tr key={f.id} data-seeder={f.isKnownSeeder ? "true" : undefined}>
                <th scope="row">
                  {onFocusFlight ? (
                    <button type="button" className="csd-linkbtn" onClick={() => onFocusFlight(f)}>
                      {f.callsign}
                    </button>
                  ) : (
                    f.callsign
                  )}
                </th>
                <td>{f.type}</td>
                <td>{f.operator}</td>
                <td className="csd-num">{f.altitude.toLocaleString()}</td>
                <td className="csd-num">{f.speed}</td>
                <td className="csd-num">{f.heading}° {windDirLabel(f.heading)}</td>
                <td>
                  {f.isKnownSeeder ? (
                    <StatusCell level="high" value="Yes — known seeder" />
                  ) : (
                    <StatusCell level="none" value="No" />
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      {/* ─── Nearby seeding zones ────────────────────────────────────────────── */}
      <table id="csd-tbl-zones" className="csd-table">
        <caption>Cloud-seeding program zones, nearest first.</caption>
        <thead>
          <tr>
            <SortHeader label="Zone" sortKey="name" scope="col" sort={zoneSort} onSort={(k) => toggleSort(setZoneSort, k, "zone name")} />
            <th scope="col">State</th>
            <SortHeader label="Distance mi" sortKey="distance" numeric sort={zoneSort} onSort={(k) => toggleSort(setZoneSort, k, "distance")} />
            <SortHeader label="Status" sortKey="status" sort={zoneSort} onSort={(k) => toggleSort(setZoneSort, k, "status")} />
            <SortHeader label="Type" sortKey="type" sort={zoneSort} onSort={(k) => toggleSort(setZoneSort, k, "program type")} />
            <th scope="col">Season</th>
            <th scope="col">Sponsor</th>
          </tr>
        </thead>
        <tbody>
          {sortedZones.map((z) => {
            const active = z.status.toLowerCase().includes("active");
            return (
              <tr key={z.id}>
                <th scope="row">
                  {onFocusZone ? (
                    <button type="button" className="csd-linkbtn" onClick={() => onFocusZone(z)}>
                      {z.name}
                    </button>
                  ) : (
                    z.name
                  )}
                </th>
                <td>{z.state}</td>
                <td className="csd-num">{z.distance}</td>
                <td>
                  <StatusCell level={active ? "medium" : "none"} value={z.status} />
                </td>
                <td>{z.type}</td>
                <td>{z.season}</td>
                <td>{z.sponsor}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* ─── Detected events ─────────────────────────────────────────────────── */}
      <table id="csd-tbl-events" className="csd-table">
        <caption>
          Detected seeding-indicative patterns — {seedingEvents.length} total.
          These flag co-occurrence of seeder aircraft and weather change; they are leads for
          review, not confirmed operations.
        </caption>
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Severity</th>
            <th scope="col">Summary</th>
            <th scope="col">Aircraft</th>
            <th scope="col" className="csd-num">Cloud before → after</th>
            <th scope="col">Detail</th>
          </tr>
        </thead>
        <tbody>
          {seedingEvents.length === 0 ? (
            <tr>
              <td colSpan={6} className="csd-empty">
                No seeding-indicative patterns detected in the current data window.
              </td>
            </tr>
          ) : (
            seedingEvents.map((e) => (
              <tr key={e.id}>
                <th scope="row">{e.timestamp}</th>
                <td>
                  <StatusCell level={severityLevel(e.severity)} value={e.severity} />
                </td>
                <td>{e.summary}</td>
                <td>{e.seederCallsigns.length > 0 ? e.seederCallsigns.join(", ") : "—"}</td>
                <td className="csd-num">
                  {e.cloudBefore}% <span aria-hidden="true">→</span>
                  <span className="csd-sr-only">to</span> {e.cloudAfter}%
                </td>
                <td>{e.details}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </section>
  );
}
