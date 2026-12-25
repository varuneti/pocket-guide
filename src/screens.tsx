import { useLayoutEffect, useEffect, useRef, useState } from 'preact/hooks';
import type { Ctx } from './ui';
import { Chip, Copy, Directions, FlightRoute, Notices, eventIcon, when } from './ui';
import { Icon } from './icons';
import { RowMarks } from './extras';
import { CheckInReminders, TicketButtons } from './travel';
import type { Ev, Split, View } from './plan';
import { codesFor, endOf, mapUrl, missingFlights, nowState, withOption } from './plan';
import { clock, countdown, dateIn, dayLabel, dayName, toInstant } from './time';

/* ---------- Now ---------- */
export function Now({ c }: { c: Ctx }) {
  const { view, split } = nowState(c.trip, c.events, c.now, c.choice);
  const evs = withOption(c.events, c.choice ?? c.trip.options.list[0].id);
  const missing = missingFlights(c.trip, c.person).filter((m) => m.day === view.day || (m.day < view.day && !view.current && c.now < evs[0].start));
  const ti = (s: string) => toInstant(s, c.trip.timezone);
  const reminders = c.trip.reminders.filter((r) => r.people.includes(c.person) && c.now >= ti(r.from) && c.now < ti(r.until));
  return (
    <main class="now">
      {reminders.map((r) => <p class="notice warning" key={r.text}><Icon n="bang" /><span>{r.text}</span></p>)}
      <CheckInReminders c={c} />
      {missing.map((m) => <Missing key={m.text} text={m.text} />)}
      {split ? <SplitNow split={split} c={c} /> : <OneNow view={view} evs={evs} c={c} />}
    </main>
  );
}
const Missing = ({ text }: { text: string }) => (
  <p class="notice"><Icon n="plane" /><span><b>Flight not added yet.</b> {text}.</span></p>
);

function Current({ e, evs, c }: { e: Ev; evs: Ev[]; c: Ctx }) {
  const end = endOf(evs, e);
  const inAir = e.flight || e.item?.transport;
  return (
    <section class="card current">
      <button class="hit" onClick={() => c.open(e)}>
        <p class="eyebrow"><span class="live" />{inAir ? (e.flight || e.item?.transport === 'flight' ? 'In the air' : 'On the train') : 'Now'}</p>
        <h2>{e.title}</h2>
        {e.flight
          ? <p>Lands in {e.flight.to.city} at <b>{clock(e.end!, e.flight.to.tz)}</b> {e.flight.to.city} time, in {countdown(e.end! - c.now)}</p>
          : <p>{e.end !== null ? <>Until <b>{clock(end, c.trip.timezone)}</b>, {countdown(end - c.now)} left</> : <>Since {clock(e.start, c.trip.timezone)}</>}</p>}
        <Chip status={e.status} note={e.status === 'booked' ? undefined : e.item?.statusNote} />
      </button>
      {!(e.flight || e.item?.transport === 'flight') && <Directions c={c} e={e} />}
    </section>
  );
}

function OneNow({ view, evs, c }: { view: View; evs: Ev[]; c: Ctx }) {
  const { current, next, booked } = view;
  if (!current && !next) return <section class="card next"><h2 class="big">That’s the trip.</h2><p>Everything on the plan is done. The days and bookings are still here to look back on.</p></section>;
  const later = booked && booked !== next ? booked : null;
  const isNextBooked = booked && booked === next;
  const pre = c.now < evs[0].start;
  return <>
    {current && <Current e={current} evs={evs} c={c} />}
    {next && (
      <section class="card next">
        <button class="hit" onClick={() => c.open(next)}>
          <p class="eyebrow">{pre ? 'First up' : isNextBooked ? 'Next, and it’s booked' : 'Next'}{next.day !== view.day || pre ? `, ${dayLabel(next.day)}` : ''}</p>
          <p class="count"><span>in</span> {countdown(next.start - c.now)}</p>
          <h2 class="big">{next.title}</h2>
          {next.flight ? <FlightRoute e={next} /> : <p class="time">{when(next, c.trip)}{next.item?.suggested ? ', suggested' : ''}</p>}
          <Where e={next} c={c} />
          <Chip status={next.status} note={next.item?.statusNote} />
          <Notices e={next} />
        </button>
        <Directions c={c} e={next} wide />
      </section>
    )}
    {pre && <section class="card"><p class="eyebrow">Five stops ahead</p><div class="stops">
      {c.trip.cities.map((x) => <button key={x.id} style={`--accent:${x.accent}`} onClick={() => c.showCity(x.id)}>{x.name.split(' ')[0]}</button>)}
    </div></section>}
    {later && (
      <section class="card later">
        <button class="hit" onClick={() => c.open(later)}>
          <p class="eyebrow">Next booked today</p>
          <h2>{later.title}</h2>
          <p><b>{clock(later.start, later.startZone)}</b>, in {countdown(later.start - c.now)}</p>
          <Chip status="booked" />
        </button>
        <Directions c={c} e={later} />
      </section>
    )}
  </>;
}
function Where({ e, c }: { e: Ev; c: Ctx }) {
  if (e.flight || e.item!.places.length !== 1) return null;
  const p = c.trip.places[e.item!.places[0]];
  return <p class="where">{p.address || `${p.name}, ${p.city}`}</p>;
}

function SplitNow({ split, c }: { split: Split[]; c: Ctx }) {
  const cur = split.map((s) => s.view.current);
  const shared = cur[0] && cur.every((x) => x && x.title === cur[0]!.title && x.start === cur[0]!.start) ? cur[0] : null;
  return <>
    {shared && <Current e={shared} evs={withOption(c.events, split[0].option)} c={c} />}
    <p class="lead">You haven’t picked a plan yet, so here are both.</p>
    <div class="split">
      {split.map(({ option, view }) => {
        const n = view.next, o = c.trip.options.list.find((x) => x.id === option)!;
        return (
          <section class="card next" key={option}>
            <p class="eyebrow">{o.tab}</p>
            {!shared && view.current && <p class="small">Now: {view.current.title}</p>}
            {n && <button class="hit" onClick={() => c.open(n)}>
              <p class="count"><span>in</span> {countdown(n.start - c.now)}</p>
              <h2>{n.title}</h2>
              <p class="time">{when(n, c.trip)}</p>
              <Chip status={n.status} />
            </button>}
            {n && <Directions c={c} e={n} />}
            {view.booked && view.booked !== n && <button class="hit small" onClick={() => c.open(view.booked!)}>Next booked: {view.booked.title}, {clock(view.booked.start, c.trip.timezone)}</button>}
          </section>
        );
      })}
    </div>
  </>;
}

/* ---------- Days ---------- */
export function Days({ c, day, setDay, today }: { c: Ctx; day: string; setDay(d: string): void; today: string }) {
  const strip = useRef<HTMLDivElement>(null);
  const isOpt = c.trip.options.days.includes(day);
  const [tab, setTab] = useState(c.choice ?? c.trip.options.list[0].id);
  useEffect(() => { if (c.choice) setTab(c.choice); }, [c.choice]);
  const opened = useRef(false);
  useLayoutEffect(() => {
    // Move only the strip, and glide unless the screen has just opened.
    const s = strip.current!, b = s.querySelector<HTMLElement>('[aria-current]')!;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    s.scrollTo({ left: b.offsetLeft - s.offsetLeft - (s.clientWidth - b.offsetWidth) / 2, behavior: opened.current && !calm ? 'smooth' : 'auto' });
    opened.current = true;
    const now = day === today && document.querySelector('.timeline .is-now');
    if (now) now.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
  }, [day]);
  const info = c.trip.days.find((d) => d.date === day)!;
  const evs = withOption(c.events, tab);
  const list = evs.filter((e) => e.day === day);
  const cur = nowState(c.trip, c.events, c.now, tab).view.current;
  // The first day is shown early, while it is still the day before where the phone is.
  const started = today !== c.trip.days[0].date || dateIn(c.now, Intl.DateTimeFormat().resolvedOptions().timeZone) >= today;
  const miss = missingFlights(c.trip, c.person).filter((m) => m.day === day);
  const reminders = c.trip.reminders.filter((r) => r.day === day && r.people.includes(c.person));
  return (
    <main>
      <div class="strip" ref={strip} role="group" aria-label="Days">
        {c.trip.days.map((d) => {
          const n = dayName(d.date), city = c.trip.cities.find((x) => x.id === d.city);
          return (
            <button key={d.date} style={city ? `--accent:${city.accent}` : ''} aria-current={d.date === day ? 'date' : undefined} class={started && d.date === today ? 'today' : ''} onClick={() => setDay(d.date)}>
              <small>{n.dow}</small><b>{n.num}</b><small>{started && d.date === today ? 'Today' : n.mon}</small>
            </button>
          );
        })}
      </div>
      <div class="dayview" key={day}>
      <h1>{info.title}</h1>
      {miss.map((m) => <Missing key={m.text} text={m.text} />)}
      {reminders.map((r) => <p class="notice warning" key={r.text}><Icon n="bang" /><span>{r.text}</span></p>)}
      {isOpt && <Options c={c} tab={tab} setTab={setTab} />}
      <ol class="timeline">
        {list.map((e) => <Row key={e.id} e={e} c={c} on={e === cur} past={endOf(evs, e) <= c.now} />)}
      </ol>
      {!list.length && !miss.length && <p class="lead">Nothing on the plan for you this day.</p>}
      </div>
    </main>
  );
}
function Row({ e, c, on, past }: { e: Ev; c: Ctx; on: boolean; past: boolean }) {
  const quiet = e.kind === 'travel' && !e.flight && !e.item?.transport;
  return (
    <li class={`${quiet ? 'quiet' : 'stop'}${on ? ' is-now' : ''}${past ? ' past' : ''}`}>
      <button onClick={() => c.open(e)}>
        <span class="t">{clock(e.start, e.startZone).replace(' ', '\u00a0')}</span>
        <span class="dot"><Icon n={eventIcon(e)} s={quiet ? 14 : 18} /></span>
        <span class="what">
          {on && <em>Now</em>}
          <b>{e.title}</b>
          {e.flight && <small>{when(e, c.trip)}</small>}
          {e.item?.suggested && <small>Suggested time, not from the itinerary</small>}
          <Chip status={e.status} note={e.status === 'booked' ? undefined : e.item?.statusNote} />
          {e.item?.check && e.status !== 'check' && <small class="ask"><Icon n="ask" s={14} />Check before going</small>}
          <RowMarks id={e.id} />
        </span>
      </button>
    </li>
  );
}
function Options({ c, tab, setTab }: { c: Ctx; tab: string; setTab(t: string): void }) {
  const list = c.trip.options.list;
  const o = list.find((x) => x.id === tab)!;
  const chosen = c.choice === tab;
  return (
    <section class="options">
      <dl class="compare">
        <div class="head"><dt /><dd>Option {list[0].id}</dd><dd>Option {list[1].id}</dd></div>
        {list[0].facts.map(([k], i) => i < 2 ? null : <div key={k}><dt>{k}</dt><dd>{list[0].facts[i][1]}</dd><dd>{list[1].facts[i][1]}</dd></div>)}
      </dl>
      <div class="tabs" role="tablist">
        {list.map((x) => <button key={x.id} role="tab" aria-selected={x.id === tab} onClick={() => setTab(x.id)}>{x.tab}{c.choice === x.id && <Icon n="check" s={16} />}</button>)}
      </div>
      {chosen
        ? <div class="chosen"><Icon n="check" /><p>You’re doing {o.tab.replace(':', ',')} on both days.</p><button class="plain" onClick={() => { c.setChoice(null); c.toast('Undone. Both options are open again.'); }}>Undo</button></div>
        : <button class="pick" onClick={() => { c.setChoice(tab); c.toast('Set for both days, on this phone.'); }}>We’re doing this one</button>}
      <p class="small">This is saved on your phone only, so everyone taps it on their own.</p>
    </section>
  );
}

/* ---------- Bookings ---------- */
/** Items after midnight sit under the night before, so say which date they really fall on. */
const night = (e: Ev, c: Ctx) => { const d = dateIn(e.start, c.trip.timezone); return d === e.day ? '' : `, after midnight (${dayLabel(d)})`; };
type Filter = 'all' | 'travel' | 'stays' | 'food' | 'activities';
const FILTERS: [Filter, string][] = [['all', 'All'], ['travel', 'Travel'], ['stays', 'Stays'], ['food', 'Food'], ['activities', 'Activities']];
const group = (e: Ev): Filter => (e.kind === 'travel' ? 'travel' : e.kind === 'food' ? 'food' : e.kind === 'stay' ? 'stays' : 'activities');

export function Bookings({ c }: { c: Ctx }) {
  const [filter, setFilter] = useState<Filter>('all');
  const show = (f: Filter) => filter === 'all' || filter === f;
  const seen = new Set<string>();
  const evs = c.events.filter((e) => {
    if (c.choice && e.option && e.option !== c.choice) return false;
    if (!show(group(e))) return false;
    const k = e.title + e.start; if (seen.has(k)) return false; seen.add(k); return true;
  });
  const todo = evs.filter((e) => !e.item?.alert && ['action', 'warning', 'check'].includes(e.status) && (e.end ?? e.start) > c.now);
  type Entry = { at: number; day: string; ev?: Ev; stay?: Ctx['trip']['cities'][number] };
  const list: Entry[] = [
    ...evs.filter((e) => e.status === 'booked').map((ev) => ({ at: ev.start, day: ev.day, ev })),
    ...c.trip.cities.filter(() => show('stays')).map((s) => ({ at: toInstant(s.stay.checkIn + 'T23:59', c.trip.timezone), day: s.stay.checkIn, stay: s })),
  ];
  list.sort((a, b) => a.day.localeCompare(b.day) || (a.stay ? -1 : b.stay ? 1 : a.at - b.at));
  const miss = show('travel') ? missingFlights(c.trip, c.person) : [];
  let last = '';
  return (
    <main>
      <h1>Bookings</h1>
      <div class="filters" role="group" aria-label="Show">
        {FILTERS.map(([id, label]) => <button key={id} aria-pressed={filter === id} onClick={() => { setFilter(id); window.scrollTo(0, 0); }}>{label}</button>)}
      </div>
      {(todo.length > 0 || miss.length > 0) && <section class="todo">
        <h2>Still to sort out</h2>
        {miss.map((m) => <Missing key={m.text} text={m.text} />)}
        {todo.map((e) => (
          <button class="line" key={e.id} onClick={() => c.open(e)}>
            <small>{dayLabel(e.day)}, {clock(e.start, e.startZone)}{e.option ? `, option ${e.option}` : ''}</small>
            <b>{e.title}</b><Chip status={e.status} note={e.item?.statusNote} />
          </button>
        ))}
      </section>}
      <h2>In date order</h2>
      {list.map((x) => {
        const head = x.day !== last ? <h3 class="dayhead">{dayLabel(x.day)}</h3> : null; last = x.day;
        if (x.stay) {
          const s = x.stay.stay, p = c.trip.places[s.place];
          return <div key={x.stay.id}>{head}<section class="booking" style={`--accent:${x.stay.accent}`}>
            <p class="eyebrow"><Icon n="stay" s={16} />Stay, until {dayLabel(s.checkOut)}</p><b class="name">{p.name}</b>
            <p>{s.checkInTime ? `Check in from ${s.checkInTime}` : 'Check-in time not known'}{s.checkOutTime ? `, out by ${s.checkOutTime}` : ''}</p>
            <Copy value={p.address} label="Address" c={c} />
            <Stay c={c} place={s.place} />
          </section></div>;
        }
        const e = x.ev!, i = e.item;
        const p = i && i.places.length === 1 ? c.trip.places[i.places[0]] : null;
        return <div key={e.id}>{head}<section class="booking">
          <button class="hit" onClick={() => c.open(e)}>
            <p class="eyebrow"><Icon n={eventIcon(e)} s={16} />{e.flight ? e.flight.airline || 'Flight' : clock(e.start, e.startZone) + night(e, c)}</p>
            <b class="name">{e.title}</b>
            {e.flight && <FlightRoute e={e} />}
            <Chip status="booked" note={i?.price} />
            {i?.check && <small class="ask"><Icon n="ask" s={14} />Check before going</small>}
          </button>
          <TicketButtons e={e} />
          {i && codes(i, c)}
          {p?.address && <Copy value={p.address} label={p.name} c={c} />}
        </section></div>;
      })}
    </main>
  );
}
const codes = (i: NonNullable<Ev['item']>, c: Ctx) => codesFor(i, c.person).map((k) => <Copy key={k.value} value={k.value} label={k.label} c={c} />);

/* ---------- City ---------- */
export function CityInfo({ c, city, setCity }: { c: Ctx; city: string; setCity(id: string): void }) {
  const x = c.trip.cities.find((y) => y.id === city)!;
  const s = x.stay, p = c.trip.places[s.place];
  return (
    <main>
      <div class="cities" role="group" aria-label="Cities">
        {c.trip.cities.map((y) => <button key={y.id} style={`--accent:${y.accent}`} aria-current={y.id === city ? 'true' : undefined} onClick={() => setCity(y.id)}>{y.name}</button>)}
      </div>
      <h1>{x.name}</h1>
      <section class="card">
        <p class="eyebrow">Where you’re staying</p>
        <h2>{p.name}</h2>
        <p class="time">{dayLabel(s.checkIn)} to {dayLabel(s.checkOut)}</p>
        <p>{s.checkInTime ? `Check in from ${s.checkInTime}.` : 'Check-in time not known.'}{s.checkOutTime ? ` Check out by ${s.checkOutTime}.` : ''}</p>
        <Copy value={p.address} label="Address" c={c} />
        {s.doorCode && <Copy value={s.doorCode} label="Door code" c={c} />}
        {s.wifiName && <Copy value={s.wifiName} label="Wifi network" c={c} />}
        {s.wifiPassword && <Copy value={s.wifiPassword} label="Wifi password" c={c} />}
        {s.notes && <p class="notes">{s.notes}</p>}
        <Stay c={c} place={s.place} />
      </section>
      {c.trip.emergency && <button class="plain wide" onClick={c.showEmergency}><Icon n="phone" />Emergency numbers</button>}
      <Info t="Heads-up" b={x.headsUp} /><Info t="Getting around" b={x.gettingAround} /><Info t="Daylight" b={x.daylight} />
      {x.more.map((m) => <Info key={m.title} t={m.title} b={m.text} />)}
      <section class="info"><h2>Backup picks</h2><ul>{x.backups.map((b) => <li key={b}>{b}</li>)}</ul></section>
      {x.food && <section class="info"><h2>Food list</h2><p class="small">Hours not checked.</p>{x.food.map((f) => <div key={f.meal}><h3>{f.meal}</h3><p>{f.ideas.join(', ')}</p></div>)}</section>}
    </main>
  );
}
const Info = ({ t, b }: { t: string; b: string }) => <section class="info"><h2>{t}</h2><p>{b}</p></section>;
function Stay({ c, place }: { c: Ctx; place: string }) {
  const p = c.trip.places[place];
  return <a class="go wide" href={mapUrl(p.mapQuery ?? `${p.address}, ${p.city}`, c.maps)} target="_blank" rel="noopener"><Icon n="go" s={22} /><span>Directions</span></a>;
}
