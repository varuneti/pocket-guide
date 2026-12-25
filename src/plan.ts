import type { CheckIn, Code, Flight, Item, Kind, Status, Trip } from './types';
import { dateIn, hourIn, toInstant } from './time';

/** One thing on the timeline: a schedule item or a flight, at real instants. */
export interface Ev {
  id: string; day: string; start: number; end: number | null; startZone: string; endZone: string;
  title: string; kind: Kind; status: Status; option?: string; item?: Item; flight?: Flight;
}
export type Choice = string | null;

const HOUR = 3600_000;

const flightName = (f: Flight) =>
  f.number ? `${f.number} to ${f.to.city}` : `Flight, ${f.from.city} to ${f.to.city}`;

export function eventsFor(trip: Trip, person: string): Ev[] {
  const tz = trip.timezone;
  const mine = (p?: string[]) => !p || p.includes(person);
  const out: Ev[] = [];
  for (const i of trip.items) {
    if (!mine(i.people)) continue;
    out.push({
      id: i.id, day: i.day, start: toInstant(i.start, tz), end: i.end ? toInstant(i.end, tz) : null,
      startZone: tz, endZone: tz, title: i.title, kind: i.type, status: i.status, option: i.option, item: i,
    });
  }
  for (const f of trip.flights) {
    if (!mine(f.people)) continue;
    out.push({
      id: 'flight-' + f.id, day: f.day, start: toInstant(f.depart, f.from.tz), end: toInstant(f.arrive, f.to.tz),
      startZone: f.from.tz, endZone: f.to.tz, title: flightName(f), kind: 'travel', status: f.status, flight: f,
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

export const withOption = (evs: Ev[], option: string) => evs.filter((e) => !e.option || e.option === option);

/** An item with no end time runs until the next one starts, for three hours at most. */
export function endOf(evs: Ev[], e: Ev): number {
  if (e.end !== null) return e.end;
  const next = evs.find((x) => x.start > e.start);
  return Math.min(e.start + 3 * HOUR, next ? next.start : Infinity);
}

export interface View { current: Ev | null; next: Ev | null; booked: Ev | null; day: string }

/** What to show right now on a single line of events (option already chosen). */
export function viewAt(trip: Trip, evs: Ev[], now: number): View {
  const started = evs.filter((e) => e.start <= now);
  let current: Ev | null = null;
  for (const e of started) if (now < endOf(evs, e)) current = e;
  const next = evs.find((e) => e.start > now) ?? null;
  const day = tripDay(trip, current, now);
  const booked = evs.find((e) => e.start > now && e.status === 'booked' && e.day === day) ?? null;
  return { current, next, booked, day };
}

/** After midnight still counts as the night before, until 5 AM or the end of what is on. */
export function tripDay(trip: Trip, current: Ev | null, now: number): string {
  const first = trip.days[0].date, last = trip.days[trip.days.length - 1].date;
  let d = current ? current.day : dateIn(now, trip.timezone);
  if (!current && hourIn(now, trip.timezone) < 5) d = dateIn(now - 5 * HOUR, trip.timezone);
  return d < first ? first : d > last ? last : d;
}

export interface Split { option: string; view: View }
/** One view, or one per option while the group has not chosen and the plans differ. */
export function nowState(trip: Trip, all: Ev[], now: number, choice: Choice): { view: View; split: Split[] | null } {
  if (choice) return { view: viewAt(trip, withOption(all, choice), now), split: null };
  const views = trip.options.list.map((o) => ({ option: o.id, view: viewAt(trip, withOption(all, o.id), now) }));
  // The two plans share some steps under different ids, so compare what people would read.
  const id = (e: Ev | null) => (e ? `${e.title}@${e.start}` : '');
  const key = (v: View) => id(v.current) + '|' + id(v.next);
  const same = views.every((v) => key(v.view) === key(views[0].view));
  return { view: views[0].view, split: same ? null : views };
}

export function missingFlights(trip: Trip, person: string): { day: string; text: string }[] {
  const mine = trip.flights.filter((f) => f.people.includes(person));
  const { needFlightTo, outDay, homeDay, home } = trip.travelLegs;
  const out: { day: string; text: string }[] = [];
  if (!mine.some((f) => f.to.city === needFlightTo)) out.push({ day: outDay, text: `Your flight to ${needFlightTo}` });
  if (!mine.some((f) => f.day === homeDay)) out.push({ day: homeDay, text: home?.[person] ?? 'Your flight home' });
  return out;
}

export const codesFor = (item: Item, person: string): Code[] =>
  (item.codes ?? []).filter((c) => !c.person || c.person === person);

export interface Destination { label: string; query: string; address: string }
export function destinations(trip: Trip, e: Ev, now: number): Destination[] {
  if (e.flight) {
    const a = now < e.start ? e.flight.from : e.flight.to;
    return [{ label: `${a.city} Airport`, query: `${a.city} Airport ${a.code}`, address: '' }];
  }
  const i = e.item!;
  const ids = i.transportTo && now >= e.start ? [i.transportTo] : i.places;
  return ids.map((id) => {
    const p = trip.places[id];
    const addr = p.address.includes(p.city) ? p.address : p.address && `${p.address}, ${p.city}`;
    return { label: p.name, query: p.mapQuery ?? (addr || `${p.name}, ${p.city}`), address: p.address };
  });
}
export const mapUrl = (q: string, app: 'apple' | 'google') =>
  app === 'google'
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}`
    : `https://maps.apple.com/?daddr=${encodeURIComponent(q)}`;

export type CheckInState = 'early' | 'open' | 'closed';
/** Where online check-in stands for a flight, or null when nothing is known about it. */
export function checkInAt(e: Ev, now: number): { rule: CheckIn; opens: number; state: CheckInState } | null {
  const rule = e.flight?.checkIn ?? e.item?.checkIn;
  if (!rule) return null;
  const opens = e.start - rule.opens * HOUR;
  return { rule, opens, state: now < opens ? 'early' : now < e.start - rule.closes * HOUR ? 'open' : 'closed' };
}
/** Flights to check in for now, soonest first. Some airlines open weeks ahead, which is too early to nag. */
export const openCheckIns = (evs: Ev[], now: number) =>
  evs.filter((e) => checkInAt(e, now)?.state === 'open' && now >= e.start - 30 * HOUR);
