/* ==========================================================================
   Personal Newsletter Waitlist — Client Interactions
   - Theme toggle with system preference default & local persistence
   - Editable content hydration from config.js
   - Keyboard-accessible Topic Explorer with numbered chapters & poster art
   - Expandable inline Sample Issue preview (reduced-motion safe)
   - Validated waitlist signup with honest confirmation card & reset
   - Privacy-safe analytics hook (never transmits email addresses)
   ========================================================================== */

(function () {
  'use strict';

  const CONFIG = window.NEWSLETTER_CONFIG;
  if (!CONFIG) return;

  const THEME_STORAGE_KEY = 'newsletter-theme';
  const EMAIL_REGEX = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/;
  const ALLOWED_ANALYTICS_EVENTS = new Set([
    'page_view',
    'signup_attempt',
    'signup_success',
    'signup_duplicate',
    'signup_error'
  ]);

  const prefersReducedMotion = () =>
    Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ------------------------------------------------------------------------
     Privacy-safe analytics (strict allowlist — never accepts emails/PII)
     ------------------------------------------------------------------------ */
  function shouldTrack() {
    if (!CONFIG.analytics || CONFIG.analytics.respectDoNotTrack === false) {
      return true;
    }
    const dnt = navigator.doNotTrack || window.doNotTrack || navigator.msDoNotTrack;
    return dnt !== '1' && dnt !== 'yes';
  }

  function trackEvent(eventName) {
    if (!ALLOWED_ANALYTICS_EVENTS.has(eventName) || !shouldTrack()) return;

    if (typeof window.onNewsletterEvent === 'function') {
      try {
        window.onNewsletterEvent(eventName);
      } catch {
        /* ignore analytics errors */
      }
    }

    try {
      fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: eventName }),
        keepalive: true
      }).catch(() => {});
    } catch {
      /* ignore network failures for non-critical telemetry */
    }
  }

  /* ------------------------------------------------------------------------
     Theme persistence (defaults to system preference)
     ------------------------------------------------------------------------ */
  function initTheme() {
    const toggleBtn = document.getElementById('theme-toggle');
    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    const mediaQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function getStoredTheme() {
      try {
        const value = localStorage.getItem(THEME_STORAGE_KEY);
        return value === 'light' || value === 'dark' ? value : null;
      } catch {
        return null;
      }
    }

    function applyTheme(theme) {
      document.documentElement.setAttribute('data-theme', theme);
      if (themeColorMeta) {
        themeColorMeta.setAttribute('content', theme === 'dark' ? '#111110' : '#FAF9F7');
      }
      if (toggleBtn) {
        const isDark = theme === 'dark';
        toggleBtn.setAttribute('aria-pressed', String(isDark));
        toggleBtn.setAttribute('aria-label', isDark ? 'Switch to light theme' : 'Switch to dark theme');
      }
    }

    const initialTheme =
      getStoredTheme() ||
      (mediaQuery && mediaQuery.matches ? 'dark' : 'light');
    applyTheme(initialTheme);

    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        const next = current === 'dark' ? 'light' : 'dark';
        try {
          localStorage.setItem(THEME_STORAGE_KEY, next);
        } catch {
          /* ignore storage errors */
        }
        applyTheme(next);
      });
    }

    if (mediaQuery) {
      const handleSystemChange = (event) => {
        if (!getStoredTheme()) {
          applyTheme(event.matches ? 'dark' : 'light');
        }
      };
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleSystemChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleSystemChange);
      }
    }
  }

  /* ------------------------------------------------------------------------
     Hydrate editable copy from config.js
     ------------------------------------------------------------------------ */
  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && typeof value === 'string') {
      el.textContent = value;
    }
  }

  function hydrateContent() {
    const { author, hero, faq, closing } = CONFIG;

    document.title = `${author.name} — Personal Newsletter`;
    document.querySelectorAll('[data-author-name]').forEach((el) => {
      el.textContent = author.name;
    });

    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && hero.copy) {
      metaDesc.setAttribute('content', hero.copy);
    }

    setText('hero-eyebrow', hero.eyebrow);
    const headlineEl = document.getElementById('hero-headline');
    if (headlineEl && hero.headline) {
      const clean = hero.headline.replace(/\.$/, '');
      const words = clean.split(' ');
      const ending = words.length > 1 ? words.splice(-1).join(' ') : '';
      headlineEl.textContent = words.join(' ') + (ending ? ' ' : '');
      if (ending) {
        const emphasis = document.createElement('em');
        emphasis.textContent = ending + '.';
        headlineEl.appendChild(emphasis);
      }
      const dot = document.createElement('span');
      dot.className = 'title-dot';
      dot.textContent = '.';
      if (!ending) headlineEl.appendChild(dot);
    }

    setText('hero-copy', hero.copy);
    setText('hero-email-label', hero.emailLabel);
    setText('hero-privacy-note', hero.privacyNote);

    const heroEmailInput = document.getElementById('hero-email');
    if (heroEmailInput && hero.emailPlaceholder) {
      heroEmailInput.setAttribute('placeholder', hero.emailPlaceholder);
    }

    const headerJoinBtn = document.getElementById('header-join-btn');
    if (headerJoinBtn && hero.buttonLabel) {
      headerJoinBtn.textContent = hero.buttonLabel;
    }

    document.querySelectorAll('[data-submit-btn]').forEach((btn) => {
      if (btn.closest('#hero-waitlist-form') && hero.buttonLabel) {
        btn.textContent = hero.buttonLabel;
      } else if (btn.closest('#closing-waitlist-form') && closing.buttonLabel) {
        btn.textContent = closing.buttonLabel;
      }
    });

    // Author section
    setText('author-heading', author.introHeading);
    const bioContainer = document.getElementById('author-bio');
    if (bioContainer && Array.isArray(author.introParagraphs)) {
      bioContainer.innerHTML = '';
      author.introParagraphs.forEach((paragraph) => {
        const p = document.createElement('p');
        p.textContent = paragraph;
        bioContainer.appendChild(p);
      });
    }

    const authorMeta = document.getElementById('author-meta');
    if (authorMeta) {
      const parts = [author.cadence, author.launchNote].filter((val) => typeof val === 'string' && val.trim());
      authorMeta.textContent = parts.join(' · ');
    }

    // FAQ section
    const faqList = document.getElementById('faq-list');
    if (faqList && Array.isArray(faq.items)) {
      faqList.innerHTML = '';
      faq.items.forEach((item) => {
        const details = document.createElement('details');
        details.className = 'faq-item';

        const summary = document.createElement('summary');
        summary.className = 'faq-trigger';

        const qSpan = document.createElement('span');
        qSpan.textContent = item.question;

        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'faq-plus');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        const path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', 'M12 5v14M5 12h14');
        svg.appendChild(path);

        summary.appendChild(qSpan);
        summary.appendChild(svg);

        const answer = document.createElement('p');
        answer.className = 'faq-answer';
        answer.textContent = item.answer;

        details.appendChild(summary);
        details.appendChild(answer);
        faqList.appendChild(details);
      });
    }

    const whatsappLink = document.getElementById('footer-whatsapp-link');
    const whatsappNumber = String(author.contactWhatsApp || '').replace(/\D/g, '');
    if (whatsappLink && whatsappNumber) {
      whatsappLink.href = 'https://wa.me/' + whatsappNumber;
      whatsappLink.hidden = false;
    }
    // Closing invitation
    const closingEl = document.getElementById('closing-heading');
    if (closingEl && closing.heading) {
      const words = closing.heading.replace(/\.$/, '').split(' ');
      if (words.length >= 2) {
        const tail = words.splice(-2).join(' ') + '.';
        closingEl.textContent = words.join(' ') + ' ';
        const em = document.createElement('em');
        em.textContent = tail;
        closingEl.appendChild(em);
      } else {
        closingEl.textContent = closing.heading;
      }
    }
    setText('closing-copy', closing.copy);
    setText('closing-privacy-note', closing.privacyNote);

    // Contact link only shown when configured
    const contactLink = document.getElementById('footer-contact-link');
    if (contactLink && author.contactEmail && author.contactEmail.trim()) {
      contactLink.href = `mailto:${author.contactEmail.trim()}`;
      contactLink.textContent = author.contactEmail.trim();
      contactLink.hidden = false;
    }
  }

  /* ------------------------------------------------------------------------
     Header navigation -> wordmark top, Join waitlist focus hero email
     ------------------------------------------------------------------------ */
  function initHeaderNav() {
    const wordmark = document.getElementById('header-wordmark');
    const joinBtn = document.getElementById('header-join-btn');
    const heroEmail = document.getElementById('hero-email');

    if (wordmark) {
      wordmark.addEventListener('click', (event) => {
        event.preventDefault();
        window.scrollTo({
          top: 0,
          behavior: prefersReducedMotion() ? 'auto' : 'smooth'
        });
      });
    }

    if (joinBtn && heroEmail) {
      joinBtn.addEventListener('click', () => {
        heroEmail.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
          block: 'center'
        });
        window.setTimeout(() => {
          heroEmail.focus({ preventScroll: true });
        }, prefersReducedMotion() ? 0 : 280);
      });
    }
  }

  /* ------------------------------------------------------------------------
     Explore Themes — Numbered Chapters + Poster Art (blend: Visority + TDK)
     ------------------------------------------------------------------------ */
  const POSTER_THEMES = [
    { bg: 'var(--accent-peach)',      glyph: '↗' },  // Finance
    { bg: 'var(--accent-lavender)',   glyph: '◎' },  // Human behavior
    { bg: 'var(--accent-mint)',       glyph: '✳' },  // Psychology
    { bg: 'var(--accent-butter)',     glyph: '◇' },  // Design
    { bg: 'var(--accent-periwinkle)', glyph: '{ }' }, // Technology
    { bg: 'var(--accent-peach)',      glyph: '↑' },  // Business
    { bg: 'var(--accent-mint)',       glyph: '→' },  // Personal development
    { bg: 'var(--accent-lavender)',   glyph: '✦' }   // Faith
  ];

  function initTopicExplorer() {
    const tablist = document.getElementById('topic-tablist');
    const panel = document.getElementById('topic-panel');
    const contentWrap = document.getElementById('insight-content');
    const posterArt = document.getElementById('poster-art');
    const topics = Array.isArray(CONFIG.topics) ? CONFIG.topics : [];

    if (!tablist || !panel || !contentWrap || topics.length === 0) return;

    let activeIndex = 0;
    let swapTimer = null;

    function padIndex(i) {
      return String(i + 1).padStart(2, '0');
    }

    function renderInsight(topic, idx) {
      const numStr = padIndex(idx);
      const totalStr = String(topics.length).padStart(2, '0');

      setText('insight-number', numStr);
      setText('insight-category', topic.label.toUpperCase());
      setText('insight-badge', topic.badge || 'Preview draft');
      setText('insight-title', topic.title);
      setText('insight-excerpt', topic.excerpt);
      setText('insight-prompt', topic.prompt || '');

      const overlapsEl = document.getElementById('insight-overlaps');
      if (overlapsEl) {
        if (Array.isArray(topic.overlaps) && topic.overlaps.length > 0) {
          overlapsEl.textContent = `ALSO TOUCHES: ${topic.overlaps.join(' · ').toUpperCase()}`;
          overlapsEl.hidden = false;
        } else {
          overlapsEl.textContent = '';
          overlapsEl.hidden = true;
        }
      }

      if (posterArt) {
        const theme = POSTER_THEMES[idx % POSTER_THEMES.length];
        posterArt.style.setProperty('--poster-bg', theme.bg);
        setText('poster-top', `CHAPTER ${numStr} / ${totalStr}`);
        setText('poster-glyph', theme.glyph);
        setText('poster-bottom', topic.label);
      }
    }

    function selectTopic(index, { focusTab = false, animate = true } = {}) {
      const nextIndex = (index + topics.length) % topics.length;
      const buttons = Array.from(tablist.querySelectorAll('[role="tab"]'));
      const topic = topics[nextIndex];
      activeIndex = nextIndex;

      buttons.forEach((btn, idx) => {
        const isSelected = idx === nextIndex;
        btn.setAttribute('aria-selected', String(isSelected));
        btn.setAttribute('tabindex', isSelected ? '0' : '-1');
      });

      panel.setAttribute('aria-labelledby', `topic-tab-${topic.id}`);
      if (focusTab && buttons[nextIndex]) {
        buttons[nextIndex].focus();
      }

      if (swapTimer) {
        window.clearTimeout(swapTimer);
        swapTimer = null;
      }

      if (!animate || prefersReducedMotion()) {
        contentWrap.classList.remove('is-updating');
        renderInsight(topic, nextIndex);
        return;
      }

      contentWrap.classList.add('is-updating');
      swapTimer = window.setTimeout(() => {
        renderInsight(topic, nextIndex);
        contentWrap.classList.remove('is-updating');
      }, 115);
    }

    tablist.innerHTML = '';
    topics.forEach((topic, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'topic-chip';
      button.id = `topic-tab-${topic.id}`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', 'topic-panel');
      button.setAttribute('aria-selected', String(index === 0));
      button.setAttribute('tabindex', index === 0 ? '0' : '-1');

      const idxSpan = document.createElement('span');
      idxSpan.className = 'topic-chip-idx';
      idxSpan.textContent = padIndex(index);

      const labelSpan = document.createElement('span');
      labelSpan.textContent = topic.label;

      button.appendChild(idxSpan);
      button.appendChild(labelSpan);

      button.addEventListener('click', () => {
        if (index !== activeIndex) {
          selectTopic(index);
        }
      });

      button.addEventListener('keydown', (event) => {
        let target = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          target = index + 1;
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          target = index - 1;
        } else if (event.key === 'Home') {
          target = 0;
        } else if (event.key === 'End') {
          target = topics.length - 1;
        }
        if (target !== null) {
          event.preventDefault();
          selectTopic(target, { focusTab: true });
        }
      });

      tablist.appendChild(button);
    });

    selectTopic(0, { animate: false });
  }

  /* ------------------------------------------------------------------------
     Sample Newsletter Preview (expand/collapse inline)
     ------------------------------------------------------------------------ */
  function initSamplePreview() {
    const issue = CONFIG.sampleIssue;
    const toggleBtn = document.getElementById('issue-toggle-btn');
    const toggleLabel = document.getElementById('issue-toggle-label');
    const fullContent = document.getElementById('issue-full-content');
    const bodyEl = document.getElementById('issue-body');

    if (!issue || !toggleBtn || !fullContent || !bodyEl) return;

    setText('issue-topic', issue.topicLabel);
    setText('issue-label', 'issue-00.preview');
    setText('issue-read-time', issue.readTime);
    setText('issue-title', issue.title);
    setText('issue-excerpt', issue.excerpt);

    bodyEl.innerHTML = '';
    if (Array.isArray(issue.paragraphs)) {
      issue.paragraphs.forEach((paragraph) => {
        const p = document.createElement('p');
        p.textContent = paragraph;
        bodyEl.appendChild(p);
      });
    }
    if (issue.closingNote) {
      const note = document.createElement('p');
      note.className = 'issue-draft-note';
      note.textContent = issue.closingNote;
      bodyEl.appendChild(note);
    }

    toggleBtn.addEventListener('click', () => {
      const willOpen = toggleBtn.getAttribute('aria-expanded') !== 'true';
      toggleBtn.setAttribute('aria-expanded', String(willOpen));
      fullContent.classList.toggle('is-open', willOpen);
      fullContent.setAttribute('aria-hidden', String(!willOpen));
      if (toggleLabel) {
        toggleLabel.textContent = willOpen ? 'Collapse preview' : 'Read preview';
      }
    });
  }

  /* ------------------------------------------------------------------------
     Waitlist Forms (validation, loading, confirmation & neutral duplicate)
     ------------------------------------------------------------------------ */
  function validateEmailClient(raw) {
    const email = (raw || '').trim().toLowerCase();
    if (!email) {
      return { valid: false, email: '', error: 'Please enter your email address.' };
    }
    if (email.length > 254 || !EMAIL_REGEX.test(email)) {
      return { valid: false, email: '', error: 'Please enter a valid email address (for example, name@domain.com).' };
    }
    return { valid: true, email, error: null };
  }

  function setStatus(statusEl, kind, message) {
    const isDark = statusEl.classList.contains('form-status--dark');
    statusEl.className = isDark ? 'form-status form-status--dark' : 'form-status';
    statusEl.innerHTML = '';
    if (message) {
      statusEl.classList.add(`form-status--${kind}`);
      statusEl.textContent = message;
    }
  }

  function createStatusIcon(isDuplicate) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', isDuplicate ? 'M12 8v4m0 4h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z' : 'm5 12.5 4.2 4.2L19 7');
    svg.appendChild(path);
    return svg;
  }

  function setConfirmationCard(statusEl, { isDuplicate, title, message, email, onReset }) {
    const isDark = statusEl.classList.contains('form-status--dark');
    statusEl.className = [
      'form-status',
      isDark ? 'form-status--dark' : '',
      'form-status--confirm',
      isDuplicate ? 'is-duplicate' : ''
    ].filter(Boolean).join(' ');
    statusEl.innerHTML = '';

    const row = document.createElement('div');
    row.className = 'confirm-row';

    const badge = document.createElement('div');
    badge.className = 'confirm-badge';
    badge.setAttribute('aria-hidden', 'true');
    badge.appendChild(createStatusIcon(isDuplicate));

    const content = document.createElement('div');

    const heading = document.createElement('p');
    heading.className = 'confirm-title';
    heading.textContent = title;
    content.appendChild(heading);

    const msg = document.createElement('p');
    msg.className = 'confirm-message';
    msg.textContent = message;
    content.appendChild(msg);

    if (email) {
      const emailTag = document.createElement('span');
      emailTag.className = 'confirm-email';
      emailTag.textContent = email;
      content.appendChild(emailTag);
    }

    if (typeof onReset === 'function') {
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'confirm-reset-btn';
      resetBtn.textContent = 'Use a different email';
      resetBtn.addEventListener('click', onReset);
      content.appendChild(resetBtn);
    }

    row.appendChild(badge);
    row.appendChild(content);
    statusEl.appendChild(row);
  }

  function initWaitlistForms() {
    const forms = document.querySelectorAll('[data-waitlist-form]');

    forms.forEach((form) => {
      const emailInput = form.querySelector('input[type="email"]');
      const honeypotInput = form.querySelector('input[name="website"]');
      const submitBtn = form.querySelector('[data-submit-btn]');
      const statusEl = form.querySelector('[data-form-status]');
      const source = form.getAttribute('data-source') || 'unknown';
      const defaultBtnLabel = submitBtn ? submitBtn.textContent.trim() : 'Join waitlist';
      let isSubmitting = false;

      if (!emailInput || !submitBtn || !statusEl) return;

      emailInput.addEventListener('input', () => {
        if (emailInput.getAttribute('aria-invalid') === 'true') {
          emailInput.removeAttribute('aria-invalid');
          if (statusEl.classList.contains('form-status--error')) {
            setStatus(statusEl, 'error', '');
          }
        }
      });

      function setLoading(loading) {
        isSubmitting = loading;
        submitBtn.disabled = loading;
        emailInput.readOnly = loading;
        if (loading) {
          submitBtn.innerHTML = '';
          submitBtn.setAttribute('aria-label', 'Joining waitlist');
          const dots = document.createElement('span');
          dots.className = 'loading-dots';
          dots.setAttribute('aria-hidden', 'true');
          for (let index = 0; index < 3; index += 1) {
            dots.appendChild(document.createElement('span'));
          }
          submitBtn.appendChild(dots);
        } else {
          submitBtn.removeAttribute('aria-label');
          submitBtn.textContent = defaultBtnLabel;
        }
      }

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        trackEvent('signup_attempt');

        const validation = validateEmailClient(emailInput.value);
        if (!validation.valid) {
          emailInput.setAttribute('aria-invalid', 'true');
          setStatus(statusEl, 'error', validation.error);
          emailInput.focus();
          trackEvent('signup_error');
          return;
        }

        emailInput.removeAttribute('aria-invalid');
        setStatus(statusEl, 'error', '');
        setLoading(true);

        try {
          const response = await fetch('/api/waitlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: validation.email,
              source,
              website: honeypotInput ? honeypotInput.value : ''
            })
          });

          let data = {};
          try {
            data = await response.json();
          } catch {
            data = {};
          }

          if (response.ok && data.status === 'exists') {
            trackEvent('signup_duplicate');
            try { sessionStorage.setItem('newsletter-joined-email', validation.email); } catch (_) {}
            window.location.assign('/joined.html?already=1');
            return;
          }

          if (response.ok) {
            trackEvent('signup_success');
            try { sessionStorage.setItem('newsletter-joined-email', validation.email); } catch (_) {}
            window.location.assign('/joined.html');
            return;
          }

          const errMessage =
            data.error || 'We couldn’t save your signup right now. Please try again.';
          if (response.status === 400) {
            emailInput.setAttribute('aria-invalid', 'true');
          }
          setStatus(statusEl, 'error', errMessage);
          trackEvent('signup_error');
        } catch {
          setStatus(
            statusEl,
            'error',
            'Network issue — please check your connection and try again.'
          );
          trackEvent('signup_error');
        } finally {
          setLoading(false);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Fetch non-secret runtime config to label local demo storage clearly
     ------------------------------------------------------------------------ */
  async function loadRuntimeConfig() {
    try {
      const response = await fetch('/api/config', { cache: 'no-store' });
      if (!response.ok) return;
      const runtime = await response.json();
      if (runtime && runtime.storageMode === 'local-demo') {
        document.querySelectorAll('[data-demo-notice]').forEach((el) => {
          el.hidden = false;
        });
      }
    } catch {
      /* Opened statically without the Node server */
    }
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  initTheme();
  hydrateContent();
  initHeaderNav();
  initTopicExplorer();
  initSamplePreview();
  initWaitlistForms();
  loadRuntimeConfig();
  trackEvent('page_view');
})();
