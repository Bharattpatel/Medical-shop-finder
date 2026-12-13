# MediNear — Mobile-First Pharmacy Finder

MediNear is a privacy-first, mobile-first Progressive Web App (PWA) for locating nearby pharmacies and chemists using live OpenStreetMap data via the Overpass API — with zero paid APIs, zero API keys, and zero backend servers.

## Features

- **GPS & Manual Map Location**: Detects your current GPS location after permission is granted, with graceful handling for denied permissions, unavailable positions, and timeouts, plus one-tap manual map location picking.
- **Live OpenStreetMap / Overpass Data**: Queries `amenity=pharmacy` and `shop=chemist` across OSM **nodes, ways, and relations** (`out center tags`) with 1 km, 3 km, 5 km (default), and 10 km radius filters.
- **Approximate Straight-Line Distances**: Computes Haversine great-circle distances, sorts pharmacies nearest first, and clearly labels them as approximate straight-line distances.
- **Honest Details & Filtering**: Displays pharmacy names, addresses, phone numbers (`tel:` links), and opening hours when tagged in OSM — showing `Unavailable` for missing data and enabling **Open Now** / **24/7** filters only when parseable `opening_hours` data exists.
- **One-Tap Navigation**: Opens Google Maps directions using destination latitude and longitude without requiring an API key.
- **Favorites & Dark Mode**: Save favorite pharmacies in `localStorage`, switch between Light, Dark, and System themes, and navigate across **Home**, **Map**, **Favorites**, and **Settings**.
- **Privacy & Fair-Use First**: Coordinates stay in memory only unless you explicitly opt in under **Settings**. Overpass responses are briefly cached in memory (5-minute TTL), and the PWA service worker never bulk caches OpenStreetMap tiles.

## Tech Stack

- React 19 + Vite
- Tailwind CSS v4 (`@tailwindcss/vite`)
- Leaflet + React Leaflet
- OpenStreetMap + Overpass API
- Browser Geolocation API + `localStorage`
- Lucide React icons

## Local Installation

```bash
# 1. Install dependencies
npm install

# 2. Start the development server
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173/`).

> **Note:** Browser Geolocation requires either `localhost` or `HTTPS`.

## Testing & Verification

```bash
# Run unit tests (Haversine distance, opening_hours parser, Overpass element normalization)
npm test

# Run linter
npm run lint

# Create production build
npm run build

# Preview production build locally
npm run preview
```

### Manual Verification Checklist
1. Load MediNear and test **Use My GPS Location** (and deny/retry to verify permission error handling).
2. Switch to **Map**, enable **Pick Location on Map**, and tap any city to verify real Overpass pharmacies load for nodes/ways/relations.
3. Toggle radius filters (`1 km`, `3 km`, `5 km`, `10 km`), search by name, and test **Open Now** / **24/7** filters.
4. Click **Get Directions** to verify Google Maps opens with destination coordinates.
5. Save/remove favorites and reload to confirm `localStorage` persistence.
6. Check **Settings** for Light/Dark/System mode, location persistence consent (OFF by default), and PWA installability.

## Deploying to Vercel

MediNear is a static Vite SPA with included `vercel.json` configuration.

### Option A: Vercel Dashboard (Git)
1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in [Vercel](https://vercel.com/new).
3. Keep the auto-detected Vite settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy** (no environment variables or API keys required).

### Option B: Vercel CLI
```bash
npm i -g vercel
vercel
# For production deployment:
vercel --prod
```

## Attribution & Fair Use

- Map tiles and POI data: &copy; [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL).
- Live pharmacy queries via public [Overpass API](https://overpass-api.de/).
- Driving directions link externally to Google Maps.
