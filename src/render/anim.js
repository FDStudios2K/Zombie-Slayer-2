// Clips laden, abtasten, ueberblenden. Alle Quaternionen als flache Float32Arrays (x,y,z,w je Knochen).
import { fetchBin } from '../core/bin.js';
import { BONES, PARENT } from '../../data/rigs.js';
export const NB = BONES.length, STRIDE = NB * 4 + 3;
export const UP = new Uint8Array(NB), LOW = new Uint8Array(NB);          // Masken: Oberkoerper / Unterkoerper
for (let i = 0; i < NB; i++) (i >= 1 && i <= 12 ? UP : LOW)[i] = 1;

export async function loadAnims(paths) {
  const [j, b] = await Promise.all([fetch(paths.json).then(r => r.json()), fetchBin(paths.bin)]);
  const data = new Int16Array(b), clips = {};
  for (const n in j.clips) { const c = j.clips[n]; clips[n] = { name: n, ...c, fps: j.fps, dur: c.loop ? c.n / j.fps : (c.n - 1) / j.fps }; }
  return { data, clips };
}

// Clip bei Zeit t -> q (NB*4), r (3, in Huefthoehen)
export function sample(anims, c, t, q, r) {
  const d = anims.data; let f = t * c.fps, i = Math.floor(f), k; f -= i;
  if (c.loop) { i = ((i % c.n) + c.n) % c.n; k = i + 1 === c.n ? 0 : i + 1; } else { if (i >= c.n - 1) { i = c.n - 1; f = 0; } else if (i < 0) { i = 0; f = 0; } k = Math.min(i + 1, c.n - 1); }
  const a = c.off + i * STRIDE, b = c.off + k * STRIDE, g = 1 - f;
  for (let o = 0; o < NB * 4; o += 4) {
    const ax = d[a + o], ay = d[a + o + 1], az = d[a + o + 2], aw = d[a + o + 3], bx = d[b + o], by = d[b + o + 1], bz = d[b + o + 2], bw = d[b + o + 3];
    const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -f : f, x = ax * g + bx * s, y = ay * g + by * s, z = az * g + bz * s, w = aw * g + bw * s, l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
    q[o] = x * l; q[o + 1] = y * l; q[o + 2] = z * l; q[o + 3] = w * l;
  }
  const o = NB * 4; for (let e = 0; e < 3; e++) r[e] = (d[a + o + e] * g + d[b + o + e] * f) / 4096;
}
// q <- blend(q, p, w) mit optionaler Knochenmaske
export function blend(q, r, p, pr, w, mask) {
  if (w <= 0) return; const g = 1 - w;
  for (let i = 0, o = 0; i < NB; i++, o += 4) {
    if (mask && !mask[i]) continue;
    const s = q[o] * p[o] + q[o + 1] * p[o + 1] + q[o + 2] * p[o + 2] + q[o + 3] * p[o + 3] < 0 ? -w : w;
    const x = q[o] * g + p[o] * s, y = q[o + 1] * g + p[o + 1] * s, z = q[o + 2] * g + p[o + 2] * s, v = q[o + 3] * g + p[o + 3] * s, l = 1 / (Math.sqrt(x * x + y * y + z * z + v * v) || 1);
    q[o] = x * l; q[o + 1] = y * l; q[o + 2] = z * l; q[o + 3] = v * l;
  }
  if (r && (!mask || mask[0])) for (let e = 0; e < 3; e++) r[e] = r[e] * g + pr[e] * w;
}

const TQ = new Float32Array(NB * 4), TR = new Float32Array(3);
// Eine Ebene: laufender Clip + ausklingender Vorgaenger (oder eingefrorene Pose, wenn waehrend der Blende neu gestartet wird)
export class Layer {
  constructor(anims) { this.A = anims; this.c = null; this.t = 0; this.s = 1; this.auto = false; this.loop = true; this.p = null; this.pt = 0; this.ps = 1; this.f = 1; this.fd = .2; this.snap = new Float32Array(NB * 4); this.snapR = new Float32Array(3); this.useSnap = false; this.w = 0; this.out = false; this.outD = .2; this.ended = false; }
  play(clip, o, curQ, curR) {
    const c = this.A.clips[clip]; if (!c) { if (!warned[clip]) { warned[clip] = 1; console.warn('Clip fehlt:', clip); } return false; }
    const same = this.c === c && !this.out && !this.ended; this.auto = o.speed === undefined && o.mps === undefined; const sp = o.speed ?? 1;
    if (same && !o.restart && c.loop) { this.s = sp; this.mps = o.mps; return true; }
    const fade = o.fade ?? .2, had = !!this.c && this.w > 0;
    if (had && fade > 0) {
      if (this.f < .6 && curQ) { this.snap.set(curQ.length > this.snap.length ? curQ.subarray(0, this.snap.length) : curQ); this.snapR.set(curR); this.useSnap = true; }
      else { this.useSnap = false; this.p = this.c; this.pt = this.t; this.ps = this.s; }
      this.f = 0; this.fd = fade;
    } else this.f = 1;
    // Laufzyklen phasengleich ueberblenden
    const phase = had && this.c.loop && c.loop && this.c.speed > 0 && c.speed > 0 ? (this.t / this.c.dur) % 1 : 0;
    this.c = c; this.t = (o.at ?? 0) + phase * c.dur; this.s = sp; this.mps = o.mps; this.loop = o.loop ?? c.loop; this.out = false; this.ended = false;
    if (!had) { this.w = fade > 0 ? 0 : 1; this.inD = fade; }
    return true;
  }
  stop(fade = .2) { if (this.c && !this.out) { this.out = true; this.outD = fade || 1e-3; } }
  advance(dt, rate) {
    if (!this.c) return;
    this.t += dt * this.s * rate; if (this.f < 1) { this.f = Math.min(1, this.f + dt / this.fd); this.pt += dt * this.ps; }
    if (this.t >= this.c.dur) { if (this.loop) this.t %= this.c.dur; else { this.t = this.c.dur; this.ended = true; } }
    if (this.out) { this.w -= dt / this.outD; if (this.w <= 0) { this.c = null; this.w = 0; this.f = 1; } } else if (this.w < 1) this.w = Math.min(1, this.w + dt / (this.inD || 1e-3));
  }
  sample(q, r) {
    sample(this.A, this.c, this.t, q, r);
    if (this.f < 1) { const e = this.f, w = 1 - e * e * (3 - 2 * e); if (this.useSnap) blend(q, r, this.snap, this.snapR, w); else if (this.p) { sample(this.A, this.p, this.pt, TQ, TR); blend(q, r, TQ, TR, w); } }
  }
}
const warned = {};

// ---- kleine Mathematik auf flachen Arrays
export function qmul(o, i, a, j, b, k) {
  const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3];
  o[i] = aw * bx + ax * bw + ay * bz - az * by; o[i + 1] = aw * by - ax * bz + ay * bw + az * bx; o[i + 2] = aw * bz + ax * by - ay * bx + az * bw; o[i + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qrot(o, i, q, j, x, y, z) {
  const qx = q[j], qy = q[j + 1], qz = q[j + 2], qw = q[j + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[i] = x + qw * tx + qy * tz - qz * ty; o[i + 1] = y + qw * ty + qz * tx - qx * tz; o[i + 2] = z + qw * tz + qx * ty - qy * tx;
}
export { BONES, PARENT };

// Zusatzglieder (Arme, Beine, Koepfe): uebernehmen die Verformung ihres Hauptknochens (Drehung seit der Bindepose) im Raum des Elternknochens.
// e = Rp * q * Rf^-1, Rp/Rf = Bindedrehung des Elternteils / des Hauptknochens; danach Anteil gain und feste Grundhaltung off (Grad)
const E1 = new Float32Array(4), E2 = new Float32Array(4);
export function extraSetup(glb, BI) {
  const rot = (b, inv) => { const m = glb.ib, k = b * 12, q = new Float32Array(4), t = m[k] + m[k + 5] + m[k + 10]; // Zeilen von ib = Rf^T
    const a = [[m[k], m[k + 1], m[k + 2]], [m[k + 4], m[k + 5], m[k + 6]], [m[k + 8], m[k + 9], m[k + 10]]]; let s;
    if (t > 0) { s = 2 * Math.sqrt(1 + t); q[3] = s / 4; q[0] = (a[2][1] - a[1][2]) / s; q[1] = (a[0][2] - a[2][0]) / s; q[2] = (a[1][0] - a[0][1]) / s; }
    else { const i = a[0][0] > a[1][1] && a[0][0] > a[2][2] ? 0 : a[1][1] > a[2][2] ? 1 : 2, j = (i + 1) % 3, l = (i + 2) % 3; s = 2 * Math.sqrt(1 + a[i][i] - a[j][j] - a[l][l]); q[i] = s / 4; q[j] = (a[j][i] + a[i][j]) / s; q[l] = (a[l][i] + a[i][l]) / s; q[3] = (a[l][j] - a[j][l]) / s; }
    if (!inv) { q[0] *= -1; q[1] *= -1; q[2] *= -1; } return q; };
  return glb.extra.map(e => { const f = BI[e.follow]; if (f === undefined) return null; const r = (e.off || [0, 0, 0]).map(v => v * Math.PI / 360);
    return { f, p: glb.par[f], rp: rot(glb.par[f], false), rf: rot(f, true), g: e.gain ?? .5, m: e.mirror ? -1 : 1, off: r }; });
}
export function extraFollow(out, F, q, o) {
  qmul(E1, 0, F.rp, 0, q, o); qmul(E2, 0, E1, 0, F.rf, 0); const g = E2[3] < 0 ? -F.g : F.g; let x = E2[0] * g + F.off[0], y = E2[1] * g * F.m + F.off[1], z = E2[2] * g * F.m + F.off[2]; const l = x * x + y * y + z * z;
  if (l > .98) { const k = Math.sqrt(.98 / l); x *= k; y *= k; z *= k; } out[0] = x; out[1] = y; out[2] = z; out[3] = Math.sqrt(1 - Math.min(.98, l));
}
