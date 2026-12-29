'use strict';

const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'templates', 'signup-confirmation.html'), 'utf8');
const text = "Hi there,\n\nYou're on the list. Thanks for joining. I'll send you a note when there's something worth sharing.\n\nTalk soon,\nEmmanuel.O";

async function sendSignupConfirmation({ apiKey, from, email }) {
  if (!apiKey || !from) return { status: 'not_configured' };
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [email], subject: "You're on the list — Emmanuel.O", html, text }),
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Welcome email returned HTTP ' + response.status);
  return { status: 'accepted' };
}

module.exports = { sendSignupConfirmation };