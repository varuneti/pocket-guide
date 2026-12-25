import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Ctx } from './ui';
import type { Ev } from './plan';
import { checkInAt, openCheckIns } from './plan';
import { clock, countdown, dateIn, dayLabel, toInstant } from './time';
import { eventFile, googleEvent, prepare } from './calendar';
import { android, appLink, storeLink, storeName } from './platform';
import * as local from './local';
import { Icon } from './icons';
import { holdUpdates, updateWaiting } from './update';
import { TicketError, addTicket, removeTicket, useTickets, type Ticket } from './tickets';

/** Opens the app a trip was booked with. Phones without it land on that company's site. */
export function AppLink({ e, c }: { e: Ev; c: Ctx }) {
  const apps = (e.item?.app ?? e.flight?.app ?? []).flatMap((id) => c.trip.apps?.[id] ?? []);
  if (!apps.length) return null;
  return <div class="applink">
    {apps.map((a) => <a class="plain wide" key={a.name} {...appLink(a)}><Icon n="plane" />Open the {a.name} app</a>)}
    <a class="other" href={storeLink(apps[0])} target="_blank" rel="noopener noreferrer">Did not open? Find {apps.length > 1 ? apps[0].name : 'it'} in the {storeName}</a>
  </div>;
}

/** Always said out loud, since the phone may be in another zone than the flight. */
const zoneName = (e: Ev) => ` ${e.flight ? e.flight.from.city : 'European'} time`;
const checkedIn = (e: Ev) => local.isDone('checkin:' + e.id);
const setCheckedIn = (e: Ev, on: boolean, c: Ctx) => {
  if (!local.setDone('checkin:' + e.id, on)) c.toast('This phone would not save that.');
};
function CheckInButtons({ e, c }: { e: Ev; c: Ctx }) {
  const app = c.trip.apps?.[checkInAt(e, c.now)!.rule.app];
  return <div class="pair">
    {app && <a class="pick" {...appLink(app)}>Open {app.name}</a>}
    <button class="plain" onClick={() => setCheckedIn(e, true, c)}><Icon n="check" />Checked in</button>
  </div>;
}

/** On the Now screen: one card per flight whose check-in is open, until it is ticked off. */
export function CheckInReminders({ c }: { c: Ctx }) {
  local.useLocal();
  return <>{openCheckIns(c.events, c.now).filter((e) => !checkedIn(e)).map((e) => (
    <section class="card checkin" key={e.id}>
      <button class="hit" onClick={() => c.open(e)}>
        <p class="eyebrow">Check in now</p>
        <h2>{e.title}</h2>
        <p>Leaves {dayLabel(dateIn(e.start, e.startZone))} at {clock(e.start, e.startZone)}{zoneName(e)}, in {countdown(e.start - c.now)}</p>
      </button>
      <CheckInButtons e={e} c={c} />
    </section>
  ))}</>;
}

/** A real alarm from the phone's own calendar, which rings even while the app is closed. */
function CalendarAlarm({ e, c }: { e: Ev; c: Ctx }) {
  const { rule } = checkInAt(e, c.now)!;
  const at = rule.remind ? toInstant(rule.remind, e.startZone) : 0;
  const app = c.trip.apps?.[rule.app];
  const event = {
    id: `checkin-${e.id}`, at, title: `Check in: ${e.title}`, url: app?.open,
    notes: `Leaves ${dayLabel(dateIn(e.start, e.startZone))} at ${clock(e.start, e.startZone)}${zoneName(e)}.`,
  };
  const file = eventFile(event, c.now);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { void prepare(e, file).then(setUrl).catch(() => {}); }, [e.id]);
  if (c.now >= at) return null;
  const share = new File([file], 'check-in.ics', { type: 'text/calendar' });
  const canShare = !!navigator.canShare?.({ files: [share] });
  if (!url && !canShare && !android) return null;
  return <div class="applink">
    {url && <a class="plain wide" href={url}><Icon n="days" />Add to Calendar</a>}
    <p class="small">Your phone will alert you {dayLabel(dateIn(at, e.startZone))} at {clock(at, e.startZone)}{zoneName(e)}.{android && url ? ' Open the file that downloads to add it.' : ''}</p>
    {android && <a class="other" href={googleEvent(event)} target="_blank" rel="noopener noreferrer">{url ? 'Did not work? Use Google Calendar online' : 'Add it in Google Calendar'}</a>}
    {canShare && !android && <button class="other" onClick={() => void navigator.share({ files: [share] }).catch(() => {})}>{url ? 'Did not work? Share the event instead' : 'Share the calendar event'}</button>}
  </div>;
}

/** On the flight itself: when check-in opens, or whether it is done. */
export function CheckInStatus({ e, c }: { e: Ev; c: Ctx }) {
  local.useLocal();
  const x = checkInAt(e, c.now);
  if (!x) return null;
  if (checkedIn(e)) return <div class="checkin-line"><p class="chip booked"><Icon n="check" s={16} />Checked in</p>{x.state !== 'closed' && <button class="plain" onClick={() => setCheckedIn(e, false, c)}>Undo</button>}</div>;
  if (x.state === 'closed') return null;
  return <section class="checkin-box">
    {x.state === 'open'
      ? <><p><b>Online check-in is open.</b> {x.rule.note}</p><CheckInButtons e={e} c={c} /></>
      : <p><b>Check-in opens {dayLabel(dateIn(x.opens, e.startZone))} at {clock(x.opens, e.startZone)}</b>{zoneName(e)}. {x.rule.note} A reminder will show on Now.</p>}
    <CalendarAlarm e={e} c={c} />
  </section>;
}

export const takesTicket = (e: Ev) => !!(e.flight || e.item?.transport || e.item?.ticket);

export function Tickets({ e }: { e: Ev }) {
  const list = useTickets(e.id);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    const el = input.current, done = () => holdUpdates(false);
    el?.addEventListener('cancel', done);
    return () => { el?.removeEventListener('cancel', done); done(); };
  }, [!list]);
  if (!takesTicket(e) || !list) return null;
  const add = async (files: File[]) => {
    setBusy(true); setErr('');
    try { for (const f of files) await addTicket(e.id, f); }
    catch (x) { setErr(x instanceof TicketError ? x.message : updateWaiting() ? 'The app has a new version. Close this, tap Update, then add it again.' : 'Could not add that file. Try again.'); }
    setBusy(false); holdUpdates(false);
  };
  return (
    <section class="tickets">
      {list.map((t, n) => <TicketButton key={t.id} t={t} label={list.length > 1 ? `Show ticket ${n + 1}` : 'Show ticket'} />)}
      <button class="plain wide" disabled={busy} onClick={() => { holdUpdates(true); input.current!.click(); }}>
        <Icon n="plus" />{busy ? 'Adding…' : list.length ? 'Add another ticket' : 'Add your ticket'}
      </button>
      <input ref={input} type="file" hidden multiple accept="application/pdf,image/png,image/jpeg" aria-label="Ticket file" onChange={(ev) => {
        const files = [...ev.currentTarget.files!]; ev.currentTarget.value = '';
        if (files.length) void add(files); else holdUpdates(false);
      }} />
      <p role="status" class={err ? 'err' : 'small'}>{err || 'A PDF or a picture. Saved on this phone only, and it opens offline.'}</p>
    </section>
  );
}

/** The saved tickets alone, for the Bookings list. */
export function TicketButtons({ e }: { e: Ev }) {
  const list = useTickets(e.id);
  if (!takesTicket(e) || !list?.length) return null;
  return <>{list.map((t, n) => <TicketButton key={t.id} t={t} label={list.length > 1 ? `Show ticket ${n + 1}` : 'Show ticket'} />)}</>;
}

function TicketButton({ t, label }: { t: Ticket; label: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button class="plain wide has-ticket" onClick={() => setOpen(true)}><Icon n="ticket" />{label}</button>
    {open && <Viewer t={t} onClose={() => setOpen(false)} />}
  </>;
}

function Viewer({ t, onClose }: { t: Ticket; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [big, setBig] = useState(false);
  const [sure, setSure] = useState(false);
  const urls = useMemo(() => t.pages.map((p) => URL.createObjectURL(new Blob([p.data], { type: p.type }))), [t]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  useEffect(() => { ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} class="viewer" aria-label={t.name} onClose={(e) => { e.stopPropagation(); onClose(); }}>
      <div class="viewer-bar">
        <button class="plain" onClick={() => setBig(!big)}>{big ? 'Fit page' : 'Zoom in'}</button>
        <button class="plain" onClick={() => ref.current!.close()}><Icon n="close" />Close</button>
      </div>
      <div class={big ? 'pages big' : 'pages'}>
        {urls.map((u, n) => <img key={u} src={u} alt={`${t.name}, page ${n + 1} of ${urls.length}`} />)}
        {sure
          ? <div class="sure"><p>Remove it from this phone?</p><button class="plain" onClick={() => void removeTicket(t.id)}>Remove</button><button class="plain" onClick={() => setSure(false)}>Keep</button></div>
          : <button class="plain wide" onClick={() => setSure(true)}>Remove this ticket</button>}
      </div>
    </dialog>
  );
}
