import { expect, test } from 'vitest';
import { deriveKey, open, seal } from './crypto';
import { clock, countdown, dateIn, span, toInstant } from './time';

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
