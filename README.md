# CloudSeedWatch — cloudseedwatch.com

A real-time cloud seeding monitoring dashboard built with **Next.js 14**, **TypeScript**, **Tailwind CSS**, and **Recharts**.

![Dashboard Preview](./preview.png)

## Features

- **Interactive SVG Map** — simulated radar, satellite, and flight tracking overlays
- **Aircraft Tracking** — known seeding fleet identification with ADS-B data
- **Weather Analysis** — 24h temperature, precipitation, cloud cover, and wind charts
- **Seeding Zone Database** — 20 documented U.S. cloud seeding programs
- **Correlation Scoring** — automated seeding activity probability scoring
- **Configurable Layers** — toggle and adjust opacity for all map overlays
- **Timeline Playback** — 24-hour historical timeline with play/pause controls

## Project Structure

```
cloudseedwatch/
├── app/
│   ├── globals.css          # Tailwind + custom styles
│   ├── layout.tsx           # Root layout with metadata
│   └── page.tsx             # Home page
├── components/
│   ├── Dashboard.tsx        # Main orchestrator (client component)
│   ├── SimulatedMap.tsx     # SVG-based map renderer
│   ├── Sidebar.tsx          # Left panel: layers, aircraft, zones
│   ├── RightPanel.tsx       # Right panel: overview, weather, analysis tabs
│   ├── SettingsModal.tsx    # API key configuration modal
│   ├── Popups.tsx           # Flight & zone detail popups
│   └── ui.tsx               # Shared primitives (Badge, MetricCard, Btn, etc.)
├── lib/
│   ├── constants.ts         # Config, types, seeding zones, geocode DB
│   ├── utils.ts             # Distance calc, formatting, projection helpers
│   └── generators.ts        # Mock data generators (flights, weather, timeline)
├── tailwind.config.ts
├── tsconfig.json
├── next.config.js
└── package.json
```

## Getting Started

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production Build

```bash
npm run build
npm start
```

## Configuration

Click the **Settings** gear icon in the top navbar to configure:

- **Google Earth Engine Token** — enables live GOES-18/19 satellite imagery
- **ADS-B Exchange API Key** — enables real-time aircraft tracking

Without these keys, the dashboard runs with realistic simulated data.

## Tech Stack

| Layer        | Technology          |
| ------------ | ------------------- |
| Framework    | Next.js 14 (App Router) |
| Language     | TypeScript          |
| Styling      | Tailwind CSS 3.4    |
| Charts       | Recharts            |
| Icons        | Lucide React        |

## Extending

To connect a real tile-based map (Leaflet, Mapbox, etc.), replace the `SimulatedMap` component with your preferred map library. The component interface accepts the same props — center, zoom, flights, layers, and event handlers.
