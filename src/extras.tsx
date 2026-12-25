import { useState } from 'preact/hooks';
import type { Ctx } from './ui';
import type { Ev } from './plan';
import type { Mission } from './types';
import { mapUrl } from './plan';
import { Icon } from './icons';
import { dayLabel } from './time';
import * as local from './local';

/* ---------- Checkmark and note, inside an item's sheet ---------- */
export function Mine({ e, c }: { e: Ev; c: Ctx }) {
  local.useLocal();
  const done = local.isDone(e.id);
  const [text, setText] = useState(() => local.getNote(e.id));
  const [failed, setFailed] = useState(false);
  return (
    <section class="mine">
      <button class={done ? 'plain wide is-done' : 'plain wide'} aria-pressed={done} onClick={() => setFailed(!local.setDone(e.id, !done))}>
        <Icon n={done ? 'check' : 'circle'} />{done ? 'Done' : 'Mark as done'}
      </button>
      <label for="note">Your note</label>
      {/* Saved on every keystroke: the app may reload or be swiped away at any moment. */}
      <textarea id="note" rows={3} value={text} aria-describedby="note-help" onInput={(ev) => {
        const v = ev.currentTarget.value;
        setText(v);
        setFailed(!local.setNote({ id: e.id, title: e.title, day: e.day, text: v }));
      }} />
      <p id="note-help" role="status" class={failed ? 'err' : 'small'}>{failed ? 'This phone would not save that. Copy your note somewhere safe.' : 'Saved on this phone only.'}</p>
    </section>
  );
}

/** What a timeline row shows about your own marks. */
export function RowMarks({ id }: { id: string }) {
  local.useLocal();
  const note = local.getNote(id);
  return <>
    {local.isDone(id) && <small class="done"><Icon n="check" s={14} />Done</small>}
    {note && <small class="note-line"><Icon n="note" s={14} /><span>{note}</span></small>}
  </>;
}

export function NotesList({ c }: { c: Ctx }) {
  local.useLocal();
  const notes = local.allNotes();
  if (!notes.length) return <p class="lead">No notes yet. Tap anything in Days to add one.</p>;
  return <>{notes.map((n) => {
    const e = c.events.find((x) => x.id === n.id);
    const body = <><small>{n.day ? dayLabel(n.day) : ''}</small><b>{e?.title ?? n.title}</b><span class="note-text">{n.text}</span></>;
    return e
      ? <button class="line" key={n.id} onClick={() => c.open(e)}>{body}</button>
      : <div class="line" key={n.id}>{body}</div>;
  })}</>;
}

/* ---------- Shared sheets ---------- */
export function Links({ c }: { c: Ctx }) {
  if (!c.trip.links?.length) return null;
  return <>
    <h2>Shared sheets</h2>
    {c.trip.links.map((l) => <a class="plain wide" key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"><Icon n="sheet" />{l.label}</a>)}
    <p class="small">These need signal.</p>
  </>;
}

/* ---------- Emergency card ---------- */
const tel = (p: string) => 'tel:' + p.replace(/[^+\d]/g, '');
const Call = ({ label, phone }: { label: string; phone: string }) => (
  <a class="call" href={tel(phone)}><span><small>{label}</small><b>{phone}</b></span><Icon n="phone" /></a>
);
export function Emergency({ c, city }: { c: Ctx; city: string }) {
  const x = c.trip.emergency!;
  // The place you are in comes first, the rest stay in trip order.
  const list = [...x.missions].sort((a, b) => +(b.city === city) - +(a.city === city));
  return <>
    <h2>Emergency</h2>
    <a class="sos" href={tel(x.number)}><Icon n="phone" s={26} /><span><b>Call {x.number}</b>{x.numberText}</span></a>
    {list.map((m) => <MissionCard key={m.city} m={m} c={c} />)}
    <section class="mission"><h3>{x.helpline.label}</h3><Call label={x.helpline.note} phone={x.helpline.phone} /></section>
    <p class="small">{x.source}</p>
  </>;
}
function MissionCard({ m, c }: { m: Mission; c: Ctx }) {
  return (
    <section class="mission">
      <h3>{m.country}: {m.name}</h3>
      {m.local.length > 0 && <div class="locals">{m.local.map((l) => <Call key={l.label} label={l.label} phone={l.phone} />)}</div>}
      <Call label={m.afterHours === m.phone ? 'US citizens, day and night' : 'US citizens, office hours'} phone={m.phone} />
      {m.afterHours !== m.phone && <Call label="US citizens, after hours" phone={m.afterHours} />}
      <a class="call" href={mapUrl(m.address, c.maps)} target="_blank" rel="noopener"><span><small>Directions</small><b>{m.address}</b></span><Icon n="go" /></a>
      {m.note && <p class="small">{m.note}</p>}
    </section>
  );
}
