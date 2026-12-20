import test from 'node:test';
import assert from 'node:assert/strict';
import { deal, clock, gradeOf, KINDS } from '../js/quick-data.js';

const dice = seed => { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; };
const FINE = ['clean', 'loanOk', 'erased', 'after'];
test('what each kind of home teaches is what the auction says, and never by a hair', () => {
  for (const k of KINDS) for (let i = 1; i <= 400; i++) {
    const d = deal(20, dice(i * 977), k); assert.equal(d.safe, FINE.includes(k), `${k} ${JSON.stringify(d)}`);
    if (!d.safe) assert.ok(d.kept <= d.deposit * .9, `${k} loses only ${d.deposit - d.kept} of ${d.deposit}`);
    if (k === 'loanOk') assert.ok((d.first + d.deposit) / d.price <= .75);
    if (k === 'loanBad') assert.ok((d.first + d.deposit) / d.price >= .9);
  }
});
test('traps come in slowly and about half of the homes are fine', () => {
  const at = r => { const o = {}; for (let i = 1; i <= 2000; i++) { const d = deal(r, dice(i * 977)); o[d.kind] = (o[d.kind] || 0) + 1; } return o; };
  assert.deepEqual(Object.keys(at(0)).sort(), ['clean', 'loanBad', 'loanOk']); assert.deepEqual(Object.keys(at(15)).sort(), [...KINDS].sort());
  for (const r of [0, 4, 8, 15]) { const o = at(r), fine = FINE.reduce((a, k) => a + (o[k] || 0), 0); assert.ok(fine > 800 && fine < 1050, `${r}: ${fine}`); }
});
test('the clock gets shorter but stays readable, and every score has a title', () => {
  assert.equal(clock(0), 15); assert.equal(clock(50), 6); assert.equal(gradeOf(0)[1], 'mungchi'); assert.equal(gradeOf(99)[3], '너 사장이 피하는 사람');
});
