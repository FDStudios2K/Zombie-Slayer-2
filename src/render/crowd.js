// Instanziertes Skinning: alle Knochenmatrizen in einer DataTexture (eine Zeile je Figur), ein Draw Call je Typ+LOD+Variante.
import * as THREE from '../../vendor/three.module.js';
import CHAR_ASSETS from '../../data/assets/chars.js';
import { BONES, PARENT, LIMBS, LIMB_BONES, HOLDS, POSE_HOLD, GRIPS, FINGERS, HANDS, rigOf } from '../../data/rigs.js';
import { NB, Layer, UP, LOW, loadAnims, blend, qmul, qrot } from './anim.js';
import { loadCharGlb, loadStaticGlb } from './charload.js';
import { createRagdoll, stepRagdoll } from './ragdoll.js';
import { extraSetup, extraFollow } from './anim.js';
import { loadFein, makeMaterials, makeDepth, shared, PATTERNS } from './charmat.js';

export const MAXB = 52, PAR = MAXB * 3, WID = PAR + 8;         // Texel je Zeile; MAXB auch in charmat.js (PARC)
const ROWS = 168, BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, D2R = Math.PI / 180;

// Arbeitsspeicher (keine Allokationen je Frame)
const Q = new Float32Array(MAXB * 4), R = new Float32Array(3), Q2 = new Float32Array(MAXB * 4), R2 = new Float32Array(3), t4 = new Float32Array(4), u4 = new Float32Array(4), t3 = new Float32Array(3), M = new THREE.Matrix4(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), QQ = new THREE.Quaternion(), QR = new THREE.Quaternion(), EU = new THREE.Euler();
const FR = new THREE.Frustum(), PM = new THREE.Matrix4(), SPH = new THREE.Sphere();
const axq = (o, x, y, z, a) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); };

export function createCrowd(G) {
  const data = new Float32Array(WID * ROWS * 4), tex = new THREE.DataTexture(data, WID, ROWS, THREE.RGBAFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const FEINAN = !!(G.quality && (G.quality.tex || {}).detail) || typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches;   // Gewebe und Poren: PC
  const sh = shared(tex), types = new Map(), actors = [], gibs = [], free = []; for (let i = ROWS - 1; i >= 0; i--) free.push(i);
  const root = new THREE.Group(); root.name = 'crowd'; root.matrixAutoUpdate = false; if (G.scene) G.scene.add(root);
  let anims = null, animsP = null, time = 0, dMin = 1e9, dMax = -1;
  const mark = r => { if (r < dMin) dMin = r; if (r > dMax) dMax = r; };
  const quality = () => (G.quality && (G.quality.crowd || G.quality)) || {};

  // ---------------------------------------------------------------- Figurtyp
  function buildType(id, glb, o) {
    const rig = rigOf(id), n = glb.nb, T = { id, rig, glb, nb: n, off: glb.off, par: glb.par, ib: glb.ib, extra: glb.extra, height: glb.info.height, lods: [], nocut: new Set(glb.info.nocut || []) };
    T.hipH = glb.off[1]; T.ank = [0, 0]; T.leg = Math.hypot(glb.off[14 * 3], glb.off[14 * 3 + 1], glb.off[14 * 3 + 2]) + Math.hypot(glb.off[15 * 3], glb.off[15 * 3 + 1], glb.off[15 * 3 + 2]);
    T.arm = Math.hypot(glb.off[21], glb.off[22], glb.off[23]) + Math.hypot(glb.off[24], glb.off[25], glb.off[26]); T.ankle = T.hipH + glb.off[13 * 3 + 1] - T.leg;
    // Schulterpunkt in der Ruhepose
    T.sh = [0, 0, 0]; for (const i of [0, 1, 2]) for (let e = 0; e < 3; e++) T.sh[e] += glb.off[i * 3 + e]; T.sh[0] = 0; T.sh[1] += glb.off[5 * 3 + 1] + glb.off[6 * 3 + 1];
    T.limbs = {}; for (const l in LIMB_BONES) T.limbs[l] = LIMB_BONES[l].map(b => BI[b]);
    T.cuts = glb.info.cuts || []; T.fing = null; glb.extra.forEach((e, i) => { const k = /^f([LR])(\d)(\d)$/.exec(e.name); if (k) (T.fing || (T.fing = [[], []]))[k[1] === 'L' ? 0 : 1].push({ b: NB + i, f: +k[2], j: +k[3], ax: e.ax }); });
    T.fol = extraSetup(glb, BI); T.xfeet = glb.extra.map((e, i) => e.follow === 'footL' || e.follow === 'footR' ? { f: NB + i, k: glb.par[NB + i], y: -glb.ib[(NB + i) * 12 + 7] * .95 } : null).filter(Boolean);     // Zusatzfuesse: Knoechelhoehe
    T.mats = makeMaterials(sh, glb, rig, { custom: !!o.custom, normal: quality().normalMaps !== false, fein: FEINAN }); if (FEINAN && o.custom) loadFein(sh); T.depth = makeDepth(sh, glb.haar ? glb.map : null);
    for (const g of glb.lods) T.lods.push([mkMesh(g, T.mats.opaque, T.depth.d, T.depth.p, id), mkMesh(g, T.mats.cut, T.depth.dc, T.depth.pc, id)]);
    return T;
  }
  function mkMesh(src, mat, dm, pm, id) {
    const cap = 128, g = new THREE.InstancedBufferGeometry(); for (const k in src.attr) g.setAttribute(k, src.attr[k]); g.setIndex(src.index);
    const row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); row.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iRow', row); g.instanceCount = 0;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = new THREE.Mesh(g, mat); m.name = id; m.customDepthMaterial = dm; m.customDistanceMaterial = pm; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.userData.crowd = true; root.add(m);
    return { m, g, row, n: 0, cap };
  }

  const loading = new Map();
  function loadType(key, id, o = {}) {
    if (loading.has(key)) return loading.get(key);
    const p = (async () => {
      const A = CHAR_ASSETS.chars[id]; if (!A) { console.warn('Figur unbekannt:', id); return null; }
      const glb = await loadCharGlb(o.hi && A.hi ? A.hi : A.glb, { size: (matchMedia('(pointer: fine)').matches && quality().texPc * (id[0] === 'b' ? 2 : 1)) || quality().texSize || 1024, mask: o.custom ? A.mask : null });
      const T = buildType(id, glb, o); T.scale = A.scale || 1; T.info = A; types.set(key, T); return T;
    })(); loading.set(key, p); p.catch(() => loading.delete(key)); return p;
  }

  // ---------------------------------------------------------------- Figur
  let uid = 0;
  class Actor {
    constructor(T, id, o) {
      this.T = T; this.id = id; this.uid = ++uid; this.row = free.pop(); this.pos = new THREE.Vector3(); this.last = new THREE.Vector3(NaN, 0, 0); this.yaw = 0; this.visible = true; this.opacity = 1; this.glow = null; this.flash = 0; this.wet = 0; this.blood = T.rig.blood || 0; this.dirt = T.rig.dirt || 0; this.burn = T.rig.burn || 0; this.inner = 0;
      this.scale = (o.scale || 1) * T.scale; this.tint = o.tint ? new THREE.Color(o.tint) : null; this.lodFix = o.lod ?? null; this.lod = 0; this.mask = 0; this.seed = (this.uid * .618034) % 1; this.thick = 1; this.tall = 1; this.scr = false;
      this.full = new Layer(anims); this.upper = new Layer(anims); this.lower = new Layer(anims); this.speedMul = 1; this.v = 0;
      this.ay = 0; this.ap = 0; this.hold_ = null; this.holdW = 0; this.reach = [0, 0]; this.ready = 1; this.readyW = 1; this.rec = 0; this.recV = 0; this.fx = 0; this.fz = 0; this.fvx = 0; this.fvz = 0;
      this.g = new Float32Array(MAXB * 4); this.x = new Float32Array(MAXB * 3); this.q = new Float32Array(MAXB * 4); this.r = new Float32Array(3); this.ex = T.extra.length ? new Float32Array(T.extra.length * 4) : null; if (this.ex) for (let i = 3; i < this.ex.length; i += 4) this.ex[i] = 1;
      this.exNew = true; this.rag = null; this.isRagdoll = false; this.still = false; this.att = null; this.muzzleP = new THREE.Vector3(); this.muzzleD = new THREE.Vector3(0, 0, 1); this.dead = false; this.fresh = true; this.gnd = 0; this.stand = 1; this.lw = 0;
      this.play('idle_z', { fade: 0, at: this.seed * 2 });
    }
    get glow() { return this._gl; }
    set glow(v) { this._gl = !v ? null : v.isColor ? v : (this._gc || (this._gc = new THREE.Color())).set(v); }
    layer(l) { return l === 'upper' ? this.upper : l === 'lower' ? this.lower : this.full; }
    play(clip, o = {}) { if (!clip) { this.layer(o.layer || 'upper').stop(o.fade ?? .15); return false; } const l = this.layer(o.layer || (anims.clips[clip] && anims.clips[clip].layer === 'upper' ? 'upper' : 'full')); return l.play(clip, o, l === this.full ? this.q : null, this.r); }
    stop(layer, fade) { this.layer(layer).stop(fade); }
    setSpeed(v, layer) { const l = this.layer(layer); if (l.c && !(l.c.speed > 0)) l.s = v; }
    time(layer) { return this.layer(layer).t; }
    clip(layer) { const c = this.layer(layer).c; return c ? c.name : null; }
    isDone(layer) { const l = this.layer(layer); return !l.c || l.ended || l.out; }
    aim(y, p) { this.ay = y || 0; this.ap = p || 0; }
    hold(mesh, grip = 'rifle') {
      if (this.hold_ && this.hold_.mesh === mesh) { this.hold_.grip = grip; return; }
      if (this.hold_) root.remove(this.hold_.mesh);
      if (!mesh) { this.hold_ = null; return; }
      mesh.matrixAutoUpdate = false; root.add(mesh); const u = mesh.userData || {};
      this.hold_ = { mesh, grip, gl: u.gripL || new THREE.Vector3(0, .02, .3), gr: u.gripR || new THREE.Vector3(), mz: u.muzzle || new THREE.Vector3(0, .05, u.len || .6), wm: new THREE.Matrix4() }; this.holdW = 0;
    }
    recoil(s = 1) { this.recV += 14 * s; }
    flinch(dx, dz, s = 1) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.fvx += (dx * c - dz * n) * s * 7; this.fvz += (dx * n + dz * c) * s * 7; }
    boneWorld(name, out) {
      const i = typeof name === 'number' ? name : BI[name] ?? BI.chest, x = this.x, s = this.rag ? 1 : this.scale, a = i * 3; if (this.rag) return out.set(x[a], x[a + 1], x[a + 2]);
      const c = Math.cos(this.yaw), n = Math.sin(this.yaw), X = x[a] * s, Z = x[a + 2] * s; return out.set(this.pos.x + X * c + Z * n, this.pos.y + x[a + 1] * s * this.tall, this.pos.z - X * n + Z * c);
    }
    muzzleWorld(p, d) { if (p) p.copy(this.muzzleP); if (d) d.copy(this.muzzleD); return p; }
    detach(limb) {
      const k = LIMBS[limb]; if (!k || this.mask & 1 << k || this.T.nocut.has(limb)) return null; this.mask |= 1 << k; this.still = false;
      const p = new THREE.Vector3(), d = new THREE.Vector3(), b = this.T.limbs[limb]; this.boneWorld(b[0], p); this.boneWorld(b[1], d); d.sub(p); if (d.lengthSq() < 1e-6) d.set(0, 1, 0); d.normalize();
      const len = this.T.limbs[limb]; p.addScaledVector(d, .1 * this.scale); spawnGib(this, limb, k, p, d); return { pos: p, dir: d, bone: BONES[len[0]] };
    }
    ragdoll(imp, bone = 'chest') { if (this.rag) return; if (this.hold_) { root.remove(this.hold_.mesh); this.hold_ = null; } if (this.fresh) pose(this, 0); toWorld(this); this.rag = createRagdoll(this, imp, BI[bone] ?? 2, G); this.isRagdoll = true; }
    push(imp, bone = 'chest') { if (this.rag) { this.rag.kick(imp, BI[bone] ?? 2); this.still = false; } }
    attach(bone, mesh, offset) { (this.att || (this.att = [])).push({ b: BI[bone] ?? 4, mesh, m: offset && offset.isMatrix4 ? offset.clone() : offMat(offset) }); mesh.matrixAutoUpdate = false; root.add(mesh); return mesh; }
    detachGear(mesh) { if (!this.att) return; for (let i = this.att.length - 1; i >= 0; i--) if (!mesh || this.att[i].mesh === mesh) { root.remove(this.att[i].mesh); this.att.splice(i, 1); } }
    customize(cfg) { return customize(this, cfg); }
    remove() { if (this.dead) return; this.dead = true; if (this.hold_) root.remove(this.hold_.mesh); this.detachGear(); free.push(this.row); const i = actors.indexOf(this); if (i >= 0) { actors[i] = actors[actors.length - 1]; actors.pop(); } }
  }
  function offMat(o) { const m = new THREE.Matrix4(); if (!o) return m; const p = o.pos || [0, 0, 0], r = o.rot || [0, 0, 0], s = o.scale ?? 1, sv = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s); return m.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0] * D2R, r[1] * D2R, r[2] * D2R)), sv); }

  // ---------------------------------------------------------------- Pose einer Figur berechnen (lokal: Figur bei 0, yaw 0)
  function fk(a) {
    const T = a.T, off = T.off, g = a.g, x = a.x, q = a.q, H = T.hipH;
    g[0] = q[0]; g[1] = q[1]; g[2] = q[2]; g[3] = q[3]; x[0] = a.r[0] * H; x[1] = a.r[1] * H; x[2] = a.r[2] * H;
    for (let i = 1; i < T.nb; i++) { const p = T.par[i], o = i * 3; qrot(x, o, g, p * 4, off[o], off[o + 1], off[o + 2]); x[o] += x[p * 3]; x[o + 1] += x[p * 3 + 1]; x[o + 2] += x[p * 3 + 2]; qmul(g, i * 4, g, p * 4, q, i * 4); }
  }
  function addRot(q, b, x, y, z, a) { axq(t4, x, y, z, a); const o = b * 4; u4[0] = q[o]; u4[1] = q[o + 1]; u4[2] = q[o + 2]; u4[3] = q[o + 3]; qmul(q, o, t4, 0, u4, 0); }

  function pose(a, dt) {
    const T = a.T, F = a.full, q = a.q, r = a.r; a.fresh = false;
    // Abspieltempo aus der echten Bewegung (Fuesse rutschen nicht)
    if (dt > 1e-5 && a.last.x === a.last.x) { const v = Math.hypot(a.pos.x - a.last.x, a.pos.z - a.last.z) / dt; a.v += (Math.min(v, 14) - a.v) * Math.min(1, dt * 10); }
    a.last.copy(a.pos);
    const rate = L => { if (!L.c || !(L.c.speed > 0) || L.mps === 0) return 1; const ref = L.c.speed * T.hipH * a.scale, k = L.mps ? L.mps / ref : clamp(a.v / ref, .3, 2.4); return k / L.s; };
    F.advance(dt, rate(F)); a.upper.advance(dt, 1); a.lower.advance(dt, rate(a.lower));
    F.sample(q, r);
    if (a.lower.c) { a.lower.sample(Q2, R2); blend(q, r, Q2, R2, a.lower.w, LOW); }
    if (a.upper.c) {
      a.upper.sample(Q2, R2); const uw = a.upper.w; blend(q, null, Q2, null, uw, UP);
      // Ganzkoerper-Angriffe auf der oberen Ebene: im Stand auch Beine/Huefte mitnehmen (Ausfallschritt)
      a.stand += ((a.v < .5 ? 1 : 0) - a.stand) * Math.min(1, dt * 9); if (a.upper.c.layer !== 'upper' && a.stand > .01) blend(q, r, Q2, R2, uw * a.stand, LOW);
      if (a.upper.ended && !a.upper.out) a.upper.stop(.22);
    } else a.stand = a.v < .5 ? 1 : 0;
    // Zielen: Drehung auf Wirbelsaeule verteilen
    const tw = T.rig.twist, ay = a.ay, ap = a.ap;
    if (ay || ap) for (let i = 0; i < 4; i++) { if (ay) addRot(q, 1 + i, 0, 1, 0, ay * tw[i]); if (ap) addRot(q, 1 + i, 1, 0, 0, -ap * tw[i]); }
    // Trefferzucken (gedaempfte Feder)
    if (a.fx || a.fz || a.fvx || a.fvz) {
      a.fvx += (-a.fx * 160 - a.fvx * 16) * dt; a.fvz += (-a.fz * 160 - a.fvz * 16) * dt; a.fx = clamp(a.fx + a.fvx * dt, -.9, .9); a.fz = clamp(a.fz + a.fvz * dt, -.9, .9);
      if (Math.abs(a.fx) + Math.abs(a.fz) + Math.abs(a.fvx) + Math.abs(a.fvz) < .01) a.fx = a.fz = a.fvx = a.fvz = 0;
      addRot(q, 1, 1, 0, 0, a.fz * .5); addRot(q, 1, 0, 0, 1, -a.fx * .5); addRot(q, 2, 1, 0, 0, a.fz * .5); addRot(q, 2, 0, 0, 1, -a.fx * .5); addRot(q, 3, 1, 0, 0, a.fz * -.6); addRot(q, 4, 0, 1, 0, a.fx * .7);
    }
    if (T.rig.tilt) for (const b in T.rig.tilt) { const e = T.rig.tilt[b]; if (e[0]) addRot(q, BI[b], 1, 0, 0, e[0] * D2R); if (e[1]) addRot(q, BI[b], 0, 1, 0, e[1] * D2R); if (e[2]) addRot(q, BI[b], 0, 0, 1, e[2] * D2R); }
    // Zusatzglieder folgen zeitversetzt
    for (let i = 0; i < T.extra.length; i++) {
      const e = T.extra[i], b = NB + i, o = i * 4, ex = a.ex, F2 = T.fol[i], k = e.lag === 0 || !dt && a.exNew ? 1 : Math.min(1, dt / Math.max(.02, e.lag ?? .15)); let x = 0, y = 0, z = 0, w = 1;
      if (F2) { extraFollow(t4, F2, q, F2.f * 4); x = t4[0]; y = t4[1]; z = t4[2]; w = t4[3]; }
      const s = e.sway ?? .08; if (s) { const t = time * (e.rate ?? 2.1) + a.seed * 9 + i * 1.7; x += Math.sin(t) * s; y += Math.sin(t * .73 + 2) * s * .4; z += Math.sin(t * 1.37 + 1) * s; }
      ex[o] += (x - ex[o]) * k; ex[o + 1] += (y - ex[o + 1]) * k; ex[o + 2] += (z - ex[o + 2]) * k; ex[o + 3] += (w - ex[o + 3]) * k; const l = 1 / Math.hypot(ex[o], ex[o + 1], ex[o + 2], ex[o + 3]);
      q[b * 4] = ex[o] * l; q[b * 4 + 1] = ex[o + 1] * l; q[b * 4 + 2] = ex[o + 2] * l; q[b * 4 + 3] = ex[o + 3] * l;
    }
    a.exNew = false;
    if (a.mask & 48) legLoss(a);
    if (a.hold_) stance(a);
    fk(a);
    // Bodenkontakt: tiefster Fuss auf y=0
    if (F.c && F.c.ground || a.upper.c && a.stand > .5 && a.upper.c.ground) {
      const x = a.x, y = Math.min(x[15 * 3 + 1] - T.ankle, x[18 * 3 + 1] - T.ankle, x[16 * 3 + 1] - .015 * T.height, x[20 * 3 + 1] - .015 * T.height), k = dt > 0 ? Math.min(1, dt * 18) : 1; a.gnd += (clamp(-y, -.12, .3) - a.gnd) * k;
    } else a.gnd *= Math.max(0, 1 - dt * 10);
    if (a.gnd) for (let i = 1; i < T.nb * 3; i += 3) a.x[i] += a.gnd;
    for (const e of T.xfeet) { const d = e.y - a.x[e.f * 3 + 1]; if (d > 0 && F.c && F.c.ground) { a.x[e.f * 3 + 1] += d; a.x[e.k * 3 + 1] += d * .5; } }
    if (T.rig.hand) longArms(a, T.rig, dt);
    const F1 = T.fing; if (a.hold_ && !a.hold_.off) { holdWeapon(a, dt); if (F1) { const k = a.hold_.gp, hf = a.hold_.hf; fingers(a, 0, hf ? hf.L.f : FINGERS[k.l === 'griff' || k.l === 'buegel' ? 'faust' : k.l], a.lw); fingers(a, 1, hf ? trigger(a, hf) : FINGERS[k.faust ? 'faust' : 'griff'], a.holdW); } } else { const ph = a.full.c && POSE_HOLD[a.full.c.name]; if (ph && ph.wrists) setWrists(a, ph.wrists); if (F1) { fingers(a, 0, FINGERS.offen, 1); fingers(a, 1, FINGERS[ph && ph.finger || 'offen'], 1); } }
  }
  // Zeigefinger: gesenkt gestreckt am Rahmen, im Anschlag am Abzug
  const TF = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]);
  function trigger(a, hf) { const w = a.readyW, e = w * w * (3 - 2 * w); for (let f = 0; f < 5; f++) for (let j = 0; j < 5; j++) TF[f][j] = f === 1 ? hf.Z[j] + (hf.R.f[1][j] - hf.Z[j]) * e : hf.R.f[f][j]; return TF; }
  // Fingerglieder beugen (Achsen aus dem Modell, Handraum), w = Anteil gegen die lockere Hand
  function fingers(a, i, P, w) {
    const h = i ? 12 : 8, off = a.T.off, x = a.x, g = a.g, N = FINGERS.offen;
    for (const f of a.T.fing[i]) { const b = f.b, p = f.j ? b - 1 : h, n = N[f.f][f.j], o = b * 3; axq(t4, f.ax[0], f.ax[1], f.ax[2], (n + (P[f.f][f.j] - n) * w) * D2R); qrot(x, o, g, p * 4, off[o], off[o + 1], off[o + 2]); for (let e = 0; e < 3; e++) x[o + e] += x[p * 3 + e]; if (!f.j && P[f.f].length > 3) { axq(u4, 1, 0, 0, P[f.f][4] * w * D2R); qmul(t4, 0, u4, 0, t4, 0); axq(u4, 0, 1, 0, P[f.f][3] * w * (i ? -1 : 1) * D2R); qmul(t4, 0, u4, 0, t4, 0); } qmul(g, b * 4, g, p * 4, t4, 0); }
  }
  // Bein ab: Huefte absenken gibt es nur beim Kriechen (GAME wechselt auf crawl); sonst leichtes Einknicken
  function legLoss(a) { if (a.full.c && a.full.c.name !== 'crawl') a.r[1] *= .97; }

  // ---------------------------------------------------------------- Waffe halten: Zielrahmen + IK
  const A = new THREE.Vector3(), Bv = new THREE.Vector3(), Cv = new THREE.Vector3(), Pv = new THREE.Vector3(), Nv = new THREE.Vector3(), d1 = new THREE.Vector3(), d2 = new THREE.Vector3(), WM = new THREE.Matrix4(), WQ = new THREE.Quaternion(), HX = new THREE.Vector3(), HY = new THREE.Vector3(), HZ = new THREE.Vector3(), bm = new THREE.Matrix4();
  function setG(a, b, X, Y) { // Knochen b: lokale X-Achse -> X, Y-Achse nahe Y (orthonormiert)
    HX.copy(X).normalize(); HZ.crossVectors(HX, Y).normalize(); HY.crossVectors(HZ, HX); bm.makeBasis(HX, HY, HZ); QQ.setFromRotationMatrix(bm); const o = b * 4; a.g[o] = QQ.x; a.g[o + 1] = QQ.y; a.g[o + 2] = QQ.z; a.g[o + 3] = QQ.w;
  }
  const old = new Float32Array(16);
  function ikArm(a, L, tgt, pole, hx, hy, w) { // L: +1 links, -1 rechts; tgt = Handgelenk; hx/hy = Handachsen
    const u = L > 0 ? 6 : 10, f = u + 1, h = u + 2, x = a.x, off = a.T.off, l1 = Math.hypot(off[f * 3], off[f * 3 + 1], off[f * 3 + 2]), l2 = Math.hypot(off[h * 3], off[h * 3 + 1], off[h * 3 + 2]);
    if (w < 1) for (let i = 0; i < 12; i++) old[i] = a.g[u * 4 + i];
    A.set(x[u * 3], x[u * 3 + 1], x[u * 3 + 2]); d2.subVectors(tgt, A); let d = d2.length(); d2.multiplyScalar(1 / (d || 1)); if (a.hold_) a.reach[L > 0 ? 0 : 1] = d / (l1 + l2); d = Math.min(d, (l1 + l2) * .998);
    Pv.copy(pole).addScaledVector(d2, -pole.dot(d2)).normalize(); const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
    d1.copy(d2).multiplyScalar(c).addScaledVector(Pv, s); Bv.copy(A).addScaledVector(d1, l1); Cv.copy(A).addScaledVector(d2, d); d2.subVectors(Cv, Bv).normalize();
    Nv.crossVectors(d1, d2).multiplyScalar(-L); if (Nv.lengthSq() < 1e-8) Nv.set(0, 1, 0); d1.multiplyScalar(L); d2.multiplyScalar(L); setG(a, u, d1, Nv); setG(a, f, d2, Nv); setG(a, h, hx, hy);
    if (w < 1) { for (let i = 0; i < 3; i++) { const o = (u + i) * 4, k = i * 4; let dt = 0; for (let e = 0; e < 4; e++) dt += old[k + e] * a.g[o + e]; const s = dt < 0 ? -w : w; let l = 0; for (let e = 0; e < 4; e++) { a.g[o + e] = old[k + e] * (1 - w) + a.g[o + e] * s; l += a.g[o + e] ** 2; } l = 1 / Math.sqrt(l); for (let e = 0; e < 4; e++) a.g[o + e] *= l; } }
    for (const i of [f, h]) { const o = i * 3, p = i - 1; qrot(x, o, a.g, p * 4, off[o], off[o + 1], off[o + 2]); x[o] += x[p * 3]; x[o + 1] += x[p * 3 + 1]; x[o + 2] += x[p * 3 + 2]; }
  }
  // Sehr lange Arme: auf allen Vieren (rig.quad) Armweite an die Clips anpassen (Ellbogen knicken aus), Haende und Finger nie im Boden. rig.hand = Laenge der Hand in m
  const REFARM = .52, L1v = new THREE.Vector3(), L2v = new THREE.Vector3(), L3v = new THREE.Vector3(), L4v = new THREE.Vector3(), LP = new THREE.Vector3(), LQ = new THREE.Quaternion();
  function longArms(a, rig, dt) {
    const T = a.T, x = a.x, g = a.g, H = rig.hand, on = rig.quad && a.full.c && rig.quad.includes(a.full.c.name) ? 1 : 0; a.quad = a.quad === undefined || !dt ? on : a.quad + (on - a.quad) * Math.min(1, dt * 9); const up = a.upper.c ? a.upper.w : 0, qd = a.quad * (1 - up), kr = 1 + (REFARM * T.hipH / T.arm - 1) * qd;
    for (let L = 1; L > -2; L -= 2) {
      const u = L > 0 ? 6 : 10, f = u + 1, h = u + 2, lim = L > 0 ? 4 : 8; if (a.mask & lim) continue;
      L1v.set(x[u * 3], x[u * 3 + 1], x[u * 3 + 2]); L2v.set(x[h * 3], x[h * 3 + 1], x[h * 3 + 2]); LP.set(x[f * 3], x[f * 3 + 1], x[f * 3 + 2]).addScaledVector(L1v, -.5).addScaledVector(L2v, -.5); // Ellbogen neben der Sehne
      L2v.sub(L1v).multiplyScalar(kr).add(L1v); const lo = .055 * T.height * .75; LQ.set(g[h * 4], g[h * 4 + 1], g[h * 4 + 2], g[h * 4 + 3]); L3v.set(L, 0, 0).applyQuaternion(LQ); L4v.set(0, 1, 0).applyQuaternion(LQ);
      const y0 = L2v.y, y = Math.max(y0, lo), s = (.02 - y) / H; if (y === y0 && kr === 1 && L3v.y >= s) continue; L2v.y = y;
      if (L3v.y < s) { // Fingerspitzen ueber dem Boden: Hand nach vorn abknicken, Handflaeche nach unten
        const c = Math.sqrt(1 - Math.min(1, s * s)), k = 1 - Math.min(1, -s); let X = L3v.x + L * .12, Z = L3v.z + .45; const l = c / (Math.hypot(X, Z) || 1); QR.setFromUnitVectors(L3v, V1.set(X * l, s, Z * l)); L4v.applyQuaternion(QR); L3v.set(X * l, s, Z * l); L4v.multiplyScalar(1 - k); L4v.y += k; }
      LP.x += L * (.02 + .5 * qd); LP.y += .28 * qd; LP.z -= .03 + .35 * qd; ikArm(a, L, L2v, LP, L3v.multiplyScalar(L), L4v, 1);
    }
  }
  const O = new THREE.Vector3(), W1 = new THREE.Vector3(), W2 = new THREE.Vector3(), W3 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), LOWQ = new THREE.Quaternion();
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  // Menuepose ohne Waffe mit festen Handgelenken (Vorderansicht soll bei jeder Figurengroesse stimmen)
  function setWrists(a, p) {
    const x = a.x, k = Math.sin(time * 1.7 + a.seed * 6) * .005; O.set((x[18] + x[30]) / 2, (x[19] + x[31]) / 2 + k, (x[20] + x[32]) / 2);
    for (const L of [-1, 1]) { const s = L > 0 ? 'L' : 'R'; P1.fromArray(p[s]).multiplyScalar(a.T.arm).add(O); W2.fromArray(p['dir' + s]).normalize().multiplyScalar(L); W3.fromArray(p['back' + s]); Pole.set(L * .9, -.35, -.35); ikArm(a, L, P1, Pole, W2, W3, 1); }
  }
  // Beidhaendig mit gestreckten Armen: Schultern gerade zum Ziel stellen, sonst ist ein Arm immer staerker gebeugt als der andere
  function square(a, h) {
    const x = a.x, rw = a.readyW, e = rw * rw * (3 - 2 * rw), yw = a.ay + ((1 - e) * h.H.yaw - h.H.turn[1] - (h.H.turn[0] - h.H.turn[1]) * e) * D2R; for (let n = 0; n < 2; n++) { fk(a); const t = (yw + Math.atan2(x[20] - x[32], x[18] - x[30])) * a.holdW; addRot(a.q, 1, 0, 1, 0, t * .45); addRot(a.q, 2, 0, 1, 0, t * .55); addRot(a.q, 3, 0, 1, 0, -t * .45); addRot(a.q, 4, 0, 1, 0, -t * .45); }
  }
  // Haltung fuer Clip und Griffart waehlen und den Oberkoerper eindrehen (vor der Vorwaertskinematik)
  function stance(a) {
    const h = a.hold_, cn = a.full.c ? a.full.c.name : '', k = cn + h.grip;
    if (h.key !== k) { h.key = k; const id = (h.mesh.userData || {}).id, gp = h.gp = { ...GRIPS.std, ...GRIPS[id] }, gn = gp.as || h.grip, P = POSE_HOLD[cn], H0 = { ...(HOLDS[gn] || HOLDS.rifle), ...(gp.turn && { turn: gp.turn }) }, o = P && (P[gn] || gn === 'klinge' && P.pistol || P.all); h.off = !!(P && P.off); h.posed = !!o; h.H = o ? { ...H0, ...o, ...(!o.one && gp.tief) } : { ...H0, ...gp.tief }; h.hf = (HANDS[id] || 0)[a.id] || null; h.size = (HANDS[id] || 0).size || 1; h.poleR = !(o && o.elbowR) && (HANDS[id] || 0).poleR; h.poleL = !(o && o.elbowL) && (HANDS[id] || 0).poleL; h.lp = gp.lp ? new THREE.Vector3(...gp.lp) : h.gl; h.back = gp.back ?? (h.mesh.userData || {}).back ?? .28; }
    if (h.off) return; if (h.hf && h.H.reach) square(a, h);
    const rw = a.readyW, e = rw * rw * (3 - 2 * rw), t = h.hf && h.H.reach ? 0 : -(h.H.turn[1] + (h.H.turn[0] - h.H.turn[1]) * e) * D2R * a.holdW;
    if (t) { addRot(a.q, 1, 0, 1, 0, t * .45); addRot(a.q, 2, 0, 1, 0, t * .55); addRot(a.q, 3, 0, 1, 0, -t * .45); addRot(a.q, 4, 0, 1, 0, -t * .45); }
    const c = (h.H.cheek || 0) * e * a.holdW; if (c) { addRot(a.q, 3, 1, 0, 0, .12 * c); addRot(a.q, 4, 1, 0, 0, .08 * c); addRot(a.q, 3, 0, 0, 1, .10 * c); addRot(a.q, 4, 0, 0, 1, .14 * c); }   // Wange an den Schaft
    if (h.H.duck && e) { const k = h.H.duck * e * a.holdW; addRot(a.q, 2, 1, 0, 0, k * .5); addRot(a.q, 3, 1, 0, 0, k * .5); addRot(a.q, 4, 1, 0, 0, -k * .4); }   // Kopf hinter die Visierung, leicht vorgebeugt
    if (cn === 'run_p' || cn === 'sprint_p') addRot(a.q, 4, 1, 0, 0, .24);   // Blick geradeaus statt nach oben
  }
  // berechnete Hand aus HANDS: P2 = Handgelenk, W2 = Fingerrichtung, W3 = Handruecken
  function handFit(f, size, sg) { LQ.fromArray(f.q); W2.set(sg, 0, 0).applyQuaternion(LQ).applyQuaternion(WQ); W3.set(0, 1, 0).applyQuaternion(LQ).applyQuaternion(WQ); P2.fromArray(f.p).multiplyScalar(1 / size).applyMatrix4(WM); }
  function holdWeapon(a, dt) {
    const T = a.T, h = a.hold_, x = a.x, arm = T.arm, cn = a.full.c ? a.full.c.name : ''; if (h.off) return; const H = h.H;
    const relaxed = h.posed || cn === 'sprint_p' || cn === 'roll_p' || cn === 'pose_menu' || cn === 'crawl' || cn === 'revive_p' || cn === 'die_p';
    a.readyW += ((relaxed ? 0 : a.ready) - a.readyW) * Math.min(1, dt * 11 || 1); a.holdW = Math.min(1, a.holdW + dt * 6 + (dt ? 0 : 1)); const rw = a.readyW, e = rw * rw * (3 - 2 * rw);
    // Rueckstossfeder
    a.recV += (-a.rec * 420 - a.recV * 30) * dt; a.rec = clamp(a.rec + a.recV * dt, -.3, 1.2);
    // Rahmen: Mitte zwischen den Schultern, Achsen aus yaw + Zielwinkel; gesenkt folgt er dem Brustkorb
    O.set((x[18] + x[30]) / 2, (x[19] + x[31]) / 2, (x[20] + x[32]) / 2);
    const up = a.upper.c, uw = up ? a.upper.w : 0, un = up ? up.name : '', ut = up ? a.upper.t / up.dur : 0; let pull = 0, py = a.ap, yw = a.ay, roll = 0, lx = 0, lz = 0, ly = 0;
    if (un.startsWith('reload')) { const k = smooth(0, .12, ut) * (1 - smooth(.86, 1, ut)) * uw; py += (H.stock ? .20 : .32) * k; yw += .30 * k; roll += .45 * k; ly -= .10 * k; pull = k; }
    if (un === 'melee_p') { const k = smooth(0, .25, ut) * (1 - smooth(.25, .42, ut)) * uw, j = smooth(.25, .42, ut) * (1 - smooth(.5, 1, ut)) * uw; yw += -.9 * k + .75 * j; lz += -.25 * k + .42 * j; roll += 1.1 * (j + k); }
    EU.set(-py + (1 - e) * H.pitch * D2R - a.rec * H.kick[1] * D2R, yw + (1 - e) * H.yaw * D2R, roll + (1 - e) * H.roll * D2R, 'YXZ'); WQ.setFromEuler(EU);
    const br = Math.sin(time * 1.7 + a.seed * 6) * .006, bob = a.v > .4 ? Math.sin((a.full.t / (a.full.c ? a.full.c.dur : 1)) * Math.PI * 4) * .012 : 0;
    EU.set(0, yw * .9, 0, 'YXZ'); QR.setFromEuler(EU); const s = 1 / a.scale; // Waffe behaelt echte Groesse
    if (H.stock) { // Schaftende in die rechte Schultermulde (dreht mit dem Oberkoerper), Griff davor
      const p0 = H.pocket[0], p1 = H.pocket[1], hs = T.height; W2.set(x[18] - x[30], 0, x[20] - x[32]).normalize(); W3.set(-W2.z, 0, W2.x); W1.set(x[30], x[31], x[32]).addScaledVector(W2, (p1[0] + (p0[0] - p1[0]) * e + (h.gp.px || 0)) * hs / 1.8).addScaledVector(W3, (p1[2] + (p0[2] - p1[2]) * e) * hs / 1.8 + (h.gp.px ? 0 : Math.max(0, .30 - h.back)));   // kurzer Schaft: Griff nie in der Weste
      W1.y += (p1[1] + (p0[1] - p1[1]) * e) * hs / 1.8 + (br + bob) * arm; P2.set(0, -h.gp.y, h.back - a.rec * H.kick[0]).multiplyScalar(s).applyQuaternion(WQ); W1.add(P2); P2.set(lx, ly * .6, lz).multiplyScalar(arm).applyQuaternion(QR); W1.add(P2);
    } else if (h.hf && H.reach) { // Pistole: Waffe auf einer Linie vor den Schultern, so weit vorn, dass die Arme gestreckt sind. Gesenkt dreht das Ganze um die Schultern, Handgelenke bleiben gerade
      const rc = H.reach[1] + (H.reach[0] - H.reach[1]) * e, off = T.off, len = (Math.hypot(off[21], off[22], off[23]) + Math.hypot(off[24], off[25], off[26])) * rc;
      EU.set(-py + (1 - e) * H.pitch * D2R, yw + (1 - e) * H.yaw * D2R, 0, 'YXZ'); LQ.setFromEuler(EU); L4v.set(0, 0, 1).applyQuaternion(LQ); W1.set(H.side, H.rise + br, 0).multiplyScalar(arm).applyQuaternion(LQ).add(O); let L = 9;
      for (const [f, b] of [[h.hf.R, 30], [h.hf.L, 18]]) { L1v.fromArray(f.p).multiplyScalar(s).applyQuaternion(WQ).add(W1); L1v.x -= x[b]; L1v.y -= x[b + 1]; L1v.z -= x[b + 2]; const v = L1v.dot(L4v); L = Math.min(L, -v + Math.sqrt(Math.max(0, v * v - L1v.lengthSq() + len * len))); }
      W1.addScaledVector(L4v, L * (1 - .36 * pull) - a.rec * H.kick[0] * arm); W1.y += (bob - .36 * pull) * arm; P2.set(lx, 0, lz).multiplyScalar(arm).applyQuaternion(QR); W1.add(P2);
    } else { const lo = H.low, am = H.aim || lo; W1.set(lo[0] + (am[0] - lo[0]) * e, lo[1] + (am[1] - lo[1]) * e + br + bob + ly, lo[2] + (am[2] - lo[2]) * e + lz - a.rec * H.kick[0]).multiplyScalar(arm).applyQuaternion(QR).add(O); if (e > 0) W1.y += Math.sin(py) * .2 * arm * e; } // Griffpunkt in Armlaengen
    const sz = s * h.size; WM.compose(W1, WQ, S1.set(sz, sz, sz));
    if (h.hf && H.stock && h.gp.l === 'griff' && !H.one) { // senkrechter Vordergriff: Reicht der linke Arm nicht bis dorthin, kommt die Waffe naeher an den Koerper (die Hand kann hier nicht am Schaft zurueckrutschen)
      const R = T.arm * .975, D = d1.set(0, 0, 1).applyQuaternion(WQ), v = d2.fromArray(h.hf.L.p).multiplyScalar(s).applyQuaternion(WQ).add(W1); v.x -= x[18]; v.y -= x[19]; v.z -= x[20]; const vd = v.dot(D), c = v.lengthSq() - R * R;
      if (c > 0 && vd > 0) { h.zug = Math.min(vd - Math.sqrt(Math.max(0, vd * vd - c)), .30 * s) * (1 - pull); W1.addScaledVector(D, -h.zug); WM.compose(W1, WQ, S1); } else h.zug = 0;
    }
    P1.copy(h.gr).applyMatrix4(WM);
    // rechte Hand: Finger nach vorn unten, Handflaeche nach links
    const gp = h.gp, hs = T.height / 1.8, ra = gp.r * D2R; W2.set(.16, -Math.sin(ra), Math.cos(ra)).normalize().applyQuaternion(WQ); W3.set(-1, .10, .16).applyQuaternion(WQ); P2.copy(P1).addScaledVector(W2, -.084 * hs).addScaledVector(W3, .026 * hs);
    if (h.hf) handFit(h.hf.R, h.size, -1);
    Pole.fromArray(h.poleR || H.elbowR).applyQuaternion(QR); ikArm(a, -1, P2, Pole, P1.copy(W2).negate(), W3, a.holdW); P1.copy(h.gr).applyMatrix4(WM);
    // linke Hand: Vorderschaft / beim Nachladen zum Magazin und zur Weste / beim Werfen frei
    let lw = a.holdW; if (un === 'throw_p') lw *= 1 - uw * smooth(0, .1, ut) * (1 - smooth(.88, 1, ut));
    if (H.one) lw = 0; a.lw = lw; if (lw > .001 && !(a.mask & 4)) {
      if (h.hf) { handFit(h.hf.L, h.size, 1); LP.copy(P2); L1v.copy(W2); L2v.copy(W3); L3v.copy(L1v).multiplyScalar(-.084 * hs).addScaledVector(L2v, .032 * hs); P1.copy(LP).sub(L3v); } else P1.copy(h.lp).applyMatrix4(WM);
      if (un.startsWith('reload')) {
        const k = uw, mag = W3.set(h.gr.x, h.gr.y - .06, h.gr.z + (h.grip === 'pistol' ? .02 : .16)).applyMatrix4(WM), belt = P2.set(.04 * T.height, -.35 * T.height, .125 * T.height).applyQuaternion(QR).add(O);
        const a1 = smooth(.06, .2, ut), b1 = smooth(.24, .42, ut), c1 = smooth(.48, .66, ut), d3 = smooth(.78, .94, ut); W2.copy(P1).lerp(mag, a1).lerp(belt, b1).lerp(mag, c1).lerp(P1, d3); P1.lerp(W2, k);
      }
      if (h.hf) { P1.add(L3v); W2.copy(L1v); W3.copy(L2v);
        if (H.stock) { const R = T.arm * .975, D = d1.set(0, 0, 1).applyQuaternion(WQ), v = d2.set(P1.x - x[18], P1.y - x[19], P1.z - x[20]), vd = v.dot(D), c = v.lengthSq() - R * R; if (c > 0 && vd > 0) P1.addScaledVector(D, -Math.min(vd - Math.sqrt(Math.max(0, vd * vd - c)), .10 * s)); }   // Arm zu kurz: Hand am Schaft zurueck
      } else {
      const l = gp.l, wd = gp.w * s + .016 * hs; // Fingerrichtung, Handruecken, Abstand der Handflaeche
      if (l === 'stuetz') { W2.set(-.42, -.30, .86); W3.set(.80, .35, .42); } else if (l === 'griff') { W2.set(-.22, -.10, .96); W3.set(1, .05, .22); } else if (l === 'buegel') { W2.set(-.90, -.35, .20); W3.set(.30, .95, 0); } else { W2.set(-.74, -.34, .58); W3.set(.52, -.85, .10); }
      W2.normalize().applyQuaternion(WQ); W3.normalize().applyQuaternion(WQ); P1.addScaledVector(W2, -(l === 'schaft' ? .076 : .084) * hs).addScaledVector(W3, l === 'schaft' ? .014 * hs : l === 'stuetz' ? .045 * hs : wd);
      if (l === 'schaft' && h.lp.z > .12) { // Arm zu kurz: Hand am Schaft entlang zurueck, bis sie wirklich anliegt (nie frei in der Luft)
        const R = T.arm * .975, D = d1.set(0, 0, 1).applyQuaternion(WQ), v = d2.set(P1.x - x[18], P1.y - x[19], P1.z - x[20]), vd = v.dot(D), c = v.lengthSq() - R * R;
        if (c > 0) P1.addScaledVector(D, -Math.min(vd - Math.sqrt(Math.max(0, vd * vd - c)), (h.lp.z - .12) * s));
      }
      }
      Pole.fromArray(h.poleL || H.elbowL).applyQuaternion(QR); ikArm(a, 1, P1, Pole, W2, W3, lw);
    }
    h.wm.copy(WM);
  }
  const Pole = new THREE.Vector3();

  // ---------------------------------------------------------------- Zeile schreiben
  function writeRow(a) {
    const T = a.T, g = a.g, x = a.x, ib = T.ib, s = a.rag ? 1 : a.scale, o0 = a.row * WID * 4; let cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), px = a.pos.x, py = a.pos.y, pz = a.pos.z; if (a.rag) { cy = 1; sy = 0; px = py = pz = 0; }
    const bs = a.rag ? a.scale : 1, th = a.thick * bs, tl = a.tall, headS = 1 / Math.max(.8, a.thick);
    for (let i = 0; i < T.nb; i++) {
      const q = i * 4, X = g[q], Y = g[q + 1], Z = g[q + 2], W = g[q + 3], k = i * 12, o = o0 + i * 12;
      // Staerke quer zum Knochen: Arme x laengs, sonst y laengs
      const arm = i >= 6 && i <= 8 || i >= 10 && i <= 12, hd = i === 3 || i === 4; let ty = th, tx = th, tz = th; if (arm) tx = bs; else if (i < 21) ty = bs; if (hd || i === 8 || i === 12 || i >= 21 && T.fing) tx = ty = tz = bs * (1 + (a.thick - 1) * .25);
      const r00 = (1 - 2 * (Y * Y + Z * Z)) * tx, r01 = 2 * (X * Y - Z * W) * ty, r02 = 2 * (X * Z + Y * W) * tz, r10 = 2 * (X * Y + Z * W) * tx, r11 = (1 - 2 * (X * X + Z * Z)) * ty, r12 = 2 * (Y * Z - X * W) * tz, r20 = 2 * (X * Z - Y * W) * tx, r21 = 2 * (Y * Z + X * W) * ty, r22 = (1 - 2 * (X * X + Y * Y)) * tz;
      const tx0 = x[i * 3], ty0 = x[i * 3 + 1], tz0 = x[i * 3 + 2];
      for (let c = 0; c < 4; c++) {
        const b0 = ib[k + c], b1 = ib[k + 4 + c], b2 = ib[k + 8 + c]; let m0 = r00 * b0 + r01 * b1 + r02 * b2, m1 = r10 * b0 + r11 * b1 + r12 * b2, m2 = r20 * b0 + r21 * b1 + r22 * b2; if (c === 3) { m0 += tx0; m1 += ty0; m2 += tz0; }
        m0 *= s; m1 *= s * tl; m2 *= s; let w0 = cy * m0 + sy * m2, w2 = -sy * m0 + cy * m2; if (c === 3) { w0 += px; m1 += py; w2 += pz; }
        data[o + c] = w0; data[o + 4 + c] = m1; data[o + 8 + c] = w2;
      }
    }
    params(a, o0 + PAR * 4); mark(a.row);
  }
  function params(a, o) {
    const t = a.tint, gl = a.glow; data[o] = t ? t.r : 1; data[o + 1] = t ? t.g : 1; data[o + 2] = t ? t.b : 1; data[o + 3] = a.flash;
    data[o + 4] = gl ? gl.r : 0; data[o + 5] = gl ? gl.g : 0; data[o + 6] = gl ? gl.b : 0; data[o + 7] = a.opacity;
    data[o + 8] = a.wet; data[o + 9] = a.blood; data[o + 10] = a.dirt; data[o + 11] = a.mask;
    if (a.rag) { data[o + 12] = a.x[0]; data[o + 13] = a.x[1]; data[o + 14] = a.x[2]; } else { data[o + 12] = a.pos.x; data[o + 13] = a.pos.y; data[o + 14] = a.pos.z; } data[o + 15] = a.seed;
    data[o + 16] = a.burn; data[o + 17] = a.inner; data[o + 18] = a.scale; data[o + 19] = a.solo || 0;
  }
  // lokale Pose in Weltkoordinaten umrechnen (fuer Ragdoll): Drehung um yaw, Verschiebung, Skalierung
  function toWorld(a) {
    const s = a.scale, c = Math.cos(a.yaw), n = Math.sin(a.yaw), x = a.x, g = a.g; axq(u4, 0, 1, 0, a.yaw); const yq = u4[1], wq = u4[3];
    for (let i = 0; i < a.T.nb; i++) { const o = i * 3, X = x[o] * s, Z = x[o + 2] * s; x[o] = a.pos.x + X * c + Z * n; x[o + 1] = a.pos.y + x[o + 1] * s; x[o + 2] = a.pos.z - X * n + Z * c; t4[0] = 0; t4[1] = yq; t4[2] = 0; t4[3] = wq; const k = i * 4; u4[0] = g[k]; u4[1] = g[k + 1]; u4[2] = g[k + 2]; u4[3] = g[k + 3]; qmul(g, k, t4, 0, u4, 0); }
  }

  // ---------------------------------------------------------------- abgetrennte Teile (starre Kopie der Pose, nur ein Glied sichtbar)
  function spawnGib(a, limb, k, p, d) {
    const max = quality().gibs ?? (G.quality && G.quality.gibs) ?? 40; if (gibs.length >= Math.max(4, max)) dropGib(0); if (!free.length) return;
    const row = free.pop(), src = a.row * WID * 4, dst = row * WID * 4; if (!a.rag) { writeRow(a); } data.copyWithin(dst, src, src + WID * 4); const base = data.slice(dst, dst + a.T.nb * 12), o = dst + PAR * 4; data[o + 11] = 0; data[o + 19] = k; data[o + 9] = Math.max(.6, a.blood);
    const b = a.T.limbs[limb], c = new THREE.Vector3(); a.boneWorld(b[Math.min(1, b.length - 1)], c); const rnd = Math.random;
    gibs.push({ T: a.T, row, base, c0: c.clone(), c, v: new THREE.Vector3(d.x * 1.5 + (rnd() - .5) * 2.4 + a.fvx * 0, 2.2 + rnd() * 2, d.z * 1.5 + (rnd() - .5) * 2.4), q: new THREE.Quaternion(), w: new THREE.Vector3((rnd() - .5) * 14, (rnd() - .5) * 8, (rnd() - .5) * 14), r: (limb === 'head' ? .10 : .07) * a.scale, t: 0, rest: false, life: 14, hor: limb !== 'head', ax: d.clone(), op: 1 }); mark(row);
  }
  function dropGib(i) { free.push(gibs[i].row); gibs.splice(i, 1); }
  const dq = new THREE.Quaternion(), gm = new THREE.Matrix4(), ge = gm.elements, gv = new THREE.Vector3();
  function stepGib(g, dt) {
    g.t += dt; const op = clamp(g.life - g.t, 0, 1), o = g.row * WID * 4; if (g.rest && op === g.op) return; g.op = op;
    if (!g.rest) {
      g.v.y -= 12 * dt; g.c.addScaledVector(g.v, dt); if (G.col && G.col.circleFree && !G.col.circleFree(g.c.x, g.c.z, .05)) { g.c.x -= g.v.x * dt; g.c.z -= g.v.z * dt; g.v.x *= -.4; g.v.z *= -.4; }
      if (g.c.y < g.r) {
        g.c.y = g.r; if (g.v.y < -.8) { g.v.y *= -.32; if (G.fx && G.fx.blood && g.t < 3) G.fx.blood(g.c, V1.set(0, 1, 0), .35); } else g.v.y = 0; g.v.x *= .72; g.v.z *= .72; g.w.multiplyScalar(.7);
        if (g.hor) { gv.copy(g.ax).applyQuaternion(g.q); V1.set(gv.x, 0, gv.z).normalize(); dq.setFromUnitVectors(gv, V1); QR.identity().slerp(dq, .35); g.q.premultiply(QR); } // laenglich: flach hinlegen
        if (g.v.lengthSq() < .03 && g.t > .8) g.rest = true;
      }
      const l = g.w.length(); if (l > 1e-3) { dq.setFromAxisAngle(gv.copy(g.w).multiplyScalar(1 / l), l * dt); g.q.premultiply(dq); }
    }
    gm.compose(g.c, g.q, S1.set(1, 1, 1)); const b = g.base, n = g.T.nb * 12, c = g.c0;
    for (let k = 0; k < n; k += 12) for (let e = 0; e < 4; e++) { let x = b[k + e], y = b[k + 4 + e], z = b[k + 8 + e], w = 0; if (e === 3) { x -= c.x; y -= c.y; z -= c.z; w = 1; } data[o + k + e] = ge[0] * x + ge[4] * y + ge[8] * z + ge[12] * w; data[o + k + 4 + e] = ge[1] * x + ge[5] * y + ge[9] * z + ge[13] * w; data[o + k + 8 + e] = ge[2] * x + ge[6] * y + ge[10] * z + ge[14] * w; }
    data[o + PAR * 4 + 7] = op; data[o + PAR * 4 + 12] = g.c.x; data[o + PAR * 4 + 13] = g.c.y; data[o + PAR * 4 + 14] = g.c.z; mark(g.row);
  }

  // ---------------------------------------------------------------- Anpassung der Spieler
  const gearCache = new Map(), wearing = new WeakMap();
  function customize(a, cfg) {
    const T = a.T; T.mats.customize && T.mats.customize(cfg); a.dirt = 0; a.blood = cfg.blood || 0; const b = cfg.body || {}; a.tall = b.height || 1; a.thick = 1 + .09 * (b.build || 0); a.still = false;
    const want = cfg.gear || {}, cur = wearing.get(a) || {}; wearing.set(a, cur); const jobs = [];
    for (const slot of Object.keys({ ...cur, ...want })) {
      const id = want[slot] || null, c = cur[slot]; if (c && c.id === id) continue; if (c) { c.off = true; c.meshes.forEach(m => a.detachGear(m)); delete cur[slot]; } if (!id) continue;
      const rec = cur[slot] = { id, meshes: [], off: false }, it = CHAR_ASSETS.gear[id]; if (!it) continue;
      jobs.push(gear(id, a.id).then(src => { if (rec.off || a.dead || !src) return; for (const p of gearPlaces(T, it)) { const m = src.clone(); rec.meshes.push(a.attach(p.bone, m, p)); } }));
    }
    let hide = false; for (const id of Object.values(want)) { let h = id && CHAR_ASSETS.gear[id] && CHAR_ASSETS.gear[id].hidesHair; if (h && typeof h === 'object') h = h[a.id]; if (h === true) hide = true; else if (h && hide !== true) hide = hide ? Math.min(hide, h) : h; } T.mats.hideHair && T.mats.hideHair(hide); return Promise.all(jobs);
  }
  function gear(id, who) { const it = CHAR_ASSETS.gear[id], url = (it.by && it.by[who]) || it.glb; if (!gearCache.has(url)) gearCache.set(url, loadStaticGlb(url, sh).catch(e => { console.warn('Teil fehlt', url, e); gearCache.delete(url); return null; })); return gearCache.get(url); }
  function gearPlaces(T, it) {
    const fit = (T.rig.gear && T.rig.gear[it.slot]) || {}, own = (T.rig.gearFit && T.rig.gearFit[it.id]) || {}, pos = add3(it.pos, fit.pos, own.pos), rot = add3(it.rot, fit.rot, own.rot), scale = (it.scale || 1) * (fit.scale || 1) * (own.scale || 1);
    if (!it.pair) return [{ bone: it.bone, pos, rot, scale }];
    return [{ bone: it.bone + 'L', pos, rot, scale }, { bone: it.bone + 'R', pos: [-pos[0], pos[1], pos[2]], rot: [rot[0], -rot[1], -rot[2]], scale: [-scale, scale, scale] }];
  }
  const add3 = (...v) => [0, 1, 2].map(i => v.reduce((s, x) => s + (x ? x[i] : 0), 0));

  // ---------------------------------------------------------------- Aktualisieren
  const bw = new THREE.Matrix4();
  function boneMatrix(a, b, out) { // Welt
    const g = a.g, x = a.x, q = b * 4, p = b * 3; QQ.set(g[q], g[q + 1], g[q + 2], g[q + 3]);
    if (a.rag) return out.compose(V1.set(x[p], x[p + 1], x[p + 2]), QQ, S1.set(a.scale, a.scale, a.scale));
    bw.compose(V1.set(x[p], x[p + 1], x[p + 2]), QQ, S1.set(1, 1, 1)); QR.setFromAxisAngle(V2.set(0, 1, 0), a.yaw); M.compose(a.pos, QR, S1.set(a.scale, a.scale * a.tall, a.scale)); return out.multiplyMatrices(M, bw);
  }
  const attachM = new THREE.Matrix4();
  const crowd = {
    root, types, actors, tex, shared: sh, get anims() { return anims; }, bones: BONES,
    async load(ids, o = {}) {
      if (!anims) { animsP = animsP || loadAnims(CHAR_ASSETS.anims); anims = await animsP; }
      await Promise.all([...new Set(ids)].map(id => loadType(typeKey(id, o), id, { ...o, custom: !!(CHAR_ASSETS.chars[id] && CHAR_ASSETS.chars[id].mask) })));
    },
    has: id => types.has(id),
    clipInfo: n => anims && anims.clips[n],
    spawn(id, o = {}) {
      let T = types.get(typeKey(id, o)) || types.get(id); if (!T) { console.warn('Figur nicht geladen:', id); T = types.values().next().value; if (!T) return null; }
      if (!free.length) { if (gibs.length) dropGib(0); else { console.warn('Zu viele Figuren'); return null; } }
      const a = new Actor(T, id, o); if (o.pos) a.pos.copy(o.pos); actors.push(a); return a;
    },
    update(dt) {
      time += dt; sh.uTime.value = time; sh.uFigK.value = G.level ? .58 : 1; const Qy = quality(), l0 = Qy.lod0 ?? 9, l1 = Qy.lod1 ?? 18, cam = G.camera, pr = G.level && G.level.probe; dMin = 1e9; dMax = -1;
      if (pr && pr.tex) { sh.uProbe.value = pr.tex; sh.uProbeBox.value.set(pr.min.x, pr.min.y, pr.size.x, pr.size.y); sh.uProbeK.value = pr.scale ?? pr.intensity ?? 1; } else { sh.uProbeK.value = 0; }
      for (const T of types.values()) for (const L of T.lods) { L[0].n = 0; L[1].n = 0; }
      if (cam) { cam.updateMatrixWorld(); PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); FR.setFromProjectionMatrix(PM, cam.coordinateSystem); }
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i], T = a.T;
        if (a.rag) { if (!a.rag.asleep) { stepRagdoll(a.rag, dt); writeRow(a); } else { params(a, (a.row * WID + PAR) * 4); mark(a.row); } }
        else { pose(a, dt); writeRow(a); }
        const vis = a.visible && a.opacity > .004, cx = a.rag ? a.x[0] : a.pos.x, cz = a.rag ? a.x[2] : a.pos.z; let inV = vis;
        if (vis && cam) { SPH.center.set(cx, a.pos.y + T.height * a.scale * .5, cz); SPH.radius = T.height * a.scale * .7 + 2.5; inV = FR.intersectsSphere(SPH); }
        if (a.hold_) { const h = a.hold_, m = h.mesh; m.visible = vis && !h.off; QR.setFromAxisAngle(V2.set(0, 1, 0), a.yaw); M.compose(a.pos, QR, S1.set(a.scale, a.scale * a.tall, a.scale)); m.matrix.multiplyMatrices(M, h.wm); m.matrixWorldNeedsUpdate = true; a.muzzleP.copy(h.mz).applyMatrix4(m.matrix); a.muzzleD.set(0, 0, 1).transformDirection(m.matrix); }
        if (a.att) for (const t of a.att) { t.mesh.visible = vis && !(a.mask & 2 && (t.b === 4 || t.b === 3)); if (t.mesh.visible) { boneMatrix(a, t.b, attachM); t.mesh.matrix.multiplyMatrices(attachM, t.m); t.mesh.matrixWorldNeedsUpdate = true; } }
        if (!inV) continue;
        const d = cam ? Math.hypot(cam.position.x - cx, cam.position.y - a.pos.y - 1, cam.position.z - cz) / Math.max(1, a.scale * T.height / 1.8) : 0;
        let lod = a.lodFix ?? (d < l0 * (a.lod > 0 ? .94 : 1) ? 0 : d < l1 * (a.lod > 1 ? .94 : 1) ? 1 : 2); if (T.rig.minLod !== undefined) lod = Math.min(lod, T.rig.minLod); lod = Math.min(lod, T.lods.length - 1); a.lod = lod; put(T, lod, a.mask || a.opacity < .995 ? 1 : 0, a.row);
      }
      for (let i = gibs.length - 1; i >= 0; i--) { const g = gibs[i]; stepGib(g, dt); if (g.t > g.life) { dropGib(i); continue; } put(g.T, Math.min(1, g.T.lods.length - 1), 1, g.row); }
      for (const T of types.values()) for (const L of T.lods) for (const b of L) { b.g.instanceCount = b.n; b.m.visible = b.n > 0; if (b.n) { b.row.clearUpdateRanges(); b.row.addUpdateRange(0, b.n); b.row.needsUpdate = true; } }
      if (dMax >= 0) tex.needsUpdate = true;   // ganzer Upload (~240 KB) ist guenstiger als viele Einzelzeilen
    },
    clearGibs() { while (gibs.length) dropGib(gibs.length - 1); },
    // Shader vorwaermen: alle Varianten einmal sichtbar machen
    async prewarm(renderer, scene, camera) {
      const on = []; for (const T of types.values()) for (const b of T.lods[0]) { on.push(b); b.m.visible = true; b.g.instanceCount = 0; }
      renderer.compile(scene || G.scene, camera || G.camera); for (const b of on) b.m.visible = false;
    },
    setQuality() { const q = quality(); for (const T of types.values()) T.mats.setNormal(q.normalMaps !== false); },
    dispose() { for (const a of [...actors]) a.remove(); crowd.clearGibs(); if (G.scene) G.scene.remove(root); tex.dispose(); },
    stats() { let tris = 0, calls = 0; for (const T of types.values()) for (const L of T.lods) for (const b of L) if (b.n) { calls++; tris += b.n * b.g.index.count / 3; } return { actors: actors.length, gibs: gibs.length, calls, tris }; },
  };
  const typeKey = (id, o) => o && o.hi && CHAR_ASSETS.chars[id] && CHAR_ASSETS.chars[id].hi ? id + ':hi' : id;
  function put(T, lod, v, row) { const b = T.lods[lod][v]; if (b.n < b.cap) b.row.array[b.n++] = row; }
  return crowd;
}
