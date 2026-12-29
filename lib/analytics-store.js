'use strict';

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');

const ALLOWED_EVENTS = new Set([
  'page_view',
  'signup_attempt',
  'signup_success',
  'signup_duplicate',
  'signup_error'
]);

/**
 * Privacy-safe aggregate event counter.
 * Strictly stores only integer counts by date and allowlisted event name.
 * Never accepts, logs, or stores email addresses, names, or IP addresses.
 */
class AnalyticsStore {
  constructor({ enabled, filePath }) {
    this.enabled = enabled;
    this.filePath = filePath;
    this._queue = Promise.resolve();
  }

  record(eventName) {
    if (!this.enabled || !ALLOWED_EVENTS.has(eventName)) {
      return Promise.resolve(false);
    }

    const next = this._queue.then(() => this._increment(eventName));
    this._queue = next.catch(() => {});
    return next;
  }

  async _increment(eventName) {
    const day = new Date().toISOString().slice(0, 10);
    let data = { version: 1, demoAnalytics: true, totals: {}, daily: {} };
    try {
      const raw = await fsp.readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        data = {
          version: 1,
          demoAnalytics: true,
          totals: parsed.totals && typeof parsed.totals === 'object' ? parsed.totals : {},
          daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : {}
        };
      }
    } catch (err) {
      if (!err || err.code !== 'ENOENT') {
        return false;
      }
    }

    data.totals[eventName] = (data.totals[eventName] || 0) + 1;
    if (!data.daily[day] || typeof data.daily[day] !== 'object') {
      data.daily[day] = {};
    }
    data.daily[day][eventName] = (data.daily[day][eventName] || 0) + 1;

    await fsp.mkdir(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    await fsp.writeFile(tmpPath, JSON.stringify(data, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
    await fsp.rename(tmpPath, this.filePath);
    return true;
  }
}

module.exports = {
  AnalyticsStore,
  ALLOWED_EVENTS
};
