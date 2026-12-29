'use strict';

const MAX_EMAIL_LENGTH = 254;
const EMAIL_REGEX = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;

function normalizeEmail(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase();
}

function validateEmail(raw) {
  const email = normalizeEmail(raw);
  if (!email) {
    return { valid: false, email: '', error: 'Please enter your email address.' };
  }
  if (email.length > MAX_EMAIL_LENGTH) {
    return { valid: false, email: '', error: 'That email address is too long. Please double-check it.' };
  }
  if (!EMAIL_REGEX.test(email)) {
    return { valid: false, email: '', error: 'Please enter a valid email address (for example, name@domain.com).' };
  }
  const [localPart, domain] = email.split('@');
  if (!localPart || localPart.length > 64 || !domain || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return { valid: false, email: '', error: 'Please enter a valid email address.' };
  }
  return { valid: true, email, error: null };
}

function sanitizeSource(raw) {
  if (raw === 'hero' || raw === 'closing') return raw;
  return 'unknown';
}

module.exports = {
  normalizeEmail,
  validateEmail,
  sanitizeSource
};
