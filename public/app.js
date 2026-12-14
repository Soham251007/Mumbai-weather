// Mumbai Weather & Traffic Watch - Clean, Modern Full-Stack Frontend
// 100% Open & Key-Authenticated Leaflet Architecture (Zero Google Maps Billing)

// Global State
let mapEngine = 'leaflet';
let leafletMap = null;
let leafletMarkers = [];
let radarLayerGroup = null;
let trafficOverlayGroup = null;
let tomtomTrafficGroup = null;
let tomtomFlowLayer = null;
let tomtomIncidentLayer = null;
let trafficAlertsLayerGroup = null;
let liveTrafficAlerts = [];
let currentAlertsCategoryFilter = 'all';
let isTrafficVisible = true;
let isRadarVisible = false;
let isIncidentsVisible = true;
let mapPickMode = false;
let clickMarker = null;
let searchHighlightMarker = null;
let searchDebounceTimer = null;

let currentConfig = {
  hasCartoKey: false,
  cartoApiKey: '',
  hasGeminiKey: false,
  hasTomTomKey: false,
  tomTomApiKey: ''
};

let reportDraft = {
  authorName: '',
  authorEmail: '',
  category: 'traffic',
  locality: '',
  description: '',
  waterLevel: '',
  lat: '19.0760',
  lng: '72.8777',
  isPinnedFromMap: false
};

let currentUser = null;
let allIncidents = [];
let liveWeather = null;
let currentPanelTab = 'reports';

const MUMBAI_CENTER = [19.0760, 72.8777];
const DEFAULT_ZOOM = 12;

// 45+ Curated Mumbai Localities, Choke Points, Subways & Expressways
const MUMBAI_LOCATIONS = {
  // Waterlogging & Subways
  milan_subway: { name: 'Milan Subway (Santacruz)', sub: 'Waterlogging Hotspot • Western Suburbs', lat: 19.0838, lng: 72.8427, zoom: 16, type: 'subway', tags: ['santacruz', 'subway', 'water', 'flood'] },
  andheri_subway: { name: 'Andheri Subway', sub: 'Critical Underpass • Western Suburbs', lat: 19.1197, lng: 72.8468, zoom: 16, type: 'subway', tags: ['andheri', 'subway', 'sv road', 'flood'] },
  khar_subway: { name: 'Khar Subway', sub: 'Western Rail Underpass • Khar West', lat: 19.0725, lng: 72.8360, zoom: 16, type: 'subway', tags: ['khar', 'subway', 'rail'] },
  malad_subway: { name: 'Malad Subway', sub: 'Subway Choke Point • Malad West', lat: 19.1870, lng: 72.8490, zoom: 16, type: 'subway', tags: ['malad', 'subway'] },
  hindmata: { name: 'Hindmata Flyover & Underpass', sub: 'Waterlogging & Traffic Hub • Dadar', lat: 19.0182, lng: 72.8436, zoom: 16, type: 'subway', tags: ['hindmata', 'dadar', 'flood', 'flyover'] },
  kings_circle: { name: "King's Circle / Gandhi Market", sub: 'Monsoon Flood Zone • Sion/Matunga', lat: 19.0315, lng: 72.8572, zoom: 16, type: 'subway', tags: ['kings circle', 'gandhi market', 'sion', 'matunga', 'flood'] },

  // Expressways, Sea Links & Highways
  weh: { name: 'Western Express Highway (WEH)', sub: 'Arterial Corridor • Bandra to Dahisar', lat: 19.1050, lng: 72.8550, zoom: 14, type: 'expressway', tags: ['weh', 'highway', 'western express', 'arterial'] },
  eeh: { name: 'Eastern Express Highway (EEH)', sub: 'Arterial Corridor • Sion to Thane', lat: 19.1100, lng: 72.9300, zoom: 14, type: 'expressway', tags: ['eeh', 'highway', 'eastern express', 'thane'] },
  sea_link: { name: 'Bandra-Worli Sea Link (BWSL)', sub: 'Toll Freeway • Mahim Bay', lat: 19.0350, lng: 72.8170, zoom: 14, type: 'expressway', tags: ['sea link', 'bwsl', 'bandra', 'worli', 'toll'] },
  coastal_road: { name: 'Mumbai Coastal Road', sub: 'Freeway • Marine Drive to Worli', lat: 18.9800, lng: 72.8050, zoom: 14, type: 'expressway', tags: ['coastal road', 'marine drive', 'worli', 'tunnel'] },
  mthl: { name: 'Atal Setu (MTHL)', sub: 'Trans-Harbour Sea Link • Sewri to Nhava Sheva', lat: 18.9950, lng: 72.9200, zoom: 13, type: 'expressway', tags: ['atal setu', 'mthl', 'trans harbour', 'sewri'] },
  jvlr: { name: 'Jogeshwari-Vikhroli Link Road (JVLR)', sub: 'East-West Corridor • Powai / SEEPZ', lat: 19.1300, lng: 72.8800, zoom: 14, type: 'expressway', tags: ['jvlr', 'jogeshwari', 'vikhroli', 'link road'] },
  sclr: { name: 'Santacruz-Chembur Link Road (SCLR)', sub: 'Double-Decker Flyover • BKC / Kurla', lat: 19.0700, lng: 72.8850, zoom: 15, type: 'expressway', tags: ['sclr', 'santacruz', 'chembur', 'link road'] },
  eastern_freeway: { name: 'Eastern Freeway', sub: 'Elevated Corridor • Orange Gate to Chembur', lat: 19.0200, lng: 72.8700, zoom: 14, type: 'expressway', tags: ['eastern freeway', 'orange gate', 'chembur', 'freeway'] },

  // Major Junctions & Business Hubs
  bkc: { name: 'Bandra Kurla Complex (BKC)', sub: 'Central Business District & Choke Point', lat: 19.0670, lng: 72.8680, zoom: 15, type: 'business', tags: ['bkc', 'bandra kurla', 'business', 'g block'] },
  dadar: { name: 'Dadar TT & Plaza Cinema', sub: 'Central Transit Crossroads • Dadar', lat: 19.0182, lng: 72.8436, zoom: 15, type: 'landmark', tags: ['dadar', 'dadar tt', 'plaza', 'interchange'] },
  lower_parel: { name: 'Lower Parel & Phoenix Mills', sub: 'Corporate & Commercial Hub', lat: 18.9950, lng: 72.8300, zoom: 15, type: 'business', tags: ['lower parel', 'phoenix', 'palladium', 'mills'] },
  nariman_point: { name: 'Nariman Point & Colaba', sub: 'South Mumbai Financial District', lat: 18.9260, lng: 72.8220, zoom: 15, type: 'business', tags: ['nariman point', 'colaba', 'south mumbai'] },
  airport_t2: { name: 'CSMIA International Airport (T2)', sub: 'Terminal 2 & Sahar Elevated Road', lat: 19.0886, lng: 72.8679, zoom: 15, type: 'transit', tags: ['airport', 'csmia', 't2', 'sahar', 'international'] },
  airport_t1: { name: 'CSMIA Domestic Airport (T1)', sub: 'Terminal 1 • Santacruz East', lat: 19.0910, lng: 72.8520, zoom: 15, type: 'transit', tags: ['airport', 't1', 'domestic', 'santacruz'] },

  // South Mumbai
  csmt: { name: 'CSMT Station & Fort', sub: 'Heritage Rail Terminal & Heritage Area', lat: 18.9400, lng: 72.8353, zoom: 15, type: 'transit', tags: ['csmt', 'cst', 'fort', 'vt', 'victoria terminus'] },
  churchgate: { name: 'Churchgate & Marine Lines', sub: 'Western Rail Terminus', lat: 18.9322, lng: 72.8264, zoom: 15, type: 'transit', tags: ['churchgate', 'marine lines'] },
  marine_drive: { name: 'Marine Drive Promenade', sub: "Queen's Necklace & Chowpatty", lat: 18.9432, lng: 72.8230, zoom: 15, type: 'landmark', tags: ['marine drive', 'chowpatty', 'queens necklace'] },
  worli: { name: 'Worli Sea Face & Naka', sub: 'Coastal South Mumbai', lat: 19.0130, lng: 72.8180, zoom: 14, type: 'landmark', tags: ['worli', 'sea face', 'worli naka'] },
  haji_ali: { name: 'Haji Ali & Mahalaxmi', sub: 'Junction & Dargah Choke Point', lat: 18.9780, lng: 72.8120, zoom: 15, type: 'landmark', tags: ['haji ali', 'mahalaxmi', 'pedder road'] },
  byculla: { name: 'Byculla & Rani Bagh', sub: 'Central South Mumbai', lat: 18.9780, lng: 72.8330, zoom: 15, type: 'suburb', tags: ['byculla', 'rani bagh'] },

  // Western Suburbs
  bandra: { name: 'Bandra West (Linking Rd & Hill Rd)', sub: 'Shopping & Coastal Suburb', lat: 19.0596, lng: 72.8295, zoom: 14, type: 'suburb', tags: ['bandra', 'linking road', 'hill road', 'bandra west'] },
  juhu: { name: 'Juhu Beach & Tara Road', sub: 'Coastal Tourist Area & Residential', lat: 19.1000, lng: 72.8260, zoom: 14, type: 'landmark', tags: ['juhu', 'beach', 'tara road', 'jvpd'] },
  andheri: { name: 'Andheri West & Station', sub: 'Major Metro & Rail Hub', lat: 19.1197, lng: 72.8468, zoom: 14, type: 'suburb', tags: ['andheri', 'andheri west', 'station', 'metro'] },
  lokhandwala: { name: 'Lokhandwala Complex', sub: 'Andheri West Residential & Market', lat: 19.1410, lng: 72.8280, zoom: 15, type: 'suburb', tags: ['lokhandwala', 'andheri west', 'market'] },
  versova: { name: 'Versova Beach & Yari Road', sub: 'Coastal Hub & Metro Terminus', lat: 19.1330, lng: 72.8140, zoom: 14, type: 'suburb', tags: ['versova', 'yari road', 'beach'] },
  goregaon: { name: 'Goregaon & Hub Mall', sub: 'Western Suburbs Hub • Film City', lat: 19.1660, lng: 72.8520, zoom: 14, type: 'suburb', tags: ['goregaon', 'hub mall', 'aarey', 'film city'] },
  malad: { name: 'Malad West & Link Road', sub: 'Inorbit Mall & Commercial Stretch', lat: 19.1860, lng: 72.8480, zoom: 14, type: 'suburb', tags: ['malad', 'inorbit', 'link road', 'mindspace'] },
  kandivali: { name: 'Kandivali & Mahavir Nagar', sub: 'Western Suburb Food & Retail Hub', lat: 19.2060, lng: 72.8520, zoom: 14, type: 'suburb', tags: ['kandivali', 'mahavir nagar'] },
  borivali: { name: 'Borivali West & SGNP', sub: 'National Park & Rail Terminus', lat: 19.2307, lng: 72.8567, zoom: 14, type: 'suburb', tags: ['borivali', 'sgnp', 'national park'] },
  dahisar: { name: 'Dahisar Toll Naka', sub: 'Northern Mumbai Checkpoint', lat: 19.2570, lng: 72.8630, zoom: 14, type: 'landmark', tags: ['dahisar', 'toll naka', 'toll'] },

  // Central & Eastern Suburbs
  kurla: { name: 'Kurla & Mithi Basin', sub: 'Rail Junction & Monsoon Flood Zone', lat: 19.0657, lng: 72.8794, zoom: 15, type: 'subway', tags: ['kurla', 'mithi river', 'railway junction', 'flood'] },
  sion: { name: 'Sion Circle & Pratiksha Nagar', sub: 'Central Gateway & Choke Point', lat: 19.0400, lng: 72.8630, zoom: 15, type: 'landmark', tags: ['sion', 'pratiksha nagar', 'circle'] },
  chembur: { name: 'Chembur Naka & Diamond Garden', sub: 'Eastern Freeway Entrance', lat: 19.0522, lng: 72.8994, zoom: 14, type: 'suburb', tags: ['chembur', 'diamond garden', 'naka'] },
  ghatkopar: { name: 'Ghatkopar Station & Metro', sub: 'Metro 1 Interchange & LBS Marg', lat: 19.0860, lng: 72.9080, zoom: 14, type: 'suburb', tags: ['ghatkopar', 'lbs marg', 'metro'] },
  vikhroli: { name: 'Vikhroli & Godrej Colony', sub: 'Eastern Expressway Stretch', lat: 19.1100, lng: 72.9280, zoom: 14, type: 'suburb', tags: ['vikhroli', 'godrej'] },
  kanjurmarg: { name: 'Kanjurmarg & Bhandup', sub: 'Industrial & Metro 6 Hub', lat: 19.1300, lng: 72.9350, zoom: 14, type: 'suburb', tags: ['kanjurmarg', 'bhandup'] },
  powai: { name: 'Powai Lake & Hiranandani', sub: 'Tech Hub & IT Campus (IIT Bombay)', lat: 19.1170, lng: 72.9050, zoom: 14, type: 'landmark', tags: ['powai', 'hiranandani', 'iit', 'lake'] },
  mulund: { name: 'Mulund Check Naka', sub: 'Eastern Gateway to Thane', lat: 19.1720, lng: 72.9560, zoom: 14, type: 'suburb', tags: ['mulund', 'check naka'] },
  thane: { name: 'Thane Majiwada & Station', sub: 'Metropolitan Junction', lat: 19.2183, lng: 72.9781, zoom: 13, type: 'suburb', tags: ['thane', 'majiwada', 'creek'] },
  vashi: { name: 'Vashi Toll & Sector 17', sub: 'Navi Mumbai Gateway & Palm Beach Rd', lat: 19.0330, lng: 73.0297, zoom: 14, type: 'suburb', tags: ['vashi', 'navi mumbai', 'toll', 'palm beach'] }
};

function getClosestMumbaiLocality(lat, lng) {
  let closest = null;
  let minDist = Infinity;
  for (const loc of Object.values(MUMBAI_LOCATIONS)) {
    const dLat = loc.lat - lat;
    const dLng = loc.lng - lng;
    const dist = Math.sqrt(dLat * dLat + dLng * dLng);
    if (dist < minDist) {
      minDist = dist;
      closest = loc;
    }
  }
  return closest;
}

// ====================================================
// INITIALIZATION
// ====================================================

document.addEventListener('DOMContentLoaded', async () => {
  startRealTimeClock();
  initAuth();
  await loadAppConfig();
  initMapEngine();
  loadLiveWeather();
  loadIncidents();
  loadVerifiedNews();
  loadTrafficAlerts();
  loadCityBroadcastAlert();

  // Periodically poll weather every 2 minutes
  setInterval(loadLiveWeather, 120000);
  // Periodically refresh incidents every 30 seconds
  setInterval(loadIncidents, 30000);
  // Periodically refresh real-time traffic alerts every 2 minutes
  setInterval(loadTrafficAlerts, 120000);
  // Periodically refresh citywide alerts from DB every 1 minute
  setInterval(loadCityBroadcastAlert, 60000);
});

// Dynamic Real-Time IST Clock
function startRealTimeClock() {
  const clockEl = document.getElementById('live-clock-display');
  function update() {
    const now = new Date();
    const formatted = now.toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }) + ' IST';
    if (clockEl) clockEl.innerText = formatted;
  }
  update();
  setInterval(update, 1000);
}

// Load backend configuration & API keys
async function loadAppConfig() {
  try {
    const res = await fetch('/api/config');
    if (res.ok) {
      currentConfig = await res.json();
      updateConfigUiPills();
    }
  } catch (err) {
    console.warn('Config fetch error:', err.message);
  }
}

function updateConfigUiPills() {
  const geminiPill = document.getElementById('gemini-status-pill');
  const cartoPill = document.getElementById('carto-status-pill');
  const tomtomPill = document.getElementById('tomtom-status-pill');
  const geminiInput = document.getElementById('input-gemini-key');
  const cartoInput = document.getElementById('input-carto-key');
  const tomtomInput = document.getElementById('input-tomtom-key');

  if (cartoPill) {
    if (currentConfig.hasCartoKey || currentConfig.cartoApiKey) {
      cartoPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#e6f4ea] text-googleGreen';
      cartoPill.innerText = 'Connected & Active';
    } else {
      cartoPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f3f4] text-[#5f6368]';
      cartoPill.innerText = 'Not Set';
    }
  }

  if (cartoInput && currentConfig.cartoApiKey) {
    cartoInput.value = currentConfig.cartoApiKey;
  }

  if (currentConfig.hasGeminiKey) {
    if (geminiPill) {
      geminiPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#e6f4ea] text-googleGreen';
      geminiPill.innerText = 'Connected';
    }
  } else {
    if (geminiPill) {
      geminiPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f3f4] text-[#5f6368]';
      geminiPill.innerText = 'Not Set (Using Local AI)';
    }
  }

  if (geminiInput && currentConfig.geminiApiKey) {
    geminiInput.value = currentConfig.geminiApiKey;
  }

  if (tomtomPill) {
    if (currentConfig.hasTomTomKey || currentConfig.tomTomApiKey) {
      tomtomPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#e6f4ea] text-googleGreen';
      tomtomPill.innerText = 'Connected & Active';
    } else {
      tomtomPill.className = 'text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#f1f3f4] text-[#5f6368]';
      tomtomPill.innerText = 'Not Set';
    }
  }

  if (tomtomInput && currentConfig.tomTomApiKey) {
    tomtomInput.value = currentConfig.tomTomApiKey;
  }
}

// ====================================================
// MAP INITIALIZATION (Carto Voyager & High-Detail Mapping)
// ====================================================

let cartoVoyagerLayer = null;
let esriStreetLayer = null;
let osmStandardLayer = null;
let esriSatelliteBase = null;
let esriSatelliteLabels = null;
let esriSatelliteGroup = null;
let cartoDarkLayer = null;
let currentStyleIndex = 0;

const MAP_STYLES = [
  { id: 'carto-voyager', name: 'Carto Voyager (Key Active)' },
  { id: 'esri-streets', name: 'Esri Streets (No Key / 100% Clean)' },
  { id: 'osm-standard', name: 'OpenStreetMap (100% Open-Source)' },
  { id: 'satellite-hybrid', name: 'Satellite Hybrid' },
  { id: 'carto-dark', name: 'Carto Dark Matter' }
];

function initMapEngine() {
  initLeafletWithCarto();
}

function initLeafletWithCarto() {
  mapEngine = 'leaflet';
  const mapContainer = document.getElementById('map');
  mapContainer.innerHTML = '';

  leafletMap = L.map('map', {
    center: MUMBAI_CENTER,
    zoom: DEFAULT_ZOOM,
    minZoom: 10,
    maxZoom: 18,
    zoomControl: false,
    attributionControl: false
  });

  const cartoKey = (currentConfig.cartoApiKey || '').trim();
  const cartoQuery = cartoKey ? `?key=${encodeURIComponent(cartoKey)}&v=clean_2026` : '?v=clean_2026';

  // 1. Carto Voyager (Clean & detailed roads with optional API key authentication + cache-buster)
  cartoVoyagerLayer = L.tileLayer(`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png${cartoQuery}`, {
    maxZoom: 18,
    maxNativeZoom: 18,
    subdomains: 'abcd',
    attribution: '&copy; CartoDB &copy; OpenStreetMap'
  });

  // 2. Esri World Street Map - High resolution local streets and highway shields (Zero API Key Needed)
  esriStreetLayer = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    maxNativeZoom: 18,
    attribution: 'Tiles &copy; Esri'
  });

  // 3. OpenStreetMap Standard - 100% Open-Source Community Cartography (Zero API Key Needed)
  osmStandardLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    maxNativeZoom: 18,
    attribution: '&copy; OpenStreetMap contributors'
  });

  // 4. Esri World Imagery (Satellite) + Street Labels Overlay
  esriSatelliteBase = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    maxNativeZoom: 18,
    attribution: 'Imagery &copy; Esri'
  });
  esriSatelliteLabels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 18,
    maxNativeZoom: 18
  });
  esriSatelliteGroup = L.layerGroup([esriSatelliteBase, esriSatelliteLabels]);

  // 5. Carto Dark Matter (Night Radar Mode with optional key + cache-buster)
  cartoDarkLayer = L.tileLayer(`https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png${cartoQuery}`, {
    maxZoom: 18,
    maxNativeZoom: 18,
    subdomains: 'abcd',
    attribution: '&copy; CartoDB'
  });

  // Default to Carto Voyager
  cartoVoyagerLayer.addTo(leafletMap);
  currentStyleIndex = 0;
  updateMapStyleDisplay(MAP_STYLES[0]);

  // 1. Official TomTom Real-Time Traffic Flow & Incident Layers (Enabled when TOMTOM_API_KEY is configured)
  const tomtomKey = (currentConfig.tomTomApiKey || '').trim();
  tomtomTrafficGroup = L.layerGroup();
  if (tomtomKey) {
    tomtomFlowLayer = L.tileLayer(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${encodeURIComponent(tomtomKey)}`, {
      maxZoom: 18,
      maxNativeZoom: 18,
      opacity: 0.85,
      attribution: '&copy; TomTom Traffic'
    });
    tomtomIncidentLayer = L.tileLayer(`https://api.tomtom.com/traffic/map/4/tile/incidents/s0/{z}/{x}/{y}.png?key=${encodeURIComponent(tomtomKey)}`, {
      maxZoom: 18,
      maxNativeZoom: 18,
      opacity: 0.95,
      attribution: '&copy; TomTom Incidents'
    });
    tomtomTrafficGroup.addLayer(tomtomFlowLayer);
    tomtomTrafficGroup.addLayer(tomtomIncidentLayer);
  }
  trafficAlertsLayerGroup = L.layerGroup();
  if (isTrafficVisible) {
    tomtomTrafficGroup.addTo(leafletMap);
    trafficAlertsLayerGroup.addTo(leafletMap);
    const legend = document.getElementById('traffic-legend');
    if (legend) legend.classList.remove('hidden');
  }

  // 2. Radar layer group
  radarLayerGroup = L.layerGroup().addTo(leafletMap);
  // 3. Incident markers group
  leafletMarkers = L.layerGroup().addTo(leafletMap);

  L.control.zoom({ position: 'bottomright' }).addTo(leafletMap);

  // Map Click for Location Picking (Draft Preserving & Auto-Locality Naming)
  leafletMap.on('click', (e) => {
    if (mapPickMode) {
      const lat = parseFloat(e.latlng.lat.toFixed(4));
      const lng = parseFloat(e.latlng.lng.toFixed(4));

      const nearest = getClosestMumbaiLocality(lat, lng);
      const localityTitle = nearest 
        ? `${nearest.name} (${lat.toFixed(4)}, ${lng.toFixed(4)})` 
        : `Mumbai Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

      reportDraft.lat = String(lat);
      reportDraft.lng = String(lng);
      reportDraft.locality = localityTitle;
      reportDraft.isPinnedFromMap = true;

      if (clickMarker) leafletMap.removeLayer(clickMarker);
      clickMarker = L.marker([lat, lng], {
        icon: L.divIcon({
          className: 'custom-marker-pin',
          html: `
            <div class="w-8 h-8 rounded-full bg-googleBlue text-white flex items-center justify-center shadow-lg border-2 border-white animate-bounce">
              <span class="material-symbols-outlined text-base">pin_drop</span>
            </div>
          `,
          iconSize: [32, 32],
          iconAnchor: [16, 32]
        })
      }).addTo(leafletMap);

      mapPickMode = false;
      openReportDrawer();
      showToast(`Location captured: ${localityTitle}`);

      // Async reverse geocoding with Nominatim to refine street name if available
      try {
        fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, { headers: { 'Accept-Language': 'en' } })
          .then(r => r.json())
          .then(data => {
            if (data && data.address) {
              const road = data.address.road || data.address.suburb || data.address.neighbourhood;
              if (road) {
                const refined = `${road}, Mumbai (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
                reportDraft.locality = refined;
                const locEl = document.getElementById('form-locality');
                if (locEl && (!locEl.value || locEl.value === localityTitle)) {
                  locEl.value = refined;
                }
              }
            }
          })
          .catch(() => {});
      } catch (err) {}
    }
  });

  renderLeafletIncidents();
}

function updateMapStyleDisplay(style) {
  const nameEl = document.getElementById('map-style-name');
  const badgeEl = document.getElementById('active-map-badge');
  if (nameEl) nameEl.innerText = style.name;
  if (badgeEl) badgeEl.innerText = `${style.name} Active`;
}

function cycleMapStyle() {
  if (!leafletMap) return;

  const current = MAP_STYLES[currentStyleIndex];
  removeCurrentMapLayer(current.id);

  currentStyleIndex = (currentStyleIndex + 1) % MAP_STYLES.length;
  const next = MAP_STYLES[currentStyleIndex];

  applyMapLayer(next.id);
  updateMapStyleDisplay(next);
  showToast(`Switched map to ${next.name}`);
}

function setMapStyle(styleId) {
  if (!leafletMap) return;
  const targetIdx = MAP_STYLES.findIndex(s => s.id === styleId);
  if (targetIdx === -1) return;

  const current = MAP_STYLES[currentStyleIndex];
  removeCurrentMapLayer(current.id);

  currentStyleIndex = targetIdx;
  const next = MAP_STYLES[currentStyleIndex];
  applyMapLayer(next.id);
  updateMapStyleDisplay(next);
  showToast(`Switched map to ${next.name}`);
}

function removeCurrentMapLayer(styleId) {
  if (styleId === 'carto-voyager' && cartoVoyagerLayer) leafletMap.removeLayer(cartoVoyagerLayer);
  else if (styleId === 'esri-streets' && esriStreetLayer) leafletMap.removeLayer(esriStreetLayer);
  else if (styleId === 'osm-standard' && osmStandardLayer) leafletMap.removeLayer(osmStandardLayer);
  else if (styleId === 'satellite-hybrid' && esriSatelliteGroup) leafletMap.removeLayer(esriSatelliteGroup);
  else if (styleId === 'carto-dark' && cartoDarkLayer) leafletMap.removeLayer(cartoDarkLayer);
}

function applyMapLayer(styleId) {
  if (styleId === 'carto-voyager' && cartoVoyagerLayer) cartoVoyagerLayer.addTo(leafletMap);
  else if (styleId === 'esri-streets' && esriStreetLayer) esriStreetLayer.addTo(leafletMap);
  else if (styleId === 'osm-standard' && osmStandardLayer) osmStandardLayer.addTo(leafletMap);
  else if (styleId === 'satellite-hybrid' && esriSatelliteGroup) esriSatelliteGroup.addTo(leafletMap);
  else if (styleId === 'carto-dark' && cartoDarkLayer) cartoDarkLayer.addTo(leafletMap);
}

// ====================================================
// LAYER TOGGLES (TomTom Traffic, Radar, Incidents)
// ====================================================

function resetMapView() {
  if (leafletMap) {
    leafletMap.setView(MUMBAI_CENTER, DEFAULT_ZOOM);
  }
}

function toggleTrafficLayer() {
  isTrafficVisible = !isTrafficVisible;
  const btn = document.getElementById('btn-toggle-traffic');
  const legend = document.getElementById('traffic-legend');

  if (leafletMap && tomtomTrafficGroup) {
    if (isTrafficVisible) {
      if (!leafletMap.hasLayer(tomtomTrafficGroup)) {
        tomtomTrafficGroup.addTo(leafletMap);
      }
      if (trafficAlertsLayerGroup && !leafletMap.hasLayer(trafficAlertsLayerGroup)) {
        trafficAlertsLayerGroup.addTo(leafletMap);
      }
      if (legend) legend.classList.remove('hidden');
      showToast('TomTom live traffic flow & alerts active');
    } else {
      leafletMap.removeLayer(tomtomTrafficGroup);
      if (trafficAlertsLayerGroup && leafletMap.hasLayer(trafficAlertsLayerGroup)) {
        leafletMap.removeLayer(trafficAlertsLayerGroup);
      }
      if (legend) legend.classList.add('hidden');
      showToast('Live traffic layer hidden');
    }
  }

  if (btn) {
    if (isTrafficVisible) {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all bg-[#e8f0fe] text-googleBlue';
    } else {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] flex items-center gap-1.5 transition-all';
    }
  }
}

function toggleRadarLayer() {
  isRadarVisible = !isRadarVisible;
  const btn = document.getElementById('btn-toggle-radar');

  if (mapEngine === 'leaflet' && leafletMap && radarLayerGroup) {
    if (isRadarVisible) {
      // Clean Open-Meteo precipitation radar overlay circle
      const rainRate = (liveWeather && liveWeather.rainRate) || 0;
      const color = rainRate > 15 ? '#d93025' : (rainRate > 5 ? '#f9ab00' : '#1e8e3e');
      const radarCircle = L.circle(MUMBAI_CENTER, {
        color: color,
        fillColor: color,
        fillOpacity: 0.15,
        radius: 12000,
        weight: 1.5,
        dashArray: '4, 4'
      });
      radarLayerGroup.addLayer(radarCircle);
    } else {
      radarLayerGroup.clearLayers();
    }
  }

  if (btn) {
    if (isRadarVisible) {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all bg-[#e8f0fe] text-googleBlue';
    } else {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-medium text-[#3c4043] hover:bg-[#f1f3f4] flex items-center gap-1.5 transition-all';
    }
  }
}

function toggleIncidentsLayer() {
  isIncidentsVisible = !isIncidentsVisible;
  const btn = document.getElementById('btn-toggle-incidents');

  if (mapEngine === 'leaflet' && leafletMarkers && leafletMap) {
    if (isIncidentsVisible) leafletMap.addLayer(leafletMarkers);
    else leafletMap.removeLayer(leafletMarkers);
  } else if (mapEngine === 'google') {
    googleMarkers.forEach(m => m.setVisible(isIncidentsVisible));
  }

  if (btn) {
    if (isIncidentsVisible) {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all bg-[#e6f4ea] text-googleGreen';
    } else {
      btn.className = 'px-3 py-1.5 rounded-full text-xs font-medium text-[#5f6368] hover:bg-[#f1f3f4] flex items-center gap-1.5 transition-all';
    }
  }
}

// ====================================================
// CITYWIDE BROADCAST ALERT (Persistent from SQLite DB)
// ====================================================

let activeCityAlert = null;

async function loadCityBroadcastAlert() {
  try {
    const res = await fetch('/api/alerts');
    if (!res.ok) return;
    const alert = await res.json();
    activeCityAlert = alert;

    const banner = document.getElementById('citywide-broadcast-banner');
    if (!banner || !alert) return;

    // Show banner only if active and severity is warning (red, amber, yellow)
    if (alert.active && alert.severity && alert.severity !== 'green') {
      const titleEl = document.getElementById('broadcast-banner-title');
      const msgEl = document.getElementById('broadcast-banner-msg');
      const iconEl = document.getElementById('broadcast-banner-icon');

      if (titleEl) titleEl.innerText = alert.title || 'CIVIC ALERT';
      if (msgEl) msgEl.innerText = alert.message || '';

      if (alert.severity === 'red') {
        banner.className = 'absolute top-0 left-0 right-0 z-30 px-4 py-2 flex items-center justify-between text-xs font-semibold shadow-md bg-red-600 text-white border-b border-red-700';
        if (iconEl) iconEl.innerText = 'warning';
      } else if (alert.severity === 'amber') {
        banner.className = 'absolute top-0 left-0 right-0 z-30 px-4 py-2 flex items-center justify-between text-xs font-semibold shadow-md bg-amber-500 text-slate-900 border-b border-amber-600';
        if (iconEl) iconEl.innerText = 'error';
      } else if (alert.severity === 'yellow') {
        banner.className = 'absolute top-0 left-0 right-0 z-30 px-4 py-2 flex items-center justify-between text-xs font-semibold shadow-md bg-yellow-400 text-slate-900 border-b border-yellow-500';
        if (iconEl) iconEl.innerText = 'info';
      }
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  } catch (err) {
    console.warn('City alert fetch error:', err);
  }
}

function dismissLocalAlertBanner() {
  const banner = document.getElementById('citywide-broadcast-banner');
  if (banner) banner.classList.add('hidden');
}

// ====================================================
// LIVE WEATHER & TELEMETRY (Truthful, Real-time)
// ====================================================

async function loadLiveWeather() {
  try {
    const res = await fetch('/api/weather/live');
    if (!res.ok) return;
    liveWeather = await res.json();

    const summaryEl = document.getElementById('header-weather-summary');
    if (summaryEl) {
      summaryEl.innerText = `${liveWeather.temperature}°C • ${liveWeather.condition} • ${liveWeather.rainRate} mm/h rain`;
    }

    // Refresh traffic speeds if weather changes
    renderTrafficCorridors();
  } catch (err) {
    console.warn('Live weather error:', err);
  }
}

// ====================================================
// INCIDENTS & COMMUNITY GROUND REPORTS (Truthful & AI Summarized)
// ====================================================

async function loadIncidents() {
  try {
    const res = await fetch('/api/incidents');
    if (!res.ok) return;
    allIncidents = await res.json();

    // Update counters
    const count = allIncidents.length;
    const pillLabel = document.getElementById('incidents-pill-label');
    const tabCount = document.getElementById('tab-reports-count');
    if (pillLabel) pillLabel.innerText = `Reports (${count})`;
    if (tabCount) tabCount.innerText = count;

    renderIncidentCards();
    renderLeafletIncidents();
    renderTrafficCorridors();
  } catch (err) {
    console.warn('Load incidents error:', err);
  }
}

function getCategoryMeta(cat) {
  switch (cat) {
    case 'traffic':
      return { label: 'Traffic Alert', icon: 'traffic', color: '#ea8600', bg: '#fef7e0' };
    case 'closure':
      return { label: 'Road Closure', icon: 'block', color: '#d93025', bg: '#fce8e6' };
    case 'waterlogging':
      return { label: 'Waterlogging', icon: 'flood', color: '#1a73e8', bg: '#e8f0fe' };
    case 'tree_fall':
      return { label: 'Hazard / Debris', icon: 'warning', color: '#b06000', bg: '#fef7e0' };
    case 'railway':
      return { label: 'Railway Disruption', icon: 'train', color: '#9333ea', bg: '#f3e8ff' };
    default:
      return { label: 'Civic Report', icon: 'info', color: '#1e8e3e', bg: '#e6f4ea' };
  }
}

function renderIncidentCards() {
  const container = document.getElementById('incident-reports-list');
  if (!container) return;

  if (allIncidents.length === 0) {
    container.innerHTML = `
      <div class="p-6 rounded-2xl bg-[#f8f9fa] border border-[#dadce0] flex flex-col items-center text-center gap-2">
        <div class="w-12 h-12 rounded-full bg-[#e6f4ea] flex items-center justify-center text-googleGreen">
          <span class="material-symbols-outlined text-2xl">verified</span>
        </div>
        <span class="text-xs font-bold text-[#202124]">All Roads Clear</span>
        <p class="text-[11px] text-[#5f6368] max-w-xs">
          No active traffic jams, road closures, or flood issues reported right now.
        </p>
        <button onclick="openReportDrawer()" class="mt-1 px-3 py-1.5 rounded-full bg-googleBlue text-white text-[11px] font-semibold hover:bg-googleBlueHover transition-colors">
          Report New Incident
        </button>
      </div>
    `;
    return;
  }

  container.innerHTML = allIncidents.map(inc => {
    const meta = getCategoryMeta(inc.category);
    const summary = inc.ai_summary || inc.description;
    const timeFormatted = formatTimeAgo(inc.created_at);

    return `
      <div class="p-3 rounded-xl bg-white border border-[#dadce0] hover:border-[#1a73e8] hover:shadow-sm transition-all cursor-pointer flex flex-col gap-2" onclick="panToIncident(${inc.latitude}, ${inc.longitude})">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1" style="background-color: ${meta.bg}; color: ${meta.color};">
              <span class="material-symbols-outlined text-xs">${meta.icon}</span>
              <span>${meta.label}</span>
            </span>
            <span class="text-[10px] text-[#5f6368]">• ${timeFormatted}</span>
          </div>
          <span class="text-[10px] font-semibold px-1.5 py-0.5 rounded ${inc.severity === 'critical' ? 'bg-[#fce8e6] text-[#d93025]' : 'bg-[#f1f3f4] text-[#5f6368]'} uppercase">
            ${inc.severity || 'Moderate'}
          </span>
        </div>

        <div class="text-xs font-bold text-[#202124] flex items-center gap-1">
          <span class="material-symbols-outlined text-sm text-[#5f6368]">location_on</span>
          <span>${escapeHtml(inc.locality)}</span>
        </div>

        <p class="text-xs text-[#3c4043] leading-relaxed line-clamp-2">
          ${escapeHtml(summary)}
        </p>

        ${inc.water_level_cm > 0 ? `
          <div class="text-[11px] text-googleBlue font-medium flex items-center gap-1">
            <span class="material-symbols-outlined text-xs">waves</span>
            <span>Water level: ${inc.water_level_cm} cm</span>
          </div>
        ` : ''}

        ${inc.photo_url ? `
          <div class="mt-1 rounded-lg overflow-hidden border border-[#dadce0] max-h-32">
            <img src="${inc.photo_url}" alt="Incident Proof" class="w-full h-28 object-cover"/>
          </div>
        ` : ''}

        <div class="flex items-center justify-between pt-1 border-t border-[#f1f3f4] text-[11px] text-[#5f6368]">
          <span class="text-[10px]">Reported by ${escapeHtml(inc.author_name || 'Citizen')}</span>
          <button onclick="upvoteIncident(${inc.id}, event)" class="flex items-center gap-1 hover:text-googleBlue px-2 py-0.5 rounded hover:bg-[#f1f3f4] transition-colors" title="Confirm / Upvote">
            <span class="material-symbols-outlined text-sm">thumb_up</span>
            <span id="upvote-count-${inc.id}">${inc.upvotes || 1}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function renderLeafletIncidents() {
  if (!leafletMarkers) return;
  leafletMarkers.clearLayers();

  allIncidents.forEach(inc => {
    const meta = getCategoryMeta(inc.category);
    const marker = L.marker([inc.latitude, inc.longitude], {
      icon: L.divIcon({
        className: 'custom-marker-pin',
        html: `
          <div class="w-7 h-7 rounded-full flex items-center justify-center shadow-md border-2 border-white" style="background-color: ${meta.color}; color: white;">
            <span class="material-symbols-outlined text-sm">${meta.icon}</span>
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      })
    });

    const popupHtml = `
      <div class="p-3 max-w-xs flex flex-col gap-1.5 font-sans">
        <div class="flex items-center gap-1.5">
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" style="background-color: ${meta.bg}; color: ${meta.color};">
            ${meta.label}
          </span>
          <span class="text-[10px] text-[#5f6368]">${formatTimeAgo(inc.created_at)}</span>
        </div>
        <div class="text-xs font-bold text-[#202124]">${escapeHtml(inc.locality)}</div>
        <p class="text-xs text-[#3c4043] leading-relaxed">${escapeHtml(inc.ai_summary || inc.description)}</p>
        ${inc.photo_url ? `<img src="${inc.photo_url}" class="w-full h-24 object-cover rounded-lg mt-1"/>` : ''}
        <div class="text-[10px] text-[#5f6368] pt-1 border-t border-[#f1f3f4] flex items-center justify-between">
          <span>By ${escapeHtml(inc.author_name)}</span>
          <span class="font-bold text-googleBlue">▲ ${inc.upvotes || 1} confirmations</span>
        </div>
      </div>
    `;
    marker.bindPopup(popupHtml);
    leafletMarkers.addLayer(marker);
  });
}

function panToIncident(lat, lng) {
  if (leafletMap) {
    leafletMap.setView([lat, lng], 16);
  }
}

async function upvoteIncident(id, event) {
  if (event) event.stopPropagation();
  try {
    const res = await fetch(`/api/incidents/${id}/upvote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_identifier: currentUser?.email || 'visitor_' + Date.now() })
    });
    if (res.ok) {
      const data = await res.json();
      const el = document.getElementById(`upvote-count-${id}`);
      if (el) el.innerText = data.upvotes;
      showToast('Incident report confirmed.');
    }
  } catch (err) {
    console.warn('Upvote error:', err);
  }
}

// ====================================================
// VERIFIED NEWS & OFFICIAL IMD BULLETINS (No Mock/Fake)
// ====================================================

async function loadVerifiedNews() {
  try {
    const res = await fetch('/api/news/live');
    if (!res.ok) return;
    const data = await res.json();

    const container = document.getElementById('verified-news-list');
    if (!container) return;

    let html = '';

    // Official Bulletins First
    if (data.officialBulletins && data.officialBulletins.length > 0) {
      html += data.officialBulletins.map(b => `
        <div class="p-3 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] flex flex-col gap-1">
          <div class="flex items-center justify-between text-[10px] font-bold text-googleBlue uppercase">
            <span>${escapeHtml(b.tag || 'Official Advisory')}</span>
            <span>${b.time || 'Live'}</span>
          </div>
          <p class="text-xs font-semibold text-[#202124] leading-snug">
            ${escapeHtml(b.headline)}
          </p>
          <span class="text-[10px] text-[#5f6368]">${escapeHtml(b.department || 'IMD Mumbai')}</span>
        </div>
      `).join('');
    }

    // Real-Time Google News RSS Articles (Filtered to recent verified news)
    if (data.articles && data.articles.length > 0) {
      html += data.articles.map(art => `
        <a href="${art.link}" target="_blank" rel="noopener noreferrer" class="p-3 rounded-xl bg-white border border-[#dadce0] hover:border-googleBlue hover:shadow-sm transition-all flex flex-col gap-1.5 group">
          <div class="flex items-center justify-between text-[10px] text-[#5f6368]">
            <span class="font-bold text-[#202124] group-hover:text-googleBlue transition-colors">${escapeHtml(art.source)}</span>
            <span>${escapeHtml(art.publishedAt)}</span>
          </div>
          <h4 class="text-xs font-semibold text-[#202124] group-hover:text-googleBlue transition-colors line-clamp-2">
            ${escapeHtml(art.title)}
          </h4>
          <span class="text-[10px] text-googleBlue flex items-center gap-0.5 mt-0.5 font-medium">
            Read verified article <span class="material-symbols-outlined text-xs">arrow_outward</span>
          </span>
        </a>
      `).join('');
    } else {
      html += `
        <div class="p-4 text-center text-xs text-[#5f6368]">
          No major weather alerts reported in the last 48 hours.
        </div>
      `;
    }

    container.innerHTML = html;
  } catch (err) {
    console.warn('News load error:', err);
  }
}

// ====================================================
// REAL-TIME TOMTOM TRAFFIC ALERTS & ROADBLOCKS
// ====================================================

async function loadTrafficAlerts() {
  try {
    const res = await fetch('/api/traffic/alerts');
    if (!res.ok) return;
    const data = await res.json();
    liveTrafficAlerts = data.alerts || [];

    // Update traffic legend badges
    const roadblocksBadge = document.getElementById('traffic-roadblocks-badge');
    if (roadblocksBadge) {
      roadblocksBadge.innerText = `${data.summary?.roadblocks || 0} Roadblocks`;
    }
    const jamsBadge = document.getElementById('traffic-jams-badge');
    if (jamsBadge) {
      jamsBadge.innerText = `${data.summary?.highTraffic || 0} Jams`;
    }

    // Update panel tab counter
    const tabCount = document.getElementById('tab-traffic-count');
    if (tabCount) {
      tabCount.innerText = String(liveTrafficAlerts.length);
    }

    renderTrafficAlertsOnMap();
    renderTrafficAlertsList();
  } catch (err) {
    console.warn('Failed to load traffic alerts:', err);
  }
}

function renderTrafficAlertsOnMap() {
  if (!leafletMap || !trafficAlertsLayerGroup) return;
  trafficAlertsLayerGroup.clearLayers();

  const filtered = liveTrafficAlerts.filter(a => {
    if (currentAlertsCategoryFilter === 'all') return true;
    return a.type === currentAlertsCategoryFilter;
  });

  filtered.forEach(alert => {
    let pinClass = 'traffic-alert-pin';
    let iconHtml = '';

    if (alert.type === 'roadblock') {
      pinClass = 'roadblock-alert-pin';
      iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group" title="⛔ ${escapeHtml(alert.badge)}: ${escapeHtml(alert.road)}">
          <div class="absolute -inset-1 rounded-full bg-red-500/35 animate-ping pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-[#d93025] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-125 transition-transform">
            <span class="material-symbols-outlined text-[13px] leading-none">block</span>
          </div>
        </div>
      `;
    } else if (alert.type === 'high_traffic') {
      pinClass = 'hightraffic-alert-pin';
      iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group" title="🛑 ${escapeHtml(alert.badge)}: ${escapeHtml(alert.road)}">
          <div class="absolute -inset-1 rounded-full bg-amber-500/35 animate-ping pointer-events-none"></div>
          <div class="w-6 h-6 rounded-full bg-[#b31412] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-125 transition-transform">
            <span class="material-symbols-outlined text-[13px] leading-none">traffic</span>
          </div>
        </div>
      `;
    } else {
      pinClass = 'roadworks-alert-pin';
      iconHtml = `
        <div class="relative flex items-center justify-center cursor-pointer group" title="🚧 ${escapeHtml(alert.badge)}: ${escapeHtml(alert.road)}">
          <div class="w-5 h-5 rounded-full bg-[#ea580c] text-white flex items-center justify-center shadow-md border-2 border-white hover:scale-125 transition-transform">
            <span class="material-symbols-outlined text-[12px] leading-none">construction</span>
          </div>
        </div>
      `;
    }

    const marker = L.marker([alert.lat, alert.lng], {
      icon: L.divIcon({
        className: pinClass,
        html: iconHtml,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
      })
    });

    const badgeColorClass = alert.type === 'roadblock' 
      ? 'bg-red-600 text-white' 
      : alert.type === 'high_traffic' 
        ? 'bg-red-800 text-white' 
        : 'bg-orange-600 text-white';

    const popupHtml = `
      <div class="p-3 max-w-[270px] font-sans">
        <div class="flex items-center gap-1.5 mb-1.5">
          <span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badgeColorClass}">
            ${escapeHtml(alert.badge)}
          </span>
          <span class="text-[10px] text-[#5f6368] font-medium ml-auto">${escapeHtml(alert.delayText || 'Live Alert')}</span>
        </div>
        <div class="text-xs font-bold text-[#202124] mb-1 leading-snug">${escapeHtml(alert.eventDesc)}</div>
        <div class="text-[11px] text-[#5f6368] mb-2 flex items-start gap-1">
          <span class="material-symbols-outlined text-[14px] text-googleBlue shrink-0 mt-0.5">alt_route</span>
          <span class="font-medium text-[#3c4043]">${escapeHtml(alert.road)}</span>
        </div>
        <div class="pt-2 border-t border-[#f1f3f4] flex items-center justify-between text-[10px] text-[#70757a]">
          <span>${alert.lengthMeters ? 'Stretch: ' + alert.lengthMeters + 'm' : 'Local Area'}</span>
          <span class="text-googleBlue font-medium flex items-center gap-0.5">
            <span class="material-symbols-outlined text-[11px]">verified</span> TomTom Live
          </span>
        </div>
      </div>
    `;

    marker.bindPopup(popupHtml, { maxWidth: 300, className: 'map-popup-custom' });
    trafficAlertsLayerGroup.addLayer(marker);
  });
}

function renderTrafficAlertsList() {
  const container = document.getElementById('traffic-alerts-list');
  if (!container) return;

  const filtered = liveTrafficAlerts.filter(a => {
    if (currentAlertsCategoryFilter === 'all') return true;
    return a.type === currentAlertsCategoryFilter;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="p-4 text-center text-xs text-[#5f6368] bg-[#f8f9fa] rounded-xl border border-[#dadce0]">
        No active ${currentAlertsCategoryFilter.replace('_', ' ')} alerts in Mumbai right now.
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.slice(0, 35).map(alert => `
    <div onclick="panToAlert(${alert.lat}, ${alert.lng}, '${alert.id}')" 
         class="p-2.5 rounded-xl border border-[#dadce0] hover:border-googleBlue hover:bg-[#e8f0fe]/40 transition-all cursor-pointer flex flex-col gap-1 group">
      <div class="flex items-center justify-between">
        <span class="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
          alert.type === 'roadblock' ? 'bg-red-100 text-red-700' :
          alert.type === 'high_traffic' ? 'bg-red-50 text-red-900' : 'bg-orange-100 text-orange-700'
        }">
          <span class="material-symbols-outlined text-[12px]">${alert.icon}</span>
          ${escapeHtml(alert.badge)}
        </span>
        <span class="text-[10px] text-[#5f6368] font-medium">${escapeHtml(alert.delayText || (alert.lengthMeters ? alert.lengthMeters + 'm' : 'Live'))}</span>
      </div>
      <div class="text-xs font-semibold text-[#202124] group-hover:text-googleBlue transition-colors truncate">
        ${escapeHtml(alert.eventDesc)}
      </div>
      <div class="text-[11px] text-[#5f6368] truncate flex items-center gap-1">
        <span class="material-symbols-outlined text-[12px] text-googleBlue shrink-0">alt_route</span>
        <span class="truncate">${escapeHtml(alert.road)}</span>
      </div>
    </div>
  `).join('');
}

function panToAlert(lat, lng, id) {
  if (leafletMap) {
    leafletMap.flyTo([lat, lng], 16, { duration: 1.0 });
    if (trafficAlertsLayerGroup) {
      setTimeout(() => {
        trafficAlertsLayerGroup.eachLayer(layer => {
          const pos = layer.getLatLng();
          if (pos && Math.abs(pos.lat - lat) < 0.0002 && Math.abs(pos.lng - lng) < 0.0002) {
            layer.openPopup();
          }
        });
      }, 1050);
    }
  }
}

function setAlertsCategoryFilter(filter) {
  currentAlertsCategoryFilter = filter;
  ['all', 'roadblock', 'high_traffic'].forEach(key => {
    const btn = document.getElementById(`filter-chip-${key}`);
    if (btn) {
      if (key === filter) {
        btn.className = 'px-2.5 py-1 rounded-full text-[11px] font-semibold bg-googleBlue text-white transition-colors cursor-pointer';
      } else {
        btn.className = 'px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#f1f3f4] text-[#3c4043] hover:bg-[#e8eaed] transition-colors cursor-pointer';
      }
    }
  });

  renderTrafficAlertsOnMap();
  renderTrafficAlertsList();
}

function toggleAlertsFilter(type) {
  switchPanelTab('traffic');
  setAlertsCategoryFilter(type);
  const match = liveTrafficAlerts.find(a => a.type === type);
  if (match) {
    panToAlert(match.lat, match.lng, match.id);
  }
}

// ====================================================
// AI ROUTE & WEATHER ASSISTANT
// ====================================================

async function submitAiQuery() {
  const input = document.getElementById('ai-query-input');
  const box = document.getElementById('ai-response-container');
  if (!input || !box) return;

  const question = input.value.trim();
  if (!question) return;

  box.classList.remove('hidden');
  box.innerHTML = `
    <div class="flex items-center gap-2 text-xs text-googleBlue">
      <span class="material-symbols-outlined animate-spin text-sm">progress_activity</span>
      <span>Analyzing Mumbai telemetry and live reports...</span>
    </div>
  `;

  try {
    const res = await fetch('/api/ai/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question })
    });
    const data = await res.json();
    box.innerHTML = `
      <div class="flex flex-col gap-1">
        <span class="text-[10px] font-bold text-googleBlue uppercase tracking-wide">AI Situation Analysis</span>
        <p class="text-xs text-[#202124] leading-relaxed">${escapeHtml(data.answer || 'No answer available.')}</p>
      </div>
    `;
  } catch (err) {
    box.innerHTML = `<span class="text-googleRed text-xs">Failed to get AI response: ${err.message}</span>`;
  }
}

// ====================================================
// ====================================================
// SUBMIT INCIDENT REPORT (Draft Preserving & Auto-Locality)
// ====================================================

function handleCategoryChange(cat) {
  const depthContainer = document.getElementById('water-depth-container');
  if (depthContainer) {
    if (cat === 'waterlogging') depthContainer.classList.remove('hidden');
    else depthContainer.classList.add('hidden');
  }
}

function saveReportDraft() {
  const nameEl = document.getElementById('form-author-name');
  const emailEl = document.getElementById('form-author-email');
  const catEl = document.getElementById('form-category');
  const locEl = document.getElementById('form-locality');
  const descEl = document.getElementById('form-description');
  const waterEl = document.getElementById('form-water-level');
  const latEl = document.getElementById('form-lat');
  const lngEl = document.getElementById('form-lng');

  if (nameEl && nameEl.value && !currentUser) reportDraft.authorName = nameEl.value;
  if (emailEl && emailEl.value && !currentUser) reportDraft.authorEmail = emailEl.value;
  if (catEl) reportDraft.category = catEl.value;
  if (locEl && locEl.value) reportDraft.locality = locEl.value;
  if (descEl) reportDraft.description = descEl.value;
  if (waterEl) reportDraft.waterLevel = waterEl.value;
  if (latEl && latEl.value) reportDraft.lat = latEl.value;
  if (lngEl && lngEl.value) reportDraft.lng = lngEl.value;
}

function restoreReportDraft() {
  const nameEl = document.getElementById('form-author-name');
  const emailEl = document.getElementById('form-author-email');
  const catEl = document.getElementById('form-category');
  const locEl = document.getElementById('form-locality');
  const descEl = document.getElementById('form-description');
  const waterEl = document.getElementById('form-water-level');
  const latEl = document.getElementById('form-lat');
  const lngEl = document.getElementById('form-lng');
  const noteEl = document.getElementById('map-picked-note');

  if (nameEl && reportDraft.authorName && !currentUser) nameEl.value = reportDraft.authorName;
  if (emailEl && reportDraft.authorEmail && !currentUser) emailEl.value = reportDraft.authorEmail;
  if (catEl && reportDraft.category) {
    catEl.value = reportDraft.category;
    handleCategoryChange(reportDraft.category);
  }
  if (locEl && reportDraft.locality) locEl.value = reportDraft.locality;
  if (descEl && reportDraft.description) descEl.value = reportDraft.description;
  if (waterEl && reportDraft.waterLevel) waterEl.value = reportDraft.waterLevel;
  if (latEl && reportDraft.lat) latEl.value = reportDraft.lat;
  if (lngEl && reportDraft.lng) lngEl.value = reportDraft.lng;

  if (noteEl) {
    if (reportDraft.isPinnedFromMap) {
      noteEl.classList.remove('hidden');
      noteEl.innerHTML = `<span class="material-symbols-outlined text-sm text-googleGreen">check_circle</span> Location pinned at [${parseFloat(reportDraft.lat).toFixed(4)}, ${parseFloat(reportDraft.lng).toFixed(4)}]`;
    } else {
      noteEl.classList.add('hidden');
    }
  }
}

let pendingOpenReportAfterAuth = false;

function openReportDrawer() {
  if (!currentUser) {
    pendingOpenReportAfterAuth = true;
    openAuthModal('signup');
    const note = document.getElementById('auth-modal-note');
    if (note) note.classList.remove('hidden');
    showToast('Please register or sign in with your password before reporting.');
    return;
  }
  const modal = document.getElementById('report-modal');
  if (modal) modal.classList.remove('hidden');
  renderDrawerContributor();
  restoreReportDraft();
}

function closeReportDrawer() {
  saveReportDraft();
  const modal = document.getElementById('report-modal');
  if (modal) modal.classList.add('hidden');
}

function enableMapPickMode() {
  saveReportDraft();
  const modal = document.getElementById('report-modal');
  if (modal) modal.classList.add('hidden');
  mapPickMode = true;
  showToast('Click anywhere on the map to pin your report location.');
}

function handlePhotoSelect(e) {
  const file = e.target.files[0];
  const label = document.getElementById('photo-filename');
  if (file && label) {
    label.innerText = file.name;
    label.className = 'text-[11px] text-googleGreen font-medium truncate max-w-[200px]';
  }
}

function renderDrawerContributor() {
  const container = document.getElementById('drawer-contributor-section');
  if (!container) return;

  if (currentUser) {
    container.innerHTML = `
      <div class="p-2.5 rounded-xl bg-[#e8f0fe] border border-[#d2e3fc] flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-googleBlue text-base">verified</span>
          <span class="text-xs text-googleBlue font-semibold">${escapeHtml(currentUser.name)} (${escapeHtml(currentUser.email)})</span>
        </div>
        <span class="text-[10px] font-bold text-googleGreen bg-[#e6f4ea] px-2 py-0.5 rounded-full">Contributor</span>
      </div>
      <input type="hidden" id="form-author-name" value="${escapeHtml(currentUser.name)}"/>
      <input type="hidden" id="form-author-email" value="${escapeHtml(currentUser.email)}"/>
    `;
  } else {
    container.innerHTML = `
      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between">
        <span class="flex items-center gap-1.5 font-medium">
          <span class="material-symbols-outlined text-base text-amber-700">lock</span>
          Registration with a password is required to submit reports.
        </span>
        <button type="button" onclick="openAuthModal('signup')" class="px-2.5 py-1 rounded-lg bg-googleBlue text-white text-xs font-semibold hover:bg-googleBlueHover">
          Register / Login
        </button>
      </div>
    `;
  }
}

async function submitIncidentReport(e) {
  e.preventDefault();

  if (!currentUser) {
    pendingOpenReportAfterAuth = true;
    closeReportDrawer();
    openAuthModal('signup');
    const note = document.getElementById('auth-modal-note');
    if (note) note.classList.remove('hidden');
    showToast('Please register or log in with your password before reporting.');
    return;
  }

  saveReportDraft();
  const submitBtn = document.getElementById('form-submit-btn');
  submitBtn.disabled = true;
  submitBtn.innerHTML = `
    <span class="material-symbols-outlined animate-spin text-sm">progress_activity</span>
    <span>Analyzing with AI...</span>
  `;

  try {
    const formData = new FormData();
    const authorName = currentUser.name;
    const authorEmail = currentUser.email;
    const locality = document.getElementById('form-locality').value || reportDraft.locality;
    const category = document.getElementById('form-category').value || reportDraft.category;
    const description = document.getElementById('form-description').value || reportDraft.description;
    const lat = document.getElementById('form-lat').value || reportDraft.lat || '19.0760';
    const lng = document.getElementById('form-lng').value || reportDraft.lng || '72.8777';
    const waterLevel = document.getElementById('form-water-level')?.value || reportDraft.waterLevel || '0';
    const photoFile = document.getElementById('form-photo')?.files[0];

    formData.append('user_id', currentUser.id);
    formData.append('author_name', authorName);
    formData.append('author_email', authorEmail);
    formData.append('locality', locality);
    formData.append('category', category);
    formData.append('description', description);
    formData.append('latitude', lat);
    formData.append('longitude', lng);
    formData.append('water_level_cm', waterLevel);
    if (photoFile) formData.append('photo', photoFile);

    const res = await fetch('/api/incidents', {
      method: 'POST',
      body: formData
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Submission failed');

    // Reset draft state completely on success
    reportDraft = {
      authorName: currentUser.name,
      authorEmail: currentUser.email,
      category: 'traffic',
      locality: '',
      description: '',
      waterLevel: '',
      lat: '19.0760',
      lng: '72.8777',
      isPinnedFromMap: false
    };

    if (clickMarker && leafletMap) {
      leafletMap.removeLayer(clickMarker);
      clickMarker = null;
    }

    const modal = document.getElementById('report-modal');
    if (modal) modal.classList.add('hidden');
    showToast('Incident analyzed by AI and pinned to the live map!');

    // Reset form fields
    const descEl = document.getElementById('form-description');
    if (descEl) descEl.value = '';
    const locEl = document.getElementById('form-locality');
    if (locEl) locEl.value = '';
    const fileLabel = document.getElementById('photo-filename');
    if (fileLabel) fileLabel.innerText = 'Optional proof attachment';
    const noteEl = document.getElementById('map-picked-note');
    if (noteEl) noteEl.classList.add('hidden');

    // Refresh incidents list & map
    await loadIncidents();
    panToIncident(parseFloat(lat), parseFloat(lng));
  } catch (err) {
    alert(err.message);
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = `
      <span class="material-symbols-outlined text-sm">send</span>
      <span>Publish Report</span>
    `;
  }
}

// ====================================================
// UNIVERSAL SEARCH & AUTOCOMPLETE (Google Maps Style)
// ====================================================

let activeSearchIndex = -1;
let currentSearchResults = [];

function handleSearchKey(e) {
  const dropdown = document.getElementById('search-autocomplete-dropdown');
  const items = dropdown ? dropdown.querySelectorAll('.search-result-row') : [];

  if (e.key === 'ArrowDown') {
    e.preventDefault();
    if (items.length === 0) return;
    activeSearchIndex = (activeSearchIndex + 1) % items.length;
    highlightActiveSearchItem(items);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    if (items.length === 0) return;
    activeSearchIndex = (activeSearchIndex - 1 + items.length) % items.length;
    highlightActiveSearchItem(items);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (activeSearchIndex >= 0 && activeSearchIndex < currentSearchResults.length) {
      const selected = currentSearchResults[activeSearchIndex];
      selectSearchResult(selected.lat, selected.lng, selected.name, selected.zoom || 15);
    } else {
      triggerQuickSearch();
    }
  } else if (e.key === 'Escape') {
    if (dropdown) dropdown.classList.add('hidden');
    activeSearchIndex = -1;
  }
}

function highlightActiveSearchItem(items) {
  items.forEach((item, idx) => {
    if (idx === activeSearchIndex) {
      item.classList.add('bg-[#e8f0fe]');
      const name = currentSearchResults[idx]?.name;
      const input = document.getElementById('location-search-input');
      if (input && name) input.value = name;
    } else {
      item.classList.remove('bg-[#e8f0fe]');
    }
  });
}

function handleSearchFocus() {
  const input = document.getElementById('location-search-input');
  if (!input) return;
  const val = input.value.trim();
  if (val.length > 0) {
    handleSearchInput(val);
  } else {
    showPopularSearchRecommendations();
  }
}

function showPopularSearchRecommendations() {
  const dropdown = document.getElementById('search-autocomplete-dropdown');
  if (!dropdown) return;

  activeSearchIndex = -1;
  const popular = [
    { name: 'Milan Subway (Santacruz)', sub: 'Waterlogging Hotspot • Western Suburbs', lat: 19.0838, lng: 72.8427, zoom: 16, icon: 'water', iconColor: 'text-blue-600', badge: 'Flood Prone' },
    { name: 'Andheri Subway', sub: 'Critical Underpass • Western Suburbs', lat: 19.1197, lng: 72.8468, zoom: 16, icon: 'water', iconColor: 'text-blue-600', badge: 'Underpass' },
    { name: 'Western Express Highway (WEH)', sub: 'Arterial Highway • Bandra to Dahisar', lat: 19.1050, lng: 72.8550, zoom: 14, icon: 'directions_car', iconColor: 'text-amber-600', badge: 'Expressway' },
    { name: 'Bandra Kurla Complex (BKC)', sub: 'Central Business District & Choke Point', lat: 19.0670, lng: 72.8680, zoom: 15, icon: 'business_center', iconColor: 'text-indigo-600', badge: 'Business Hub' },
    { name: 'Dadar TT & Plaza Cinema', sub: 'Central Transit Crossroads • Dadar', lat: 19.0182, lng: 72.8436, zoom: 15, icon: 'hub', iconColor: 'text-red-500', badge: 'Transit Center' },
    { name: 'Bandra-Worli Sea Link (BWSL)', sub: 'Toll Freeway • Mahim Bay', lat: 19.0350, lng: 72.8170, zoom: 14, icon: 'toll', iconColor: 'text-teal-600', badge: 'Sea Link' },
    { name: 'Gateway of India & Apollo Bandar', sub: 'Colaba Waterfront Landmark', lat: 18.9220, lng: 72.8346, zoom: 16, icon: 'tour', iconColor: 'text-rose-600', badge: 'South Mumbai' },
    { name: 'CSMIA International Airport (T2)', sub: 'Terminal 2 & Sahar Road', lat: 19.0886, lng: 72.8679, zoom: 15, icon: 'flight', iconColor: 'text-sky-600', badge: 'Airport Hub' },
    { name: 'Powai Lake & Hiranandani', sub: 'Tech Hub & IIT Bombay', lat: 19.1170, lng: 72.9050, zoom: 14, icon: 'location_city', iconColor: 'text-emerald-600', badge: 'Eastern Suburb' }
  ];

  currentSearchResults = popular;
  dropdown.innerHTML = '';

  const header = document.createElement('div');
  header.className = 'px-3.5 py-2 bg-[#f8f9fa] border-b border-[#dadce0] flex items-center justify-between text-[11px] text-[#5f6368] font-semibold';
  header.innerHTML = '<span>Popular Mumbai Locations</span><span class="text-[10px] text-googleBlue font-normal">Click to Jump</span>';
  dropdown.appendChild(header);

  popular.forEach((item, idx) => {
    const row = document.createElement('div');
    row.className = 'px-3.5 py-2.5 hover:bg-[#e8f0fe] cursor-pointer flex items-center justify-between group transition-colors search-result-row';
    row.dataset.index = idx;
    row.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <span class="material-symbols-outlined ${item.iconColor} text-[18px] shrink-0">${item.icon}</span>
        <div class="flex flex-col min-w-0">
          <span class="text-xs font-semibold text-[#202124] group-hover:text-googleBlue truncate">${escapeHtml(item.name)}</span>
          <span class="text-[10px] text-[#5f6368] truncate">${escapeHtml(item.sub)}</span>
        </div>
      </div>
      <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f1f3f4] text-[#3c4043] group-hover:bg-[#d2e3fc] group-hover:text-googleBlue shrink-0 ml-2">
        ${item.badge}
      </span>
    `;
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      selectSearchResult(item.lat, item.lng, item.name, item.zoom);
    });
    dropdown.appendChild(row);
  });

  dropdown.classList.remove('hidden');
}

function handleSearchInput(query) {
  const dropdown = document.getElementById('search-autocomplete-dropdown');
  if (!dropdown) return;

  const rawQuery = (query || '').trim();
  if (rawQuery.length === 0) {
    showPopularSearchRecommendations();
    return;
  }

  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);

  searchDebounceTimer = setTimeout(async () => {
    activeSearchIndex = -1;
    try {
      const res = await fetch('/api/search?q=' + encodeURIComponent(rawQuery));
      if (!res.ok) throw new Error('Search failed');
      const data = await res.json();
      const results = data.results || [];
      currentSearchResults = results;

      if (results.length === 0) {
        dropdown.innerHTML = `
          <div class="p-4 text-center flex flex-col items-center gap-1.5">
            <span class="material-symbols-outlined text-[#5f6368] text-xl">location_off</span>
            <span class="text-xs font-semibold text-[#202124]">No locations found for "${escapeHtml(rawQuery)}"</span>
            <span class="text-[11px] text-[#5f6368]">Try searching "Milan Subway", "WEH", "BKC", "Dadar", or "Powai"</span>
          </div>
        `;
        dropdown.classList.remove('hidden');
        return;
      }

      dropdown.innerHTML = '';
      const header = document.createElement('div');
      header.className = 'px-3.5 py-1.5 bg-[#f8f9fa] border-b border-[#dadce0] flex items-center justify-between text-[10px] text-[#5f6368] font-semibold';
      header.innerHTML = '<span>Matching Locations (' + results.length + ')</span><span class="text-googleBlue font-normal">Click or Enter to Jump</span>';
      dropdown.appendChild(header);

      results.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'px-3.5 py-2.5 hover:bg-[#e8f0fe] cursor-pointer flex items-center justify-between group transition-colors search-result-row';
        row.dataset.index = idx;

        let highlightedName = escapeHtml(item.name);
        try {
          const escapedQ = rawQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp('(' + escapedQ + ')', 'gi');
          highlightedName = highlightedName.replace(regex, '<span class="font-extrabold text-googleBlue underline">$1</span>');
        } catch (e) {}

        row.innerHTML = `
          <div class="flex items-center gap-2.5 min-w-0">
            <span class="material-symbols-outlined text-googleBlue text-[18px] shrink-0">${item.icon || 'pin_drop'}</span>
            <div class="flex flex-col min-w-0">
              <span class="text-xs font-medium text-[#202124] group-hover:text-googleBlue truncate">${highlightedName}</span>
              <span class="text-[10px] text-[#5f6368] truncate">${escapeHtml(item.sub || 'Mumbai, Maharashtra')}</span>
            </div>
          </div>
          <span class="material-symbols-outlined text-[16px] text-[#dadce0] group-hover:text-googleBlue group-hover:translate-x-0.5 transition-all shrink-0 ml-2">
            north_west
          </span>
        `;
        row.addEventListener('click', (e) => {
          e.stopPropagation();
          selectSearchResult(item.lat, item.lng, item.name, item.zoom || 15);
        });
        dropdown.appendChild(row);
      });

      dropdown.classList.remove('hidden');
    } catch (err) {
      console.warn('Autocomplete fetch error:', err);
    }
  }, 100);
}

function selectSearchResult(lat, lng, name, zoom = 15) {
  const input = document.getElementById('location-search-input');
  if (input) input.value = name;

  const dropdown = document.getElementById('search-autocomplete-dropdown');
  if (dropdown) dropdown.classList.add('hidden');
  activeSearchIndex = -1;

  panToLocalityCoordinates(lat, lng, zoom, name);
}

document.addEventListener('click', (e) => {
  const container = document.getElementById('search-container');
  const dropdown = document.getElementById('search-autocomplete-dropdown');
  if (container && dropdown && !container.contains(e.target)) {
    dropdown.classList.add('hidden');
    activeSearchIndex = -1;
  }
});

async function triggerQuickSearch() {
  const input = document.getElementById('location-search-input');
  if (!input) return;
  const query = input.value.trim();
  if (!query) return;

  const dropdown = document.getElementById('search-autocomplete-dropdown');
  if (dropdown) dropdown.classList.add('hidden');

  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(query));
    if (res.ok) {
      const data = await res.json();
      if (data.results && data.results.length > 0) {
        const top = data.results[0];
        selectSearchResult(top.lat, top.lng, top.name, top.zoom || 15);
        return;
      }
    }
  } catch (err) {
    console.warn('Quick search fetch error:', err);
  }

  showToast('Could not find "' + query + '". Try Milan Subway, BKC, Dadar, or WEH.');
}

function panToLocalityCoordinates(lat, lng, zoom = 15, label = '') {
  if (leafletMap) {
    leafletMap.flyTo([lat, lng], zoom, { duration: 1.2 });

    if (searchHighlightMarker) leafletMap.removeLayer(searchHighlightMarker);
    searchHighlightMarker = L.marker([lat, lng], {
      icon: L.divIcon({
        className: 'search-drop-pin',
        html: `
          <div class="relative flex items-center justify-center cursor-pointer">
            <div class="absolute w-8 h-8 rounded-full bg-googleBlue/40 animate-ping"></div>
            <div class="w-8 h-8 rounded-full bg-googleBlue text-white flex items-center justify-center shadow-lg border-2 border-white">
              <span class="material-symbols-outlined text-sm">location_on</span>
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 32]
      })
    }).addTo(leafletMap);

    const placeName = label || (getClosestMumbaiLocality(lat, lng)?.name || 'Mumbai Location');
    searchHighlightMarker.on('click', () => {
      fetchAndShowPlaceSafetyCard(placeName, lat, lng);
    });

    // Display the Floating Safety Score Place Card & Marker Popup
    fetchAndShowPlaceSafetyCard(placeName, lat, lng);
  }
  showToast('Centered on ' + (label || 'location'));
}

// ====================================================
// FLOATING PLACE DETAILS & AI SAFETY SCORE CARD
// ====================================================

async function fetchAndShowPlaceSafetyCard(localityName, lat, lng) {
  const card = document.getElementById('place-safety-card');
  if (!card) return;

  const placeName = localityName || (getClosestMumbaiLocality(lat, lng)?.name || 'Mumbai Location');

  // Show immediate loading skeleton
  card.classList.remove('hidden');
  card.innerHTML = `
    <div class="p-3.5 flex flex-col gap-3 font-sans">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="material-symbols-outlined text-googleBlue text-lg">location_on</span>
          <span class="text-sm font-bold text-[#202124]">${escapeHtml(placeName)}</span>
        </div>
        <button onclick="closePlaceSafetyCard()" class="p-1 text-[#5f6368] hover:text-[#202124] rounded-full hover:bg-[#f1f3f4] transition-colors">
          <span class="material-symbols-outlined text-base">close</span>
        </button>
      </div>
      <div class="p-3 bg-[#f8f9fa] rounded-xl flex items-center gap-3 border border-[#dadce0]">
        <span class="material-symbols-outlined animate-spin text-googleBlue text-xl">progress_activity</span>
        <div class="flex flex-col">
          <span class="text-xs font-semibold text-[#202124]">Evaluating Situational Safety...</span>
          <span class="text-[10px] text-[#5f6368]">Synthesizing live IMD rain rates & ground reports</span>
        </div>
      </div>
    </div>
  `;

  try {
    const res = await fetch('/api/ai/analyze-area', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region: placeName, lat, lng })
    });
    if (res.ok) {
      const data = await res.json();
      renderPlaceSafetyCard(placeName, data, lat, lng);
      bindMarkerPopup(placeName, data);
      return;
    }
  } catch (err) {
    console.warn('AI safety score fetch failed, using deterministic evaluation:', err);
  }

  // Fallback to deterministic model
  const fallback = computeClientDeterministicSafetyScore(placeName, lat, lng);
  renderPlaceSafetyCard(placeName, fallback, lat, lng);
  bindMarkerPopup(placeName, fallback);
}

function renderPlaceSafetyCard(name, data, lat, lng) {
  const card = document.getElementById('place-safety-card');
  if (!card) return;

  const score = typeof data.safetyScore === 'number' ? data.safetyScore : 95;
  const risk = data.riskLevel || 'Low Risk (Safe)';
  
  // Color tokens matching .md specs
  let badgeBg = '#e6f4ea';
  let badgeColor = '#1e8e3e';
  let meterColor = '#1e8e3e';
  let riskIcon = 'verified_user';

  if (score < 40) {
    badgeBg = '#fce8e6';
    badgeColor = '#d93025';
    meterColor = '#d93025';
    riskIcon = 'dangerous';
  } else if (score < 65) {
    badgeBg = '#fce8e6';
    badgeColor = '#c5221f';
    meterColor = '#c5221f';
    riskIcon = 'warning';
  } else if (score < 80) {
    badgeBg = '#fef7e0';
    badgeColor = '#b06000';
    meterColor = '#f9ab00';
    riskIcon = 'info';
  }

  const weatherDetails = data.weatherDetails || (liveWeather ? {
    temperature: liveWeather.temperature,
    feelsLike: liveWeather.feelsLike,
    rainRate: liveWeather.rainRate,
    condition: liveWeather.condition
  } : { temperature: 28, feelsLike: 31, rainRate: 0, condition: 'Clear' });

  const rainRate = typeof weatherDetails.rainRate === 'number' ? weatherDetails.rainRate : 0;
  const rainColor = rainRate > 25 ? 'text-[#d93025]' : (rainRate > 5 ? 'text-[#b06000]' : 'text-[#1e8e3e]');
  const drainStatus = data.drainStatus || (rainRate > 20 ? 'Pumps Active' : 'Normal Gravity Flow');

  card.innerHTML = `
    <!-- Card Header -->
    <div class="p-3.5 border-b border-[#dadce0] flex items-start justify-between gap-2 bg-white">
      <div class="flex items-start gap-2.5 min-w-0">
        <div class="w-8 h-8 rounded-full bg-[#e8f0fe] flex items-center justify-center text-googleBlue shrink-0 mt-0.5">
          <span class="material-symbols-outlined text-[18px]">location_on</span>
        </div>
        <div class="flex flex-col min-w-0">
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-sm font-bold text-[#202124] leading-tight truncate">${escapeHtml(name)}</span>
            <span class="px-1.5 py-0.5 rounded bg-[#f1f3f4] text-[#5f6368] text-[10px] font-medium shrink-0">Mumbai</span>
          </div>
          <span class="text-[11px] text-[#5f6368] mt-0.5 truncate">${escapeHtml(data.region || name)}</span>
        </div>
      </div>
      <button onclick="closePlaceSafetyCard()" class="p-1 text-[#5f6368] hover:text-[#202124] rounded-full hover:bg-[#f1f3f4] transition-colors shrink-0" title="Close Place Card">
        <span class="material-symbols-outlined text-base">close</span>
      </button>
    </div>

    <!-- Safety Score Banner -->
    <div class="p-3.5 bg-gradient-to-b from-white to-[#f8f9fa] border-b border-[#dadce0] flex flex-col gap-2">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1.5">
          <span class="material-symbols-outlined text-googleBlue text-sm">shield</span>
          <span class="text-[11px] font-semibold uppercase tracking-wider text-[#5f6368]">Situational Safety Score</span>
        </div>
        <span class="flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full" style="background-color: ${badgeBg}; color: ${badgeColor};">
          <span class="material-symbols-outlined text-xs">${riskIcon}</span>
          ${escapeHtml(risk)}
        </span>
      </div>

      <div class="flex items-baseline gap-2">
        <span class="text-3xl font-extrabold tracking-tight text-[#202124]">${score}</span>
        <span class="text-sm font-semibold text-[#5f6368]">/ 100</span>
        <span class="text-xs font-medium text-[#70757a] ml-auto">
          ${score >= 80 ? 'Safe Commuting' : (score >= 65 ? 'Exercise Caution' : (score >= 40 ? 'High Water Risk' : 'Severe Hazard'))}
        </span>
      </div>

      <!-- Meter Bar -->
      <div class="w-full bg-[#e8eaed] h-2 rounded-full overflow-hidden">
        <div class="h-full rounded-full transition-all duration-700 ease-out" style="width: ${Math.max(5, Math.min(100, score))}%; background-color: ${meterColor};"></div>
      </div>
    </div>

    <!-- 3-Column Telemetry Grid -->
    <div class="grid grid-cols-3 gap-1 px-3 py-2 bg-[#f8f9fa] border-b border-[#dadce0] text-center">
      <div class="flex flex-col py-1">
        <span class="text-[9px] text-[#5f6368] font-semibold uppercase">Temp / Feel</span>
        <span class="text-xs font-bold text-[#202124]">${weatherDetails.temperature || '--'}°C / ${weatherDetails.feelsLike || '--'}°C</span>
      </div>
      <div class="flex flex-col py-1 border-x border-[#dadce0]/60">
        <span class="text-[9px] text-[#5f6368] font-semibold uppercase">Rain Rate</span>
        <span class="text-xs font-bold ${rainColor}">${rainRate.toFixed(1)} mm/h</span>
      </div>
      <div class="flex flex-col py-1">
        <span class="text-[9px] text-[#5f6368] font-semibold uppercase">BMC Drainage</span>
        <span class="text-[11px] font-bold text-[#3c4043] truncate px-1" title="${escapeHtml(drainStatus)}">${escapeHtml(drainStatus)}</span>
      </div>
    </div>

    <!-- Incidents & AI Advice Section -->
    <div class="p-3 flex flex-col gap-2.5 max-h-[180px] overflow-y-auto">
      <!-- Ground Incidents Status -->
      <div class="flex items-center justify-between text-xs">
        <span class="text-[11px] font-semibold text-[#3c4043] flex items-center gap-1">
          <span class="material-symbols-outlined text-sm ${data.incidentCount > 0 ? 'text-[#d93025]' : 'text-[#1e8e3e]'}">
            ${data.incidentCount > 0 ? 'report' : 'check_circle'}
          </span>
          ${data.incidentCount > 0 ? `${data.incidentCount} Active Ground Report(s)` : '0 Waterlogging Reports'}
        </span>
        <span class="text-[10px] text-[#5f6368]">Live Radar Synced</span>
      </div>

      <!-- AI Commuter Travel Advice -->
      <div class="p-2.5 rounded-xl bg-[#e8f0fe]/60 border border-[#d2e3fc] flex flex-col gap-1">
        <div class="flex items-center gap-1 text-googleBlue text-[11px] font-semibold">
          <span class="material-symbols-outlined text-xs">smart_toy</span>
          <span>AI Commuter Advisory</span>
        </div>
        <p class="text-xs text-[#202124] leading-relaxed">
          ${escapeHtml(data.travelAdvice || data.incidentSummary || 'Normal commuting conditions prevailing across arterial roads.')}
        </p>
      </div>
    </div>

    <!-- Quick Action Footer -->
    <div class="p-2.5 bg-[#f8f9fa] border-t border-[#dadce0] flex items-center justify-between gap-2">
      <button onclick="openReportForLocality('${escapeHtml(name).replace(/'/g, "\\'")}', ${lat || 19.076}, ${lng || 72.877})" class="flex-1 py-1.5 px-2.5 rounded-lg border border-[#dadce0] bg-white hover:bg-[#f1f3f4] text-xs font-semibold text-[#3c4043] flex items-center justify-center gap-1 transition-colors" type="button">
        <span class="material-symbols-outlined text-sm text-googleBlue">add_location_alt</span>
        <span>Report Here</span>
      </button>
      <button onclick="askAiAboutPlace('${escapeHtml(name).replace(/'/g, "\\'")}')" class="flex-1 py-1.5 px-2.5 rounded-lg bg-googleBlue hover:bg-googleBlueHover text-white text-xs font-semibold flex items-center justify-center gap-1 transition-colors shadow-sm" type="button">
        <span class="material-symbols-outlined text-sm">smart_toy</span>
        <span>Ask AI</span>
      </button>
    </div>
  `;
}

function bindMarkerPopup(placeName, data) {
  if (!searchHighlightMarker || !leafletMap) return;

  const score = typeof data.safetyScore === 'number' ? data.safetyScore : 95;
  let badgeBg = '#e6f4ea';
  let badgeColor = '#1e8e3e';
  if (score < 40) {
    badgeBg = '#fce8e6';
    badgeColor = '#d93025';
  } else if (score < 65) {
    badgeBg = '#fce8e6';
    badgeColor = '#c5221f';
  } else if (score < 80) {
    badgeBg = '#fef7e0';
    badgeColor = '#b06000';
  }

  const rainRate = (data.weatherDetails?.rainRate || 0).toFixed(1);
  const temp = data.weatherDetails?.temperature || '--';

  searchHighlightMarker.bindPopup(`
    <div class="p-2.5 font-sans min-w-[210px] flex flex-col gap-1.5">
      <div class="flex items-center justify-between gap-1.5">
        <span class="text-xs font-bold text-[#202124] truncate">${escapeHtml(placeName)}</span>
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0" style="background-color: ${badgeBg}; color: ${badgeColor};">
          Score: ${score}/100
        </span>
      </div>
      <div class="text-[11px] font-semibold text-[#3c4043]">${escapeHtml(data.riskLevel || 'Low Risk')}</div>
      <div class="text-[10px] text-[#5f6368] flex items-center justify-between pt-1 border-t border-[#f1f3f4]">
        <span>Temp: ${temp}°C</span>
        <span>Rain: ${rainRate} mm/h</span>
      </div>
    </div>
  `, { offset: [0, -20], className: 'map-popup-custom' }).openPopup();
}

function computeClientDeterministicSafetyScore(regionName, lat, lng) {
  let score = 96;
  const factors = [];
  const rainRate = liveWeather?.rainRate || 0;
  const windGusts = liveWeather?.windGusts || 18;
  const temp = liveWeather?.temperature || 28;
  const feelsLike = liveWeather?.feelsLike || 30;

  if (rainRate > 50) {
    score -= 40;
    factors.push(`Intense cloudburst rain (${rainRate} mm/h).`);
  } else if (rainRate > 25) {
    score -= 28;
    factors.push(`Heavy continuous rainfall (${rainRate} mm/h).`);
  } else if (rainRate > 10) {
    score -= 15;
    factors.push(`Moderate monsoon rain (${rainRate} mm/h).`);
  } else if (rainRate > 0) {
    score -= 5;
    factors.push(`Passing light showers (${rainRate} mm/h).`);
  } else {
    factors.push(`Clear, dry conditions with 0.0 mm/h rain.`);
  }

  if (windGusts > 45) {
    score -= 15;
    factors.push(`Squally coastal winds (${windGusts} km/h).`);
  }

  // High tide check
  if (liveWeather?.tide?.highTide?.alertLevel === 'ELEVATED') {
    const isCoastal = ['colaba', 'worli', 'bandra', 'marine drive', 'kurla', 'mithi'].some(a => regionName.toLowerCase().includes(a));
    if (isCoastal && rainRate > 15) {
      score -= 20;
      factors.push(`High tide drainage lock active.`);
    }
  }

  // Matching incidents
  const lowerName = regionName.toLowerCase();
  const cleanName = regionName.replace(/\(.*?\)/g, '').trim().toLowerCase();
  const matching = (allIncidents || []).filter(inc => {
    const loc = (inc.locality || '').toLowerCase();
    const desc = (inc.description || '').toLowerCase();
    return loc.includes(lowerName) || loc.includes(cleanName) || desc.includes(lowerName) || desc.includes(cleanName) || lowerName.includes(loc);
  });

  for (const inc of matching) {
    if (inc.category === 'waterlogging') {
      score -= (inc.severity === 'critical' || inc.severity === 'severe') ? 22 : 12;
    } else if (inc.category === 'closure') {
      score -= 25;
    } else if (inc.category === 'railway') {
      score -= 18;
    } else if (inc.category === 'tree_fall') {
      score -= 12;
    }
  }

  score = Math.max(15, Math.min(99, score));

  let riskLevel = 'Low Risk (Safe)';
  let badgeClass = 'text-[#1e8e3e] bg-[#e6f4ea]';
  if (score < 40) {
    riskLevel = 'Severe Danger';
    badgeClass = 'text-[#d93025] bg-[#fce8e6]';
  } else if (score < 65) {
    riskLevel = 'High Risk';
    badgeClass = 'text-[#c5221f] bg-[#fce8e6]';
  } else if (score < 80) {
    riskLevel = 'Moderate Risk';
    badgeClass = 'text-[#b06000] bg-[#fef7e0]';
  }

  let travelAdvice = 'Safe commuting conditions. Normal vehicular flow across all major flyovers and arterial roads.';
  if (score < 50) {
    travelAdvice = 'Severe water stagnation reported. Avoid subways and low-lying underpasses. Use flyovers and expressways.';
  } else if (score < 80) {
    travelAdvice = 'Proceed with caution. Slight traffic crawl reported. Keep safe vehicle following distance.';
  }

  let bmcDrainStatus = 'Normal Gravity Flow';
  if (rainRate > 15 && liveWeather?.tide?.highTide?.alertLevel === 'ELEVATED') {
    bmcDrainStatus = 'Gates Locked (High Tide Seawater Protection)';
  } else if (rainRate > 25) {
    bmcDrainStatus = 'Stormwater Pumps Active';
  } else if (rainRate > 5) {
    bmcDrainStatus = 'Drainage Flowing Steady';
  }

  return {
    region: regionName,
    safetyScore: score,
    riskLevel: riskLevel,
    badgeClass: badgeClass,
    weatherSummary: `${liveWeather?.condition || 'Fair'}. Rain: ${rainRate} mm/h, Temp: ${temp}°C`,
    incidentSummary: matching.length > 0 ? `${matching.length} active citizen observation(s)` : `No active flood or disruption reports logged in ${regionName}.`,
    travelAdvice: travelAdvice,
    rundown: factors.join(' '),
    incidentCount: matching.length,
    drainStatus: bmcDrainStatus,
    weatherDetails: {
      temperature: temp,
      feelsLike: feelsLike,
      rainRate: rainRate,
      condition: liveWeather?.condition || 'Fair',
      windSpeed: liveWeather?.windSpeed || 14,
      windGusts: windGusts,
      highTide: liveWeather?.tide?.highTide || { heightMeters: 4.12, time: '14:24' }
    },
    timestamp: new Date().toISOString()
  };
}

function closePlaceSafetyCard() {
  const card = document.getElementById('place-safety-card');
  if (card) card.classList.add('hidden');
  if (searchHighlightMarker && leafletMap) {
    searchHighlightMarker.closePopup();
  }
}

function openReportForLocality(name, lat, lng) {
  reportDraft.locality = name;
  if (lat && lng) {
    reportDraft.lat = lat.toString();
    reportDraft.lng = lng.toString();
    reportDraft.isPinnedFromMap = true;
  }
  openReportDrawer();
  const locEl = document.getElementById('form-locality');
  if (locEl) locEl.value = name;
  const latEl = document.getElementById('form-lat');
  const lngEl = document.getElementById('form-lng');
  if (latEl && lat) latEl.value = lat;
  if (lngEl && lng) lngEl.value = lng;
}

function askAiAboutPlace(name) {
  switchPanelTab('assistant');
  const input = document.getElementById('ai-query-input');
  if (input) {
    input.value = `Is it safe to travel near ${name} right now?`;
    submitAiQuery();
  }
}
// ====================================================
// PANEL TABS (Reports, News, Assistant)
// ====================================================

function switchPanelTab(tab) {
  currentPanelTab = tab;
  const btnReports = document.getElementById('tab-btn-reports');
  const btnTraffic = document.getElementById('tab-btn-traffic');
  const btnNews = document.getElementById('tab-btn-news');
  const btnAssistant = document.getElementById('tab-btn-assistant');

  const contentReports = document.getElementById('tab-content-reports');
  const contentTraffic = document.getElementById('tab-content-traffic');
  const contentNews = document.getElementById('tab-content-news');
  const contentAssistant = document.getElementById('tab-content-assistant');

  const tabs = [
    { name: 'reports', btn: btnReports, content: contentReports },
    { name: 'traffic', btn: btnTraffic, content: contentTraffic },
    { name: 'news', btn: btnNews, content: contentNews },
    { name: 'assistant', btn: btnAssistant, content: contentAssistant }
  ];

  tabs.forEach(t => {
    if (!t.btn || !t.content) return;
    if (t.name === tab) {
      t.btn.className = 'flex-1 py-1.5 text-center rounded-lg bg-white text-googleBlue font-semibold shadow-sm transition-all text-[11px]';
      t.content.classList.remove('hidden');
    } else {
      t.btn.className = 'flex-1 py-1.5 text-center rounded-lg text-[#5f6368] hover:text-[#202124] transition-all text-[11px]';
      t.content.classList.add('hidden');
    }
  });

  // Ensure panel is expanded if minimized
  const body = document.getElementById('panel-body');
  const icon = document.getElementById('minimize-icon');
  if (body && body.classList.contains('hidden')) {
    body.classList.remove('hidden');
    if (icon) icon.innerText = 'expand_more';
  }
}

let isPanelMinimized = false;
function togglePanelMinimize() {
  const body = document.getElementById('panel-body');
  const icon = document.getElementById('minimize-icon');
  isPanelMinimized = !isPanelMinimized;

  if (isPanelMinimized) {
    body.classList.add('hidden');
    icon.innerText = 'expand_less';
  } else {
    body.classList.remove('hidden');
    icon.innerText = 'expand_more';
  }
}

// ====================================================
// API KEYS & SETTINGS MODAL
// ====================================================

function openApiSettingsModal() {
  const modal = document.getElementById('api-modal');
  if (modal) modal.classList.remove('hidden');
  updateConfigUiPills();
}

function closeApiSettingsModal() {
  const modal = document.getElementById('api-modal');
  if (modal) modal.classList.add('hidden');
}

async function saveApiKeys() {
  const geminiKey = document.getElementById('input-gemini-key')?.value || '';
  const cartoKey = document.getElementById('input-carto-key')?.value || '';
  const tomtomKey = document.getElementById('input-tomtom-key')?.value || '';

  try {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        geminiApiKey: geminiKey,
        cartoApiKey: cartoKey,
        tomTomApiKey: tomtomKey
      })
    });

    if (res.ok) {
      currentConfig.hasGeminiKey = !!geminiKey.trim();
      currentConfig.hasCartoKey = !!cartoKey.trim();
      currentConfig.cartoApiKey = cartoKey.trim();
      currentConfig.hasTomTomKey = !!tomtomKey.trim();
      currentConfig.tomTomApiKey = tomtomKey.trim();

      updateConfigUiPills();
      closeApiSettingsModal();
      showToast('API keys saved! Map & TomTom layers updated.');

      // Refresh Carto tile layers if Carto Voyager or Dark is active
      const freshKey = (currentConfig.cartoApiKey || '').trim();
      const freshCartoQuery = freshKey ? `?key=${encodeURIComponent(freshKey)}&v=${Date.now()}` : `?v=${Date.now()}`;
      if (cartoVoyagerLayer && leafletMap) {
        cartoVoyagerLayer.setUrl(`https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png${freshCartoQuery}`);
      }
      if (cartoDarkLayer && leafletMap) {
        cartoDarkLayer.setUrl(`https://{s}.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png${freshCartoQuery}`);
      }

      // Refresh TomTom Traffic layers
      const freshTomtom = (currentConfig.tomTomApiKey || '').trim();
      if (freshTomtom) {
        const flowUrl = `https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${encodeURIComponent(freshTomtom)}&v=${Date.now()}`;
        const incUrl = `https://api.tomtom.com/traffic/map/4/tile/incidents/s0/{z}/{x}/{y}.png?key=${encodeURIComponent(freshTomtom)}&v=${Date.now()}`;
        if (tomtomFlowLayer && tomtomIncidentLayer) {
          tomtomFlowLayer.setUrl(flowUrl);
          tomtomIncidentLayer.setUrl(incUrl);
        } else if (tomtomTrafficGroup) {
          tomtomFlowLayer = L.tileLayer(flowUrl, { maxZoom: 18, maxNativeZoom: 18, opacity: 0.85, attribution: '&copy; TomTom Traffic' });
          tomtomIncidentLayer = L.tileLayer(incUrl, { maxZoom: 18, maxNativeZoom: 18, opacity: 0.95, attribution: '&copy; TomTom Incidents' });
          tomtomTrafficGroup.addLayer(tomtomFlowLayer);
          tomtomTrafficGroup.addLayer(tomtomIncidentLayer);
        }
      } else if (tomtomTrafficGroup) {
        tomtomTrafficGroup.clearLayers();
        tomtomFlowLayer = null;
        tomtomIncidentLayer = null;
      }
    }
  } catch (err) {
    alert('Error saving keys: ' + err.message);
  }
}

// ====================================================
// AUTHENTICATION & USER MANAGEMENT
// ====================================================

let isSignUpMode = false;

const AUTH_STORAGE_KEY = 'mww_contributor_session_v3';

function initAuth() {
  // Clear any old unverified sessions across the board
  localStorage.removeItem('mww_user');
  const saved = localStorage.getItem(AUTH_STORAGE_KEY);
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
    } catch (e) {
      currentUser = null;
    }
  } else {
    currentUser = null;
  }
  renderAuthHeader();
}

function renderAuthHeader() {
  const container = document.getElementById('auth-header-container');
  if (!container) return;

  if (currentUser) {
    container.innerHTML = `
      <div class="relative group">
        <button class="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#dadce0] hover:bg-[#f1f3f4] text-xs font-medium text-[#202124] cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-googleGreen"></span>
          <span class="truncate max-w-[120px] font-semibold">${escapeHtml(currentUser.name)}</span>
          <span class="material-symbols-outlined text-sm text-[#5f6368]">expand_more</span>
        </button>
        <div class="absolute right-0 mt-1 w-52 bg-white map-card-shadow border border-[#dadce0] rounded-xl py-1.5 hidden group-hover:block z-50">
          <div class="px-3.5 py-2 border-b border-[#dadce0] text-[11px] text-[#5f6368]">
            <div>Verified Contributor</div>
            <div class="font-bold text-[#202124] truncate">${escapeHtml(currentUser.email)}</div>
          </div>
          <button onclick="logoutUser()" class="w-full text-left px-3.5 py-2 text-xs text-googleRed hover:bg-[#fce8e6] flex items-center justify-between cursor-pointer">
            <span>Sign out</span>
            <span class="material-symbols-outlined text-sm">logout</span>
          </button>
        </div>
      </div>
    `;
  } else {
    container.innerHTML = `
      <button onclick="openAuthModal('signup')" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#dadce0] hover:bg-[#f1f3f4] text-xs font-medium text-[#3c4043] cursor-pointer" type="button">
        <span class="material-symbols-outlined text-sm text-[#5f6368]">person_add</span>
        <span>Register / Login</span>
      </button>
    `;
  }
}

function openAuthModal(mode = 'signup') {
  isSignUpMode = mode === 'signup';
  const modal = document.getElementById('auth-modal');
  const nameCont = document.getElementById('auth-name-container');
  const title = document.getElementById('auth-modal-title');
  const icon = document.getElementById('auth-modal-icon');
  const submitText = document.getElementById('auth-submit-text');
  const switchText = document.getElementById('auth-switch-text');
  const switchBtn = document.getElementById('auth-switch-btn');
  const pwdLabel = document.getElementById('auth-password-label');
  const pwdHint = document.getElementById('auth-password-hint');
  const pwdInput = document.getElementById('auth-password');
  const errBox = document.getElementById('auth-error-box');

  if (errBox) errBox.classList.add('hidden');
  if (pwdInput) {
    pwdInput.type = 'password';
    const toggleIcon = document.getElementById('auth-pwd-toggle-icon');
    if (toggleIcon) toggleIcon.innerText = 'visibility';
  }

  if (isSignUpMode) {
    if (nameCont) nameCont.classList.remove('hidden');
    if (title) title.innerText = 'Register as Contributor';
    if (icon) icon.innerText = 'assignment_ind';
    if (submitText) submitText.innerText = 'Register & Set Password';
    if (switchText) switchText.innerText = 'Already have an account?';
    if (switchBtn) switchBtn.innerText = 'Sign In';
    if (pwdLabel) pwdLabel.innerText = 'Set Password';
    if (pwdHint) pwdHint.innerText = 'Min. 6 characters';
  } else {
    if (nameCont) nameCont.classList.add('hidden');
    if (title) title.innerText = 'Contributor Sign In';
    if (icon) icon.innerText = 'login';
    if (submitText) submitText.innerText = 'Sign In';
    if (switchText) switchText.innerText = 'Need to register an account?';
    if (switchBtn) switchBtn.innerText = 'Sign Up';
    if (pwdLabel) pwdLabel.innerText = 'Password';
    if (pwdHint) pwdHint.innerText = 'Enter your password';
  }

  if (modal) modal.classList.remove('hidden');
}

function closeAuthModal() {
  const modal = document.getElementById('auth-modal');
  if (modal) modal.classList.add('hidden');
  const note = document.getElementById('auth-modal-note');
  if (note) note.classList.add('hidden');
}

function toggleAuthMode() {
  openAuthModal(isSignUpMode ? 'login' : 'signup');
}

function togglePasswordVisibility() {
  const pwdInput = document.getElementById('auth-password');
  const icon = document.getElementById('auth-pwd-toggle-icon');
  if (!pwdInput) return;
  if (pwdInput.type === 'password') {
    pwdInput.type = 'text';
    if (icon) icon.innerText = 'visibility_off';
  } else {
    pwdInput.type = 'password';
    if (icon) icon.innerText = 'visibility';
  }
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = (document.getElementById('auth-email').value || '').trim();
  const password = document.getElementById('auth-password').value;
  const name = (document.getElementById('auth-name')?.value || '').trim();
  const errBox = document.getElementById('auth-error-box');

  if (errBox) errBox.classList.add('hidden');

  if (isSignUpMode) {
    if (!name) {
      if (errBox) {
        errBox.innerText = 'Please enter your full name.';
        errBox.classList.remove('hidden');
      }
      return;
    }
    if (!password || password.length < 6) {
      if (errBox) {
        errBox.innerText = 'Please choose a secure password with at least 6 characters.';
        errBox.classList.remove('hidden');
      }
      return;
    }
  }

  const endpoint = isSignUpMode ? '/api/auth/register' : '/api/auth/login';
  const payload = isSignUpMode ? { name, email, password } : { email, password };

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed');

    currentUser = data.user;
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(currentUser));
    closeAuthModal();
    renderAuthHeader();
    showToast(`Welcome, ${currentUser.name}! You are now logged in as a verified contributor.`);

    // If user clicked "Report Incident" while logged out, seamlessly proceed to report drawer
    if (pendingOpenReportAfterAuth) {
      pendingOpenReportAfterAuth = false;
      setTimeout(() => {
        openReportDrawer();
      }, 200);
    }
  } catch (err) {
    if (errBox) {
      errBox.innerText = err.message;
      errBox.classList.remove('hidden');
    }
  }
}

function logoutUser() {
  currentUser = null;
  localStorage.removeItem(AUTH_STORAGE_KEY);
  localStorage.removeItem('mww_user');
  renderAuthHeader();
  showToast('Signed out to visitor mode. Registration and login required to report incidents.');
}

// ====================================================
// UTILITIES
// ====================================================

function showToast(msg) {
  const existing = document.getElementById('app-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'app-toast';
  toast.className = 'fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-[#202124] text-white text-xs font-medium map-card-shadow flex items-center gap-2 animate-bounce';
  toast.innerHTML = `<span class="material-symbols-outlined text-sm text-googleGreen">info</span><span>${escapeHtml(msg)}</span>`;
  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.4s';
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

function formatTimeAgo(dateStr) {
  if (!dateStr) return 'Just now';
  const date = new Date(dateStr);
  const diffSec = Math.floor((new Date() - date) / 1000);
  if (isNaN(diffSec) || diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
