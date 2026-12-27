// Ersatzmodule für Tests ohne Browser: three-Auflösung, Figuren, Effekte, Kamera, Eingabe, Karte
import { registerHooks } from 'node:module';
const root = new URL('../', import.meta.url);
registerHooks({ resolve(s, c, n) {
  if (s === 'three') return { url: new URL('vendor/three.module.js', root).href, shortCircuit: true, format: 'module' };
  if (s.startsWith('three/addons/')) return { url: new URL('vendor/addons/' + s.slice(13), root).href, shortCircuit: true, format: 'module' };
  if (s.startsWith('file:') || s.startsWith('.') || s.startsWith('/')) { const r = n(s, c); if (r.url.startsWith(root.href) && r.url.endsWith('.js')) r.format = 'module'; return r; }
  return n(s, c);
} });
const { Vector3 } = await import('three');
const { createEvents } = await import('../src/core/events.js');
const { createHeadlessLevel, createCollision } = await import('../src/game/collision.js');
const { createNav } = await import('../src/game/nav.js');
const map = (await import('../data/maps/akw.js')).default;
export const { createSession } = await import('../src/game/session.js');
export { Vector3 };

const CLIPS = new Set('idle_z walk_z1 walk_z2 walk_z3 run_z1 run_z2 sprint_z crawl atk_z1 atk_z2 atk_z3 climb_out tear scream spit throw slam charge brute_walk brute_run stalk_run leap stagger idle_p walk_p walkback_p strafeL_p strafeR_p run_p sprint_p reload_rifle reload_pistol throw_p melee_p revive_p die_p pose_menu roll_p'.split(' '));
const bad = new Set();
export const problems = bad;
const chk = (v, w) => { const o = v && (v.x !== undefined ? v : v.pos); if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.z) || o.y !== undefined && !Number.isFinite(o.y)) bad.add('NaN/ungültig in ' + w); };

export function mockG(seed = 1) {
  const st = { actors: 0, alive: 0, fx: {}, maxActors: 0 };
  const mkActor = (id, o) => { st.actors++; st.maxActors = Math.max(st.maxActors, st.actors); const a = { id, pos: new Vector3(), yaw: 0, visible: true, opacity: 1, glow: null, flash: 0, wet: 0, inner: 0, burn: 0, ready: 1, gone: false, play(c, p) { if (c && !CLIPS.has(c)) bad.add('Clip fehlt: ' + c); if (p && p.speed !== undefined && !Number.isFinite(p.speed)) bad.add('Clip-Tempo NaN ' + c); }, time: () => 0, isDone: () => false, aim() {}, hold() {}, recoil() {}, flinch(x, z, s) { if (!Number.isFinite(x + z + s)) bad.add('flinch NaN'); }, detach(l) { return { pos: this.pos, dir: new Vector3(0, 1, 0) }; }, ragdoll(v) { chk(v, 'ragdoll'); }, boneWorld(n, out) { out.copy(this.pos); out.y = 1.2; if (n === 'shoulderL' || n === 'upperArmL') { out.x += Math.cos(this.yaw) * 0.5; out.z -= Math.sin(this.yaw) * 0.5; } if (n === 'shoulderR' || n === 'upperArmR') { out.x -= Math.cos(this.yaw) * 0.5; out.z += Math.sin(this.yaw) * 0.5; } return out; }, muzzleWorld(p, d) { p.set(this.pos.x + Math.sin(this.yaw) * 0.8, 1.25, this.pos.z + Math.cos(this.yaw) * 0.8); if (d) d.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }, customize() {}, remove() { if (!this.gone) { this.gone = true; st.actors--; } else bad.add('Figur doppelt entfernt'); } }; return a; };
  const fx = new Proxy({}, { get: (t, k) => k === 'then' ? undefined : (...a) => { st.fx[k] = (st.fx[k] || 0) + 1; if (k === 'proj') chk(a[1], 'fx.proj'); if (['blood', 'explosion', 'ring', 'fire', 'acid', 'dust', 'spark', 'tracer', 'impact', 'light', 'scorch', 'pickupGlow', 'zone', 'steam', 'smoke', 'flameJet'].includes(k)) chk(a[0], 'fx.' + k); return ['fire', 'acid', 'beam', 'pickupGlow', 'proj', 'zone', 'steam', 'smoke'].includes(k) ? (st.open = (st.open || 0) + 1, { pos: a[0] && a[0].clone ? a[0].clone() : a[1] && a[1].clone ? a[1].clone() : new Vector3(), set() {}, stop() { if (!this.s) { this.s = 1; st.open--; } } }) : undefined; } });
  const level = createHeadlessLevel(map), col = createCollision(level), nav = createNav(level, col);
  const input = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, aiming: false, fire: false, aimPoint: null, device: 'pad', P: new Set(), H: new Set(), pressed(n) { return this.P.has(n); }, held(n) { return this.H.has(n); }, reset() { this.moveX = this.moveZ = this.aimX = this.aimZ = 0; this.aiming = this.fire = false; this.P.clear(); this.H.clear(); } };
  const G = { events: createEvents(), camera: { position: new Vector3(0, 13, 10) }, quality: { corpses: 24 }, settings: { aimAssist: 0 }, input, level, col, nav, fx, crowd: { spawn: mkActor, clipInfo: () => ({ hit: 0.5 }) }, gfx: { cam: { follow() {}, shake(s) { if (!Number.isFinite(s)) bad.add('shake NaN'); }, kick(x, z, s) { if (!Number.isFinite(x + z + s)) bad.add('kick NaN'); } }, flashlight: { setPose() {} }, setLosOrigin() {} }, stat: st, time: 0, dt: 0 };
  G.maxAlive = 36; return G;
}
export { createBot } from './game-bot.mjs';
