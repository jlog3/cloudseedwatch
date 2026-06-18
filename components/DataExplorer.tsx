"use client";

import { useState, useCallback } from "react";
import {
  X, Download, Search, Database, Plane, Cloud, AlertTriangle,
  ExternalLink, Copy, Check,
} from "lucide-react";
import { SectionTitle, Dialog } from "./ui";

// The collector API base URL — configure via env or settings
const API_BASE = process.env.NEXT_PUBLIC_COLLECTOR_API || "http://localhost:4000";

interface DataExplorerProps {
  open: boolean;
  onClose: () => void;
  defaultLat?: number;
  defaultLng?: number;
  defaultLocationName?: string;
}

type DataType = "correlation" | "weather" | "flights" | "flights_history" | "events" | "seeders" | "traffic";

const DATA_TYPES: { key: DataType; label: string; icon: any; desc: string }[] = [
  { key: "correlation", label: "Correlation Timeline", icon: AlertTriangle, desc: "Weather + flight data aligned by hour — the core seeding analysis dataset" },
  { key: "weather", label: "Weather Grid", icon: Cloud, desc: "Hourly cloud cover, precipitation, humidity, pressure for location" },
  { key: "flights", label: "Recent Flights", icon: Plane, desc: "Seeding-altitude aircraft detail (last 48h)" },
  { key: "flights_history", label: "Flight History", icon: Database, desc: "Compacted per-callsign hourly data (weeks/months)" },
  { key: "events", label: "Seeding Events", icon: AlertTriangle, desc: "Detected seeding-indicative patterns with full preserved flight tracks" },
  { key: "seeders", label: "Known Seeders", icon: AlertTriangle, desc: "Every tracked position of known seeder aircraft" },
  { key: "traffic", label: "CONUS Traffic", icon: Plane, desc: "Hourly aircraft counts by altitude band, CONUS-wide" },
];

function buildApiUrl(dataType: DataType, lat: number, lng: number, hours: number, days: number): string {
  switch (dataType) {
    case "correlation":
      return `${API_BASE}/api/correlate?lat=${lat}&lng=${lng}&hours=${hours}`;
    case "weather":
      return `${API_BASE}/api/weather?lat=${lat}&lng=${lng}&hours=${hours}`;
    case "flights":
      return `${API_BASE}/api/flights?lat=${lat}&lng=${lng}&hours=${Math.min(48, hours)}`;
    case "flights_history":
      return `${API_BASE}/api/flights/history?lat=${lat}&lng=${lng}&days=${days}`;
    case "events":
      return `${API_BASE}/api/events?days=${days}`;
    case "seeders":
      return `${API_BASE}/api/seeders?hours=${hours}`;
    case "traffic":
      return `${API_BASE}/api/traffic?hours=${hours}`;
  }
}

function toCSV(data: any[]): string {
  if (!data || data.length === 0) return "";
  const keys = Object.keys(data[0]);
  const header = keys.join(",");
  const rows = data.map((row) =>
    keys.map((k) => {
      const v = row[k];
      if (v == null) return "";
      if (typeof v === "string" && (v.includes(",") || v.includes('"') || v.includes("\n"))) {
        return `"${v.replace(/"/g, '""')}"`;
      }
      if (Array.isArray(v)) return `"${v.join("; ")}"`;
      return String(v);
    }).join(",")
  );
  return [header, ...rows].join("\n");
}

function downloadBlob(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function DataExplorer({ open, onClose, defaultLat = 39.87, defaultLng = -75.31, defaultLocationName = "" }: DataExplorerProps) {
  const [lat, setLat] = useState(String(defaultLat));
  const [lng, setLng] = useState(String(defaultLng));
  const [hours, setHours] = useState("24");
  const [days, setDays] = useState("7");
  const [dataType, setDataType] = useState<DataType>("correlation");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [resultData, setResultData] = useState<any[]>([]);
  const [copied, setCopied] = useState(false);

  const apiUrl = buildApiUrl(dataType, parseFloat(lat), parseFloat(lng), parseInt(hours), parseInt(days));
  const needsLocation = ["correlation", "weather", "flights", "flights_history"].includes(dataType);

  const doFetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setResultData([]);
    try {
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`API returned ${res.status}: ${res.statusText}`);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setResult(json);
      // Extract the data array — different endpoints use different keys
      const data = json.data || json.snapshots?.flatMap?.((s: any) => s.flights) || [];
      setResultData(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || "Failed to fetch");
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  const handleDownloadCSV = () => {
    if (resultData.length === 0) return;
    const csv = toCSV(resultData);
    const ts = new Date().toISOString().slice(0, 16).replace(/[:-]/g, "");
    downloadBlob(csv, `cloudseedwatch_${dataType}_${ts}.csv`, "text/csv");
  };

  const handleDownloadJSON = () => {
    if (!result) return;
    const ts = new Date().toISOString().slice(0, 16).replace(/[:-]/g, "");
    downloadBlob(JSON.stringify(result, null, 2), `cloudseedwatch_${dataType}_${ts}.json`, "application/json");
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(apiUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const dtInfo = DATA_TYPES.find((d) => d.key === dataType)!;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledById="dataexplorer-title"
      scroll={false}
      className="w-[720px] max-w-[95vw] bg-slate-900 rounded-2xl flex flex-col overflow-hidden"
    >
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-800/60 shrink-0">
          <div className="flex items-center gap-2.5">
            <Database size={18} aria-hidden="true" className="text-blue-400" />
            <h3 id="dataexplorer-title" className="text-base font-semibold text-slate-100 tracking-tight">Data Explorer &amp; Download</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close data explorer" className="text-slate-400 hover:text-white transition-colors p-1 rounded-md hover:bg-slate-800">
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 csd-scroll">
          {/* Data type selector */}
          <div className="mb-5">
            <SectionTitle>Data Type</SectionTitle>
            <div className="grid grid-cols-2 gap-1.5">
              {DATA_TYPES.map((dt) => (
                <button
                  key={dt.key}
                  type="button"
                  aria-pressed={dataType === dt.key}
                  onClick={() => { setDataType(dt.key); setResult(null); setResultData([]); }}
                  className={`
                    flex items-start gap-2 p-2.5 rounded-lg text-left cursor-pointer border transition-all text-[11px]
                    ${dataType === dt.key
                      ? "bg-blue-600/15 border-blue-500/40 text-blue-300"
                      : "bg-transparent border-slate-700/40 text-slate-400 hover:border-slate-600/60 hover:text-slate-300"
                    }
                  `}
                >
                  <dt.icon size={13} className="shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-[11px]">{dt.label}</div>
                    <div className="text-[9px] opacity-70 mt-0.5 leading-relaxed">{dt.desc}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Parameters */}
          <div className="mb-5">
            <SectionTitle>Parameters</SectionTitle>
            <div className="grid grid-cols-2 gap-3">
              {needsLocation && (
                <>
                  <div>
                    <label htmlFor="de-lat" className="text-[10px] text-slate-500 block mb-1">Latitude</label>
                    <input
                      id="de-lat"
                      value={lat}
                      onChange={(e) => setLat(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none focus:border-blue-500/50 font-mono tabular-nums"
                      placeholder="39.87"
                    />
                  </div>
                  <div>
                    <label htmlFor="de-lng" className="text-[10px] text-slate-500 block mb-1">Longitude</label>
                    <input
                      id="de-lng"
                      value={lng}
                      onChange={(e) => setLng(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none focus:border-blue-500/50 font-mono tabular-nums"
                      placeholder="-75.31"
                    />
                  </div>
                </>
              )}
              {dataType === "flights_history" ? (
                <div>
                  <label htmlFor="de-days" className="text-[10px] text-slate-500 block mb-1">Days back</label>
                  <select
                    id="de-days"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none cursor-pointer"
                  >
                    {[1, 3, 7, 14, 30, 60, 90].map((d) => (
                      <option key={d} value={d}>{d} day{d > 1 ? "s" : ""}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="de-hours" className="text-[10px] text-slate-500 block mb-1">Hours back</label>
                  <select
                    id="de-hours"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none cursor-pointer"
                  >
                    {[6, 12, 24, 48, 72, 168, 336, 720].map((h) => (
                      <option key={h} value={h}>
                        {h < 48 ? `${h} hours` : h < 168 ? `${Math.round(h / 24)} days` : `${Math.round(h / 168)} week${h > 168 ? "s" : ""}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* API URL display */}
          <div className="mb-5">
            <SectionTitle>API Endpoint</SectionTitle>
            <div className="flex items-center gap-2 bg-slate-800/60 border border-slate-700/40 rounded-lg px-3 py-2">
              <code className="text-[10px] text-blue-300 flex-1 break-all font-mono">{apiUrl}</code>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="shrink-0 text-slate-400 hover:text-white transition-colors p-1 rounded hover:bg-slate-700 bg-transparent border-none cursor-pointer"
                aria-label="Copy API URL"
                title="Copy URL"
              >
                {copied ? <Check size={13} aria-hidden="true" className="text-emerald-400" /> : <Copy size={13} aria-hidden="true" />}
              </button>
              <span role="status" aria-live="polite" className="csd-sr-only">{copied ? "API URL copied to clipboard" : ""}</span>
              <a
                href={apiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-slate-400 hover:text-white transition-colors p-1 rounded hover:bg-slate-700"
                aria-label="Open API URL in a new tab"
                title="Open in new tab"
              >
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            </div>
            <div className="text-[9px] text-slate-600 mt-1.5">
              This URL is public. Anyone can query the API directly, bookmark it, or use it in scripts.
            </div>
          </div>

          {/* Fetch + Download buttons */}
          <div className="flex gap-2 mb-5">
            <button
              type="button"
              onClick={doFetch}
              disabled={loading}
              aria-busy={loading}
              className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors shadow-lg shadow-blue-600/20 cursor-pointer border-none disabled:opacity-50"
            >
              <Search size={14} aria-hidden="true" />
              {loading ? "Fetching..." : "Preview Data"}
            </button>
            {resultData.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadCSV}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 text-sm font-semibold cursor-pointer hover:bg-emerald-500/20 transition-colors"
                >
                  <Download size={14} aria-hidden="true" /> CSV
                </button>
                <button
                  type="button"
                  onClick={handleDownloadJSON}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-400 text-sm font-semibold cursor-pointer hover:bg-amber-500/20 transition-colors"
                >
                  <Download size={14} aria-hidden="true" /> JSON
                </button>
              </>
            )}
          </div>

          {/* Error */}
          {error && (
            <div role="alert" className="mb-4 px-3 py-2.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[11px] text-red-400">
              <div className="font-semibold mb-1">Query failed</div>
              <div className="text-[10px] text-red-400/80">{error}</div>
              {error.includes("Failed to fetch") && (
                <div className="text-[9px] text-slate-500 mt-1.5">
                  Is the collector API running? Start it with <code className="bg-slate-800 px-1 py-0.5 rounded">node serve.js</code> in the collector repo.
                </div>
              )}
            </div>
          )}

          {/* Result summary */}
          {result && !error && (
            <div className="mb-4">
              <SectionTitle>
                Result — {resultData.length} row{resultData.length !== 1 ? "s" : ""}
              </SectionTitle>
              <div className="flex gap-3 flex-wrap text-[10px] text-slate-400 mb-3">
                {result.hours != null && <span>Period: {result.hours} hours</span>}
                {result.days != null && <span>Period: {result.days} days</span>}
                {result.grid_point && <span>Grid point: {result.grid_point.lat}°, {result.grid_point.lng}°</span>}
                {result.total_rows != null && <span>Total rows: {result.total_rows}</span>}
                {result.unique_callsigns != null && <span>Unique callsigns: {result.unique_callsigns}</span>}
                {result.seeders_found != null && result.seeders_found > 0 && (
                  <span className="text-red-400 font-semibold">Seeders found: {result.seeders_found}</span>
                )}
                {result.sightings != null && <span>Sightings: {result.sightings}</span>}
              </div>

              {/* Data preview table */}
              {resultData.length > 0 && (
                <div className="border border-slate-700/40 rounded-lg overflow-hidden">
                  <div className="overflow-x-auto max-h-[300px] overflow-y-auto csd-scroll">
                    <table className="w-full text-[10px]">
                      <thead>
                        <tr className="bg-slate-800/80 sticky top-0">
                          {Object.keys(resultData[0]).slice(0, 10).map((key) => (
                            <th key={key} className="px-2 py-1.5 text-left text-slate-400 font-semibold whitespace-nowrap border-b border-slate-700/40">
                              {key}
                            </th>
                          ))}
                          {Object.keys(resultData[0]).length > 10 && (
                            <th className="px-2 py-1.5 text-slate-600 border-b border-slate-700/40">
                              +{Object.keys(resultData[0]).length - 10} more
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {resultData.slice(0, 100).map((row, ri) => (
                          <tr key={ri} className="border-b border-slate-800/30 hover:bg-slate-800/40 transition-colors">
                            {Object.values(row).slice(0, 10).map((val: any, ci) => (
                              <td key={ci} className="px-2 py-1 text-slate-300 whitespace-nowrap font-mono tabular-nums">
                                {val == null ? <span className="text-slate-600">—</span>
                                  : typeof val === "number" ? (Number.isInteger(val) ? val : val.toFixed(2))
                                  : Array.isArray(val) ? val.join(", ")
                                  : String(val).slice(0, 40)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {resultData.length > 100 && (
                    <div className="px-3 py-1.5 bg-slate-800/40 text-[9px] text-slate-500 text-center">
                      Showing first 100 of {resultData.length} rows. Download for the full dataset.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Info block */}
          <div className="bg-slate-800/30 rounded-lg px-4 py-3 border border-slate-700/30 text-[10px] text-slate-500 leading-relaxed">
            <div className="font-semibold text-slate-400 mb-1.5">About this data</div>
            All data is collected from public sources: flight positions from the{" "}
            <a href="https://opensky-network.org" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              OpenSky Network
            </a>{" "}
            (ADS-B) and weather from{" "}
            <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline">
              Open-Meteo
            </a>
            . The data is free to use for research, analysis, and redistribution under their respective licenses.
            Cloud seeding zone data is sourced from NOAA Weather Modification Activity Reports.
            <div className="mt-2 pt-2 border-t border-slate-700/30">
              <span className="font-semibold text-slate-400">API access:</span> The REST API is public.
              You can query it directly from scripts, notebooks, or any HTTP client.
              All endpoints return JSON. No authentication required.
            </div>
          </div>
        </div>
    </Dialog>
  );
}
