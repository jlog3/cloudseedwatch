"use client";

import {
  Satellite, Plane, Radar as RadarIcon, Cloud, Target,
} from "lucide-react";
import { COLORS } from "@/lib/constants";
import type { Flight, NearbyZone, Layers } from "@/lib/constants";
import { Badge, SectionTitle } from "./ui";

interface SidebarProps {
  layers: Layers;
  toggleLayer: (key: keyof Layers) => void;
  setLayerOpacity: (key: keyof Layers, val: number) => void;
  flights: Flight[];
  activeFlightsInRange: Flight[];
  nearbyZones: NearbyZone[];
  selectedFlight: Flight | null;
  setSelectedFlight: (f: Flight | null) => void;
  setSelectedZone: (z: NearbyZone | null) => void;
}

const LAYER_DEFS: { key: keyof Layers; label: string; icon: JSX.Element }[] = [
  { key: "satellite", label: "Satellite imagery", icon: <Satellite size={14} /> },
  { key: "flights", label: "Aircraft tracks", icon: <Plane size={14} /> },
  { key: "radar", label: "NEXRAD radar", icon: <RadarIcon size={14} /> },
  { key: "weather", label: "Weather overlays", icon: <Cloud size={14} /> },
  { key: "seedingZones", label: "Seeding zones", icon: <Target size={14} /> },
];

export function Sidebar({
  layers,
  toggleLayer,
  setLayerOpacity,
  flights,
  activeFlightsInRange,
  nearbyZones,
  selectedFlight,
  setSelectedFlight,
  setSelectedZone,
}: SidebarProps) {
  return (
    <div className="csd-sidebar csd-scroll w-[234px] shrink-0 border-r border-slate-800/70 py-3 px-3 overflow-y-auto bg-[#0f172a]/80">
      {/* Layer toggles */}
      <div className="mb-5">
        <SectionTitle>Map Layers</SectionTitle>
        {LAYER_DEFS.map(({ key, label, icon }) => (
          <div key={key} className="csd-layer rounded-md px-1 mb-0.5">
            <label className="flex items-center gap-2 py-1.5 cursor-pointer text-xs text-slate-200 select-none">
              <input
                type="checkbox"
                checked={layers[key].on}
                onChange={() => toggleLayer(key)}
                className="w-3.5 h-3.5 rounded accent-blue-500"
              />
              <span className="flex items-center gap-1.5 text-slate-300">
                {icon}
                {label}
              </span>
            </label>
            {layers[key].on && (
              <div className="pl-6 pb-1.5">
                <div className="flex items-center gap-1.5 text-[9px] text-slate-500">
                  <span>0%</span>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={layers[key].opacity}
                    onChange={(e) =>
                      setLayerOpacity(key, parseFloat(e.target.value))
                    }
                    className="csd-slider"
                  />
                  <span className="tabular-nums w-6 text-right">
                    {Math.round(layers[key].opacity * 100)}%
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Aircraft list */}
      <div className="mb-5">
        <SectionTitle>
          Tracked Aircraft
          <span className="text-blue-400 ml-1.5 font-normal">
            ({activeFlightsInRange.length} in range)
          </span>
        </SectionTitle>
        <div className="flex flex-col gap-px">
          {flights.slice(0, 10).map((f) => (
            <div
              key={f.id}
              className="csd-flight cursor-pointer flex items-center gap-1.5 text-[11px] px-2 py-1.5 rounded-md"
              onClick={() => {
                setSelectedFlight(f);
                setSelectedZone(null);
              }}
              style={{
                borderLeft: f.isKnownSeeder
                  ? `3px solid ${COLORS.seedRed}`
                  : "3px solid transparent",
                background:
                  selectedFlight?.id === f.id
                    ? "rgba(17,24,39,0.8)"
                    : "transparent",
              }}
            >
              <Plane
                size={11}
                color={f.isKnownSeeder ? COLORS.seedRed : COLORS.accent}
              />
              <span className="font-semibold text-[11px] text-slate-200">
                {f.callsign}
              </span>
              <span className="text-slate-500 text-[9px] ml-auto tabular-nums">
                {Math.round(f.altitude / 1000)}k ft
              </span>
              {f.isKnownSeeder && (
                <Badge variant="seeder" className="text-[8px] px-1.5 py-0">
                  SEEDER
                </Badge>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Nearest zones */}
      <div className="mb-5">
        <SectionTitle>Nearest Seeding Zones</SectionTitle>
        {nearbyZones.slice(0, 6).map((z) => (
          <div
            key={z.id}
            onClick={() => {
              setSelectedZone(z);
              setSelectedFlight(null);
            }}
            className="py-1.5 border-b border-slate-800/50 cursor-pointer text-[11px] hover:bg-slate-800/30 transition-colors px-1 rounded-sm last:border-0"
          >
            <div className="font-medium text-slate-200 mb-1">{z.name}</div>
            <div className="flex gap-2 items-center">
              <Badge
                variant={z.status.includes("Active") ? "active" : "inactive"}
                className="text-[8px] px-1.5 py-0"
              >
                {z.status}
              </Badge>
              <span className="text-[9px] text-slate-500 tabular-nums">
                {z.distance} mi
              </span>
              <span className="text-[9px] text-slate-600">{z.type}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Legend */}
      <div>
        <SectionTitle>Legend</SectionTitle>
        <div className="flex flex-col gap-1.5 text-[10px] text-slate-400">
          {(
            [
              [COLORS.seedRed, "Known seeding aircraft", "circle"],
              [COLORS.accent, "General aviation", "circle"],
              [COLORS.green, "Active seeding zone", "ring"],
              [COLORS.textMuted, "Inactive zone", "dash"],
              ["rgba(34,197,94,0.5)", "Light precipitation", "rect"],
              ["rgba(245,158,11,0.5)", "Moderate precipitation", "rect"],
            ] as const
          ).map(([color, label, shape], i) => (
            <div key={i} className="flex items-center gap-2">
              <span
                className="shrink-0"
                style={{
                  width: 10,
                  height: shape === "rect" ? 7 : 10,
                  borderRadius: shape === "rect" ? 2 : "50%",
                  background:
                    shape === "ring" || shape === "dash" ? "none" : color,
                  border:
                    shape === "ring"
                      ? `2px solid ${color}`
                      : shape === "dash"
                        ? `2px dashed ${color}`
                        : "none",
                  display: "inline-block",
                }}
              />
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
