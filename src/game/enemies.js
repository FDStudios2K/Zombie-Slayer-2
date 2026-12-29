// Gegner: Horden-KI, Bausteine (parts), Schaden, Zerstückelung, Status-Effekte, Leichen
import { CONFIG, THREAT } from '../../data/config.js';
import { ENEMIES } from '../../data/enemies.js';
import { BOSSES } from '../../data/bosses.js';
import { ROUNDS } from '../../data/rounds.js';
import { Vector3, clamp, angDiff, turnTo, deg, createHash, TAU } from './util.js';

const V = new Vector3(), D = new Vector3(), V2 = new Vector3(), UP = new Vector3(0, 1, 0);
const fwdX = e => Math.sin(e.yaw), fwdZ = e => Math.cos(e.yaw);
const ang = (e, x, z) => Math.abs(angDiff(e.yaw, Math.atan2(x - e.pos.x, z - e.pos.z)));

// ============================================================================
// BAUSTEINE. Neuer Baustein: hier eintragen, dann in data/enemies.js als {t:'name',...} nutzen.
// q = Laufzeitdaten {p: Werte aus data, cd, t, ph}. Alle Haken sind optional:
//  init(S,e,q) | want(S,e,q,d) -> Angriff beginnen? | start | run(S,e,q,dt) -> fertig? | end
//  tick(S,e,q,dt) immer | damage(S,e,q,dmg,o) -> neuer Schaden | death(S,e,q,o) -> true = stirbt doch nicht
// ============================================================================
export const PARTS = {
  melee: {
    want: (S, e, q, d) => d <= q.p.range + 0.1 && d >= (q.p.min || 0) && (d < 1.1 || e.losOk) && (q.p.arc >= 300 || ang(e, S.player.pos.x, S.player.pos.z) < 1.2) && (!q.p.bash || S.rng() < 0.5 || (q.cd = 1.5, false)),
    start(S, e, q) {
      const c = S.rng.pick(q.p.clips || ['atk_z1']); q.hits = 0; q.next = q.p.wind; e.strike(c, q.p.wind, true);
      if (q.p.ring) { S.fx.ring(e.ahead(0.9), q.p.range * 0.7, '#ff5a30', q.p.wind); S.enemySys.telegraph('melee', e, q.p.wind); }
      S.enemySys.sound(e, 'attack');
    },
    run(S, e, q, dt) {
      const p = S.player, d = e.dist; e.moveMul = d > q.p.range * 0.7 ? (q.p.combo || q.p.bash ? 0.75 : 0.62) : 0.05; if (q.t < q.p.wind * 0.8 || q.p.combo) e.face(p.pos.x, p.pos.z, q.p.combo ? 3 : 7, dt);
      if (q.t >= q.next && q.hits < (q.p.combo || 1)) {
        q.hits++; q.last = S.time; q.endT = q.t + 0.34; q.next += q.p.gap || 99; if (q.p.combo && q.hits < q.p.combo) e.clipUp(S.rng.pick(q.p.clips), 1.9);
        if (d <= q.p.range + 0.3 && (d < 1.3 || e.losOk) && (q.p.arc >= 300 || ang(e, p.pos.x, p.pos.z) < q.p.arc * deg / 2 + 0.25)) p.hurt(e.dmg * q.p.dmg * e.armMul, { kind: 'melee', x: e.pos.x, z: e.pos.z, enemy: e, knock: q.p.knock || 1.2, ignite: e.ignite });
        if (q.p.ring) S.cam.shake(0.1);
      }
      return q.hits >= (q.p.combo || 1) && q.t > q.endT;
    },
  },
  leap: {
    want: (S, e, q, d) => d >= q.p.min && d <= q.p.max && e.losOk,
    start(S, e, q) {
      const p = S.player; q.ph = 0; q.tx = p.pos.x + p.vx * 0.32; q.tz = p.pos.z + p.vz * 0.32; const dx = q.tx - e.pos.x, dz = q.tz - e.pos.z, l = Math.hypot(dx, dz) || 1, w = S.col.raycast(e.pos.x, e.pos.z, dx / l, dz / l, l);
      if (w) { const k = Math.max(0.5, w.t - e.r - 0.2) / l; q.tx = e.pos.x + dx * k; q.tz = e.pos.z + dz * k; } q.sx = e.pos.x; q.sz = e.pos.z;
      V.set(q.tx, 0, q.tz); S.fx.ring(V, q.p.r, '#ff4a28', q.p.wind + q.p.dur); S.enemySys.telegraph('leap', e, q.p.wind); e.strike('leap', q.p.wind); S.enemySys.sound(e, 'special');
    },
    run(S, e, q, dt) {
      e.moveMul = 0; if (q.ph === 0) { e.face(q.tx, q.tz, 10, dt); q.sx = e.pos.x; q.sz = e.pos.z; if (q.t >= q.p.wind) { q.ph = 1; q.t = 0; e.air = true; } return false; }
      if (q.ph === 1) { const k = clamp(q.t / q.p.dur, 0, 1); e.pos.x = q.sx + (q.tx - q.sx) * k; e.pos.z = q.sz + (q.tz - q.sz) * k; e.y = Math.sin(k * Math.PI) * 1.5; if (k >= 1) { q.ph = 2; q.t = 0; e.y = 0; e.air = false; V.set(e.pos.x, 0, e.pos.z); S.fx.dust(V); S.cam.shake(e.boss ? 0.5 : 0.25); S.col.moveCircle(e.pos, e.cr, 0, 0); if (e.dist0() < q.p.r + 0.3) S.player.hurt(q.p.dmg * e.dmgK, { kind: 'melee', x: e.pos.x, z: e.pos.z, enemy: e, knock: 5 }); } return false; }
      return q.t > 0.55;
    },
    end(S, e) { e.air = false; e.y = 0; },
  },
  charge: {
    want: (S, e, q, d) => d >= q.p.min && d <= q.p.max && e.losOk && S.col.raycast(e.pos.x, e.pos.z, (S.player.pos.x - e.pos.x) / d, (S.player.pos.z - e.pos.z) / d, d, 0.5) === null,
    start(S, e, q) { q.ph = 0; q.hit = false; q.n = q.p.chain || 1; lineRings(S, e, q); S.enemySys.telegraph('charge', e, q.p.wind); e.clip('scream', { loop: false, speed: 1.4 }); S.enemySys.sound(e, 'special'); },
    run(S, e, q, dt) {
      const p = S.player;
      if (q.ph === 0) { e.moveMul = 0; if (q.t < q.p.wind - 0.18) e.face(p.pos.x + p.vx * 0.25, p.pos.z + p.vz * 0.25, 6, dt); if (q.t >= q.p.wind) { q.ph = 1; q.t = 0; e.clip('charge', { speed: 1.2 }); } return false; }
      if (q.ph === 1) {
        e.moveMul = 0; const want = Math.atan2(p.pos.x - e.pos.x, p.pos.z - e.pos.z); if (Math.abs(angDiff(e.yaw, want)) < 0.7) e.yaw = turnTo(e.yaw, want, 0.7 * dt);
        const st = q.p.speed * dt * e.slow, ox = e.pos.x, oz = e.pos.z; S.col.moveCircle(e.pos, e.cr, fwdX(e) * st, fwdZ(e) * st); e.vx = fwdX(e) * q.p.speed; e.vz = fwdZ(e) * q.p.speed;
        const adv = (e.pos.x - ox) * fwdX(e) + (e.pos.z - oz) * fwdZ(e);
        if (!q.hit && e.dist0() < e.r + p.r + 0.35 && ang(e, p.pos.x, p.pos.z) < 1.3 && !p.iframes) {
          q.hit = true; if (p.hurt(q.p.dmg * e.dmgK, { kind: 'melee', x: e.pos.x, z: e.pos.z, enemy: e, knock: q.p.grab ? 0 : 10 }) && q.p.grab && !p.down && !p.dead) { q.ph = 3; q.t = 0; p.held = 0.75; p.holder = e; e.clipUp('atk_z3', 0.8); S.cam.shake(0.4); return false; }
        }
        S.enemySys.shove(e, 7);
        if (dt > 0 && adv < st * 0.35) { q.ph = 2; q.t = 0; q.wall = 1.5; e.stunT = 0; e.openT = Math.max(e.openT, q.p.open || 1.5); V.set(e.pos.x + fwdX(e) * e.r, 1, e.pos.z + fwdZ(e) * e.r); S.fx.dust(V); S.fx.impact(V, UP, 'concrete', 1.4); S.cam.shake(0.45); e.clip('stagger', { loop: false }); S.enemySys.sound(e, 'pain'); return false; }
        if (q.t >= q.p.dur || q.hit && q.t > 0.25) { if (--q.n > 0 && !q.hit) { q.ph = 0; q.t = q.p.wind * 0.35; lineRings(S, e, q); } else { q.ph = 2; q.t = 0; q.wall = 0.45; } } return false;
      }
      if (q.ph === 3) { // Gepackt: Spieler wird hochgehalten und geworfen
        e.moveMul = 0; const a = e.ahead(e.r + 0.5); S.col.moveCircle(p.pos, p.r, a.x - p.pos.x, a.z - p.pos.z); if (q.t >= 0.75) { p.held = 0; p.holder = null; S.col.moveCircle(p.pos, p.r, 0, 0); p.lastHit = -9; p.hurt((q.p.throwDmg || 20) * e.dmgK, { kind: 'melee', x: e.pos.x, z: e.pos.z, enemy: e, knock: 17, grab: true }); p.grace = Math.max(p.grace, 0.55); q.ph = 2; q.t = 0; q.wall = 0.9; } return false;
      }
      e.moveMul = 0; return q.t > (q.wall || 0.4);
    },
    end(S, e) { if (S.player.holder === e) { S.player.holder = null; S.player.held = 0; } },
  },
  shoot: {
    want: (S, e, q, d) => d >= q.p.min && d <= q.p.max && e.losOk && !S.player.down,
    start(S, e, q) {
      const p = S.player; q.ph = 0; q.aim = 0; if (q.p.lob) { const t = e.dist / q.p.speed; q.tx = p.pos.x + p.vx * t * 0.55; q.tz = p.pos.z + p.vz * t * 0.55; V.set(q.tx, 0, q.tz); S.fx.ring(V, Math.max(0.7, q.p.r), q.p.proj === 'acid' ? '#a8d030' : '#ff5a30', q.p.wind + t); }
      S.enemySys.telegraph('shoot', e, q.p.wind); e.strike(q.p.clip || 'throw', q.p.wind, true); S.enemySys.sound(e, 'special');
    },
    run(S, e, q, dt) {
      const p = S.player; e.moveMul = q.p.back ? 0.8 : 0.12; if (!q.p.back && q.ph === 0) e.face(p.pos.x, p.pos.z, 7, dt);
      if (q.ph === 0 && q.t >= q.p.wind) {
        q.ph = 1; const n = q.p.n || 1, y = e.h * 0.75; let tx = q.tx, tz = q.tz;
        if (!q.p.lob) { const t = e.dist / q.p.speed; tx = p.pos.x + p.vx * t * 0.5; tz = p.pos.z + p.vz * t * 0.5; }
        const dx = tx - e.pos.x, dz = tz - e.pos.z, L = Math.max(0.5, Math.hypot(dx, dz)), a0 = Math.atan2(dx, dz);
        for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * (q.p.spread || 0) * deg, t = L / q.p.speed; S.weapons.launch({ kind: q.p.proj, x: e.pos.x + Math.sin(a) * e.r, y, z: e.pos.z + Math.cos(a) * e.r, dx: Math.sin(a), dz: Math.cos(a), speed: q.p.speed, vy: q.p.lob ? 9.8 * t / 2 - y / t : undefined, lob: q.p.lob, r: q.p.r, dmg: q.p.dmg * e.dmgK, owner: 'e', enemy: e, pool: q.p.pool, splash: q.p.splash, life: q.p.lob ? 4 : q.p.max / q.p.speed + 0.3 }); }
      }
      return q.t > q.p.wind + 0.35;
    },
  },
  slam: {
    want: (S, e, q, d) => d <= q.p.range,
    start(S, e, q) { q.ph = 0; const a = e.ahead(e.r * 0.6); q.x = a.x; q.z = a.z; V.set(q.x, 0, q.z); S.fx.ring(V, q.p.r, '#ff4a28', q.p.wind); S.enemySys.telegraph('slam', e, q.p.wind); e.strike('slam', q.p.wind); S.enemySys.sound(e, 'special'); },
    run(S, e, q) {
      e.moveMul = 0;
      if (q.ph === 0 && q.t >= q.p.wind) {
        q.ph = 1; V.set(q.x, 0, q.z); S.fx.dust(V); S.fx.explosion(V, q.p.r, 'dust'); S.cam.shake(0.65); const p = S.player, d = Math.hypot(p.pos.x - q.x, p.pos.z - q.z);
        if (d < q.p.r + 0.2) p.hurt(q.p.dmg * e.dmgK * (1 - 0.35 * d / q.p.r), { kind: 'explosion', x: q.x, z: q.z, enemy: e, knock: 9 }); S.enemySys.pulse(q.x, q.z, q.p.r, 5, 0, null, 0, null, e);
        if (q.p.wave && S.bossSys) S.bossSys.wave(e, q.x, q.z, { r: 11, speed: 9, dmg: 30 }); e.openT = Math.max(e.openT, q.p.open || 0);
      }
      return q.t > q.p.wind + 0.6;
    },
  },
  flame: {
    want: (S, e, q, d) => d <= q.p.range * 0.9 && e.losOk && !(e.disabled && e.disabled.flame),
    start(S, e, q) { q.ph = 0; q.fx = 0; q.dir = S.rng() < 0.5 ? -1 : 1; if (q.p.arc >= 300) { V.set(e.pos.x, 0, e.pos.z); S.fx.ring(V, q.p.range, '#ff7a28', q.p.wind); } S.enemySys.telegraph('flame', e, q.p.wind); e.strike(q.p.clip || 'spit', q.p.wind, true); S.enemySys.sound(e, 'special'); },
    run(S, e, q, dt) {
      const p = S.player; e.moveMul = q.ph ? 0.35 : 0.2; if (q.ph === 0) { e.face(p.pos.x, p.pos.z, 5, dt); if (q.t >= q.p.wind) { q.ph = 1; q.t = 0; } return false; }
      e.face(p.pos.x, p.pos.z, q.p.sweep ? 1.9 : 1.35, dt); const full = q.p.arc >= 300, d = e.dist0();
      if (d < q.p.range + 0.2 && (full || ang(e, p.pos.x, p.pos.z) < q.p.arc * deg / 2 + 0.08) && S.col.los(e.pos.x, e.pos.z, p.pos.x, p.pos.z) && p.rolling <= 0) { p.hurt(q.p.dps * e.dmgK * dt, { kind: 'fire', enemy: e }); p.burnT = Math.max(p.burnT, 1.2); p.burnDps = 8; }
      q.fx -= dt; if (q.fx <= 0) { q.fx = 0.055; const a = full ? S.rng() * TAU : e.yaw + (S.rng() - 0.5) * q.p.arc * deg * 0.7; V.set(e.pos.x + Math.sin(a) * e.r, e.h * 0.62, e.pos.z + Math.cos(a) * e.r); D.set(Math.sin(a), 0, Math.cos(a)); S.fx.flame(V, D, q.p.range); if (q.p.ground && S.rng() < 0.16) { const r = 2 + S.rng() * (q.p.range - 2); S.weapons.hazard({ x: e.pos.x + Math.sin(a) * r, z: e.pos.z + Math.cos(a) * r, r: 1.2, time: 3.5, kind: 'fire', dps: 16, owner: 'e' }); } }
      return q.t > q.p.dur;
    },
  },
  scream: {
    want: (S, e, q, d) => d <= q.p.r * 0.95 && !S.player.down,
    start(S, e, q) { q.ph = 0; V.set(e.pos.x, 0, e.pos.z); S.fx.ring(V, q.p.r, '#d8d0c0', q.p.wind || 0.8); S.enemySys.telegraph('scream', e, q.p.wind || 0.8); e.strike('scream', q.p.wind || 0.8); S.enemySys.sound(e, 'special'); },
    run(S, e, q) { e.moveMul = 0; const w = q.p.wind || 0.8; if (q.ph === 0 && q.t >= w) { q.ph = 1; PARTS.scream.fire(S, e, q.p); } return q.t > w + 0.5; },
    fire(S, e, P) { V.set(e.pos.x, 0, e.pos.z); S.fx.ring(V, P.r * 1.2, '#ffffff', 0.35); S.cam.shake(0.6); if (e.dist0() < P.r && S.col.los(e.pos.x, e.pos.z, S.player.pos.x, S.player.pos.z)) S.player.stun(P.stun, 0.45); if (P.rage) for (const o of S.enemies) if (o.alive && !o.boss && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < P.r * 1.7) { o.rageT = P.rage; } S.emit('enemySound', { enemy: e, kind: 'scream', pos: e.pos }); },
  },
  call: {
    want: (S, e, q, d) => d < 20 && S.enemies.length < Math.min(S.maxAlive, 999) && S.enemySys.near(e.pos.x, e.pos.z, 12) < (q.p.max || 14),
    start(S, e, q) { q.ph = 0; S.enemySys.telegraph('call', e, q.p.wind); e.clipUp('scream', 1.6 / q.p.wind); S.enemySys.sound(e, 'special'); },
    run(S, e, q) { e.moveMul = 0.2; if (q.ph === 0 && q.t >= q.p.wind) { q.ph = 1; S.rounds.reinforce(q.p.type, q.p.n); V.set(e.pos.x, 0, e.pos.z); S.fx.ring(V, 6, '#ffb040', 0.5); } return q.t > q.p.wind + 0.3; },
  },

  // ---------- Eigenschaften ----------
  armor: {
    init(S, e, q) { q.body = e.maxHp * (q.p.body || 0); q.head = e.maxHp * (q.p.head || 0); e.helmet = q.head > 0; e.vest = q.body > 0; },
    damage(S, e, q, dmg, o) {
      if (o.src === 'fire' || o.src === 'nuke' || o.src === 'rad') return dmg;
      if (o.head && q.head > 0) { q.head -= dmg; o.head = false; o.metal = true; if (q.head <= 0) { e.helmet = false; V.set(e.pos.x, e.h, e.pos.z); S.fx.spark(V, UP, 14); S.emit('armorBreak', { pos: e.pos, what: 'helmet' }); S.enemySys.stun(e, 0.5); if (e.actor.detach) e.actor.setGear && e.actor.setGear('helmet', false); } return dmg * 0.25; }
      if (!o.head && q.body > 0) { q.body -= dmg * (o.src === 'explosion' ? 1.6 : 1); o.metal = true; if (q.body <= 0) { e.vest = false; V.set(e.pos.x, 1.2, e.pos.z); S.fx.spark(V, UP, 18); S.emit('armorBreak', { pos: e.pos, what: 'vest' }); S.enemySys.stun(e, 0.7); } return dmg * (1 - q.p.reduce); }
      return dmg;
    },
  },
  block: { damage(S, e, q, dmg, o) { if (o.src !== 'bullet' || e.stunT > 0 || e.frozenT > 0) return dmg; const a = Math.abs(angDiff(e.yaw, Math.atan2(-o.dx, -o.dz))); if (a > q.p.arc * deg / 2) return dmg; o.metal = true; o.head = false; o.blocked = true; return dmg * (1 - q.p.reduce); } },
  resist: { damage(S, e, q, dmg, o) { const k = o.src === 'radblast' ? 'rad' : o.src, f = q.p[k]; return f === undefined ? dmg : dmg * f; }, init(S, e, q) { if (q.p.fire === 0) e.fireproof = true; } },
  aura: { tick(S, e, q, dt) { const p = S.player; if (p.down || e.dist > q.p.r) return; if (q.p.kind === 'rad') { p.addRad(q.p.dps * dt); } else p.hurt(q.p.dps * dt, { kind: q.p.kind }); } },
  cloud: { death(S, e, q) { S.weapons.hazard({ x: e.pos.x, z: e.pos.z, r: q.p.r, time: q.p.time, dps: q.p.dps, kind: q.p.kind, owner: 'e' }); } },
  burst: { death(S, e, q) { const x = e.pos.x, z = e.pos.z, P = q.p; V.set(x, 0, z); S.fx.ring(V, P.r, '#a8d030', P.delay); S.after(P.delay, () => { if (S.ended) return; S.weapons.explode(x, z, P.r, S.rounds.hp(S.round) * 0.8, P.kind, 'e', null, { playerDmg: P.dmg }); if (P.pool) S.weapons.hazard({ x, z, r: P.pool.r, time: P.pool.time, dps: P.pool.dps, kind: P.kind, owner: 'e' }); }); } },
  brood: { death(S, e, q) { const x = e.pos.x, z = e.pos.z, n = q.p.n, t = q.p.type; S.after(0.35, () => { if (S.ended) return; V.set(x, 0.5, z); S.fx.gib(V, UP, 10); for (let i = 0; i < n; i++) { const a = i / n * TAU; S.enemySys.spawn(t, { x: x + Math.cos(a) * 0.8, z: z + Math.sin(a) * 0.8, extra: true, born: true }); } }); } },
  tank: {
    init(S, e, q) { q.hp = e.maxHp * q.p.hp; },
    damage(S, e, q, dmg, o) { if (q.hp <= 0 || o.src === 'fire' && !o.byPlayer) return dmg; const behind = o.dx * fwdX(e) + o.dz * fwdZ(e) > 0.35; if (o.src === 'bullet' && behind || o.src === 'explosion') { q.hp -= dmg; o.metal = true; if (q.hp <= 0) { V.set(e.pos.x, 1.3, e.pos.z); S.fx.spark(V, UP, 12); const x = () => e.pos.x; S.after(0.35, () => { const a = e.pos.x, b = e.pos.z; if (e.alive && e.id === q.id) S.enemySys.kill(e, { src: 'explosion', byPlayer: true, dx: 0, dz: 1, gib: true, w: o.w }); S.weapons.explode(a, b, q.p.r, S.rounds.hp(S.round) * 2.2, q.p.kind === 'fire' ? 'fire' : 'frag', 'p', null, { playerDmg: q.p.dmg, noPoints: false }); }); q.id = e.id; } } return dmg; },
  },
  buff: { tick(S, e, q, dt) { q.t2 = (q.t2 || 0) - dt; if (q.t2 > 0) return; q.t2 = 0.5; for (const o of S.enemies) if (o !== e && o.alive && !o.boss && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < q.p.r) { o.buffT = 0.8; o.buffK = q.p.speed; } } },
  heal: { tick(S, e, q, dt) { q.t2 = (q.t2 || 0) - dt; if (q.t2 > 0) return; q.t2 = 0.5; for (const o of S.enemies) if (o !== e && o.alive && o.hp < o.maxHp && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < q.p.r) o.hp = Math.min(o.maxHp, o.hp + o.maxHp * q.p.hps * 0.5 * (o.boss ? 0.05 : 1)); } },
  dodge: { tick(S, e, q, dt) { q.c = (q.c || 0) - dt; if (q.c > 0 || e.state !== 'chase' || !e.losOk || e.dist > 13 || e.dist < 2.2 || !S.player.aiming) return; const p = S.player, a = Math.abs(angDiff(p.aimYaw, Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z))); if (a > 0.13) return; q.c = q.p.cd * (0.7 + S.rng() * 0.6); if (S.rng() > q.p.chance) return; const s = S.rng() < 0.5 ? 1 : -1; e.kx += p.aimDir.z * s * q.p.speed; e.kz -= p.aimDir.x * s * q.p.speed; } },
  twitch: { tick(S, e, q, dt) { q.c = (q.c || S.rng()) - dt; if (q.c <= 0) { q.on = !q.on; q.c = q.on ? 0.3 + S.rng() * 0.35 : q.p.every * (0.4 + S.rng() * 0.8); } e.twitch = q.on ? q.p.burst : 0.85; } },
  blind: { init(S, e, q) { e.blind = q; q.tx = e.pos.x; q.tz = e.pos.z; q.until = 0; } },
  noHead: { init(S, e) { e.noHead = true; } },
  lives: { init(S, e, q) { q.n = q.p.n; }, death(S, e, q, o) { if (q.n <= 0 || o.src === 'nuke') return false; q.n--; e.hp = e.maxHp * q.p.frac; e.speedK *= q.p.speed; e.invulnT = 0.7; e.act = null; S.enemySys.stun(e, 1.1, 'fall', true); V.set(e.pos.x, 1.1, e.pos.z); S.fx.gib(V, UP, 8); S.fx.bloodPool(e.pos, 1.1); S.enemySys.sound(e, 'special'); return true; } },
  ignite: { init(S, e, q) { e.ignite = q.p; e.selfFire = true; } },
  keep: { init(S, e, q) { e.keep = q.p.dist; } },
};
function lineRings(S, e, q) { const dx = S.player.pos.x - e.pos.x, dz = S.player.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1; for (let i = 1; i <= 4; i++) { V.set(e.pos.x + dx / l * i * l / 4, 0, e.pos.z + dz / l * i * l / 4); S.fx.ring(V, 0.55 + e.r * 0.4, '#ff4a28', q.p.wind); } }

// ============================================================================
const NOACTOR = () => ({ pos: new Vector3(), yaw: 0, visible: true, opacity: 1, glow: null, flash: 0, play() {}, aim() {}, hold() {}, recoil() {}, flinch() {}, detach() { return null; }, ragdoll() {}, boneWorld(n, o) { return o.copy(this.pos); }, remove() {} });
let uid = 1;

class Enemy {
  constructor() { this.pos = new Vector3(); this.parts = []; this.limbs = {}; this.tmp = new Vector3(); }
  ahead(d) { return this.tmp.set(this.pos.x + fwdX(this) * d, 0, this.pos.z + fwdZ(this) * d); }
  dist0() { const p = this.S.player.pos; return Math.hypot(p.x - this.pos.x, p.z - this.pos.z); }
  face(x, z, rate, dt) { this.yaw = turnTo(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z), rate * dt); }
  clip(c, o) { this.loco = ''; this.actor.play(c, { fade: 0.12, restart: true, ...o }); }
  // Clip so abspielen, dass sein Trefferpunkt nach "wind" Sekunden kommt
  strike(c, wind, upper) { if (this.crawler) return; const i = this.S.G.crowd && this.S.G.crowd.clipInfo && this.S.G.crowd.clipInfo(c), sp = clamp((i && i.hit || 0.55) / Math.max(0.1, wind), 0.35, 3); if (upper) this.actor.play(c, { layer: 'upper', loop: false, restart: true, fade: 0.08, speed: sp }); else this.clip(c, { loop: false, speed: sp }); }
  clipUp(c, speed) { if (this.crawler) return; this.actor.play(c, { layer: 'upper', loop: false, restart: true, fade: 0.08, speed: clamp(speed, 0.5, 2.5) }); }
}

export function createEnemies(S) {
  const G = S.G, C = CONFIG, rng = S.rng, list = S.enemies, pool = [], hash = createHash(1.3, 256), corpses = [];
  const E = { corpses, hash };
  const evHit = { enemy: null, crit: false, limb: null, dmg: 0, pos: new Vector3(), weapon: null, metal: false }, evKill = { enemy: null, limb: null, points: 0, head: false, melee: false, pos: new Vector3(), weapon: null };
  const evTel = { kind: '', pos: null, enemy: null, time: 0 }, evSnd = { enemy: null, kind: '', pos: null };
  E.telegraph = (kind, e, time) => { evTel.kind = kind; evTel.enemy = e; evTel.pos = e.pos; evTel.time = time; S.emit('telegraph', evTel); };
  E.sound = (e, kind) => { if (S.time - e.sndT < 0.25 && kind !== 'special') return; e.sndT = S.time; evSnd.enemy = e; evSnd.kind = kind; evSnd.pos = e.pos; S.emit('enemySound', evSnd); };

  // ---------- Erzeugen ----------
  E.def = id => ENEMIES[id] || BOSSES[id];
  E.spawn = (id, o = {}) => {
    const def = E.def(id); if (!def || list.length >= 200) return null;
    if (!def.id) def.id = id;
    const e = pool.pop() || new Enemy(); e.S = S; e.id = uid++; e.def = def; e.type = id; e.boss = null; e.alive = true; e.extra = !!o.extra;
    const mapX = o.x !== undefined ? o.x : o.at.pos.x, mapZ = o.z !== undefined ? o.z : o.at.pos.z; e.pos.set(mapX, 0, mapZ); e.y = 0; e.yaw = o.yaw !== undefined ? o.yaw : o.at ? o.at.yaw : Math.atan2(S.player.pos.x - mapX, S.player.pos.z - mapZ);
    const isBoss = def.family === 'boss', T = S.threatK, F = S.diff, base = S.rounds ? S.rounds.hp(S.round) : 150;
    e.maxHp = e.hp = Math.round(base * def.hp * (1 + T * THREAT.hp) * (o.hpMul || 1) * (isBoss ? F.boss : F.hp)); e.dmgK = (1 + Math.min(ROUNDS.dmgMax - 1, ROUNDS.dmgGrow * (S.round - 1))) * (1 + T * THREAT.dmg) * (o.dmgMul || 1) * F.dmg; e.dmg = def.dmg * e.dmgK;
    const tempo = o.tempo !== undefined ? o.tempo : S.rounds ? S.rounds.tempo() : 0;
    e.speed0 = (def.walkSpeed || ROUNDS.speeds[tempo] * def.speed) * (1 + T * THREAT.speed) * F.speed * (1 + (rng() * 2 - 1) * (isBoss ? 0 : ROUNDS.speedJitter)); e.speed0 = Math.min(e.speed0, def.family === 'zombie' ? 6.0 : 7); e.tempo = tempo;
    e.r = def.r; e.cr = Math.min(def.r, 0.5); e.h = def.h; e.mass = def.mass; e.crawler = !!def.crawler || !!o.crawler; if (o.crawler) { e.h = 0.7; e.speed0 = Math.min(e.speed0, 1.8); }
    e.vx = e.vz = e.kx = e.kz = 0; e.slow = 1; e.slowT = 0; e.speedK = o.speedMul || 1; e.stunT = 0; e.stunKind = ''; e.invulnT = 0; e.burnT = 0; e.burnDps = 0; e.burnW = null; e.burnFx = null; e.radT = 0; e.radDps = 0; e.radW = null; e.freezeN = 0; e.frozenT = 0; e.chillT = 0; e.elemAt = 0; e.rageT = 0; e.buffT = 0; e.buffK = 1; e.twitch = 1; e.dotT = rng() * 0.3; e.openT = 0; e.air = false;
    e.limbs.head = e.limbs.armL = e.limbs.armR = e.limbs.legL = e.limbs.legR = 0; e.gone = 0; e.armMul = 1; e.helmet = e.vest = false; e.noHead = false; e.fireproof = false; e.ignite = null; e.selfFire = false; e.blind = null; e.keep = 0; e.disabled = null; e.solid = isBoss || e.mass >= 4;
    e.losOk = false; e.losT = rng() * 0.25; e.dist = 99; e.flank = (rng() * 2 - 1) * 1.25; e.stuckT = 1 + rng(); e.lx = mapX; e.lz = mapZ; e.stuckN = 0; e.farT = 0; e.shotId = 0; e.lastPoint = -9; e.act = null; e.actCd = 0.2 + rng() * 0.4; e.moveMul = 1; e.sndT = 0; e.loco = ''; e.hidden = false; e.window = null; e.t = 0; e.lifeT = o.life || 0; e.clone = !!o.clone; e.special = o.special || false; e.hitDx = 0; e.hitDz = 1; e.count = !o.extra && !isBoss;
    e.actor = (G.crowd && G.crowd.spawn(def.model, { scale: def.scale * (o.scale || 1) * (0.97 + rng() * 0.06), tint: def.tint || null })) || NOACTOR(); e.actor.pos.set(mapX, 0, mapZ); e.actor.yaw = e.yaw; e.actor.opacity = 1; if (def.glow && isBoss) e.actor.glow = def.glow; else if (e.actor.glow !== undefined) e.actor.glow = null;
    e.parts.length = 0; for (const p of def.parts || []) addPart(e, p);
    if (e.crawler && e.actor.detach && !def.crawler) { e.actor.detach('legL'); }
    if (e.selfFire) e.burnFx = S.fx.fire(e.pos, 0.5, 9999, NOLIGHT);
    const at = o.at;
    if (at && at.type === 'window') { e.state = 'window'; e.window = at; e.wph = 0; }
    else if (at || o.rise) { e.state = 'rise'; e.t = 0; e.riseT = (isBoss ? 2.2 : at && at.type === 'vent' ? 0.9 : 1.5) * (S.round > 10 ? 0.75 : 1); e.hidden = true; e.actor.play('climb_out', { loop: false, speed: 1.6 / e.riseT, restart: true, fade: 0 }); V.set(mapX, 0, mapZ); S.fx.dust(V); if (at && at.inside && at.type === 'vent') { e.pos.set(at.inside.x, 0, at.inside.z); } }
    else { e.state = 'chase'; S.col.moveCircle(e.pos, e.cr, 0, 0); if (o.born) { e.stunT = 0; e.actCd = 0.8; } }
    list.push(e); if (def.family === 'mutant') E.sound(e, 'alert');
    return e;
  };
  function addPart(e, p) { const I = PARTS[p.t]; if (!I) { console.warn('[enemies] unbekannter Baustein', p.t, e.type); return; } const q = { p, I, cd: I.run ? rng() * (p.cd || 0) * 0.4 : 0, t: 0, ph: 0, last: (p.t === 'melee' && !p.bash ? 0 : -50) }; e.parts.push(q); if (I.init) I.init(S, e, q); return q; }
  E.addPart = addPart;
  E.setParts = (e, arr) => { e.act = null; e.parts.length = 0; for (const p of arr) addPart(e, p); };

  // ---------- Abfragen ----------
  E.nearest = (x, z, r, skip) => { let b = null, bd = r * r; for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive || e.hidden || skip && skip.has(e)) continue; const dx = e.pos.x - x, dz = e.pos.z - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; b = e; } } return b; };
  E.near = (x, z, r) => { let n = 0; for (const e of list) if (e.alive && (e.pos.x - x) ** 2 + (e.pos.z - z) ** 2 < r * r) n++; return n; };
  // Druckwelle: schiebt weg, betäubt, optional Schaden im Halbkreis
  E.pulse = (x, z, r, knock, stun = 0, dir = null, dmg = 0, w = null, except = null) => {
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (!e || !e.alive || e.hidden || e === except) continue; const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz) || 0.01; if (d > r + e.r) continue; if (dir && dx * dir.x + dz * dir.z < -0.6) continue;
      const k = knock * (1 - 0.5 * d / r) / Math.max(1, e.mass); e.kx += dx / d * k; e.kz += dz / d * k; if (stun && !e.boss) E.stun(e, stun * (1 - e.def.stagger * 0.7)); if (dmg) S.weapons.deal(e, dmg, w, { src: 'explosion', bounce: true, stagger: 1 }); }
  };
  E.shove = (b, k) => { for (const e of list) if (e !== b && e.alive && e.mass < b.mass) { const dx = e.pos.x - b.pos.x, dz = e.pos.z - b.pos.z, d = Math.hypot(dx, dz) || 0.01; if (d < b.r + e.r + 0.1) { e.kx += dx / d * k; e.kz += dz / d * k; if (e.def.family === 'zombie') E.stun(e, 0.5); } } };

  // ---------- Status ----------
  const evStep = { who: '', pos: new Vector3(), speed: 0, mat: '' }; const NOLIGHT = { light: false, scorch: false }; let burning = 0;
  const dropBurn = e => { if (!e.burnFx) return; if (e.burnFx.stop) e.burnFx.stop(); e.burnFx = null; if (!e.selfFire) burning--; };
  E.stun = (e, t, kind = '', force = false) => {
    if (!e.alive || e.state === 'window' || e.state === 'rise') return; if (!force && e.boss && kind !== 'boss') { return; } if (!force && e.air) return;
    if (e.stunT <= 0.05) { cancelAct(e); e.actor.play('stagger', { loop: false, restart: true, fade: 0.06, speed: 1.1 }); e.loco = ''; } e.stunT = Math.max(e.stunT, t); e.stunKind = kind;
  };
  E.burn = (e, t, dps, w) => { if (e.fireproof || !e.alive) return; e.burnT = Math.max(e.burnT, t); e.burnDps = Math.max(e.burnDps * 0.9, dps); e.burnW = w; if (!e.burnFx && burning < 14) { e.burnFx = S.fx.fire(e.pos, 0.45, 9999, NOLIGHT); burning++; } };
  E.irradiate = (e, t, dps, w) => { e.radT = Math.max(e.radT, t); e.radDps = Math.max(e.radDps * 0.9, dps); e.radW = w; };
  E.chill = (e, el) => { e.chillT = el.time; e.chillK = e.boss ? 0.85 : 1 - el.slow; if (++e.freezeN >= el.freezeAt && !e.boss) { e.freezeN = 0; e.frozenT = el.freeze * (e.def.family === 'mutant' ? 0.5 : 1); e.shatter = el.shatter; cancelAct(e); } };
  function cancelAct(e) { if (e.act) { const q = e.act; e.act = null; if (q.I.end) q.I.end(S, e, q); q.cd = Math.max(q.cd, (q.p.cd || 1) * 0.6); } }
  E.cancel = cancelAct;

  // ---------- Schaden ----------
  const LIMB_SIDE = ['armL', 'armR'], BONE = { head: 'head', armL: 'upperArmL', armR: 'upperArmR', legL: 'upperLegL', legR: 'upperLegR' };
  E.damage = (e, dmg, o) => {
    if (!e.alive || e.invulnT > 0 || !(dmg > 0)) return 0; const isBoss = !!e.boss; o.metal = false; o.blocked = false;
    if (o.byPlayer && S.powerups && S.powerups.has('sofortkill') && o.src !== 'trap') dmg = isBoss ? dmg * 2 : e.def.family === 'mutant' ? dmg * 4 : Math.max(dmg, e.hp * 20);
    for (let i = 0; i < e.parts.length; i++) { const q = e.parts[i]; if (q.I.damage) dmg = q.I.damage(S, e, q, dmg, o); }
    if (isBoss) dmg = S.bossSys.damage(e, dmg, o);
    if (!(dmg > 0)) { if (o.metal && !o.noFx) metalFx(e, o); return 0; }
    if (e.frozenT > 0 && !isBoss && (o.src === 'melee' || o.src === 'explosion' || o.src === 'bullet')) dmg *= e.shatter || 1.5;
    e.hp -= dmg; e.hitDx = o.dx; e.hitDz = o.dz;
    const crit = !!o.head || !!o.weak; let limb = o.head ? 'head' : null, cut = null;
    // Gliedmaßen: seitliche Treffer -> Arm, sonst mit Glück Bein
    if (!isBoss && !o.head && o.dismember > 0 && (o.src === 'bullet' || o.src === 'melee' || o.src === 'explosion' || o.src === 'rad') && !e.vest) {
      const a = Math.abs(o.perp) / e.r, x = rng(); if (o.src === 'explosion' ? x < 0.7 : a > 0.5 ? x < 0.6 : x < 0.3) limb = a > 0.5 && o.src === 'bullet' ? (o.perp * (fwdX(e) * o.dx + fwdZ(e) * o.dz) > 0 ? 'armR' : 'armL') : rng() < 0.45 ? rng.pick(LIMB_SIDE) : rng() < 0.5 ? 'legL' : 'legR';
    }
    const dead = e.hp <= 0;
    if (limb && limb !== 'head') { e.limbs[limb] += dmg; const need = e.maxHp * (limb[0] === 'l' ? 0.5 : 0.4) * (1.3 - o.dismember); const mut = e.def.family === 'mutant', off = dead ? rng() < (mut ? 0.6 : o.dismember) : !mut && e.limbs[limb] > need && rng() < 0.35 + o.dismember; if (off) { sever(e, limb, o); cut = limb; } }
    // Rückmeldung
    if (!o.noFx) {
      V.set(o.hx !== undefined && o.src === 'bullet' ? o.hx : e.pos.x - o.dx * e.r * 0.6, o.hy !== undefined && o.src === 'bullet' ? o.hy : e.h * (o.head ? 0.92 : 0.65), o.hz !== undefined && o.src === 'bullet' ? o.hz : e.pos.z - o.dz * e.r * 0.6); D.set(o.dx, 0.15, o.dz);
      if (o.metal) S.fx.spark(V, D, 5); else if (o.src !== 'fire' && o.src !== 'rad') S.fx.blood(V, D, clamp(0.25 + dmg / e.maxHp, 0.25, 1.2) * (o.head ? 1.5 : 1), e.def.bloodOpt);
      e.actor.flash = o.src === 'fire' || o.src === 'rad' ? Math.max(e.actor.flash || 0, 0.25) : o.metal ? 0.35 : 1; if (o.src === 'bullet' || o.src === 'melee') e.actor.flinch(o.dx, o.dz, clamp(0.25 + 2.2 * dmg / e.maxHp, 0.2, 1) * (isBoss ? 0.25 : 1));
    }
    if (o.knock && !isBoss) { const k = o.knock * (dead ? 1.4 : 1) / e.mass; e.kx += o.dx * k; e.kz += o.dz * k; }
    if (!dead && !isBoss && o.stagger && !e.act?.p.unstoppable && rng() < o.stagger * (1 - e.def.stagger) * clamp(dmg / e.maxHp * 4, 0.25, 1)) E.stun(e, 0.35 + 0.3 * rng());
    if (o.byPlayer) {
      if (o.points && !dead) S.addPoints(isBoss ? C.points.bossHit : C.points.hit, 'hit');
      evHit.enemy = e; evHit.crit = crit; evHit.limb = o.head ? 'head' : cut; evHit.dmg = dmg; evHit.metal = o.metal; evHit.weapon = o.w ? o.w.id : null; evHit.pos.set(e.pos.x, e.h * 0.8, e.pos.z); if (o.points || dead) S.emit('hit', evHit);
      if (o.head && (o.src === 'bullet')) S.hitstop(C.feel.hitstopHead); if (o.weak) S.hitstop(0.02);
    }
    if (dead) E.kill(e, o);
    return dmg;
  };
  const bit = l => l === 'head' ? 1 : l === 'armL' ? 2 : l === 'armR' ? 4 : l === 'legL' ? 8 : 16;
  function metalFx(e, o) { V.set(e.pos.x - o.dx * e.r, e.h * 0.65, e.pos.z - o.dz * e.r); D.set(-o.dx, 0.3, -o.dz); S.fx.spark(V, D, 5); }
  function sever(e, limb, o) {
    if (e.gone & bit(limb)) return; e.gone |= bit(limb); e.actor.flash = 0; const g = e.actor.detach(limb); if (g && g.pos) S.fx.blood(g.pos, g.dir || D, 1.3); else { e.actor.boneWorld(BONE[limb], V); D.set(o.dx, 0.4, o.dz); S.fx.blood(V, D, 1.2); }
    if (limb[0] === 'a') e.armMul *= 0.62; else if (limb[0] === 'l' && !e.crawler && e.hp > 0) { e.crawler = true; e.h = 0.7; e.speed0 = Math.min(1.9, e.speed0 * 0.5); e.loco = ''; e.actCd = 0.8; cancelAct(e); e.stunT = 0; }
  }
  E.sever = sever;

  E.kill = (e, o) => {
    if (!e.alive) return; let cancel = false; for (let i = 0; i < e.parts.length; i++) { const q = e.parts[i]; if (q.I.death && q.I.death(S, e, q, o)) { cancel = true; break; } } if (cancel) return;
    e.alive = false; e.hp = 0; cancelAct(e); const head = !!o.head, melee = o.src === 'melee', fam = e.def.family;
    if (head && !e.noHead) sever(e, 'head', o);
    if (o.byPlayer && !e.clone) {
      S.kills++; S.player.leech(e, o); if (head) S.heads++; const P = C.points; let pts = melee ? P.melee : head ? P.head : P.kill; if (o.src === 'nuke' || o.src === 'trap') pts = P.trap; pts = Math.round(pts * (e.def.points || 1)); if (e.boss) pts = P.boss;
      S.addPoints(pts, 'kill'); S.money += e.boss ? C.money.boss : (C.money[e.def.money] || C.money.kill) * (1 + S.round * 0.03);
      evKill.enemy = e; evKill.limb = head ? 'head' : null; evKill.points = pts; evKill.head = head; evKill.melee = melee; evKill.weapon = o.w ? o.w.id : null; evKill.pos.set(e.pos.x, e.h * 0.8, e.pos.z); S.emit('kill', evKill); if (!e.boss) S.hitstop(C.feel.hitstopKill);
    }
    E.sound(e, 'die'); V.set(e.pos.x, 0, e.pos.z); S.fx.bloodPool(V, clamp(e.r * 2, 0.6, 2.2));
    // Strahlungstod: von innen glühen und zerplatzen; Explosion: Fetzen
    if (o.src === 'rad' && o.w || o.gib && fam === 'zombie') { V.set(e.pos.x, e.h * 0.55, e.pos.z); D.set(o.dx, 0.6, o.dz); S.fx.gib(V, D, 9); S.fx.blood(V, UP, 1.6); if (o.src === 'rad') { S.fx.light(V, '#4aa8ff', 6, 5, 0.25); } for (const l of ['armL', 'armR', 'legL']) if (rng() < 0.6) sever(e, l, o); }
    const imp = V2.set(o.dx * (1.5 + (o.knock || 0) * 0.9) + e.kx * 0.4, o.src === 'explosion' || o.src === 'radblast' ? 4 + rng() * 2 : 0.8, o.dz * (1.5 + (o.knock || 0) * 0.9) + e.kz * 0.4).multiplyScalar(1 / Math.sqrt(e.mass)); if (e.actor.glow !== undefined) e.actor.glow = o.src === 'rad' ? '#4aa8ff' : null; e.actor.ragdoll(imp, head ? 'head' : 'chest');
    remove(e, true);
    if (S.loot && !e.clone && o.src !== 'nuke') S.loot.dropFrom(e, o); if (e.boss) S.bossSys.died(e, o); if (S.rounds) S.rounds.onKill(e, o);
  };
  function remove(e, corpse) {
    dropBurn(e); e.alive = false; const i = list.indexOf(e); if (i >= 0) { list[i] = list[list.length - 1]; list.pop(); }
    if (corpse) e.actor.flash = 0; if (corpse) corpses.push({ a: e.actor, t: 0, f: 0 }); else e.actor.remove(); e.actor = null; S.after(3, () => { if (pool.length < 160) pool.push(e); });
  }
  E.remove = e => remove(e, false);
  const ALL = { src: 'nuke', byPlayer: true, dx: 0, dz: 1, w: null, head: false };
  E.killAll = (o = ALL) => { for (const e of list.slice()) if (e.alive) { if (e.boss && o !== ALL) { e.hp -= e.maxHp * 0.08; if (e.hp > 0) continue; } const a = Math.atan2(e.pos.x - S.player.pos.x, e.pos.z - S.player.pos.z); E.kill(e, { ...o, dx: Math.sin(a), dz: Math.cos(a) }); } };
  E.clear = () => { for (const e of list.slice()) remove(e, false); };

  // ---------- Bewegung ----------
  const dirV = new Vector3();
  function locoClip(e, v) {
    const c = e.def.clips; let set, ref, clip; if (e.crawler) { clip = 'crawl'; ref = 1.4; if (v < 0.2) v = 0.2; } else if (v < 0.22) { clip = c.idle; ref = v = 1; } else { if (v < 2.6) { set = c.walk; ref = 1.4; } else if (v < 4.7) { set = c.run; ref = 3.9; } else { set = c.sprint; ref = 5.2; } clip = set[e.id % set.length]; ref = CLIPSPEED[clip] || ref; }
    const sp = clamp(v / ref, 0.45, 2.2); if (clip !== e.loco) { e.loco = clip; e.actor.play(clip, { fade: 0.22, speed: sp, loop: true }); e.locoSp = sp; } else if (Math.abs(sp - e.locoSp) > 0.12) { e.locoSp = sp; if (e.actor.setSpeed) e.actor.setSpeed(sp); else e.actor.play(clip, { fade: 0.2, speed: sp, loop: true }); }
  }
  const CLIPSPEED = { brute_walk: 1.8, brute_run: 4.0, stalk_run: 5.2, crawl: 1.4, walk_z3: 1.1, walk_z1: 1.3, walk_z2: 1.5, run_z1: 3.8, run_z2: 4.2, sprint_z: 5.2 };

  function think(e, dt) {
    const p = S.player; e.losT -= dt; if (e.losT <= 0) { e.losT = e.dist < 5 ? 0.12 : 0.28; e.losOk = e.dist < 1 || e.dist < 40 && S.col.los(e.pos.x, e.pos.z, p.pos.x, p.pos.z); }
  }
  function chase(e, dt) {
    const p = S.player, b = e.blind; let tx = p.pos.x, tz = p.pos.z, d = e.dist, direct = false, go = true;
    if (b) { // blind: geht Geräuschen nach
      const n = S.noise; if (n.t > b.until - b.p.memory && S.time - n.t < 0.2 && Math.hypot(n.x - e.pos.x, n.z - e.pos.z) < Math.min(b.p.hear, n.r)) { b.tx = n.x; b.tz = n.z; b.until = S.time + b.p.memory; } if (d < b.p.near) { b.tx = p.pos.x; b.tz = p.pos.z; b.until = S.time + 0.6; }
      const heard = S.time < b.until; tx = b.tx; tz = b.tz; const nd = Math.hypot(tx - e.pos.x, tz - e.pos.z); if (!heard || nd < 0.5) { if (S.time > b.until + 1.5) { const a = rng() * TAU; b.tx = e.pos.x + (p.pos.x - e.pos.x) * 0.3 + Math.cos(a) * 3; b.tz = e.pos.z + (p.pos.z - e.pos.z) * 0.3 + Math.sin(a) * 3; b.until = S.time + 0.8; } go = nd > 0.5; e.searching = true; } else e.searching = false;
      if (go && S.col.los(e.pos.x, e.pos.z, tx, tz, 0.5)) { direct = true; } if (!e.losOk && d > 14) direct = false;
    } else if (e.losOk && d < 15) {
      direct = true; if (d > 2.4 && d < 11 && !e.boss) { const br = Math.atan2(e.pos.x - p.pos.x, e.pos.z - p.pos.z) + e.flank, R = Math.min(3.2, d * 0.4); tx = p.pos.x + Math.sin(br) * R + p.vx * 0.3; tz = p.pos.z + Math.cos(br) * R + p.vz * 0.3; } else { tx = p.pos.x; tz = p.pos.z; }
      if (e.keep && d < e.keep && e.hp > 0) { const away = 1.6; tx = e.pos.x + (e.pos.x - p.pos.x) / d * away; tz = e.pos.z + (e.pos.z - p.pos.z) / d * away; if (e.keepStuck > 0) { e.keepStuck -= dt; tx = p.pos.x; tz = p.pos.z; } else if (d < 1.8) e.keepStuck = 2; }
    }
    if (p.down && !e.boss && d < 4) { go = false; }
    let dx = 0, dz = 0;
    if (go) { if (direct) { dx = tx - e.pos.x; dz = tz - e.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (e.lowBlock > 0) { e.lowBlock -= dt; if (S.nav.dir(e.pos.x, e.pos.z, dirV)) { dx = dirV.x; dz = dirV.z; } } } else if (S.nav.dir(e.pos.x, e.pos.z, dirV)) { dx = dirV.x; dz = dirV.z; } else { dx = tx - e.pos.x; dz = tz - e.pos.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; } }
    if (!e.keep && d < e.r + p.r + 0.28 && !b) { dx = dz = 0; }
    e.gx = dx; e.gz = dz;
  }
  function speedOf(e) {
    let v = e.speed0 * e.speedK * e.twitch * S.speedEnemy; if (e.rageT > 0) v *= 1.3; if (e.buffT > 0) v *= e.buffK; if (e.boss) v *= e.boss.speed; e.slow = e.chillT > 0 ? e.chillK : 1; if (e.radT > 0 && !e.boss) e.slow *= 0.8; v *= e.slow; if (e.searching) v *= 0.45; return Math.min(v, e.boss ? 7.5 : 6.6);
  }
  S.speedEnemy = 1;

  // ---------- Hauptschritt ----------
  let moan = 1, dbg = 0;
  E.update = dt => {
    const p = S.player; hash.build(list);
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (e && e.alive) step(e, dt, p); }
    // Leichen: Obergrenze, älteste blenden aus
    const max = (G.quality && (G.quality.corpses ?? G.quality.maxCorpses)) || C.limits.corpses; let over = corpses.length - max;
    for (let i = 0; i < corpses.length; i++) { const c = corpses[i]; c.t += dt; if (over > 0 && c.f <= 0) { c.f = 0.001; } if (c.f > 0 || c.t > 45) { c.f += dt; over--; if (c.a.opacity !== undefined) c.a.opacity = clamp(1 - c.f / 1.2, 0, 1); if (c.f >= 1.2) { c.a.remove(); corpses.splice(i--, 1); } } }
    moan -= dt; if (moan <= 0 && list.length) { moan = clamp(2.4 / Math.sqrt(list.length), 0.25, 2); const e = list[Math.floor(rng() * list.length)]; if (e.alive && e.dist < 26) E.sound(e, 'idle'); }
  };

  function step(e, dt, p) {
    const a = e.actor; e.t += dt; e.dist = e.dist0(); e.moveMul = 1; if (a.flash > 0) a.flash = Math.max(0, a.flash - dt * 9); if (e.invulnT > 0) e.invulnT -= dt; if (e.rageT > 0) e.rageT -= dt; if (e.buffT > 0) e.buffT -= dt; if (e.chillT > 0) e.chillT -= dt; if (e.openT > 0) e.openT -= dt;
    if (e.lifeT > 0) { e.lifeT -= dt; if (e.lifeT <= 0) { V.set(e.pos.x, 1, e.pos.z); S.fx.spark(V, UP, 10); S.fx.light(V, '#4aa8ff', 4, 4, 0.2); remove(e, false); return; } }
    // Schaden über Zeit in groben Schritten
    if (e.burnT > 0 || e.radT > 0) {
      e.dotT -= dt; if (e.burnT > 0) e.burnT -= dt; if (e.radT > 0) e.radT -= dt;
      if (e.dotT <= 0) { e.dotT = 0.3; if (e.burnT > 0) { E.damage(e, e.burnDps * 0.3, dot('fire', e.burnW)); if (!e.alive) return; } if (e.radT > 0) { E.damage(e, e.radDps * 0.3, dot('rad', e.radW)); if (!e.alive) return; } }
      if (e.burnT <= 0 && e.burnFx && !e.selfFire) { dropBurn(e); e.burnDps = 0; } if (e.radT <= 0) e.radDps = 0; if (!e.boss) a.glow = e.radT > 0 ? '#3a9cff' : null; if (a.inner !== undefined) a.inner = clamp(e.radT, 0, 1) * (e.radW && e.radW.def.irradiate ? 1 : 0.5); if (a.burn !== undefined && e.burnT > 0 && !e.boss) a.burn = Math.min(0.85, a.burn + dt * 0.35);
    } else if (e.frozenT > 0) a.glow = '#a8dcff'; else if (!e.boss && a.glow) a.glow = null;
    if ((e.boss || e.fam === 'mutant') && !e.air && e.vx * e.vx + e.vz * e.vz > 0.6) { e.stepT = (e.stepT || 0) - dt * Math.hypot(e.vx, e.vz); if (e.stepT <= 0) { e.stepT = e.boss ? 2.1 : 1.6; evStep.who = e.boss ? 'boss' : 'mutant'; evStep.pos.copy(e.pos); evStep.speed = Math.hypot(e.vx, e.vz); S.emit('step', evStep); } }
    if (e.burnFx && e.burnFx.pos && e.burnFx.pos !== e.pos && e.burnFx.pos.copy) e.burnFx.pos.copy(e.pos);
    if (S.freeze) { think(e, dt); if (e.state === 'rise' && e.t > e.riseT * 0.35) e.hidden = false; a.pos.set(e.pos.x, e.y, e.pos.z); a.yaw = e.yaw; return; }
    if (e.frozenT > 0) { e.frozenT -= dt; e.vx = e.vz = 0; if (e.loco !== 'frozen') { e.loco = 'frozen'; e.actor.play('stagger', { speed: 0.02, loop: true, fade: 0.1 }); } if (e.frozenT <= 0) e.loco = ''; knock(e, dt, false); return sync(e); }

    if (e.state === 'rise') { if (e.t > e.riseT * 0.35) e.hidden = false; if (e.t >= e.riseT) { e.state = 'chase'; e.loco = ''; S.col.moveCircle(e.pos, e.cr, 0, 0); } return sync(e); }
    if (e.state === 'window') { windowStep(e, dt, p); return sync(e); }
    think(e, dt);
    if (e.stunT > 0) { e.stunT -= dt; e.vx *= 0.8; e.vz *= 0.8; knock(e, dt, true); if (e.stunT <= 0) { e.loco = ''; e.actCd = 0.15; } return sync(e); }

    // Bausteine
    for (let i = 0; i < e.parts.length; i++) { const q = e.parts[i]; if (q.I.tick) { q.I.tick(S, e, q, dt); if (!e.alive) return; } if (q.cd > 0) q.cd -= dt * (e.rageT > 0 ? 1.3 : 1); }
    if (e.actCd > 0) e.actCd -= dt;
    if (e.act) { const q = e.act; q.t += dt; if (q.I.run(S, e, q, dt)) { e.act = null; if (q.I.end) q.I.end(S, e, q); q.cd = (q.p.cd || 1) * (0.85 + rng() * 0.3); e.actCd = e.boss ? 0.35 : 0.1; e.loco = ''; } if (!e.alive) return; }
    else if (e.actCd <= 0 && !p.dead && !p.down && !(e.blind && S.time > e.blind.until && e.dist > 2)) {
      // von den möglichen Angriffen den am längsten nicht benutzten nehmen (Abwechslung)
      let best = null; for (let i = 0; i < e.parts.length; i++) { const q = e.parts[i]; if (q.I.want && q.cd <= 0 && (!best || q.last < best.last) && q.I.want(S, e, q, e.dist)) best = q; }
      if (best) { best.last = S.time; e.act = best; best.t = 0; best.ph = 0; best.I.start(S, e, best); }
    }

    chase(e, dt); const v = speedOf(e) * e.moveMul, k = Math.min(1, dt * (e.mass > 3 ? 5 : 9)); e.vx += (e.gx * v - e.vx) * k; e.vz += (e.gz * v - e.vz) * k;
    separate(e, dt, p); if (e.air) return sync(e);
    if (!e.act) { if (e.gx || e.gz) { const f = e.losOk && e.dist < 3 ? Math.atan2(p.pos.x - e.pos.x, p.pos.z - e.pos.z) : Math.atan2(e.vx, e.vz); e.yaw = turnTo(e.yaw, f, (e.mass > 3 ? 4 : 8) * dt); } else e.face(p.pos.x, p.pos.z, 6, dt); }
    const ox = e.pos.x, oz = e.pos.z; S.col.moveCircle(e.pos, e.cr, (e.vx + e.kx) * dt + e.sx, (e.vz + e.kz) * dt + e.sz); const f = Math.exp(-7 * dt); e.kx *= f; e.kz *= f;
    const mv = dt > 0 ? Math.hypot(e.pos.x - ox, e.pos.z - oz) / dt : 0; e.mv = (e.mv || 0) + (Math.min(mv, v + 0.5) - (e.mv || 0)) * Math.min(1, dt * 8);
    if (!e.act || !FULL.has(e.act.p.t)) locoClip(e, e.mv);
    // Festhängen erkennen
    e.stuckT -= dt; if (e.stuckT <= 0) { e.stuckT = 1; const m = Math.hypot(e.pos.x - e.lx, e.pos.z - e.lz); e.lx = e.pos.x; e.lz = e.pos.z; if (v > 0.8 && (e.gx || e.gz) && m < 0.25 && e.dist > 2.2 && !e.act) { e.stuckN++; e.lowBlock = 1.5; e.flank = -e.flank; if (e.stuckN > 2) { const an = rng() * TAU; e.kx += Math.cos(an) * 4; e.kz += Math.sin(an) * 4; } if (e.stuckN > 7) relocate(e); } else e.stuckN = Math.max(0, e.stuckN - 1);
      const far = S.nav.dist ? S.nav.dist(e.pos.x, e.pos.z) : e.dist; if (far > 42 && !e.losOk || far === Infinity) { if (++e.farT > 7) relocate(e); } else e.farT = 0; }
    sync(e);
  }
  const FULL = new Set(['leap', 'charge', 'slam', 'scream', 'blink', 'wave', 'beam', 'hook']);
  const dotO = { src: 'fire', w: null, dx: 0, dz: 1, head: false, knock: 0, stagger: 0, dismember: 0, points: false, byPlayer: true, noFx: true, perp: 0, bounce: true, weak: null, x: 0, z: 0 };
  function dot(src, w) { dotO.src = src; dotO.w = w; dotO.byPlayer = true; dotO.weak = null; dotO.head = false; return dotO; }
  function sync(e) { if (!e.actor) return; e.actor.pos.set(e.pos.x, e.y, e.pos.z); e.actor.yaw = e.yaw; }
  function knock(e, dt, sep) { if (sep) separate(e, dt, S.player); else e.sx = e.sz = 0; S.col.moveCircle(e.pos, e.cr, e.kx * dt + e.sx, e.kz * dt + e.sz); const f = Math.exp(-7 * dt); e.kx *= f; e.kz *= f; }

  // Abstand halten: Nachbarn aus dem Hash, Körper schieben sich weich auseinander
  function separate(e, dt, p) {
    let sx = 0, sz = 0, n = 0; const inv = hash.inv, cx = Math.floor(e.pos.x * inv), cz = Math.floor(e.pos.z * inv);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { let k = hash.head[hash.key(cx + i, cz + j)]; while (k >= 0 && n < 10) { const o = list[k]; k = hash.next[k]; if (!o || o === e || !o.alive || o.air) continue; const dx = e.pos.x - o.pos.x, dz = e.pos.z - o.pos.z, R = (e.r + o.r) * 1.08, d2 = dx * dx + dz * dz; if (d2 >= R * R) continue; n++; const d = Math.sqrt(d2) || 0.01, w = o.mass / (o.mass + e.mass), f = (R - d) * w; if (d2 < 1e-4) { sx += (e.id & 1 ? 1 : -1) * 0.05; } else { sx += dx / d * f; sz += dz / d * f; } } }
    // Spieler
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, R = e.r + p.r * 0.95, d2 = dx * dx + dz * dz; if (d2 < R * R && !e.air && p.rolling <= 0 && !p.dead && p.held <= 0) { const d = Math.sqrt(d2) || 0.01, o = R - d, w = clamp(0.75 - e.mass * 0.12, 0.1, 0.7); sx += dx / d * o * w; sz += dz / d * o * w; p.push(-dx / d * o * (1 - w) * 0.7, -dz / d * o * (1 - w) * 0.7); }
    const m = 5 * dt; e.sx = clamp(sx * 0.45, -m, m); e.sz = clamp(sz * 0.45, -m, m);
  }
  function relocate(e) { e.farT = e.stuckN = 0; if (e.boss) { const at = S.rounds.pickSpawn(true); if (!at) S.rescue(); else { const q = at.inside || at.pos; e.pos.set(q.x, 0, q.z); S.fx.dust(e.pos); } return; } const at = S.rounds.pickSpawn(e.def.family !== 'zombie'); if (!at) { S.rescue(); return; } cancelAct(e); if (at.type === 'window') { e.pos.set(at.pos.x, 0, at.pos.z); e.state = 'window'; e.window = at; e.wph = 0; } else { e.pos.set((at.inside || at.pos).x, 0, (at.inside || at.pos).z); e.state = 'rise'; e.t = 0; e.riseT = 1.2; e.hidden = true; e.actor.play('climb_out', { loop: false, speed: 1.3, restart: true, fade: 0 }); S.fx.dust(e.pos); } e.lx = e.pos.x; e.lz = e.pos.z; e.loco = ''; }
  E.relocate = relocate;

  // ---------- Fenster: hinlaufen, Bretter abreißen, durchklettern ----------
  const evPl = { pos: null, left: 0, by: 'enemy' };
  function windowStep(e, dt, p) {
    const w = e.window, out = w.outside || w.pos, ins = w.inside || { x: w.pos.x + Math.sin(w.yaw) * 2.2, z: w.pos.z + Math.cos(w.yaw) * 2.2 };
    if (e.wph === 0) { let ox = (e.id % 3 - 1) * 0.55 * Math.cos(w.yaw), oz = -(e.id % 3 - 1) * 0.55 * Math.sin(w.yaw); const busy = w.user && w.user !== e && w.user.alive && w.user.state === 'window' && w.user.window === w; const back = busy ? 0.9 : 0; if (!busy) ox = oz = 0; const tx = out.x + ox - Math.sin(w.yaw) * back, tz = out.z + oz - Math.cos(w.yaw) * back, dx = tx - e.pos.x, dz = tz - e.pos.z, l = Math.hypot(dx, dz); const v = Math.max(1.6, speedOf(e)); if (l > 0.12) { const s = Math.min(l, v * dt); e.pos.x += dx / l * s; e.pos.z += dz / l * s; e.yaw = turnTo(e.yaw, Math.atan2(dx, dz), 8 * dt); locoClip(e, v); } else { e.yaw = turnTo(e.yaw, w.yaw, 6 * dt); if (!busy) { w.user = e; e.wph = 1; e.wt = C.window.tear * 0.6; e.loco = ''; } else locoClip(e, 0); } return; }
    if (e.wph === 1) {
      e.yaw = turnTo(e.yaw, w.yaw, 8 * dt); const planks = S.stations ? S.stations.planks(w) : 0;
      if (planks <= 0) { e.wph = 2; e.wt = 0; e.actor.play('climb_out', { loop: false, speed: 1.4, restart: true }); e.loco = ''; return; }
      if (e.loco !== 'tear') { e.loco = 'tear'; e.actor.play('tear', { loop: true, fade: 0.15 }); }
      e.wt -= dt * (S.round > 10 ? 1.6 : 1); if (e.wt <= 0) { e.wt = C.window.tear; S.stations.setPlanks(w, planks - 1); evPl.pos = w.window || w.pos; evPl.left = planks - 1; S.emit('plank', evPl); V.set(evPl.pos.x, 1.3, evPl.pos.z); D.set(Math.sin(w.yaw), 0.3, Math.cos(w.yaw)); S.fx.impact(V, D, 'wood', 0.8); }
      // durchs Fenster schlagen
      if (Math.hypot(p.pos.x - ins.x, p.pos.z - ins.z) < 0.9) { e.hitT = (e.hitT || 0.7) - dt; if (e.hitT <= 0) { e.hitT = 1.3; e.clipUp('atk_z1', 1.2); E.sound(e, 'attack'); p.hurt(e.dmg * 0.7, { kind: 'melee', x: e.pos.x, z: e.pos.z, enemy: e, knock: 2 }); } }
      return;
    }
    e.wt += dt; const T = C.window.climb / (S.round > 10 ? 1.35 : 1), k = clamp(e.wt / T, 0, 1); e.pos.x = out.x + (ins.x - out.x) * k; e.pos.z = out.z + (ins.z - out.z) * k; e.y = Math.sin(k * Math.PI) * (w.sill || 0.85) * 0.85; e.yaw = w.yaw;
    if (k >= 1) { e.y = 0; e.state = 'chase'; e.loco = ''; if (w.user === e) w.user = null; S.col.moveCircle(e.pos, e.cr, 0, 0); e.actCd = 0.25; }
  }
  E.dispose = () => { E.clear(); for (const c of corpses) c.a.remove(); corpses.length = 0; };
  return E;
}
