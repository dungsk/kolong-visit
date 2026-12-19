// One home, used standing in it with one hand: pick a group, tap blue or red, take a photo of what is off.
import { money, readMoney, askText } from './core.js';
import { GROUPS, ITEMS } from './checks.js';
import { SP, PHOTO_MAX } from './config.js';
import { $, el, toast, copyText, twoTap, nav } from './ui.js';
import { home, edit, setCheck, dropHome, tallyOf, sayOf } from './homes.js';
import { addPhotos, dropPhoto, photoURL, thumb } from './photos.js';

let key = null, group = 'before', photoAt = '', timers = new Map();
const FACE = { start: 'curious', half: 'front', some: 'sulky', stop: 'surprised', good: 'love' };

/* ---------- typing is saved after a short pause, and always before leaving ---------- */
function later(id, fn) { clearTimeout(timers.get(id)?.t); timers.set(id, { fn, t: setTimeout(() => { timers.delete(id); fn(); }, 500) }); }
export function flush() { const all = [...timers.values()]; timers.clear(); for (const { fn, t } of all) { clearTimeout(t); fn(); } }
export const isTyping = () => timers.size > 0 || (!$('visitView').hidden && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || ''));

/* ---------- photos ---------- */
const photosAt = at => (home(key)?.photos || []).filter(p => (p.at || '') === at);
const addBtn = at => el('button', { type: 'button', className: 'ph add', 'aria-label': '사진 찍기', onclick: () => { photoAt = at; $('photoInput').click(); } }, el('b', {}, '+'), el('span', {}, '사진'));
const strip = at => el('div', { className: 'photos' }, ...photosAt(at).map(p => thumb(p, openViewer)), addBtn(at));
function redrawPhotos(at) { flush(); if (at) document.querySelector(`[data-check="${at}"]`)?.replaceWith(row(ITEMS.find(i => i.id === at))); else $('homePhotos').replaceChildren(strip('')); }
$('photoInput').addEventListener('change', async e => {
  const files = [...e.target.files], at = photoAt, k = key, room = PHOTO_MAX - (home(k)?.photos?.length || 0); e.target.value = '';
  if (files.length > room) toast(`사진은 집마다 ${PHOTO_MAX}장까지예요`);
  if (room <= 0) return;
  const { added, failed } = await addPhotos(files.slice(0, room), at);
  if (failed) toast('못 읽은 사진이 있어요. 다른 사진으로 해 주세요');
  if (home(k)) edit(k, { photos: [...(home(k).photos || []), ...added] }); else added.forEach(dropPhoto);
  if (k === key) redrawPhotos(at);
});
let viewing = null;
function openViewer(p) {
  viewing = p; $('viewerImg').removeAttribute('src');
  photoURL(p).then(u => { if (u) $('viewerImg').src = u; });
  $('viewer').hidden = false; $('viewerClose').focus();
}
const closeViewer = () => { $('viewer').hidden = true; };
twoTap($('viewerDel'), '사진 지우기', '한 번 더 누르면 지워져요', () => {
  const p = home(key)?.photos?.find(x => x.k === viewing.k) || viewing;
  edit(key, { photos: (home(key)?.photos || []).filter(x => x.k !== p.k) }); dropPhoto(p); closeViewer(); redrawPhotos(p.at || ''); toast('사진을 지웠어요');
});
$('viewerClose').addEventListener('click', closeViewer);
$('viewer').addEventListener('click', e => { if (e.target.id === 'viewer') closeViewer(); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeViewer(); });

/* ---------- one check ---------- */
function row(i) {
  const k = key, now = home(k)?.checks?.[i.id] || {};
  const pick = (s, word) => el('button', { type: 'button', className: s, 'aria-pressed': String(now.s === s), onclick: () => {
    flush(); setCheck(k, i.id, { s: now.s === s ? '' : s });
    document.querySelector(`[data-check="${i.id}"]`).replaceWith(row(i)); summary();
  } }, word);
  const bad = now.s === 'bad';
  return el('li', { className: 'check ' + (now.s || ''), dataset: { check: i.id } },
    el('div', { className: 'q' }, el('b', {}, i.t), el('p', {}, i.how, i.read ? el('a', { href: `../kolong-money/${i.read}.html` }, '왜 그런지 1분 글') : null)),
    el('div', { className: 'pick' }, pick('ok', '괜찮아'), pick('bad', '걸려')),
    bad && i.stop ? el('p', { className: 'stopline' }, '이게 풀리기 전에는 도장 찍지 말기') : null,
    bad ? el('div', { className: 'more' }, el('input', { type: 'text', value: now.note || '', maxLength: 120, placeholder: '무엇이 이상했나', 'aria-label': `${i.t}: 무엇이 이상했나`,
      oninput: e => { const v = e.target.value; later('note:' + i.id, () => setCheck(k, i.id, { note: v })); } }), strip(i.id)) : null);
}

/* ---------- the whole screen ---------- */
function summary() {
  const h = home(key); if (!h) return;
  const t = tallyOf(h), v = sayOf(h);
  $('visitImg').src = SP[FACE[v.mood]]; $('visitSay').textContent = v.say; $('visitHello').className = 'hello ' + v.mood;
  $('groups').replaceChildren(...GROUPS.map(g => {
    const s = g.items.map(i => h.checks?.[i.id]?.s), left = s.filter(x => !x).length;
    return el('button', { type: 'button', 'aria-pressed': String(g.id === group), onclick: () => { flush(); group = g.id; drawGroup(); summary(); $('groups').scrollIntoView({ block: 'start' }); } },
      g.name, el('small', { className: s.includes('bad') ? 'bad' : left ? '' : 'ok' }, s.includes('bad') ? `걸림 ${s.filter(x => x === 'bad').length}` : left ? `${left} 남음` : '끝'));
  }));
  $('askBtn').hidden = !askText(h, ITEMS); $('askCount').textContent = t.bad ? `걸린 것 ${t.bad}개` : '';
}
function drawGroup() {
  const n = GROUPS.findIndex(g => g.id === group), next = GROUPS[n + 1];
  $('checks').replaceChildren(...GROUPS[n].items.map(row));
  $('nextGroup').hidden = !next; if (next) $('nextGroup').textContent = `다음: ${next.name}`;
}
$('nextGroup').addEventListener('click', () => { flush(); group = GROUPS[GROUPS.findIndex(g => g.id === group) + 1].id; drawGroup(); summary(); $('groups').scrollIntoView({ block: 'start' }); });

const MONEY = [['hDeposit', 'deposit'], ['hRent', 'rent'], ['hFee', 'fee']];
const said = (id, n) => { $(id + 'Say').textContent = n ? money(n) : ''; };
for (const [id, f] of MONEY) $(id).addEventListener('input', e => { const n = readMoney(e.target.value), k = key; said(id, n); later(f, () => edit(k, { [f]: n })); });
$('hName').addEventListener('input', e => { const v = e.target.value.trim(), k = key; later('name', () => edit(k, { name: v || '이름 없는 집' })); });
$('hDate').addEventListener('input', e => { if (e.target.value) edit(key, { date: e.target.value }); });
$('hMemo').addEventListener('input', e => { const v = e.target.value, k = key; later('memo', () => edit(k, { memo: v })); });
$('askBtn').addEventListener('click', async () => { flush(); toast(await copyText(askText(home(key), ITEMS)) ? '물어볼 말을 복사했어요. 문자에 붙여 넣어요' : '복사하지 못했어요'); });
twoTap($('dropHome'), '이 집 지우기', '사진까지 정말 지우기', () => { timers.forEach(x => clearTimeout(x.t)); timers.clear(); dropHome(key); toast('지웠어요'); nav.show('list'); });

export function open(k) { if (k !== key) group = 'before'; key = k; return !!home(k); }
export function close() { flush(); closeViewer(); }
export function render() {
  const h = home(key); if (!h) return;
  $('hName').value = h.name; $('hDate').value = h.date; $('hMemo').value = h.memo || '';
  for (const [id, f] of MONEY) { $(id).value = h[f] ? h[f].toLocaleString('ko-KR') : ''; said(id, h[f]); }
  redrawPhotos(''); drawGroup(); summary();
}
