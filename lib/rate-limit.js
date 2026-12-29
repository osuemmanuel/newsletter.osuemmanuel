'use strict';

/**
 * Simple in-memory sliding-window rate limiter keyed by client identifier.
 * For multi-instance production deployments, place rate limiting at the
 * reverse proxy / CDN edge (e.g., Cloudflare, Vercel Firewall, Upstash Redis).
 */
class RateLimiter {
  constructor({ maxRequests, windowMs }) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.buckets = new Map();
  }

  check(key) {
    const now = Date.now();
    const cutoff = now - this.windowMs;
    const entries = (this.buckets.get(key) || []).filter((ts) => ts > cutoff);

    if (entries.length >= this.maxRequests) {
      const oldest = entries[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.buckets.set(key, entries);
      return { allowed: false, retryAfterSec };
    }

    entries.push(now);
    this.buckets.set(key, entries);
    this._pruneIfNeeded(now);
    return { allowed: true, retryAfterSec: 0 };
  }

  _pruneIfNeeded(now) {
    if (this.buckets.size < 500) return;
    const cutoff = now - this.windowMs;
    for (const [key, timestamps] of this.buckets.entries()) {
      const active = timestamps.filter((ts) => ts > cutoff);
      if (active.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, active);
      }
    }
  }
}

module.exports = RateLimiter;
