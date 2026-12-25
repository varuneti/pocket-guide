// Small settings kept on this phone. If storage is blocked or wiped, the app just asks again.
const P = 'pocket-guide:';
export type Key = 'key' | 'person' | 'choice' | 'maps' | 'build' | 'inBrowser';
export function get(k: Key): string | null {
  try { return localStorage.getItem(P + k); } catch { return null; }
}
export function set(k: Key, v: string | null) {
  try { v === null ? localStorage.removeItem(P + k) : localStorage.setItem(P + k, v); } catch { /* private mode */ }
}
