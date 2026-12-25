// Runs after `vite build`: encrypts the trip, writes the service worker, then checks nothing readable is left.
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { getKey, tripText, vault } from './trip.mjs';

const dist = 'dist';
const text = tripText();
const trip = JSON.parse(text);
const iv = randomBytes(12);
const c = createCipheriv('aes-256-gcm', Buffer.from(getKey(), 'base64'), iv);
const data = Buffer.concat([c.update(JSON.stringify(trip), 'utf8'), c.final(), c.getAuthTag()]).toString('base64');
writeFileSync(join(dist, 'data.json'), JSON.stringify({ v: 1, salt: vault.salt, iterations: vault.iterations, iv: iv.toString('base64'), data }));

const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const files = () => walk(dist).map((f) => relative(dist, f)).filter((f) => !['sw.js', '.nojekyll', 'robots.txt'].includes(f)).sort();

const build = sha(files().map((f) => sha(readFileSync(join(dist, f)))).join()).slice(0, 12);
const html = join(dist, 'index.html');
writeFileSync(html, readFileSync(html, 'utf8').replace('name="build" content="dev"', `name="build" content="${build}"`));
const list = Object.fromEntries(files().map((f) => [f, sha(readFileSync(join(dist, f)))]));
writeFileSync(join(dist, 'sw.js'), readFileSync('src/sw.js', 'utf8').replace('__BUILD__', build).replace('__FILES__', JSON.stringify(list, null, 1)));

// Every name, place, address, code, title and phone number from the trip must be absent.
const secrets = new Set();
const add = (s) => { if (s && s.length >= 4) secrets.add(s.toLowerCase()); };
trip.people.forEach((p) => add(p.name));
Object.values(trip.places).forEach((p) => { add(p.name); add(p.city); add(p.address); add(p.address.split(',')[0]); });
trip.items.forEach((i) => { add(i.title); add(i.phone); add(i.price); (i.codes ?? []).forEach((k) => add(k.value)); });
trip.flights.forEach((f) => { add(f.number); add(f.number.replace(' ', '')); add(f.code); add(f.from.city); });
trip.cities.forEach((x) => { add(x.name); add(x.stay.doorCode); add(x.stay.wifiName); add(x.stay.wifiPassword); });
trip.days.forEach((d) => add(d.date));
(trip.links ?? []).forEach((l) => { add(l.url); add(l.url.split('/d/')[1]?.split('/')[0]); });
Object.values(trip.apps ?? {}).forEach((a) => { add(a.name); add(a.open); add(a.store); add(a.android); });
(trip.emergency?.missions ?? []).forEach((m) => { add(m.country); add(m.address); add(m.phone); add(m.afterHours); });
const generic = new Set(['lunch', 'dinner', 'brunch', 'coffee', 'home', 'alarm', 'security', 'forum', 'free']);
// The PDF library is public code with words of its own, so only what is not in its source counts there.
const library = ['pdf.min.mjs', 'pdf.worker.min.mjs'].map((f) => readFileSync(`node_modules/pdfjs-dist/legacy/build/${f}`, 'utf8').toLowerCase()).join('\n');
const leaks = [];
for (const f of walk(dist)) {
  if (/\.(woff2|png)$/.test(f)) continue;
  let body = readFileSync(f, 'utf8').toLowerCase().replaceAll('revokeobjecturl', '');
  // Four random base64 letters can spell a word, so the ciphertext itself is left out of the search.
  if (f.endsWith('data.json')) body = body.replace(data.toLowerCase(), '');
  for (const s of secrets) if (!generic.has(s) && body.includes(s) && !(/^pdf[.-]/.test(basename(f)) && library.includes(s))) leaks.push(`${f}: "${s}"`);
}
if (leaks.length) { console.error('Readable trip details in the output:\n' + leaks.join('\n')); process.exit(1); }
console.log(`Sealed build ${build}. Checked ${secrets.size} private strings: none are readable in dist/.`);
