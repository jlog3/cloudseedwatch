"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Search, Cloud, Plane, Radar as RadarIcon, Satellite,
  Clock, RefreshCw, MapPin, Settings, Menu, Play, Pause,
  ZoomIn, ZoomOut, Crosshair, Image, AlertTriangle, Database, LayoutDashboard,
} from "lucide-react";

import { COLORS, DEFAULT_LOCATION, GEOCODE_DB, SEEDING_ZONES } from "@/lib/constants";
import type { Location, Flight, NearbyZone, Layers, Weather, HourlyWeather } from "@/lib/constants";
import { distanceMiles, formatClock, formatTimeLabel, getLocalTzAbbrev } from "@/lib/utils";
import {
  generateFlights,
  buildSatelliteFrames,
  buildTimelineBars,
  generateWeatherFallback,
  generateHourlyFallback,
} from "@/lib/generators";
import type { SatelliteFrame } from "@/lib/generators";
import { fetchWeatherData } from "@/lib/weather-api";
import { fetchFlights as fetchFlightsAPI } from "@/lib/flights-api";
import {
  collectorConfigured,
  fetchCorrelateFromCollector,
  fetchFlightsFromCollector,
} from "@/lib/collector-api";
import {
  cacheFlightSnapshot,
  getFlightsForHour,
  buildCorrelationTimeline,
  detectSeedingEvents,
} from "@/lib/correlation";
import type { FlightSnapshot, HourlyCorrelation, SeedingEvent } from "@/lib/correlation";

import { Btn, Badge } from "@/components/ui";
import { SimulatedMap } from "@/components/SimulatedMap";
import { SettingsModal } from "@/components/SettingsModal";
import { FlightPopup, ZonePopup } from "@/components/Popups";
import { Sidebar } from "@/components/Sidebar";
import { RightPanel } from "@/components/RightPanel";
import { DataExplorer } from "@/components/DataExplorer";
import { PlainSummary } from "@/components/PlainSummary";
import { AccessibleDataView } from "@/components/AccessibleDataView";
import { Table2, Map as MapIcon } from "lucide-react";

// ─── Config ───────────────────────────────────────────────────────────────────
// GOES is used as a CONUS reference thumbnail only — NOT as a map overlay.
const GOES_BASE = "https://cdn.star.nesdis.noaa.gov/GOES16/ABI/CONUS/GEOCOLOR";
const GOES_THUMB_SIZE = "625x375";
const SAT_REFRESH_MS = 5 * 60 * 1000;
const WEATHER_REFRESH_MS = 5 * 60 * 1000;

export default function Dashboard() {
  const [mounted, setMounted] = useState(false);
  const [location, setLocation] = useState<Location>(DEFAULT_LOCATION);
  const [searchQuery, setSearchQuery] = useState("");
  const [utcTime, setUtcTime] = useState(new Date());
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedFlight, setSelectedFlight] = useState<Flight | null>(null);
  const [selectedZone, setSelectedZone] = useState<NearbyZone | null>(null);
  const [timeSlider, setTimeSlider] = useState(23);
  const [isPlaying, setIsPlaying] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [geeToken, setGeeToken] = useState("");
  const [adsbKey, setAdsbKey] = useState("");
  const [dataSeed, setDataSeed] = useState(42);
  const [mapZoom, setMapZoom] = useState(8);
  const [useLocalTime, setUseLocalTime] = useState(true);
  const [showSatStrip, setShowSatStrip] = useState(true);
  const [dataExplorerOpen, setDataExplorerOpen] = useState(false);
  // Which primary view is shown: the visual map, or the accessible data tables.
  // Tables are a complete, equal alternative — not a degraded fallback.
  const [viewMode, setViewMode] = useState<"map" | "tables">("map");
  const [expertMode, setExpertMode] = useState(false);

  // ─── Real weather data state ────────────────────────────────────────────────
  const [weather, setWeather] = useState<Weather>(() => generateWeatherFallback(42));
  const [hourlyWeather, setHourlyWeather] = useState<HourlyWeather[]>(() => generateHourlyFallback(92));
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [weatherLive, setWeatherLive] = useState(false);
  // Where the current data came from: the collector API, the direct live
  // upstreams (Open-Meteo/OpenSky), or local simulation fallback.
  const [dataSource, setDataSource] = useState<"collector" | "live" | "sim">("sim");

  // Per-hour flight counts from the collector's /api/correlate, indexed by the
  // same 24-slot timeline the weather uses. Lets the timeline show historical
  // flight activity even before the browser has polled live data itself.
  const [collectorFlightCounts, setCollectorFlightCounts] = useState<
    { total: number; seeders: number; callsigns: string[] }[]
  >([]);

  // ─── Derived from weather data ──────────────────────────────────────────────
  const satelliteFrames = useMemo<SatelliteFrame[]>(
    () => buildSatelliteFrames(hourlyWeather),
    [hourlyWeather]
  );
  const timelineBars = useMemo(() => buildTimelineBars(hourlyWeather), [hourlyWeather]);
  const currentSatFrame = satelliteFrames[timeSlider] || satelliteFrames[23];

  // ─── GOES CONUS reference image (NOT used as map overlay) ─────────────────
  const [goesThumbUrl, setGoesThumbUrl] = useState("");
  const [goesLoaded, setGoesLoaded] = useState(false);

  const [layers, setLayers] = useState<Layers>({
    satellite: { on: true, opacity: 0.6 },
    flights: { on: true, opacity: 1.0 },
    radar: { on: true, opacity: 0.5 },
    weather: { on: true, opacity: 0.7 },
    seedingZones: { on: true, opacity: 0.4 },
  });

  const isLiveFrame = timeSlider === 23;

  // ─── Real flight data state ──────────────────────────────────────────────────
  const [liveFlights, setLiveFlights] = useState<Flight[]>(() => generateFlights(location, 42));
  const [flightsLive, setFlightsLive] = useState(false);
  const [flightsError, setFlightsError] = useState<string | null>(null);
  const [flightHistory, setFlightHistory] = useState<Map<number, FlightSnapshot>>(() => new Map());

  // Flights shown on the map depend on the timeline position
  const flights = useMemo(() => {
    if (timeSlider === 23) return liveFlights;
    const snapshot = getFlightsForHour(flightHistory, timeSlider);
    return snapshot?.flights ?? [];
  }, [timeSlider, liveFlights, flightHistory]);

  const flightSnapshotForHour = useMemo(
    () => getFlightsForHour(flightHistory, timeSlider),
    [flightHistory, timeSlider]
  );

  const mapCenter = useMemo<[number, number]>(() => [location.lat, location.lng], [location]);

  const nearbyZones = useMemo<NearbyZone[]>(
    () =>
      SEEDING_ZONES.map((z) => ({
        ...z,
        distance: Math.round(distanceMiles(location.lat, location.lng, z.lat, z.lng)),
      })).sort((a, b) => a.distance - b.distance),
    [location]
  );

  const activeFlightsInRange = useMemo(
    () => flights.filter((f) => distanceMiles(location.lat, location.lng, f.lat, f.lng) < 31),
    [flights, location]
  );

  const seedersInZone = useMemo(
    () =>
      flights.filter(
        (f) =>
          f.isKnownSeeder &&
          SEEDING_ZONES.some((z) => distanceMiles(f.lat, f.lng, z.lat, z.lng) < z.radius)
      ),
    [flights]
  );

  const correlationScore = useMemo(() => {
    let score = 0;
    if (weather.cloudCover > 60) score += 20;
    if (weather.humidity > 60) score += 15;
    if (weather.precipProb > 30) score += 15;
    if (seedersInZone.length > 0) score += 30;
    if (nearbyZones[0]?.distance < 100) score += 20;
    return Math.min(score, 100);
  }, [weather, seedersInZone, nearbyZones]);

  const correlationColor =
    correlationScore > 50
      ? COLORS.seedRed
      : correlationScore > 25
        ? COLORS.amber
        : COLORS.green;

  // ─── Correlation analysis ──────────────────────────────────────────────────
  const correlationTimeline = useMemo<HourlyCorrelation[]>(
    () => buildCorrelationTimeline(hourlyWeather, flightHistory),
    [hourlyWeather, flightHistory]
  );
  const seedingEvents = useMemo<SeedingEvent[]>(
    () => detectSeedingEvents(correlationTimeline, flightHistory),
    [correlationTimeline, flightHistory]
  );
  const hoursWithFlightData = useMemo(
    () => Array.from(flightHistory.keys()).length,
    [flightHistory]
  );

  const tzLabel = useMemo(() => (useLocalTime ? getLocalTzAbbrev() : "UTC"), [useLocalTime]);
  const timeLabel = useMemo(() => {
    const d = new Date(utcTime);
    if (useLocalTime) {
      d.setHours(d.getHours() - (23 - timeSlider));
    } else {
      d.setUTCHours(d.getUTCHours() - (23 - timeSlider));
    }
    return formatTimeLabel(d, useLocalTime);
  }, [utcTime, timeSlider, useLocalTime]);

  // ─── Weather data fetch ─────────────────────────────────────────────────────
  // Preference order: collector /api/correlate → live Open-Meteo → simulation.
  const doFetchWeather = useCallback(async (loc: Location) => {
    setWeatherLoading(true);
    setWeatherError(null);

    // 1) Try the collector first (gives real historical hourly weather AND the
    //    per-hour flight counts the browser-only path never had).
    if (collectorConfigured()) {
      try {
        const result = await fetchCorrelateFromCollector(loc.lat, loc.lng, 24);
        setWeather(result.current);
        setHourlyWeather(result.hourly);
        setCollectorFlightCounts(result.flightCounts);
        setWeatherLive(true);
        setDataSource("collector");
        setWeatherError(null);
        return;
      } catch (err: any) {
        console.warn("Collector weather unavailable, trying live:", err.message);
        // fall through to live
      } finally {
        setWeatherLoading(false);
      }
    }

    // 2) Direct live Open-Meteo.
    try {
      const result = await fetchWeatherData(loc.lat, loc.lng);
      setWeather(result.current);
      setHourlyWeather(result.hourly);
      setCollectorFlightCounts([]); // no collector counts on the live path
      setWeatherLive(true);
      setDataSource((prev) => (prev === "collector" ? "collector" : "live"));
      setWeatherError(null);
    } catch (err: any) {
      console.warn("Weather fetch failed, using fallback:", err.message);
      setWeatherError(err.message || "Fetch failed");
      setWeatherLive((prev) => {
        if (!prev) {
          setWeather(generateWeatherFallback(Date.now() % 10000));
          setHourlyWeather(generateHourlyFallback(Date.now() % 10000));
          setDataSource("sim");
        }
        return prev;
      });
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  // ─── Flight data fetch ──────────────────────────────────────────────────────
  // Preference order: collector /api/flights → live OpenSky → simulation.
  // Using the collector also avoids every visitor hammering OpenSky's
  // rate-limited anonymous endpoint directly from their own IP.
  const doFetchFlights = useCallback(async (loc: Location) => {
    setFlightsError(null);

    if (collectorConfigured()) {
      try {
        const result = await fetchFlightsFromCollector(loc.lat, loc.lng, 2, 6);
        setLiveFlights(result.flights);
        setFlightsLive(true);
        if (result.flights.length > 0) {
          setFlightHistory((prev) =>
            cacheFlightSnapshot(prev, result.flights, nearbyZones)
          );
        }
        return;
      } catch (err: any) {
        console.warn("Collector flights unavailable, trying live:", err.message);
        // fall through to live OpenSky
      }
    }

    try {
      const result = await fetchFlightsAPI(loc.lat, loc.lng);
      setLiveFlights(result.flights);
      setFlightsLive(true);
      if (result.flights.length > 0) {
        setFlightHistory((prev) =>
          cacheFlightSnapshot(prev, result.flights, nearbyZones)
        );
      }
    } catch (err: any) {
      console.warn("Flight fetch failed, using fallback:", err.message);
      setFlightsError(err.message || "Fetch failed");
      setFlightsLive((prev) => {
        if (!prev) {
          setLiveFlights(generateFlights(loc, Date.now() % 10000));
        }
        return prev;
      });
    }
  }, [nearbyZones]);

  // ─── Effects ────────────────────────────────────────────────────────────────
  useEffect(() => {
    setMounted(true);
    const t = setInterval(() => setUtcTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    doFetchWeather(location);
    const t = setInterval(() => doFetchWeather(location), WEATHER_REFRESH_MS);
    return () => clearInterval(t);
  }, [location, doFetchWeather]);

  useEffect(() => {
    doFetchFlights(location);
    const t = setInterval(() => doFetchFlights(location), 30000);
    return () => clearInterval(t);
  }, [location, doFetchFlights]);

  // GOES reference thumbnail refresh
  useEffect(() => {
    const refresh = () => {
      setGoesThumbUrl(`${GOES_BASE}/${GOES_THUMB_SIZE}.jpg?t=${Date.now()}`);
      setGoesLoaded(false);
    };
    refresh();
    const t = setInterval(refresh, SAT_REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(() => setDataSeed((s) => s + 1), 120000);
    return () => clearInterval(t);
  }, [autoRefresh]);

  useEffect(() => {
    if (!isPlaying) return;
    const t = setInterval(() => {
      setTimeSlider((prev) => {
        if (prev >= 23) { setIsPlaying(false); return 23; }
        return prev + 1;
      });
    }, 800);
    return () => clearInterval(t);
  }, [isPlaying]);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleSearch = useCallback(() => {
    if (!searchQuery.trim()) return;
    const key = searchQuery.toLowerCase().trim();
    const match = Object.keys(GEOCODE_DB).find((k) => key.includes(k));
    if (match) {
      setLocation(GEOCODE_DB[match]);
      setDataSeed((s) => s + 1);
      setFlightHistory(new Map());
    }
    setSearchQuery("");
  }, [searchQuery]);

  const toggleLayer = (key: keyof Layers) =>
    setLayers((prev) => ({ ...prev, [key]: { ...prev[key], on: !prev[key].on } }));
  const setLayerOpacity = (key: keyof Layers, val: number) =>
    setLayers((prev) => ({ ...prev, [key]: { ...prev[key], opacity: val } }));

  // ─── Satellite thumbnail ──────────────────────────────────────────────────
  const SatThumb = ({ index, active }: { index: number; active: boolean }) => {
    const frame = satelliteFrames[index];
    if (!frame) return null;
    const snapshot = getFlightsForHour(flightHistory, index);
    const hasFlightData = !!snapshot;

    return (
      <div
        className={`
          shrink-0 rounded overflow-hidden cursor-pointer border transition-all duration-150 relative
          ${active
            ? "border-blue-500/70 shadow-lg shadow-blue-500/20 ring-1 ring-blue-500/30"
            : "border-slate-700/40 hover:border-slate-600/60 opacity-60 hover:opacity-90"
          }
        `}
        style={{ width: 48, height: 30 }}
        onClick={() => setTimeSlider(index)}
        title={`${hourlyWeather[index]?.hour || "?"} — ${frame.coverage}% cloud${hasFlightData ? ` — ${snapshot!.totalCount} aircraft` : " — no flight data"}`}
      >
        <svg viewBox="0 0 48 30" className="w-full h-full block">
          <rect width={48} height={30} fill="#0a1628" />
          {frame.clouds.map((c, i) => (
            <ellipse
              key={i}
              cx={(c.cx / 100) * 48}
              cy={(c.cy / 100) * 30}
              rx={c.rx * 0.35}
              ry={c.ry * 0.35}
              fill={`rgba(140,170,210,${(c.opacity * 0.7).toFixed(2)})`}
            />
          ))}
          <text x={2} y={8} fill="rgba(148,163,184,0.7)" fontSize={5} fontFamily="monospace">
            {frame.coverage}%
          </text>
          {/* Flight-data indicator: SHAPE encodes seeder vs none, not color alone.
              Triangle = a known seeder was present; circle = aircraft but no seeder. */}
          {hasFlightData && snapshot!.seederCount > 0 && (
            <polygon points="44,1.5 46.5,6 41.5,6" fill={COLORS.seedRed} opacity={0.95} />
          )}
          {hasFlightData && snapshot!.seederCount === 0 && (
            <circle cx={44} cy={4} r={2.3} fill={COLORS.green} opacity={0.85} />
          )}
          {!hasFlightData && index !== 23 && (
            <text x={24} y={26} textAnchor="middle" fill="rgba(100,116,139,0.5)" fontSize={4} fontFamily="monospace">
              no ADS-B
            </text>
          )}
        </svg>
        {index === 23 && (
          <div className="absolute bottom-0 right-0 bg-emerald-500/90 text-[5px] text-white font-bold px-1 py-px rounded-tl tracking-wider">
            NOW
          </div>
        )}
      </div>
    );
  };

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      className="font-mono text-slate-200 min-h-screen flex flex-col bg-[#0b1120]"
      style={{ fontFamily: "'JetBrains Mono', 'SF Mono', 'Cascadia Code', monospace" }}
    >
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        geeToken={geeToken}
        setGeeToken={setGeeToken}
        adsbKey={adsbKey}
        setAdsbKey={setAdsbKey}
        useLocalTime={useLocalTime}
        setUseLocalTime={setUseLocalTime}
      />

      <DataExplorer
        open={dataExplorerOpen}
        onClose={() => setDataExplorerOpen(false)}
        defaultLat={location.lat}
        defaultLng={location.lng}
        defaultLocationName={location.name}
      />

      {/* ─── TOP NAVBAR ─── */}
      <header className="flex items-center gap-3 px-4 py-2 border-b border-slate-800/80 bg-[#0f172a]/90 backdrop-blur-sm flex-wrap">
        <div className="flex items-center gap-2 shrink-0">
          {expertMode && (
            <button type="button" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label={sidebarOpen ? "Hide layers and activity panel" : "Show layers and activity panel"} aria-expanded={sidebarOpen} aria-controls="csd-sidebar-region" className="bg-transparent border-none cursor-pointer text-slate-400 hover:text-white p-1 flex transition-colors rounded-md hover:bg-slate-800/60">
              <Menu size={18} aria-hidden="true" />
            </button>
          )}
          <div className="flex items-center gap-2">
            <div className="relative">
              <Cloud size={18} className="text-blue-500" />
              <div className="absolute inset-0 blur-md bg-blue-500/30 rounded-full" />
            </div>
            <h1 style={{ fontFamily: "'DM Sans', sans-serif" }} className="font-bold text-[15px] text-slate-100 whitespace-nowrap tracking-tight m-0 leading-none">
              Cloud<span className="text-blue-400">Seed</span>Watch
            </h1>
            <span className="hidden md:inline text-[10px] text-slate-500 whitespace-nowrap leading-none border-l border-slate-700/50 pl-2">
              Public cloud-seeding tracker
            </span>
          </div>
        </div>

        <div role="search" className="relative flex-1 max-w-xs min-w-[140px]">
          <label htmlFor="loc-search" className="csd-sr-only">Search U.S. locations</label>
          <Search size={14} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input id="loc-search" type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search U.S. location..." className="w-full py-1.5 pl-8 pr-3 text-xs rounded-lg border border-slate-700/50 bg-slate-800/50 text-slate-200 outline-none font-mono focus:border-blue-500/40 focus:ring-1 focus:ring-blue-500/15 transition-all placeholder:text-slate-600" />
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
          <MapPin size={12} className="text-blue-400" />
          <span className="font-semibold text-slate-200">{location.name}</span>
          <span className="opacity-30">|</span>
          <span className="tabular-nums text-slate-500">{location.lat.toFixed(2)}°N {Math.abs(location.lng).toFixed(2)}°W</span>
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          <div aria-live="polite" aria-atomic="true" className="flex items-center gap-2">
            {(weatherLive || flightsLive) && (
              <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
                <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400 csd-live-dot" />
                <span>
                  <span className="csd-sr-only">Data source: </span>
                  {dataSource === "collector"
                    ? "Collector DB"
                    : [weatherLive && "Weather", flightsLive && "ADS-B"].filter(Boolean).join(" + ")}
                  <span className="csd-sr-only"> — live feed</span>
                </span>
              </div>
            )}
            {(weatherError || flightsError) && !weatherLive && !flightsLive && (
              <div className="flex items-center gap-1 text-[10px] text-amber-400" title={weatherError || flightsError || ""}>
                <AlertTriangle size={10} aria-hidden="true" />
                <span>Offline<span className="csd-sr-only"> — showing simulated data, no live feed</span></span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <Clock size={12} className="text-slate-500" />
            <span className="tabular-nums">{mounted ? formatClock(utcTime, useLocalTime) : "--:--:--"} {tzLabel}</span>
          </div>
          <Btn active={autoRefresh} pressed={autoRefresh} label="Auto-refresh data" onClick={() => setAutoRefresh(!autoRefresh)} title="Auto-refresh every 60s">
            <RefreshCw size={12} aria-hidden="true" /><span>{autoRefresh ? "Live" : "Paused"}</span>
            {autoRefresh && <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50 csd-live-dot" />}
          </Btn>
          <Btn
            active={expertMode}
            pressed={expertMode}
            label={expertMode ? "Switch to simple view" : "Switch to expert view with analysis panels"}
            onClick={() => setExpertMode((v) => !v)}
            title={expertMode ? "Simple view" : "Expert view"}
          >
            <LayoutDashboard size={13} aria-hidden="true" />
            <span>{expertMode ? "Simple" : "Expert"}</span>
          </Btn>
          <Btn
            active={viewMode === "tables"}
            label={viewMode === "map" ? "Switch to data tables view" : "Switch to map view"}
            onClick={() => setViewMode((v) => (v === "map" ? "tables" : "map"))}
            title={viewMode === "map" ? "Switch to accessible data tables" : "Switch to map view"}
          >
            {viewMode === "map" ? <Table2 size={13} aria-hidden="true" /> : <MapIcon size={13} aria-hidden="true" />}
            <span>{viewMode === "map" ? "Tables" : "Map"}</span>
          </Btn>
          {expertMode && (
            <Btn onClick={() => setDataExplorerOpen(true)} label="Open data explorer and download" title="Data Explorer & Download">
              <Database size={13} aria-hidden="true" />
            </Btn>
          )}
          <Btn onClick={() => setSettingsOpen(true)} label="Open settings" title="Settings"><Settings size={13} aria-hidden="true" /></Btn>
        </div>
      </header>

      {/* ─── MAIN CONTENT ─── */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {expertMode && sidebarOpen && (
          <aside id="csd-sidebar-region" aria-label="Map layers and nearby activity" className="shrink-0">
            <Sidebar layers={layers} toggleLayer={toggleLayer} setLayerOpacity={setLayerOpacity}
              flights={flights} activeFlightsInRange={activeFlightsInRange} nearbyZones={nearbyZones}
              selectedFlight={selectedFlight} setSelectedFlight={setSelectedFlight} setSelectedZone={setSelectedZone} />
          </aside>
        )}

        <main id="main" tabIndex={-1} aria-label="Map and data views" className="flex-1 flex flex-col min-w-0 outline-none">
          {viewMode === "tables" ? (
            <div className="flex-1 overflow-y-auto csd-scroll">
              <AccessibleDataView
                locationName={location.name}
                lat={location.lat}
                lng={location.lng}
                selectedHourLabel={mounted ? timeLabel : "—"}
                correlationTimeline={correlationTimeline}
                hourlyWeather={hourlyWeather}
                flightsInRange={activeFlightsInRange}
                nearbyZones={nearbyZones}
                seedingEvents={seedingEvents}
                dataSourceLabel={
                  dataSource === "collector" ? "Collector database"
                  : dataSource === "live" ? "Live Open-Meteo + OpenSky"
                  : "Simulated (no live data)"
                }
                onFocusHour={(i) => { setTimeSlider(i); setViewMode("map"); }}
                onFocusFlight={(f) => { setSelectedFlight(f); setSelectedZone(null); setViewMode("map"); }}
                onFocusZone={(z) => { setSelectedZone(z); setSelectedFlight(null); setViewMode("map"); }}
              />
            </div>
          ) : (
          <>
          <PlainSummary
            locationName={location.name}
            correlationScore={correlationScore}
            seedersInZoneCount={seedersInZone.length}
            flightsInRangeCount={activeFlightsInRange.length}
            nearbyZones={nearbyZones}
            cloudCover={weather.cloudCover}
            precipProb={weather.precipProb}
            hoursWithFlightData={hoursWithFlightData}
            dataLive={weatherLive || flightsLive}
            onSeeDetails={() => setViewMode("tables")}
          />
          {/* Map — SVG cloud layer is the primary view, driven by real Open-Meteo data */}
          <div role="group" aria-label="Interactive cloud and aircraft map. For a screen-reader-friendly version of this data, switch to the Tables view in the toolbar." className="flex-1 relative min-h-[300px] overflow-hidden">
            <SimulatedMap
              center={mapCenter} zoom={mapZoom} flights={flights} layers={layers}
              seedingZones={nearbyZones.slice(0, 8)}
              onSelectFlight={(f) => { setSelectedFlight(f); setSelectedZone(null); }}
              onSelectZone={(z) => { setSelectedZone(z); setSelectedFlight(null); }}
              selectedFlight={selectedFlight} selectedZone={selectedZone}
              location={location} satelliteFrame={currentSatFrame}
            />

            <div className="absolute top-3 left-3 flex flex-col gap-1 z-10">
              <Btn onClick={() => setMapZoom((z) => Math.min(z + 1, 14))} label="Zoom in" className="px-2 py-1.5"><ZoomIn size={14} aria-hidden="true" /></Btn>
              <Btn onClick={() => setMapZoom((z) => Math.max(z - 1, 4))} label="Zoom out" className="px-2 py-1.5"><ZoomOut size={14} aria-hidden="true" /></Btn>
              <Btn onClick={() => setMapZoom(8)} label="Reset map view" className="px-2 py-1.5" title="Reset view"><Crosshair size={14} aria-hidden="true" /></Btn>
            </div>

            {/* Badges — plain language for everyone */}
            <div className="absolute bottom-3 left-3 flex gap-1.5 z-10">
              <Badge variant={weatherLive ? "active" : "info"}>
                <Satellite size={9} aria-hidden="true" /> {
                  currentSatFrame.coverage >= 88 ? "Overcast"
                  : currentSatFrame.coverage >= 63 ? "Mostly cloudy"
                  : currentSatFrame.coverage >= 38 ? "Partly cloudy"
                  : currentSatFrame.coverage >= 13 ? "Mostly clear"
                  : "Clear"
                } · {currentSatFrame.coverage}%{!weatherLive && " · est"}
              </Badge>
              <Badge variant={flightsLive ? "active" : "info"}>
                <Plane size={9} aria-hidden="true" /> {flights.length} plane{flights.length === 1 ? "" : "s"} nearby
                {!isLiveFrame && !flightSnapshotForHour && " · no data"}
                {!isLiveFrame && flightSnapshotForHour && " · cached"}
                {isLiveFrame && !flightsLive && " · sim"}
              </Badge>
              <Badge variant="info"><RadarIcon size={9} aria-hidden="true" /> Rain radar</Badge>
            </div>

            {/* GOES CONUS reference — small overlay corner panel */}
            <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
              <Btn active={showSatStrip} pressed={showSatStrip} label="Cloud timeline strip" onClick={() => setShowSatStrip(!showSatStrip)} title="Toggle cloud timeline strip">
                <Image size={12} aria-hidden="true" /><span className="text-[10px]">Timeline</span>
              </Btn>
              {goesLoaded && (
                <div className="rounded-lg overflow-hidden border border-slate-700/50 shadow-lg shadow-black/40" style={{ width: 160 }}>
                  <div className="text-[7px] text-slate-500 bg-black/60 px-1.5 py-0.5 font-mono">GOES-19 CONUS reference</div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={goesThumbUrl} alt="GOES CONUS" className="w-full block" draggable={false} style={{ filter: "brightness(0.9)" }} />
                </div>
              )}
              {/* Hidden preload */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={goesThumbUrl} alt="" className="hidden" onLoad={() => setGoesLoaded(true)} onError={() => setGoesLoaded(false)} />
            </div>

            {selectedFlight && <FlightPopup flight={selectedFlight} onClose={() => setSelectedFlight(null)} />}
            {selectedZone && !selectedFlight && <ZonePopup zone={selectedZone} location={location} onClose={() => setSelectedZone(null)} />}
          </div>

          {/* Cloud + flight timeline strip */}
          {showSatStrip && (
            <div className="px-4 py-2 border-t border-slate-800/50 bg-[#0b1628]/90">
              <div className="flex items-center gap-2 mb-1.5">
                <Satellite size={10} className="text-blue-400" />
                <span className="text-[9px] uppercase tracking-[0.12em] text-slate-500 font-semibold">
                  Cloud cover over 24 hours
                </span>
                <span className="text-[9px] text-slate-600 ml-auto tabular-nums flex items-center gap-1.5">
                  <Database size={8} />
                  {hoursWithFlightData}/24h flight data
                  <span className="opacity-40">|</span>
                  {currentSatFrame.coverage}% cloud at {hourlyWeather[timeSlider]?.hour || "--"}
                </span>
              </div>
              <div aria-hidden="true" className="flex gap-1 overflow-x-auto csd-scroll pb-1">
                {satelliteFrames.map((_, i) => (
                  <SatThumb key={i} index={i} active={i === timeSlider} />
                ))}
              </div>
            </div>
          )}

          {/* Bottom timeline */}
          <div className="px-4 py-2.5 border-t border-slate-800/70 bg-[#0f172a]/80">
            <div className="flex items-center gap-3">
              <Btn onClick={() => { setIsPlaying(!isPlaying); if (timeSlider >= 23) setTimeSlider(0); }} label={isPlaying ? "Pause timeline animation" : "Play timeline animation"} pressed={isPlaying} className="px-2 py-1">
                {isPlaying ? <Pause size={12} aria-hidden="true" /> : <Play size={12} aria-hidden="true" />}
              </Btn>
              <div className="flex-1">
                <div aria-hidden="true" className="flex gap-px h-6 items-end">
                  {timelineBars.map((h, i) => (
                    <div key={i} className="csd-timeline-seg cursor-pointer rounded-t-sm"
                      style={{
                        flex: 1, height: `${h * 100}%`, minWidth: 2,
                        background: i <= timeSlider ? `linear-gradient(to top, ${COLORS.accent}, ${COLORS.accent}cc)` : COLORS.border,
                        opacity: i <= timeSlider ? 1 : 0.25, transformOrigin: "bottom",
                        boxShadow: i === timeSlider ? `0 0 8px ${COLORS.accent}40` : "none",
                      }}
                      onClick={() => setTimeSlider(i)} />
                  ))}
                </div>
                <input type="range" min="0" max="23" step="1" value={timeSlider}
                  aria-label="Timeline — hour shown on the map"
                  aria-valuetext={`${mounted ? timeLabel : `hour ${timeSlider + 1} of 24`}, ${currentSatFrame.coverage}% cloud cover${(isLiveFrame || flightSnapshotForHour) ? `, ${flights.length} aircraft` : ", no flight data"}`}
                  onChange={(e) => setTimeSlider(parseInt(e.target.value))} className="csd-slider mt-1.5" />
              </div>
              <div className="text-[10px] text-slate-400 min-w-[130px] text-right tabular-nums tracking-wide">
                {mounted ? timeLabel : `-- ${tzLabel}`}
              </div>
            </div>
          </div>
          </>
          )}
        </main>

        {expertMode && (
          <aside aria-label="Correlation analysis and detected events" className="shrink-0">
            <RightPanel
              location={location} weather={weather} hourlyWeather={hourlyWeather}
              activeFlightsInRange={activeFlightsInRange} nearbyZones={nearbyZones}
              seedersInZone={seedersInZone} correlationScore={correlationScore}
              correlationColor={correlationColor} correlationTimeline={correlationTimeline}
              seedingEvents={seedingEvents} hoursWithFlightData={hoursWithFlightData}
              timeSlider={timeSlider} />
          </aside>
        )}
      </div>
    </div>
  );
}
