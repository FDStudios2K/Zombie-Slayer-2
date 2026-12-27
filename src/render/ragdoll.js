// Verlet-Ragdoll: Punkte an den Gelenken, Stabverbindungen, Rueckrechnung auf Knochendrehungen. Schlaeft nach ~2 s ein.
import { NB, qmul, qrot, extraFollow } from './anim.js';
// Punkte: 0 Huefte 1 Brust 2 Nacken 3 Kopfende 4/5 Schulter L/R 6/7 Ellbogen 8/9 Hand 10/11 Huefte L/R 12/13 Knie 14/15 Knoechel 16/17 Zehen
const BONE = [0, 2, 3, -1, 6, 10, 7, 11, 8, 12, 13, 17, 14, 18, 15, 19, 16, 20], N = 18;
const ROD = [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5], [4, 5], [2, 4], [2, 5], [4, 6], [5, 7], [6, 8], [7, 9], [0, 10], [0, 11], [10, 11], [10, 12], [11, 13], [12, 14], [13, 15], [14, 16], [15, 17], [1, 10], [1, 11], [4, 10], [5, 11], [4, 11], [5, 10]];
const SOFT = [[3, 1, .86], [3, 4, .8], [3, 5, .8], [12, 13, .5], [6, 7, .55], [16, 12, .72], [17, 13, .72], [10, 14, .42], [11, 15, .42], [4, 8, .3], [5, 9, .3], [12, 1, .55], [13, 1, .55], [6, 0, .35], [7, 0, .35]]; // Mindestabstaende (Anteil)
const RAD = [.11, .13, .07, .09, .08, .08, .05, .05, .045, .045, .10, .10, .065, .065, .05, .05, .03, .03], W = [1, 1, .8, .7, .7, .7, .45, .45, .3, .3, .9, .9, .6, .6, .45, .45, .3, .3];
const LIFT = [.5, 1, 1, 1, 1, 1]; // Punkte 0-5
const q0 = new Float32Array(4), q1 = new Float32Array(4), v = new Float32Array(3);

export function createRagdoll(a, imp, bone, G) {
  const T = a.T, s = a.scale * T.height / 1.8, x = a.x, P = new Float32Array(N * 3), O = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const b = BONE[i]; if (b >= 0) for (let e = 0; e < 3; e++) P[i * 3 + e] = x[b * 3 + e]; }
  qrot(v, 0, a.g, 16, 0, .13 * s, .02 * s); for (let e = 0; e < 3; e++) P[9 + e] = x[12 + e] + v[e];
  const L = ROD.map(([i, j]) => dist(P, i, j)), S = SOFT.map(([i, j, k]) => { const m = Math.max(dist(P, i, j), k > .7 ? dist(P, i, j) : 0); return m * k; });
  // Bezugsrichtungen je Knochen fuer die Rueckrechnung
  const r = { a, P, O, L, S, s, G, t: 0, calm: 0, asleep: false, g0: a.g.slice(), x0: x.slice(), rad: RAD.map(q => q * s), acc: 0, pose0: null, kick(i2, b2) { kick(r, i2, b2); r.asleep = false; r.calm = 0; r.t = Math.min(r.t, 1); }, bl: 0 };
  O.set(P); const vx = a.last.x === a.last.x ? a.v : 0, sy = Math.sin(a.yaw), cy = Math.cos(a.yaw); // Laufbewegung mitnehmen
  for (let i = 0; i < N; i++) { const h = .6 + .5 * P[i * 3 + 1] / (T.height * a.scale); O[i * 3] -= sy * vx * h / 60; O[i * 3 + 2] -= cy * vx * h / 60; O[i * 3 + 1] += 0; }
  if (imp) kick(r, imp, bone); r.frames = refs(r); return r;
}
const dist = (P, i, j) => Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]);
function kick(r, imp, bone) { // Impuls (m/s bezogen auf 1 Masseneinheit), am getroffenen Punkt am staerksten
  let k = BONE.indexOf(bone); if (k < 0) k = bone === 4 ? 3 : bone === 1 ? 1 : 0; const P = r.P, m = 1 / Math.max(.4, r.a.T.rig.mass || 1);
  for (let i = 0; i < N; i++) { const d = dist(P, i, k) / r.s, w = (.6 + 1.1 * Math.exp(-d * d * 7)) * m / 60; r.O[i * 3] -= imp.x * w; r.O[i * 3 + 1] -= imp.y * w; r.O[i * 3 + 2] -= imp.z * w; }
}

// Knochen -> (Punkt A, Punkt B, Hilfspunkte fuer die Querachse)
const DEF = [[0, 0, 1, 10, 11], [1, 0, 1, 10, 11], [2, 1, 2, 5, 4], [3, 2, 3, 5, 4], [4, 2, 3, 5, 4], [5, 1, 4, 1, 2], [6, 4, 6, 4, 6], [7, 6, 8, 4, 6], [8, 6, 8, 4, 6], [9, 1, 5, 1, 2], [10, 5, 7, 5, 7], [11, 7, 9, 5, 7], [12, 7, 9, 5, 7],
  [13, 10, 12, 10, 11], [14, 12, 14, 10, 11], [15, 14, 16, 12, 14], [16, 14, 16, 12, 14], [17, 11, 13, 10, 11], [18, 13, 15, 10, 11], [19, 15, 17, 13, 15], [20, 15, 17, 13, 15]];
const F = new Float32Array(9), F2 = new Float32Array(9), AX = new Float32Array(3), BX = new Float32Array(3);
function frame(P, d, out) { // orthonormaler Rahmen aus Hauptrichtung + Querrichtung
  const [, a, b, c, e] = d; let x = P[b * 3] - P[a * 3], y = P[b * 3 + 1] - P[a * 3 + 1], z = P[b * 3 + 2] - P[a * 3 + 2], l = 1 / (Math.hypot(x, y, z) || 1); x *= l; y *= l; z *= l;
  let u = P[c * 3] - P[e * 3], w = P[c * 3 + 1] - P[e * 3 + 1], t = P[c * 3 + 2] - P[e * 3 + 2], k = u * x + w * y + t * z; u -= k * x; w -= k * y; t -= k * z; l = Math.hypot(u, w, t); const ok = l > .02; if (!ok) return false; l = 1 / l; u *= l; w *= l; t *= l;
  out[0] = u; out[1] = w; out[2] = t; out[3] = x; out[4] = y; out[5] = z; out[6] = w * z - t * y; out[7] = t * x - u * z; out[8] = u * y - w * x; return true;
}
function m2q(m, q) { // Spalten u,x,c
  const a = m[0], b = m[3], c = m[6], d = m[1], e = m[4], f = m[7], g = m[2], h = m[5], i = m[8], t = a + e + i; let s;
  if (t > 0) { s = .5 / Math.sqrt(t + 1); q[3] = .25 / s; q[0] = (h - f) * s; q[1] = (c - g) * s; q[2] = (d - b) * s; } else if (a > e && a > i) { s = 2 * Math.sqrt(1 + a - e - i); q[3] = (h - f) / s; q[0] = .25 * s; q[1] = (b + d) / s; q[2] = (c + g) / s; } else if (e > i) { s = 2 * Math.sqrt(1 + e - a - i); q[3] = (c - g) / s; q[0] = (b + d) / s; q[1] = .25 * s; q[2] = (f + h) / s; } else { s = 2 * Math.sqrt(1 + i - a - e); q[3] = (d - b) / s; q[0] = (c + g) / s; q[1] = (f + h) / s; q[2] = .25 * s; }
}
function refs(r) { // relative Drehung Rahmen -> Knochen in der Startpose
  const out = new Float32Array(NB * 5); for (const d of DEF) { const b = d[0]; if (frame(r.P, d, F)) { m2q(F, q0); q0[0] *= -1; q0[1] *= -1; q0[2] *= -1; qmul(out, b * 5, q0, 0, r.g0, b * 4); out[b * 5 + 4] = 1; } else out[b * 5 + 4] = 0; } return out;
}

export function stepRagdoll(r, dt) {
  if (r.asleep) return; r.t += dt; r.acc = Math.min(r.acc + dt, .05); const h = 1 / 60; let moved = 0, did = 0;
  while (r.acc >= h) { r.acc -= h; moved = sub(r, h); did = 1; }
  if (did && r.t > .7) { if (moved < .0016 * r.s) r.calm += h; else r.calm = 0; if (r.calm > .25 || r.t > 3.2) r.asleep = true; }
  solve(r);
}
function sub(r, h) {
  const { P, O, L, S, rad } = r, g = 11.5 * h * h, damp = r.t > 1.4 ? .90 : .985, col = r.G && r.G.col, mask = r.a.mask; let mv = 0;
  for (let i = 0; i < N; i++) { const k = i * 3; for (let e = 0; e < 3; e++) { const c = P[k + e]; let d = (c - O[k + e]) * damp; const lim = .32; d = d > lim ? lim : d < -lim ? -lim : d; O[k + e] = c; P[k + e] = c + d - (e === 1 ? g : 0); } }
  const back = r.a.T.rig.back || 0; let bk = 0; if (back) { frame(P, DEF[2], F); bk = back * r.a.scale * Math.max(0, -F[7]); } // Flaschen/Reiter: Oberkoerper liegt auf dem Ruecken hoeher (F6..8 = Richtung Ruecken)
  for (let it = 0; it < 7; it++) {
    for (let i = 0; i < ROD.length; i++) con(P, ROD[i][0], ROD[i][1], L[i], 0);
    for (let i = 0; i < SOFT.length; i++) con(P, SOFT[i][0], SOFT[i][1], S[i], 1);
    for (let i = 0; i < N; i++) { const k = i * 3, lo = bk && LIFT[i] ? rad[i] + bk * LIFT[i] : rad[i]; if (P[k + 1] < lo) { P[k + 1] = lo; if (it === 6) { const f = r.t > 1 ? .35 : .62; O[k] = P[k] - (P[k] - O[k]) * f; O[k + 2] = P[k + 2] - (P[k + 2] - O[k + 2]) * f; O[k + 1] = P[k + 1] - (P[k + 1] - O[k + 1]) * .2; } } }
  }
  if (col && col.raycast) for (const i of [0, 1, 3, 12, 13, 14, 15]) { // Waende: Weg seit letztem Schritt pruefen
    const k = i * 3; let dx = P[k] - O[k], dz = P[k + 2] - O[k + 2]; const l = Math.hypot(dx, dz); if (l < .004) continue; dx /= l; dz /= l; const t = col.raycast(O[k], O[k + 2], dx, dz, l + rad[i]);
    if (t && t.t < l + rad[i]) { const b = Math.max(0, t.t - rad[i]); P[k] = O[k] + dx * b; P[k + 2] = O[k + 2] + dz * b; O[k] = P[k] + dx * .01; O[k + 2] = P[k + 2] + dz * .01; }
  }
  for (let i = 0; i < N; i++) { const k = i * 3; mv = Math.max(mv, Math.abs(P[k] - O[k]) + Math.abs(P[k + 1] - O[k + 1]) + Math.abs(P[k + 2] - O[k + 2])); } return mv;
}
function con(P, a, b, l, min) { a *= 3; b *= 3; let x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (min && d > l) return; const wa = W[a / 3], wb = W[b / 3], k = (d - l) / d / (wa + wb); x *= k; y *= k; z *= k; P[a] += x * wb; P[a + 1] += y * wb; P[a + 2] += z * wb; P[b] -= x * wa; P[b + 1] -= y * wa; P[b + 2] -= z * wa; }

const PT = [0, -1, 1, 2, -1, -1, 4, 6, 8, -1, 5, 7, 9, 10, 12, 14, 16, 11, 13, 15, 17];
function solve(r) {
  const { a, P, frames: R } = r, g = a.g, x = a.x, T = a.T, s = a.scale;
  for (const d of DEF) { const b = d[0]; if (!R[b * 5 + 4]) { const p = T.par[b]; if (p >= 0) { q0.set(r.g0.subarray(p * 4, p * 4 + 4)); q0[0] *= -1; q0[1] *= -1; q0[2] *= -1; qmul(q1, 0, q0, 0, r.g0, b * 4); qmul(g, b * 4, g, p * 4, q1, 0); } continue; } if (!frame(P, d, F)) continue; m2q(F, q0); q1[0] = R[b * 5]; q1[1] = R[b * 5 + 1]; q1[2] = R[b * 5 + 2]; q1[3] = R[b * 5 + 3]; qmul(g, b * 4, q0, 0, q1, 0); }
  x[0] = P[0]; x[1] = P[1]; x[2] = P[2]; const o = T.off;
  for (let i = 1; i < T.nb; i++) { const p = T.par[i], k = i * 3; if (i >= NB) extra(r, i, p); qrot(x, k, g, p * 4, o[k] * s, o[k + 1] * s, o[k + 2] * s); x[k] += x[p * 3]; x[k + 1] += x[p * 3 + 1]; x[k + 2] += x[p * 3 + 2]; }
}
// Zusatzglieder: aus der Todespose weich in die Haltung ihres Hauptknochens
const q2 = new Float32Array(4);
function extra(r, i, p) {
  const { a } = r, T = a.T, g = a.g, j = i * 4, F2 = T.fol && T.fol[i - NB]; q0.set(r.g0.subarray(p * 4, p * 4 + 4)); q0[0] *= -1; q0[1] *= -1; q0[2] *= -1; qmul(q1, 0, q0, 0, r.g0, j);
  if (F2) { const k = Math.min(1, r.t * 5), P = F2.p * 4; q0[0] = -g[P]; q0[1] = -g[P + 1]; q0[2] = -g[P + 2]; q0[3] = g[P + 3]; qmul(q2, 0, q0, 0, g, F2.f * 4); extraFollow(q0, F2, q2, 0); const s = q0[0] * q1[0] + q0[1] * q1[1] + q0[2] * q1[2] + q0[3] * q1[3] < 0 ? -k : k; let l = 0; for (let e = 0; e < 4; e++) { q1[e] = q1[e] * (1 - k) + q0[e] * s; l += q1[e] * q1[e]; } l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) q1[e] *= l; }
  qmul(g, j, g, p * 4, q1, 0);
}
