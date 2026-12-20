// Any neighbourhood in the country as a map of the same shape as towns/*.json (see core.js), made from OpenFreeMap's vector tiles.
// No screen here. mvt() reads one tile, build() joins the tiles around a point. Tiles are made for looking at, not for walking:
// corners where streets meet are often simplified away, so join() puts them back.
const Z = 14, N = 2 ** Z, EARTH = 40075016.7, B = 900; // B: metres from the centre to each side

/** One vector tile: { layer: [{ type (1 point 2 line 3 polygon), t (tags), g (parts in 0..1 of the tile) }] } */
export function mvt(buf) {
  const b = new Uint8Array(buf), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), text = new TextDecoder(), out = {}; let p = 0;
  const num = () => { let r = 0, m = 1, c; do { c = b[p++]; r += (c & 127) * m; m *= 128; } while (c & 128); return r; }, zig = n => (n % 2 ? -(n + 1) / 2 : n / 2), str = e => text.decode(b.subarray(p, e));
  const each = (end, f) => { while (p < end) { const t = num(), w = t & 7, k = t >> 3; if (w === 2) { const n = num(), e = p + n; f(k, e); p = e; } else if (w === 0) f(k, num()); else if (w === 5) { f(k, dv.getFloat32(p, true)); p += 4; } else { f(k, dv.getFloat64(p, true)); p += 8; } } };
  const shape = e => { const g = []; let x = 0, y = 0, c; while (p < e) { const h = num(), id = h & 7; let n = h >> 3; if (id === 7) { if (c) c.push([...c[0]]); continue; } while (n--) { x += zig(num()); y += zig(num()); if (id === 1) g.push(c = []); c.push([x, y]); } } return g; };
  each(b.length, (k, end) => {
    if (k !== 3) return; const f = [], keys = [], vals = []; let name = '', ext = 4096;
    each(end, (k, e) => {
      if (k === 1) name = str(e); else if (k === 3) keys.push(str(e)); else if (k === 5) ext = e; else if (k === 4) { let v; each(e, (k, e) => { v = k === 1 ? str(e) : k === 6 ? zig(e) : k === 7 ? !!e : e; }); vals.push(v); }
      else if (k === 2) { const one = { type: 0, t: [], g: [] }; each(e, (k, e) => { if (k === 3) one.type = e; else if (k === 2) while (p < e) one.t.push(num()); else if (k === 4) one.g = shape(e); }); f.push(one); }
    });
    for (const one of f) { const t = {}; for (let i = 0; i < one.t.length; i += 2) t[keys[one.t[i]]] = vals[one.t[i + 1]]; one.t = t; for (const c of one.g) for (const q of c) { q[0] /= ext; q[1] /= ext; } }
    out[name] = f;
  });
  return out;
}

const world = ([la, lo]) => { const r = la * Math.PI / 180; return [(lo + 180) / 360 * N, (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * N]; }, unit = la => EARTH * Math.cos(la * Math.PI / 180) / N; // metres across a tile
/** The tiles a map around this point needs, one to four of them. */
export function tilesFor(at) { const [x, y] = world(at), h = (B + 20) / unit(at[0]), o = []; for (let i = Math.floor(x - h); i <= Math.floor(x + h); i++) for (let j = Math.floor(y - h); j <= Math.floor(y + h); j++) o.push({ z: Z, x: i, y: j }); return o; }

const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** The parts of a line inside lo..hi on both axes, cut exactly at the edge. */
function cut(l, lo, hi) {
  const o = []; let run = null;
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i]; let t0 = 0, t1 = 1;
    for (const k of [0, 1]) { const d = b[k] - a[k]; if (!d) { if (a[k] < lo[k] || a[k] > hi[k]) t1 = -1; continue; } const u = (lo[k] - a[k]) / d, v = (hi[k] - a[k]) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); }
    if (t0 >= t1) { run = null; continue; }
    if (!run || t0 > 0) o.push(run = [mix(a, b, t0)]); run.push(mix(a, b, t1)); if (t1 < 1) run = null;
  }
  return o;
}
function crop(p, lo, hi) { // a polygon
  for (const k of [0, 1]) for (const [edge, s] of [[hi[k], 1], [lo[k], -1]]) { const o = []; p.forEach((b, i) => { const a = p.at(i - 1), ia = a[k] * s <= edge * s, ib = b[k] * s <= edge * s; if (ia !== ib) o.push(mix(a, b, (edge - a[k]) / (b[k] - a[k]))); if (ib) o.push(b); }); p = o; if (p.length < 3) return []; }
  return p;
}
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const holds = (poly, [x, y]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [u, v] = poly[j]; if (b > y !== v > y && x < (u - a) * (y - b) / (v - b) + a) c = !c; } return c; };

/** Streets that meet share a corner again. ways: [{ level, p: [[x, y]...] }], changed in place, whole metres after it.
    An end that touches another street joins it on any level (a bridge starts on the ground), a crossing only counts on the same level. */
export function join(ways) {
  const CELL = 40, grid = new Map(), seg = [], key = (i, j) => i * 100003 + j;
  ways.forEach((w, n) => { w.add = w.p.map(() => []); for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], s = { w, n, i, a, b }; seg.push(s); for (let x = Math.floor((Math.min(a[0], b[0]) - 2) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + 2) / CELL); x++) for (let y = Math.floor((Math.min(a[1], b[1]) - 2) / CELL); y <= Math.floor((Math.max(a[1], b[1]) + 2) / CELL); y++) { const k = key(x, y); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); } } });
  const put = (s, t, q) => s.w.add[s.i].push([t, q]), round = q => [Math.round(q[0]), Math.round(q[1])];
  for (const w of ways) w.p.forEach((q, i) => { // corners that lie on another street
    const end = !i || i === w.p.length - 1, near = end ? 1.6 : .6;
    for (const s of grid.get(key(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL))) || []) { if (s.w === w || !end && s.w.level !== w.level) continue; const u = s.b[0] - s.a[0], v = s.b[1] - s.a[1], t = Math.max(0, Math.min(1, ((q[0] - s.a[0]) * u + (q[1] - s.a[1]) * v) / (u * u + v * v || 1))); if (far(q, mix(s.a, s.b, t)) <= near) put(s, t, round(q)); }
  });
  for (const list of grid.values()) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { // crossings
    const s = list[i], r = list[j]; if (s.w === r.w || s.w.level !== r.w.level) continue; const u = [s.b[0] - s.a[0], s.b[1] - s.a[1]], v = [r.b[0] - r.a[0], r.b[1] - r.a[1]], d = u[0] * v[1] - u[1] * v[0]; if (!d) continue;
    const e = [r.a[0] - s.a[0], r.a[1] - s.a[1]], t = (e[0] * v[1] - e[1] * v[0]) / d, k = (e[0] * u[1] - e[1] * u[0]) / d; if (t < 0 || t > 1 || k < 0 || k > 1) continue; const q = round(mix(s.a, s.b, t)); put(s, t, q); put(r, k, q);
  }
  for (const w of ways) { const o = []; w.p.forEach((q, i) => { for (const [, c] of w.add[i].sort((a, b) => a[0] - b[0])) o.push(c); o.push(round(q)); }); w.p = o.filter((q, i) => !i || q[0] !== o[i - 1][0] || q[1] !== o[i - 1][1]); delete w.add; }
  return ways;
}

const ROAD = { motorway: 0, trunk: 1, primary: 2, secondary: 3, tertiary: 4, minor: 5, service: 6, track: 6, path: 7 }, NO_PATH = ['cycleway', 'platform', 'corridor'], NOT_HOME = ['school', 'university', 'college', 'hospital', 'commercial', 'retail', 'industrial', 'railway', 'military', 'stadium', 'bus_station', 'cemetery', 'zoo', 'library', 'kindergarten'];
const kindOf = ({ class: c, subclass: s }, n) => s === 'subway_entrance' ? 'exit' : c === 'railway' && ['subway', 'station', 'halt'].includes(s) ? 'station' : s === 'school' ? (/초등학교/.test(n) && !/유치원/.test(n) ? 'elem' : 'school') : ['hospital', 'clinic', 'doctors'].includes(s) ? 'hosp' : s === 'pharmacy' ? 'pharm' : ['bar', 'pub', 'nightclub'].includes(s) ? 'bar' : s === 'cafe' ? 'cafe' : ['supermarket', 'department_store', 'mall'].includes(s) ? 'mart' : s === 'convenience' ? 'conv' : null;
const named = t => t['name:ko'] || t.name || '', delta = p => p.flatMap((q, i) => i ? [q[0] - p[i - 1][0], q[1] - p[i - 1][1]] : q), thin = (p, e) => { const o = [p[0]]; for (const q of p.slice(1)) if (far(o.at(-1), q) >= e) o.push(q); return o.length > 2 ? o : p; };

/** tiles: [{ x, y, layers }] from tilesFor and mvt. Adds h, the buildings somebody could live in, and dong, the name of the place. */
export function build(tiles, at) {
  const [cx, cy] = world(at), M = unit(at[0]), lo = [-B, -B], hi = [B, B], ways = [], b = [], k = [], w = [], l = [], p = [], h = [], notHome = [], names = [], parks = [], inside = q => Math.abs(q[0]) <= B && Math.abs(q[1]) <= B;
  const whole = q => q.map(a => [Math.round(a[0]), Math.round(a[1])]).filter((a, i, l) => !i || a[0] !== l[i - 1][0] || a[1] !== l[i - 1][1]);
  for (const { x, y, layers: L } of tiles) {
    const m = q => [(x + q[0] - cx) * M, (y + q[1] - cy) * M], own = q => q[0] >= 0 && q[0] < 1 && q[1] >= 0 && q[1] < 1, lines = f => f.g.flatMap(g => cut(g, [0, 0], [1, 1])).flatMap(g => cut(g.map(m), lo, hi)), rings = f => f.g.map(g => crop(g.slice(0, -1), [0, 0], [1, 1])).filter(g => g.length > 2 && area(g) > 0).map(g => crop(g.map(m), lo, hi)).filter(g => g.length > 2);
    for (const f of L.transportation || []) {
      const t = f.t, rail = t.class === 'rail' || t.class === 'transit'; if (f.type !== 2 || t.indoor) continue;
      if (rail) { if (t.brunnel !== 'tunnel' && !(t.layer < 0) && !t.service) for (const g of lines(f)) { const q = whole(g); if (q.length > 1) l.push(delta(q)); } continue; }
      const c = ROAD[t.class]; if (c === undefined || NO_PATH.includes(t.subclass) || c < 2 && t.brunnel === 'tunnel') continue;
      for (const g of lines(f)) ways.push({ c: t.subclass === 'steps' ? 8 : c, level: `${t.brunnel || ''}${t.layer || 0}`, p: g });
    }
    for (const f of L.landuse || []) if (NOT_HOME.includes(f.t.class)) notHome.push(...rings(f));
    for (const f of L.park || []) notHome.push(...rings(f));
    for (const f of L.water || []) if (f.type === 3 && f.t.class !== 'swimming_pool') for (const g of rings(f)) w.push(delta(whole(thin(g, 6))));
    for (const f of L.landcover || []) if (f.t.subclass === 'park') for (const g of rings(f)) { const q = whole(thin(g, 6)); if (q.length < 3) continue; k.push(delta(q)); parks.push(q); }
    for (const f of L.building || []) for (const g of f.g) { if (g.length < 4 || area(g) <= 0) continue; const c = g.reduce((s, q) => [s[0] + q[0] / g.length, s[1] + q[1] / g.length], [0, 0]); if (!own(c)) continue; const q = whole(g.map(m)); if (q.length > 3 && q.every(inside)) b.push(delta(q)), h.push([q, b.at(-1)]); }
    for (const f of L.place || []) if (f.type === 1 && own(f.g[0][0]) && ['quarter', 'neighbourhood', 'suburb', 'village', 'town', 'hamlet'].includes(f.t.class) && named(f.t)) names.push([m(f.g[0][0]), named(f.t)]);
    for (const f of L.poi || []) { const g = f.g[0]?.[0]; if (f.type !== 1 || !g || !own(g)) continue; const q = m(g).map(Math.round), n = named(f.t), kind = kindOf(f.t, n); if (f.t.subclass === 'park') parks.push([n, q]); if (kind && Math.max(...q.map(Math.abs)) < B - 10) p.push([kind, ...q, kind === 'exit' ? f.t.ref || (/^\d+(-\d+)?$/.test(n) ? n : '') : n]); }
  }
  const signs = parks.filter(q => typeof q[0] === 'string'); // the sign of a park stands in it
  parks.filter(q => typeof q[0] !== 'string').forEach((q, i) => { if (Math.abs(area(q)) < 1500) return; const c = [0, 1].map(j => Math.round(q.reduce((s, a) => s + a[j], 0) / q.length)); p.push(['park', ...c, signs.find(s => s[0] && holds(q, s[1]))?.[0] || '', i]); });
  const seen = new Set(), once = p.filter(q => { const id = [q[0], q[3], Math.floor(q[1] / 60), Math.floor(q[2] / 60)].join(); if (q[3] && q[0] !== 'park' && seen.has(id)) return false; seen.add(id); return true; });
  names.sort((a, b) => Math.hypot(...a[0]) - Math.hypot(...b[0]));
  return { at, dong: names[0]?.[1] || '', r: join(ways).filter(s => s.p.length > 1).map(s => [s.c, ...delta(s.p)]), b, a: [], k, w, l, p: once,
    h: h.filter(([q]) => { const s = Math.abs(area(q)); return s > 45 && s < 2600 && !notHome.some(z => holds(z, q[0])) && !k.some((_, i) => holds(parksRing(k[i]), q[0])); }).map(x => x[1]) };
}
const parksRing = d => { const o = [[d[0], d[1]]]; for (let i = 2; i < d.length; i += 2) o.push([o.at(-1)[0] + d[i], o.at(-1)[1] + d[i + 1]]); return o; };
