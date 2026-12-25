import * as store from './store';
// The service worker fetches a new version in the background and takes over when it is complete.
// We then reload: straight away if the person has not touched anything, otherwise when they next leave the app.
let touched = false;
let waiting = false;
addEventListener('pointerdown', () => { touched = true; }, { passive: true });

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || waiting) return;
    waiting = true;
    if (!touched || document.hidden) location.reload();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { touched = false; if (waiting) location.reload(); }
    else void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
  });
}

const build = document.querySelector('meta[name="build"]')?.getAttribute('content') ?? '';
export function startUpdates(toast: (t: string) => void) {
  const last = store.get('build');
  if (build && last !== build) { store.set('build', build); if (last) toast('Updated'); }
}
