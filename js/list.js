// Every home I have seen, the best one first, and the same homes side by side.
import { money, monthDay } from './core.js';
import { GROUPS, ITEMS } from './checks.js';
import { SP } from './config.js';
import { $, el, nav } from './ui.js';
import { homes, tallyOf, addHome } from './homes.js';
import { photoURL } from './photos.js';

export const price = h => [h.deposit && `보증금 ${money(h.deposit)}`, h.rent && `월세 ${money(h.rent)}`].filter(Boolean).join(', ') || '값은 아직';
const state = t => t.stop ? ['stop', '도장 금지'] : t.bad ? ['bad', `걸림 ${t.bad}`] : t.ok ? ['ok', t.left ? '아직 멀쩡' : '합격'] : ['', '아직 안 봄'];

function card(h) {
  const t = tallyOf(h), [cls, word] = state(t), pic = el('span', { className: 'pic' }, el('img', { src: SP.curious, alt: '' })), done = ITEMS.length - t.left;
  if (h.photos?.length) photoURL(h.photos[0]).then(u => { if (u) pic.replaceChildren(el('img', { className: 'photo', src: u, alt: '' })); });
  return el('button', { type: 'button', className: 'homecard', onclick: () => nav.open(h.key) }, pic,
    el('span', { className: 'hometext' }, el('b', {}, h.name), el('span', {}, price(h)), el('small', {}, `${monthDay(h.date)}, ${ITEMS.length}개 중 ${done}개 봄`)),
    el('span', { className: 'mark ' + cls }, word));
}
export function render() {
  const all = homes();
  $('listImg').src = all.length ? SP.front : SP.curious;
  $('listSay').textContent = all.length ? '멀쩡한 집부터 줄 세웠어' : '집 보러 가? 같이 가자!';
  $('homeList').replaceChildren(...all.map(card));
  $('listHelp').hidden = all.length > 0;
}
$('addHome').addEventListener('click', () => nav.open(addHome()));

/* ---------- side by side ---------- */
export function renderCompare() {
  const all = homes();
  $('compareEmpty').hidden = all.length > 1; $('compareBox').hidden = all.length < 2;
  if (all.length < 2) return;
  const row = (name, fn) => el('tr', {}, el('th', { scope: 'row' }, name), ...all.map(h => el('td', {}, fn(h))));
  const bads = (h, g) => { const l = g.items.filter(i => h.checks?.[i.id]?.s === 'bad'); return l.length ? el('ul', {}, ...l.map(i => el('li', {}, h.checks[i.id].note || `아님: ${i.t}`))) : el('span', { className: 'none' }, g.items.some(i => h.checks?.[i.id]) ? '없음' : '안 봄'); };
  const mark = h => { const [c, w] = state(tallyOf(h)); return el('span', { className: 'mark ' + c }, w); };
  $('compareTable').replaceChildren(
    el('thead', {}, el('tr', {}, el('td', {}), ...all.map(h => el('th', { scope: 'col' }, el('button', { type: 'button', className: 'linkname', onclick: () => nav.open(h.key) }, h.name))))),
    el('tbody', {}, row('결론', mark), row('보증금', h => money(h.deposit || 0)), row('월세', h => money(h.rent || 0)), row('관리비', h => money(h.fee || 0)), ...GROUPS.map(g => row(g.name, h => bads(h, g)))));
}
