// 번개 등기부: sign or run before the time is up. The homes and the right answers come from quick-data.js.
import { money } from './core.js';
import { deal, clock, gradeOf } from './quick-data.js';

const $ = id => document.getElementById(id), KEY = 'kolong-quick-v1', calm = matchMedia('(prefers-reduced-motion:reduce)').matches, FONT = "'Pretendard Variable',Pretendard,sans-serif", INK = '#14294a';
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const face = (id, mood) => `../kolong/friends/${id}-${mood}.webp`, show = id => { for (const m of document.querySelectorAll('main')) m.hidden = m.id !== id; $(id).focus({ preventScroll: true }); scrollTo(0, 0); };
const bestOf = () => { try { return Math.max(0, Math.floor(Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; } }, rival = /^#b=(\d{1,3})$/.test(location.hash) ? +location.hash.slice(3) : 0;
// what to practise in the workbook after losing a home of this kind (skills of kolong-money/js/drill.js)
const LEARN = { erased: 'deed', other: 'deed', trust: 'deed', sameDay: 'order', after: 'order', tax: 'order', stuck: 'order', crowd: 'got', lateReport: 'day' };
let d, round = 0, score = 0, lives = 3, saved = 0, missed = [], open = false, due = 0, left = 0, tick = 0;

function opening() { cancelAnimationFrame(tick); open = false; $('best').textContent = [rival ? `친구 기록 ${rival}집` : '', bestOf() ? `내 최고 ${bestOf()}집` : ''].filter(Boolean).join(', '); show('start'); }
function begin() { round = score = saved = 0; lives = 3; missed = []; try { count('quick'); } catch { /* counter blocked */ } show('play'); deal1(); }
const hearts = () => { $('lives').textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives); $('lives').ariaLabel = `기회 ${lives}번 남음`; $('count').textContent = `${score}집`; };
function deal1() {
  d = deal(round); hearts(); $('neo').src = face('neo', 'smug'); $('say').textContent = d.say; $('price').textContent = money(d.price).replace(/ ?원$/, ''); $('dep').textContent = money(d.deposit).replace(/ ?원$/, '');
  $('rows').replaceChildren(...d.rows.map(([a, b, gone]) => el('div', { className: gone ? 'gone' : '' }, el('dt', {}, a), el('dd', {}, b))));
  const s = $('slip'); s.className = ''; s.style.transform = ''; void s.offsetWidth; s.className = 'in'; $('after').hidden = $('next').hidden = true; $('act').hidden = false; open = true; left = clock(round) * 1000; due = performance.now() + left; cancelAnimationFrame(tick); tick = requestAnimationFrame(run);
}
function run(now) { if (!open) return; const p = Math.max(0, (due - now) / (clock(round) * 1000)); $('time').firstElementChild.style.transform = `scaleX(${p})`; $('time').classList.toggle('hot', p < .35); if (p <= 0) answer(null); else tick = requestAnimationFrame(run); }
// a phone call must not cost a heart
document.addEventListener('visibilitychange', () => { if (!open) return; if (document.hidden) { left = due - performance.now(); cancelAnimationFrame(tick); } else { due = performance.now() + left; tick = requestAnimationFrame(run); } });

function answer(sign) {
  if (!open) return; open = false; cancelAnimationFrame(tick); const right = sign !== null && sign === d.safe, lost = d.deposit - d.kept; round++;
  if (right) { score++; if (sign) saved += d.deposit; } else { lives--; missed.push({ ...d, sign }); }
  hearts(); $('slip').style.transform = ''; $('slip').className = sign ? 'signed' : 'ran'; $('stamp').textContent = sign === null ? '시간 끝' : sign ? '계약' : '튐'; navigator.vibrate?.(right ? 25 : [60, 40, 90]);
  $('neo').src = face('neo', right ? (sign ? 'happy' : 'mad') : 'happy'); $('say').textContent = sign === null ? '꾸물대니까 나갔지!' : right ? (sign ? '거봐, 내가 좋은 집 준다고 했지?' : '아 저 손님 또 튀네!') : sign ? '도장 찍었다? 환불 없다?' : '그 집 휙이가 바로 들어갔어.';
  $('word').textContent = right ? (sign ? '잘 찍었다' : '잘 튀었다') : sign === null ? '너무 늦었다' : sign ? `${money(lost)} 날렸다` : '좋은 집을 놓쳤다'; $('after').className = right ? 'ok' : 'no';
  // 80% of the price, in the order it is paid out
  const voided = !d.kept && !d.safe && d.first < d.sale, seg = (c, n, t) => { const i = el('i', { className: c }, t); i.style.flexGrow = n; return i; }; $('pot').replaceChildren(...(d.first ? [seg('them', d.first, '먼저')] : []), ...(d.kept ? [seg('me', d.kept, '나')] : []), ...(d.sale - d.first - d.kept > 0 ? [seg('rest', d.sale - d.first - d.kept, '')] : []));
  $('potSay').textContent = `경매로 ${money(d.sale)}에 팔리면 ${voided ? '나는 줄에도 못 선다' : d.safe ? '내 돈은 전부 돌아온다' : `나는 ${money(d.deposit)} 중에 ${d.kept ? money(d.kept) + '만' : '한 푼도 못'} 받는다`}`; $('why').textContent = d.why + '.';
  $('next').textContent = lives ? '다음 집' : '결과 보기';
  const at = round; setTimeout(() => { if (at !== round || $('play').hidden) return; $('act').hidden = true; $('after').hidden = $('next').hidden = false; $('next').focus({ preventScroll: true }); $('next').scrollIntoView({ block: 'nearest' }); }, calm ? 0 : 420);
}
function finish() {
  const old = bestOf(), g = gradeOf(score); if (score > old) try { localStorage.setItem(KEY, score); } catch { /* private window */ }
  show('end'); $('pic').ariaLabel = `${score}집 통과. ${g[3]}. ${g[4]}`; paint($('pic'), score > old && old > 0);
  $('miss').replaceChildren(...missed.map(m => el('li', {}, el('b', {}, m.safe ? '놓친 집' : `${money(m.deposit - m.kept)} 날린 집`), el('p', {}, `${m.why}.`), el('a', { href: `../kolong-money/school.html#${LEARN[m.kind] || 'safe'}` }, '이거 손으로 풀어 보기'))));
}
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
async function paint(c, record) {
  const g = c.getContext('2d'), [, id, mood, title, line] = gradeOf(score), im = await load(face(id, mood)); await document.fonts?.load(`900 40px ${FONT}`, '번개').catch(() => {}); c.width = 1080; c.height = 1350;
  const put = (s, x, y, size, color, max = 960) => { g.font = `900 ${size}px ${FONT}`; const m = g.measureText(s).width; if (m > max) g.font = `900 ${size * max / m}px ${FONT}`; g.textAlign = 'center'; g.fillStyle = color; g.fillText(s, x, y); };
  g.fillStyle = '#ffd21f'; g.fillRect(0, 0, 1080, 1350); g.fillStyle = '#ffc400'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(540, 800); g.lineTo(540 + 1500 * Math.cos(a), 800 + 1500 * Math.sin(a)); g.lineTo(540 + 1500 * Math.cos(a + .26), 800 + 1500 * Math.sin(a + .26)); g.fill(); }
  put('번개 등기부', 540, 104, 54, INK); put(`${score}집`, 540, 330, 250, '#d3210f'); put(record ? '내 최고 기록' : rival ? (score > rival ? `친구 ${rival}집을 이겼다` : score === rival ? `친구랑 똑같이 ${rival}집` : `친구는 ${rival}집`) : '안 속고 버텼다', 540, 408, 50, INK);
  const h = 560, w = h * im.width / im.height; g.drawImage(im, 540 - w / 2, 440, w, h); put(title, 540, 1106, 92, INK); put(line, 540, 1176, 44, INK); g.fillStyle = INK; g.fillRect(0, 1236, 1080, 114); put(saved ? `지킨 보증금 ${money(saved)}` : '지킨 보증금 없음', 540, 1311, 50, '#fff'); return c;
}
$('send').addEventListener('click', async () => {
  const b = $('send'), old = b.textContent, text = `나 번개 등기부 ${score}집 버팀. 너는 몇 집이나 버티나 보자\nhttps://dungsk.github.io/kolong-visit/quick.html#b=${score}`, blob = await new Promise(ok => $('pic').toBlob(ok, 'image/png')), files = [new File([blob], 'quick.png', { type: 'image/png' })];
  try { if (navigator.canShare?.({ files })) await navigator.share({ files, text }); else if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); b.textContent = '글을 복사했어'; setTimeout(() => { b.textContent = old; }, 2000); } } catch { /* closed the sheet */ }
});
// throw the paper: right is a stamp, left is a run
let from = null; const slip = $('slip');
slip.addEventListener('pointerdown', e => { if (!open) return; from = e.clientX; slip.className = 'held'; slip.setPointerCapture(e.pointerId); });
slip.addEventListener('pointermove', e => { if (from === null || !open) return; const x = e.clientX - from; slip.style.transform = `translateX(${x}px) rotate(${x / 22}deg)`; $('sign').classList.toggle('lit', x > 80); $('run').classList.toggle('lit', x < -80); });
for (const t of ['pointerup', 'pointercancel']) slip.addEventListener(t, e => { if (from === null) return; const x = e.clientX - from; from = null; $('sign').classList.remove('lit'); $('run').classList.remove('lit'); if (!open) return; slip.style.transform = ''; slip.className = ''; if (t === 'pointerup' && Math.abs(x) > 80) answer(x > 0); });
addEventListener('keydown', e => { if ($('play').hidden || !open) return; if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft') answer(false); });
$('sign').addEventListener('click', () => answer(true)); $('run').addEventListener('click', () => answer(false)); $('next').addEventListener('click', () => lives ? deal1() : finish());
for (const b of ['go', 'again']) $(b).addEventListener('click', begin); $('home').addEventListener('click', opening); opening();
