import * as store from './store';
// The service worker fetches a new version in the background and takes over when it is complete.
// We then reload: straight away if the person has not touched anything, otherwise when they next
// leave or come back to the app, or tap the "Update" bar that shows in the meantime.
const EVERY = 2 * 60_000;
let touched = false;
let waiting = false;
let held = false;
let tell: (() => void) | null = null;
addEventListener('pointerdown', () => { touched = true; }, { passive: true });

const reload = () => { if (!held) location.reload(); };
/** Holds automatic reloads back, for instance while the phone's file picker is open. */
export const holdUpdates = (on: boolean) => { held = on; };
export const updateWaiting = () => waiting;

if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller;
  const look = () => {
    if (!document.hidden && !waiting) void navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {});
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || waiting) return;
    waiting = true;
    if (!touched || document.hidden) reload();
    tell?.();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) touched = false;
    // iPhones often freeze an app before it can reload on the way out, so try again on the way in.
    if (waiting) reload(); else look();
  });
  addEventListener('online', look);
  setInterval(look, EVERY);
}

const build = document.querySelector('meta[name="build"]')?.getAttribute('content') ?? '';
export function startUpdates(toast: (t: string) => void, ready: () => void) {
  const last = store.get('build');
  if (build && last !== build) { store.set('build', build); if (last) toast('Updated'); }
  tell = ready;
  if (waiting) ready();
}
