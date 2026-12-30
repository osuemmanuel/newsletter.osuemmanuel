(function () {
  'use strict';
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || !('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('motion-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold:0.08, rootMargin:'0px 0px -3% 0px' });

  document.querySelectorAll(
    '.section-head, .artifact-card, .author-panel, .faq-intro, .faq-item, .finale-inner, .footer-envelope'
  ).forEach(function (element) {
    if (element.getBoundingClientRect().top < window.innerHeight * 0.97) return;
    if (element.matches('.artifact-card, .faq-item')) {
      const index = Array.from(element.parentElement.children).indexOf(element);
      element.style.setProperty('--reveal-delay', Math.min(index, 3) * 55 + 'ms');
    }
    element.classList.add('motion-pending');
    observer.observe(element);
  });

  preference.addEventListener('change', function () {
    if (!preference.matches) return;
    document.querySelectorAll('.motion-pending').forEach(function (element) {
      element.classList.add('motion-visible');
      observer.unobserve(element);
    });
  });
})();
