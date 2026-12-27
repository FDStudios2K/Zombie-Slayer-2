// Kleine Helfer für die Spiellogik (ohne Rendering)
import { Vector3 } from '../../vendor/three.module.js';
export { Vector3 };
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function angDiff(a, b) { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; return d; }
export function turnTo(a, b, max) { const d = angDiff(a, b); return Math.abs(d) <= max ? b : a + Math.sign(d) * max; }
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const deg = Math.PI / 180;

// Zufall mit festem Startwert (für wiederholbare Tests)
export function createRng(seed = 1) {
  let s = seed >>> 0 || 1;
  const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (a, b) => a + (b - a) * r();
  r.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  r.pick = a => a[Math.floor(r() * a.length)];
  r.weighted = (entries, w) => { let sum = 0; for (const e of entries) sum += Math.max(0, w(e)); let x = r() * sum; for (const e of entries) { x -= Math.max(0, w(e)); if (x <= 0) return e; } return entries[entries.length - 1]; };
  r.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return r;
}

// Räumliches Hash-Gitter ohne Allokation: Zellen als verkettete Listen über Indizes
export function createHash(cell = 1.25, max = 256) {
  const N = 1024, head = new Int16Array(N), next = new Int16Array(max), inv = 1 / cell;
  const key = (cx, cz) => ((cx * 73856093) ^ (cz * 19349663)) & (N - 1);
  return {
    cell, inv, head, next, key,
    build(list) { head.fill(-1); const n = Math.min(list.length, max); for (let i = 0; i < n; i++) { const p = list[i].pos, k = key(Math.floor(p.x * inv), Math.floor(p.z * inv)); next[i] = head[k]; head[k] = i; } },
  };
}
