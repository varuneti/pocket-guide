import type { App } from './types';
export const android = /android/i.test(navigator.userAgent);
export const storeName = android ? 'Play Store' : 'App Store';
const play = (a: App) => `https://play.google.com/store/apps/details?id=${a.android}`;
export const storeLink = (a: App) => (android ? play(a) : a.store);
/** A link that opens an app. Android can name the app outright, and goes to the Play Store without it. */
export const appLink = (a: App) => (android
  ? { href: `intent://${a.open.replace(/^https:\/\//, '')}#Intent;scheme=https;package=${a.android};S.browser_fallback_url=${encodeURIComponent(play(a))};end` }
  : { href: a.open, target: '_blank', rel: 'noopener noreferrer' });

/** Chrome's own install question, kept for the button in the install guide. */
interface InstallEvent extends Event { prompt(): Promise<unknown> }
let install: InstallEvent | null = null;
let tell: (() => void) | null = null;
if (android) addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); install = e as InstallEvent; tell?.(); });
export function onInstallable(f: () => void) { tell = f; if (install) f(); }
export async function askInstall() { const e = install; install = null; await e?.prompt(); }
