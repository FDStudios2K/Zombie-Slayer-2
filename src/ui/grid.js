// Rasterlogik für Lager und Rucksack (ohne DOM, in node testbar).
import { defOf } from './catalog.js';
export const size = i => { const d = defOf(i.id); return i.r ? [d.h, d.w] : [d.w, d.h]; };
export function itemAt(g, x, y, skip) {
  for (const i of g.items) { if (i === skip) continue; const [w, h] = size(i); if (x >= i.x && x < i.x + w && y >= i.y && y < i.y + h) return i; }
  return null;
}
export function hits(g, x, y, w, h, skip) {
  const o = [];
  for (const i of g.items) { if (i === skip) continue; const [a, b] = size(i); if (x < i.x + a && x + w > i.x && y < i.y + b && y + h > i.y) o.push(i); }
  return o;
}
export const canPlace = (g, inst, x, y, r = inst.r) => {
  const d = defOf(inst.id), w = r ? d.h : d.w, h = r ? d.w : d.h;
  return x >= 0 && y >= 0 && x + w <= g.cols && y + h <= g.rows && !hits(g, x, y, w, h, inst).length;
};
export function findSpot(g, inst) {
  const d = defOf(inst.id);
  for (const r of d.w === d.h ? [0] : [0, 1])
    for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (canPlace(g, inst, x, y, r)) return { x, y, r };
  return null;
}
// Stapelt gleiche Gegenstände; true, wenn alles aufgenommen wurde
export function stackInto(g, inst) {
  const max = defOf(inst.id).stack; if (max <= 1) return false;
  inst.n ||= 1;
  for (const o of g.items) {
    if (o === inst || o.id !== inst.id) continue;
    const t = Math.min(max - (o.n || 1), inst.n); if (t > 0) { o.n = (o.n || 1) + t; inst.n -= t; }
    if (!inst.n) return true;
  }
  return false;
}
export function autoPlace(g, inst) {
  if (stackInto(g, inst)) return true;
  const p = findSpot(g, inst); if (!p) return false;
  Object.assign(inst, p); if (!g.items.includes(inst)) g.items.push(inst); return true;
}
const ORDER = ['weapon', 'vest', 'helmet', 'backpack', 'talisman', 'consumable', 'ammo', 'quest', 'loot'];
export function autoSort(g) {
  const old = g.items.map(i => ({ i, x: i.x, y: i.y, r: i.r, n: i.n }));
  const l = [...g.items].sort((a, b) => {
    const A = defOf(a.id), B = defOf(b.id);
    return (B.h * B.w >= 6) - (A.h * A.w >= 6) || ORDER.indexOf(A.kind) - ORDER.indexOf(B.kind) || B.w * B.h - A.w * A.h || B.rarity - A.rarity || (a.id < b.id ? -1 : 1);
  });
  g.items = [];
  for (const i of l) if (!autoPlace(g, i)) {            // sollte nie passieren; dann alles zurück
    g.items = old.map(o => Object.assign(o.i, { x: o.x, y: o.y, r: o.r, n: o.n })); return false;
  }
  return true;
}
export const removeItem = (g, inst) => { const k = g.items.indexOf(inst); if (k >= 0) g.items.splice(k, 1); return k >= 0; };
export const usedCells = g => g.items.reduce((s, i) => { const [w, h] = size(i); return s + w * h; }, 0);
