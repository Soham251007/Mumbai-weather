if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch (e) {
    // .env not present yet
  }
}

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');

const { db } = require('./db');
const { fetchLiveWeather } = require('./services/weather');
const { fetchLiveNewsAndSocial } = require('./services/news');
const { evaluateAreaSafety, answerCitizenQuery, summarizeCitizenReport } = require('./services/ai_agent');

const app = express();
const PORT = process.env.PORT || 3000;

// Setup photo upload storage
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    cb(null, 'report_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7) + ext);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets & uploaded incident photos (no-cache headers for instant updates)
app.use(express.static(path.join(__dirname, 'public'), {
  etag: false,
  maxAge: 0,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  }
}));
app.use('/uploads', express.static(uploadDir));

// Dedicated /admin route
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// ==========================================
// 1. AUTHENTICATION & USER MANAGEMENT
// ==========================================

// Register as a Contributor (With Password Requirement)
app.post('/api/auth/register', (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required to register.' });
    }

    if (typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({ error: 'Please choose a secure password with at least 6 characters.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if email is in banned list
    const isBanned = db.prepare('SELECT id, reason FROM banned_users WHERE email = ?').get(cleanEmail);
    if (isBanned) {
      return res.status(403).json({
        error: `This email is permanently banned from Mumbai Weather Watch for spreading fake news: ${isBanned.reason}`
      });
    }

    // Check if user already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(password, salt);

    const insert = db.prepare(`
      INSERT INTO users (name, email, password_hash, role, spotter_level, reliability)
      VALUES (?, ?, ?, 'contributor', 1, 90.0)
    `);
    const result = insert.run(name.trim(), cleanEmail, passwordHash);

    const user = {
      id: Number(result.lastInsertRowid),
      name: name.trim(),
      email: cleanEmail,
      role: 'contributor',
      spotter_level: 1,
      reliability: 90.0,
      avatar_url: '/avatar.png'
    };

    return res.json({ success: true, user, message: 'Contributor registered successfully!' });
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Registration failed: ' + err.message });
  }
});

// Contributor Login
app.post('/api/auth/login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required.' });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Check if banned
    const isBanned = db.prepare('SELECT id, reason FROM banned_users WHERE email = ?').get(cleanEmail);
    if (isBanned) {
      return res.status(403).json({
        error: `Your account and email are banned from submitting reports: ${isBanned.reason}`
      });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const match = bcrypt.compareSync(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (user.is_banned) {
      return res.status(403).json({ error: 'Account suspended for policy violations.' });
    }

    const userData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      spotter_level: user.spotter_level,
      reliability: user.reliability,
      avatar_url: user.avatar_url || '/avatar.png'
    };

    return res.json({ success: true, user: userData });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Login failed: ' + err.message });
  }
});

// Specialised Admin Login
app.post('/api/auth/admin-login', (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Admin email and password required.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const user = db.prepare('SELECT * FROM users WHERE email = ? AND role = ?').get(cleanEmail, 'admin');

    if (!user) {
      return res.status(403).json({ error: 'Access denied: Not an authorized Admin account.' });
    }

    const match = bcrypt.compareSync(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid admin credentials.' });
    }

    const adminData = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: 'admin',
      title: 'Chief Meteorological Controller'
    };

    return res.json({ success: true, admin: adminData });
  } catch (err) {
    console.error('Admin login error:', err);
    return res.status(500).json({ error: 'Admin authentication failed.' });
  }
});

// ==========================================
// 2. LIVE METEOROLOGY & WEATHER DATA
// ==========================================

app.get('/api/weather/live', async (req, res) => {
  try {
    const data = await fetchLiveWeather();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch live weather: ' + err.message });
  }
});

// ==========================================
// 3. COMMUNITY RADAR & INCIDENT REPORTS
// ==========================================

// Get all active / verified reports
app.get('/api/incidents', (req, res) => {
  try {
    const { category, locality } = req.query;
    let query = "SELECT * FROM incidents WHERE status != 'deleted'";
    const params = [];

    if (category && category !== 'all') {
      query += ' AND category = ?';
      params.push(category);
    }
    if (locality && locality !== 'all') {
      query += ' AND locality LIKE ?';
      params.push(`%${locality}%`);
    }

    query += ' ORDER BY created_at DESC';

    const incidents = db.prepare(query).all(...params);
    res.json(incidents);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch incidents: ' + err.message });
  }
});

// Submit a new Incident Report (Contributor Only)
app.post('/api/incidents', upload.single('photo'), async (req, res) => {
  try {
    const {
      user_id,
      author_name,
      author_email,
      locality,
      latitude,
      longitude,
      category,
      severity,
      water_level_cm,
      description
    } = req.body;

    if (!author_email || !locality || !description) {
      return res.status(400).json({ error: 'Locality, description, and author details are required.' });
    }

    const cleanEmail = author_email.trim().toLowerCase();

    // Check if contributor is banned
    const isBanned = db.prepare('SELECT id, reason FROM banned_users WHERE email = ?').get(cleanEmail);
    if (isBanned) {
      return res.status(403).json({
        error: `Submission rejected: Your email is banned from contributing: ${isBanned.reason}`
      });
    }

    let photoUrl = null;
    if (req.file) {
      photoUrl = '/uploads/' + req.file.filename;
    } else if (req.body.photo_url) {
      photoUrl = req.body.photo_url;
    }

    // Default coordinates based on common Mumbai locations if not supplied
    let lat = parseFloat(latitude);
    let lng = parseFloat(longitude);
    if (isNaN(lat) || isNaN(lng)) {
      const locLower = locality.toLowerCase();
      if (locLower.includes('dadar')) { lat = 19.0182; lng = 72.8436; }
      else if (locLower.includes('milan') || locLower.includes('santacruz')) { lat = 19.0838; lng = 72.8427; }
      else if (locLower.includes('kurla')) { lat = 19.0657; lng = 72.8794; }
      else if (locLower.includes('king') || locLower.includes('gandhi')) { lat = 19.0315; lng = 72.8572; }
      else if (locLower.includes('andheri')) { lat = 19.1197; lng = 72.8468; }
      else if (locLower.includes('colaba')) { lat = 18.9067; lng = 72.8147; }
      else if (locLower.includes('borivali')) { lat = 19.2307; lng = 72.8567; }
      else if (locLower.includes('bandra')) { lat = 19.0596; lng = 72.8295; }
      else { lat = 19.0760; lng = 72.8777; }
    }

    // Strictly enforce registered contributor requirement
    let existingUser = db.prepare('SELECT id, name, role, is_banned FROM users WHERE email = ?').get(cleanEmail);
    if (!existingUser) {
      return res.status(401).json({
        error: 'Authentication required: You must register with an email and password or log in before reporting an incident.'
      });
    }

    if (existingUser.is_banned) {
      return res.status(403).json({
        error: 'Your account has been suspended from submitting reports due to policy violations.'
      });
    }

    const finalUserId = existingUser.id;

    // AI auto-summarization & severity assessment (works with Gemini or intelligent heuristic engine)
    const aiAnalysis = await summarizeCitizenReport({
      category: category || 'other',
      locality: locality || 'Mumbai',
      description: description || '',
      water_level_cm: parseInt(water_level_cm) || 0
    });

    const finalSeverity = (severity && severity !== 'moderate') ? severity : (aiAnalysis.severity || 'moderate');
    const aiSummary = aiAnalysis.summary || description;

    const insert = db.prepare(`
      INSERT INTO incidents (
        user_id, author_name, author_email, locality, latitude, longitude,
        category, severity, water_level_cm, description, ai_summary, photo_url, status, upvotes
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1)
    `);

    const result = insert.run(
      finalUserId,
      author_name || (existingUser ? existingUser.name : 'Citizen Spotter'),
      cleanEmail,
      locality,
      lat,
      lng,
      category || 'traffic',
      finalSeverity,
      parseInt(water_level_cm) || 0,
      description,
      aiSummary,
      photoUrl
    );

    const newIncident = db.prepare('SELECT * FROM incidents WHERE id = ?').get(result.lastInsertRowid);

    return res.json({
      success: true,
      message: 'Ground observation analyzed by AI and published to Mumbai map!',
      incident: newIncident
    });
  } catch (err) {
    console.error('Incident submission error:', err);
    return res.status(500).json({ error: 'Failed to submit incident: ' + err.message });
  }
});

// ==========================================
// UNIVERSAL MUMBAI SEARCH & AUTOCOMPLETE API
// (TomTom Search API + Local Mumbai POI + Nominatim Proxy)
// ==========================================
app.get('/api/search', async (req, res) => {
  try {
    const query = (req.query.q || '').trim();
    if (!query) return res.json({ results: [] });

    const qLower = query.toLowerCase();
    const results = [];
    const seenNames = new Set();

    // 1. Local Curated Mumbai Landmarks & Choke Points
    const LOCAL_MUMBAI_POI = [
      { name: 'Milan Subway (Santacruz)', sub: 'Waterlogging Hotspot • Western Suburbs', lat: 19.0838, lng: 72.8427, zoom: 16, type: 'subway', icon: 'water', tags: ['santacruz', 'subway', 'milan', 'flood'] },
      { name: 'Andheri Subway', sub: 'Critical Rail Underpass • Western Suburbs', lat: 19.1197, lng: 72.8468, zoom: 16, type: 'subway', icon: 'water', tags: ['andheri', 'subway', 'sv road'] },
      { name: 'Khar Subway', sub: 'Western Rail Underpass • Khar West', lat: 19.0725, lng: 72.8360, zoom: 16, type: 'subway', icon: 'water', tags: ['khar', 'subway'] },
      { name: 'Malad Subway', sub: 'Subway Choke Point • Malad West', lat: 19.1870, lng: 72.8490, zoom: 16, type: 'subway', icon: 'water', tags: ['malad', 'subway'] },
      { name: 'Western Express Highway (WEH)', sub: 'Arterial Corridor • Bandra to Dahisar', lat: 19.1050, lng: 72.8550, zoom: 14, type: 'expressway', icon: 'directions_car', tags: ['weh', 'highway', 'western express'] },
      { name: 'Eastern Express Highway (EEH)', sub: 'Arterial Corridor • Sion to Thane', lat: 19.1100, lng: 72.9300, zoom: 14, type: 'expressway', icon: 'directions_car', tags: ['eeh', 'highway', 'eastern express'] },
      { name: 'Bandra Kurla Complex (BKC)', sub: 'Central Business District & Choke Point', lat: 19.0670, lng: 72.8680, zoom: 15, type: 'business', icon: 'business_center', tags: ['bkc', 'bandra kurla', 'business'] },
      { name: 'Dadar TT & Plaza Cinema', sub: 'Central Transit Crossroads • Dadar', lat: 19.0182, lng: 72.8436, zoom: 15, type: 'landmark', icon: 'hub', tags: ['dadar', 'dadar tt', 'plaza'] },
      { name: 'Hindmata Flyover & Underpass', sub: 'Waterlogging & Traffic Hub • Dadar', lat: 19.0182, lng: 72.8436, zoom: 16, type: 'subway', icon: 'water', tags: ['hindmata', 'dadar', 'flood'] },
      { name: "King's Circle / Gandhi Market", sub: 'Monsoon Flood Zone • Sion/Matunga', lat: 19.0315, lng: 72.8572, zoom: 16, type: 'subway', icon: 'water', tags: ['kings circle', 'gandhi market', 'sion'] },
      { name: 'Bandra-Worli Sea Link (BWSL)', sub: 'Toll Freeway • Mahim Bay', lat: 19.0350, lng: 72.8170, zoom: 14, type: 'expressway', icon: 'toll', tags: ['sea link', 'bwsl', 'bandra', 'worli'] },
      { name: 'Atal Setu (MTHL)', sub: 'Trans-Harbour Sea Link • Sewri to Nhava Sheva', lat: 18.9950, lng: 72.9200, zoom: 13, type: 'expressway', icon: 'toll', tags: ['atal setu', 'mthl', 'trans harbour'] },
      { name: 'Mumbai Coastal Road', sub: 'Freeway • Marine Drive to Worli', lat: 18.9800, lng: 72.8050, zoom: 14, type: 'expressway', icon: 'directions_car', tags: ['coastal road', 'marine drive', 'worli'] },
      { name: 'CSMIA International Airport (T2)', sub: 'Terminal 2 & Sahar Road • Andheri East', lat: 19.0886, lng: 72.8679, zoom: 15, type: 'transit', icon: 'flight', tags: ['airport', 'csmia', 't2', 'sahar'] },
      { name: 'CSMIA Domestic Airport (T1)', sub: 'Terminal 1 • Santacruz East', lat: 19.0910, lng: 72.8520, zoom: 15, type: 'transit', icon: 'flight', tags: ['airport', 't1', 'domestic'] },
      { name: 'Marine Drive Promenade', sub: "Queen's Necklace & Chowpatty", lat: 18.9432, lng: 72.8230, zoom: 15, type: 'landmark', icon: 'waves', tags: ['marine drive', 'chowpatty', 'queens necklace'] },
      { name: 'Gateway of India & Apollo Bandar', sub: 'Historic Monument • Colaba', lat: 18.9220, lng: 72.8346, zoom: 16, type: 'landmark', icon: 'tour', tags: ['gateway of india', 'gateway', 'colaba'] },
      { name: 'CSMT Station & Fort', sub: 'Heritage Rail Terminal & Fort District', lat: 18.9400, lng: 72.8353, zoom: 15, type: 'transit', icon: 'train', tags: ['csmt', 'cst', 'fort', 'vt'] },
      { name: 'Churchgate Station & Oval Maidan', sub: 'Western Rail Headquarters', lat: 18.9322, lng: 72.8264, zoom: 15, type: 'transit', icon: 'train', tags: ['churchgate', 'marine lines'] },
      { name: 'Worli Sea Face & Naka', sub: 'Coastal South Mumbai', lat: 19.0130, lng: 72.8180, zoom: 14, type: 'landmark', icon: 'pin_drop', tags: ['worli', 'sea face', 'worli naka'] },
      { name: 'Haji Ali & Mahalaxmi', sub: 'Dargah & Choke Point Junction', lat: 18.9780, lng: 72.8120, zoom: 15, type: 'landmark', icon: 'pin_drop', tags: ['haji ali', 'mahalaxmi', 'pedder road'] },
      { name: 'Lower Parel & Phoenix Palladium', sub: 'Corporate & Mill Compound Commercial Hub', lat: 18.9950, lng: 72.8300, zoom: 15, type: 'business', icon: 'business_center', tags: ['lower parel', 'phoenix', 'palladium'] },
      { name: 'Powai Lake & Hiranandani', sub: 'Tech Hub & IIT Bombay', lat: 19.1170, lng: 72.9050, zoom: 14, type: 'landmark', icon: 'location_city', tags: ['powai', 'hiranandani', 'iit'] },
      { name: 'Bandra West (Linking Road & Hill Road)', sub: 'Shopping & Promenade Suburb', lat: 19.0596, lng: 72.8295, zoom: 14, type: 'suburb', icon: 'pin_drop', tags: ['bandra', 'linking road', 'hill road'] },
      { name: 'Juhu Beach & JVPD', sub: 'Coastal Tourist Hub & Tara Road', lat: 19.1000, lng: 72.8260, zoom: 14, type: 'landmark', icon: 'waves', tags: ['juhu', 'beach', 'tara road'] },
      { name: 'Andheri West Station & Metro', sub: 'Major Metro Line 1 & Suburban Interchange', lat: 19.1197, lng: 72.8468, zoom: 15, type: 'transit', icon: 'train', tags: ['andheri', 'andheri west', 'metro'] },
      { name: 'Lokhandwala Complex', sub: 'Retail & Residential Hub • Andheri West', lat: 19.1410, lng: 72.8280, zoom: 15, type: 'suburb', icon: 'pin_drop', tags: ['lokhandwala', 'andheri west'] },
      { name: 'Goregaon & Hub Mall', sub: 'Western Suburbs Hub • Film City', lat: 19.1660, lng: 72.8520, zoom: 14, type: 'suburb', icon: 'pin_drop', tags: ['goregaon', 'hub mall', 'aarey'] },
      { name: 'Malad West & Inorbit Mall', sub: 'Link Road & Mindspace IT Park', lat: 19.1860, lng: 72.8480, zoom: 14, type: 'suburb', icon: 'pin_drop', tags: ['malad', 'inorbit', 'link road'] },
      { name: 'Borivali West & SGNP', sub: 'Sanjay Gandhi National Park & Rail Hub', lat: 19.2307, lng: 72.8567, zoom: 14, type: 'suburb', icon: 'pin_drop', tags: ['borivali', 'sgnp', 'national park'] },
      { name: 'Thane Majiwada & Station', sub: 'Metropolitan Junction & Ghodbunder Rd', lat: 19.2183, lng: 72.9781, zoom: 13, type: 'suburb', icon: 'pin_drop', tags: ['thane', 'majiwada'] },
      { name: 'Navi Mumbai (Vashi Sector 17)', sub: 'Palm Beach Road & Vashi Toll Plaza', lat: 19.0330, lng: 73.0297, zoom: 14, type: 'suburb', icon: 'pin_drop', tags: ['vashi', 'navi mumbai', 'palm beach'] },
      { name: 'Sion Circle & Pratiksha Nagar', sub: 'Central Choke Point & EEH Entrance', lat: 19.0400, lng: 72.8630, zoom: 15, type: 'landmark', icon: 'hub', tags: ['sion', 'sion circle'] },
      { name: 'Kurla Station & Mithi Basin', sub: 'Suburban Railway Junction & Choke Point', lat: 19.0657, lng: 72.8794, zoom: 15, type: 'subway', icon: 'train', tags: ['kurla', 'mithi river'] },
      { name: 'Ghatkopar Station & Metro', sub: 'Metro 1 Eastern Terminus & LBS Marg', lat: 19.0860, lng: 72.9080, zoom: 14, type: 'transit', icon: 'train', tags: ['ghatkopar', 'lbs marg', 'metro'] }
    ];

    for (const loc of LOCAL_MUMBAI_POI) {
      const matchScore = 
        (loc.name.toLowerCase().includes(qLower) ? 4 : 0) +
        (loc.tags.some(t => t.toLowerCase().includes(qLower) || qLower.includes(t.toLowerCase())) ? 3 : 0) +
        (loc.sub.toLowerCase().includes(qLower) ? 1 : 0);

      if (matchScore > 0) {
        results.push({
          name: loc.name,
          sub: loc.sub,
          lat: loc.lat,
          lng: loc.lng,
          zoom: loc.zoom,
          type: loc.type,
          icon: loc.icon,
          score: matchScore
        });
        seenNames.add(loc.name.toLowerCase());
      }
    }

    // 2. Query Official TomTom Search API for real Mumbai POIs, roads & addresses
    const tomtomKey = (process.env.TOMTOM_API_KEY || '').trim();
    if (tomtomKey) {
      try {
        const tomtomUrl = `https://api.tomtom.com/search/2/search/${encodeURIComponent(query)}.json?key=${tomtomKey}&lat=19.0760&lon=72.8777&radius=45000&countrySet=IN&limit=8`;
        const ttRes = await fetch(tomtomUrl);
        if (ttRes.ok) {
          const ttData = await ttRes.json();
          if (ttData.results && Array.isArray(ttData.results)) {
            for (const r of ttData.results) {
              const placeTitle = r.poi?.name || r.address?.streetName || r.address?.municipalitySubdivision || r.address?.freeformAddress;
              if (!placeTitle) continue;
              if (seenNames.has(placeTitle.toLowerCase())) continue;

              const cleanSub = r.address?.freeformAddress || `${r.address?.municipalitySubdivision || ''}, Mumbai`.replace(/^,\s*/, '');
              let icon = 'pin_drop';
              let type = 'landmark';

              if (r.type === 'POI') {
                const cats = (r.poi?.categories || []).join(' ').toLowerCase();
                if (cats.includes('transport') || cats.includes('station') || cats.includes('airport')) {
                  icon = 'train';
                  type = 'transit';
                } else if (cats.includes('company') || cats.includes('business')) {
                  icon = 'business_center';
                  type = 'business';
                }
              }

              results.push({
                name: placeTitle,
                sub: cleanSub,
                lat: r.position.lat,
                lng: r.position.lon,
                zoom: 15,
                type: type,
                icon: icon,
                score: 2
              });
              seenNames.add(placeTitle.toLowerCase());
            }
          }
        }
      } catch (ttErr) {
        console.warn('TomTom search error:', ttErr.message);
      }
    }

    // 3. Fallback to OpenStreetMap Nominatim with valid User-Agent
    if (results.length === 0) {
      try {
        const nomUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query + ' Mumbai')}&viewbox=72.75,19.35,73.15,18.85&bounded=1&limit=5`;
        const nomRes = await fetch(nomUrl, {
          headers: {
            'User-Agent': 'MumbaiWeatherWatch/2.0 (Open-Source)',
            'Accept-Language': 'en'
          }
        });
        if (nomRes.ok) {
          const nomData = await nomRes.json();
          for (const item of nomData) {
            const parts = item.display_name.split(',');
            const title = parts[0].trim();
            if (seenNames.has(title.toLowerCase())) continue;
            const sub = parts.slice(1, 3).join(',').trim() || 'Mumbai';
            results.push({
              name: title,
              sub: sub,
              lat: parseFloat(item.lat),
              lng: parseFloat(item.lon),
              zoom: 16,
              type: 'landmark',
              icon: 'pin_drop',
              score: 1
            });
            seenNames.add(title.toLowerCase());
          }
        }
      } catch (nomErr) {
        console.warn('Nominatim fallback error:', nomErr.message);
      }
    }

    // Sort by score and return top 8
    results.sort((a, b) => b.score - a.score);
    res.json({ results: results.slice(0, 8) });
  } catch (err) {
    res.status(500).json({ error: 'Search failed: ' + err.message, results: [] });
  }
});

// ==========================================
// REAL-TIME TOMTOM TRAFFIC ALERTS & ROADBLOCKS API
// ==========================================
let trafficAlertsCache = null;
let trafficAlertsCacheTime = 0;
const TRAFFIC_ALERTS_CACHE_TTL = 120000; // 2 minutes

app.get('/api/traffic/alerts', async (req, res) => {
  try {
    const now = Date.now();
    if (trafficAlertsCache && (now - trafficAlertsCacheTime) < TRAFFIC_ALERTS_CACHE_TTL) {
      return res.json(trafficAlertsCache);
    }

    const tomtomKey = (process.env.TOMTOM_API_KEY || '').trim();
    if (!tomtomKey) {
      return res.json({ alerts: [], summary: { roadblocks: 0, highTraffic: 0, roadworks: 0, total: 0 } });
    }

    // Mumbai Metropolitan Region BBox: minLon,minLat,maxLon,maxLat
    const bbox = '72.75,18.88,73.05,19.30';
    const fields = '{incidents{type,geometry{type,coordinates},properties{id,iconCategory,magnitudeOfDelay,events{description,code},from,to,length,delay,roadNumbers}}}';
    const ttUrl = `https://api.tomtom.com/traffic/services/5/incidentDetails?key=${tomtomKey}&bbox=${bbox}&language=en-GB&timeValidityFilter=present&fields=${encodeURIComponent(fields)}`;

    const resp = await fetch(ttUrl);
    if (!resp.ok) {
      throw new Error(`TomTom API responded with HTTP ${resp.status}`);
    }

    const data = await resp.json();
    const rawIncidents = data.incidents || [];
    const alerts = [];

    let roadblocksCount = 0;
    let highTrafficCount = 0;
    let roadworksCount = 0;

    for (const inc of rawIncidents) {
      const p = inc.properties || {};
      const g = inc.geometry || {};
      let lat, lng;
      if (g.type === 'LineString' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
        const mid = g.coordinates[Math.floor(g.coordinates.length / 2)];
        lng = mid[0];
        lat = mid[1];
      } else if (g.type === 'Point' && Array.isArray(g.coordinates)) {
        lng = g.coordinates[0];
        lat = g.coordinates[1];
      }
      if (!lat || !lng) continue;

      const events = (p.events || []).map(e => e.description);
      const evDesc = events.join(', ');

      const isRoadblock = events.some(e => /closed|closure|blocked|bridge closed/i.test(e)) || p.iconCategory === 8;
      const isJam = events.some(e => /stationary|queuing|heavy|jam/i.test(e));
      const isRoadworks = events.some(e => /roadworks/i.test(e)) || p.iconCategory === 9;

      let type = 'traffic';
      let icon = 'traffic';
      let badge = 'Slow Traffic';
      let color = '#f59e0b'; // amber
      let severity = 'moderate';

      if (isRoadblock) {
        type = 'roadblock';
        icon = 'block';
        badge = 'Road Closed';
        color = '#ef4444'; // red
        severity = 'critical';
        roadblocksCount++;
      } else if (isJam) {
        type = 'high_traffic';
        icon = 'traffic';
        badge = 'Heavy Traffic';
        color = '#dc2626'; // dark red
        severity = 'severe';
        highTrafficCount++;
      } else if (isRoadworks) {
        type = 'roadworks';
        icon = 'construction';
        badge = 'Roadworks';
        color = '#ea580c'; // orange
        severity = 'moderate';
        roadworksCount++;
      }

      // Format road name cleanly
      const roadName = [p.from, p.to].filter(Boolean).join(' ➔ ') || 'Mumbai Corridor';

      alerts.push({
        id: p.id || `tt-${lat.toFixed(4)}-${lng.toFixed(4)}`,
        type,
        badge,
        icon,
        color,
        severity,
        road: roadName,
        eventDesc: evDesc || badge,
        delaySec: p.delay || 0,
        delayText: p.delay && p.delay > 60 ? `+${Math.round(p.delay / 60)} min delay` : null,
        lengthMeters: p.length ? Math.round(p.length) : null,
        lat,
        lng
      });
    }

    const payload = {
      alerts,
      summary: {
        roadblocks: roadblocksCount,
        highTraffic: highTrafficCount,
        roadworks: roadworksCount,
        total: alerts.length
      },
      updatedAt: new Date().toISOString()
    };

    trafficAlertsCache = payload;
    trafficAlertsCacheTime = now;

    res.json(payload);
  } catch (err) {
    console.error('Traffic alerts error:', err.message);
    if (trafficAlertsCache) {
      return res.json(trafficAlertsCache);
    }
    res.status(500).json({
      error: 'Failed to fetch traffic alerts: ' + err.message,
      alerts: [],
      summary: { roadblocks: 0, highTraffic: 0, roadworks: 0, total: 0 }
    });
  }
});


// ==========================================
// API CONFIG & KEY SETTINGS
// ==========================================
app.get('/api/config', (req, res) => {
  res.json({
    cartoApiKey: process.env.CARTO_API_KEY || '',
    hasCartoKey: !!(process.env.CARTO_API_KEY && process.env.CARTO_API_KEY.trim()),
    hasGeminiKey: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    tomTomApiKey: process.env.TOMTOM_API_KEY || '',
    hasTomTomKey: !!(process.env.TOMTOM_API_KEY && process.env.TOMTOM_API_KEY.trim())
  });
});

app.post('/api/config', (req, res) => {
  try {
    const { geminiApiKey, cartoApiKey, tomTomApiKey } = req.body;
    if (typeof cartoApiKey === 'string') {
      process.env.CARTO_API_KEY = cartoApiKey.trim();
    }
    if (typeof geminiApiKey === 'string') {
      process.env.GEMINI_API_KEY = geminiApiKey.trim();
    }
    if (typeof tomTomApiKey === 'string') {
      process.env.TOMTOM_API_KEY = tomTomApiKey.trim();
    }

    const envContent = `# Mumbai Weather Watch Environment Configuration
PORT=${process.env.PORT || 3000}
CARTO_API_KEY=${process.env.CARTO_API_KEY || ''}
GEMINI_API_KEY=${process.env.GEMINI_API_KEY || ''}
TOMTOM_API_KEY=${process.env.TOMTOM_API_KEY || ''}
`;
    fs.writeFileSync(path.join(__dirname, '.env'), envContent, 'utf8');

    res.json({
      success: true,
      hasCartoKey: !!(process.env.CARTO_API_KEY && process.env.CARTO_API_KEY.trim()),
      hasGeminiKey: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
      hasTomTomKey: !!(process.env.TOMTOM_API_KEY && process.env.TOMTOM_API_KEY.trim()),
      message: 'API configuration saved successfully.'
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to save config: ' + err.message });
  }
});

// Upvote an incident
app.post('/api/incidents/:id/upvote', (req, res) => {
  try {
    const incidentId = parseInt(req.params.id);
    const identifier = req.body.user_identifier || req.ip || 'visitor_' + Date.now();

    try {
      db.prepare('INSERT INTO upvotes (incident_id, user_identifier) VALUES (?, ?)').run(incidentId, identifier);
      db.prepare('UPDATE incidents SET upvotes = upvotes + 1 WHERE id = ?').run(incidentId);
    } catch (e) {
      // Already upvoted
    }

    const updated = db.prepare('SELECT id, upvotes FROM incidents WHERE id = ?').get(incidentId);
    res.json({ success: true, upvotes: updated ? updated.upvotes : 0 });
  } catch (err) {
    res.status(500).json({ error: 'Upvote failed: ' + err.message });
  }
});

// ==========================================
// 4. LIVE NEWS & REAL-TIME WEB SURFING
// ==========================================

app.get('/api/news/live', async (req, res) => {
  try {
    const news = await fetchLiveNewsAndSocial();
    res.json(news);
  } catch (err) {
    res.status(500).json({ error: 'Failed to surf news: ' + err.message });
  }
});

// ==========================================
// 5. AI INTEGRATION & SAFETY SCORES
// ==========================================

// Get multi-area safety scores
app.get('/api/ai/safety-scores', async (req, res) => {
  try {
    const keyRegions = [
      'Mithi River Basin & Kurla',
      'Dadar, Parel & Hindmata',
      'Western Suburbs (Bandra - Andheri)',
      'South Mumbai (Colaba - Marine Drive)',
      'Thane & Eastern Suburbs'
    ];

    const evaluations = await Promise.all(
      keyRegions.map(region => evaluateAreaSafety(region))
    );

    res.json(evaluations);
  } catch (err) {
    res.status(500).json({ error: 'AI Safety evaluation failed: ' + err.message });
  }
});

// Evaluate a specific area or ward
app.post('/api/ai/analyze-area', async (req, res) => {
  try {
    const { region } = req.body;
    if (!region) return res.status(400).json({ error: 'Region is required.' });

    const evaluation = await evaluateAreaSafety(region);
    res.json(evaluation);
  } catch (err) {
    res.status(500).json({ error: 'AI Analysis failed: ' + err.message });
  }
});

// Conversational AI Assistant
app.post('/api/ai/ask', async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).json({ error: 'Question is required.' });

    const answer = await answerCitizenQuery(question);
    res.json({ answer });
  } catch (err) {
    res.status(500).json({ error: 'AI Assistant failed: ' + err.message });
  }
});

// ==========================================
// 6. DEDICATED ADMIN BACKEND APIS
// ==========================================

// View all reports (active, verified, flagged, deleted)
app.get('/api/admin/reports', (req, res) => {
  try {
    const reports = db.prepare('SELECT * FROM incidents ORDER BY created_at DESC').all();
    res.json(reports);
  } catch (err) {
    res.status(500).json({ error: 'Admin fetch failed: ' + err.message });
  }
});

// Mark report as verified
app.post('/api/admin/reports/:id/verify', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    db.prepare("UPDATE incidents SET status = 'verified' WHERE id = ?").run(id);
    res.json({ success: true, message: 'Incident verified by Administrator.' });
  } catch (err) {
    res.status(500).json({ error: 'Verification failed: ' + err.message });
  }
});

// Delete fake / misleading report
app.post('/api/admin/reports/:id/delete', (req, res) => {
  try {
    const id = parseInt(req.params.id);
    db.prepare("UPDATE incidents SET status = 'deleted' WHERE id = ?").run(id);
    res.json({ success: true, message: 'Fake contribution deleted from public map.' });
  } catch (err) {
    res.status(500).json({ error: 'Deletion failed: ' + err.message });
  }
});

// List users & contributors
app.get('/api/admin/users', (req, res) => {
  try {
    const users = db.prepare(`
      SELECT id, name, email, role, spotter_level, reliability, is_banned, created_at 
      FROM users 
      ORDER BY id DESC
    `).all();

    const bannedList = db.prepare('SELECT * FROM banned_users ORDER BY banned_at DESC').all();

    res.json({ users, bannedList });
  } catch (err) {
    res.status(500).json({ error: 'User fetch failed: ' + err.message });
  }
});

// Ban user profile and email for spreading fake news
app.post('/api/admin/users/ban', (req, res) => {
  try {
    const { email, name, reason } = req.body;
    if (!email) return res.status(400).json({ error: 'User email is required to ban.' });

    const cleanEmail = email.trim().toLowerCase();
    const banReason = reason || 'Spreading fake weather news and fraudulent incident claims';

    // 1. Mark user as banned in users table
    db.prepare('UPDATE users SET is_banned = 1 WHERE email = ?').run(cleanEmail);

    // 2. Insert into banned_users registry
    db.prepare(`
      INSERT OR REPLACE INTO banned_users (email, name, reason, banned_by)
      VALUES (?, ?, ?, 'Chief Met Controller')
    `).run(cleanEmail, name || 'User', banReason);

    // 3. Mark all contributions by this user as deleted (fake news removed from map)
    db.prepare("UPDATE incidents SET status = 'deleted' WHERE author_email = ?").run(cleanEmail);

    res.json({
      success: true,
      message: `User ${cleanEmail} has been banned and their contributions purged as fake news.`
    });
  } catch (err) {
    res.status(500).json({ error: 'Ban action failed: ' + err.message });
  }
});

// Unban user
app.post('/api/admin/users/unban', (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required.' });

    const cleanEmail = email.trim().toLowerCase();
    db.prepare('DELETE FROM banned_users WHERE email = ?').run(cleanEmail);
    db.prepare('UPDATE users SET is_banned = 0 WHERE email = ?').run(cleanEmail);

    res.json({ success: true, message: `User ${cleanEmail} unbanned.` });
  } catch (err) {
    res.status(500).json({ error: 'Unban failed: ' + err.message });
  }
});

// Admin stats
app.get('/api/admin/stats', (req, res) => {
  try {
    const totalReports = db.prepare('SELECT count(*) as count FROM incidents').get().count;
    const verifiedReports = db.prepare("SELECT count(*) as count FROM incidents WHERE status = 'verified'").get().count;
    const deletedFakeReports = db.prepare("SELECT count(*) as count FROM incidents WHERE status = 'deleted'").get().count;
    const bannedUsers = db.prepare('SELECT count(*) as count FROM banned_users').get().count;
    const activeSpotters = db.prepare("SELECT count(*) as count FROM users WHERE role = 'contributor' AND is_banned = 0").get().count;

    res.json({
      totalReports,
      verifiedReports,
      deletedFakeReports,
      bannedUsers,
      activeSpotters
    });
  } catch (err) {
    res.status(500).json({ error: 'Stats failed: ' + err.message });
  }
});

// Get/Update City Broadcast Alert
app.get('/api/alerts', (req, res) => {
  try {
    const alert = db.prepare('SELECT * FROM alerts WHERE active = 1 ORDER BY id DESC LIMIT 1').get();
    res.json(alert || { title: 'IMD Live Synced', message: 'Normal monsoon monitoring active across Mumbai.', severity: 'green' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/admin/alerts', (req, res) => {
  try {
    const { title, message, severity } = req.body;
    if (!title || !message) return res.status(400).json({ error: 'Title and message required.' });

    db.prepare('UPDATE alerts SET active = 0').run();
    db.prepare('INSERT INTO alerts (title, message, severity, active) VALUES (?, ?, ?, 1)').run(
      title,
      message,
      severity || 'red'
    );

    res.json({ success: true, message: 'Citywide emergency alert broadcasted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Clear/Reset Active Alert to normal
app.delete('/api/admin/alerts', (req, res) => {
  try {
    db.prepare('UPDATE alerts SET active = 0').run();
    db.prepare(`
      INSERT INTO alerts (type, title, message, severity, active)
      VALUES ('live_sync', 'IMD Telemetry Live Synced', 'Stable weather conditions prevailing across Mumbai metropolitan region. No active flood or rainfall warnings.', 'green', 1)
    `).run();
    res.json({ success: true, message: 'Active alert reset to normal conditions.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`=======================================================`);
  console.log(`🚀 Mumbai Weather Watch Server running on port ${PORT}`);
  console.log(`📍 Public Web App: http://localhost:${PORT}`);
  console.log(`🛡️  Admin Portal:  http://localhost:${PORT}/admin`);
  console.log(`=======================================================`);
});
