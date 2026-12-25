import { render } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import './styles.css';
import type { Trip } from './types';
import { deriveKey, open as unseal, type Sealed } from './crypto';
import { eventsFor, nowState, type Ev } from './plan';
import { clock, toInstant } from './time';
import { Icon, type IconName } from './icons';
import { Detail, Sheet, useClock, type Ctx } from './ui';
import { Bookings, CityInfo, Days, Now } from './screens';
import { Emergency, Links, NotesList } from './extras';
import { UPDATED, startUpdates } from './update';
import { android, askInstall, onInstallable } from './platform';
import * as store from './store';

const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
let sealed: Promise<Sealed> | null = null;
const loadSealed = () => (sealed ??= fetch(import.meta.env.BASE_URL + 'data.json').then((r) => {
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}).catch((e) => { sealed = null; throw e; }));

type Gate = 'loading' | 'install' | 'locked' | 'offline' | 'ready';

function App() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [gate, setGate] = useState<Gate>('loading');
  const unlock = async (key: string) => {
    const t = JSON.parse(await unseal(await loadSealed(), key)) as Trip;
    store.set('key', key);
    setTrip(t); setGate('ready');
  };
  const begin = async () => {
    if (!standalone && !store.get('inBrowser')) return setGate('install');
    const key = store.get('key');
    try { await loadSealed(); } catch { return setGate('offline'); }
    if (!key) return setGate('locked');
    try { await unlock(key); } catch { store.set('key', null); setGate('locked'); }
  };
  useEffect(() => { void begin(); }, []);
  if (gate === 'loading') return null;
  if (gate === 'install') return <Install onSkip={() => { store.set('inBrowser', '1'); void begin(); }} />;
  if (gate === 'offline') return (
    <Welcome title="Connect once to get started"><p>The guide needs signal the first time it opens. After that it works offline.</p><button class="pick" onClick={() => void begin()}>Try again</button></Welcome>
  );
  if (gate === 'locked' || !trip) return <Unlock unlock={unlock} />;
  return <Guide trip={trip} />;
}

const Welcome = ({ title, children }: { title: string; children: preact.ComponentChildren }) => (
  <main class="welcome"><img src={import.meta.env.BASE_URL + 'icon-180.png'} width="72" height="72" alt="" /><h1>{title}</h1>{children}</main>
);

function Install({ onSkip }: { onSkip(): void }) {
  const [ready, setReady] = useState(false);
  useEffect(() => onInstallable(() => setReady(true)), []);
  if (android) return (
    <Welcome title="Install it first">
      <p>It opens faster from your Home screen and works without signal.</p>
      {ready && <button class="pick" onClick={() => { setReady(false); void askInstall(); }}>Install</button>}
      <ol class="steps">
        <li><Icon n="more" s={26} /><span>{ready ? 'If that button does nothing, tap' : 'In Chrome, tap'} <b>⋮</b> next to the address.</span></li>
        <li><Icon n="plus" s={26} /><span>Tap <b>Install and create shortcut</b> or <b>Add to Home screen</b>, then <b>Install</b>.</span></li>
        <li><Icon n="now" s={26} /><span>Open <b>Pocket Guide</b> from your Home screen while you still have signal.</span></li>
      </ol>
      <button class="plain wide" onClick={onSkip}>Use it in the browser instead</button>
    </Welcome>
  );
  return (
    <Welcome title="Add to Home Screen first">
      <p>It opens faster from there and works without signal.</p>
      <ol class="steps">
        <li><Icon n="share" s={26} /><span>In Safari, tap <b>Share</b>. If you don’t see it, tap the <b>•••</b> button first.</span></li>
        <li><Icon n="plus" s={26} /><span>Scroll down and tap <b>Add to Home Screen</b>. If there is an <b>Open as Web App</b> switch, leave it on.</span></li>
        <li><Icon n="now" s={26} /><span>Open <b>Pocket Guide</b> from your Home Screen while you still have signal.</span></li>
      </ol>
      <button class="plain wide" onClick={onSkip}>Use it in the browser instead</button>
    </Welcome>
  );
}

function Unlock({ unlock }: { unlock(k: string): Promise<void> }) {
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'wrong'>('idle');
  return (
    <Welcome title="Enter the passphrase">
      <form onSubmit={async (ev) => {
        ev.preventDefault();
        setState('busy');
        try { await unlock(await deriveKey(text, await loadSealed())); } catch { setState('wrong'); }
      }}>
        <label for="pass">You only need it once on this phone.</label>
        <input id="pass" type="text" value={text} onInput={(e) => { setText(e.currentTarget.value); setState('idle'); }}
          autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck={false} enterkeyhint="go" aria-describedby="pass-msg" />
        <p id="pass-msg" role="alert" class="err">{state === 'wrong' ? 'That didn’t open it. Check capitals and spaces, then try again.' : ''}</p>
        <button class="pick" disabled={!text.trim() || state === 'busy'}>{state === 'busy' ? 'Opening…' : 'Open the guide'}</button>
      </form>
    </Welcome>
  );
}

type Tab = 'now' | 'days' | 'bookings' | 'city';
const TABS: [Tab, IconName, string][] = [['now', 'now', 'Now'], ['days', 'days', 'Days'], ['bookings', 'ticket', 'Bookings'], ['city', 'city', 'City']];

function Guide({ trip }: { trip: Trip }) {
  const known = (id: string | null) => (trip.people.some((p) => p.id === id) ? id : null);
  const [person, setPersonState] = useState(known(store.get('person')));
  const setPerson = (id: string) => { store.set('person', id); setPersonState(id); };
  if (!person) return (
    <Welcome title="Who are you?">
      <p>This decides which flights you see. You can change it later.</p>
      <div class="people">{trip.people.map((p) => <button key={p.id} onClick={() => setPerson(p.id)}>{p.name}</button>)}</div>
    </Welcome>
  );
  return <Main trip={trip} person={person} setPerson={setPerson} />;
}

function Main({ trip, person, setPerson }: { trip: Trip; person: string; setPerson(p: string): void }) {
  const [offset, setOffset] = useState(0);
  const now = useClock(offset);
  const [tab, setTab] = useState<Tab>('now');
  const saved = store.get('choice');
  const [choice, setChoiceState] = useState(trip.options.list.some((o) => o.id === saved) ? saved : null);
  const [maps, setMapsState] = useState<'apple' | 'google'>(android || store.get('maps') === 'google' ? 'google' : 'apple');
  const [detail, setDetail] = useState<Ev | null>(null);
  const [settings, setSettings] = useState(false);
  const [extra, setExtra] = useState<'emergency' | 'notes' | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const toast = (t: string) => setMsg(t);
  const toastBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!msg) return;
    // A popover opened last sits above an open sheet. Older phones without popovers still show it in the page.
    const box = toastBox.current!;
    box.showPopover?.();
    const id = setTimeout(() => setMsg(null), msg === UPDATED ? 8000 : 3500);
    return () => { clearTimeout(id); box.hidePopover?.(); };
  }, [msg]);
  const [fresh, setFresh] = useState(false);
  useEffect(() => startUpdates(toast, () => setFresh(true)), []);

  const events = useMemo(() => eventsFor(trip, person), [trip, person]);
  const today = nowState(trip, events, now, choice).view.day;
  const [picked, setDay] = useState<string | null>(null);
  const day = picked ?? today;
  const cityOf = (d: string) => trip.days.find((x) => x.date === d)?.city;
  const here = trip.cities.find((x) => x.id === cityOf(today));
  const [cityPick, setCity] = useState<string | null>(null);
  const city = cityPick ?? here?.id ?? trip.cities[0].id;
  const shown = tab === 'city' ? trip.cities.find((x) => x.id === city) : tab === 'days' ? trip.cities.find((x) => x.id === cityOf(day)) : here;
  const go = (t: Tab) => { setTab(t); if (t === 'days') setDay(null); if (t === 'city') setCity(null); window.scrollTo(0, 0); };
  const name = trip.people.find((p) => p.id === person)!.name;

  const c: Ctx = {
    trip, person, now, events, choice, maps, toast, open: setDetail, showEmergency: () => setExtra('emergency'),
    showCity: (id) => { setTab('city'); setCity(id); window.scrollTo(0, 0); },
    setChoice: (o) => { store.set('choice', o); setChoiceState(o); },
  };
  return (
    <div class="app" style={shown ? `--accent:${shown.accent}` : ''}>
      <header>
        <div><b>{here?.name ?? 'In Europe'}</b><span>{clock(now, trip.timezone)}</span></div>
        <button class="who" onClick={() => setSettings(true)} aria-label={`You are ${name}. Open settings`}>{name}</button>
      </header>
      {offset !== 0 && <button class="preview" onClick={() => setOffset(0)}>Showing a pretend time. Tap to go back to now.</button>}
      {tab === 'now' && <Now c={c} />}
      {tab === 'days' && <Days key={person} c={c} day={day} setDay={setDay} today={today} />}
      {tab === 'bookings' && <Bookings c={c} />}
      {tab === 'city' && <CityInfo c={c} city={city} setCity={setCity} />}
      {fresh && <button class="fresh" onClick={() => location.reload()}>A new version is ready. <b>Update</b></button>}
      <nav aria-label="Main">
        {TABS.map(([id, icon, label]) => <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => go(id)}><Icon n={icon} s={24} />{label}</button>)}
      </nav>
      {extra === 'emergency' && <Sheet label="Emergency" onClose={() => setExtra(null)}><Emergency c={c} city={(tab === 'city' ? city : here?.id) ?? ''} /></Sheet>}
      {extra === 'notes' && <Sheet label="Your notes" onClose={() => setExtra(null)}><h2>Your notes</h2><NotesList c={c} /></Sheet>}
      {detail && <Detail e={detail} c={c} onClose={() => setDetail(null)} />}
      {settings && (
        <Sheet label="Settings" onClose={() => setSettings(false)}>
          <div class="shortcuts">
            {trip.emergency && <button class="plain" onClick={() => setExtra('emergency')}><Icon n="phone" />Emergency</button>}
            <button class="plain" onClick={() => setExtra('notes')}><Icon n="note" />Your notes</button>
          </div>
          <Links c={c} />
          <h2>You are</h2>
          <div class="people">{trip.people.map((p) => <button key={p.id} aria-pressed={p.id === person} onClick={() => { setPerson(p.id); setDay(null); }}>{p.name}</button>)}</div>
          {!android && <h2>Open directions in</h2>}
          {!android && <div class="people">{(['apple', 'google'] as const).map((m) => <button key={m} aria-pressed={maps === m} onClick={() => { store.set('maps', m); setMapsState(m); }}>{m === 'apple' ? 'Apple Maps' : 'Google Maps'}</button>)}</div>}
          <h2>Try another time</h2>
          <label class="small" for="at">See what the app will show at a moment in the trip, in European time. It resets when you close the app.</label>
          <input id="at" type="datetime-local" min="2026-01-01T00:00" onChange={(e) => {
            const v = e.currentTarget.value; if (v) { setOffset(toInstant(v.slice(0, 16), trip.timezone) - Date.now()); setDay(null); }
          }} />
          {offset !== 0 && <button class="plain wide" onClick={() => setOffset(0)}>Back to the real time</button>}
        </Sheet>
      )}
      <div class="toast" role="status" popover="manual" ref={toastBox}>{msg && <span>{msg}</span>}</div>
    </div>
  );
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js', { scope: import.meta.env.BASE_URL, updateViaCache: 'none' }).catch(() => {});
  void navigator.storage?.persist?.().catch(() => {});
}
render(<App />, document.getElementById('app')!);
