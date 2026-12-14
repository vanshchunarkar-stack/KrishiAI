<div align="center">

# KrishiAI

### AI-Powered Agricultural Advisory & Visual Crop Scan Platform

*Hyperlocal weather & soil moisture telemetry · Live 250m global soil profiling · Botanical worldwide crop search · Multilingual AI crop advisory & leaf disease diagnosis*

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0F291E" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express" />
  <img src="https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" alt="Firebase" />
  <img src="https://img.shields.io/badge/Gemini_AI-Server_Proxy-1A73E8?style=for-the-badge&logo=googlegemini&logoColor=white" alt="Gemini AI" />
</p>

<p>
  <a href="#-core-features">Features</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-interactive-api-explorer">API Explorer</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-project-structure">Project Structure</a> •
  <a href="#-testing--verification">Testing</a> •
  <a href="#-faq--troubleshooting">FAQ</a>
</p>

</div>

---

## Overview

**KrishiAI** is a mobile-first, two-tab agricultural advisory web application (**Advisory** and **Scan Crop**) engineered for real-world agronomic accuracy. Instead of relying on static guesses, KrishiAI fuses live hyperlocal forecasts, satellite-calibrated soil properties, live botanical encyclopedia lookups, and server-side structured Gemini AI recommendations — available in **English**, **Hindi (हिन्दी)**, and **Marathi (मराठी)** with optional **Google Sign-In** cloud sync.

---

## Core Features

| Area | Capability | Live Source / Engine |
| :--- | :--- | :--- |
| **Worldwide Crop Search** | Search any global crop with **75+ Indian & regional aliases** (including Devanagari Hindi/Marathi like `कांदा`, `गेहूं`, `कापूस`), botanical filtering, keyboard navigation, and live crop profile thumbnails | Wikipedia OpenSearch + Botanical Action Search + REST Summary API |
| **Hyperlocal Weather & Soil Moisture** | Real-time air temperature, humidity, wind, precipitation, `0 cm` soil temp, `0–1 cm` topsoil & `9–27 cm` root-zone moisture, plus 7-day temp/rain probability combo chart & ET₀ | Open-Meteo Forecast API (no key required) |
| **250m Scientific Soil Profiling** | Live `0–15 cm` depth-weighted topsoil pH, organic carbon %, total nitrogen class, and USDA clay/silt/sand texture triangle classification, with automatic nearby farmland sampling for urban-masked city pins | ISRIC SoilGrids v2.0 + 12-zone India & global fallback |
| **Soil Health Card Override** | Visual pH spectrum gauge (`4.5` Acidic → `6.5–7.5` Optimal → `9.5` Alkaline) + collapsible **Edit Soil Card** drawer for exact pH (`0.1` step), organic carbon (`0.01` step), texture, and full **N–P–K** lab overrides | Client + Firestore cloud sync |
| **Structured AI Crop Advisory** | 4 crisp action cards: **Crop Suitability Verdict**, **Soil & Nutrient Plan**, **7-Day Irrigation & Spray Plan** (`Spray-Safe` vs `Hold Spraying`), and **Pest & Disease Risk Watch** with KVK safety disclaimers | Server-side `@google/genai` with strict JSON schema + caching + automatic failover |
| **Visual Leaf & Crop Scan** | Camera/gallery upload with client-side JPEG compression, 3 bundled demo leaf scans, structured disease diagnosis, confidence meter, visible symptoms, organic actions, and KVK-verified chemical guidance | Server-side Gemini Vision (`/api/scan-crop`) |
| **Location Intelligence** | One-tap browser GPS reverse geocoding, manual place search, and quick Indian district presets (Nagpur, Nashik, Ludhiana, Indore, Guntur) | Browser Geolocation + OpenStreetMap Nominatim |
| **Account & Cloud Sync** | Optional Google Sign-In to sync farm location, custom Soil Health Card overrides, preferred crop/stage, and recent leaf scan history across devices | Firebase Authentication + Firestore (owner-gated rules) |

<details>
<summary><strong>Explore Deep Dive: Agronomic Accuracy & Crop Search Safeguards</strong></summary>

1. **ISRIC SoilGrids 250m + Parallel Urban-Unmasking**
   - `/api/soil` queries `phh2o`, `soc`, `nitrogen`, `clay`, `sand`, and `silt` across `0-5cm` and `5-15cm` and computes a depth-weighted root-zone mean.
   - Because SoilGrids masks dense urban city centers as `null`, the server probes the exact coordinates and a primary agricultural ring offset (~9 km) in parallel, returning exact coordinates whenever available and falling back seamlessly to nearby farmland with a transparent provenance badge.
2. **USDA Soil Texture Triangle**
   - Raw clay, silt, and sand percentages are classified using the official USDA 12-class texture triangle (`Silty Clay`, `Clay Loam`, `Sandy Loam`, `Loam`, etc.) and displayed alongside exact `Clay % · Silt % · Sand %` figures.
3. **Botanical Relevance Filtering**
   - Searching `"Apple"`, `"Orange"`, `"Kiwi"`, or `"Date"` never returns tech companies (`Apple Inc.`, `Apple Watch`), locations (`Orange County`), birds (`Kiwi (bird)`), or Wikipedia list pages (`List of U.S. state foods`).
   - Full Unicode/Devanagari normalization ensures regional script queries (`कांदा` → Onion, `कापूस` → Cotton, `गेहूं` → Wheat) resolve accurately.

</details>

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["React 19 + Vite + Tailwind v4 SPA"]
    UI["2-Tab UI<br/>(Advisory | Scan Crop)"]
    LS["Location & Weather<br/>(Nominatim + Open-Meteo)"]
    WIKI["Botanical Crop Lookup<br/>(Wikipedia APIs)"]
    FB["Firebase Client SDK<br/>(Google Auth + Firestore)"]
  end

  subgraph Server["Express Server (server.ts · Port 3000)"]
    SOIL["GET /api/soil<br/>(15-min TTL Cache)"]
    ADV["POST /api/advisory<br/>(10-min TTL Cache + Dedup)"]
    SCAN["POST /api/scan-crop<br/>(Vision Analysis)"]
    HLTH["GET /api/health"]
  end

  subgraph External["External Services"]
    ISRIC["ISRIC SoilGrids v2.0"]
    GEMINI["Gemini API (@google/genai)<br/>Primary + Automatic Failover"]
  end

  UI --> LS
  UI --> WIKI
  UI --> FB
  UI --> SOIL --> ISRIC
  UI --> ADV --> GEMINI
  UI --> SCAN --> GEMINI
```

---

## Interactive API Explorer

Click any endpoint below to inspect its contract, payload format, and quick `curl` command.

<details>
<summary><code>GET /api/health</code> — Container & Server Health Probe</summary>

Used by Cloud Run health checks and local smoke tests.

```bash
curl -s http://localhost:3000/api/health
```

**Response `200 OK`**
```json
{
  "status": "ok",
  "service": "krishiai-server"
}
```
</details>

<details>
<summary><code>GET /api/soil?lat=&amp;lon=</code> — Live 250m Topsoil Profile (ISRIC SoilGrids v2.0)</summary>

Fetches depth-weighted `0–15 cm` pH, organic carbon %, nitrogen tier, clay/silt/sand %, and USDA soil texture with 15-minute in-memory caching.

```bash
curl -s "http://localhost:3000/api/soil?lat=21.1458&lon=79.0882"
```

**Response `200 OK`**
```json
{
  "found": true,
  "source": "soilgrids-nearby",
  "ph": 7.7,
  "organicCarbonPct": 1.03,
  "nitrogen": "Medium",
  "clayPct": 48,
  "siltPct": 41,
  "sandPct": 11,
  "texture": "Silty Clay",
  "depthLabel": "0–15 cm topsoil"
}
```
</details>

<details>
<summary><code>POST /api/advisory</code> — Structured 4-Card AI Agronomic Advisory</summary>

Accepts `{ crop, liveCropSummary, cropCategory, growthStage, language, location, weather, soil }` and returns strict structured JSON covering suitability, pH/N-P-K plan, 7-day irrigation/spray safety, and pest/disease watch. Includes 10-minute TTL caching, in-flight request deduplication, and automatic model failover.

```bash
curl -s -X POST http://localhost:3000/api/advisory \
  -H "Content-Type: application/json" \
  -d '{
    "crop": "Cotton",
    "growthStage": "Vegetative",
    "language": "en",
    "location": { "city": "Nagpur", "state": "Maharashtra", "country": "India" }
  }'
```
</details>

<details>
<summary><code>POST /api/scan-crop</code> — Visual Leaf & Crop Health Diagnosis</summary>

Accepts a compressed base64 leaf/crop photo (`imageBase64`, `mimeType`), optional `cropHint`, `location`, and `language` (`en` | `hi` | `mr`). Returns structured diagnosis, confidence score, image quality flag, visible symptoms, organic steps, chemical guidance, KVK disclaimer, and follow-up questions.

**Allowed MIME types:** `image/jpeg`, `image/png`, `image/webp`
</details>

---

## Quick Start

### Prerequisites
- **Node.js 22+** (required for native `node server.ts` production startup)
- A **Gemini API key** (`GEMINI_API_KEY`) configured in your environment

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` or real keys):

```bash
cp .env.example .env
```

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini API key used exclusively inside `server.ts` |
| `APP_URL` | Optional | Public URL where the app is hosted |
| `PORT` | Optional | Server listening port (defaults to `3000`) |

### 3. Run Locally (Development)
```bash
npm run dev
```
The Express + Vite middleware dev server starts on **`http://localhost:3000`**.

### 4. Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```

<details>
<summary><strong>Available npm Scripts</strong></summary>

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `tsx server.ts` | Starts Express + Vite dev middleware on port 3000 |
| `npm run build` | `vite build` | Compiles production frontend bundle into `dist/` |
| `npm start` | `node server.ts` | Runs self-contained production server (Cloud Run ready) |
| `npm run lint` | `tsc --noEmit` | Full TypeScript static typecheck across client & server |
| `npm run clean` | `rm -rf dist server.js` | Cleans build artifacts |

</details>

---

## Project Structure

<details open>
<summary><strong>Click to expand / collapse workspace file tree</strong></summary>

```text
.
├── server.ts                        # Self-contained Express + Vite server, /api/soil, /api/advisory, /api/scan-crop
├── server.test.ts                   # Unit tests for Gemini JSON parsing, error mapping & response normalization
├── firestore.rules                  # Owner-gated Firestore security rules with default-deny safety net
├── firestore.rules.test.ts          # Unit tests for security rules, doc ID validation & payload sanitization
├── firebase-blueprint.json          # Firestore schema blueprint
├── metadata.json                    # App metadata & permissions (geolocation, camera)
├── index.html                       # App entry point & OpenGraph metadata
└── src/
    ├── App.tsx                      # Main 2-tab shell (Advisory & Scan Crop) + state orchestration
    ├── main.tsx                     # React 19 entry point
    ├── index.css                    # Tailwind CSS v4 styles & pH spectrum gradient
    ├── components/
    │   ├── Header.tsx               # Top bar: brand, 2-tab switcher, EN/HI/MR toggle, Google Auth
    │   ├── MobileBottomNav.tsx      # Mobile-first 2-tab bottom navigation
    │   ├── LocationHero.tsx         # GPS detect, manual Nominatim search & district preset chips
    │   ├── CropSearchCard.tsx       # Worldwide crop search, keyboard dropdown, stage selector & live profile
    │   ├── TelemetryGrid.tsx        # Open-Meteo weather + topsoil/root-zone soil moisture cards
    │   ├── SoilProfileCard.tsx      # ISRIC SoilGrids profile, pH spectrum gauge & Edit Soil Card drawer
    │   ├── AdvisoryCards.tsx        # 4 structured AI advisory action cards
    │   ├── ForecastChart.tsx        # 7-Day Max Temp (°C) & Rain Probability (%) Recharts combo chart
    │   ├── ScanCropView.tsx         # Leaf photo upload, demo scans, AI diagnosis & cloud scan history
    │   └── ErrorBoundary.tsx        # Resilient React error boundary
    ├── services/
    │   ├── cropInternetService.ts   # Wikipedia OpenSearch + botanical search + REST summary lookup
    │   ├── soilService.ts           # Live /api/soil client + regional fallback merger
    │   ├── weatherService.ts        # Open-Meteo 7-day weather & soil moisture client
    │   ├── locationService.ts       # Nominatim forward & reverse geocoding
    │   ├── geminiService.ts         # Client wrapper for /api/advisory and /api/scan-crop
    │   ├── firebase.ts              # Firebase Auth & Firestore initialization
    │   └── farmProfileService.ts    # Firestore sync for farm profile & scan history
    ├── utils/
    │   ├── agronomy.ts              # Crop aliases, botanical scoring, USDA texture, pH gauge & spray logic
    │   ├── agronomy.test.ts         # Pure agronomy unit tests
    │   ├── imageCompress.ts         # Client-side canvas JPEG compression for leaf scans
    │   └── profilePayload.ts        # Safe Firestore payload builder & doc ID validation
    ├── data/
    │   ├── cropAliases.ts           # 75+ Indian & global crop aliases (English, Romanized, Devanagari)
    │   ├── sampleScans.ts           # Bundled demo leaf photos for instant testing
    │   └── translations.ts          # English, Hindi & Marathi UI strings
    ├── context/
    │   └── AuthContext.tsx          # Google Sign-In state provider
    └── types/
        └── krishi.ts                # Shared TypeScript interfaces
```

</details>

---

## Testing & Verification

Run the full automated unit test suite (powered by Node's built-in `node:test` runner via `tsx`):

```bash
npx --yes tsx --test src/utils/agronomy.test.ts firestore.rules.test.ts server.test.ts
```

Run static TypeScript checks and verify production compilation:

```bash
npm run lint && npm run build
```

### Verification Checklist
- [x] **Agronomy Logic (`src/utils/agronomy.test.ts`)** — Regional & Devanagari crop aliases, botanical relevance filtering, USDA soil texture triangle, pH lime/gypsum rules, N-P-K Soil Card overrides, spray-window logic, and URL sanitization
- [x] **AI Server Resilience (`server.test.ts`)** — Markdown-fenced JSON recovery, Gemini API error formatting, advisory & scan response schema normalization
- [x] **Firestore Security (`firestore.rules.test.ts`)** — Default-deny rule verification, document ID poisoning protection, and bounded profile/scan payload sanitization

---

## FAQ & Troubleshooting

<details>
<summary><strong>Why does the Soil Profile say "ISRIC SoilGrids 250m (Nearby Farmland)" for major cities?</strong></summary>

ISRIC SoilGrids masks dense urban centers (such as downtown district headquarters) as `null` because concrete/asphalt has no agricultural topsoil. When an exact city pin is urban-masked, KrishiAI automatically samples the surrounding agricultural belt (~9 km away) in parallel so farmers near the city still receive real laboratory-calibrated soil measurements instead of generic defaults. If you have a government Soil Health Card, click **Edit Soil Card** to enter your exact plot values.
</details>

<details>
<summary><strong>Do I need to sign in with Google to use KrishiAI?</strong></summary>

No. All advisory features, live weather/soil telemetry, worldwide crop search, and leaf scanning work without signing in. Signing in with Google simply enables syncing your farm location, custom Soil Health Card overrides, and crop scan history across devices via Firebase Firestore.
</details>

<details>
<summary><strong>Why does the AI advisory show a KVK verification disclaimer?</strong></summary>

Dosage rates for fertilizers, fungicides, and pesticides depend on local cultivar susceptibility, soil salinity, and regional regulations. KrishiAI always reminds farmers to verify chemical dosages with their nearest **Krishi Vigyan Kendra (KVK)** or local agricultural officer before spraying.
</details>

<details>
<summary><strong>How is my Gemini API key kept secure?</strong></summary>

`GEMINI_API_KEY` is never bundled into the browser client. All AI calls are routed strictly through server-side Express endpoints (`/api/advisory` and `/api/scan-crop`) inside `server.ts`.
</details>

---

<div align="center">
  <sub>Built for farmers & agronomists · KrishiAI</sub>
</div>
