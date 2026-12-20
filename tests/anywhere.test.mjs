// Maps of any place, made from vector tiles: streets that meet must stay joined, whatever the tile maker cut away.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/core.js';
import { join, build, tilesFor, mvt } from '../js/anywhere.js';
import { TOWNS } from '../js/towns.js';
import { existsSync } from 'node:fs';

const net = ways => C.streets({ r: join(ways).map(w => [5, ...w.p.flatMap((q, i) => i ? [q[0] - w.p[i - 1][0], q[1] - w.p[i - 1][1]] : q)]) }), walk = (st, a, b) => C.reach(st, C.closest(st, a)).d[C.closest(st, b)], way = (level, ...p) => ({ level, p }), about = (d, m) => assert.ok(Math.abs(d - m) <= 2, `${d} is not about ${m}`); // corners sit on whole metres
test('a lane that ends on a long straight street is joined to it', () => about(walk(net([way('0', [0, 0], [200, 0]), way('0', [80.4, .7], [80.4, 60])]), [200, 0], [80, 60]), 180));
test('two streets that cross are joined, a street under a bridge is not', () => {
  assert.equal(walk(net([way('0', [0, 0], [200, 0]), way('0', [100, -50], [100, 50])]), [0, 0], [100, 50]), 150);
  const st = net([way('0', [0, 0], [200, 0]), way('bridge1', [100, -50], [100, 50])]); assert.deepEqual(st.ok, [true, true, false, false]);
});
test('a bridge is reached from its ends', () => about(walk(net([way('0', [0, 0], [100, 0]), way('bridge1', [100, .5], [160, .5])]), [0, 0], [160, 1]), 160));

const at = [37.5, 127], T = tilesFor(at), unit = 40075016.7 * Math.cos(at[0] * Math.PI / 180) / 2 ** 14, cx = (at[1] + 180) / 360 * 2 ** 14, r = at[0] * Math.PI / 180, cy = (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * 2 ** 14;
const layer = (t, type, tags, ...rings) => ({ type, t: tags, g: rings.map(g => g.map(([x, y]) => [x / unit + cx - t.x, y / unit + cy - t.y])) }), box = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]];
const tiles = T.map(t => ({ x: t.x, y: t.y, layers: {
  transportation: [layer(t, 2, { class: 'minor' }, [[-880, 5], [880, 5]]), layer(t, 2, { class: 'minor' }, [[10, -880], [10, 880]])], building: [layer(t, 3, {}, box(20, 20, 12)), layer(t, 3, {}, box(220, 20, 12))], landuse: [layer(t, 3, { class: 'school' }, box(200, 10, 60))],
  landcover: [layer(t, 3, { class: 'grass', subclass: 'park' }, box(-300, -300, 100))], place: [layer(t, 1, { class: 'quarter', name: 'Far', 'name:ko': '먼동' }, [[700, 0]]), layer(t, 1, { class: 'quarter', 'name:ko': '가까운동' }, [[90, 0]])],
  poi: [layer(t, 1, { class: 'park', subclass: 'park', name: '솔밭공원' }, [[-250, -250]]), layer(t, 1, { class: 'school', subclass: 'school', name: '솔밭초등학교' }, [[230, 40]]), layer(t, 1, { class: 'school', subclass: 'school', name: '솔밭초등학교병설유치원' }, [[240, 40]]), layer(t, 1, { class: 'entrance', subclass: 'subway_entrance', name: '3' }, [[50, 50]])] } }));
test('tiles are sewn together: one street across them, every shop once, nobody lives in a school', () => {
  const m = build(tiles, at), st = C.streets(m); assert.ok(T.length > 1); assert.ok(st.ok.every(Boolean)); assert.ok(Math.abs(walk(st, [-880, 5], [880, 5]) - 1760) < 4); assert.equal(m.dong, '가까운동');
  assert.deepEqual(m.p.filter(p => p[0] !== 'park').map(p => [p[0], p[3]]).sort(), [['elem', '솔밭초등학교'], ['exit', '3'], ['school', '솔밭초등학교병설유치원']]); assert.equal(m.b.length, 2); assert.equal(m.h.length, 1); assert.equal(m.p.find(p => p[0] === 'park')[3], '솔밭공원');
});
test('the tile reader: one layer, one line with a tag', () => {
  const s = x => [x.length, ...new TextEncoder().encode(x)], g = [0x22, 6, 9, 2, 4, 10, 6, 8], feature = [0x12, 4 + 2 + g.length, 0x12, 2, 0, 0, 0x18, 2, ...g], value = [0x22, 2 + 5, 0x0a, ...s('minor')], body = [0x0a, ...s('roads'), ...feature, 0x1a, ...s('class'), ...value, 0x28, 10];
  assert.deepEqual(mvt(new Uint8Array([0x1a, body.length, ...body])).roads, [{ type: 2, t: { class: 'minor' }, g: [[[.1, .2], [.4, .6]]] }]);
});
test('every district of Seoul has a neighbourhood, and each card has its picture and its map', () => {
  const gu = TOWNS.map(t => t[2]).filter(w => w.startsWith('서울 ')); assert.equal(new Set(gu).size, 25); assert.equal(gu.length, 25);
  for (const [id, , , , [la, lo], file] of TOWNS) { assert.ok(la > 33 && la < 39 && lo > 124 && lo < 132, id); assert.ok(existsSync(new URL(`../towns/${id}.webp`, import.meta.url)), id + ' picture'); assert.equal(existsSync(new URL(`../towns/${id}.json`, import.meta.url)), !!file, id + ' map'); }
});
