// Thin wrapper around gtag so the app never breaks if the tag is blocked
// (ad blockers, privacy settings). Never send photos, names or messages.
export function track(name, params = {}) {
  try {
    if (typeof window.gtag === 'function') window.gtag('event', name, params);
  } catch (e) { /* analytics must never break the app */ }
}

// Declarative click tracking: <a data-track="cta_click" data-track-location="hero">
document.addEventListener('click', (e) => {
  const el = e.target.closest && e.target.closest('[data-track]');
  if (!el) return;
  const params = {};
  if (el.dataset.trackLocation) params.location = el.dataset.trackLocation;
  track(el.dataset.track, params);
});
