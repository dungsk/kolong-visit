// Paints one neighbourhood (a towns/*.json file) the way Korong's world looks. Nothing here knows about the game.
import { line } from './core.js';

export const SIZE = 1800, INK = '#1d1836';
const ROAD = [[26, '#f6c48f'], [22, '#f9d3a4'], [18, '#ffe3b4'], [14, '#fff0cf'], [10, '#ffffff'], [7, '#ffffff'], [4.5, '#ffffff'], [3, '#fffaf0'], [3, '#f0dcc4']];
const trace = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
/** The whole map on its own canvas, k pixels to a metre. */
export function paintMap(m, k) {
  const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(SIZE * k); const c = cv.getContext('2d'); c.scale(k, k); c.translate(SIZE / 2, SIZE / 2); c.lineJoin = c.lineCap = 'round';
  c.fillStyle = '#e4efd6'; c.fillRect(-SIZE / 2, -SIZE / 2, SIZE, SIZE);
  for (const a of m.k) { const p = line(a); trace(c, p); c.closePath(); c.fillStyle = '#a9d98e'; c.fill(); c.strokeStyle = '#7cbb68'; c.lineWidth = 2; c.stroke(); }
  for (const a of m.w) { trace(c, line(a)); c.closePath(); c.fillStyle = '#8fd0f0'; c.fill(); c.strokeStyle = '#5fb0da'; c.lineWidth = 3; c.stroke(); }
  const roads = m.r.map(r => [r[0], line(r, 1)]).sort((a, b) => b[0] - a[0]);
  for (const [t, p] of roads) { trace(c, p); c.strokeStyle = t < 5 ? '#c9a877' : '#cdbd9f'; c.lineWidth = ROAD[t][0] + (t < 7 ? 2.4 : 1.4); c.stroke(); }
  for (const [t, p] of roads) { trace(c, p); c.strokeStyle = ROAD[t][1]; c.lineWidth = ROAD[t][0]; c.stroke(); if (t < 3) { c.setLineDash([9, 8]); c.strokeStyle = '#fff'; c.lineWidth = 1.3; c.stroke(); c.setLineDash([]); } }
  // houses: a shadow below, then the roof
  const houses = [...m.b.map(b => [line(b), 0]), ...m.a.map(b => [line(b), 1])];
  for (const [p, apt] of houses) { c.save(); c.translate(0, apt ? 6 : 2.5); trace(c, p); c.closePath(); c.fillStyle = apt ? '#b7899b' : '#c5ab8d'; c.fill(); c.restore(); trace(c, p); c.closePath(); c.fillStyle = apt ? '#ffd6df' : '#fff3dc'; c.fill(); c.strokeStyle = apt ? '#8c5f74' : '#a98f74'; c.lineWidth = apt ? 1.5 : .9; c.stroke(); }
  for (const a of m.l) { const p = line(a); trace(c, p); c.strokeStyle = INK; c.lineWidth = 7; c.stroke(); c.strokeStyle = '#f4f1ff'; c.lineWidth = 4.4; c.setLineDash([9, 9]); c.lineCap = 'butt'; c.stroke(); c.setLineDash([]); c.lineCap = 'round'; }
  return cv;
}
export const SIGN = { exit: ['역', '#2a6fdb'], station: ['역', '#2a6fdb'], elem: ['초', '#f08a24'], school: ['교', '#b98a4a'], conv: ['편', '#14a06a'], mart: ['마', '#0e7f9c'], pharm: ['약', '#2fa84f'], hosp: ['병', '#e0484d'], bar: ['술', '#8b4fc6'], cafe: ['카', '#8a6244'], park: ['숲', '#3f9c4b'], road: ['길', '#c9781f'], rail: ['철', '#5a5674'] };
export function sign(c, x, y, kind, r = 12, big = false) {
  const [t, col] = SIGN[kind]; c.beginPath(); c.arc(x, y, r + 2.5, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill();
  c.fillStyle = '#fff'; c.font = `800 ${r * (big ? 1.25 : 1.15)}px 'Pretendard Variable',Pretendard,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + .8);
}
