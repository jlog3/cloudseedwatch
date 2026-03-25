// ─── CONSTANTS & CONFIGURATION ───────────────────────────────────────────────

export const DEFAULT_LOCATION = { lat: 39.87, lng: -75.31, name: "Broomall, PA" };

export const COLORS = {
  bg: "#0b1120",
  bgCard: "#111827",
  bgPanel: "#0f172a",
  border: "#1e293b",
  borderLight: "#334155",
  accent: "#3b82f6",
  accentDim: "#1e3a5f",
  seedRed: "#ef4444",
  seedRedDim: "rgba(239,68,68,0.15)",
  green: "#22c55e",
  greenDim: "rgba(34,197,94,0.15)",
  amber: "#f59e0b",
  amberDim: "rgba(245,158,11,0.15)",
  textPrimary: "#e2e8f0",
  textSecondary: "#94a3b8",
  textMuted: "#64748b",
  radarGreen: "rgba(34,197,94,0.35)",
  radarYellow: "rgba(250,204,21,0.3)",
  radarOrange: "rgba(249,115,22,0.25)",
  radarRed: "rgba(239,68,68,0.2)",
};

export const KNOWN_SEEDING_AIRCRAFT = [
  { callsign: "N350WM", type: "King Air 350", operator: "Weather Modification Inc.", base: "Fargo, ND" },
  { callsign: "N68WM", type: "King Air C90", operator: "Weather Modification Inc.", base: "Fargo, ND" },
  { callsign: "N802WM", type: "Beech King Air 200", operator: "Weather Modification Inc.", base: "San Jose, CA" },
  { callsign: "N44PG", type: "Piper PA-31", operator: "North American Weather Consultants", base: "Sandy, UT" },
  { callsign: "N72GC", type: "Cessna 340", operator: "Western Weather Consultants", base: "Durango, CO" },
  { callsign: "N90KA", type: "King Air 90", operator: "Ice Crystal Engineering", base: "Kindred, ND" },
];

export const SEEDING_ZONES = [
  { id: 1, name: "Utah - Wasatch Mtns", state: "UT", lat: 40.65, lng: -111.5, radius: 45, status: "Active (Seasonal)", season: "Nov–Apr", type: "Snowpack Enhancement", sponsor: "Utah Division of Water Resources", since: 1974 },
  { id: 2, name: "Idaho - Upper Snake", state: "ID", lat: 43.8, lng: -114.3, radius: 50, status: "Active (Seasonal)", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Idaho Power Company", since: 2003 },
  { id: 3, name: "Colorado - Upper Gunnison", state: "CO", lat: 38.55, lng: -106.9, radius: 35, status: "Active (Seasonal)", season: "Nov–Apr", type: "Snowpack Enhancement", sponsor: "Colorado Water Conservation Board", since: 1977 },
  { id: 4, name: "Nevada - Ruby Mountains", state: "NV", lat: 40.6, lng: -115.5, radius: 30, status: "Active (Seasonal)", season: "Oct–Apr", type: "Snowpack Enhancement", sponsor: "Desert Research Institute", since: 2001 },
  { id: 5, name: "Wyoming - Wind River", state: "WY", lat: 43.0, lng: -109.5, radius: 40, status: "Active (Seasonal)", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Wyoming Water Development Commission", since: 2005 },
  { id: 6, name: "California - Central Sierra", state: "CA", lat: 38.8, lng: -120.2, radius: 35, status: "Active (Seasonal)", season: "Oct–Apr", type: "Snowpack Enhancement", sponsor: "DWR / PG&E", since: 1951 },
  { id: 7, name: "North Dakota - Bowman-Slope", state: "ND", lat: 46.2, lng: -103.5, radius: 30, status: "Active (Seasonal)", season: "Jun–Sep", type: "Hail Suppression", sponsor: "ND Atmospheric Resource Board", since: 1975 },
  { id: 8, name: "Texas - Edwards Plateau", state: "TX", lat: 30.5, lng: -100.0, radius: 40, status: "Active (Seasonal)", season: "Mar–Nov", type: "Rainfall Enhancement", sponsor: "Texas Water Development Board", since: 1971 },
  { id: 9, name: "Montana - Snowy Mtns", state: "MT", lat: 47.0, lng: -109.5, radius: 25, status: "Inactive", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "MT DNRC", since: 2000 },
  { id: 10, name: "Kansas - Western", state: "KS", lat: 38.0, lng: -100.5, radius: 35, status: "Active (Seasonal)", season: "Apr–Oct", type: "Hail Suppression", sponsor: "Western Kansas GMD", since: 2002 },
  { id: 11, name: "Oregon - Blue Mountains", state: "OR", lat: 44.5, lng: -118.5, radius: 30, status: "Inactive", season: "Nov–Apr", type: "Snowpack Enhancement", sponsor: "Oregon Water Resources", since: 2008 },
  { id: 12, name: "New Mexico - Jemez Mtns", state: "NM", lat: 35.8, lng: -106.6, radius: 20, status: "Active (Seasonal)", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Albuquerque/Bernalillo County Water Authority", since: 2004 },
  { id: 13, name: "Arizona - Mogollon Rim", state: "AZ", lat: 34.4, lng: -111.3, radius: 30, status: "Inactive", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Salt River Project", since: 2005 },
  { id: 14, name: "South Dakota - Black Hills", state: "SD", lat: 44.0, lng: -103.8, radius: 25, status: "Active (Seasonal)", season: "Jun–Sep", type: "Hail Suppression", sponsor: "SD Weather Modification Commission", since: 1972 },
  { id: 15, name: "Oklahoma - SW Region", state: "OK", lat: 34.8, lng: -99.3, radius: 30, status: "Active (Seasonal)", season: "Apr–Oct", type: "Rainfall Enhancement", sponsor: "Oklahoma Water Resources Board", since: 1996 },
  { id: 16, name: "Washington - Cascade Foothills", state: "WA", lat: 47.5, lng: -121.0, radius: 25, status: "Inactive", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Chelan County PUD", since: 2007 },
  { id: 17, name: "Colorado - Vail/Beaver Creek", state: "CO", lat: 39.6, lng: -106.4, radius: 20, status: "Active (Seasonal)", season: "Nov–Apr", type: "Snowpack Enhancement", sponsor: "Vail Mountain / Eagle River Water", since: 1977 },
  { id: 18, name: "Utah - Uinta Basin", state: "UT", lat: 40.5, lng: -110.0, radius: 30, status: "Active (Seasonal)", season: "Nov–Apr", type: "Snowpack Enhancement", sponsor: "CUWCD / Duchesne County", since: 1990 },
  { id: 19, name: "Idaho - Boise River", state: "ID", lat: 43.6, lng: -115.8, radius: 25, status: "Active (Seasonal)", season: "Nov–Mar", type: "Snowpack Enhancement", sponsor: "Idaho Power Company", since: 2003 },
  { id: 20, name: "California - Lake Almanor", state: "CA", lat: 40.2, lng: -121.2, radius: 20, status: "Active (Seasonal)", season: "Oct–Apr", type: "Snowpack Enhancement", sponsor: "PG&E", since: 1954 },
];

export const GEOCODE_DB: Record<string, { lat: number; lng: number; name: string }> = {
  broomall: { lat: 39.87, lng: -75.31, name: "Broomall, PA" },
  philadelphia: { lat: 39.95, lng: -75.17, name: "Philadelphia, PA" },
  "new york": { lat: 40.71, lng: -74.01, name: "New York, NY" },
  "los angeles": { lat: 34.05, lng: -118.24, name: "Los Angeles, CA" },
  "salt lake city": { lat: 40.76, lng: -111.89, name: "Salt Lake City, UT" },
  denver: { lat: 39.74, lng: -104.99, name: "Denver, CO" },
  boise: { lat: 43.62, lng: -116.21, name: "Boise, ID" },
  chicago: { lat: 41.88, lng: -87.63, name: "Chicago, IL" },
  seattle: { lat: 47.61, lng: -122.33, name: "Seattle, WA" },
  fargo: { lat: 46.88, lng: -96.79, name: "Fargo, ND" },
  phoenix: { lat: 33.45, lng: -112.07, name: "Phoenix, AZ" },
  dallas: { lat: 32.78, lng: -96.8, name: "Dallas, TX" },
  miami: { lat: 25.76, lng: -80.19, name: "Miami, FL" },
  "san francisco": { lat: 37.77, lng: -122.42, name: "San Francisco, CA" },
  portland: { lat: 45.52, lng: -122.68, name: "Portland, OR" },
  reno: { lat: 39.53, lng: -119.81, name: "Reno, NV" },
  albuquerque: { lat: 35.08, lng: -106.65, name: "Albuquerque, NM" },
};

// ─── TYPE DEFINITIONS ──────────────────────────────────────────────────────

export interface Location {
  lat: number;
  lng: number;
  name: string;
}

export interface Flight {
  id: string;
  callsign: string;
  lat: number;
  lng: number;
  heading: number;
  altitude: number;
  speed: number;
  isKnownSeeder: boolean;
  operator: string;
  type: string;
  trail: { lat: number; lng: number }[];
  squawk: string;
}

export interface Weather {
  temperature: number;
  humidity: number;
  windSpeed: number;
  windDir: number;
  precipRate: number;
  precipProb: number;
  cloudCover: number;
  pressure: number;
  dewpoint: number;
  visibility: number;
  cloudBase: number;
  cloudTop: number;
}

export interface HourlyWeather {
  hour: string;
  temp: number;
  humidity: number;
  precip: number;
  cloud: number;
  cloudLow: number;
  cloudMid: number;
  cloudHigh: number;
  wind: number;
  windDir: number;
  precipProb: number;
}

export interface SeedingZone {
  id: number;
  name: string;
  state: string;
  lat: number;
  lng: number;
  radius: number;
  status: string;
  season: string;
  type: string;
  sponsor: string;
  since: number;
}

export interface NearbyZone extends SeedingZone {
  distance: number;
}

export interface LayerState {
  on: boolean;
  opacity: number;
}

export interface Layers {
  satellite: LayerState;
  flights: LayerState;
  radar: LayerState;
  weather: LayerState;
  seedingZones: LayerState;
}
