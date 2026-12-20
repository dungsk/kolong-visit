// deed.html: read the papers of a home, circle the trap with a red pen, sign or run, then watch the auction pay everybody in order.
// The order and the sums are auction() in core.js, the cases are in deeds.js. Saved on this device: how each case ended.
import { auction, money, readMoney, PLACES, standsFrom } from './core.js';
import { CASES, outcome, ending } from './deeds.js';
import { pic } from '../../kolong/js/friends.js';

const $ = id => document.getElementById(id), KEY = 'kolong-deed-v1', calm = matchMedia('(prefers-reduced-motion:reduce)').matches, WORD = { solved: '해결', safe: '무사', missed: '놓침', lost: '당함' };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const face = name => `sprites/${name}.webp`, wait = ms => new Promise(ok => setTimeout(ok, calm ? 0 : ms));
const book = (() => { try { const s = JSON.parse(localStorage.getItem(KEY)), o = {}; for (const c of CASES) if (Object.hasOwn(WORD, s?.[c.id]?.end) && Number.isFinite(s[c.id].kept)) o[c.id] = { end: s[c.id].end, kept: s[c.id].kept, found: !!s[c.id].found }; return o; } catch { return {}; } })();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { /* private window: the book lasts until it is closed */ } };
const show = id => { for (const m of document.querySelectorAll('main')) m.hidden = m.id !== id; $(id).focus({ preventScroll: true }); scrollTo(0, 0); };

// one stroke of the pen, a little more than once around
function ring(fresh = true) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('aria-hidden', 'true'); if (fresh) s.setAttribute('class', 'fresh');
  p.setAttribute('class', 'pen'); p.setAttribute('d', 'M62 5 C25 -2 1 22 2 53 C3 88 40 99 68 95 C96 90 101 62 98 42 C94 12 66 1 34 8'); s.append(p); return s;
}
document.querySelector('.ring').append(ring());

// ---- the file of cases
let at = 0, c = CASES[0], ink = 3, found = false, open = true, turn = 0; // open: the trap has not been circled yet
const chop = e => el('b', { className: `chop ${e}`, textContent: WORD[e] }), waiting = () => CASES.findIndex(x => !book[x.id]);
function home() {
  turn++; show('home'); const n = Object.keys(book).length; $('start').textContent = !n ? '첫 사건 열기' : n < CASES.length ? `${waiting() + 1}번 사건 열기` : '사건 수첩 보기';
  $('files').replaceChildren(...CASES.map((x, i) => el('li', {}, el('button', { type: 'button', onclick: () => unfold(i) }, el('i', { textContent: i + 1 }), el('span', { textContent: x.name }), ...(book[x.id] ? [chop(book[x.id].end)] : [])))));
}
const go = () => { const i = waiting(); if (i < 0) report(); else unfold(i); };
$('start').addEventListener('click', go); $('next').addEventListener('click', go);
for (const b of document.querySelectorAll('.quit')) b.addEventListener('click', home);

// ---- reading the papers
const talk = (name, text) => { $('face').src = face(name); $('say').textContent = text; };
const pens = () => { $('ink').ariaLabel = `빨간펜 ${ink}번 남음`; $('ink').replaceChildren(...[0, 1, 2].map(i => el('i', { className: i < ink ? '' : 'out' }))); };
let seen = new Set(), sheetAt = 0;
function unfold(i) {
  turn++; at = i; c = CASES[i]; ink = 3; found = false; open = true; seen = new Set(); pens(); $('caseNo').textContent = `사건 ${i + 1}`; $('caseName').textContent = c.name; $('facts').textContent = `${c.home}, 보증금 ${money(c.deposit)}${c.id === 'small' ? '에 월세' : ''}`; $('agent').textContent = c.agent;
  $('tabs').replaceChildren(...c.papers.map((p, k) => el('button', { type: 'button', textContent: p.name, onclick: () => lay(k) }))); $('none').hidden = false; $('decide').hidden = true;
  talk('curious', c.papers.length > 1 ? `서류가 ${c.papers.length}장이야. 수상한 줄을 눌러 줘!` : '수상한 줄을 눌러 줘!'); lay(0); show('case');
}
function lay(k) {
  sheetAt = k; [...$('tabs').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === k)));
  $('paper').replaceChildren(el('h3', { textContent: c.papers[k].name }), ...c.papers[k].rows.map(r => {
    if (r.head) return el('p', { className: 'head', textContent: r.head });
    const b = el('button', { type: 'button', className: `entry${r.n === '' ? ' no' : ''}${r.gone ? ' gone' : ''}${seen.has(r) ? ' seen' : ''}`, onclick: () => tap(r, b) }, ...(r.n === '' ? [] : [el('span', { textContent: r.n })]), el('span', { textContent: r.t }), el('span', { textContent: r.x }));
    if (r.gone) b.ariaLabel = `줄이 그어진 기록. ${r.t} ${r.x}`; if (r.bad && !open) b.append(ring(false)); return b;
  }));
}
function tap(r, b) {
  if (!open) return; if (r.bad) return reveal(true);
  if (!seen.has(r)) { seen.add(r); b.classList.add('seen'); ink--; pens(); } // the same line costs ink once
  if (ink <= 0) reveal(false); else talk('sulky', r.not);
}
const trap = () => c.papers.findIndex(p => p.rows.some(r => r.bad));
function reveal(mine) { // the trap gets its circle, by the player or by Korong
  found = mine; open = false; const k = trap();
  if (k >= 0) { if (k !== sheetAt) lay(k); const row = $('paper').children[1 + c.papers[k].rows.findIndex(r => r.bad)]; row.querySelector('svg')?.remove(); row.append(ring()); }
  talk(mine ? 'surprised' : 'sulky', `${mine ? k < 0 ? '정답! ' : '찾았다! ' : k < 0 ? '펜을 다 썼네. ' : '내가 동그라미 칠게. '}${c.found}`); $('none').hidden = true; $('decide').hidden = false;
  if (k >= 0) { const row = $('paper').children[1 + c.papers[k].rows.findIndex(r => r.bad)].getBoundingClientRect(), top = $('hand').getBoundingClientRect().top; if (row.bottom + 14 > top || row.top < 0) scrollBy({ top: row.bottom + 14 - top, behavior: calm ? 'auto' : 'smooth' }); }
}
$('none').addEventListener('click', () => { if (trap() < 0) return reveal(true); ink--; pens(); if (ink <= 0) reveal(false); else talk('sulky', c.papers.length > 1 ? '아니야, 뭔가 있어. 다른 서류도 넘겨 봐.' : '아니야, 뭔가 있어. 한 줄씩 다시 봐.'); });
$('decide').addEventListener('click', () => {
  const row = (a, b) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }));
  $('dealFacts').replaceChildren(row('집', c.home), row('집값', money(c.worth)), row('내 보증금', money(c.deposit))); $('term').textContent = c.term; show('choose');
});
for (const b of $('three').children) b.addEventListener('click', () => settle(b.dataset.k));

// ---- the auction
const WHY = { small: '보증금이 적어서 맨 먼저', own: '이 집에 매긴 세금이라 먼저', swap: '세금 자리까지 대신 받음', line: '줄 선 순서대로' };
/** The queue, drawn once. step(s) pays one step of it, finish() says who is left with nothing. */
function queue(list, coins, r, price, name, dog) {
  const order = [...new Set([...r.steps.map(s => s.i), ...r.rows.map(x => x.i)])], now = r.rows.map(() => 0), why = r.rows.map(() => new Set()), li = [], bit = []; coins.replaceChildren();
  list.replaceChildren(...order.map(i => { const x = r.rows[i], me = i === r.mine, fill = el('i'), small = el('small'), sum = el('span', { textContent: money(x.amount) }); li[i] = { fill, small, sum }; return el('li', { className: me ? 'me' : '' }, ...(me ? [el('img', { src: dog ? face('front') : pic('mungchi', 'cry'), alt: '' })] : []), el('b', { textContent: me ? name : x.who }), sum, small, el('u', {}, fill)); }));
  const give = (i, sum) => {
    now[i] += sum; if (!bit[i]) { bit[i] = el('i', { className: i === r.mine ? 'me' : '' }); coins.append(bit[i]); void bit[i].offsetWidth; }
    bit[i].style.width = `${now[i] / price * 100}%`; li[i].fill.style.width = `${now[i] / r.rows[i].amount * 100}%`; li[i].sum.textContent = now[i] ? `${money(now[i])} 받음` : '0원';
  };
  return { step(s) { give(s.i, s.sum); if (s.why === 'swap') give(s.from, -s.sum); why[s.i].add(WHY[s.why]); li[s.i].small.textContent = [...why[s.i]].join(', '); },
    finish() { for (const x of r.rows) { const gone = x.amount - now[x.i]; if (!now[x.i]) li[x.i].sum.textContent = '0원'; li[x.i].small.textContent = [...why[x.i], ...(gone > 0 ? [`${money(gone)} 못 받음`] : [])].join(', '); } } };
}
// the big number runs down from a to b
const drain = (a, b, mine) => new Promise(ok => { const t0 = performance.now(), tick = now => { const t = calm ? 1 : Math.max(0, Math.min(1, (now - t0) / 480)); $('pot').textContent = money(Math.round(a + (b - a) * t)); if (t < 1 && mine === turn) requestAnimationFrame(tick); else ok(); }; requestAnimationFrame(tick); });
async function settle(key) {
  const mine = ++turn, o = outcome(c, key), end = ending(c, key), run = key === 'run', lost = c.deposit - o.kept; book[c.id] = { end, kept: o.kept, found }; save();
  $('afterNo').textContent = `사건 ${at + 1}`; $('end').hidden = true; $('sale').hidden = $('line').hidden = !o.rows; show('after');
  if (o.rows) {
    $('when').textContent = (run ? '내가 튄 집에는 뭉치가 들어갔다. ' : '') + (c.soldBy || '2년 뒤, 집이 경매로 팔렸다'); $('pot').textContent = money(c.sold); const q = queue($('line'), $('coins'), o, c.sold, run ? '뭉치' : '코롱', !run); await wait(900);
    for (const s of o.steps) { if (mine !== turn) return; q.step(s); await drain(s.why === 'swap' ? s.left : s.left + s.sum, s.left, mine); await wait(o.steps.length > 5 ? 160 : 380); }
    if (mine !== turn) return; q.finish();
  }
  $('kept').textContent = run ? `내 ${money(c.deposit)}은 무사해` : !lost ? `${money(c.deposit)} 다 지켰다!` : o.kept ? `${money(c.deposit)} 중 ${money(o.kept)}만 건졌다` : `${money(c.deposit)}이 다 날아갔다`;
  $('seal').className = end; $('seal').textContent = WORD[end]; $('word').textContent = c.say[key]; $('law').textContent = c.rule; $('next').textContent = waiting() < 0 ? '사건 수첩 보기' : `${waiting() + 1}번 사건 열기`; $('end').hidden = false;
  if (o.rows) $('end').scrollIntoView({ block: 'end', behavior: calm ? 'auto' : 'smooth' });
}

// ---- the notebook at the end
const totals = () => { const l = CASES.filter(x => book[x.id]); return { n: l.filter(x => book[x.id].end === 'solved').length, circles: l.filter(x => book[x.id].found).length, kept: l.reduce((s, x) => s + book[x.id].kept, 0), all: l.reduce((s, x) => s + x.deposit, 0) }; };
const grade = ({ n, kept, all }) => n === CASES.length ? '중개사가 제일 무서워하는 강아지' : kept === all ? '돈은 절대 안 잃는 쫄보 탐정' : n >= 6 ? '도장보다 빨간펜이 빠른 탐정' : n >= 3 ? '햇살에 약한 수습 탐정' : '중개사가 제일 좋아하는 손님';
function report() {
  const t = totals(); $('grade').textContent = grade(t); $('sum').textContent = `보증금 ${money(t.all)} 중 ${money(t.kept)}을 지켰어. 서류는 ${CASES.length}건 중 ${t.circles}건을 제대로 읽었고.`; $('repFace').src = face(t.n >= 6 ? 'love' : 'sulky');
  $('book').replaceChildren(...CASES.map(x => el('li', {}, el('span', { textContent: x.name }), ...(book[x.id] ? [chop(book[x.id].end)] : [])))); show('report');
}
$('calcToo').addEventListener('click', calc); $('own').addEventListener('click', calc);
function paint(g, t, img) {
  const F = "'Pretendard Variable',Pretendard,sans-serif", INK = '#1b211d', write = (s, x, y, size, color = INK, align = 'left', max = 900) => { g.textAlign = align; g.font = `900 ${size}px ${F}`; const w = g.measureText(s).width; if (w > max) g.font = `900 ${size * max / w}px ${F}`; g.fillStyle = color; g.fillText(s, x, y); };
  g.fillStyle = '#e2b96b'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#fcfbf5'; g.strokeStyle = INK; g.lineWidth = 6; g.fillRect(50, 60, 980, 1230); g.strokeRect(50, 60, 980, 1230); write('계약서 탐정 사건 수첩', 90, 140, 44, '#b3160b');
  const lines = ['']; g.font = `900 88px ${F}`; for (const w of grade(t).split(' ')) { const s = lines.at(-1) ? `${lines.at(-1)} ${w}` : w; if (g.measureText(s).width > 620) lines.push(w); else lines[lines.length - 1] = s; } lines.forEach((s, i) => write(s, 90, 246 + i * 98, 88, INK, 'left', 640));
  g.drawImage(img, 740, 160, 270, img.height * 270 / img.width); write(`지킨 돈 ${money(t.kept)}`, 90, 600, 64); g.lineWidth = 2; g.strokeStyle = '#93a394';
  CASES.forEach((x, i) => { const y = 644 + i * 69, e = book[x.id]?.end; g.beginPath(); g.moveTo(90, y); g.lineTo(990, y); g.stroke(); write(x.name, 90, y + 49, 38, INK, 'left', 660); if (e) write(WORD[e], 990, y + 49, 40, e === 'solved' || e === 'safe' ? '#b3160b' : '#4d5850', 'right'); });
}
$('send').addEventListener('click', async () => {
  const b = $('send'), label = '수첩 자랑하기', note = s => { b.textContent = s; setTimeout(() => { b.textContent = label; }, 1800); }, t = totals(), url = location.origin + location.pathname, text = `나는 "${grade(t)}". 보증금 ${money(t.all)} 중 ${money(t.kept)}을 지켰어. 너는 안 속을 자신 있어?`;
  try {
    const v = el('canvas', { width: 1080, height: 1350 }), img = el('img', { src: face(t.n >= 6 ? 'love' : 'sulky') }); await img.decode(); paint(v.getContext('2d'), t, img);
    const file = await new Promise(ok => v.toBlob(x => ok(new File([x], 'korong-detective.png', { type: 'image/png' })), 'image/png'));
    if (navigator.share) { const data = { text, url }; if (navigator.canShare?.({ files: [file] })) data.files = [file]; await navigator.share(data); return; }
    await navigator.clipboard.writeText(`${text}\n${url}`); note('글을 복사했어요');
  } catch (e) { if (e.name !== 'AbortError') note('화면을 캡처해서 보내 주세요'); }
});

// ---- my own home. Nothing here is stored or sent
let loans = [], people = [];
const date = (label, value) => { const i = el('input', { type: 'date', value }); return [el('label', {}, label, i), i]; };
const cash = (label, value) => { const i = el('input', { inputMode: 'numeric', maxLength: 14, value: value.toLocaleString('ko-KR') }), s = el('small'); return [el('label', {}, label, i, s), i, s]; };
const drop = (node, forget) => el('button', { type: 'button', textContent: '이 줄 지우기', onclick: () => { forget(); node().remove(); sums(); } });
function addLoan(amount = 10000, day = '2024-05-10') {
  const [a, sum, say] = cash('채권최고액 (만 원)', amount), [b, when] = date('접수한 날', day), item = { sum, say, when }, n = el('div', { className: 'item' }, el('div', { className: 'two' }, a, b), drop(() => n, () => { loans = loans.filter(x => x !== item); })); loans.push(item); $('loans').append(n);
}
function addTenant(amount = 8000, day = '2024-09-01') {
  const [a, sum, say] = cash('보증금 (만 원)', amount), [b, when] = date('이사하고 전입한 날', day), [d, stamp] = date('확정일자', day), item = { sum, say, when, stamp }, n = el('div', { className: 'item' }, a, el('div', { className: 'two' }, b, d), drop(() => n, () => { people = people.filter(x => x !== item); })); people.push(item); $('tenants').append(n);
}
function calc() {
  turn++; if (!$('region').length) { $('region').append(...PLACES.map(([id, name]) => el('option', { value: id, textContent: name }))); $('worth').value = '30,000'; $('mine').value = '15,000'; for (const k of ['moved', 'reported', 'stamped']) $(k).value = '2026-03-02'; addLoan(12000, '2023-06-20'); }
  sums(); show('calc');
}
$('addLoan').addEventListener('click', () => { if (loans.length < 8) addLoan(); sums(); }); $('addTenant').addEventListener('click', () => { if (people.length < 12) addTenant(); sums(); });
$('form').addEventListener('input', sums); $('form').addEventListener('submit', e => e.preventDefault());
const spoken = s => { const [y, m, d] = s.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };
function sums() {
  const read = (i, s) => { const v = Math.min(9999999, readMoney(i.value)); s.textContent = money(v); return v; }, worth = read($('worth'), $('worth').nextElementSibling), deposit = read($('mine'), $('mine').nextElementSibling), pct = +$('pct').value, price = Math.round(worth * pct / 100); $('pctSay').textContent = `${pct}%`;
  const me = { kind: 'tenant', who: '나', amount: deposit, moved: $('moved').value, reported: $('reported').value, stamped: $('stamped').value };
  const claims = [me, ...loans.map((x, i) => ({ kind: 'mortgage', who: `근저당 ${i + 1}번`, amount: read(x.sum, x.say), date: x.when.value })).filter(x => x.amount && x.date), ...people.map((x, i) => ({ kind: 'tenant', who: `다른 세입자 ${i + 1}`, amount: read(x.sum, x.say), moved: x.when.value, reported: x.when.value, stamped: x.stamp.value })).filter(x => x.amount)];
  if (!deposit || !price) { $('ansWhen').textContent = ''; $('ansBig').textContent = '집값과 보증금을 넣어 줘'; for (const id of ['ansLine', 'ansCoins', 'notes']) $(id).replaceChildren(); return; }
  const r = { ...auction({ price, region: $('region').value, claims }), mine: 0 }, q = queue($('ansLine'), $('ansCoins'), r, price, '나', false); r.steps.forEach(q.step); q.finish();
  const x = r.rows[0], gap = deposit - x.got, from = standsFrom(me), notes = []; $('ansWhen').textContent = `${money(price)}에 팔리면`; $('ansBig').textContent = !gap ? `${money(deposit)} 다 받아!` : x.got ? `${money(x.got)} 받고\n${money(gap)} 못 받아` : '한 푼도 못 받아';
  if (!from) notes.push('이사한 날과 전입신고한 날이 둘 다 있어야 법이 지켜 줘요.');
  else { notes.push(`법이 지켜 주는 건 ${spoken(from)} 0시부터예요.`); if (claims.some(l => l.kind === 'mortgage' && l.date >= me.moved && l.date < from)) notes.push('이사하고 나서 그 전에 잡힌 근저당이 있어요. 며칠 차이로 은행이 앞에 섰어요.'); }
  if (!me.stamped) notes.push('확정일자가 없으면 줄을 설 수 없어요. 주민센터에서 받아 두세요.');
  if (r.tooOld) notes.push('2010년 7월 26일보다 먼저 잡힌 근저당이 있어요. 그때 쓰던 소액임차인 표는 여기 없어서, 먼저 받는 돈을 빼고 셌어요.');
  else if (x.small) notes.push(`보증금이 ${money(r.rule.limit)} 이하라서 ${money(x.small)}을 은행보다 먼저 받아요.`);
  else if (deposit > r.rule.limit) notes.push(`은행보다 먼저 받는 보호는 보증금 ${money(r.rule.limit)}까지예요. 나는 넘어서 못 받아요.`);
  if (x.stays && gap) notes.push(`근저당보다 먼저 들어왔으니 못 받은 ${money(gap)}은 새 주인에게 달라고 할 수 있어요.`);
  $('notes').replaceChildren(...notes.map(t => el('li', { textContent: t })));
}
home();
