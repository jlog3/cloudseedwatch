"use client";

import { X, AlertTriangle } from "lucide-react";
import { Badge, useDialogDismiss } from "./ui";
import { windDirLabel, distanceMiles } from "@/lib/utils";
import type { Flight, Location, NearbyZone } from "@/lib/constants";

// ─── FLIGHT DETAIL POPUP ────────────────────────────────────────────────────

export function FlightPopup({
  flight,
  onClose,
}: {
  flight: Flight | null;
  onClose: () => void;
}) {
  const ref = useDialogDismiss(onClose);
  if (!flight) return null;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`Flight ${flight.callsign} details`}
      tabIndex={-1}
      className="absolute top-3 right-3 bg-slate-900/95 backdrop-blur-xl border border-slate-700/60 rounded-xl p-4 text-xs z-20 min-w-[230px] shadow-2xl shadow-black/50 outline-none"
    >
      <div className="flex justify-between items-center mb-3">
        <span className="font-bold font-mono text-sm text-slate-100 tracking-wide">
          {flight.callsign}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close flight details"
          className="text-slate-400 hover:text-white transition-colors p-0.5 rounded hover:bg-slate-800 bg-transparent border-none cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {flight.isKnownSeeder && (
        <div className="mb-3">
          <Badge variant="alert">
            <AlertTriangle size={10} aria-hidden="true" /> Known seeding fleet
          </Badge>
        </div>
      )}
      <div className="flex flex-col gap-1">
        {(
          [
            ["Type", flight.type],
            ["Operator", flight.operator],
            ["Altitude", `${flight.altitude.toLocaleString()} ft`],
            ["Speed", `${flight.speed} kts`],
            ["Heading", `${flight.heading}° (${windDirLabel(flight.heading)})`],
            ["Squawk", flight.squawk],
            ["Position", `${flight.lat.toFixed(4)}, ${flight.lng.toFixed(4)}`],
          ] as const
        ).map(([label, val]) => (
          <div
            key={label}
            className="flex justify-between py-1 border-b border-slate-700/40 last:border-0"
          >
            <span className="text-slate-500">{label}</span>
            <span className="font-medium font-mono text-[11px] text-slate-200">
              {val}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ZONE DETAIL POPUP ──────────────────────────────────────────────────────

export function ZonePopup({
  zone,
  location,
  onClose,
}: {
  zone: NearbyZone | null;
  location: Location;
  onClose: () => void;
}) {
  const ref = useDialogDismiss(onClose);
  if (!zone) return null;
  const dist = Math.round(
    distanceMiles(location.lat, location.lng, zone.lat, zone.lng)
  );

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={`${zone.name} — seeding zone details`}
      tabIndex={-1}
      className="absolute top-3 right-3 bg-slate-900/95 backdrop-blur-xl border border-slate-700/60 rounded-xl p-4 text-xs z-20 min-w-[240px] shadow-2xl shadow-black/50 outline-none"
    >
      <div className="flex justify-between items-center mb-3">
        <span className="font-semibold text-slate-100">{zone.name}</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close zone details"
          className="text-slate-400 hover:text-white transition-colors p-0.5 rounded hover:bg-slate-800 bg-transparent border-none cursor-pointer"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="mb-3">
        <Badge variant={zone.status.includes("Active") ? "active" : "inactive"}>
          {zone.status}
        </Badge>
      </div>
      <div className="flex flex-col gap-1">
        {(
          [
            ["Type", zone.type],
            ["Season", zone.season],
            ["Sponsor", zone.sponsor],
            ["Active since", String(zone.since)],
            ["Radius", `${zone.radius} mi`],
            ["Distance", `${dist} mi from ${location.name}`],
          ] as const
        ).map(([label, val]) => (
          <div
            key={label}
            className="flex justify-between py-1 border-b border-slate-700/40 gap-3 last:border-0"
          >
            <span className="text-slate-500 shrink-0">{label}</span>
            <span className="font-medium text-[11px] text-slate-200 text-right">
              {val}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
