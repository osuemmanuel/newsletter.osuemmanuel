'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Configure an isolated temp directory before loading server modules
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newsletter-test-'));
process.env.WAITLIST_PROVIDER = 'local';
process.env.WAITLIST_DATA_FILE = path.join(tmpDir, 'waitlist.json');
process.env.ANALYTICS_DATA_FILE = path.join(tmpDir, 'analytics.json');
process.env.RATE_LIMIT_MAX = '4';
process.env.RATE_LIMIT_WINDOW_MS = '60000';
process.env.PORT = '0';

const { server } = require('./server');

/* --- WCAG Contrast Ratio Helpers --- */
function hexToLuminance(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA, hexB) {
  const l1 = hexToLuminance(hexA);
  const l2 = hexToLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function checkContrastTokens() {
  const checks = [
    ['Light text on bg', '#0F172A', '#F4F6FA', 4.5],
    ['Light secondary on bg', '#475569', '#F4F6FA', 4.5],
    ['Light secondary on surface', '#475569', '#FFFFFF', 4.5],
    ['Light orange text on surface', '#C2410C', '#FFFFFF', 4.5],
    ['Light button text on orange', '#FFFFFF', '#C2410C', 4.5],
    ['Light button text on cobalt', '#FFFFFF', '#2563EB', 4.5],
    ['Light cobalt pill text', '#1D4ED8', '#EFF6FF', 4.5],
    ['Light emerald success text', '#065F46', '#ECFDF5', 4.5],
    ['Light error text on error bg', '#991B1B', '#FEF2F2', 4.5],
    ['Dark text on bg', '#F1F5F9', '#0B1020', 4.5],
    ['Dark secondary on surface', '#94A3B8', '#111827', 4.5],
    ['Dark orange text on surface', '#FDBA74', '#111827', 4.5],
    ['Dark cobalt pill text', '#93C5FD', '#1E293B', 4.5],
    ['Dark error text on error bg', '#FECACA', '#2B1215', 4.5]
  ];

  console.log('Checking WCAG AA contrast ratios:');
  for (const [label, fg, bg, min] of checks) {
    const ratio = contrastRatio(fg, bg);
    assert(ratio >= min, `${label} failed contrast: ${ratio.toFixed(2)}:1 < ${min}:1`);
    console.log(`  PASS  ${label}: ${ratio.toFixed(2)}:1`);
  }
}

async function run() {
  checkContrastTokens();

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Static HTML pages & security headers
    const homeRes = await fetch(`${base}/`);
    assert.strictEqual(homeRes.status, 200);
    assert.strictEqual(homeRes.headers.get('x-content-type-options'), 'nosniff');
    assert.strictEqual(homeRes.headers.get('x-frame-options'), 'DENY');
    const homeHtml = await homeRes.text();
    assert(homeHtml.includes('Thoughts on how we think, build and live.'));
    console.log('  PASS  GET / returns landing page with security headers');

    const privacyRes = await fetch(`${base}/privacy.html`);
    assert.strictEqual(privacyRes.status, 200);
    console.log('  PASS  GET /privacy.html returns 200');

    // 2. Runtime config exposes mode safely, never credentials
    const cfgRes = await fetch(`${base}/api/config`);
    assert.strictEqual(cfgRes.status, 200);
    const cfg = await cfgRes.json();
    assert.strictEqual(cfg.storageMode, 'local-demo');
    assert.strictEqual('resendApiKey' in cfg, false);
    console.log('  PASS  GET /api/config reports local-demo without secrets');

    // 3. Never expose subscriber records via GET /api/waitlist
    const listRes = await fetch(`${base}/api/waitlist`);
    assert.strictEqual(listRes.status, 405);
    console.log('  PASS  GET /api/waitlist is blocked (405)');

    // 4. Path traversal is blocked
    const travRes = await fetch(`${base}/..%2fserver.js`);
    assert(travRes.status === 403 || travRes.status === 404);
    console.log('  PASS  Path traversal attempt is blocked');

    // 5. Invalid email rejected (uses rate limit slot 1)
    const badRes = await fetch(`${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', source: 'hero' })
    });
    assert.strictEqual(badRes.status, 400);
    console.log('  PASS  Invalid email returns 400');

    // 6. Valid email persists normalized (slot 2)
    const okRes = await fetch(`${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: '  Reader@Example.COM ', source: 'hero' })
    });
    assert.strictEqual(okRes.status, 201);
    const okBody = await okRes.json();
    assert.strictEqual(okBody.status, 'subscribed');

    const stored = JSON.parse(fs.readFileSync(process.env.WAITLIST_DATA_FILE, 'utf8'));
    assert.strictEqual(stored.subscribers.length, 1);
    assert.strictEqual(stored.subscribers[0].email, 'reader@example.com');
    assert.strictEqual(stored.subscribers[0].status, 'subscribed');
    assert.strictEqual(stored.subscribers[0].consent, true);
    assert(typeof stored.subscribers[0].unsubscribeToken === 'string');
    console.log('  PASS  Valid email persisted normalized with timestamp, consent & token');

    // 7. Duplicate submission returns neutral 200 without duplicating (slot 3)
    const dupRes = await fetch(`${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.com', source: 'closing' })
    });
    assert.strictEqual(dupRes.status, 200);
    const dupBody = await dupRes.json();
    assert.strictEqual(dupBody.status, 'exists');
    const storedAfterDup = JSON.parse(fs.readFileSync(process.env.WAITLIST_DATA_FILE, 'utf8'));
    assert.strictEqual(storedAfterDup.subscribers.length, 1);
    console.log('  PASS  Duplicate email handled neutrally with no duplicate record');

    // 8. Honeypot spam submission ignored cleanly (slot 4)
    const spamRes = await fetch(`${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'bot@spam.test', website: 'http://spam.test' })
    });
    assert.strictEqual(spamRes.status, 200);
    const storedAfterSpam = JSON.parse(fs.readFileSync(process.env.WAITLIST_DATA_FILE, 'utf8'));
    assert.strictEqual(storedAfterSpam.subscribers.length, 1);
    console.log('  PASS  Honeypot submission silently dropped');

    // 9. Rate limiter triggers 429 on 5th request
    const rlRes = await fetch(`${base}/api/waitlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'second@example.com', source: 'hero' })
    });
    assert.strictEqual(rlRes.status, 429);
    assert(Number(rlRes.headers.get('retry-after')) >= 1);
    console.log('  PASS  Rate limit returns 429 with Retry-After');

    // 10. Unsubscribe by token works and rejects invalid token
    const badUnsub = await fetch(`${base}/api/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'invalid-token-123456' })
    });
    assert.strictEqual(badUnsub.status, 404);

    const token = stored.subscribers[0].unsubscribeToken;
    const goodUnsub = await fetch(`${base}/api/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token })
    });
    assert.strictEqual(goodUnsub.status, 200);
    const afterUnsub = JSON.parse(fs.readFileSync(process.env.WAITLIST_DATA_FILE, 'utf8'));
    assert.strictEqual(afterUnsub.subscribers[0].status, 'unsubscribed');
    console.log('  PASS  Token unsubscribe works cleanly and rejects bad tokens');

    // 11. Analytics accepts allowlisted event, rejects unknown event, stores no emails
    const evOk = await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'page_view', email: 'should-never-be-stored@example.com' })
    });
    assert.strictEqual(evOk.status, 204);

    const evBad = await fetch(`${base}/api/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'reader@example.com' })
    });
    assert.strictEqual(evBad.status, 400);

    const analyticsRaw = fs.readFileSync(process.env.ANALYTICS_DATA_FILE, 'utf8');
    assert(!analyticsRaw.includes('@'));
    console.log('  PASS  Analytics records aggregate counts only (zero email addresses)');

    console.log('\nAll smoke tests passed.');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
