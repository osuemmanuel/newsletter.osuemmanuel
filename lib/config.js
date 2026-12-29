'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Lightweight zero-dependency .env loader.
 * Existing process.env values always take precedence.
 */
function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

loadDotEnv(path.join(ROOT_DIR, '.env'));

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const provider = (process.env.WAITLIST_PROVIDER || 'local').trim().toLowerCase();
const supportedProviders = new Set(['local', 'resend', 'webhook']);
if (!supportedProviders.has(provider)) {
  throw new Error(
    `Unsupported WAITLIST_PROVIDER "${provider}". Expected one of: local, resend, webhook.`
  );
}

const dataFileRaw = process.env.WAITLIST_DATA_FILE || './data/waitlist.json';
const analyticsFileRaw = process.env.ANALYTICS_DATA_FILE || './data/analytics.json';

const config = {
  rootDir: ROOT_DIR,
  publicDir: path.join(ROOT_DIR, 'public'),
  host: process.env.HOST || '127.0.0.1',
  port: parsePositiveInt(process.env.PORT, 3001),
  allowedOrigins: (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  waitlistProvider: provider,
  isLocalDemo: provider === 'local',
  waitlistDataFile: path.resolve(ROOT_DIR, dataFileRaw),
  analyticsEnabled: (process.env.ANALYTICS_ENABLED || 'true').toLowerCase() !== 'false',
  analyticsDataFile: path.resolve(ROOT_DIR, analyticsFileRaw),
  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  resendAudienceId: (process.env.RESEND_AUDIENCE_ID || '').trim(),
  webhookUrl: (process.env.WAITLIST_WEBHOOK_URL || '').trim(),
  webhookSecret: (process.env.WAITLIST_WEBHOOK_SECRET || '').trim(),
  rateLimitMax: parsePositiveInt(process.env.RATE_LIMIT_MAX, 8),
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 10 * 60 * 1000),
  consentVersion: (process.env.CONSENT_VERSION || 'v1.0-2026').trim()
};

module.exports = config;
