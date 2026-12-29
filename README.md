# Personal Newsletter Waitlist — Emmanuel.O

A minimalist, accessible, zero-dependency personal newsletter waitlist landing page built with semantic HTML, CSS custom properties, vanilla JavaScript, and a Node.js backend.

## Folder Structure

```text
newsletter/
├── server.js               # Zero-dependency Node.js HTTP server & API
├── lib/
│   ├── config.js           # Environment variable loader & config
│   ├── validation.js       # Server-side email normalization & validation
│   ├── rate-limit.js       # Sliding-window IP rate limiter
│   ├── waitlist-store.js   # Pluggable storage (local demo JSON, Resend, webhook)
│   └── analytics-store.js  # Privacy-safe aggregate event counter (no emails/IPs)
├── public/
│   ├── index.html          # Main landing page
│   ├── privacy.html        # Standalone privacy notice page
│   ├── tokens.css          # Light & dark theme tokens, typography & spacing
│   ├── styles.css          # Editorial layout, components & reduced-motion rules
│   ├── config.js           # SINGLE editable file for author name, bio, topics, preview & FAQ
│   └── app.js              # Theme persistence, topic explorer, preview toggle & waitlist forms
├── templates/
│   ├── welcome-email.html  # Email-client-safe HTML welcome template (kept outside public/)
│   └── welcome-email.txt   # Plain-text companion welcome email
├── .env.example            # Environment variable reference
├── test-smoke.js           # Automated API, security & WCAG contrast verification
└── data/                   # Created at runtime (gitignored); LOCAL DEMO STORAGE ONLY
```

## Quick Start (Local Development)

Requires Node.js 18+ (no `npm install` needed).

```bash
cd newsletter
node server.js
```

Open `http://127.0.0.1:3001` in your browser.

> **Local demo storage notice:** By default (`WAITLIST_PROVIDER=local`), signups are saved to `./data/waitlist.json` and aggregate counts (never email addresses) are saved to `./data/analytics.json`. The UI shows a quiet local demo storage indicator whenever this mode is active. Switch to `resend` or `webhook` before deploying to production.

## Editing Content & Design

1. **Author name, bio, contact email, topics, sample issue & FAQ:** Edit [`public/config.js`](./public/config.js).
   - `author.name` is the single source of truth for the header wordmark, footer wordmark, page `<title>`, and privacy notice.
   - Leave `author.contactEmail`, `author.cadence`, and `author.launchNote` as `""` until confirmed so no unverified claims or dead links appear.
2. **Colors, typography & spacing:** Edit [`public/tokens.css`](./public/tokens.css).
3. **Welcome email template:** Preview [`templates/welcome-email.html`](./templates/welcome-email.html) directly in a browser (it is intentionally kept outside `public/` so unrendered merge tags aren’t served publicly). When wiring up Resend, Kit, or Buttondown, replace `{{AUTHOR_NAME}}`, `{{SITE_URL}}`, and `{{UNSUBSCRIBE_URL}}` with your provider’s merge tags, and pair it with [`templates/welcome-email.txt`](./templates/welcome-email.txt).

## Environment Variables

Copy `.env.example` to `.env` and configure the values you need:

| Variable | Default | Description |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | Bind host (`0.0.0.0` in container/cloud hosting). |
| `PORT` | `3001` | HTTP port. |
| `ALLOWED_ORIGINS` | _(empty)_ | Comma-separated allowed browser origins for `POST /api/*` (e.g., `https://notes.example.com`). |
| `WAITLIST_PROVIDER` | `local` | Storage backend: `local` (demo only), `resend`, or `webhook`. |
| `WAITLIST_DATA_FILE` | `./data/waitlist.json` | JSON file path for local demo storage. |
| `ANALYTICS_ENABLED` | `true` | Enables privacy-safe aggregate event counts (`page_view`, `signup_attempt`, `signup_success`, `signup_duplicate`, `signup_error`). |
| `ANALYTICS_DATA_FILE` | `./data/analytics.json` | JSON file path for local aggregate event counts. |
| `RESEND_API_KEY` | _(empty)_ | Server-only API key when `WAITLIST_PROVIDER=resend`. |
| `RESEND_AUDIENCE_ID` | _(empty)_ | Target Resend Audience ID when `WAITLIST_PROVIDER=resend`. |
| `WAITLIST_WEBHOOK_URL` | _(empty)_ | Endpoint URL when `WAITLIST_PROVIDER=webhook`. |
| `WAITLIST_WEBHOOK_SECRET` | _(empty)_ | Optional Bearer secret sent in `Authorization` header for webhook requests. |
| `RATE_LIMIT_MAX` | `8` | Max signup requests per client IP per window. |
| `RATE_LIMIT_WINDOW_MS` | `600000` | Rate limit window in milliseconds (default 10 minutes). |
| `CONSENT_VERSION` | `v1.0-2026` | Consent notice version recorded with each signup. |

## Verification

Run the automated smoke & contrast test suite:

```bash
node test-smoke.js
```

## Pre-Launch Checklist

- [ ] Replace draft sample writing, biography and contact email in `public/config.js`.
- [ ] Review and update `public/privacy.html` with your live provider and contact details.
- [ ] Set `WAITLIST_PROVIDER=resend` (or `webhook`) with server-only credentials in your host environment.
- [ ] Set `ALLOWED_ORIGINS` to your production HTTPS origin.
- [ ] Verify end-to-end signup, duplicate handling and unsubscribe in production.
- [ ] Confirm the local demo storage banner no longer appears once connected to your live provider.
- [ ] Test light and dark themes on both desktop and mobile viewports.

## Signup confirmation and contact details

After a successful signup, visitors are taken to joined.html.

When the Resend waitlist provider is connected, set NEWSLETTER_FROM to your chosen sender address, such as Emmanuel.O <hello@yourdomain.com>. The sender must be accepted by Resend. The app then requests a welcome email for each newly saved signup using templates/signup-confirmation.html and a plain-text version. Email errors are logged without undoing the signup. Local demo mode does not send email.

Edit author.contactEmail and author.contactWhatsApp in public/config.js to display your public contact details in the footer. Use an international WhatsApp number with country code.

Verify delivery with your own test address after connecting the provider.
