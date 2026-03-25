#!/bin/bash
# ─── Push cloudseedwatch to GitHub ─────────────────────────────────────────
# Run this from inside the project directory.
#
# Prerequisites:
#   - git installed
#   - GitHub CLI (gh) installed and authenticated: gh auth login
#
# Usage: bash push-to-github.sh

set -e

REPO_NAME="cloudseedwatch"

echo "=== Initializing git repo ==="
git init
git add -A
git commit -m "Initial commit: CloudSeedWatch Dashboard — cloudseedwatch.com

- Real-time map with Web Mercator tiles (CartoDB Dark Matter)
- Live ADS-B flight tracking via OpenSky Network
- Real hourly weather data via Open-Meteo (cloud cover, precip, wind, pressure)
- SVG cloud layer driven by actual cloud_cover data for selected location
- Correlation engine: flight activity × weather changes over 24h timeline
- Seeding event detection (loiter patterns, known seeders, weather correlation)
- GOES-19 GeoColor CONUS reference panel
- Data Explorer with CSV/JSON download and public API access
- Local/UTC time toggle
- Connects to cloudseeding-collector API for historical data"

echo ""
echo "=== Creating GitHub repo ==="
gh repo create "$REPO_NAME" --public --source=. --push \
  --description "CloudSeedWatch — real-time cloud seeding transparency dashboard at cloudseedwatch.com"

echo ""
echo "=== Done! ==="
echo "Repo: https://github.com/$(gh api user -q .login)/$REPO_NAME"
echo ""
echo "Next steps:"
echo "  1. npm install && npm run dev        (run locally)"
echo "  2. Deploy to Vercel: vercel --prod"
echo "  3. Set env var: NEXT_PUBLIC_COLLECTOR_API=https://your-collector.up.railway.app"
