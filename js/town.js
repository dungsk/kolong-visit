// town.html: pick a neighbourhood, read a flyer, walk the real streets, say which lines were false.
// Map files come from OpenStreetMap (towns/), any other place is put together on the spot (anywhere.js, chosen in atlas.js). Only the last look at each neighbourhood is kept, on this device.
import * as C from './core.js';
import { TOWNS } from './towns.js';
import { paintMap, sign, SIZE, INK } from './town-draw.js';
import { build, mvt, tilesFor } from './anywhere.js';
import { openAtlas, flyTo, find } from './atlas.js';

const $ = id => document.getElementById(id), KEY = 'kolong-town-v1', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const show = (...on) => { for (const s of ['pick', 'atlas', 'walk', 'flyer', 'court', 'done']) $(s).hidden = !on.includes(s); };
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
let toastT = 0; const toast = (s, ms = 1800) => { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, ms); };
const NAME = { exit: '역', elem: '초등학교', conv: '편의점', mart: '마트', pharm: '약국', park: '공원', hosp: '병원', bar: '술집', road: '큰길', rail: '철길' };
const AREA = ['bar', 'road', 'rail']; // lines about the surroundings, not about one place
const pup = new Image(); pup.src = 'sprites/main.webp';

/* ---------- choosing ---------- */
function shelf() {
  const had = read();
  const seoul = t => t[2].startsWith('서울 '), card = ([id, name, where, say]) => {
    const img = el('img'); img.src = `towns/${id}.webp`; img.alt = ''; img.loading = 'lazy'; img.width = 300; img.height = 210;
    const gu = where.startsWith('서울 '), b = el('button', '', img, el('b', '', gu ? where.slice(3) : name), el('span', '', gu ? name : where), el('span', '', say)); b.type = 'button'; b.dataset.id = id; if (had[id]) b.append(el('i', '', had[id].best + '점'));
    b.addEventListener('click', () => visit(id)); return el('li', '', b);
  };
  $('towns').replaceChildren(...TOWNS.filter(seoul).map(card)); $('outside').replaceChildren(...TOWNS.filter(t => !seoul(t)).map(card));
  const rows = [...TOWNS.filter(([id]) => had[id]?.card), ...Object.entries(had).filter(([, h]) => h.at && h.card).map(([id, h]) => [id, h.name])]; $('mine').hidden = !rows.length; if (!rows.length) return;
  const cols = [['exit', '역'], ['elem', '초등'], ['mart', '마트'], ['park', '공원'], ['hosp', '병원'], ['road', '큰길'], ['bars', '술집']];
  const cell = (c, k) => c[k] == null ? '모름' : k === 'road' ? (c.road > 900 ? '멀다' : c.road + 'm') : k === 'bars' ? c.bars + '곳' : c[k] + '분';
  $('mineTable').replaceChildren(el('thead', '', el('tr', '', el('th', '', '동네'), ...cols.map(([, t]) => el('th', '', t)))), el('tbody', '', ...rows.map(([id, name]) => el('tr', '', el('td', '', name), ...cols.map(([k]) => el('td', '', cell(had[id].card, k)))))));
}

/* ---------- one visit ---------- */
let G = null, map = null, st = null, paper = null;
let turn = 0;
async function visit(id) {
  const t = TOWNS.find(t => t[0] === id), my = ++turn; toast('지도 펴는 중', 20000); let m;
  try { m = t[5] ? await json(`towns/${id}.json`) : { ...await surroundings(t[4]), id, name: t[1] }; } catch (e) { if (my === turn) toast('지도를 못 받아 왔어요. 인터넷을 확인해 주세요'); return; }
  if (my === turn) unfold(m, '#' + id);
}
async function explore({ at, name }) { // any point of the country
  const my = ++turn; toast('지도 펴는 중', 20000); let m;
  try { m = await surroundings(at); } catch (e) { if (my === turn) toast('지도를 못 받아 왔어요. 인터넷을 확인해 주세요'); return; }
  if (my === turn) unfold({ ...m, id: 'at' + at.join('_'), name: m.dong || name || '이 동네', free: true }, '#at=' + at.join(','));
}
const json = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return r.json(); };
let source = null;
async function surroundings(at) {
  const url = (await (source ||= json('https://tiles.openfreemap.org/planet').catch(e => { source = null; throw e; }))).tiles[0];
  const tiles = await Promise.all(tilesFor(at).map(async ({ z, x, y }) => { const r = await fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(r.status); return { x, y, layers: mvt(await r.arrayBuffer()) }; }));
  return build(tiles, at);
}
function unfold(m, hash) {
  const old = [map, st, paper]; map = m; st = C.streets(m);
  if (!home()) { [map, st, paper] = old; toast('여기는 길이랑 가게가 지도에 거의 없어요. 사람 사는 데로 옮겨 봐요', 3200); return; }
  history.replaceState(null, '', hash); $('toast').hidden = true;
}
const mid = h => { const p = C.line(h); return [0, 1].map(i => p.reduce((s, q) => s + q[i], 0) / p.length); };
const dots = p => { const o = []; for (let i = 1; i < p.length; i++) { const [x, y] = p[i - 1], dx = p[i][0] - x, dy = p[i][1] - y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 18)); for (let k = 0; k < n; k++) o.push([x + dx * k / n, y + dy * k / n]); } return o; };
const near = (l, p) => l.reduce((b, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); return d < b.d ? { d, q } : b; }, { d: Infinity, q: null });
let painted = null;
function home() { // false: nothing to check around here
  const houses = (map.h?.length >= 5 ? map.h : map.a.length >= 5 ? map.a : map.b).filter(h => Math.hypot(h[0], h[1]) < 480); let best = null, fine = false; if (!houses.length || !st.pts.length) return false;
  for (let i = 0; i < 14; i++) { // a home whose flyer has both true and false lines
    const m = mid(houses[Math.random() * houses.length | 0]), at = C.closest(st, m), a = C.around(map, st, at), f = C.flyer(a), good = f.lies >= 2 && f.lies < f.lines.length;
    if (!best || good) best = { mid: m, at, a, lines: f.lines }; fine ||= good; if (good) break;
  }
  if (!map.r.length || best.lines.length < 3 || map.at && map.h && !fine) return false; if (painted !== map) { paper = paintMap(map, 1.5); painted = map; }
  const pos = st.pts[best.at], dist = C.reach(st, best.at);
  G = { ...best, big: map.r.filter(C.bigRoad).flatMap(r => dots(C.line(r, 1))), rail: map.l.flatMap(l => dots(C.line(l))), pos: [...pos], cam: [...pos], node: best.at, path: [], used: 0, seen: new Set(), trail: [], found: {}, cur: 0, z: 0, say: '', sayT: 0, ping: 0, next: 0, face: 1, over: false, round: new Set(), said: {},
    goal: Object.fromEntries(best.lines.map(l => [l.kind, AREA.includes(l.kind) ? [] : C.walks(map, st, dist, l.kind)])), fog: el('canvas') };
  G.goTo = Object.fromEntries(G.lines.map(({ kind: k }) => { const h = st.pts[G.at], n = k === 'bar' ? -1 : k === 'road' || k === 'rail' ? C.closest(st, near(k === 'road' ? G.big : G.rail, h).q || h) : G.goal[k][0].node; return [k, n < 0 ? null : { node: n, back: C.reach(st, n).back }]; }));
  G.fog.width = G.fog.height = 300; const f = G.fog.getContext('2d'); f.fillStyle = '#2e3460'; f.globalAlpha = .95; f.fillRect(0, 0, 300, 300); clear(G.pos, 175); look();
  $('flyTown').textContent = map.name + ' 급매!'; $('flyLines').replaceChildren(...G.lines.map(l => el('li', '', l.say))); $('townName').textContent = map.name; chips(); sun(); show('walk', 'flyer'); size(); return true;
}
function clear([x, y], r) { // lift the fog
  const c = G.fog.getContext('2d'), s = 300 / SIZE, u = (x + SIZE / 2) * s, v = (y + SIZE / 2) * s, g = c.createRadialGradient(u, v, r * s * .5, u, v, r * s); g.addColorStop(0, '#000'); g.addColorStop(1, '#0000');
  c.globalAlpha = 1; c.globalCompositeOperation = 'destination-out'; c.fillStyle = g; c.beginPath(); c.arc(u, v, r * s, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
}

/** What Korong can see from here: new places, and whether a flyer line has been checked. */
function proof(k, h) {
  if (k === 'bar') {
    const n = map.p.filter((p, i) => p[0] === 'bar' && G.seen.has(i) && Math.hypot(p[1] - h[0], p[2] - h[1]) <= 200).length, dx = G.pos[0] - h[0], dy = G.pos[1] - h[1];
    if (Math.hypot(dx, dy) > 60) G.round.add((Math.round(Math.atan2(dy, dx) / Math.PI * 3) + 6) % 6);
    return n >= 3 || G.round.size >= 4 ? { text: n ? `집 둘레에서 술집 ${n}곳 봤다` : '둘러봤는데 술집이 없다', short: n + '곳' } : null;
  }
  if (k === 'road' || k === 'rail') { const l = k === 'road' ? G.big : G.rail; if (near(l, G.pos).d > 34 && G.node !== G.goTo[k].node) return null; const d = Math.round(near(l, h).d / 5) * 5; return { text: `집에서 ${NAME[k]}까지 ${d}m`, short: d + 'm' }; }
  const w = G.goal[k].find(w => Math.hypot(st.pts[w.node][0] - G.pos[0], st.pts[w.node][1] - G.pos[1]) < 22); if (!w) return null;
  const n = C.minutes(w.m); return { n, text: C.minutes(G.goal[k][0].m) === n ? `걸어 보니 ${n}분` : `여기는 ${n}분. 더 가까운 곳도 있다`, short: n + '분' };
}
function look() {
  map.p.forEach((p, i) => { if (!G.seen.has(i) && Math.hypot(p[1] - G.pos[0], p[2] - G.pos[1]) < 125) G.seen.add(i); });
  G.lines.forEach((l, i) => {
    const had = G.found[l.kind], f = proof(l.kind, st.pts[G.at]); if (!f || had && (had.short === f.short || had.n <= f.n || l.kind === 'road' || l.kind === 'rail')) return;
    G.found[l.kind] = f; if (!had) { G.say = f.text; G.sayT = 2.6; G.ping = 1; G.cur = i; G.next = 1.7; navigator.vibrate?.(20); } chips();
  });
}
function chips() {
  $('chips').replaceChildren(...G.lines.map((l, i) => { const f = G.found[l.kind], b = el('button', f ? 'seen' : '', l.kind === 'elem' ? '학교' : NAME[l.kind], el('small', '', f ? f.short : '?')); b.type = 'button'; b.setAttribute('aria-pressed', String(i === G.cur)); b.addEventListener('click', () => { G.cur = i; G.next = 0; chips(); }); return b; }));
  const l = G.lines[G.cur], f = G.found[l.kind], all = G.lines.every(x => G.found[x.kind]);
  $('say').textContent = l.say; $('proof').textContent = f ? f.text : l.kind === 'bar' ? '집 둘레를 한 바퀴 돌아 보자' : '빨간 화살표 쪽을 눌러 걸어 보자'; $('judge').className = all ? '' : 'calm'; $('judge').textContent = all ? '다 봤다, 판정하기' : '그만 보고 판정하기';
}
function sun() { const left = Math.max(0, C.DAY - G.used / C.WALK); $('sun').style.setProperty('--gone', String(1 - left / C.DAY)); $('left').textContent = `해 지기까지 ${Math.ceil(left)}분`; }

/* ---------- walking ---------- */
const cv = $('map'), cx = cv.getContext('2d', { alpha: false }); let W = 0, H = 0, Z = 1, low = 0, held = null, goT = 0;
function size() { W = innerWidth; H = innerHeight; low = $('panel').offsetHeight; const d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; Z = Math.min(1.35, Math.max(.92, W / 400)); }
const midY = () => (H - low) / 2 + 20, world = (x, y) => [(x - W / 2) / Z + G.cam[0], (y - midY()) / Z + G.cam[1]];
function head(x, y) { // the shortest real way to the street nearest the finger
  if (!G || G.over || !$('flyer').hidden) return; G.to = C.closest(st, world(x, y)); G.path = C.way(C.reach(st, G.node).back, G.to).slice(1);
}
cv.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; goT = .16; head(...held); });
cv.addEventListener('pointermove', e => { if (held) held = [e.clientX, e.clientY]; });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(t, () => { held = null; });
function step(dt) {
  G.z += dt; G.sayT -= dt; G.ping = Math.max(0, G.ping - dt * 1.4);
  if (G.next > 0 && (G.next -= dt) <= 0) { const i = G.lines.findIndex(l => !G.found[l.kind]); if (i >= 0) { G.cur = i; chips(); } }
  if (held && (goT -= dt) <= 0) { goT = .16; head(...held); }
  let go = 190 * dt; const was = G.used;
  while (go > 0 && G.path.length && !G.over) {
    const n = st.pts[G.path[0]], dx = n[0] - G.pos[0], dy = n[1] - G.pos[1], d = Math.hypot(dx, dy), m = Math.min(d, go); if (Math.abs(dx) > 1) G.face = dx < 0 ? -1 : 1;
    if (d <= go) { G.pos = [...n]; G.node = G.path.shift(); } else { G.pos[0] += dx / d * m; G.pos[1] += dy / d * m; }
    go -= m || .01; G.used += m;
    if (G.used >= C.DAY * C.WALK) { G.over = true; G.path = []; G.say = '해 졌다. 집에 가자'; G.sayT = 2; setTimeout(court, 1500); }
  }
  if (G.used !== was) { const l = G.trail.at(-1); if (!l || !G.path.length || Math.hypot(l[0] - G.pos[0], l[1] - G.pos[1]) > 13) { G.trail.push([...G.pos]); clear(G.pos, 140); look(); } sun(); }
  for (const i of [0, 1]) G.cam[i] += (G.pos[i] - G.cam[i]) * Math.min(1, dt * 7);
}
const font = s => { cx.font = `${s} 'Pretendard Variable',Pretendard,sans-serif`; cx.textBaseline = 'middle'; cx.textAlign = 'center'; };
function tag(s, x, y) { font('700 11px'); cx.lineWidth = 3.5; cx.strokeStyle = '#fff'; cx.strokeText(s, x, y); cx.fillStyle = INK; cx.fillText(s, x, y); }
function roof(x, y) { cx.save(); cx.translate(x, y - 10); cx.lineWidth = 3; cx.lineJoin = 'round'; cx.strokeStyle = INK; cx.fillStyle = '#ffe14d'; cx.beginPath(); cx.rect(-14, -8, 28, 22); cx.fill(); cx.stroke(); cx.fillStyle = '#e2231a'; cx.beginPath(); cx.moveTo(-21, -6); cx.lineTo(0, -25); cx.lineTo(21, -6); cx.closePath(); cx.fill(); cx.stroke(); cx.restore(); tag('이 집', x, y + 16); }
function arrow(k, x, y) {
  if (G.found[k] || k === 'bar' || G.over) return; const t = C.ahead(st, G.goTo[k].back, G.node, 110), a = Math.atan2(t[1] - G.pos[1], t[0] - G.pos[0]), r = 74 + (calm ? 0 : Math.sin(G.z * 6) * 5); cx.save(); cx.translate(x + Math.cos(a) * r, y - 14 + Math.sin(a) * r); cx.rotate(a); cx.beginPath(); cx.moveTo(22, 0); cx.lineTo(-8, -16); cx.lineTo(-2, 0); cx.lineTo(-8, 16); cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = 6; cx.strokeStyle = '#fff'; cx.stroke(); cx.fillStyle = '#e2231a'; cx.fill(); cx.lineWidth = 2; cx.strokeStyle = INK; cx.stroke(); cx.restore();
}
function bubble(s, x, y) { font('800 17px'); const w = cx.measureText(s).width + 28; x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, x)); cx.beginPath(); cx.roundRect(x - w / 2, y - 20, w, 38, 14); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 2.5; cx.strokeStyle = INK; cx.stroke(); cx.fillStyle = INK; cx.fillText(s, x, y); }
function draw() {
  const d = cv.width / W, cy = midY(), h = st.pts[G.at], kind = G.lines[G.cur].kind, asked = new Set(G.lines.map(l => l.kind));
  cx.setTransform(d, 0, 0, d, 0, 0); cx.fillStyle = '#2e3460'; cx.fillRect(0, 0, W, H); cx.translate(W / 2, cy); cx.scale(Z, Z); cx.translate(-G.cam[0], -G.cam[1]); cx.drawImage(paper, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  if (kind === 'bar') { cx.beginPath(); cx.arc(h[0], h[1], 200, 0, 7); cx.setLineDash([10, 9]); cx.lineWidth = 3; cx.strokeStyle = '#8b4fc6'; cx.stroke(); cx.setLineDash([]); }
  cx.fillStyle = '#ff6f8b'; for (const [x, y] of G.trail) { cx.beginPath(); cx.arc(x, y, 2.6, 0, 7); cx.fill(); }
  for (const i of G.seen) {
    const [k, x, y, name] = map.p[i]; if (k === 'station' && !(asked.has('exit') && G.goal.exit[0]?.place[0] === 'station') || k === 'school') continue;
    const on = asked.has(k); cx.globalAlpha = on ? 1 : .6; sign(cx, x, y, k, on ? 12.5 : 7.5); cx.globalAlpha = 1; if (on && name && k === 'exit') tag(name + '번 출구', x, y + 25); else if (on && name && ['elem', 'park', 'station'].includes(k)) tag(name, x, y + 25);
  }
  roof(...G.mid);
  if (G.to != null && G.path.length) { const t = st.pts[G.to]; cx.beginPath(); cx.arc(t[0], t[1], 8 + (calm ? 0 : Math.sin(G.z * 9) * 2), 0, 7); cx.lineWidth = 3.5; cx.strokeStyle = '#e2231a'; cx.stroke(); }
  cx.drawImage(G.fog, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
  if (G.ping) { cx.beginPath(); cx.arc(G.pos[0], G.pos[1], 20 + (1 - G.ping) * 70, 0, 7); cx.lineWidth = 5; cx.globalAlpha = G.ping; cx.strokeStyle = '#ffe14d'; cx.stroke(); cx.globalAlpha = 1; }
  if (pup.naturalWidth) {
    const w = 50 / Z, t = w * pup.naturalHeight / pup.naturalWidth, go = G.path.length && !calm, hop = go ? Math.abs(Math.sin(G.z * 15)) * 5 : 0; cx.save(); cx.translate(...G.pos); cx.beginPath(); cx.ellipse(0, 2, w * .34, w * .12, 0, 0, 7); cx.fillStyle = '#1d183640'; cx.fill(); cx.scale(G.face, 1); if (go) cx.rotate(Math.sin(G.z * 15) * .09); cx.drawImage(pup, -w / 2, 4 - t - hop, w, t); cx.restore();
  }
  cx.setTransform(d, 0, 0, d, 0, 0); const gone = G.used / C.WALK / C.DAY; if (gone > .45) { cx.globalAlpha = Math.min(.42, (gone - .45) * .78); cx.fillStyle = gone > .8 ? '#3a2468' : '#b4522f'; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; }
  const x = (G.pos[0] - G.cam[0]) * Z + W / 2, y = (G.pos[1] - G.cam[1]) * Z + cy; arrow(kind, x, y); if (G.sayT > 0) bubble(G.say, x, y - 66);
  font('600 11px'); cx.textAlign = 'right'; const c = (map.h ? 'OpenFreeMap © OpenMapTiles ' : '') + '© OpenStreetMap 기여자'; cx.lineWidth = 3; cx.strokeStyle = '#fff'; cx.strokeText(c, W - 8, H - low - 12); cx.fillStyle = '#333'; cx.fillText(c, W - 8, H - low - 12);
}
let last = performance.now();
function frame(now) { requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; if (!G || $('walk').hidden) return; if ($('flyer').hidden) step(dt); draw(); }

/* ---------- the verdict ---------- */
function court() {
  if (!G || $('walk').hidden) return; G.over = true; G.path = []; held = null; const { said } = G;
  $('calls').replaceChildren(...G.lines.map(l => {
    const yes = el('button', '', '진짜'), no = el('button', 'no', '뻥');
    for (const [b, v] of [[yes, true], [no, false]]) { b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => { said[l.kind] = v; yes.setAttribute('aria-pressed', String(v)); no.setAttribute('aria-pressed', String(!v)); $('stamp').disabled = Object.keys(said).length < G.lines.length; }); }
    return el('li', '', el('b', '', l.say), el('p', '', G.found[l.kind]?.text || '못 보고 왔다. 찍어야 한다'), el('div', 'two', yes, no));
  }));
  $('stamp').disabled = true; show('court'); $('court').scrollTop = 0;
}
const real = (k, a = G.a) => k === 'bar' ? `200m 안에 술집 ${a.bars}곳` : k === 'road' ? (a.road > 900 ? '큰길이 안 보인다' : `큰길까지 ${Math.round(a.road)}m`) : k === 'rail' ? `철길까지 ${Math.round(a.rail)}m` : `진짜로 걸으면 ${C.minutes(a[k].m)}분`;
function station(w) { // an exit only has a number, its name is the station's
  const s = map.p.filter(p => p[0] === 'station' && p[3]).map(p => [Math.hypot(p[1] - w.place[1], p[2] - w.place[2]), p[3]]).sort((a, b) => a[0] - b[0])[0]; return s ? s[1].replace(/역$/, '') + '역' + (w.place[0] === 'exit' && w.place[3] ? ` ${w.place[3]}번 출구` : '') : '';
}
function done() {
  let s = 0; const a = G.a, t = w => w ? C.minutes(w.m) : null;
  $('truth').replaceChildren(...G.lines.map(l => { const p = C.callScore(l, G.said[l.kind], !!G.found[l.kind]); s += p; return el('li', (l.real ? '' : 'lie ') + (p ? '' : 'miss'), el('i', '', l.real ? '진짜' : '뻥'), el('div', '', el('b', '', l.say), el('small', '', real(l.kind))), el('em', '', '+' + p)); }));
  s = Math.round(s / (G.lines.length * 20) * 100); $('score').textContent = s + '점'; $('title').textContent = C.townTitle(s); $('doneImg').src = `sprites/${s >= 75 ? 'love' : s >= 50 ? 'curious' : 'sulky'}.webp`;
  const card = { exit: t(a.exit), elem: t(a.elem), conv: t(a.conv), mart: t(a.mart), pharm: t(a.pharm), hosp: t(a.hosp), park: t(a.park), road: Math.round(a.road), bars: a.barsHere < 3 ? null : a.bars };
  const row = (n, v, small) => el('div', '', el('dt', '', n), el('dd', '', v, ...(small ? [el('small', '', small)] : [])));
  $('card').replaceChildren(...['exit', 'elem', 'conv', 'mart', 'pharm', 'hosp', 'park'].map(k => row(k === 'exit' ? '지하철역' : NAME[k], card[k] == null ? '지도로는 몰라요' : card[k] + '분', k === 'exit' && a.exit ? station(a.exit) : ['elem', 'park'].includes(k) ? a[k]?.place[3] : '')), row('큰길', card.road > 900 ? '안 보임' : card.road + 'm'), row('200m 안 술집', card.bars == null ? '지도로는 몰라요' : card.bars + '곳'));
  const had = read(), o = had[map.id] || {}; had[map.id] = { best: Math.max(s, o.best || 0), n: (o.n || 0) + 1, card, ...(map.free && { name: map.name, at: map.at }) }; try { localStorage.setItem(KEY, JSON.stringify(had)); } catch (e) { /* not kept, the result still shows */ }
  show('done'); $('done').scrollTop = 0;
}
const leave = () => { const free = map?.free; G = null; turn++; $('toast').hidden = true; shelf(); if (free) country(); else { history.replaceState(null, '', location.pathname); show('pick'); } };
async function country() {
  show('atlas'); history.replaceState(null, '', '#map'); const had = read(); $('hereName').textContent = '지도 여는 중';
  try { await openAtlas(Object.entries(had).filter(([, h]) => h.card).map(([id, h]) => ({ id, name: h.name, at: h.at, best: h.best })), explore); } catch (e) { show('pick'); toast('지도를 못 열었어요. 잠깐 뒤에 다시 눌러 주세요', 3000); }
}
$('country').addEventListener('click', country); $('back').addEventListener('click', () => { turn++; $('toast').hidden = true; history.replaceState(null, '', location.pathname); show('pick'); });
$('search').addEventListener('submit', async e => {
  e.preventDefault(); const q = $('q').value.trim(), l = $('hits'); if (!q) return; $('q').blur(); l.replaceChildren(el('li', '', '찾는 중')); l.hidden = false;
  try { const hits = await find(q); l.replaceChildren(...hits.map(h => { const b = el('button', '', el('b', '', h.name), el('span', '', h.where)); b.type = 'button'; b.addEventListener('click', () => { l.hidden = true; flyTo(...h.at); }); return el('li', '', b); }), ...(hits.length ? [] : [el('li', '', '그런 동네를 못 찾았어요')])); } catch (x) { l.replaceChildren(el('li', '', '지금은 검색이 안 돼요. 지도를 움직여 찾아 주세요')); }
});
$('go').addEventListener('click', () => { $('flyer').hidden = true; last = performance.now(); });
$('judge').addEventListener('click', court); $('stamp').addEventListener('click', done); $('again').addEventListener('click', home); $('other').addEventListener('click', leave); $('quit').addEventListener('click', leave);
addEventListener('resize', size); shelf(); requestAnimationFrame(frame);
{ const id = location.hash.slice(1), at = id.match(/^at=(3\d\.\d{1,6}),(1[23]\d\.\d{1,6})$/); if (TOWNS.some(t => t[0] === id)) visit(id); else if (id === 'map') country(); else if (at) explore({ at: [+at[1], +at[2]] }); }
window.town = { get G() { return G; }, get map() { return map; }, get st() { return st; }, get Z() { return Z; }, midY, C, surroundings }; // for tests and the console
