// All trip times are wall-clock strings ("2020-02-10T20:00") in a named zone.
// They become real instants here, so the phone's own time zone never matters.
const parts = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = parts.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
    parts.set(tz, f);
  }
  return f;
}
/** Wall clock in a zone, as if it were UTC. */
function wall(ms: number, tz: string): number {
  const p: Record<string, number> = {};
  for (const x of fmt(tz).formatToParts(ms)) if (x.type !== 'literal') p[x.type] = +x.value;
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
export function toInstant(local: string, tz: string): number {
  const want = Date.parse(local + ':00Z');
  if (Number.isNaN(want)) throw new Error(`Bad time "${local}"`);
  let t = want - (wall(want, tz) - want);
  t = want - (wall(t, tz) - t);
  return t;
}
export const dateIn = (ms: number, tz: string) => new Date(wall(ms, tz)).toISOString().slice(0, 10);
export const hourIn = (ms: number, tz: string) => new Date(wall(ms, tz)).getUTCHours();
export function clock(ms: number, tz: string): string {
  const d = new Date(wall(ms, tz));
  const h = d.getUTCHours();
  return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
export function span(a: number, b: number | null, tz: string): string {
  const s = clock(a, tz);
  if (b === null) return s;
  const e = clock(b, tz);
  return s.slice(-2) === e.slice(-2) ? `${s.slice(0, -3)} – ${e}` : `${s} – ${e}`;
}
const D = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayName(iso: string) {
  const d = new Date(iso + 'T00:00Z');
  return { dow: D[d.getUTCDay()], num: d.getUTCDate(), mon: M[d.getUTCMonth()] };
}
export const dayLabel = (iso: string) => { const d = dayName(iso); return `${d.dow} ${d.mon} ${d.num}`; };
/** Rounds up, so "in 1m" never reads "in 0m" while there is still time left. */
export function countdown(ms: number): string {
  const m = Math.max(0, Math.ceil(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), r = m % 60;
  if (d) return h ? `${d}d ${h}h` : `${d}d`;
  if (h) return r ? `${h}h ${r}m` : `${h}h`;
  return `${m}m`;
}
