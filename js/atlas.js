// The map of the whole country in town.html: move it under the frame, read the name of the place, walk there.
// Drawn by MapLibre from OpenFreeMap. The library is only fetched when somebody opens this screen.
import { TOWNS } from './towns.js';

const $ = id => document.getElementById(id), LIB = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.2/dist/maplibre-gl', NEAR = 11.6, SIDE = 1800;
const HASH = { js: 'sha384-X6kbdejl82fAIaiA17OIV7LfhWyT6rQvwuUjE6h1+vcrMM+DMjVkzy6lgHDrNksF', css: 'sha384-uTttxo/aOKbdE5RlD/SPzSDoDmNvGlUYPjONi2MN/b7c9HPSvW07OIuyP7uL6jxK' };
const tag = (name, props) => new Promise((ok, no) => { const n = Object.assign(document.createElement(name), props, { crossOrigin: 'anonymous' }); n.onload = ok; n.onerror = () => { n.remove(); no(new Error('map library')); }; document.head.append(n); });
let map = null, starting = null, pins = [], place = '', moved = 0;

/** Opens the map, go({ at, name }) is called with the chosen place. seen: [{ at, name, best }] are places walked before. */
export async function openAtlas(seen, go) {
  $('here').onclick = () => { if (!map) return; const c = map.getCenter(); if (map.getZoom() < NEAR) map.easeTo({ center: c, zoom: 13 }); else go({ at: [+c.lat.toFixed(4), +c.lng.toFixed(4)], name: place }); };
  await (starting ||= start().catch(e => { starting = null; throw e; })); map.resize(); frame();
  for (const p of pins) p.remove(); const at = (la, lo) => [lo, la], known = [...TOWNS.map(t => ({ name: t[1], at: t[4], best: seen.find(s => s.id === t[0])?.best })), ...seen.filter(s => s.at)];
  pins = known.map(k => { const b = document.createElement('button'); b.type = 'button'; b.className = k.best == null ? 'pin' : 'pin been'; b.textContent = k.best == null ? k.name : `${k.name} ${k.best}점`; b.addEventListener('click', e => { e.stopPropagation(); map.easeTo({ center: at(...k.at), zoom: 13 }); }); return new window.maplibregl.Marker({ element: b, anchor: 'center' }).setLngLat(at(...k.at)).addTo(map); });
}
async function start() {
  await Promise.all([tag('link', { rel: 'stylesheet', href: LIB + '.css', integrity: HASH.css }), tag('script', { src: LIB + '.js', integrity: HASH.js })]);
  const r = await fetch('https://tiles.openfreemap.org/styles/bright'); if (!r.ok) throw new Error('map style ' + r.status); const style = await r.json();
  for (const l of style.layers) if (l.layout?.['text-field']) l.layout['text-field'] = ['coalesce', ['get', 'name:ko'], ['get', 'name']]; // the style prints every name twice, in latin letters too
  map = new window.maplibregl.Map({ container: 'chart', style, center: [126.992, 37.566], zoom: 11, minZoom: 5.5, maxZoom: 15, maxBounds: [[122.5, 32], [133, 39.5]], dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: false } });
  map.touchZoomRotate.disableRotation(); map.on('move', frame); map.on('moveend', name); map.on('idle', name); map.on('click', e => map.easeTo({ center: e.lngLat, zoom: Math.max(13, map.getZoom()) }));
  await new Promise(ok => map.once('load', ok));
}
const metre = () => 40075016.7 * Math.cos(map.getCenter().lat * Math.PI / 180) / (512 * 2 ** map.getZoom());
function frame() { const s = SIDE / metre(), near = map.getZoom() >= NEAR; $('frame').style.width = $('frame').style.height = s + 'px'; $('frame').hidden = !near; $('here').textContent = near ? '여기 걸어 보기' : '더 가까이 보기'; $('here').classList.toggle('far', !near); if (!near) $('hereName').textContent = '지도를 움직여서 동네를 골라 봐'; }
function name() { // the nearest neighbourhood name the map itself knows
  if (map.getZoom() < NEAR) { place = ''; return; } const c = map.getCenter(), far = f => Math.hypot((f.geometry.coordinates[0] - c.lng) * Math.cos(c.lat * Math.PI / 180), f.geometry.coordinates[1] - c.lat) * 111000;
  const l = map.querySourceFeatures('openmaptiles', { sourceLayer: 'place', filter: ['in', ['get', 'class'], ['literal', ['quarter', 'neighbourhood', 'suburb', 'village', 'town']]] }).map(f => [far(f), f.properties['name:ko'] || f.properties.name]).filter(x => x[1]).sort((a, b) => a[0] - b[0])[0];
  place = l && l[0] < 1500 ? l[1] : ''; $('hereName').textContent = place ? `${place} 둘레` : '이 네모 안을 걷게 돼';
}
export const flyTo = (la, lo, zoom = 13) => map?.easeTo({ center: [lo, la], zoom });

/** Places with this name: one question to OpenStreetMap's Nominatim per press of the button, whole districts first. */
export async function find(q) {
  const wait = 1100 - (Date.now() - moved); if (wait > 0) await new Promise(ok => setTimeout(ok, wait)); moved = Date.now();
  const r = await fetch('https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ format: 'jsonv2', countrycodes: 'kr', limit: 12, 'accept-language': 'ko', q }), { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('search ' + r.status);
  const rank = x => (x.category === 'boundary' || x.category === 'place' ? 0 : x.category === 'railway' ? 1 : 2), seen = new Set();
  return (await r.json()).sort((a, b) => rank(a) - rank(b)).map(x => { const parts = x.display_name.split(', ').filter(s => !/^\d{5}$|^대한민국$/.test(s)); return { name: parts[0], where: parts.slice(1).reverse().slice(0, 3).join(' '), at: [+x.lat, +x.lon] }; }).filter(x => { const k = x.name + x.where; return !seen.has(k) && seen.add(k); }).slice(0, 5);
}
