// The homes themselves, without a screen. Each edit starts from the stored home, so a photo id that arrived meanwhile is kept.
import { get, live, put, remove } from './store.js';
import { today, newId, ranked, tally, verdict } from './core.js';
import { ITEMS } from './checks.js';
import { dropPhoto } from './photos.js';

export const home = key => get('homes', key);
export const homes = () => ranked(live('homes'), ITEMS);
export const tallyOf = h => tally(h, ITEMS);
export const sayOf = h => verdict(tallyOf(h));
export function addHome() {
  const key = newId(), n = live('homes').length + 1;
  put('homes', key, { name: `${n}번 집`, date: today(), made: Date.now(), deposit: 0, rent: 0, fee: 0, memo: '', checks: {}, photos: [] });
  return key;
}
export function edit(key, change) { const h = home(key); if (h) put('homes', key, { ...h, ...change }); }
export function setCheck(key, id, change) {
  const h = home(key); if (!h) return;
  const checks = { ...h.checks }, now = { ...checks[id], ...change };
  if (now.s) checks[id] = now; else delete checks[id];
  edit(key, { checks });
}
export function dropHome(key) { for (const p of home(key)?.photos || []) dropPhoto(p); remove('homes', key); }
