import { useEffect, useState } from 'preact/hooks';
// Checkmarks and notes. They live on this phone only, one storage entry per item,
// keyed by the item's id, so an app update or a changed plan never touches them.
const DONE = 'pocket-guide:done:';
const NOTE = 'pocket-guide:note:';
/** The title and day are kept with the note, so it can still be read if its item is later removed. */
export interface Note { id: string; title: string; day: string; text: string }

const listeners = new Set<() => void>();
function write(key: string, value: string | null): boolean {
  try {
    value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
    return true;
  } catch { return false; } finally { listeners.forEach((f) => f()); }
}
function read(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

export const isDone = (id: string) => read(DONE + id) !== null;
export const setDone = (id: string, on: boolean) => write(DONE + id, on ? '1' : null);

function parse(id: string, raw: string): Note {
  try {
    const n = JSON.parse(raw);
    if (typeof n?.text === 'string') return { id, title: String(n.title ?? ''), day: String(n.day ?? ''), text: n.text };
  } catch { /* not ours, so show it as it is */ }
  return { id, title: '', day: '', text: raw };
}
export function getNote(id: string): string {
  const raw = read(NOTE + id);
  return raw === null ? '' : parse(id, raw).text;
}
export const setNote = (n: Note) =>
  write(NOTE + n.id, n.text.trim() ? JSON.stringify({ title: n.title, day: n.day, text: n.text }) : null);

export function allNotes(): Note[] {
  const out: Note[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith(NOTE)) out.push(parse(k.slice(NOTE.length), localStorage.getItem(k)!));
    }
  } catch { /* storage blocked */ }
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id));
}

/** Re-renders the caller whenever a checkmark or note changes. */
export function useLocal() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => { listeners.delete(f); };
  }, []);
}
