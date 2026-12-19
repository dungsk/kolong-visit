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
