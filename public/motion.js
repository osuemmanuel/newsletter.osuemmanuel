(function () {
  'use strict';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches) return;

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('motion-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });

    const elements = document.querySelectorAll(
      '.meta-strip-grid, .section-head, .artifact-card, .author-panel, .faq-intro, .faq-item, .finale-inner, .footer-envelope'
    );
    elements.forEach((element) => {
      if (element.getBoundingClientRect().top < window.innerHeight * 0.96) return;
      if (element.matches('.artifact-card, .faq-item')) {
        const siblings = Array.from(element.parentElement.children);
        element.style.setProperty('--reveal-delay', Math.min(siblings.indexOf(element), 4) * 70 + 'ms');
      }
      element.classList.add('motion-pending');
      observer.observe(element);
    });
  }

})();