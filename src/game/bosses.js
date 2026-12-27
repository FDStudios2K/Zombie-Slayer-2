// Bosse: Phasen, Schwachstellen, besondere Angriffe. Grundgerüst (Bewegung, Schaden) kommt aus enemies.js
import { CONFIG } from '../../data/config.js';
import { BOSSES, BOSS_ORDER, BOSS_RULES } from '../../data/bosses.js';
import { PARTS } from './enemies.js';
import { Vector3, clamp, angDiff, turnTo, deg, TAU } from './util.js';

const V = new Vector3(), D = new Vector3(), A = new Vector3(), B = new Vector3(), UP = new Vector3(0, 1, 0);
const fX = e => Math.sin(e.yaw), fZ = e => Math.cos(e.yaw);
const off = (e, id) => e.disabled && e.disabled[id];

// ---------- Boss-Angriffe (gleiche Haken wie in enemies.js) ----------
Object.assign(PARTS, {
  hook: {
    want: (S, e, q, d) => d >= q.p.min && d <= q.p.max && e.losOk,
    start(S, e, q) { q.ph = 0; q.got = false; S.enemySys.telegraph('hook', e, q.p.wind); e.strike('throw', q.p.wind); S.enemySys.sound(e, 'special'); },
    run(S, e, q, dt) {
      const p = S.player; e.moveMul = 0;
      if (q.ph === 0) { if (q.t < q.p.wind - 0.2) e.face(p.pos.x + p.vx * 0.2, p.pos.z + p.vz * 0.2, 6, dt); A.set(e.pos.x, 0.05, e.pos.z); B.set(e.pos.x + fX(e) * q.p.max, 0.05, e.pos.z + fZ(e) * q.p.max); warn(S, q); if (q.t >= q.p.wind) { warnOff(q); q.ph = 1; q.t = 0; q.len = 0; A.y = B.y = 1.2; q.beam = S.fx.beam(A, A, 'hook', '#8a8a88'); } return false; }
      if (q.ph === 1) { // Haken fliegt
        q.len += q.p.speed * dt; const wall = S.col.raycast(e.pos.x, e.pos.z, fX(e), fZ(e), q.len); const x = e.pos.x + fX(e) * q.len, z = e.pos.z + fZ(e) * q.len; setBeam(q, e, x, z);
        if (!p.down && p.iframes <= 0 && Math.hypot(p.pos.x - x, p.pos.z - z) < 0.95) { if (p.hurt(q.p.dmg * e.dmgK, { kind: 'projectile', x: e.pos.x, z: e.pos.z, enemy: e })) { q.ph = 2; q.t = 0; p.held = 1.2; p.holder = e; S.cam.shake(0.4); return false; } }
        if (wall || q.len > q.p.max) { q.ph = 3; q.t = 0; } return false;
      }
      if (q.ph === 2) { // heranziehen
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1; p.held = 0.2; if (d > e.r + 0.9 && q.t < 1.1) S.col.moveCircle(p.pos, p.r, dx / d * 13 * dt, dz / d * 13 * dt); else { p.held = 0; p.holder = null; p.slowT = 0.8; p.slowMul = 0.7; q.ph = 3; q.t = 0; for (const o of e.parts) if (o.p.t === 'melee') o.cd = 0.35; } setBeam(q, e, p.pos.x, p.pos.z); return false;
      }
      stopBeam(q); return q.t > 0.4;
    },
    end(S, e, q) { stopBeam(q); warnOff(q); if (S.player.holder === e) { S.player.holder = null; S.player.held = 0; } },
  },
  beam: {
    want: (S, e, q, d) => d <= q.p.range && e.losOk,
    start(S, e, q) { q.ph = 0; S.enemySys.telegraph('beam', e, q.p.wind); e.clip(q.p.clip || 'scream', { loop: false, speed: 1 / q.p.wind }); S.enemySys.sound(e, 'special'); q.yaw = e.yaw; },
    run(S, e, q, dt) {
      const p = S.player; e.moveMul = 0; const want = Math.atan2(p.pos.x - e.pos.x, p.pos.z - e.pos.z);
      if (q.ph === 0) { e.yaw = turnTo(e.yaw, want, 4 * dt * clamp(1.15 - q.t / q.p.wind, 0.15, 1)); ray(S, e, e.yaw, q.p.range); A.y = B.y = 0.06; warn(S, q); e.openT = Math.max(e.openT, 0.2); if (q.t >= q.p.wind) { warnOff(q); q.ph = 1; q.t = 0; ray(S, e, e.yaw, q.p.range); q.beam = S.fx.beam(A, B, 'kern', '#58b4ff'); if (q.p.twin) q.beam2 = S.fx.beam(A, B, 'kern', '#58b4ff'); S.cam.shake(0.5); } return false; }
      if (q.ph === 1) {
        e.openT = Math.max(e.openT, 0.2); e.yaw = turnTo(e.yaw, want, q.p.turn * dt); for (let k = 0; k < (q.p.twin ? 2 : 1); k++) { const y = e.yaw + k * Math.PI, end = ray(S, e, y, q.p.range), h = k ? q.beam2 : q.beam; if (h && h.set) h.set(A, B); const dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, t = dx * Math.sin(y) + dz * Math.cos(y), pr = Math.abs(dx * Math.cos(y) - dz * Math.sin(y)); if (t > 0 && t < end + 0.3 && pr < 0.62 && p.rolling <= 0) { p.hurt(q.p.dps * e.dmgK * dt, { kind: 'fire', enemy: e }); p.addRad(14 * dt); } }
        S.cam.shake(0.08); q.fx = (q.fx || 0) - dt; if (q.fx <= 0) { q.fx = 0.09; S.fx.spark(B, UP, 5); S.fx.light(B, '#58b4ff', 5, 6, 0.12); }
        if (q.t >= q.p.dur) { q.ph = 2; q.t = 0; stopBeam(q); e.openT = q.p.open || 2; e.clip('stagger', { loop: false, speed: 0.6 }); } return false;
      }
      return q.t > (q.p.open || 2) * 0.75; // erschöpft, Kern offen
    },
    end(S, e, q) { stopBeam(q); warnOff(q); },
  },
  wave: {
    want: (S, e, q, d) => d <= q.p.r * 0.8 && !S.player.down,
    start(S, e, q) { q.n = 0; q.next = q.p.wind; V.set(e.pos.x, 0, e.pos.z); S.fx.ring(V, 2.5, '#58b4ff', q.p.wind); S.enemySys.telegraph('wave', e, q.p.wind); e.strike('slam', q.p.wind); S.enemySys.sound(e, 'special'); },
    run(S, e, q) { e.moveMul = 0; if (q.n < (q.p.n || 1) && q.t >= q.next) { q.n++; q.next += 0.85; S.cam.shake(0.6); V.set(e.pos.x, 0, e.pos.z); S.fx.dust(V); S.bossSys.wave(e, e.pos.x, e.pos.z, q.p); if (q.n < (q.p.n || 1)) e.clip('slam', { loop: false, speed: 1.3 }); else e.openT = Math.max(e.openT, q.p.open || 0); } return q.n >= (q.p.n || 1) && q.t > q.next - 0.85 + 0.5; },
  },
  rain: {
    want: (S, e, q, d) => d < 24 && !off(e, 'rain'),
    start(S, e, q) { q.ph = 0; S.enemySys.telegraph('rain', e, 0.5); e.clipUp('scream', 1.4); S.enemySys.sound(e, 'special'); },
    run(S, e, q) {
      e.moveMul = 0.3; if (q.ph === 0 && q.t >= 0.45) { q.ph = 1; const P = q.p, p = S.player; for (let i = 0; i < P.n; i++) { const a = S.rng() * TAU, r = i === 0 ? 0 : Math.sqrt(S.rng()) * P.spread, x = p.pos.x + p.vx * 0.5 + Math.cos(a) * r, z = p.pos.z + p.vz * 0.5 + Math.sin(a) * r; S.after(i * 0.13, () => { if (S.ended) return; V.set(x, 0, z); S.fx.ring(V, P.r, P.kind === 'fire' ? '#ff7a28' : P.kind === 'rad' ? '#58b4ff' : '#a8d030', P.delay); S.after(P.delay, () => { if (S.ended) return; S.weapons.explode(x, z, P.r, 0, P.kind, 'e', null, { small: true, playerDmg: P.dmg * e.dmgK }); if (P.pool) S.weapons.hazard({ x, z, r: P.pool.r, time: P.pool.time, dps: P.pool.dps, kind: P.pool.kind || P.kind, owner: 'e' }); }); }); } }
      return q.t > 0.9;
    },
  },
  adds: { want: (S, e, q) => S.enemies.filter(o => o.type === q.p.type).length < (q.p.max || 10) && S.enemies.length < S.maxAlive, start(S, e, q) { S.enemySys.telegraph('call', e, 0.8); e.clipUp('scream', 1.2); }, run(S, e, q) { e.moveMul = 0.3; if (q.ph === 0 && q.t > 0.7) { q.ph = 1; PARTS.adds.fire(S, e, q.p); } return q.t > 1; }, fire(S, e, P) { if (P.type === 'z_kriecher') for (let i = 0; i < P.n; i++) { const a = e.yaw + Math.PI + (i - (P.n - 1) / 2) * 0.7; S.enemySys.spawn(P.type, { x: e.pos.x + Math.sin(a) * (e.r + 0.6), z: e.pos.z + Math.cos(a) * (e.r + 0.6), extra: true, born: true }); } else S.rounds.reinforce(P.type, P.n, true); } },
  blink: {
    want: (S, e, q, d) => d >= q.p.min && d <= q.p.max,
    start(S, e, q) { q.ph = 0; q.n = q.p.n || 1; S.enemySys.telegraph('blink', e, q.p.wind); S.enemySys.sound(e, 'special'); vanish(S, e); q.t = 0; mark(S, e, q); },
    run(S, e, q) {
      e.moveMul = 0; if (q.ph === 0 && q.t >= q.p.wind) { q.ph = 1; q.t = 0; e.pos.set(q.x, 0, q.z); e.hidden = false; e.actor.visible = true; e.air = false; e.yaw = Math.atan2(S.player.pos.x - q.x, S.player.pos.z - q.z); e.clip('slam', { loop: false, speed: 1.8 }); V.set(q.x, 0.8, q.z); S.fx.explosion(V, q.p.r, 'rad'); S.fx.light(V, '#58b4ff', 10, 9, 0.25); S.cam.shake(0.45); if (e.dist0() < q.p.r + 0.25) S.player.hurt(q.p.dmg * e.dmgK, { kind: 'explosion', x: q.x, z: q.z, enemy: e, knock: 7 }); return false; }
      if (q.ph === 1 && q.t > 0.42) { if (--q.n > 0) { vanish(S, e); q.ph = 0; q.t = q.p.wind * 0.15; mark(S, e, q); return false; } return q.t > 0.75; } return false;
    },
    end(S, e) { e.hidden = false; e.air = false; if (e.actor) e.actor.visible = true; },
  },
});
function vanish(S, e) { V.set(e.pos.x, 1, e.pos.z); S.fx.spark(V, UP, 16); S.fx.light(V, '#58b4ff', 6, 6, 0.2); e.hidden = true; e.air = true; e.actor.visible = false; }
function mark(S, e, q) { const p = S.player; let x = p.pos.x + p.vx * 0.45, z = p.pos.z + p.vz * 0.45; const dx = x - p.pos.x, dz = z - p.pos.z, l = Math.hypot(dx, dz); if (l > 0.1) { const w = S.col.raycast(p.pos.x, p.pos.z, dx / l, dz / l, l + 0.6, 0.5); if (w) { x = p.pos.x + dx / l * Math.max(0, w.t - 0.7); z = p.pos.z + dz / l * Math.max(0, w.t - 0.7); } } if (S.col.circleFree && !S.col.circleFree(x, z, 0.4)) { x = p.pos.x; z = p.pos.z; } q.x = x; q.z = z; V.set(x, 0, z); S.fx.ring(V, q.p.r, '#58b4ff', q.p.wind); }
// Warnlinie vor Haken und Strahl
function warn(S, q) { if (!q.tel) q.tel = S.fx.beam(A, B, 'laser', '#ff3a20'); else if (q.tel.set) q.tel.set(A, B); }
function warnOff(q) { if (q.tel) { q.tel.stop && q.tel.stop(); q.tel = null; } }
function setBeam(q, e, x, z) { A.set(e.pos.x + fX(e) * e.r, 1.3, e.pos.z + fZ(e) * e.r); B.set(x, 1.1, z); if (q.beam && q.beam.set) q.beam.set(A, B); }
function stopBeam(q) { if (q.beam) { q.beam.stop && q.beam.stop(); q.beam = null; } if (q.beam2) { q.beam2.stop && q.beam2.stop(); q.beam2 = null; } }
function ray(S, e, yaw, range) { const dx = Math.sin(yaw), dz = Math.cos(yaw), w = S.col.raycast(e.pos.x, e.pos.z, dx, dz, range), end = w ? w.t : range; A.set(e.pos.x + dx * e.r * 0.8, 1.35, e.pos.z + dz * e.r * 0.8); B.set(e.pos.x + dx * end, 1.2, e.pos.z + dz * end); return end; }

export function createBosses(S) {
  const Y = { waves: [], emp: 0 }, rng = S.rng;
  const evB = { boss: null, pos: null, name: '', phase: 0 };

  Y.pick = round => BOSS_ORDER[(Math.floor(round / BOSS_RULES.every) - 1 + BOSS_ORDER.length * 10) % BOSS_ORDER.length];
  Y.spawn = (id, o = {}) => {
    const def = BOSSES[id]; if (!def) return null; const at = o.at || S.rounds.pickSpawn(true, 11);
    const e = S.enemySys.spawn(id, { ...(at ? { x: (at.inside || at.pos).x, z: (at.inside || at.pos).z, rise: true } : { x: S.player.pos.x + 8, z: S.player.pos.z, rise: true }), extra: true, hpMul: o.hpMul || 1 }); if (!e) return null;
    const cyc = Math.floor((Math.floor(S.round / BOSS_RULES.every) - 1) / BOSS_ORDER.length); if (cyc > 0) { e.maxHp *= Math.pow(BOSS_RULES.cycleHp, cyc); e.hp = e.maxHp; }
    e.boss = { id, name: def.name, e, get hp() { return Math.max(0, Math.round(e.hp)); }, get maxHp() { return Math.round(e.maxHp); }, pos: e.pos, bossId: id, phase: 1, phases: def.phases.length, speed: 1, weak: (def.weak || []).map(w => ({ id: w.id, name: w.name, def: w, max: e.maxHp * w.hp, maxHp: e.maxHp * w.hp || 1, hp: e.maxHp * w.hp || 1, broken: false })), def, dmgAcc: 0 };
    S.enemySys.setParts(e, [...(def.base || []), ...def.phases[0].parts]); e.solid = true; e.actCd = 1.2;
    S.bosses.push(e.boss); S.boss = S.bosses[0]; evB.boss = e.boss; evB.pos = e.pos; evB.name = def.name; S.emit('bossSpawn', evB); S.cam.shake(0.8); V.set(e.pos.x, 0, e.pos.z); S.fx.explosion(V, 3, 'dust'); S.fx.ring(V, 4, '#ff4028', 1.5);
    return e;
  };

  // Schaden am Boss: Schwachstellen und Obergrenze je Treffer
  Y.damage = (e, dmg, o) => {
    const b = e.boss; o.weak = null; const max = e.maxHp * BOSS_RULES.dmgCap;
    if (o.src === 'bullet' || o.src === 'melee' || o.src === 'rad' || o.src === 'shock' || o.src === 'fire') for (const w of b.weak) {
      if (w.broken) continue; const W = w.def; if (W.open === 'attack' && e.openT <= 0) continue; const f = o.dx * fX(e) + o.dz * fZ(e); if (W.back && f < 0.25 || W.front && f > -0.15) continue;
      if (!W.back && !W.front) { e.actor.boneWorld(W.bone, V); const t = o.bounce ? 1 : Math.abs((V.x - o.x) * o.dz - (V.z - o.z) * o.dx); if (!(o.src === 'melee') && !(t < W.r) && Number.isFinite(t)) continue; if (o.src === 'fire' || o.bounce) continue; }
      dmg *= W.mul / (W.open === 'attack' && e.def.base.find(p => p.t === 'resist') ? (e.def.base.find(p => p.t === 'resist').bullet || 1) : 1); o.weak = w; o.metal = false; dmg = Math.min(dmg, max * 1.6);
      if (w.max > 0) { w.hp -= dmg; if (w.hp <= 0) breakWeak(e, w); } return dmg;
    }
    return Math.min(dmg, o.src === 'fire' || o.src === 'rad' ? max * 0.4 : max);
  };
  function breakWeak(e, w) {
    w.broken = true; w.hp = 0; const B1 = w.def.onBreak || {}; e.actor.boneWorld(w.def.bone, V); if (!Number.isFinite(V.x)) V.set(e.pos.x, 1.5, e.pos.z); S.fx.gib(V, UP, 12); S.fx.blood(V, UP, 1.6); S.emit('weakBreak', { name: w.name, pos: e.pos }); S.msg(w.name + ' zerstört', '', 'good'); S.hitstop(CONFIG.feel.hitstopBoss); S.cam.shake(0.6);
    if (B1.boom) S.weapons.explode(e.pos.x, e.pos.z, B1.boom.r, 0, B1.boom.kind || 'frag', 'e', null, { playerDmg: B1.boom.dmg }); if (B1.limb) S.enemySys.sever(e, B1.limb, { dx: 0, dz: 1 }); if (B1.dmgMul) e.dmg *= B1.dmgMul; if (B1.hpLoss) e.hp = Math.max(1, e.hp - e.maxHp * B1.hpLoss); if (B1.disable) { e.disabled = e.disabled || {}; if (B1.disable !== 'rain' || e.boss.weak.every(x => x.broken)) e.disabled[B1.disable] = true; if (e.act && e.disabled[e.act.p.t]) S.enemySys.cancel(e); } if (B1.stun) S.enemySys.stun(e, B1.stun, 'boss', true);
  }

  // Phasenwechsel-Effekte
  const ENTER = {
    scream: (e, P) => PARTS.scream.fire(S, e, P), adds: (e, P) => PARTS.adds.fire(S, e, P),
    emp: (e, P) => { if (!S.power) return; Y.emp = P.time; S.lev.setPower(0); S.emit('emp', { on: true }); if (S.G.gfx && S.G.gfx.lights && S.G.gfx.lights.malfunction) S.G.gfx.lights.malfunction(P.time); S.msg('Stromausfall', '', 'warn'); },
    clones: (e, P) => { for (let i = 0; i < P.n; i++) { const a = i / P.n * TAU; const c = S.enemySys.spawn('m_langer', { x: e.pos.x + Math.cos(a) * 2, z: e.pos.z + Math.sin(a) * 2, extra: true, clone: true, life: P.time, hpMul: P.hp * e.def.hp / 4.2, dmgMul: 0.55, scale: 1.4 }); if (c) c.actor.glow = '#2f7ad0'; } },
    gas: (e, P) => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; S.weapons.hazard({ x: e.pos.x + Math.cos(a) * 4.5, z: e.pos.z + Math.sin(a) * 4.5, r: 2.6, time: P.time, kind: 'gas', dps: P.dps, owner: 'e' }); } },
  };

  // Ringwelle über den Boden. Ausrollen, Abstand oder Deckung hilft.
  Y.wave = (e, x, z, P) => { Y.waves.push({ e, x, z, r: 1, max: P.r, v: P.speed, dmg: P.dmg * e.dmgK, hit: false, fx: 0 }); };

  Y.update = dt => {
    if (Y.emp > 0) { Y.emp -= dt; if (Y.emp <= 0 && S.power) { S.lev.setPower(1); S.emit('emp', { on: false }); } }
    for (let i = Y.waves.length - 1; i >= 0; i--) {
      const w = Y.waves[i], p = S.player; w.r += w.v * dt; w.fx -= dt; if (w.fx <= 0) { w.fx = 0.07; V.set(w.x, 0, w.z); S.fx.ring(V, w.r, '#7ac4ff', 0.16, 'wave'); for (let k = 0; k < 3; k++) { const a = rng() * TAU; V.set(w.x + Math.cos(a) * w.r, 0, w.z + Math.sin(a) * w.r); S.fx.dust(V); } }
      const d = Math.hypot(p.pos.x - w.x, p.pos.z - w.z); if (!w.hit && Math.abs(d - w.r) < 0.45) { w.hit = true; if (p.rolling <= 0 && S.col.los(w.x, w.z, p.pos.x, p.pos.z, 0.8)) p.hurt(w.dmg * clamp(1.15 - 0.4 * d / w.max, 0.5, 1), { kind: 'explosion', x: w.x, z: w.z, enemy: w.e, knock: 8 }); }
      if (w.r >= w.max) Y.waves.splice(i, 1);
    }
    for (let i = 0; i < S.bosses.length; i++) {
      const b = S.bosses[i], e = b.e; if (!e.alive) continue; const f = e.hp / e.maxHp, L = b.def.phases; let ph = 0; for (let k = 0; k < L.length; k++) if (f <= L[k].at) ph = k;
      if (ph + 1 > b.phase) { b.phase = ph + 1; b.speed = L[ph].speed || 1; S.enemySys.setParts(e, [...(b.def.base || []), ...L[ph].parts]); S.enemySys.stun(e, 1.0, 'boss', true); e.invulnT = 0.6; evB.boss = b; evB.pos = e.pos; evB.name = b.name; evB.phase = b.phase; S.emit('bossPhase', evB); S.cam.shake(0.6); for (const x of L[ph].enter || []) if (ENTER[x.t]) ENTER[x.t](e, x); }
      if (e.actor && b.def.weak && b.def.weak.some(w => w.open === 'attack')) e.actor.glow = e.openT > 0 ? '#58c4ff' : b.def.glow;
    }
  };
  Y.died = (e, o) => {
    const b = e.boss, i = S.bosses.indexOf(b); if (i >= 0) S.bosses.splice(i, 1); S.boss = S.bosses[0] || null; if (e.clone) return; S.bossKills++; if (Y.emp > 0) Y.emp = 0.01;
    evB.boss = b; evB.pos = e.pos; evB.name = b.name; S.emit('bossDead', evB); S.slowmo(CONFIG.feel.bossDeathSlow, CONFIG.feel.bossDeathTime); S.cam.shake(1); V.set(e.pos.x, 1.2, e.pos.z); S.fx.gib(V, UP, 24); S.fx.explosion(V, 3, 'dust');
    const L = b.def.loot || {}; for (let k = 0; k < (L.n || 1); k++) { const a = k / (L.n || 1) * TAU + 0.5; S.loot.drop(S.loot.roll({ min: L.min, luck: 0.5 }), 1, e.pos.x + Math.cos(a) * 1.3, e.pos.z + Math.sin(a) * 1.3); } if (L.sure) S.loot.drop(S.loot.roll({ only: L.sure }), 1, e.pos.x, e.pos.z + 1.6);
    S.powerups.drop('munition', e.pos.x, e.pos.z);
  };
  Y.dispose = () => { S.bosses.length = 0; S.boss = null; Y.waves.length = 0; };
  return Y;
}
