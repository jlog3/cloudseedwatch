"use client";

import { memo, useMemo } from "react";
import { COLORS } from "@/lib/constants";
import { latLngToPixel, getVisibleTiles } from "@/lib/utils";
import type { Flight, Location, NearbyZone, Layers } from "@/lib/constants";
import type { SatelliteFrame } from "@/lib/generators";

// CartoDB Dark Matter — free, dark-themed, perfect for our UI
const TILE_URL = "https://basemaps.cartocdn.com/dark_all";

interface SimulatedMapProps {
  center: [number, number];
  zoom: number;
  flights: Flight[];
  layers: Layers;
  seedingZones: NearbyZone[];
  onSelectFlight: (f: Flight) => void;
  onSelectZone: (z: NearbyZone) => void;
  selectedFlight: Flight | null;
  selectedZone: NearbyZone | null;
  location: Location;
  satelliteFrame?: SatelliteFrame;
}

export const SimulatedMap = memo(function SimulatedMap({
  center,
  zoom,
  flights,
  layers,
  seedingZones,
  onSelectFlight,
  onSelectZone,
  selectedFlight,
  selectedZone,
  location,
  satelliteFrame,
}: SimulatedMapProps) {
  const width = 800;
  const height = 500;
  const toXY = (lat: number, lng: number) =>
    latLngToPixel(lat, lng, center, zoom, width, height);
  const locXY = toXY(location.lat, location.lng);

  // Compute which map tiles to render
  const tiles = useMemo(
    () => getVisibleTiles(center, zoom, width, height),
    [center, zoom]
  );

  // A concise, spoken summary of what the map shows. The map's interactive
  // markers are pointer-only; keyboard/screen-reader users get the equivalent
  // (and richer) data in the Tables view, which this label points them to.
  const seederCount = flights.filter((f) => f.isKnownSeeder).length;
  const activeZoneCount = seedingZones.filter((z) =>
    z.status.includes("Active")
  ).length;
  const mapSummary =
    `Map centered on ${location.name}. ` +
    (layers.flights.on
      ? `${flights.length} aircraft currently tracked${seederCount > 0 ? `, including ${seederCount} known seeding aircraft` : ""}. `
      : "") +
    (layers.seedingZones.on
      ? `${activeZoneCount} active seeding zone${activeZoneCount === 1 ? "" : "s"} nearby. `
      : "") +
    "Switch to the Tables view in the toolbar for a screen-reader-friendly breakdown of this data.";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full block"
      role="img"
      aria-label={mapSummary}
    >
      <defs>
        <radialGradient id="locationGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={COLORS.accent} stopOpacity={0.3} />
          <stop offset="100%" stopColor={COLORS.accent} stopOpacity={0} />
        </radialGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="cloudBlur">
          <feGaussianBlur stdDeviation="8" />
        </filter>
        <filter id="cloudBlurSmall">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <marker id="windArrow" markerWidth="6" markerHeight="4" refX="6" refY="2" orient="auto">
          <path d="M0,0 L6,2 L0,4" fill="rgba(100,180,255,0.4)" />
        </marker>
        <clipPath id="viewport">
          <rect width={width} height={height} />
        </clipPath>
      </defs>

      {/* Background */}
      <rect width={width} height={height} fill={COLORS.bg} />

      {/* ── Map tile layer ── */}
      <g clipPath="url(#viewport)">
        {tiles.map((t) => (
          <image
            key={`${t.z}-${t.tx}-${t.ty}`}
            href={`${TILE_URL}/${t.z}/${t.tx}/${t.ty}.png`}
            x={t.svgX}
            y={t.svgY}
            width={t.size}
            height={t.size}
            preserveAspectRatio="none"
          />
        ))}
      </g>

      {/* ── Satellite / cloud cover layer (from real weather data) ── */}
      {layers.satellite.on && satelliteFrame && (
        <g opacity={layers.satellite.opacity} clipPath="url(#viewport)">
          {/* Cloud masses positioned in SVG space */}
          {satelliteFrame.clouds.map((c, i) => (
            <ellipse
              key={`sat-cloud-${i}`}
              cx={(c.cx / 100) * width}
              cy={(c.cy / 100) * height}
              rx={c.rx * 2.5}
              ry={c.ry * 2.5}
              fill={`${c.color}${c.opacity.toFixed(2)})`}
              filter="url(#cloudBlur)"
            />
          ))}
          {satelliteFrame.clouds.slice(0, 3).map((c, i) => (
            <ellipse
              key={`sat-detail-${i}`}
              cx={(c.cx / 100) * width + 20}
              cy={(c.cy / 100) * height - 15}
              rx={c.rx * 0.8}
              ry={c.ry * 0.9}
              fill={`rgba(200,215,235,${(c.opacity * 0.35).toFixed(2)})`}
              filter="url(#cloudBlurSmall)"
            />
          ))}
          {/* Coverage HUD */}
          <rect x={width - 130} y={6} width={124} height={22} rx={5} fill="rgba(0,0,0,0.6)" />
          <text x={width - 125} y={22} fill="#94a3b8" fontSize={9} fontFamily="monospace" fontWeight={500}>
            Cloud: {satelliteFrame.coverage}%  IR: {satelliteFrame.irTemp > 0 ? "+" : ""}{satelliteFrame.irTemp}°C
          </text>
        </g>
      )}

      {/* ── Radar layer ── */}
      {layers.radar.on && (
        <g opacity={layers.radar.opacity}>
          <ellipse cx={locXY.x - 60} cy={locXY.y + 30} rx={100} ry={65}
            fill="radial-gradient(circle, rgba(34,197,94,0.4) 0%, transparent 100%)" />
          <ellipse cx={locXY.x - 60} cy={locXY.y + 30} rx={100} ry={65}>
            <animate attributeName="rx" values="95;105;95" dur="4s" repeatCount="indefinite" />
          </ellipse>
        </g>
      )}

      {/* ── Weather wind arrows ── */}
      {layers.weather.on && (
        <g opacity={layers.weather.opacity * 0.6}>
          {Array.from({ length: 8 }).map((_, i) => {
            const sx = width * 0.15 + i * width * 0.1;
            const sy = height * 0.3 + (i % 3) * height * 0.15;
            return (
              <line key={`w${i}`} x1={sx} y1={sy} x2={sx + 30} y2={sy - 8}
                stroke="rgba(100,180,255,0.3)" strokeWidth={1.5} markerEnd="url(#windArrow)" />
            );
          })}
        </g>
      )}

      {/* ── Seeding zones ── */}
      {layers.seedingZones.on &&
        seedingZones.map((z) => {
          const p = toXY(z.lat, z.lng);
          if (p.x < -50 || p.x > width + 50 || p.y < -50 || p.y > height + 50) return null;
          const isActive = z.status.includes("Active");
          const r = Math.max(8, z.radius * 0.8);
          const isSelected = selectedZone?.id === z.id;
          return (
            <g key={z.id} opacity={layers.seedingZones.opacity} style={{ cursor: "pointer" }}
              onClick={() => onSelectZone(z)}>
              <circle cx={p.x} cy={p.y} r={r}
                fill={isActive ? "rgba(34,197,94,0.08)" : "rgba(100,116,139,0.05)"}
                stroke={isActive ? "rgba(34,197,94,0.5)" : "rgba(100,116,139,0.3)"}
                strokeWidth={isSelected ? 2 : 1} strokeDasharray={isActive ? "none" : "4 3"} />
              <text x={p.x} y={p.y + r + 12} textAnchor="middle" fill={COLORS.textMuted} fontSize={9} fontWeight={500}>
                {z.name.split(" - ")[1] || z.name}
              </text>
            </g>
          );
        })}

      {/* ── Flight tracks ── */}
      {layers.flights.on &&
        flights.map((f) => {
          const p = toXY(f.lat, f.lng);
          if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) return null;
          const color = f.isKnownSeeder ? COLORS.seedRed : COLORS.accent;
          const isSelected = selectedFlight?.id === f.id;
          const trailPoints = f.trail
            .map((t) => { const tp = toXY(t.lat, t.lng); return `${tp.x},${tp.y}`; })
            .join(" ");
          return (
            <g key={f.id} opacity={layers.flights.opacity} style={{ cursor: "pointer" }}
              onClick={() => onSelectFlight(f)}>
              <polyline points={trailPoints} fill="none" stroke={color} strokeWidth={1.5} opacity={0.3} />
              <line x1={p.x} y1={p.y}
                x2={p.x + Math.sin((f.heading * Math.PI) / 180) * 18}
                y2={p.y - Math.cos((f.heading * Math.PI) / 180) * 18}
                stroke={color} strokeWidth={1.5} opacity={0.6} />
              {isSelected && <circle cx={p.x} cy={p.y} r={14} fill={color} opacity={0.15} />}
              <circle cx={p.x} cy={p.y} r={f.isKnownSeeder ? 6 : 4.5} fill={color} filter="url(#glow)">
                <animate attributeName="r" values={f.isKnownSeeder ? "5;7;5" : "4;5;4"} dur="2s" repeatCount="indefinite" />
              </circle>
              <circle cx={p.x} cy={p.y} r={3} fill={color} />
              {f.isKnownSeeder && (
                <polygon
                  points={`${p.x},${p.y - 10} ${p.x - 5.5},${p.y + 1} ${p.x + 5.5},${p.y + 1}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={1.3}
                  opacity={0.95}
                />
              )}
              <text x={p.x + 10} y={p.y - 8} fill={color} fontSize={9} fontWeight={600} fontFamily="monospace">
                {f.callsign}
              </text>
              {f.isKnownSeeder && (
                <text x={p.x + 10} y={p.y + 2} fill={COLORS.seedRed} fontSize={7.5} fontWeight={500} opacity={0.8}>
                  SEEDER
                </text>
              )}
            </g>
          );
        })}

      {/* ── Location marker ── */}
      <g>
        <circle cx={locXY.x} cy={locXY.y} r={40} fill="url(#locationGlow)" />
        <circle cx={locXY.x} cy={locXY.y} r={6} fill="none" stroke={COLORS.accent} strokeWidth={2} />
        <circle cx={locXY.x} cy={locXY.y} r={2.5} fill={COLORS.accent} />
        <circle cx={locXY.x} cy={locXY.y} r={50} fill="none" stroke={COLORS.accent}
          strokeWidth={0.8} strokeDasharray="4 4" opacity={0.3} />
        <text x={locXY.x} y={locXY.y - 14} textAnchor="middle" fill={COLORS.accent} fontSize={10} fontWeight={600}>
          {location.name}
        </text>
      </g>

      {/* ── Attribution (required by tile providers) ── */}
      <text x={width - 4} y={height - 4} textAnchor="end" fill={COLORS.textMuted} fontSize={7} opacity={0.5}>
        © OpenStreetMap © CARTO
      </text>
    </svg>
  );
});
