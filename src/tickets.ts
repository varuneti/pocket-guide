import { useEffect, useState } from 'preact/hooks';
// Tickets people add themselves. They stay in this phone's own database and are never uploaded.
// Each page is kept as a picture, so showing one needs neither signal nor a PDF reader.
export interface Ticket { id: string; item: string; name: string; pages: { type: string; data: ArrayBuffer }[] }

const STORE = 'tickets';
let opening: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('pocket-guide-tickets', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => { r.result.onclose = () => { opening = null; }; ok(r.result); };
    r.onerror = () => no(r.error);
  }).catch((e) => { opening = null; throw e; });
  return opening;
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const t = (await db()).transaction(STORE, mode);
  const r = f(t.objectStore(STORE));
  return new Promise((ok, no) => { t.oncomplete = () => ok(r.result); t.onabort = t.onerror = () => no(t.error); });
}

let cache: Ticket[] | null = null;
const listeners = new Set<() => void>();
async function load() {
  cache = await run('readonly', (s) => s.getAll() as IDBRequest<Ticket[]>).catch(() => []);
  listeners.forEach((f) => f());
}
/** The tickets saved for one item. Null until the phone's database has answered. */
export function useTickets(item: string): Ticket[] | null {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    if (!cache) void load();
    return () => { listeners.delete(f); };
  }, []);
  return cache && cache.filter((t) => t.item === item);
}

export class TicketError extends Error {}
const isPdf = (b: ArrayBuffer) => new TextDecoder('latin1').decode(b.slice(0, 1024)).includes('%PDF-');

export async function addTicket(item: string, file: File) {
  const data = await file.arrayBuffer();
  let pages: Ticket['pages'];
  if (isPdf(data)) pages = await (await import('./pdf')).pdfPages(data);
  else if (/^image\/(png|jpeg|webp)$/.test(file.type)) pages = [{ type: file.type, data }];
  else throw new TicketError('That file is not a PDF or a picture.');
  // The id is made from the time, so tickets keep the order they were added in.
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  try { await run('readwrite', (s) => s.put({ id, item, name: file.name, pages } satisfies Ticket)); }
  catch { throw new TicketError('This phone would not save that. Check that it has free space.'); }
  void navigator.storage?.persist?.().catch(() => {});
  await load();
}
export async function removeTicket(id: string) {
  await run('readwrite', (s) => s.delete(id));
  await load();
}
