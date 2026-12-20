// 번개 등기부: makes one home after another. Whether to sign is not written anywhere: auction() in core.js sells the home at 80% and we look at what is left for me.
import { auction, money } from './core.js';

export const CUT = .8, ME = '나';
const OWNERS = ['김두식', '박말순', '이창포', '최고봉', '정다운', '한방울', '오만원', '조용히'], TRUSTS = ['한마음신탁', '든든신탁', '하늘신탁'], BANKS = ['곰표은행', '바위은행', '당근은행', '번개저축은행'];
const SWEET = ['이거 오늘 안 하면 나간다?', '내가 동생 같아서 주는 거야.', '방금 다른 사람도 보고 갔어.', '등기부? 내가 다 봤지. 깨끗해.', '고민은 계약하고 해도 돼.', '여기 살면 다 부자 돼서 나가.', '수수료는 안 깎아 줘. 정은 줄게.', '햇빛? 있지. 여름에.', '주인이 진짜 착해. 나랑 친해.'];
// kind: from which round it can come up, what the fox says about it, and the lesson after it
const KIND = {
  clean: { from: 0, why: '빚이 없고 보증금도 집값보다 한참 낮아' }, loanOk: { from: 0, say: ['대출 조금 있는데 다들 있어.'], why: '빚 먼저 주고도 내 돈이 다 남아' },
  loanBad: { from: 0, say: ['그 대출? 금방 갚는대.', '은행이 빌려준 거면 좋은 집이란 뜻이지.'], why: '은행이 먼저 받아 가면 내 돈이 모자라' },
  erased: { from: 3, say: ['빨간 줄? 예쁘라고 그은 거야.', '그건 옛날 빚이야.'], why: '줄이 그어진 빚은 이미 갚은 빚이야. 겁낼 거 없어' },
  full: { from: 3, say: ['빚 하나도 없어. 완전 깨끗해!', '빚이 없는데 뭐가 무서워?'], why: '빚이 없어도 보증금이 집값이랑 비슷하면 깡통이야' },
  other: { from: 3, say: ['주인이 바빠서 사촌이 왔어.', '이 사람이 주인이나 마찬가지야.'], why: '주인 아닌 사람이랑 계약했어. 위임장부터 봐야 해' },
  trust: { from: 6, say: ['신탁? 믿을 신이잖아. 믿어.', '이름만 신탁이야.'], why: '진짜 주인은 신탁회사야. 거기 허락 없는 계약은 나를 못 지켜 줘' },
  sameDay: { from: 6, say: ['이사 날 대출 좀 받는대. 별거 아니야.'], why: '내 힘은 전입신고 다음 날 0시에 생겨. 같은 날 대출이 앞에 서' },
  crowd: { from: 6, say: ['이 집 인기 많아. 다들 오래 살아.', '옆방 사람들 다 좋은 사람이야.'], why: '먼저 들어온 세입자들이 먼저 받아 가' },
  after: { from: 9, say: ['주인이 나중에 대출 크게 받는대. 무섭지?'], why: '내가 먼저 전입신고하고 확정일자를 받았어. 나중 빚은 내 뒤에 서' },
  lateReport: { from: 9, say: ['전입신고는 천천히 해도 돼.', '짐부터 풀어. 신고는 다음에 해.'], why: '전입신고를 미루는 사이에 은행이 앞에 섰어' },
  tax: { from: 9, say: ['주인이 세금을 좀 깜빡했대.'], why: '밀린 세금이 내 확정일자보다 먼저야' },
  stuck: { from: 9, say: ['먼저 살던 사람이 짐을 빨리 뺐어.'], why: '전에 살던 사람도 돈을 못 받고 나간 집이야. 그 사람이 먼저 받아' },
};
export const KINDS = Object.keys(KIND);
const day = d => `3월 ${d}일`, date = d => `2026-03-${String(d).padStart(2, '0')}`;

/** A home for this round: { kind, price, deposit, sale, rows: [[label, value, struck]], say, safe, kept, first (money gone before me), why } */
export function deal(round, rnd = Math.random, want) {
  const pick = a => a[Math.floor(rnd() * a.length)], open = KINDS.filter(k => KIND[k].from <= round), good = ['clean', 'loanOk', 'erased', 'after'], yes = rnd() < .46;
  // newly met kinds come up more, and about half of the homes are fine
  const pool = open.filter(k => good.includes(k) === yes), fresh = pool.filter(k => KIND[k].from && KIND[k].from >= round - 3), kind = want || pick(fresh.length && rnd() < .6 ? fresh : pool);
  const price = 10000 * (3 + Math.floor(rnd() * 6)), part = (a, b) => Math.round(price * (a + rnd() * (b - a)) / 1000) * 1000, sale = price * CUT;
  const deposit = kind === 'full' ? part(.93, 1) : kind === 'clean' || kind === 'erased' || kind === 'after' ? part(.58, .68) : part(.57, .62);
  const owner = pick(OWNERS), came = kind === 'other' || kind === 'trust' ? pick(OWNERS.filter(x => x !== owner)) : owner, holder = kind === 'trust' ? pick(TRUSTS) : owner, bank = pick(BANKS), claims = [], rows = [];
  const loan = (amount, d, text) => { claims.push({ kind: 'mortgage', who: bank, amount, date: d }); rows.push([`${bank} 빚`, `${money(amount)}, ${text}`]); };
  const big = () => part(.42, .6), reported = kind === 'lateReport' ? 12 : 2;
  if (kind === 'loanOk') loan(part(.05, .1), '2024-05-10', '2024년');
  if (kind === 'loanBad') loan(big(), '2024-05-10', '2024년');
  if (kind === 'erased') rows.push([`${bank} 빚`, `${money(big())}, 2021년`, true]);
  if (kind === 'sameDay') loan(big(), date(2), day(2));
  if (kind === 'after') loan(big(), date(9), day(9));
  if (kind === 'lateReport') loan(big(), date(9), day(9));
  if (kind === 'crowd') { const n = 3 + Math.floor(rnd() * 3), each = Math.ceil(part(.42, .55) / n / 1000) * 1000; for (let i = 0; i < n; i++) claims.push({ kind: 'tenant', who: `세입자 ${i + 1}`, amount: each, moved: '2024-04-01', reported: '2024-04-01', stamped: '2024-04-01' }); rows.push([`먼저 온 세입자 ${n}명`, `보증금 모두 ${money(each * n)}`]); }
  if (kind === 'tax') { const t = big(); claims.push({ kind: 'tax', who: '세무서', amount: t, date: '2025-05-31' }); rows.push(['밀린 세금', `${money(t)}, 2025년`]); }
  if (kind === 'stuck') { const t = part(.5, .6); claims.push({ kind: 'tenant', who: '전 세입자', amount: t, moved: '2023-02-01', reported: '2023-02-01', stamped: '2023-02-01', registered: '2025-03-01' }); rows.push(['임차권등기', `${money(t)}, 전 세입자`]); }
  if (!rows.length) rows.push(['빚', '없음']);
  claims.push({ kind: 'tenant', who: ME, amount: deposit, moved: date(2), reported: date(reported), stamped: date(2), void: kind === 'other' || kind === 'trust' });
  const sold = auction({ price: sale, claims }), me = sold.rows.at(-1), says = KIND[kind].say;
  return { kind, price, deposit, sale, rows: [['집주인', holder], ['계약하러 온 사람', came], ['내 전입신고', `${day(reported)}, 이사는 ${day(2)}`], ...rows], say: says && rnd() < .7 ? pick(says) : pick(SWEET), safe: me.got >= deposit, kept: me.got, first: sold.rows.slice(0, -1).reduce((a, r) => a + r.got, 0), why: KIND[kind].why };
}
/** Seconds for this round: a slow start, then shorter and shorter. */
export const clock = round => Math.max(6, 15 - round * .5);
// [from this many homes, name of the friend, mood, title, line]
export const GRADE = [[0, 'mungchi', 'cry', '너 사장 단골손님', '너 사장이 명절에 선물 세트를 보낸다'], [4, 'mungchi', 'wow', '도장부터 꺼내는 사람', '한 번만 더 읽자. 한 번만'], [8, 'hwik', 'smug', '눈치로 사는 사람', '서류는 안 읽었는데 느낌이 맞았다'], [13, 'naengi', 'smug', '등기부 읽는 고양이', '중개사가 말을 시작하면 서류를 넘긴다'], [20, 'kko', 'happy', '동네 이사 반장', '이사 가는 친구들이 다 전화한다'], [30, 'neo', 'cry', '너 사장이 피하는 사람', '너 사장이 길을 건너서 도망갔다']];
export const gradeOf = n => GRADE.findLast(g => n >= g[0]);
