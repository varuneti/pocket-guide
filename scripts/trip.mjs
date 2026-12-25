// Shared by the build scripts: finds the private data and the key.
import { readFileSync, existsSync } from 'node:fs';
import { pbkdf2Sync } from 'node:crypto';
export const vault = JSON.parse(readFileSync('vault.json', 'utf8'));
export const tripText = () => {
  if (!existsSync('private/trip.json')) throw new Error('private/trip.json is missing. Copy your own trip.json there first.');
  const text = readFileSync('private/trip.json', 'utf8');
  try { JSON.parse(text); } catch (e) { throw new Error('private/trip.json is not valid JSON: ' + e.message); }
  return text;
};
/** GUIDE_PASSPHRASE, private/passphrase.txt, or an already derived key in private/key.txt. */
export function getKey() {
  const file = (f) => (existsSync(f) ? readFileSync(f, 'utf8').trim() : '');
  const pass = (process.env.GUIDE_PASSPHRASE || file('private/passphrase.txt')).trim();
  if (pass) return pbkdf2Sync(pass.normalize('NFKC'), Buffer.from(vault.salt, 'base64'), vault.iterations, 32, 'sha256').toString('base64');
  const key = file('private/key.txt');
  if (key && Buffer.from(key, 'base64').length === 32) return key;
  throw new Error('No passphrase. Put it in private/passphrase.txt or set GUIDE_PASSPHRASE.');
}
