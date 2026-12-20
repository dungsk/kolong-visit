// Pure logic. No DOM, no storage, no network: everything here is checked by tests/core.test.mjs.

/* ---------- dates ---------- */
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const monthDay = s => { const [, m, d] = s.split('-').map(Number); return `${m}월 ${d}일`; };

/* ---------- money, counted in 만원 ---------- */
const comma = n => n.toLocaleString('ko-KR');
export function money(n) {
  const big = Math.floor(n / 10000), small = n % 10000;
  if (!n) return '0원';
  return [big && `${comma(big)}억`, small && `${comma(small)}만`].filter(Boolean).join(' ') + ' 원';
}
const digits = s => +String(s).replace(/\D/g, '') || 0;
export function readMoney(s) {
  const [a, b] = String(s || '').includes('억') ? String(s).split('억') : ['', s];
  return digits(a) * 10000 + digits(b);
}

/* ---------- one home ---------- */
const answer = (h, i) => h.checks?.[i.id]?.s;
export function tally(h, items) {
  const t = { ok: 0, bad: 0, left: 0, stop: 0 };
  for (const i of items) { const s = answer(h, i); t[s === 'ok' ? 'ok' : s === 'bad' ? 'bad' : 'left']++; if (s === 'bad' && i.stop) t.stop++; }
  return t;
}
export function verdict({ ok, bad, left, stop }) {
  if (stop) return { mood: 'stop', say: '잠깐! 도장 찍지 마. 이것부터 풀어야 해' };
  if (!ok && !bad) return { mood: 'start', say: '하나씩 눌러 보자. 괜찮으면 파랑, 이상하면 빨강' };
  if (left) return { mood: bad ? 'some' : 'half', say: bad ? `걸리는 게 ${bad}개 있어. ${left}개 더 보자` : `좋아, 아직은 멀쩡해. ${left}개 남았어` };
  return bad ? { mood: 'some', say: `다 봤다! 걸리는 건 ${bad}개야` } : { mood: 'good', say: '다 봤는데 멀쩡해. 이 집 괜찮다!' };
}
// what to send to the landlord or agent: only the things that are off and can be asked
export function askText(h, items) {
  const lines = items.filter(i => i.ask && answer(h, i) === 'bad').map((i, n) => { const note = h.checks[i.id].note?.trim(); return `${n + 1}. ${i.ask}${note ? ` (${note})` : ''}`; });
  return lines.length ? '안녕하세요. 보고 온 집에 대해 여쭤볼 게 있어요.\n\n' + lines.join('\n') : '';
}
export function ranked(homes, items) {
  const t = new Map(homes.map(h => [h, tally(h, items)]));
  return [...homes].sort((a, b) => !!t.get(a).stop - !!t.get(b).stop || t.get(a).bad - t.get(b).bad || (b.made || 0) - (a.made || 0));
}

/* ---------- sync: a collection is split into Drive files by fileOf(key, value) ---------- */
export function itemsOfFile(map, f, fileOf) { const o = {}; for (const k in map) if (fileOf(k, map[k]) === f) o[k] = map[k]; return o; }
// Last writer wins per item (a deletion is an item too: {deleted, updated}).
// Mutates map. changed: local data took something from remote. push: remote lacks something newer we have.
export function mergeFile(map, f, remote, fileOf) {
  let changed = false, push = false;
  for (const k in remote) {
    const r = remote[k], l = map[k];
    if (!r || typeof r.updated !== 'number') continue;
    if (!l || r.updated > l.updated) { map[k] = r; changed = true; }
    else if (l.updated > r.updated) push = true;
  }
  for (const k in map) if (fileOf(k, map[k]) === f && !(k in remote)) push = true;
  return { changed, push };
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------- a walk through a real neighbourhood (town.html) ----------
   A map file holds metres from its centre: x east, y south. Lines are [x, y, dx, dy, ...].
   Roads start with a class: 0 motorway 1 trunk 2 primary 3 secondary 4 tertiary 5 street 6 service 7 footway 8 steps. */
export const WALK = 67; // metres in a minute, 4 km/h
export const DAY = 40; // minutes before the sun is down
export function line(a, from = 0) { const p = [[a[from], a[from + 1]]]; for (let i = from + 2; i < a.length; i += 2) p.push([p.at(-1)[0] + a[i], p.at(-1)[1] + a[i + 1]]); return p; }
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The streets a person can walk, joined where they share a point. Only the biggest connected part is kept. */
export function streets(map) {
  const id = new Map(), pts = [], near = [];
  const node = p => { const k = p[0] + ',' + p[1]; if (!id.has(k)) { id.set(k, pts.length); pts.push(p); near.push([]); } return id.get(k); };
  for (const r of map.r) if (r[0] > 1) line(r, 1).map(node).forEach((b, i, a) => { if (!i) return; const c = a[i - 1], d = far(pts[b], pts[c]); near[b].push([c, d]); near[c].push([b, d]); });
  const part = new Int32Array(pts.length).fill(-1), size = [];
  for (let s = 0; s < pts.length; s++) { if (part[s] >= 0) continue; const todo = [s]; part[s] = size.length; let n = 0; while (todo.length) { const v = todo.pop(); n++; for (const [w] of near[v]) if (part[w] < 0) { part[w] = part[s]; todo.push(w); } } size.push(n); }
  const main = size.indexOf(Math.max(...size));
  return { pts, near, ok: pts.map((_, i) => part[i] === main) };
}
export function closest(st, p) { let b = -1, d = Infinity; st.pts.forEach((q, i) => { if (!st.ok[i]) return; const e = far(p, q); if (e < d) { d = e; b = i; } }); return b; }
/** Walking metres from one corner to every other, and the way back. */
export function reach(st, from) {
  const d = new Float64Array(st.pts.length).fill(Infinity), back = new Int32Array(st.pts.length).fill(-1), h = [[0, from]]; d[from] = 0;
  const up = i => { while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } };
  const down = i => { for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < h.length && h[c][0] < h[m][0]) m = c; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } };
  while (h.length) { const [e, v] = h[0], l = h.pop(); if (h.length) { h[0] = l; down(0); } if (e > d[v]) continue; for (const [w, len] of st.near[v]) if (e + len < d[w]) { d[w] = e + len; back[w] = v; h.push([d[w], w]); up(h.length - 1); } }
  return { d, back };
}
export function way(back, to) { const o = []; for (let v = to; v >= 0; v = back[v]) o.push(v); return o.reverse(); }
/** Where to look from here so that following it really leads there: a point some metres ahead on the way. back is from reach(st, goal). */
export function ahead(st, back, from, metres) { let v = from, left = metres; while (back[v] >= 0 && left > 0) { left -= far(st.pts[v], st.pts[back[v]]); v = back[v]; } return st.pts[v]; }
export const minutes = m => Math.max(1, Math.round(m / WALK));

const gap = (p, a) => { let best = Infinity; for (let i = 1; i < a.length; i++) { const [x, y] = a[i - 1], u = a[i][0] - x, v = a[i][1] - y, t = Math.max(0, Math.min(1, ((p[0] - x) * u + (p[1] - y) * v) / (u * u + v * v || 1))); best = Math.min(best, Math.hypot(p[0] - x - t * u, p[1] - y - t * v)); } return best; };
/** Places of one kind with the walk to each, nearest first. A park is reached at its edge, a station at its exits. */
export function walks(map, st, dist, kind) {
  let l = map.p.filter(p => p[0] === kind); if (kind === 'exit' && !l.length) l = map.p.filter(p => p[0] === 'station');
  return l.map(p => { const at = kind === 'park' ? line(map.k[p[4]]).map(q => closest(st, q)).reduce((a, b) => dist.d[b] < dist.d[a] ? b : a) : closest(st, [p[1], p[2]]); return { place: p, node: at, m: dist.d[at] + (kind === 'park' ? 0 : far(st.pts[at], [p[1], p[2]])) }; }).filter(w => w.m < 1e6).sort((a, b) => a.m - b.m);
}
/** A road you would call 큰길. City avenues such as 달구벌대로 are only class 3 on the Korean map. */
export const bigRoad = r => r[0] <= 3;
/** What is really around a home. A kind of place with only one or two on the whole map was most likely never drawn, so nothing is claimed about it. */
export function around(map, st, home) {
  const dist = reach(st, home), at = st.pts[home], least = { conv: 3, mart: 3, pharm: 3, hosp: 3, elem: 2 }, drawn = k => map.p.filter(p => p[0] === k).length >= (least[k] || 1), first = k => (drawn(k) && walks(map, st, dist, k)[0]) || null;
  const road = Math.min(...map.r.filter(bigRoad).map(r => gap(at, line(r, 1))), 999), rail = Math.min(...map.l.map(l => gap(at, line(l))), 999);
  return { exit: first('exit'), elem: first('elem'), conv: first('conv'), mart: first('mart'), pharm: first('pharm'), park: first('park'), hosp: first('hosp'), bars: map.p.filter(p => p[0] === 'bar' && far(at, [p[1], p[2]]) <= 200).length, barsHere: map.p.filter(p => p[0] === 'bar').length, road, rail: map.l.length ? rail : null };
}
const AD = { exit: n => `지하철역 도보 ${n}분!`, elem: n => `초등학교까지 ${n}분!`, conv: n => `편의점이 ${n}분 거리!`, mart: n => `마트까지 걸어서 ${n}분!`, pharm: n => `약국이 ${n}분 거리!`, park: n => `공원까지 ${n}분, 숲세권!`, hosp: n => `병원이 ${n}분 거리!` };
/** Five lines for the flyer, two or three of them false. Distances are real, only the boasting is made up. */
export function flyer(a, rnd = Math.random) {
  const mix = l => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const timed = mix(Object.keys(AD).filter(k => a[k])).map(k => { const n = minutes(a[k].m), lie = Math.max(1, Math.round(n * (.3 + rnd() * .22))); return { kind: k, n, lie: n - lie >= 3 ? lie : 0 }; });
  const place = [];
  if (a.bars >= 3) place.push({ kind: 'bar', say: '술집 없는 조용한 골목!', real: false }); else if (!a.bars && a.barsHere >= 6) place.push({ kind: 'bar', say: '술집 없는 조용한 골목!', real: true });
  if (a.road <= 70) place.push({ kind: 'road', say: '큰길에서 멀어 조용함!', real: false }); else if (a.road >= 150) place.push({ kind: 'road', say: '큰길에서 멀어 조용함!', real: true });
  if (a.rail != null && a.rail <= 100) place.push({ kind: 'rail', say: '기차 소리 안 들림!', real: false });
  const two = mix(place).slice(0, 2), want = 2 + (rnd() < .5 ? 1 : 0); let lies = two.filter(p => !p.real).length;
  timed.sort((x, y) => (y.kind === 'exit') - (x.kind === 'exit')); // the station is always on a flyer
  const pick = timed.slice(0, 5 - two.length), can = timed.slice(pick.length).filter(t => t.lie);
  while (pick.filter(t => t.lie).length + lies < 2 && can.length) { const i = pick.findLastIndex(t => !t.lie); if (i < 0) break; pick[i] = can.pop(); }
  const out = pick.map(t => { const no = t.lie && lies < want; if (no) lies++; return { kind: t.kind, say: AD[t.kind](no ? t.lie : t.n), real: !no }; });
  return { lines: mix([...out, ...two]), lies };
}
/** 20 for a right call with your own legs, 10 for a lucky guess. */
export const callScore = (line, said, walked) => said === line.real ? (walked ? 20 : 10) : 0;
export function townTitle(s) { return s >= 95 ? '중개사가 울고 갔다' : s >= 75 ? '발품으로 속을 일 없음' : s >= 50 ? '반은 믿고 반은 걸었다' : '전단지를 그대로 믿는 코롱이'; }

/* ---------- who gets the money when a home is sold at auction (deed.html) ----------
   Money in 만원, dates as 'YYYY-MM-DD'. Read on law.go.kr on 2026-12-20: 주택임대차보호법 제3조, 제3조의2, 제3조의3 6항, 제3조의5, 제8조,
   its 시행령 제10조, 제11조 with every amendment since 2010, 국세기본법 제35조, 지방세기본법 제71조.
   Left out on purpose: auction costs, wages, provisional seizure. */
// the table that counts is the one in force when the first mortgage was registered. [from, deposit limits, protected amounts] for the four tiers
export const SMALL = [
  ['2010-07-26', [7500, 6500, 5500, 4000], [2500, 2200, 1900, 1400]], ['2014-01-01', [9500, 8000, 6000, 4500], [3200, 2700, 2000, 1500]],
  ['2016-03-31', [10000, 8000, 6000, 5000], [3400, 2700, 2000, 1700]], ['2018-09-18', [11000, 10000, 6000, 5000], [3700, 3400, 2000, 1700]],
  ['2021-05-11', [15000, 13000, 7000, 6000], [5000, 4300, 2300, 2000]], ['2023-02-21', [16500, 14500, 8500, 7500], [5500, 4800, 2800, 2500]]];
// some cities changed tier: the tier of each place in each of the six tables
export const PLACES = [['seoul', '서울', [0, 0, 0, 0, 0, 0]], ['inner', '인천, 수원, 성남, 고양, 부천처럼 과밀억제권역', [1, 1, 1, 1, 1, 1]], ['yongin', '용인', [2, 2, 2, 1, 1, 1]], ['hwaseong', '화성', [3, 3, 3, 1, 1, 1]], ['sejong', '세종', [3, 3, 2, 1, 1, 1]], ['gimpo', '김포', [2, 2, 2, 2, 1, 1]],
  ['metro', '부산, 대구, 광주, 대전, 울산 (군 빼고)', [2, 2, 2, 2, 2, 2]], ['ansan', '안산, 경기 광주', [2, 2, 2, 2, 2, 2]], ['paju', '파주', [3, 3, 3, 2, 2, 2]], ['icheon', '이천, 평택', [3, 3, 3, 3, 2, 2]], ['other', '그 밖의 지역', [3, 3, 3, 3, 3, 3]]];
/** { limit, share } for the date of the first mortgage. No mortgage: today's table. Before the oldest table here: null. */
export function smallRule(place, date) {
  const i = date ? SMALL.findLastIndex(r => r[0] <= date) : SMALL.length - 1; if (i < 0) return null;
  const tier = PLACES.find(p => p[0] === place)[2][i]; return { limit: SMALL[i][1][tier], share: SMALL[i][2][tier], from: SMALL[i][0] };
}
export const dayAfter = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10); };
/** From when a tenant can stand against others: midnight after both moving in and reporting it. */
export const standsFrom = t => t.moved && t.reported ? dayAfter(t.moved > t.reported ? t.moved : t.reported) : null;
// a place in the line. A right that starts at midnight comes before everything registered in the daytime of that day
function place(c) {
  if (c.kind === 'mortgage') return c.date + ' 2';
  if (c.kind === 'tax') return c.date + ' 1'; // a right has to be older than the tax day, the same day is too late
  const from = standsFrom(c); if (!from || !c.stamped) return null;
  return c.stamped < from ? from + ' 0' : c.stamped + ' 2';
}
// claims: mortgage { who, amount, date } | tax { who, amount, date (법정기일), own (levied on this very home) } | tenant { who, amount, moved, reported, stamped, registered (임차권등기 day), void (signed with someone who had no right) }
export function auction({ price, region = 'seoul', claims }) {
  const rows = claims.map((c, i) => ({ ...c, i, got: 0, small: 0 })), steps = []; let left = price;
  const pay = (r, sum, why) => { sum = Math.max(0, Math.min(sum, r.amount - r.got, left)); if (!sum) return 0; r.got += sum; left -= sum; steps.push({ i: r.i, sum, why, left }); return sum; };
  const first = rows.filter(r => r.kind === 'mortgage').map(r => r.date).sort()[0], rule = smallRule(region, first), barred = rows.map(r => r.registered).filter(Boolean).sort()[0];
  // 1. tenants with a small deposit take a part before everybody, all of them together at most half of the price
  const small = rule ? rows.filter(r => r.kind === 'tenant' && !r.void && standsFrom(r) && r.amount <= rule.limit && !(barred && !r.registered && r.moved > barred)) : [];
  const want = small.map(r => Math.min(r.amount, rule.share)), sum = want.reduce((a, b) => a + b, 0), half = Math.floor(price / 2);
  small.forEach((r, k) => { r.small = pay(r, sum > half ? Math.floor(want[k] * half / sum) : want[k], 'small'); });
  // 2. taxes levied on this home
  const own = rows.filter(r => r.kind === 'tax' && r.own); for (const r of own) pay(r, r.amount, 'own');
  // 3. everybody else by date. Equal places share by what is still owed
  const line = rows.filter(r => !r.void && !(r.kind === 'tax' && r.own) && place(r)).map(r => ({ r, at: place(r) })).sort((a, b) => a.at < b.at ? -1 : a.at > b.at ? 1 : 0);
  for (let a = 0, b; a < line.length; a = b) {
    for (b = a + 1; b < line.length && line[b].at === line[a].at;) b++;
    const tie = line.slice(a, b).map(x => x.r), owed = tie.map(r => r.amount - r.got), all = owed.reduce((x, y) => x + y, 0), pot = left;
    tie.forEach((r, k) => pay(r, all > pot ? Math.floor(owed[k] * pot / all) : owed[k], 'line'));
  }
  // 4. a tenant whose stamp is older than the tax on this home takes that tax's money instead; nobody else is touched
  for (const t of own.toSorted((x, y) => x.date < y.date ? 1 : -1)) for (const { r, at } of line) if (r.kind === 'tenant' && at < t.date + ' 1') {
    const move = Math.min(t.got, r.amount - r.got); if (move > 0) { t.got -= move; r.got += move; steps.push({ i: r.i, sum: move, why: 'swap', from: t.i, left }); }
  }
  // a tenant who stood there before the first mortgage may stay until the new owner pays the rest
  for (const r of rows) { const from = r.kind === 'tenant' && !r.void && standsFrom(r); r.stays = !!from && (!first || from <= first); }
  return { rows, steps, left, rule, tooOld: !rule };
}
