'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const config = require('./lib/config');
const RateLimiter = require('./lib/rate-limit');
const { validateEmail, sanitizeSource } = require('./lib/validation');
const { createWaitlistStore } = require('./lib/waitlist-store');
const { sendSignupConfirmation } = require('./lib/signup-confirmation');
const { AnalyticsStore, ALLOWED_EVENTS } = require('./lib/analytics-store');

const waitlistStore = createWaitlistStore(config);
const analyticsStore = new AnalyticsStore({
  enabled: config.analyticsEnabled,
  filePath: config.analyticsDataFile
});
const rateLimiter = new RateLimiter({
  maxRequests: config.rateLimitMax,
  windowMs: config.rateLimitWindowMs
});

const MAX_BODY_BYTES = 4096;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2'
};

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'"
    ].join('; ')
  );
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function getClientKey(req) {
  // Trust X-Forwarded-For only when behind a configured reverse proxy in production.
  const remote = req.socket && req.socket.remoteAddress ? req.socket.remoteAddress : 'unknown';
  return remote;
}

function isOriginAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // Non-browser clients / same-origin fetch without Origin header
  const normalizedOrigin = origin.replace(/\/+$/, '');
  if (config.allowedOrigins.length > 0) {
    return config.allowedOrigins.includes(normalizedOrigin);
  }
  const host = req.headers.host;
  if (!host) return false;
  return (
    normalizedOrigin === `http://${host}` ||
    normalizedOrigin === `https://${host}`
  );
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const contentType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (contentType !== 'application/json') {
      reject(Object.assign(new Error('Expected application/json request body.'), { statusCode: 415 }));
      return;
    }

    let total = 0;
    const chunks = [];

    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        req.destroy();
        reject(Object.assign(new Error('Request body is too large.'), { statusCode: 413 }));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (total === 0) {
        reject(Object.assign(new Error('Empty request body.'), { statusCode: 400 }));
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Expected JSON object.');
        }
        resolve(parsed);
      } catch {
        reject(Object.assign(new Error('Invalid JSON payload.'), { statusCode: 400 }));
      }
    });

    req.on('error', (err) => reject(err));
  });
}

async function handleWaitlistSignup(req, res) {
  if (!isOriginAllowed(req)) {
    sendJson(res, 403, { error: 'Request origin is not permitted.' });
    return;
  }

  const limit = rateLimiter.check(getClientKey(req));
  if (!limit.allowed) {
    sendJson(
      res,
      429,
      { error: 'Too many signup attempts. Please wait a few minutes and try again.' },
      { 'Retry-After': String(limit.retryAfterSec) }
    );
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message || 'Invalid request.' });
    return;
  }

  // Honeypot spam trap: real visitors never fill the hidden "website" field.
  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    sendJson(res, 200, {
      status: 'subscribed',
      message: 'You’re on the waitlist. Watch your inbox for the first issue.'
    });
    return;
  }

  const validation = validateEmail(body.email);
  if (!validation.valid) {
    await analyticsStore.record('signup_error');
    sendJson(res, 400, { error: validation.error });
    return;
  }

  const source = sanitizeSource(body.source);

  try {
    const result = await waitlistStore.addSubscriber({
      email: validation.email,
      consent: true,
      consentVersion: config.consentVersion,
      source
    });

    if (result.status === 'exists') {
      await analyticsStore.record('signup_duplicate');
      sendJson(res, 200, {
        status: 'exists',
        message: 'You’re already on the waitlist — no need to sign up again.'
      });
      return;
    }

    if (waitlistStore.provider === 'resend') {
      try {
        await sendSignupConfirmation({
          apiKey: config.resendApiKey,
          from: process.env.NEWSLETTER_FROM,
          email: validation.email
        });
      } catch (error) {
        console.error('[welcome] Signup saved; confirmation email could not be sent:', error.message);
      }
    }
    await analyticsStore.record('signup_success');
    sendJson(res, 201, {
      status: 'subscribed',
      message: 'You’re on the waitlist. Thanks for joining — the first issue will arrive once it’s ready.'
    });
  } catch (err) {
    console.error('[waitlist] Signup persistence error:', err.message);
    await analyticsStore.record('signup_error');
    sendJson(res, 502, {
      error: 'We couldn’t save your signup right now. Please try again in a moment.'
    });
  }
}

async function handleUnsubscribe(req, res) {
  if (!isOriginAllowed(req)) {
    sendJson(res, 403, { error: 'Request origin is not permitted.' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    sendJson(res, err.statusCode || 400, { error: err.message || 'Invalid request.' });
    return;
  }

  try {
    const result = await waitlistStore.unsubscribeByToken(body.token);
    if (result.status === 'unsubscribed') {
      sendJson(res, 200, { status: 'unsubscribed', message: 'You have been unsubscribed.' });
      return;
    }
    if (result.status === 'provider_managed') {
      sendJson(res, 200, {
        status: 'provider_managed',
        message: 'Please use the unsubscribe link at the bottom of any newsletter email.'
      });
      return;
    }
    sendJson(res, 404, { error: 'That unsubscribe link is invalid or has already expired.' });
  } catch (err) {
    console.error('[waitlist] Unsubscribe error:', err.message);
    sendJson(res, 500, { error: 'Unable to process your request right now.' });
  }
}

async function handleAnalyticsEvent(req, res) {
  if (!isOriginAllowed(req)) {
    res.writeHead(204);
    res.end();
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: 'Invalid event payload.' });
    return;
  }

  const eventName = typeof body.event === 'string' ? body.event : '';
  if (!ALLOWED_EVENTS.has(eventName)) {
    sendJson(res, 400, { error: 'Unsupported event type.' });
    return;
  }

  await analyticsStore.record(eventName);
  res.writeHead(204);
  res.end();
}

function serveStaticFile(reqPath, res) {
  let decoded;
  try {
    decoded = decodeURIComponent(reqPath);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  let relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  if (relative === 'privacy' || relative === 'privacy/') {
    relative = 'privacy.html';
  }

  const resolved = path.resolve(config.publicDir, relative);
  if (!resolved.startsWith(config.publicDir + path.sep) && resolved !== config.publicDir) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('403 Forbidden');
    return;
  }

  fs.stat(resolved, (err, stats) => {
    if (err || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHtml = ext === '.html';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isHtml ? 'no-cache' : 'public, max-age=300'
    });

    const stream = fs.createReadStream(resolved);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('500 Internal Server Error');
    });
    stream.pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  setSecurityHeaders(res);

  let pathname = '/';
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    pathname = parsedUrl.pathname;
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('400 Bad Request');
    return;
  }

  // Public runtime info only — never exposes credentials or subscriber records.
  if (pathname === '/api/config') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'GET' });
      return;
    }
    sendJson(res, 200, {
      storageMode: waitlistStore.isLocalDemo ? 'local-demo' : 'provider',
      provider: waitlistStore.provider,
      analyticsEnabled: config.analyticsEnabled,
      consentVersion: config.consentVersion
    });
    return;
  }

  if (pathname === '/api/waitlist') {
    if (req.method !== 'POST') {
      // Never expose subscriber records publicly on GET or other verbs.
      sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'POST' });
      return;
    }
    await handleWaitlistSignup(req, res);
    return;
  }

  if (pathname === '/api/unsubscribe') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'POST' });
      return;
    }
    await handleUnsubscribe(req, res);
    return;
  }

  if (pathname === '/api/events') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed.' }, { Allow: 'POST' });
      return;
    }
    await handleAnalyticsEvent(req, res);
    return;
  }

  // Block any other /api/* route explicitly.
  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'Not found.' });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end('405 Method Not Allowed');
    return;
  }

  serveStaticFile(pathname, res);
});

if (require.main === module) {
  server.listen(config.port, config.host, () => {
    const modeLabel = waitlistStore.isLocalDemo
      ? 'LOCAL DEMO STORAGE (./data/waitlist.json)'
      : `PRODUCTION PROVIDER (${waitlistStore.provider})`;
    console.log(`Newsletter waitlist server running at http://${config.host}:${config.port}`);
    console.log(`Waitlist storage mode: ${modeLabel}`);
  });
}

module.exports = { server, config };
