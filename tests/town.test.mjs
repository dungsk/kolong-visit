// The walk through a real neighbourhood: streets, distances, the flyer. Uses the real map files in towns/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as C from '../js/core.js';

const rng = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// a street of 200 m with a lane of 100 m off its middle, and one lane nothing leads to
const toy = { r: [[5, 0, 0, 100, 0, 100, 0], [7, 100, 0, 0, 100], [5, 500, 500, 10, 0], [1, 0, 90, 200, 0]], l: [], k: [], p: [['exit', 100, 100, '1'], ['conv', 200, 0, ''], ['bar', 0, 10, '']] };
test('walking goes along the streets, not through houses', () => {
  const st = C.streets(toy), from = C.closest(st, [0, 0]), r = C.reach(st, from), w = C.walks(toy, st, r, 'exit');
  assert.equal(w[0].m, 200); assert.deepEqual(C.way(r.back, w[0].node).map(i => st.pts[i]), [[0, 0], [100, 0], [100, 100]]);
  assert.deepEqual(st.pts[C.closest(st, [505, 500])], [100, 100]); // the lane that leads nowhere is never offered
});
test('the arrow follows the streets: always walking toward it arrives', () => {
  const m = JSON.parse(readFileSync(new URL('../towns/seongsu.json', import.meta.url))), st = C.streets(m), goal = C.closest(st, [400, 300]), { d, back } = C.reach(st, goal); let v = C.closest(st, [-400, -300]), n = 0;
  while (v !== goal) { const p = C.ahead(st, back, v, 120), w = C.closest(st, p); assert.ok(d[w] < d[v]); v = w; assert.ok(++n < 60); }
});
test('four kilometres an hour', () => { assert.equal(C.minutes(670), 10); assert.equal(C.minutes(5), 1); });
test('the shortest way is never shorter than the crow flies and never beaten by a neighbour', () => {
  const m = JSON.parse(readFileSync(new URL('../towns/seongsu.json', import.meta.url))), st = C.streets(m), a = C.closest(st, [0, 0]), { d } = C.reach(st, a);
  st.pts.forEach((p, i) => { if (!st.ok[i]) return; assert.ok(d[i] >= Math.hypot(p[0] - st.pts[a][0], p[1] - st.pts[a][1]) - .01); for (const [w, l] of st.near[i]) assert.ok(d[i] <= d[w] + l + .01); });
});
for (const f of readdirSync(new URL('../towns/', import.meta.url)).filter(f => f.endsWith('.json'))) test('flyers are fair in ' + f, () => {
  const m = JSON.parse(readFileSync(new URL('../towns/' + f, import.meta.url))), st = C.streets(m), homes = m.a.length >= 5 ? m.a : m.b; let n = 0;
  assert.ok(m.r.some(C.bigRoad), 'no big road at all'); assert.ok(st.ok.filter(Boolean).length > st.pts.length * .8, 'streets fall apart');
  for (let s = 1; s <= 25; s++) {
    const r = rng(s * 91), h = homes[r() * homes.length | 0], home = C.closest(st, [h[0], h[1]]), a = C.around(m, st, home), fl = C.flyer(a, r);
    assert.ok(fl.lines.length >= 4 && fl.lines.length <= 5, 'lines ' + fl.lines.length); assert.equal(new Set(fl.lines.map(l => l.kind)).size, fl.lines.length);
    assert.equal(fl.lines.filter(l => !l.real).length, fl.lies); if (fl.lies >= 2 && fl.lies < fl.lines.length) n++;
    for (const l of fl.lines) if (a[l.kind]?.m) { const said = +l.say.match(/\d+/)[0], real = C.minutes(a[l.kind].m); if (l.real) assert.equal(said, real); else assert.ok(real - said >= 3, `${l.say} real ${real}`); }
  }
  assert.ok(n >= 15, 'only ' + n + ' of 25 homes make a good flyer');
});
test('the ten lanes of 달구벌대로 count as a big road', () => {
  const m = JSON.parse(readFileSync(new URL('../towns/beomeo.json', import.meta.url))), st = C.streets(m); assert.ok(C.around(m, st, C.closest(st, [0, 0])).road < 150);
});
test('a map with one lone shop makes no claim about that kind of shop', () => {
  const st = C.streets(toy), a = p => C.around({ ...toy, p }, st, C.closest(st, [0, 0])).conv; const one = ['conv', 200, 0, ''];
  assert.equal(a([one]), null); assert.equal(C.minutes(a([one, ['conv', 100, 100, 'b'], ['conv', 0, 0, 'c']]).m), 1);
});
test('legs beat luck', () => { const l = { real: false }; assert.equal(C.callScore(l, false, true), 20); assert.equal(C.callScore(l, false, false), 10); assert.equal(C.callScore(l, true, true), 0); });
