import type { Ev } from './plan';

// iPhones only offer "Add to Calendar" for a real address on the site, not for a file made in the page.
// So the event is put in a cache here and the service worker serves it from there. It never leaves the phone.
const CACHE = 'guide-calendar'; // The service worker reads this name too.
const stamp = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const text = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
/** Calendar files allow 75 bytes a line. Longer ones go on with a space. */
function fold(line: string): string {
  let out = '', size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 73) { out += '\r\n '; size = 1; }
    out += ch; size += n;
  }
  return out;
}

export interface Alarm { id: string; at: number; title: string; notes: string; url?: string }
/** The same event as a Google Calendar link. It needs signal, and rings by that calendar's own default. */
export const googleEvent = (x: Alarm) => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
  action: 'TEMPLATE', text: x.title, details: x.notes, dates: `${stamp(x.at)}/${stamp(x.at + 15 * 60_000)}`,
});

/** One event with an alarm at its start. Times are in UTC, so they are right wherever the phone is. */
export function eventFile(x: Alarm, now: number): string {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pocket Guide//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', `UID:${x.id}@pocket-guide`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(x.at)}`, `DTEND:${stamp(x.at + 15 * 60_000)}`,
    `SUMMARY:${text(x.title)}`, `DESCRIPTION:${text(x.notes)}`, ...(x.url ? [`URL:${x.url}`] : []), 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(x.title)}`, 'TRIGGER:PT0S', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(fold).join('\r\n');
}

/** Gets the file ready and returns its address, or null where there is no service worker to serve it. */
export async function prepare(e: Ev, file: string): Promise<string | null> {
  if (!('caches' in window) || !navigator.serviceWorker?.controller) return null;
  const url = `${import.meta.env.BASE_URL}calendar/${encodeURIComponent(e.id)}.ics`;
  await (await caches.open(CACHE)).put(url, new Response(file, {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="check-in.ics"' },
  }));
  return url;
}
