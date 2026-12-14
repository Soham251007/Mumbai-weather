# 🌊 Mumbai Weather Watch & Citizen Radar

An interactive, open-source, hyper-local weather intelligence and citizen ground radar application codified from the Stitch design project (**Mumbai Weather & Community Map**).

---

## 🚀 Key Features

### 1. 🗺️ Interactive Mumbai Map & Live Radar
- **100% Open-source Cartography**: Powered by **Leaflet.js** and official **OpenStreetMap (OSM)** tiles with OpenStreetMap Humanitarian emergency layers (zero API keys or tokens required).
- **Hyper-Local Markers**:
  - 🌊 **Waterlogging & Flood Alerts**: Real-time pins with water levels (cm), severity indicators, and animated pings.
  - ⚠️ **Subway / Road Diversions**: Live status for Milan Subway, Andheri Subway, King's Circle, etc.
  - 🌧️ **IMD Telemetry Nodes**: Real-time stations across Colaba, Santacruz AWS, Dadar, Kurla Mithi Basin, Andheri, and Borivali.
  - 🟢 **Normal Flow**: Verified clear routes (e.g. Bandra-Worli Sea Link).
- **Doppler Radar Playback Loop**: Simulated multi-band precipitation reflectivity contours with interactive time scrubber (12:00, 12:30, 13:00, LIVE, +15m, +30m) and dBZ scale.
- **Interactive Google Place Card**: Click any pin or locality to inspect live temperature, rain rate, BMC pump status, safety score, and AI briefing.

---

### 2. 👥 Three-Tier User Role System

| Role | Access Level | Description & Capabilities |
| :--- | :--- | :--- |
| **Normal Visitor (Guest)** | Public | Not logged in. Can explore the live map, telemetry, high tide warnings, radar loops, transit lifelines, and AI safety scores. Cannot submit reports or alter data. |
| **Contributor** | Logged In | Can register and log in with email and password. Can report ground weather incidents with locality, category, severity, water depth in cm, description, and **photo uploads**. Has spotter levels and reliability scores. |
| **Administrator** | `/admin` Portal | Restricted to authorized meteorological controllers via dedicated `/admin` URL. Can verify authentic citizen reports, **delete fake/misleading news**, **permanently ban user profiles and emails** spreading disinformation, and broadcast city emergency alerts. |

---

### 3. 🤖 AI Meteorology Agent & Situational Safety Scores
- **Safety Score Engine (0–100)**: Dynamically evaluates area risk levels (`Low Risk`, `Moderate Risk`, `High Risk`, `Severe Danger`) by synthesizing:
  1. **Official Open-Meteo Telemetry**: Live precipitation rate (mm/h), wind gusts, pressure, and high tide drainage lock.
  2. **Community Ground Observations**: Active waterlogging depths, road closures, and railway disruptions stored in SQLite.
  3. **Live Web Surfed News**: Real-time civic warnings and media bulletins.
- **Conversational AI Assistant**: Input any neighborhood or travel route query (e.g., *"Is Milan Subway open right now?"*) to receive situational guidance.
- **Zero API Key Requirement**: Built-in deterministic meteorological intelligence engine works out of the box with 0 keys. If an optional `GEMINI_API_KEY` is provided, it calls Gemini 1.5 Flash for deep natural language synthesis.

---

### 4. 🛰️ Official Open-Source Weather & Web Surfing
- **Open-Meteo Integration**: Fetches real-time temperature, apparent temperature, rainfall intensity, humidity, wind gusts, and pressure for Mumbai coordinates.
- **Arabian Sea Tidal Curve**: Astronomical high-tide peak (4.41m @ 14:18 IST) and drainage sluice gate backflow calculations.
- **Live Web Surfer**: Automatically aggregates news from **Google News RSS**, **Indian Express**, and live civic social feeds (#MumbaiRains, BMC Disaster Mgmt, Central Railway, Mumbai Traffic Police).

---

### 5. 🗄️ Persistent Database Architecture (`database.sqlite`)
Powered natively by Node v24's `node:sqlite` (zero C++ dependencies or binary builds required):
- `users`: Contributor accounts, hashed passwords (bcrypt), spotter levels, reliability metrics, ban status.
- `incidents`: Community ground reports with coordinates, severity, water levels, photo URLs, and verification flags.
- `banned_users`: Registry of banned emails, names, reasons, and ban timestamps.
- `alerts`: Active citywide flash notices broadcasted by the admin.
- `ai_area_reports`: Cached area safety evaluations and travel advisories.
- `upvotes`: Community validation votes per incident.

---

## 🔐 Credentials & Quick Access

### 🛡️ Administrator (`/admin`)
- **Portal URL**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **Email**: `admin@weatherwatch.mumbai`
- **Password**: `Admin@Mumbai2026`
*(Includes a 1-click "Auto-Fill" button on the login screen for instant testing)*

### 🧑‍💻 Sample Contributor Accounts
- **Rohan Mehta (Spotter Lvl 3)**:
  - **Email**: `rohan.mehta@weatherwatch.mumbai`
  - **Password**: `Spotter#2026`
- **Kunal Bansal (Traffic Spotter Lvl 2)**:
  - **Email**: `kunal.traffic@mumbai.in`
  - **Password**: `Kunal#2026`

---

## 🛠️ How to Run Locally

```bash
# 1. Install dependencies
npm.cmd install

# 2. Run the application
npm.cmd start
# or: node server.js

# 3. Open in browser:
# Public App:   http://localhost:3000
# Admin Portal: http://localhost:3000/admin
```

---

## 🧪 Automated Test Verification

Run the comprehensive 44-point automated test suite:
```bash
node test_suite.js
```
*(All 44 automated tests covering weather APIs, citizen submissions, photo delivery, AI safety scoring, and fake news banning pass with 100% success)*
