// The auction: who is paid, in which order. Every expected sum was worked out by hand from the law, not from the code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { auction, smallRule, standsFrom, dayAfter, PLACES } from '../js/core.js';
import { CASES, outcome } from '../js/deeds.js';

const bank = (amount, date, who = '은행') => ({ kind: 'mortgage', who, amount, date });
const me = (amount, day, more) => ({ kind: 'tenant', who: '코롱', amount, moved: day, reported: day, stamped: day, ...more });
const got = (price, claims, region) => auction({ price, region, claims }).rows.map(r => r.got);

test('the older mortgage is paid first, the tenant takes what is left', () => {
  assert.deepEqual(got(24000, [bank(15000, '2024-01-10'), me(18000, '2025-03-02')]), [15000, 9000]);
  assert.deepEqual(got(24000, [me(18000, '2025-03-02'), bank(15000, '2025-05-10')]), [18000, 6000]);
});
test('moving in and a new mortgage on the same day: the bank wins, because the tenant starts at midnight', () => {
  assert.equal(standsFrom({ moved: '2026-02-28', reported: '2026-02-28' }), '2026-03-01'); assert.equal(dayAfter('2025-12-31'), '2026-01-01');
  assert.deepEqual(got(20000, [me(18000, '2026-03-02'), bank(12000, '2026-03-02')]), [8000, 12000]);
  assert.deepEqual(got(20000, [me(18000, '2026-03-02'), bank(12000, '2026-03-03')]), [18000, 2000]); // registered in the daytime of the day that began with the tenant
  assert.deepEqual(got(20000, [me(18000, '2026-03-02', { stamped: '2026-03-20' }), bank(12000, '2026-03-10')]), [8000, 12000], 'the stamp came late');
  assert.deepEqual(got(20000, [me(18000, '2026-03-02', { reported: '2026-03-09' }), bank(12000, '2026-03-05')]), [8000, 12000], 'the report came late');
  assert.deepEqual(got(15000, [me(20000, '2026-03-02', { stamped: '2026-03-10' }), bank(10000, '2026-03-10')]), [10000, 5000], 'the same day shares by the sums owed');
});
test('small deposits: the table of the day the first mortgage was registered', () => {
  const rule = (p, d) => { const r = smallRule(p, d); return r && [r.limit, r.share]; };
  assert.deepEqual(rule('seoul', '2023-02-21'), [16500, 5500]); assert.deepEqual(rule('seoul', '2023-02-20'), [15000, 5000]); assert.deepEqual(rule('seoul', '2021-05-10'), [11000, 3700]); assert.deepEqual(rule('seoul', '2010-07-26'), [7500, 2500]);
  assert.equal(rule('seoul', '2010-07-25'), null); assert.deepEqual(rule('other', undefined), [7500, 2500]); assert.deepEqual(rule('yongin', '2017-01-01'), [6000, 2000]); assert.deepEqual(rule('yongin', '2019-01-01'), [10000, 3400]); assert.deepEqual(rule('gimpo', '2019-01-01'), [6000, 2000]); assert.deepEqual(rule('gimpo', '2022-01-01'), [13000, 4300]);
  assert.ok(PLACES.every(p => p[2].length === 6));
  assert.deepEqual(got(20000, [bank(20000, '2023-06-01'), me(16500, '2025-03-02')]), [14500, 5500]); assert.deepEqual(got(20000, [bank(20000, '2023-06-01'), me(16600, '2025-03-02')]), [20000, 0]);
  assert.deepEqual(got(20000, [bank(20000, '2019-06-01'), me(12000, '2025-03-02')]), [20000, 0], 'the old table said 110 million won');
  assert.deepEqual(got(20000, [bank(20000, '2023-06-01'), me(5000, '2025-03-02', { stamped: null })]), [15000, 5000], 'no stamp is needed for the small part'); assert.deepEqual(got(20000, [me(5000, '2025-03-02', { reported: null })]), [0]);
});
test('small deposits never take more than half of the price, and share that half', () => {
  assert.deepEqual(got(8000, [bank(9000, '2023-06-01'), me(5500, '2025-03-02')]), [4000, 4000]);
  assert.deepEqual(got(18000, [bank(20000, '2023-06-01'), me(10000, '2025-03-02'), me(5500, '2025-04-02'), me(5500, '2025-05-02')]), [9000, 3000, 3000, 3000]);
  assert.deepEqual(got(12000, [bank(20000, '2023-06-01'), me(3000, '2025-03-02'), me(9000, '2025-04-02')]), [6001, 2117, 3882]); // 6000 * 3000/8500 and 6000 * 5500/8500, the crumb goes on down the line
});
test('a tenant who came after a registered, unpaid tenant has no small part', () => {
  const old = { kind: 'tenant', who: '앞 사람', amount: 11000, moved: '2023-04-01', reported: '2023-04-01', stamped: '2023-04-01', registered: '2025-05-01' };
  assert.deepEqual(got(15000, [old, me(9000, '2026-03-02')]), [11000, 4000]); assert.deepEqual(got(12000, [old, me(9000, '2026-03-02')]), [11000, 1000]);
});
test('taxes: income tax by its day, the tax on this home first unless the tenant was stamped earlier', () => {
  const tax = (amount, date, own) => ({ kind: 'tax', who: '세금', amount, date, own });
  assert.deepEqual(got(20000, [tax(9000, '2025-05-31'), me(18000, '2026-03-02')]), [9000, 11000]); assert.deepEqual(got(20000, [tax(9000, '2026-05-31'), me(18000, '2026-03-02')]), [2000, 18000]);
  assert.deepEqual(got(20000, [tax(1000, '2025-11-20', true), bank(5000, '2024-01-01'), me(18000, '2026-03-02')]), [1000, 5000, 14000]); // older than the stamp: before everybody
  assert.deepEqual(got(20000, [tax(1000, '2026-11-20', true), bank(5000, '2024-01-01'), me(18000, '2026-03-02')]), [0, 5000, 15000]); // newer: the tenant takes its place, the bank gets the same
  assert.deepEqual(got(20000, [tax(1000, '2026-11-20', true), bank(5000, '2024-01-01'), me(17000, '2026-03-02')]), [0, 5000, 15000]);
});
test('a tenant from before the first mortgage may stay, one who signed with the wrong person gets nothing, and no money appears', () => {
  const a = auction({ price: 15000, claims: [me(18000, '2025-03-02'), bank(9000, '2025-06-01')] }); assert.equal(a.rows[0].stays, true); assert.equal(auction({ price: 15000, claims: [me(18000, '2025-03-02'), bank(9000, '2025-03-02')] }).rows[0].stays, false);
  assert.deepEqual(got(20000, [bank(5000, '2024-01-01'), me(9000, '2025-03-02', { void: true })]), [5000, 0]);
  let s = 5; const rnd = n => (s = s * 16807 % 2147483647) % n, day = () => `20${12 + rnd(14)}-0${1 + rnd(9)}-1${rnd(10)}`;
  for (let k = 0; k < 500; k++) {
    const claims = Array.from({ length: 1 + rnd(6) }, () => [() => bank(1 + rnd(30000), day()), () => me(1 + rnd(20000), day(), { stamped: rnd(4) ? day() : null }), () => ({ kind: 'tax', who: 't', amount: 1 + rnd(3000), date: day(), own: !!rnd(2) })][rnd(3)]()), price = 1 + rnd(60000), r = auction({ price, claims });
    assert.equal(r.rows.reduce((x, c) => x + c.got, 0) + r.left, price); assert.ok(r.rows.every(c => c.got >= 0 && c.got <= c.amount)); assert.ok(r.left === 0 || r.rows.every(c => c.kind !== 'mortgage' || c.got === c.amount));
  }
});
test('every case in the game ends the way its story says', () => {
  const kept = Object.fromEntries(CASES.map(c => [c.id, ['sign', 'term'].map(k => { const o = outcome(c, k); return o.kept; })]));
  assert.deepEqual(kept, { loan: [2400, 2400], cousin: [0, 20000], moving: [7400, 20000], unpaid: [4000, 4000], clean: [25000, 25000], trust: [0, 0], rooms: [5000, 5000], tax: [11800, 20000], small: [5000, 5000] });
  for (const c of CASES) { const lines = c.papers.flatMap(p => p.rows).filter(r => r.bad); assert.equal(lines.length, c.id === 'clean' ? 0 : 1, c.id); for (const p of c.papers) for (const r of p.rows) assert.ok(r.bad || r.not || r.head, `${c.id}: every line answers when it is tapped: ${r.t}`); }
});
