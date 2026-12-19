// Entry point: the shared frame (shell.js) around the list, the comparison and one home.
// The address says which screen it is (#list, #compare, #h/<key>), so the phone's back button works.
import { ST, loadStore } from './store.js';
import { sync, sync$ } from './drive.js';
import { $, nav, toast } from './ui.js';
import { forgetPhotos } from './photos.js';
import * as list from './list.js';
import * as visit from './visit.js';
import { startShell } from './shell.js';
import { homes } from './homes.js';

const DRAW = { list: list.render, compare: list.renderCompare, visit: visit.render };
let view = '';
function go() {
  const h = location.hash.slice(1), k = h.startsWith('h/') ? h.slice(2) : '';
  let to = k ? 'visit' : h === 'compare' ? 'compare' : 'list';
  if (view === 'visit') visit.close();
  if (k && !visit.open(k)) { to = 'list'; history.replaceState(null, '', '#list'); }
  view = to;
  for (const v of Object.keys(DRAW)) $(v + 'View').hidden = v !== view;
  for (const b of $('tabs').children) if (b.dataset.view === (view === 'visit' ? 'list' : view)) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  DRAW[view](); scrollTo(0, 0);
}
const draw = () => { if (view && !(view === 'visit' && visit.isTyping())) DRAW[view](); }; // never redraw over something being typed
nav.show = v => { if (location.hash === '#' + v) go(); else location.hash = v; };
nav.open = k => { location.hash = 'h/' + k; };
for (const b of $('tabs').children) b.addEventListener('click', () => nav.show(b.dataset.view));
$('backBtn').addEventListener('click', () => nav.show('list'));
addEventListener('hashchange', go);

$('logoutYes').addEventListener('click', () => forgetPhotos(ST.homes)); // before the shell empties the store
async function comeBack() { if (document.hidden || sync$.busy || visit.isTyping()) return; await loadStore(); draw(); }
addEventListener('pageshow', e => { if (e.persisted) comeBack(); });

await startShell({ render: draw, chip: () => { const n = homes().length; return n ? `집 ${n}곳` : '첫 집'; }, onHide: visit.flush });
go();
// photos live only on this device until sign-in; ask the browser not to clear them when space runs low
navigator.storage?.persist?.().catch(() => {});
window.kolong = { ST, sync }; // for debugging in the browser console
