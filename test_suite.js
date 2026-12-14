// Comprehensive Test Suite for Mumbai Weather Watch
const fs = require('fs');
const path = require('path');

const BASE_URL = 'http://localhost:3000';

async function runVerification() {
  console.log('================================================================');
  console.log('🧪 RUNNING COMPREHENSIVE CLI VERIFICATION TEST SUITE');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  // -------------------------------------------------------------
  // Test 1: Static Assets & Web Pages
  // -------------------------------------------------------------
  console.log('--- Test Suite 1: Static Pages & Asset Delivery ---');
  {
    const resHome = await fetch(`${BASE_URL}/`);
    assert(resHome.status === 200, 'GET / returns HTTP 200');
    const homeHtml = await resHome.text();
    assert(homeHtml.includes('Mumbai Weather Watch') || homeHtml.includes('Mumbai Weather'), 'Home page contains "Mumbai Weather Watch" title');
    assert(homeHtml.includes('id="map"'), 'Home page contains Leaflet map container (#map)');
    assert(homeHtml.includes('btn-toggle-radar') || homeHtml.includes('Radar'), 'Home page contains radar control');
    assert(homeHtml.includes('btn-toggle-traffic') || homeHtml.includes('Traffic'), 'Home page contains traffic control');

    const resAdmin = await fetch(`${BASE_URL}/admin`);
    assert(resAdmin.status === 200, 'GET /admin returns HTTP 200');
    const adminHtml = await resAdmin.text();
    assert(adminHtml.includes('Disaster Command Administration'), 'Admin portal contains administration title');
    assert(adminHtml.includes('admin@weatherwatch.mumbai'), 'Admin portal contains controller credentials reference');

    const resLogo = await fetch(`${BASE_URL}/logo.svg`);
    assert(resLogo.status === 200, 'GET /logo.svg returns HTTP 200');

    const resAvatar = await fetch(`${BASE_URL}/avatar.png`);
    assert(resAvatar.status === 200, 'GET /avatar.png returns HTTP 200');
  }

  // -------------------------------------------------------------
  // Test 2: Live Weather Telemetry (Open-Meteo)
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 2: Live Weather Telemetry (Open-Meteo API) ---');
  {
    const res = await fetch(`${BASE_URL}/api/weather/live`);
    assert(res.status === 200, 'GET /api/weather/live returns HTTP 200');
    const data = await res.json();
    assert(typeof data.temperature === 'number', `Live Temperature returned: ${data.temperature}°C`);
    assert(typeof data.humidity === 'number', `Live Humidity returned: ${data.humidity}%`);
    assert(typeof data.rainRate === 'number', `Live Rain Rate returned: ${data.rainRate} mm/h`);
    assert(data.tide && data.tide.highTide, `Tidal data returned: ${data.tide.highTide.heightMeters}m @ ${data.tide.highTide.time}`);
    assert(Array.isArray(data.subStations) && data.subStations.length >= 6, `Sub-stations returned (${data.subStations.length} telemetry nodes)`);
  }

  // -------------------------------------------------------------
  // Test 3: Real-Time Web Surfed News & Social Feed
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 3: Web News Surfing & Social Aggregator ---');
  {
    const res = await fetch(`${BASE_URL}/api/news/live`);
    assert(res.status === 200, 'GET /api/news/live returns HTTP 200');
    const data = await res.json();
    assert(Array.isArray(data.articles) && data.articles.length > 0, `Surfed Web News returned (${data.articles.length} articles)`);
    assert(Array.isArray(data.officialBulletins) && data.officialBulletins.length > 0, `Official IMD/BMC Bulletins returned (${data.officialBulletins.length} bulletins)`);
  }

  // -------------------------------------------------------------
  // Test 4: AI Integration & Area Safety Scoring
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 4: AI Meteorology Agent & Safety Scoring ---');
  {
    const res = await fetch(`${BASE_URL}/api/ai/safety-scores`);
    assert(res.status === 200, 'GET /api/ai/safety-scores returns HTTP 200');
    const scores = await res.json();
    assert(Array.isArray(scores) && scores.length >= 4, `Multi-area AI safety evaluations returned (${scores.length} regions)`);
    const mithi = scores.find(s => s.region.toLowerCase().includes('mithi'));
    assert(mithi && typeof mithi.safetyScore === 'number', `Mithi Basin AI Score: ${mithi?.safetyScore}/100, Risk: ${mithi?.riskLevel}`);
    assert(mithi && mithi.travelAdvice.length > 10, `AI Travel Advice: "${mithi?.travelAdvice}"`);

    // Test Conversational AI Query
    const askRes = await fetch(`${BASE_URL}/api/ai/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Is it safe to drive near Hindmata flyover right now?' })
    });
    assert(askRes.status === 200, 'POST /api/ai/ask returns HTTP 200');
    const askData = await askRes.json();
    assert(askData.answer && askData.answer.length > 20, `AI Assistant Answer: "${askData.answer}"`);
  }

  // -------------------------------------------------------------
  // Test 5: User Authentication & Role Separation (Visitor vs Contributor vs Admin)
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 5: Role Authentication (Visitor vs Contributor vs Admin) ---');
  {
    // Contributor Login
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rohan.mehta@weatherwatch.mumbai', password: 'Spotter#2026' })
    });
    assert(loginRes.status === 200, 'POST /api/auth/login succeeds for Contributor');
    const loginData = await loginRes.json();
    assert(loginData.user.role === 'contributor', `User role is "${loginData.user.role}", spotter level: ${loginData.user.spotter_level}`);

    // Admin Login
    const adminRes = await fetch(`${BASE_URL}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@weatherwatch.mumbai', password: 'Admin@Mumbai2026' })
    });
    assert(adminRes.status === 200, 'POST /api/auth/admin-login succeeds for Chief Controller');
    const adminData = await adminRes.json();
    assert(adminData.admin.role === 'admin', `Admin role is "${adminData.admin.role}"`);

    // Contributor cannot access admin auth
    const failAdmin = await fetch(`${BASE_URL}/api/auth/admin-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'rohan.mehta@weatherwatch.mumbai', password: 'Spotter#2026' })
    });
    assert(failAdmin.status === 403, 'Regular Contributor rejected from admin login with HTTP 403');
  }

  // -------------------------------------------------------------
  // Test 6: Contributor Incident Submission with Photo
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 6: Contributor Ground Report Submission & Upvoting ---');
  {
    // Create a temporary sample test photo file
    const samplePhotoPath = path.join(__dirname, 'test_sample_photo.jpg');
    fs.writeFileSync(samplePhotoPath, 'SIMULATED_INCIDENT_IMAGE_BINARY_DATA');

    // Create a form with multipart data using FormData
    const formData = new FormData();
    const photoBlob = new Blob([fs.readFileSync(samplePhotoPath)], { type: 'image/jpeg' });
    formData.append('photo', photoBlob, 'waterlogging_hindmata.jpg');
    formData.append('user_id', '2');
    formData.append('author_name', 'Rohan Mehta');
    formData.append('author_email', 'rohan.mehta@weatherwatch.mumbai');
    formData.append('locality', 'King Circle / Maheshwari Udyan');
    formData.append('category', 'waterlogging');
    formData.append('severity', 'severe');
    formData.append('water_level_cm', '28');
    formData.append('description', 'Knee-level water accumulation near Maheshwari Udyan bus stop. BEST routes diverting.');
    formData.append('latitude', '19.0315');
    formData.append('longitude', '72.8572');

    const subRes = await fetch(`${BASE_URL}/api/incidents`, {
      method: 'POST',
      body: formData
    });
    assert(subRes.status === 200, 'POST /api/incidents creates incident with photo upload');
    const subData = await subRes.json();
    assert(subData.incident && subData.incident.id, `Created Incident #${subData.incident?.id}`);
    assert(subData.incident.photo_url && subData.incident.photo_url.startsWith('/uploads/'), `Photo saved to: ${subData.incident?.photo_url}`);

    // Verify photo is downloadable
    const photoRes = await fetch(`${BASE_URL}${subData.incident.photo_url}`);
    assert(photoRes.status === 200, `Uploaded photo served successfully with HTTP 200`);

    // Clean up local temp file
    if (fs.existsSync(samplePhotoPath)) fs.unlinkSync(samplePhotoPath);

    // Upvote incident
    const upRes = await fetch(`${BASE_URL}/api/incidents/${subData.incident.id}/upvote`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_identifier: 'test_verifier_99' })
    });
    assert(upRes.status === 200, 'POST /api/incidents/:id/upvote succeeds');
    const upData = await upRes.json();
    assert(upData.upvotes >= 2, `Incident upvotes incremented to: ${upData.upvotes}`);

    // Clean up test incident so it never pollutes the live database
    const { db } = require('./db');
    db.prepare('DELETE FROM upvotes WHERE incident_id = ?').run(subData.incident.id);
    db.prepare('DELETE FROM incidents WHERE id = ?').run(subData.incident.id);
  }

  // -------------------------------------------------------------
  // Test 7: Admin Moderation, Verification, and Fake News Ban
  // -------------------------------------------------------------
  console.log('\n--- Test Suite 7: Admin Moderation, Verification & Fake News Ban ---');
  {
    // 1. Submit a fake report as an offender
    const testEmail = 'hoax_' + Date.now() + '@rumor.in';
    const fakeReg = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hoax Spreader',
        email: testEmail,
        password: 'Password#123'
      })
    });
    const fakeUserData = await fakeReg.json();

    const fakeSub = await fetch(`${BASE_URL}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: fakeUserData.user.id,
        author_name: fakeUserData.user.name,
        author_email: fakeUserData.user.email,
        locality: 'Bandra-Worli Sea Link',
        category: 'closure',
        severity: 'critical',
        water_level_cm: 200,
        description: 'FAKE: Sea Link collapsed due to massive cyclone waves!'
      })
    });
    const fakeSubData = await fakeSub.json();
    const fakeIncidentId = fakeSubData.incident.id;
    assert(fakeIncidentId > 0, `Offender submitted fake incident #${fakeIncidentId}`);

    // 2. Admin verifies legitimate reports
    const verifyRes = await fetch(`${BASE_URL}/api/admin/reports/${fakeIncidentId}/verify`, { method: 'POST' });
    assert(verifyRes.status === 200, `POST /api/admin/reports/${fakeIncidentId}/verify verifies report`);

    // 3. Admin deletes the fake report and bans the user profile & email
    const banRes = await fetch(`${BASE_URL}/api/admin/users/ban`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: testEmail,
        name: 'Hoax Spreader',
        reason: 'Fabricating catastrophic false claims about infrastructure collapse'
      })
    });
    assert(banRes.status === 200, 'POST /api/admin/users/ban successfully bans offender');

    // 4. Verify fake report is purged from public incidents
    const pubIncidents = await fetch(`${BASE_URL}/api/incidents`).then(r => r.json());
    const isFakeFound = pubIncidents.some(i => i.id === fakeIncidentId);
    assert(!isFakeFound, 'Fake incident automatically purged from public radar map');

    // 5. Verify banned email is blocked from submitting future reports
    const blockedSub = await fetch(`${BASE_URL}/api/incidents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        author_name: 'Hoax Spreader',
        author_email: testEmail,
        locality: 'Dadar',
        description: 'Another fake report'
      })
    });
    assert(blockedSub.status === 403, 'Banned email blocked with HTTP 403 from submitting new reports');

    // 6. Verify banned email is blocked from re-registering
    const blockedReg = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Hoax Spreader',
        email: testEmail,
        password: 'NewPassword#123'
      })
    });
    assert(blockedReg.status === 403, 'Banned email blocked with HTTP 403 from re-registering');

    // 7. Verify Admin Emergency City Flash Broadcast
    const alertRes = await fetch(`${BASE_URL}/api/admin/alerts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'IMD Red Alert Issued',
        message: 'Extreme cloudburst cluster over Kurla-Sion-Chembur corridor. Sluice gates locked at 4.41m high tide.',
        severity: 'red'
      })
    });
    assert(alertRes.status === 200, 'POST /api/admin/alerts successfully broadcasts city emergency alert');

    const getAlert = await fetch(`${BASE_URL}/api/alerts`).then(r => r.json());
    assert(getAlert.title === 'IMD Red Alert Issued', `Active broadcast updated to: "${getAlert.title}"`);

    // Clean up test alert and restore truthful peaceful state
    const { db } = require('./db');
    db.prepare("UPDATE alerts SET active = 0 WHERE severity = 'red'").run();
    db.prepare("UPDATE alerts SET active = 1 WHERE type = 'live_sync'").run();
    db.prepare('DELETE FROM upvotes WHERE incident_id = ?').run(fakeIncidentId);
    db.prepare('DELETE FROM incidents WHERE id = ?').run(fakeIncidentId);
    db.prepare('DELETE FROM banned_users WHERE email = ?').run(testEmail);
    db.prepare('DELETE FROM users WHERE email = ?').run(testEmail);
  }

  console.log('\n================================================================');
  console.log(`📊 TEST SUITE SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');
}

runVerification().catch(err => {
  console.error('Test suite uncaught error:', err);
  process.exit(1);
});
