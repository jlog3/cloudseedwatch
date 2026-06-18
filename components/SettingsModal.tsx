"use client";

import { X, Clock, Globe } from "lucide-react";
import { SectionTitle, Dialog } from "./ui";
import { getLocalTzAbbrev } from "@/lib/utils";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  geeToken: string;
  setGeeToken: (v: string) => void;
  adsbKey: string;
  setAdsbKey: (v: string) => void;
  useLocalTime: boolean;
  setUseLocalTime: (v: boolean) => void;
}

export function SettingsModal({
  open,
  onClose,
  geeToken,
  setGeeToken,
  adsbKey,
  setAdsbKey,
  useLocalTime,
  setUseLocalTime,
}: SettingsModalProps) {
  const tzAbbrev = getLocalTzAbbrev();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      labelledById="settings-title"
      className="bg-slate-900 rounded-2xl p-6 w-[420px] max-w-[90vw]"
    >
      <div className="flex justify-between items-center mb-6">
        <h3 id="settings-title" className="text-base font-semibold text-slate-100 tracking-tight">
          Dashboard Settings
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings"
          className="text-slate-400 hover:text-white transition-colors p-1 rounded-md hover:bg-slate-800"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

        {/* Time Format Toggle */}
        <div className="mb-5">
          <SectionTitle>Time Display</SectionTitle>
          <p className="text-[11px] text-slate-500 leading-relaxed mb-2.5">
            Choose how timestamps are displayed across the entire dashboard.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              aria-pressed={useLocalTime}
              onClick={() => setUseLocalTime(true)}
              className={`
                flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold
                transition-all duration-150 cursor-pointer border
                ${useLocalTime
                  ? "bg-blue-600/20 border-blue-500/50 text-blue-300 shadow-md shadow-blue-600/10"
                  : "bg-transparent border-slate-700/60 text-slate-500 hover:text-slate-300 hover:border-slate-600/60"
                }
              `}
            >
              <Clock size={14} aria-hidden="true" />
              Local ({tzAbbrev})
            </button>
            <button
              type="button"
              aria-pressed={!useLocalTime}
              onClick={() => setUseLocalTime(false)}
              className={`
                flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs font-semibold
                transition-all duration-150 cursor-pointer border
                ${!useLocalTime
                  ? "bg-blue-600/20 border-blue-500/50 text-blue-300 shadow-md shadow-blue-600/10"
                  : "bg-transparent border-slate-700/60 text-slate-500 hover:text-slate-300 hover:border-slate-600/60"
                }
              `}
            >
              <Globe size={14} aria-hidden="true" />
              UTC / GMT
            </button>
          </div>
        </div>

        <div className="mb-5">
          <SectionTitle>Google Earth Engine Token</SectionTitle>
          <p className="text-[11px] text-slate-500 leading-relaxed mb-2">
            Required for live GOES-18/19 satellite imagery. Get a token from
            earthengine.google.com. Without it, satellite layer shows simulated
            data.
          </p>
          <input
            type="password"
            value={geeToken}
            onChange={(e) => setGeeToken(e.target.value)}
            placeholder="Enter GEE authentication token..."
            className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-slate-600"
          />
        </div>

        <div className="mb-5">
          <SectionTitle>ADS-B Exchange API Key</SectionTitle>
          <p className="text-[11px] text-slate-500 leading-relaxed mb-2">
            Optional. Enables real-time aircraft tracking via ADS-B Exchange
            WebSocket. Without it, flight data is simulated with realistic mock
            positions.
          </p>
          <input
            type="password"
            value={adsbKey}
            onChange={(e) => setAdsbKey(e.target.value)}
            placeholder="Enter ADS-B API key..."
            className="w-full px-3 py-2 rounded-lg border border-slate-700/60 bg-slate-800/60 text-slate-200 text-sm outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/20 transition-all placeholder:text-slate-600"
          />
        </div>

        <div className="mb-5">
          <SectionTitle>Data Sources Status</SectionTitle>
          <div className="flex flex-col gap-2">
            {[
              { name: "GOES Satellite", status: geeToken ? "connected" : "mock", src: "Google Earth Engine" },
              { name: "Aircraft Tracking", status: adsbKey ? "connected" : "mock", src: "ADS-B Exchange" },
              { name: "Weather Data", status: "available", src: "Open-Meteo (no key)" },
              { name: "NEXRAD Radar", status: "available", src: "NOAA public tiles" },
              { name: "Seeding Zones", status: "loaded", src: "NOAA Reports 2000–2025" },
            ].map((s) => (
              <div
                key={s.name}
                className="flex justify-between items-center text-xs py-1.5 border-b border-slate-800/60 last:border-0"
              >
                <span className="text-slate-200">{s.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500">{s.src}</span>
                  <span className="text-[10px] font-semibold text-slate-300 capitalize">
                    {s.status === "mock" ? "Simulated" : s.status}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${
                      s.status === "connected"
                        ? "bg-emerald-400 shadow-sm shadow-emerald-400/40"
                        : s.status === "mock"
                          ? "bg-amber-400 shadow-sm shadow-amber-400/40"
                          : "bg-blue-400 shadow-sm shadow-blue-400/40"
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors shadow-lg shadow-blue-600/20 cursor-pointer border-none"
        >
          Save & Close
        </button>
    </Dialog>
  );
}
