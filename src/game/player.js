// Spieler: Bewegung, Zielen, Leben, Rüstung, Strahlung, Niederschlag, Gürtel, Perks
import { CONFIG } from '../../data/config.js';
import { PERKS } from '../../data/perks.js';
import { ITEMS } from '../../data/items.js';
import { WEAPONS, GRENADES } from '../../data/weapons.js';
import { applyGear } from '../../data/shop.js';
import { Vector3, clamp, damp, angDiff, turnTo, deg, dist2 } from './util.js';

const DOT = new Set(['fire', 'acid', 'rad', 'gas', 'burn']);
const HAZ = new Set(['acid', 'rad', 'gas']);

export function createPlayer(S, character) {
  const C = CONFIG.player, G = S.G;
  const charId = typeof character === 'string' ? character : (character && character.char) || 'p_soldat';
  const cfg = character && typeof character === 'object' ? character : null;
  const start = (S.level && S.level.playerSpawn) || { x: 0, z: 0, yaw: 0 };
  const sp = start.pos || start;
  const gear = o => o && ITEMS[o.id] ? applyGear({ ...ITEMS[o.id] }, o) : null;
  const L = S.loadout; let vest = gear(L.vest), helm = gear(L.helmet), pack = gear(L.backpack), tal = gear(L.talisman);
  let talFx = (tal && tal.fx) || {};

  const p = {
    id: charId, cfg, pos: new Vector3(sp.x, 0, sp.z), yaw: start.yaw || 0, aimYaw: start.yaw || 0, aimDir: new Vector3(Math.sin(start.yaw || 0), 0, Math.cos(start.yaw || 0)),
    vx: 0, vz: 0, kx: 0, kz: 0, speed: 0, r: C.radius,
    hp: 100, maxHp: 100, hpCap: 100, armor: 0, maxArmor: 0, stamina: C.stamina, maxStamina: C.stamina, rad: 0, dose: 0,
    perks: [], perkMax: CONFIG.limits.perks + (talFx.perks || 0), revives: 0, revived: 0,
    weapons: [], cur: 0, meleeWeapon: null, temp: null, grenades: 0, grenadeId: 'granate', belt: [null, null],
    down: false, downT: 0, dead: false, sprinting: false, rolling: 0, rollCd: 0, iframes: 0, grace: 0, aiming: false, steady: 0,
    slowT: 0, slowMul: 1, stunT: 0, burnT: 0, burnDps: 0, held: 0, holder: null, useT: 0, useSlot: -1, useMax: 0,
    ammoMul: 1, reloading: 0, spread: 1, light: true, carry: null, lastHurt: -99, staLast: -99, hazardMul: 1, luck: 0, fx: talFx,
    actor: null, lockYaw: 0, stepT: 0, clip: '', assist: null, idle: 0,
    get weapon() { return p.temp || p.weapons[p.cur] || null; },
  };

  // ---------- Ausrüstung / Werte ----------
  function recompute() {
    let max = C.hp + S.skill('leben', 'hp') + (helm ? 0 : 0);
    let sta = C.stamina * (1 + S.skill('ausdauer', 'stamina')), haz = 1, spd = 1;
    for (const id of p.perks) { const f = PERKS[id].fx; if (f.hp) max += f.hp; if (f.stamina) sta *= f.stamina; if (f.hazard) haz *= f.hazard; if (f.speed) spd *= f.speed; }
    for (const g of [vest, helm, pack]) if (g) { if (g.hazard) haz *= g.hazard; if (g.move) spd *= g.move; }
    if (talFx.hazard) haz *= talFx.hazard;
    p.maxHp = Math.round(max); p.maxStamina = sta; p.hazardMul = haz; p.moveMul = spd;
    p.luck = S.skill('glueck', 'luck') + (talFx.luck || 0);
    p.ammoMul = 1 + (pack && pack.ammo || 0) + S.skill('tragkraft', 'ammo');
    p.maxArmor = (vest ? vest.armor : 0) + (helm ? helm.armor : 0);
    p.hp = Math.min(p.hp, p.maxHp); p.stamina = Math.min(p.stamina, sta);
  }
  p.recompute = recompute;
  // Sandbox: Weste, Helm, Rucksack oder Talisman sofort anlegen
  p.wear = id => {
    const g = gear({ id }); if (!g) return false;
    if (g.kind === 'vest') vest = g; else if (g.kind === 'helmet') helm = g; else if (g.kind === 'backpack') pack = g;
    else if (g.kind === 'talisman') { tal = g; talFx = p.fx = g.fx || {}; p.perkMax = CONFIG.limits.perks + (talFx.perks || 0); } else return false;
    recompute(); p.armor = p.maxArmor; if (S.weapons) S.weapons.refresh(); return true;
  };
  p.hasPerk = id => p.perks.includes(id);
  p.perkFx = (key, def) => { for (const id of p.perks) if (PERKS[id].fx[key] !== undefined) return PERKS[id].fx[key]; return def; };
  p.addPerk = id => {
    if (!PERKS[id] || p.hasPerk(id)) return false;
    p.perks.push(id); const o = p.maxHp; recompute(); if (p.maxHp > o) p.hp += p.maxHp - o;
    if (PERKS[id].fx.revive) p.revives++;
    if (S.weapons) S.weapons.refresh();
    S.emit('perk', { id, on: true }); return true;
  };
  p.removePerk = id => {
    const i = p.perks.indexOf(id); if (i < 0) return;
    p.perks.splice(i, 1); recompute(); if (PERKS[id].fx.revive) p.revives = Math.min(p.revives, S.diff.revives);
    if (PERKS[id].fx.slots && p.weapons.length > S.weapons.slots()) { S.weapons.drop(p.weapons.length - 1); }
    S.weapons.refresh(); S.emit('perk', { id, on: false });
  };

  p.setup = () => {
    recompute(); p.revives = S.diff.revives; p.hp = p.maxHp; p.armor = p.maxArmor; p.stamina = p.maxStamina;
    if (G.crowd) { p.actor = G.crowd.spawn(charId, { scale: 1 }); if (p.actor) { p.actor.pos.copy(p.pos); p.actor.yaw = p.yaw; if (cfg && p.actor.customize) p.actor.customize(cfg); } }
    if (L.primary) S.weapons.give(L.primary.id, L.primary.pap || 0, L.primary, true);
    if (L.secondary) S.weapons.give(L.secondary.id, L.secondary.pap || 0, L.secondary, true);
    if (!p.weapons.length) S.weapons.give('p8', 0, null, true);
    p.meleeWeapon = S.weapons.make(WEAPONS[L.melee.id] ? L.melee.id : C.melee, L.melee.pap || 0, L.melee);
    for (let i = 0; i < 2; i++) { const b = L.belt[i]; p.belt[i] = b && ITEMS[b.id] ? { id: b.id, n: b.n || 1, uid: b.uid } : null; }
    const g = p.belt.find(b => b && ITEMS[b.id].grenade);
    if (g) { p.grenadeId = ITEMS[g.id].grenade; p.grenades = g.n; g.linked = true; } else p.grenades = 1;
    p.cur = 0; S.weapons.equip();
  };
  p.beltInst = () => p.belt.map(b => { if (!b) return null; const n = b.linked ? Math.min(p.grenades, ITEMS[b.id].stack || 4) : b.n; return n > 0 ? { id: b.id, n, uid: b.uid } : null; });

  // ---------- Schaden ----------
  const evHurt = { dmg: 0, dir: 0, kind: '', x: 0, z: 0 };
  p.hurt = (dmg, info = {}) => {
    const kind = info.kind || 'melee';
    if (S.ended || p.dead || S.god || p.down || !(dmg > 0)) return false;
    const dot = DOT.has(kind) || info.dot;
    if (p.grace > 0) return false;
    if (!dot) { if (p.iframes > 0) return false; if (S.time - p.lastHit < C.hitGrace && kind !== 'explosion') return false; p.lastHit = S.time; }
    if (HAZ.has(kind)) dmg *= p.hazardMul;
    if (kind === 'explosion' && info.self) dmg = p.perkFx('blast', false) ? 0 : Math.min(dmg, p.maxHp * 0.55);
    if (!dot && !info.self && kind !== 'cheat') { const H = C.hitCap; dmg = Math.min(dmg, p.maxHp * (info.grab ? H.grab : info.enemy && info.enemy.boss ? H.boss : H.other)); }
    if (dmg <= 0) return false;
    if (p.armor > 0 && kind !== 'rad' && kind !== 'gas') { const a = Math.min(p.armor, dmg * C.armorAbsorb); p.armor -= a; dmg -= a; if (p.armor <= 0) S.emit('armorBreak', { pos: p.pos, what: 'player' }); }
    p.hp -= dmg; p.lastHurt = S.time;
    if (info.enemy) S.killer = info.enemy.def.id || info.enemy.id;
    let dx = 0, dz = 0;
    if (info.x !== undefined) { dx = p.pos.x - info.x; dz = p.pos.z - info.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
    if (info.knock) { p.kx += dx * info.knock; p.kz += dz * info.knock; }
    if (info.ignite) { p.burnT = Math.max(p.burnT, info.ignite.time); p.burnDps = info.ignite.dps; }
    if (!dot) {
      S.cam.shake(clamp(dmg / 70, 0.12, 0.6)); S.cam.kick(dx, dz, clamp(dmg / 80, 0.1, 0.6)); S.fx.damageFlash(clamp(dmg / 60, 0.25, 1));
      if (p.actor && p.actor.flinch) p.actor.flinch(dx, dz, 0.5);
      if (info.x !== undefined) { V.set(p.pos.x, 1.3, p.pos.z); D.set(dx, 0.2, dz); S.fx.blood(V, D, 0.35); }
      evHurt.dmg = dmg; evHurt.dir = Math.atan2(-dx, -dz); evHurt.kind = kind === 'acidhit' ? 'acid' : kind; evHurt.x = info.x; evHurt.z = info.z; S.emit('playerHurt', evHurt);
    } else if (S.time - p.dotEv > 0.4) { p.dotEv = S.time; S.fx.damageFlash(0.18); evHurt.dmg = dmg; evHurt.dir = null; evHurt.kind = kind; S.emit('playerHurt', evHurt); }
    if (p.hp <= 0) fall();
    return true;
  };
  p.lastHit = -9; p.dotEv = -9;
  p.addRad = (amount, src) => { if (S.god || p.dead) return; p.rad = clamp(p.rad + amount * p.hazardMul, 0, CONFIG.rad.max); p.radLast = S.time; };
  p.radLast = -99;
  p.heal = n => { p.hp = Math.min(p.hpCap, p.hp + n); S.emit('heal', { n }); };
  // Heilung durch Abschüsse: still, ohne Heilton. Hilft auch mitten im Gedränge
  p.leech = (e, o) => { if (p.down || p.dead || o.src === 'trap' || o.src === 'nuke') return; const K = C.leech, n = e.boss ? K.boss : e.def.family === 'mutant' ? K.mutant : o.src === 'melee' ? K.melee : o.head ? K.head : K.kill; p.hp = Math.min(p.hpCap, Math.max(p.hp, p.hp + n * S.diff.leech)); };
  p.addArmor = n => { p.armor = Math.min(Math.max(p.maxArmor, 60), p.armor + n); };
  p.stun = (t, slow = 0.5) => { if (S.god || p.dead) return; p.stunT = Math.max(p.stunT, t); p.stunMul = slow; S.fx.chroma(1); };
  p.stunMul = 0.5;

  function fall() {
    p.hp = 0; cancelUse(); S.weapons.cancelReload(); p.rolling = 0; p.held = 0;
    if (p.revives <= 0) { // Adrenalinspritze am Gürtel?
      const i = p.belt.findIndex(b => b && b.n > 0 && ITEMS[b.id].use && ITEMS[b.id].use.revive);
      if (i >= 0) { p.belt[i].n--; if (p.belt[i].n <= 0) p.belt[i] = null; p.revives = 1; p.usedSyringe = true; }
    }
    if (p.revives > 0) {
      p.down = true; p.downT = CONFIG.down.time; p.revives--; S.emit('playerDown', { time: p.downT });
      p.downWeapon = p.cur; const i = p.weapons.findIndex(w => w.def.cls === 'pistole'); if (i >= 0) { p.cur = i; S.weapons.equip(); }
      play('die_p', { loop: false, fade: 0.15 }); S.slowmo(0.35, 0.8); S.cam.shake(0.8);
    } else die();
  }
  function die() {
    p.dead = true; p.down = false; p.light = false; S.emit('playerDead', { killer: S.killer }); S.slowmo(0.25, 1.6); S.cam.shake(1);
    if (p.actor && p.actor.ragdoll) { V.set(-p.aimDir.x * 1.5, 1, -p.aimDir.z * 1.5); p.actor.ragdoll(V, 'chest'); }
    S.fx.bloodPool(p.pos, 1.2);
    S.end('dead');
  }
  function standUp() {
    p.down = false; p.hp = p.maxHp * 0.6; p.rad = Math.min(p.rad, 40); p.grace = CONFIG.down.grace; p.revived++; p.burnT = 0; p.clip = '';
    S.enemySys.pulse(p.pos.x, p.pos.z, CONFIG.down.blast, 9, 1.2); S.fx.ring(p.pos, CONFIG.down.blast, '#9fd8ff', 0.5); S.fx.dust(p.pos); S.cam.shake(0.5);
    if (!p.usedSyringe) p.removePerk('zweites_herz'); p.usedSyringe = false;
    const rest = p.perks.filter(i => i !== 'zweites_herz'); S.rng.shuffle(rest);
    for (let i = 0; i < CONFIG.down.losePerks && i < rest.length; i++) p.removePerk(rest[i]);
    if (p.weapons[p.downWeapon]) { p.cur = p.downWeapon; S.weapons.equip(); }
    if (p.actor && p.actor.play) { p.clip = 'revive_p'; p.actor.play('revive_p', { loop: false, fade: 0.15, speed: 1.4 }); }
    S.emit('revive', {});
  }

  // ---------- Gürtel ----------
  function cancelUse() { p.useT = 0; p.useSlot = -1; }
  function useBelt(i) {
    const b = p.belt[i]; if (!b || b.n <= 0 || p.useT > 0 || p.down) return;
    const d = ITEMS[b.id];
    if (d.grenade) { const id = d.grenade; if (b.linked) { S.weapons.throwGrenade(); return; } if (S.weapons.throwGrenade(id)) take(i); return; }
    if (!d.use || d.use.revive) return;
    if (d.use.heal && p.hp >= p.hpCap - 1 || d.use.armor && p.armor >= Math.max(p.maxArmor, 60) - 1 || d.use.rad && p.rad < 5) { S.emit('denied', { reason: 'full', id: b.id }); return; }
    p.useT = p.useMax = d.use.time || 0.5; p.useSlot = i; S.weapons.cancelReload();
  }
  function take(i) { const b = p.belt[i]; if (b && --b.n <= 0) p.belt[i] = null; }
  function finishUse() {
    const i = p.useSlot, b = p.belt[i]; cancelUse(); if (!b) return;
    const u = ITEMS[b.id].use; take(i);
    if (u.heal) p.heal(u.heal); if (u.rad) p.rad = Math.max(0, p.rad + u.rad); if (u.armor) p.addArmor(u.armor);
    if (u.heli) S.extraction.speedUp(-u.heli);
    S.emit('pickup', { item: { id: b.id }, used: true });
  }

  // ---------- Zielen ----------
  const V = new Vector3(), D = new Vector3();
  function readAim(inp, dt) {
    let ax = 0, az = 0, has = false;
    if (inp.device === 'mouse' && inp.aimPoint) {
      // Mauspunkt auf Brusthöhe statt am Boden: Punkt entlang der Sichtlinie anheben
      let x = inp.aimPoint.x, z = inp.aimPoint.z; const c = G.camera && G.camera.position;
      if (c && c.y > 2) { const k = CONFIG.aim.height / c.y; x += (c.x - x) * k; z += (c.z - z) * k; }
      ax = x - p.pos.x; az = z - p.pos.z; has = ax * ax + az * az > 0.09;
      p.aimDist = Math.hypot(ax, az);
    } else if (inp.aiming && (inp.aimX || inp.aimZ)) { ax = inp.aimX; az = inp.aimZ; has = true; p.aimDist = 8; }
    p.aiming = !!(inp.aiming || inp.fire);
    if (has) p.wantYaw = Math.atan2(ax, az);
    else if (p.speed > 0.5) p.wantYaw = Math.atan2(p.vx, p.vz);
    p.assist = null;
    let yaw = p.wantYaw;
    if (p.aiming && inp.device !== 'mouse') {
      const st = G.settings && G.settings.aimAssist !== undefined ? +G.settings.aimAssist : CONFIG.aim.assistStrength;
      if (st > 0) yaw = assist(yaw, st, (inp.device === 'touch' ? CONFIG.aim.assistAngle : CONFIG.aim.padAngle) * deg);
    }
    p.aimYaw = turnTo(p.aimYaw, yaw, (p.aiming ? C.turn * 1.6 : C.turn) * dt);
    p.aimDir.set(Math.sin(p.aimYaw), 0, Math.cos(p.aimYaw));
  }
  p.wantYaw = p.aimYaw; p.aimDist = 8;
  function assist(yaw, st, cone) {
    let best = null, bs = 1e9; const list = S.enemies, R = CONFIG.aim.assistRange;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]; if (!e.alive || e.state === 'rise' && e.t < 0.5) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz); if (d > R || d < 0.2) continue;
      const a = Math.abs(angDiff(yaw, Math.atan2(dx, dz))), lim = cone + Math.atan2(e.r, d); if (a > lim || !e.losOk) continue;
      const s = a * 3 + d * 0.035 - (e === p.lastAssist ? 0.12 : 0); if (s < bs) { bs = s; best = e; }
    }
    p.assist = p.lastAssist = best; if (!best) return yaw;
    const t = Math.atan2(best.pos.x - p.pos.x, best.pos.z - p.pos.z);
    return yaw + angDiff(yaw, t) * clamp(st, 0, 1);
  }

  // ---------- Animation ----------
  function play(clip, o) { if (!p.actor || !p.actor.play || p.clip === clip) return; p.clip = clip; p.actor.play(clip, o); }
  function animate() {
    const a = p.actor; if (!a) return; a.pos.set(p.pos.x, 0, p.pos.z);
    if (p.dead) return;
    if (p.down) { a.yaw = p.aimYaw; return; }
    const v = p.speed;
    if (p.sprinting || p.rolling > 0) { a.yaw = p.yaw = turnTo(p.yaw, Math.atan2(p.vx, p.vz), 14 * S.dt + 0.02); play(p.rolling > 0 ? 'roll_p' : 'sprint_p', p.rolling > 0 ? { fade: 0.06, loop: false, speed: 1 } : { fade: 0.12 }); return; }
    if (a.ready !== undefined) a.ready = p.aiming || p.firing || S.time - (p.lastShot || -9) < 0.9 ? 1 : 0;
    p.yaw = p.aimYaw; a.yaw = p.yaw;
    if (v < 0.35) { play('idle_p', { fade: 0.2 }); return; }
    const rel = angDiff(p.yaw, Math.atan2(p.vx, p.vz)) / deg, ar = Math.abs(rel);
    const clip = ar < 55 ? (v > 1.9 ? 'run_p' : 'walk_p') : ar > 125 ? 'walkback_p' : rel > 0 ? 'strafeL_p' : 'strafeR_p';
    play(clip, { fade: 0.16, speed: clamp(v / (clip === 'run_p' ? 4.1 : 2.2), 0.6, 1.9) });
  }

  // ---------- Hauptschritt ----------
  const evStep = { pos: p.pos, mat: '', who: 'player', speed: 0 };
  const zero = { moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, aiming: false, fire: false, aimPoint: null, pressed: () => false, held: () => false, device: 'mouse' };
  p.input = zero;
  p.update = (dt, realDt) => {
    const inp = p.input = G.input || zero; if (inp.device) S.device = inp.device;
    if (p.dead) { animate(); return; }
    p.grace = Math.max(0, p.grace - dt); p.iframes = Math.max(0, p.iframes - dt); p.rollCd = Math.max(0, p.rollCd - dt);
    p.slowT = Math.max(0, p.slowT - dt); p.held = Math.max(0, p.held - dt);
    if (p.stunT > 0) { p.stunT -= dt; S.fx.chroma(clamp(p.stunT, 0, 1)); }
    readAim(inp, dt);
    if (inp.pressed('flashlight')) p.light = !p.light;

    // Bewegung
    let mx = inp.moveX || 0, mz = inp.moveZ || 0; let ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; ml = 1; } if (ml < 0.08) { mx = mz = ml = 0; }
    const pw = p.weapon, wantSprint = (inp.held('sprint') || inp.device !== 'mouse' && ml > 0.93 && !p.aiming) && ml > 0.6 && !inp.fire;
    p.sprinting = wantSprint && !p.down && p.stamina > (p.sprinting ? 0 : 0.8) && p.useT <= 0 && !(p.carry && p.carry.move < 0.8) && p.stunT <= 0;
    if (p.sprinting && p.reloading > 0) p.sprintReload = true;
    if (inp.pressed('dodge') && C.dodge.on && p.rollCd <= 0 && p.rolling <= 0 && !p.down && p.held <= 0 && p.stamina >= C.dodge.stamina * 0.6 && !p.carry) {
      const dx = ml ? mx / ml : -p.aimDir.x, dz = ml ? mz / ml : -p.aimDir.z;
      p.rolling = C.dodge.dur; p.rollCd = C.dodge.cd; p.iframes = C.dodge.iframes; p.rx = dx; p.rz = dz; p.stamina = Math.max(0, p.stamina - C.dodge.stamina); p.staLast = S.time; cancelUse(); S.emit('dodge', { pos: p.pos }); S.fx.dust(p.pos);
    }
    if (p.sprinting) { p.stamina -= dt; p.staLast = S.time; } else if (S.time - p.staLast > C.staminaDelay) p.stamina = Math.min(p.maxStamina, p.stamina + C.staminaRegen * dt * (p.maxStamina / C.stamina));
    let sp;
    if (p.down) sp = CONFIG.down.crawl;
    else {
      sp = p.sprinting ? C.sprint : C.walk * (p.aiming ? C.aimSlow : 1);
      if (ml && !p.sprinting && (mx * p.aimDir.x + mz * p.aimDir.z) / ml < -0.4) sp *= C.backSlow;
      sp *= p.moveMul * (pw ? pw.def.move : 1) * S.speedMul;
      if (p.carry) sp *= p.carry.move; if (p.useT > 0) sp *= 0.6; if (p.slowT > 0) sp *= p.slowMul; if (p.stunT > 0) sp *= p.stunMul;
      if (S.time - p.lastHit < 0.5 && p.lastHit > 0) sp *= 0.88;
    }
    let tx = mx * sp, tz = mz * sp;
    if (p.held > 0) { tx = tz = 0; }
    if (p.rolling > 0) { p.rolling -= dt; const k = C.dodge.speed * (0.55 + 0.45 * clamp(p.rolling / C.dodge.dur, 0, 1)); p.vx = p.rx * k; p.vz = p.rz * k; }
    else { const k = C.accel * dt, dvx = tx - p.vx, dvz = tz - p.vz, l = Math.hypot(dvx, dvz); if (l <= k) { p.vx = tx; p.vz = tz; } else { p.vx += dvx / l * k; p.vz += dvz / l * k; } }
    const f = Math.exp(-7 * dt); p.kx *= f; p.kz *= f;
    if (p.held <= 0 && dt > 0) {
      const ox = p.pos.x, oz = p.pos.z; S.col.moveCircle(p.pos, C.radius, (p.vx + p.kx) * dt, (p.vz + p.kz) * dt);
      const rx = p.pos.x - ox, rz = p.pos.z - oz; p.speed = damp(p.speed, Math.hypot(rx, rz) / dt, 18, dt);
    }
    p.steady = p.aiming ? Math.min(p.speed > 1 ? CONFIG.aim.steadyMove : 1, p.steady + CONFIG.aim.steadyGain * dt) : Math.max(0, p.steady - 4 * dt);
    if (p.speed > 1) p.steady = Math.min(p.steady, CONFIG.aim.steadyMove + 0.0);

    // Schritte
    if (p.speed > 0.8 && !p.down && p.rolling <= 0) { p.stepT -= dt * p.speed; if (p.stepT <= 0) { p.stepT = p.sprinting ? 2.0 : 1.45; evStep.mat = S.level && S.level.materialAt ? S.level.materialAt(p.pos.x, p.pos.z) : 'concrete'; evStep.speed = p.speed; S.emit('step', evStep); if (p.sprinting) S.makeNoise(p.pos.x, p.pos.z, 8); } }

    // Strahlung und Brand
    if (p.carry && p.carry.rad) p.addRad(p.carry.rad * dt);
    if (p.fx.radPerSec) { if (p.rad < 45) p.rad += p.fx.radPerSec * dt; p.radLast = S.time; }
    if (S.time - p.radLast > 1) p.rad = Math.max(0, p.rad - CONFIG.rad.decay * dt);
    p.dose = p.rad / CONFIG.rad.max; S.fx.radiation(p.dose);
    p.hpCap = p.maxHp * (1 - CONFIG.rad.hpCap * p.dose);
    if (p.rad > CONFIG.rad.hurtAt && !p.down) p.hurt(CONFIG.rad.hurt * dt * (p.rad - CONFIG.rad.hurtAt) / (CONFIG.rad.max - CONFIG.rad.hurtAt) / Math.max(0.2, p.hazardMul), { kind: 'rad' });
    if (p.burnT > 0 && !p.dead) { p.burnT -= dt; if (p.rolling > 0) p.burnT -= dt * 3; p.hurt(p.burnDps * dt, { kind: 'burn' }); }
    if (p.dead) return;
    // Heilung
    if (!p.down && S.time - p.lastHurt > C.regenDelay && p.hp < p.hpCap) p.hp = Math.min(p.hpCap, p.hp + C.regenRate * (p.maxHp / 100) * 0.75 * dt);
    if (p.hp > p.hpCap) p.hp = Math.max(p.hpCap, p.hp - 6 * dt);
    S.fx.desaturate(p.down ? 0.8 : clamp(1 - p.hp / (p.maxHp * 0.35), 0, 1) * 0.5);
    S.fx.lowHealth(p.down ? 1 : clamp(1 - p.hp / (p.maxHp * 0.5), 0, 1));
    if (p.down) { p.downT -= dt; if (p.downT <= 0) standUp(); }
    // Gürtel
    if (p.useT > 0) { p.useT -= dt; if (p.useT <= 0) finishUse(); }
    if (inp.pressed('belt1')) useBelt(0); if (inp.pressed('belt2')) useBelt(1);
    if (inp.pressed('gadget')) { const i = p.belt.findIndex(b => b && !ITEMS[b.id].grenade); if (i >= 0) useBelt(i); }
    animate();
  };
  // Von Gegner-Körpern weggeschoben werden
  p.push = (dx, dz) => { if (p.held > 0) return; S.col.moveCircle(p.pos, C.radius, dx, dz); };
  p.dispose = () => { if (p.actor && p.actor.remove) p.actor.remove(); p.actor = null; };
  return p;
}
