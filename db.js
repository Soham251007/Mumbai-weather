const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');
const path = require('path');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new DatabaseSync(dbPath);

// Enable WAL mode for high performance
db.exec('PRAGMA journal_mode = WAL;');

function initDatabase() {
  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'contributor',
      spotter_level INTEGER DEFAULT 1,
      reliability REAL DEFAULT 90.0,
      avatar_url TEXT DEFAULT '/avatar.png',
      is_banned INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      author_name TEXT NOT NULL,
      author_email TEXT NOT NULL,
      locality TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'moderate',
      water_level_cm INTEGER DEFAULT 0,
      description TEXT NOT NULL,
      ai_summary TEXT,
      photo_url TEXT,
      upvotes INTEGER DEFAULT 0,
      status TEXT DEFAULT 'active', -- active, verified, flagged, deleted
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS upvotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      incident_id INTEGER NOT NULL,
      user_identifier TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(incident_id, user_identifier),
      FOREIGN KEY (incident_id) REFERENCES incidents(id)
    );

    CREATE TABLE IF NOT EXISTS banned_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      name TEXT,
      reason TEXT NOT NULL,
      banned_by TEXT DEFAULT 'admin',
      banned_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL DEFAULT 'flash_nowcast',
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'red',
      active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ai_area_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      region TEXT UNIQUE NOT NULL,
      safety_score INTEGER NOT NULL,
      risk_level TEXT NOT NULL,
      weather_summary TEXT NOT NULL,
      incident_summary TEXT NOT NULL,
      travel_advice TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  try {
    db.exec("ALTER TABLE incidents ADD COLUMN ai_summary TEXT;");
  } catch (e) {
    // column already exists
  }

  // Check if admin user exists, if not seed initial data
  const checkAdmin = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('admin');
  if (!checkAdmin) {
    seedInitialData();
  } else {
    // Ensure default demo spotters exist
    const checkRohan = db.prepare('SELECT id FROM users WHERE email = ?').get('rohan.mehta@weatherwatch.mumbai');
    if (!checkRohan) {
      const salt = bcrypt.genSaltSync(10);
      const rohanHash = bcrypt.hashSync('Spotter#2026', salt);
      const kunalHash = bcrypt.hashSync('Kunal#2026', salt);
      const insertUser = db.prepare(`
        INSERT OR IGNORE INTO users (name, email, password_hash, role, spotter_level, reliability, avatar_url)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      insertUser.run('Rohan Mehta', 'rohan.mehta@weatherwatch.mumbai', rohanHash, 'contributor', 3, 98.4, '/avatar.png');
      insertUser.run('Kunal Bansal', 'kunal.traffic@mumbai.in', kunalHash, 'contributor', 2, 94.2, '/avatar.png');
    }
  }
}

function seedInitialData() {
  console.log('Seeding initial Mumbai Weather Watch data...');

  const salt = bcrypt.genSaltSync(10);
  const adminHash = bcrypt.hashSync('Admin@Mumbai2026', salt);
  const rohanHash = bcrypt.hashSync('Spotter#2026', salt);
  const kunalHash = bcrypt.hashSync('Kunal#2026', salt);
  const priyaHash = bcrypt.hashSync('Priya#2026', salt);

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, spotter_level, reliability, avatar_url)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  insertUser.run('Chief Met Controller', 'admin@weatherwatch.mumbai', adminHash, 'admin', 5, 100.0, '/avatar.png');
  insertUser.run('Rohan Mehta', 'rohan.mehta@weatherwatch.mumbai', rohanHash, 'contributor', 3, 98.4, '/avatar.png');
  insertUser.run('Kunal Bansal', 'kunal.traffic@mumbai.in', kunalHash, 'contributor', 2, 94.2, '/avatar.png');
  insertUser.run('Priya Sharma', 'priya.sharma@mumbai.in', priyaHash, 'contributor', 1, 91.0, '/avatar.png');

  // Note: No mock or example incidents are seeded. System starts completely clean for authentic user reports.

  // Seed default alert
  const insertAlert = db.prepare(`
    INSERT INTO alerts (type, title, message, severity, active)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertAlert.run(
    'live_sync',
    'IMD Telemetry Live Synced',
    'Stable weather conditions prevailing across Mumbai metropolitan region. No active flood or rainfall warnings.',
    'green',
    1
  );

  // Seed default AI area assessments
  const insertAi = db.prepare(`
    INSERT INTO ai_area_reports (region, safety_score, risk_level, weather_summary, incident_summary, travel_advice)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertAi.run(
    'Mithi River Basin & Kurla',
    95,
    'Low Risk (Safe)',
    'Fair weather with 0.0 mm/h rain. Mithi river level at safe baseline (0.9m).',
    'Zero waterlogging incidents reported. All roads clear.',
    'Normal vehicular and suburban train operations.'
  );

  insertAi.run(
    'Dadar, Parel & Hindmata',
    96,
    'Low Risk (Safe)',
    'Dry conditions (25.6°C). Sluice gates open for regular drainage.',
    'Hindmata underpass and Dadar TT completely dry.',
    'Normal commuting conditions across flyovers and ground roads.'
  );

  insertAi.run(
    'Western Suburbs (Bandra - Andheri)',
    92,
    'Low Risk (Safe)',
    'Clear skies, gentle breeze. 0.0 mm/h rain recorded.',
    'Milan Subway and Andheri Subway completely open and clear.',
    'Smooth vehicular movement across Western Express Highway and SV Road.'
  );

  insertAi.run(
    'South Mumbai (Colaba - Marine Drive)',
    94,
    'Low Risk (Safe)',
    'Pleasant coastal sea breeze, clear conditions. Atmospheric pressure 1008 hPa.',
    'No waterlogging reported. Roads and promenade clear.',
    'Normal commuting and promenade access.'
  );

  console.log('Database seeded successfully.');
}

initDatabase();

module.exports = {
  db,
  initDatabase
};
