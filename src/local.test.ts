import { beforeEach, expect, test, vi } from 'vitest';
import { allNotes, getNote, isDone, setDone, setNote } from './local';

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); }, key: (i: number) => [...data.keys()][i] ?? null,
    get length() { return data.size; },
  });
});
const note = (id: string, text: string, day = '2020-01-01') => setNote({ id, title: 'Title ' + id, day, text });

test('checkmarks and notes are separate per item and can be undone', () => {
  setDone('a', true); note('a', 'window seat');
  expect([isDone('a'), isDone('b'), getNote('a'), getNote('b')]).toEqual([true, false, 'window seat', '']);
  setDone('a', false); note('a', '  ');
  expect(data.size).toBe(0);
});
test('a note stays readable when its item is gone, in day order', () => {
  note('later', 'two', '2020-01-02'); note('gone', 'one');
  data.set('pocket-guide:key', 'k');
  expect(allNotes().map((n) => [n.id, n.title, n.text])).toEqual([['gone', 'Title gone', 'one'], ['later', 'Title later', 'two']]);
});
test('says so when the phone refuses to save', () => {
  vi.stubGlobal('localStorage', { setItem() { throw new Error('full'); }, getItem() { throw new Error('blocked'); } });
  expect(note('a', 'x')).toBe(false);
  expect(getNote('a')).toBe('');
});
