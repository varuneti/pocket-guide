import { expect, test } from 'vitest';
import { deriveKey, open, seal } from './crypto';
import { clock, countdown, dateIn, span, toInstant } from './time';
import { eventFile } from './calendar';

test('seal and open, wrong passphrase fails', async () => {
  const v = { salt: 'AAAAAAAAAAAAAAAAAAAAAA==', iterations: 1000 };
  const key = await deriveKey('correct horse', v);
  expect(await deriveKey(' correct horse ', v)).toBe(key);
  const s = await seal('{"héllo":"ő"}', key, v);
  expect(JSON.stringify(s)).not.toContain('llo');
  expect(await open(s, key)).toBe('{"héllo":"ő"}');
  await expect(open(s, await deriveKey('wrong', v))).rejects.toThrow();
});
test('zones and labels do not depend on the device', () => {
  const t = toInstant('2020-02-10T13:50', 'America/Los_Angeles');
  expect(new Date(t).toISOString()).toBe('2020-02-10T21:50:00.000Z');
  expect(clock(t, 'Europe/Berlin')).toBe('10:50 PM');
  expect(dateIn(t + 2 * 3600_000, 'Europe/Berlin')).toBe('2020-02-11');
  expect(countdown(59_000)).toBe('1m');
  expect(countdown(26 * 3600_000)).toBe('1d 2h');
  const a = toInstant('2020-02-12T11:30', 'Europe/Berlin');
  expect(span(a, a + 1800_000, 'Europe/Berlin')).toBe('11:30 AM – 12:00 PM');
  expect(span(a, a + 600_000, 'Europe/Berlin')).toBe('11:30 – 11:40 AM');
});
test('a calendar event rings at a real moment, in lines of 75 bytes at most', () => {
  const at = toInstant('2020-02-10T10:00', 'Europe/Berlin');
  const f = eventFile({ id: 'a', at, title: 'Zażółć, gęślą; jaźń '.repeat(6), notes: 'one\ntwo', url: 'https://example.com/' }, at);
  expect(f).toContain('DTSTART:20200210T090000Z\r\n');
  expect(f).toContain('TRIGGER:PT0S');
  expect(f).toContain('one\\ntwo');
  for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  expect(f.replace(/\r\n /g, '')).toContain('Zażółć\\, gęślą\\; jaźń Zażółć');
});
