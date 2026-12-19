// npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as C from '../js/core.js';
import { GROUPS, ITEMS } from '../js/checks.js';

const I = [{ id: 'a', t: '소유자가 맞다', stop: 1, ask: '소유자이신가요?' }, { id: 'b', t: '물이 세다', ask: '수압을 손볼 수 있나요?' }, { id: 'c', t: '햇볕이 든다' }];
const home = (checks, o = {}) => ({ key: 'x', name: '집', made: 1, checks, ...o });

test('money is written the way people say it', () => {
  for (const [n, s] of [[0, '0원'], [55, '55만 원'], [1000, '1,000만 원'], [10000, '1억 원'], [12500, '1억 2,500만 원'], [200050, '20억 50만 원']]) assert.equal(C.money(n), s);
  for (const [s, n] of [['1,000', 1000], ['', 0], ['만', 0], [' 55만원', 55], ['1억 2,500', 12500], ['2억', 20000]]) assert.equal(C.readMoney(s), n, s);
});

test('counting what was looked at; answers to checks that no longer exist do not count', () => {
  assert.deepEqual(C.tally(home({ a: { s: 'ok' }, b: { s: 'bad' }, old: { s: 'bad' } }), I), { ok: 1, bad: 1, left: 1, stop: 0 });
  assert.deepEqual(C.tally(home({ a: { s: 'bad' } }), I), { ok: 0, bad: 1, left: 2, stop: 1 });
  assert.deepEqual(C.tally(home(undefined), I), { ok: 0, bad: 0, left: 3, stop: 0 });
});

test('the verdict warns first, and never calls a half-checked home fine', () => {
  const v = checks => C.verdict(C.tally(home(checks), I)).mood;
  assert.equal(v({}), 'start'); assert.equal(v({ c: { s: 'ok' } }), 'half');
  assert.equal(v({ a: { s: 'bad' }, b: { s: 'ok' }, c: { s: 'ok' } }), 'stop');
  assert.equal(v({ a: { s: 'ok' }, b: { s: 'bad' }, c: { s: 'ok' } }), 'some');
  assert.equal(v({ a: { s: 'ok' }, b: { s: 'ok' }, c: { s: 'ok' } }), 'good');
});

test('the message to the landlord: only what went wrong and can be asked, with the note', () => {
  assert.equal(C.askText(home({ a: { s: 'ok' }, b: { s: 'bad', note: '샤워기 졸졸' }, c: { s: 'bad' } }), I),
    '안녕하세요. 보고 온 집에 대해 여쭤볼 게 있어요.\n\n1. 수압을 손볼 수 있나요? (샤워기 졸졸)');
  assert.equal(C.askText(home({ c: { s: 'bad' } }), I), '');
});

test('homes in order: a home to stop at goes last, then fewer problems, then the newer one', () => {
  const l = [home({ a: { s: 'bad' } }, { key: 'stop' }), home({ b: { s: 'bad' }, a: { s: 'ok' } }, { key: 'one' }), home({ a: { s: 'ok' } }, { key: 'old', made: 1 }), home({ a: { s: 'ok' } }, { key: 'new', made: 2 })];
  assert.deepEqual(C.ranked(l, I).map(h => h.key), ['new', 'old', 'one', 'stop']);
});

test('the checklist: unique ids, every item says how, links go to real articles', async () => {
  assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length);
  assert.deepEqual(GROUPS.map(g => g.id), ['before', 'out', 'in', 'water', 'deal']);
  for (const i of ITEMS) { assert.ok(i.t && i.how, i.id); assert.doesNotMatch(i.t + i.how, /[—→]/); if (i.read) assert.ok(['papers', 'movein', 'twoyears'].includes(i.read), i.id); }
});

test('core provides what the shared drive.js and shell.js import', async () => {
  for (const f of ['drive', 'shell']) {
    const src = await readFile(new URL(`../js/${f}.js`, import.meta.url), 'utf8');
    for (const n of src.match(/import \{([^}]+)\} from '\.\/core\.js'/)[1].split(',').map(s => s.trim())) assert.equal(typeof C[n], 'function', n);
  }
});

test('two devices: the later edit wins and a deletion travels', () => {
  const mine = { a: { v: 1, updated: 5 }, b: { v: 1, updated: 9 } };
  assert.deepEqual(C.mergeFile(mine, 'f', { a: { deleted: true, updated: 7 }, b: { v: 0, updated: 2 } }, () => 'f'), { changed: true, push: true });
  assert.equal(mine.a.deleted, true); assert.equal(mine.b.v, 1);
});
