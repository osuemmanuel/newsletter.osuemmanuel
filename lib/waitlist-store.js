'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const EMAIL_FIELDS_NEVER_EXPOSED = ['email', 'unsubscribeToken'];

function createUnsubscribeToken() {
  return crypto.randomBytes(24).toString('base64url');
}

async function ensureDir(filePath) {
  await fsp.mkdir(path.dirname(filePath), { recursive: true });
}

async function atomicWriteJson(filePath, data) {
  await ensureDir(filePath);
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  const payload = JSON.stringify(data, null, 2) + '\n';
  await fsp.writeFile(tmpPath, payload, { encoding: 'utf8', mode: 0o600 });
  await fsp.rename(tmpPath, filePath);
}

/**
 * Local JSON file store — clearly labeled as DEMO STORAGE for development.
 * Uses a serialized write queue + atomic rename to avoid race conditions.
 */
class LocalJsonWaitlistStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.provider = 'local';
    this.isLocalDemo = true;
    this._queue = Promise.resolve();
  }

  _runExclusive(task) {
    const next = this._queue.then(task, task);
    this._queue = next.catch(() => {});
    return next;
  }

  async _readAll() {
    try {
      const raw = await fsp.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.subscribers) ? parsed : { version: 1, demoStorage: true, subscribers: [] };
    } catch (err) {
      if (err && err.code === 'ENOENT') {
        return { version: 1, demoStorage: true, subscribers: [] };
      }
      throw err;
    }
  }

  async addSubscriber({ email, consent, consentVersion, source }) {
    return this._runExclusive(async () => {
      const data = await this._readAll();
      const existing = data.subscribers.find((entry) => entry.email === email);

      if (existing) {
        // Keep duplicate handling neutral and idempotent — never create a second record.
        if (existing.status === 'unsubscribed') {
          existing.status = 'subscribed';
          existing.resubscribedAt = new Date().toISOString();
          existing.consent = Boolean(consent);
          existing.consentVersion = consentVersion;
          existing.consentSource = source;
          await atomicWriteJson(this.filePath, data);
          return { status: 'subscribed' };
        }
        return { status: 'exists' };
      }

      const record = {
        id: crypto.randomUUID(),
        email,
        subscribedAt: new Date().toISOString(),
        status: 'subscribed',
        consent: Boolean(consent),
        consentVersion,
        consentSource: source,
        unsubscribeToken: createUnsubscribeToken()
      };

      data.subscribers.push(record);
      await atomicWriteJson(this.filePath, data);
      return { status: 'subscribed' };
    });
  }

  async unsubscribeByToken(token) {
    if (typeof token !== 'string' || token.length < 16) {
      return { status: 'invalid' };
    }
    return this._runExclusive(async () => {
      const data = await this._readAll();
      const match = data.subscribers.find((entry) => {
        if (typeof entry.unsubscribeToken !== 'string') return false;
        const a = Buffer.from(entry.unsubscribeToken);
        const b = Buffer.from(token);
        return a.length === b.length && crypto.timingSafeEqual(a, b);
      });

      if (!match) {
        return { status: 'not_found' };
      }
      if (match.status === 'unsubscribed') {
        return { status: 'unsubscribed' };
      }

      match.status = 'unsubscribed';
      match.unsubscribedAt = new Date().toISOString();
      await atomicWriteJson(this.filePath, data);
      return { status: 'unsubscribed' };
    });
  }
}

/**
 * Resend Audiences adapter (uses Node's native fetch — zero extra packages).
 * Credentials remain strictly on the server via environment variables.
 */
class ResendWaitlistStore {
  constructor({ apiKey, audienceId }) {
    if (!apiKey || !audienceId) {
      throw new Error('RESEND_API_KEY and RESEND_AUDIENCE_ID are required when WAITLIST_PROVIDER=resend.');
    }
    this.apiKey = apiKey;
    this.audienceId = audienceId;
    this.provider = 'resend';
    this.isLocalDemo = false;
  }

  async addSubscriber({ email }) {
    const endpoint = `https://api.resend.com/audiences/${encodeURIComponent(this.audienceId)}/contacts`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        unsubscribed: false
      })
    });

    if (response.ok) {
      return { status: 'subscribed' };
    }

    const bodyText = await response.text().catch(() => '');
    if (response.status === 409 || /already exists/i.test(bodyText)) {
      return { status: 'exists' };
    }

    throw new Error(`Resend API returned HTTP ${response.status}`);
  }

  async unsubscribeByToken() {
    // Provider-managed unsubscribe links are embedded in Resend broadcasts.
    return { status: 'provider_managed' };
  }
}

/**
 * Generic authenticated webhook adapter for connecting to Kit, Buttondown,
 * Mailchimp proxies, Zapier, Make, or a custom database service.
 */
class WebhookWaitlistStore {
  constructor({ webhookUrl, webhookSecret }) {
    if (!webhookUrl) {
      throw new Error('WAITLIST_WEBHOOK_URL is required when WAITLIST_PROVIDER=webhook.');
    }
    this.webhookUrl = webhookUrl;
    this.webhookSecret = webhookSecret;
    this.provider = 'webhook';
    this.isLocalDemo = false;
  }

  async addSubscriber({ email, consent, consentVersion, source }) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.webhookSecret) {
      headers.Authorization = `Bearer ${this.webhookSecret}`;
    }

    const response = await fetch(this.webhookUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email,
        subscribedAt: new Date().toISOString(),
        status: 'subscribed',
        consent: Boolean(consent),
        consentVersion,
        consentSource: source
      })
    });

    if (response.status === 409) {
      return { status: 'exists' };
    }
    if (!response.ok) {
      throw new Error(`Waitlist webhook returned HTTP ${response.status}`);
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (payload && payload.status === 'exists') {
      return { status: 'exists' };
    }
    return { status: 'subscribed' };
  }

  async unsubscribeByToken() {
    return { status: 'provider_managed' };
  }
}

function createWaitlistStore(config) {
  if (config.waitlistProvider === 'resend') {
    return new ResendWaitlistStore({
      apiKey: config.resendApiKey,
      audienceId: config.resendAudienceId
    });
  }
  if (config.waitlistProvider === 'webhook') {
    return new WebhookWaitlistStore({
      webhookUrl: config.webhookUrl,
      webhookSecret: config.webhookSecret
    });
  }
  return new LocalJsonWaitlistStore(config.waitlistDataFile);
}

module.exports = {
  createWaitlistStore,
  EMAIL_FIELDS_NEVER_EXPOSED
};
