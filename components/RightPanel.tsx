"use client";

import { useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  Tooltip as RTooltip, ResponsiveContainer, LineChart, Line,
  ComposedChart, Cell, ReferenceLine,
} from "recharts";
import { AlertTriangle, Activity } from "lucide-react";
import { COLORS, SEEDING_ZONES } from "@/lib/constants";
import type {
  Location, Flight, Weather, HourlyWeather, NearbyZone,
} from "@/lib/constants";
import { windDirLabel } from "@/lib/utils";
import { Badge, MetricCard, SectionTitle } from "./ui";
import type { HourlyCorrelation, SeedingEvent } from "@/lib/correlation";

interface RightPanelProps {
  location: Location;
  weather: Weather;
  hourlyWeather: HourlyWeather[];
  activeFlightsInRange: Flight[];
  nearbyZones: NearbyZone[];
  seedersInZone: Flight[];
  correlationScore: number;
  correlationColor: string;
  correlationTimeline: HourlyCorrelation[];
  seedingEvents: SeedingEvent[];
  hoursWithFlightData: number;
  timeSlider: number;
}

export function RightPanel({
  location,
  weather,
  hourlyWeather,
  activeFlightsInRange,
  nearbyZones,
  seedersInZone,
  correlationScore,
  correlationColor,
  correlationTimeline,
  seedingEvents,
  hoursWithFlightData,
  timeSlider,
}: RightPanelProps) {
  const [activeTab, setActiveTab] = useState("overview");

  const tooltipStyle = {
    background: "#0f172a",
    border: "1px solid #334155",
    borderRadius: 8,
    fontSize: 11,
    color: COLORS.textPrimary,
    boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
  };

  const severityColors = {
    low: COLORS.amber,
    medium: "#f97316",
    high: COLORS.seedRed,
  };

  return (
    <div className="csd-right csd-scroll w-[270px] shrink-0 border-l border-slate-800/70 py-3 px-3 overflow-y-auto bg-[#0f172a]/80">
      {/* Tab switcher */}
      <div className="flex gap-0.5 mb-4 bg-slate-900/80 rounded-lg p-1 border border-slate-800/40">
        {[
          { key: "overview", label: "Overview" },
          { key: "weather", label: "Weather" },
          { key: "correlation", label: "Correlation" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            className={`
              flex-1 py-1.5 text-[10px] font-semibold rounded-md border-none cursor-pointer
              transition-all duration-150 font-mono tracking-wide
              ${
                activeTab === t.key
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/25"
                  : "bg-transparent text-slate-500 hover:text-slate-300 hover:bg-slate-800/40"
              }
            `}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Location header */}
      <div className="mb-4">
        <SectionTitle>Location Analysis</SectionTitle>
        <div
          style={{ fontFamily: "'DM Sans', sans-serif" }}
          className="font-semibold text-sm text-slate-100 tracking-tight"
        >
          {location.name}
        </div>
        <div className="text-[10px] text-slate-500 tabular-nums mt-0.5">
          {location.lat.toFixed(4)}°N, {Math.abs(location.lng).toFixed(4)}°W
        </div>
      </div>

      {/* ─── OVERVIEW TAB ─── */}
      {activeTab === "overview" && (
        <>
          <div className="grid grid-cols-2 gap-1.5 mb-4">
            <MetricCard
              label="Cloud cover"
              value={`${weather.cloudCover}`}
              unit="%"
              color={weather.cloudCover > 70 ? COLORS.accent : COLORS.textPrimary}
            />
            <MetricCard
              label="Aircraft"
              value={activeFlightsInRange.length}
              subtext="in range"
            />
            <MetricCard
              label="Precip prob"
              value={`${weather.precipProb}`}
              unit="%"
              color={weather.precipProb > 50 ? COLORS.accent : COLORS.textPrimary}
            />
            <MetricCard
              label="Correlation"
              value={correlationScore}
              unit="/100"
              color={correlationColor}
              subtext="seeding score"
            />
          </div>

          <div className="mb-4">
            <SectionTitle>Current Conditions</SectionTitle>
            <div className="flex flex-col gap-0.5">
              {[
                ["Temperature", `${weather.temperature}°F`],
                ["Humidity", `${weather.humidity}%`],
                ["Wind", `${weather.windSpeed} mph ${windDirLabel(weather.windDir)}`],
                ["Precip rate", `${weather.precipRate} mm/h`],
                ["Pressure", `${weather.pressure} hPa`],
                ["Dewpoint", `${weather.dewpoint}°F`],
                ["Visibility", `${weather.visibility} mi`],
                ["Cloud base", `${weather.cloudBase.toLocaleString()} ft`],
                ["Cloud top", `${weather.cloudTop.toLocaleString()} ft`],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between text-[11px] py-1 border-b border-slate-800/40 last:border-0"
                >
                  <span className="text-slate-500">{label}</span>
                  <span className="font-medium tabular-nums text-slate-200">{value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <SectionTitle>Seeding Assessment</SectionTitle>
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-lg p-3 border border-slate-700/50 text-[11px]">
              {nearbyZones[0]?.distance < 100 ? (
                <>
                  <div className="font-semibold text-slate-200 mb-1">Nearest active zone</div>
                  <div className="text-slate-400">
                    {nearbyZones.find((z) => z.status.includes("Active"))?.name || "None nearby"}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {nearbyZones.find((z) => z.status.includes("Active"))?.distance || nearbyZones[0].distance} mi away
                  </div>
                </>
              ) : (
                <>
                  <div className="font-semibold text-slate-200 mb-1">No active programs nearby</div>
                  <div className="text-[10px] text-slate-500">
                    Nearest zone: {nearbyZones[0]?.name} ({nearbyZones[0]?.distance} mi)
                  </div>
                </>
              )}
              {seedersInZone.length > 0 && (
                <div className="mt-2.5 px-2.5 py-2 bg-red-500/10 border border-red-500/15 rounded-lg flex items-center gap-2">
                  <AlertTriangle size={12} className="text-red-400 shrink-0" />
                  <span className="text-[10px] text-red-400 font-semibold">
                    {seedersInZone.length} seeding aircraft in active zone
                  </span>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* ─── WEATHER TAB ─── */}
      {activeTab === "weather" && (
        <>
          <div className="mb-4">
            <SectionTitle>24h Temperature (°F)</SectionTitle>
            <div className="h-24 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlyWeather}>
                  <defs>
                    <linearGradient id="tempGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.amber} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={COLORS.amber} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" tick={{ fontSize: 8, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis hide domain={["dataMin-5", "dataMax+5"]} />
                  <RTooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="temp" stroke={COLORS.amber} strokeWidth={1.5} fill="url(#tempGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mb-4">
            <SectionTitle>24h Precipitation (mm/h)</SectionTitle>
            <div className="h-20 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyWeather}>
                  <XAxis dataKey="hour" tick={{ fontSize: 8, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <RTooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="precip" fill={COLORS.accent} radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mb-4">
            <SectionTitle>24h Cloud Cover (%)</SectionTitle>
            <div className="h-20 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={hourlyWeather}>
                  <defs>
                    <linearGradient id="cloudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.textSecondary} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={COLORS.textSecondary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" tick={{ fontSize: 8, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis hide domain={[0, 100]} />
                  <RTooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="cloud" stroke={COLORS.textSecondary} strokeWidth={1.5} fill="url(#cloudGrad)" dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="mb-4">
            <SectionTitle>24h Wind Speed (mph)</SectionTitle>
            <div className="h-20 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={hourlyWeather}>
                  <XAxis dataKey="hour" tick={{ fontSize: 8, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis hide />
                  <RTooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="wind" stroke={COLORS.green} strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* ─── CORRELATION TAB (the core analytical view) ─── */}
      {activeTab === "correlation" && (
        <>
          {/* Data collection status */}
          <div className="mb-4">
            <SectionTitle>Flight Data Collection</SectionTitle>
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-lg p-3 border border-slate-700/50 text-[10px]">
              <div className="flex justify-between mb-1.5">
                <span className="text-slate-400">Hours with ADS-B data</span>
                <span className="text-slate-200 font-semibold tabular-nums">{hoursWithFlightData}/24</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${(hoursWithFlightData / 24) * 100}%`,
                    background: hoursWithFlightData > 12 ? COLORS.green : hoursWithFlightData > 4 ? COLORS.amber : COLORS.accent,
                  }}
                />
              </div>
              <div className="text-[9px] text-slate-600 mt-1.5">
                Collecting flight snapshots hourly. Correlation improves as data accumulates.
              </div>
            </div>
          </div>

          {/* Cloud cover + seeder activity overlay chart */}
          <div className="mb-4">
            <SectionTitle>Cloud Cover vs Seeder Activity</SectionTitle>
            <div className="h-28 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={correlationTimeline}>
                  <defs>
                    <linearGradient id="corrCloudGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLORS.accent} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={COLORS.accent} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="hour" tick={{ fontSize: 7, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis yAxisId="cloud" hide domain={[0, 100]} />
                  <YAxis yAxisId="seeders" hide domain={[0, "dataMax+2"]} orientation="right" />
                  <RTooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number, name: string) => {
                      if (name === "cloudCover") return [`${value}%`, "Cloud cover"];
                      if (name === "seederCount") return [value, "Seeders"];
                      return [value, name];
                    }}
                  />
                  {timeSlider < 23 && (
                    <ReferenceLine x={correlationTimeline[timeSlider]?.hour} yAxisId="cloud" stroke={COLORS.accent} strokeDasharray="3 3" strokeOpacity={0.5} />
                  )}
                  <Area yAxisId="cloud" type="monotone" dataKey="cloudCover" stroke={COLORS.accent} strokeWidth={1.5} fill="url(#corrCloudGrad)" dot={false} />
                  <Bar yAxisId="seeders" dataKey="seederCount" radius={[2, 2, 0, 0]} maxBarSize={8}>
                    {correlationTimeline.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.seederCount > 0 ? COLORS.seedRed : "transparent"}
                        opacity={entry.hasData ? 0.9 : 0.15}
                      />
                    ))}
                  </Bar>
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Per-hour correlation score sparkline */}
          <div className="mb-4">
            <SectionTitle>Hourly Correlation Score</SectionTitle>
            <div className="h-20 bg-slate-900/60 backdrop-blur-sm rounded-lg p-2 border border-slate-700/50">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={correlationTimeline}>
                  <XAxis dataKey="hour" tick={{ fontSize: 7, fill: COLORS.textMuted }} interval={5} axisLine={false} tickLine={false} />
                  <YAxis hide domain={[0, 100]} />
                  <RTooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: number) => [`${value}/100`, "Score"]}
                  />
                  <Bar dataKey="correlationScore" radius={[2, 2, 0, 0]} maxBarSize={10}>
                    {correlationTimeline.map((entry, index) => (
                      <Cell
                        key={`cs-${index}`}
                        fill={
                          entry.correlationScore > 50 ? COLORS.seedRed
                          : entry.correlationScore > 25 ? COLORS.amber
                          : COLORS.green
                        }
                        opacity={entry.hasData ? 0.85 : 0.2}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Seeding events log */}
          <div className="mb-4">
            <SectionTitle>
              Seeding Events
              {seedingEvents.length > 0 && (
                <span className="text-red-400 ml-1.5 font-normal">({seedingEvents.length})</span>
              )}
            </SectionTitle>
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-lg border border-slate-700/50 overflow-hidden">
              {seedingEvents.length === 0 ? (
                <div className="p-3 text-[10px] text-slate-500 text-center">
                  {hoursWithFlightData < 2
                    ? "Collecting data… events appear as flight history accumulates"
                    : "No seeding-indicative patterns detected in the current data window"
                  }
                </div>
              ) : (
                <div className="flex flex-col">
                  {seedingEvents.map((evt) => (
                    <div
                      key={evt.id}
                      className="px-3 py-2.5 border-b border-slate-800/40 last:border-0"
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: severityColors[evt.severity] }}
                        />
                        <span className="text-[10px] font-semibold text-slate-200">
                          {evt.summary}
                        </span>
                        <span className="text-[9px] text-slate-500 ml-auto tabular-nums">
                          {evt.timestamp}
                        </span>
                      </div>
                      <div className="text-[9px] text-slate-400 leading-relaxed">
                        {evt.details}
                      </div>
                      {evt.seederCallsigns.length > 0 && (
                        <div className="flex gap-1 mt-1.5 flex-wrap">
                          {evt.seederCallsigns.map((cs) => (
                            <span
                              key={cs}
                              className="text-[8px] px-1.5 py-0.5 rounded bg-red-500/10 text-red-400 border border-red-500/20 font-mono"
                            >
                              {cs}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Current hour detail */}
          <div className="mb-4">
            <SectionTitle>Selected Hour Detail</SectionTitle>
            <div className="bg-slate-900/60 backdrop-blur-sm rounded-lg p-3 border border-slate-700/50 text-[10px]">
              {(() => {
                const h = correlationTimeline[timeSlider];
                if (!h) return <span className="text-slate-500">No data</span>;
                return (
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Time</span>
                      <span className="text-slate-200 font-semibold">{h.hour}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Cloud cover</span>
                      <span className="text-slate-200">{h.cloudCover}% <span className={h.cloudDelta > 0 ? "text-red-400" : h.cloudDelta < 0 ? "text-green-400" : "text-slate-600"}>({h.cloudDelta > 0 ? "+" : ""}{h.cloudDelta})</span></span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Precip</span>
                      <span className="text-slate-200">{h.precipRate} mm/h ({h.precipProb}% prob)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Total flights</span>
                      <span className={h.hasData ? "text-slate-200" : "text-slate-600"}>{h.hasData ? h.totalFlights : "no data"}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Known seeders</span>
                      <span className={h.seederCount > 0 ? "text-red-400 font-semibold" : h.hasData ? "text-slate-200" : "text-slate-600"}>
                        {h.hasData ? h.seederCount : "no data"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">In active zone</span>
                      <span className={h.seedersInZone > 0 ? "text-red-400 font-semibold" : h.hasData ? "text-slate-200" : "text-slate-600"}>
                        {h.hasData ? h.seedersInZone : "no data"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Correlation</span>
                      <span className="font-semibold" style={{ color: h.correlationScore > 50 ? COLORS.seedRed : h.correlationScore > 25 ? COLORS.amber : COLORS.green }}>
                        {h.correlationScore}/100
                      </span>
                    </div>
                    {h.flags.length > 0 && (
                      <div className="mt-1.5 pt-1.5 border-t border-slate-800/40">
                        {h.flags.map((f, i) => (
                          <div key={i} className="flex items-center gap-1.5 text-[9px] text-amber-400 py-0.5">
                            <Activity size={8} /> {f}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </>
      )}

      {/* Data sources footer */}
      <div className="mt-3 pt-3 border-t border-slate-800/30">
        <SectionTitle>Data Sources</SectionTitle>
        <div className="text-[9px] text-slate-600 leading-relaxed">
          Satellite: GOES-19 GeoColor via NOAA CDN
          <br />
          Aircraft: OpenSky Network ADS-B
          <br />
          Weather: Open-Meteo Forecast API
          <br />
          Radar: NOAA NEXRAD
          <br />
          Zones: NOAA Weather Modification Reports
        </div>
      </div>
    </div>
  );
}
