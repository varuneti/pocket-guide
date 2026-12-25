import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Status, Trip } from './types';
import type { Destination, Ev } from './plan';
import { codesFor, destinations, mapUrl } from './plan';
import { Icon, kindIcon, type IconName } from './icons';
import { clock, dayLabel, span } from './time';
import { Mine } from './extras';
import { AppLink, CheckInStatus, Tickets } from './travel';
import { android } from './platform';
import * as store from './store';

export interface Ctx {
  trip: Trip; person: string; now: number; events: Ev[];
  choice: string | null; setChoice(o: string | null): void;
  open(e: Ev): void; showCity(id: string): void; toast(t: string): void; showEmergency(): void; maps: 'apple' | 'google';
}

const S: Record<Exclude<Status, 'none'>, [IconName, string]> = {
  booked: ['check', 'Booked'], action: ['todo', 'Needs action'],
  warning: ['bang', 'Warning'], check: ['ask', 'Check before going'],
};
export function Chip({ status, note }: { status: Status; note?: string }) {
  if (status === 'none') return null;
  const [icon, word] = S[status];
  return <span class={`chip ${status}`}><Icon n={icon} s={16} /><span>{word}{note ? <i>: {note}</i> : null}</span></span>;
}

export const eventIcon = (e: Ev): IconName =>
  e.flight || e.item?.transport === 'flight' ? 'plane' : e.item?.transport === 'train' ? 'train' : kindIcon(e.kind);

/** City name for a zone, e.g. "Denver time". Only flights leave the trip's own zone. */
export function flightTimes(e: Ev) {
  const f = e.flight!;
  return { dep: `${clock(e.start, f.from.tz)} ${f.from.city} time`, arr: `${clock(e.end!, f.to.tz)} ${f.to.city} time` };
}
export function when(e: Ev, trip: Trip): string {
  if (e.flight) { const t = flightTimes(e); return `${t.dep} to ${t.arr}`; }
  return span(e.start, e.end, trip.timezone);
}

export function Directions({ c, e, wide }: { c: Ctx; e: Ev; wide?: boolean }) {
  const list = destinations(c.trip, e, c.now);
  if (!list.length) return null;
  if (list.length === 1 || !wide) return <MapLink d={list[0]} c={c} wide={wide} label={list.length > 1 ? list[0].label : 'Directions'} />;
  return <div class="maplinks">{list.map((d) => <MapLink key={d.query} d={d} c={c} wide label={d.label} />)}</div>;
}
function MapLink({ d, c, wide, label }: { d: Destination; c: Ctx; wide?: boolean; label: string }) {
  return (
    <a class={wide ? 'go wide' : 'go'} href={mapUrl(d.query, c.maps)} target="_blank" rel="noopener" aria-label={`Directions to ${d.label}`}>
      <Icon n="go" s={wide ? 22 : 20} /><span>{label}</span>
    </a>
  );
}

export function Copy({ value, label, c }: { value: string; label: string; c: Ctx }) {
  return (
    <button class="copy" aria-label={`Copy ${label}: ${value}`} onClick={async () => {
      try { await navigator.clipboard.writeText(value); c.toast(`Copied ${value}`); } catch { c.toast('Could not copy. Press and hold the text instead.'); }
    }}>
      <span><small>{label}</small><b>{value}</b></span><Icon n="copy" />
    </button>
  );
}

export function Sheet({ onClose, label, children }: { onClose(): void; label: string; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current!.showModal(); ref.current!.focus(); }, []);
  return (
    <dialog ref={ref} class="sheet" tabIndex={-1} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current!.close(); }}>
      <div class="sheet-body">
        {children}
        <button class="plain wide" onClick={() => ref.current!.close()}><Icon n="close" />Close</button>
      </div>
    </dialog>
  );
}

export function Detail({ e, c, onClose }: { e: Ev; c: Ctx; onClose(): void }) {
  const i = e.item, f = e.flight;
  const to = destinations(c.trip, e, c.now);
  const places = to.filter((d) => d.address);
  const other = c.maps === 'apple' ? 'google' : 'apple';
  return (
    <Sheet onClose={onClose} label={e.title}>
      <p class="eyebrow">{dayLabel(e.day)}{i?.option ? `, option ${i.option}` : ''}</p>
      <h2>{e.title}</h2>
      {f ? <FlightRoute e={e} /> : <p class="time">{when(e, c.trip)}{i?.suggested ? ', suggested' : ''}</p>}
      <Chip status={e.status} note={i?.statusNote} />
      <Notices e={e} />
      <CheckInStatus e={e} c={c} />
      <Tickets e={e} />
      <AppLink e={e} c={c} />
      {i?.price && <p class="fact"><small>Price</small><b>{i.price}</b></p>}
      {i && codesFor(i, c.person).map((k) => <Copy key={k.value} value={k.value} label={k.label} c={c} />)}
      {f?.code && <Copy value={f.code} label="Confirmation code" c={c} />}
      {places.map((d) => <Copy key={d.address} value={d.address} label={d.label} c={c} />)}
      {i?.phone && <a class="plain wide" href={`tel:${i.phone.replace(/\s/g, '')}`}><Icon n="phone" />Call {i.phone}</a>}
      {(i?.notes || f?.notes) && <p class="notes">{i?.notes || f?.notes}</p>}
      <Mine e={e} c={c} />
      {to.length > 0 && <div class="foot">
        <Directions c={c} e={e} wide />
        {to.length === 1 && !android && <a class="other" href={mapUrl(to[0].query, other)} target="_blank" rel="noopener">Open in {other === 'google' ? 'Google' : 'Apple'} Maps instead</a>}
      </div>}
    </Sheet>
  );
}

export function Notices({ e }: { e: Ev }) {
  const i = e.item;
  return <>
    {(i?.alert || e.flight?.warning) && <p class="notice warning"><Icon n="bang" /><span>{i?.alert || e.flight?.warning}</span></p>}
    {i?.check && <p class="notice check"><Icon n="ask" /><span><b>Check before going.</b> {i.check}</span></p>}
  </>;
}

export function FlightRoute({ e }: { e: Ev }) {
  const f = e.flight!;
  const end = (a: typeof f.from, ms: number) => (
    <div><b class="code">{a.code}</b><b>{clock(ms, a.tz)}</b><small>{a.city} time{a.terminal ? <><br />{a.terminal}</> : null}</small></div>
  );
  return <div class="route">{end(f.from, e.start)}<Icon n="plane" s={22} />{end(f.to, e.end!)}</div>;
}

export function useClock(offset: number): number {
  const [t, set] = useState(Date.now());
  useEffect(() => {
    const tick = () => set(Date.now());
    const id = setInterval(tick, 5000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return t + offset;
}
export { store };
