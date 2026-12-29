// Waffen: Schießen, Nachladen, Geschosse, Explosionen, Bodenflächen, Elemente, Einzigartigkeitseffekte
import { CONFIG } from '../../data/config.js';
import { WEAPONS, GRENADES, PAP, ELEMENTS, UPGRADES } from '../../data/weapons.js';
import { Vector3, clamp, lerp, angDiff, deg } from './util.js';

const PT = CONFIG.points;

// ===== Einzigartige Effekte (Verstärkerstufe III). Neuer Effekt: Funktion hier ergänzen, in weapons.js als unique.t nutzen. =====
// Haken: shot(S,w,u) je Schuss, hit(S,w,u,e,dmg,o) je Treffer, kill(S,w,u,e) je Kill, tick(S,w,u,dt)
export const UNIQUES = {
  nthCrit: { shot(S, w, u) { w.nth = (w.nth || 0) + 1; w.sureHead = w.nth % u.n === 0; w.shotMul = w.sureHead ? u.mul : 1; } },
  ricochet: { hit(S, w, u, e, dmg, o) { if (o.bounce) return; let from = e; for (let i = 0; i < u.n; i++) { const t = S.enemySys.nearest(from.pos.x, from.pos.z, u.range, w.bounced); if (!t) break; w.bounced.add(t); A.set(from.pos.x, 1.2, from.pos.z); B.set(t.pos.x, 1.2, t.pos.z); S.fx.tracer(A, B, 'heavy'); S.fx.spark(A, UP, 4); S.weapons.deal(t, dmg * u.mul, w, { bounce: true, src: 'bullet' }); from = t; } } },
  killReload: { kill(S, w, u) { w.mag = Math.min(w.s.mag, w.mag + u.n); } },
  frenzy: { shot(S, w, u) { w.fr = Math.min(1, (w.fr || 0) + 0.04); }, tick(S, w, u, dt, firing) { if (!firing) w.fr = Math.max(0, (w.fr || 0) - dt / 0.8); w.rateMul = 1 + (w.fr || 0) * u.rate; } },
  shockwave: { shot(S, w, u) { const p = S.player; S.enemySys.pulse(p.pos.x + p.aimDir.x * 1.5, p.pos.z + p.aimDir.z * 1.5, u.r, u.knock, 0.6, p.aimDir, w.s.dmg * u.mul, w); A.set(p.pos.x + p.aimDir.x * 1.6, 0.1, p.pos.z + p.aimDir.z * 1.6); S.fx.ring(A, u.r * 0.7, '#a8d8ff', 0.25); S.cam.shake(0.25); } },
  dragon: { shot(S, w, u) { const p = S.player; for (let i = 1; i <= 3; i++) S.weapons.hazard({ x: p.pos.x + p.aimDir.x * u.len * i / 3, z: p.pos.z + p.aimDir.z * u.len * i / 3, r: 1.3, time: u.time, kind: 'fire', pct: u.dps, owner: 'p', w }); } },
  boomPellets: { hit(S, w, u, e, dmg, o) { if (S.rng() < u.chance && !o.bounce) S.weapons.explode(e.pos.x, e.pos.z, u.r, w.s.dmg * u.mul * 2, 'frag', 'p', w, { small: true, noSelf: true }); } },
  chainKill: { kill(S, w, u, e) { S.weapons.chain(e, w, u.n, u.range, w.s.dmg * u.mul * 3, 0.9); } },
  deathBurst: { kill(S, w, u, e) { if (S.time < (w.burstAt || 0)) return; w.burstAt = S.time + u.cd; const x = e.pos.x, z = e.pos.z; S.after(0.12, () => S.weapons.explode(x, z, u.r, e.maxHp * u.mul, u.kind, 'p', w, { noSelf: true, small: true })); } },
  execute: { hit(S, w, u, e) { if (e.alive && !e.boss && e.hp < e.maxHp * u.below) { S.fx.light(e.pos, '#ff5020', 3, 4, 0.15); S.weapons.deal(e, e.hp + 1, w, { bounce: true, src: 'bullet', head: true }); } } },
  lifesteal: { kill(S, w, u) { if (S.player.hp < S.player.hpCap) S.player.heal(u.hp); } },
  rampUp: { shot(S, w, u) { w.ramp = Math.min(1, (w.ramp || 0) + 60 / w.s.rpm / u.time); w.shotMul = 1 + w.ramp * u.max; }, tick(S, w, u, dt, firing) { if (!firing) w.ramp = Math.max(0, (w.ramp || 0) - dt); } },
  pierceGrow: { pierce: 0.35 },
  cluster: { boom(S, w, u, x, z, dmg) { for (let i = 0; i < u.n; i++) { const a = i / u.n * 6.283 + S.rng(), d = 1.6 + S.rng() * 2.2; S.after(0.18 + i * 0.07, () => S.weapons.explode(x + Math.cos(a) * d, z + Math.sin(a) * d, u.r, dmg * u.mul, 'frag', 'p', w, { small: true })); } } },
  scorched: { tick(S, w, u, dt, firing) { if (!firing) return; w.sc = (w.sc || 0) - dt; if (w.sc <= 0) { w.sc = u.every; const p = S.player, d = 2.5 + S.rng() * 4; S.weapons.hazard({ x: p.pos.x + p.aimDir.x * d, z: p.pos.z + p.aimDir.z * d, r: u.r, time: u.time, kind: 'fire', pct: u.dps, owner: 'p', w }); } } },
  spin: { arc: 360 },
  storm: { hit(S, w, u, e) { if (S.time < (w.stormAt || 0)) return; w.stormAt = S.time + 0.5; S.weapons.hazard({ x: e.pos.x, z: e.pos.z, r: u.r, time: u.time, kind: 'shock', pct: u.mul, owner: 'p', w }); } },
  meltdown: { kill(S, w, u, e) { if (S.time < (w.meltAt || 0)) return; w.meltAt = S.time + u.cd; const x = e.pos.x, z = e.pos.z, d = e.maxHp * u.mul; S.after(0.1, () => { S.weapons.explode(x, z, u.r, d, 'rad', 'p', w, { noSelf: true }); }); } },
};
const A = new Vector3(), B = new Vector3(), UP = new Vector3(0, 1, 0);

export function createWeapons(S) {
  const G = S.G, C = CONFIG, rng = S.rng, p = S.player, lim = C.limits;
  const M = new Vector3(), MD = new Vector3(), T = new Vector3(), NV = new Vector3(), HP = new Vector3();
  const W = { hazards: [], projectiles: [] };

  // ---------- Instanzen ----------
  W.make = (id, pap = 0, inst = null) => {
    const def = WEAPONS[id]; if (!def) return null;
    const w = { id, def, pap, inst, up: (inst && inst.up) || {}, name: def.name, mag: 0, reserve: 0, magSize: 0, s: {}, cool: 0, bloom: 0, reloading: 0, spinT: 0, rateMul: 1, shotMul: 1, sureHead: false, bounced: new Set(), element: null, unique: null,
      toInst() { return { ...(inst && inst.uid ? { uid: inst.uid } : {}), ...(inst && inst.emergency ? { emergency: true } : {}), id, pap: w.pap, up: { ...w.up } }; } };
    stats(w); w.mag = w.s.mag; w.reserve = w.s.reserve; return w;
  };
  function stats(w) {
    const d = w.def, P = PAP[w.pap], u = w.up, s = w.s, lv = k => u[k] || 0;
    const mul = (P ? P.dmg : 1) * (1 + UPGRADES.lauf.dmg * lv('lauf')) * (p.fx.dmg || 1);
    s.mul = mul; s.dmg = d.dmg * mul;
    s.pct = (d.dmgPct || 0) * (1 + 0.35 * w.pap);
    s.mag = d.mag ? Math.max(1, Math.round(d.mag * (P ? P.mag : 1) * (1 + UPGRADES.magazin.mag * lv('magazin')))) : 0;
    if (P && d.mag <= 2 && d.mag) s.mag = d.mag + w.pap;
    s.reserve = d.reserve ? Math.round(d.reserve * (P ? P.reserve : 1) * (1 + UPGRADES.magazin.reserve * lv('magazin')) * p.ammoMul) : 0;
    s.rpm = d.rpm * p.perkFx('rate', 1);
    s.reload = (d.reload || 1) / (p.perkFx('reload', 1) * (1 + S.skill('nachladen', 'reload')) * (p.fx.reload || 1) * (1 + UPGRADES.griff.reload * lv('griff')));
    s.spread = (d.spread || 0) * (1 + UPGRADES.visier.spread * lv('visier')) * p.perkFx('spread', 1);
    s.head = UPGRADES.visier.head * lv('visier') + p.perkFx('head', 0) + (d.headBonus || 0);
    s.recoil = (d.recoil || 0) * (1 + UPGRADES.griff.recoil * lv('griff'));
    s.range = (d.range || 30) * (1 + UPGRADES.lauf.range * lv('lauf'));
    s.pierce = (d.pierce || 1) + (w.pap >= 2 ? 1 : 0);
    s.pellets = d.pellets || 1;
    if (p.perkFx('double', false)) { if (d.type === 'hitscan') { s.pellets *= 2; s.dmg *= 0.75; } else if (d.type !== 'melee') s.dmg *= 1.5; }
    w.element = P && P.element ? d.element : null;
    w.unique = P && P.unique ? d.unique : null; w.uImpl = w.unique ? UNIQUES[w.unique.t] : null;
    w.name = w.pap && d.pap ? d.pap[w.pap - 1] : d.name; w.magSize = s.mag; w.rateMul = 1; w.shotMul = 1;
  }
  W.refresh = () => { for (const w of p.weapons) stats(w); if (p.meleeWeapon) stats(p.meleeWeapon); if (p.temp) stats(p.temp); };
  W.slots = () => lim.weapons + p.perkFx('slots', 0);
  W.has = id => p.weapons.find(w => w.id === id);

  let fireHandle = null, loopOn = false;
  W.equip = () => {
    const w = p.weapon; W.cancelReload(); stopBeam(); switchT = 0.32;
    if (!w) return;
    if (p.actor && p.actor.hold) p.actor.hold(G.weaponMesh ? G.weaponMesh(w.id, w.pap) : null, w.def.grip);
    evW.weapon = w.id; evW.pap = w.pap; S.emit('weaponSwitch', evW);
  };
  const evW = { weapon: '', pap: 0 };
  let switchT = 0;
  W.give = (id, pap = 0, inst = null, silent = false) => {
    const d = WEAPONS[id];
    if (!d) { if (GRENADES[id]) { p.grenadeId = id; p.grenades = GRENADES[id].max; return true; } return false; }
    if (d.slot === 'melee') { p.meleeWeapon = W.make(id, pap, inst); if (!silent) S.emit('pickup', { item: { id } }); return p.meleeWeapon; }
    const w = W.make(id, pap, inst), have = W.has(id);
    if (have) { if (pap > have.pap) { have.pap = pap; stats(have); } have.mag = have.s.mag; have.reserve = have.s.reserve; p.cur = p.weapons.indexOf(have); }
    else if (p.weapons.length < W.slots()) { p.weapons.push(w); p.cur = p.weapons.length - 1; }
    else { p.weapons[p.cur] = w; }
    if (!silent) { W.equip(); }
    return have || w;
  };
  W.drop = i => { p.weapons.splice(i, 1); p.cur = clamp(p.cur, 0, Math.max(0, p.weapons.length - 1)); W.equip(); };
  W.setPap = (w, lvl) => { w.pap = clamp(lvl, 0, 3); stats(w); w.mag = w.s.mag; w.reserve = w.s.reserve; if (p.weapon === w) W.equip(); S.emit('pap', { weapon: w.id, level: w.pap }); };
  W.refill = (frac = 1, magToo = false) => { for (const w of p.weapons) { w.reserve = Math.min(w.s.reserve, w.reserve + Math.ceil(w.s.reserve * frac)); if (magToo) w.mag = w.s.mag; } };
  W.roundRefill = () => { const g = GRENADES[p.grenadeId]; if (g && p.grenades < g.max) p.grenades = Math.min(g.max, p.grenades + g.perRound); };
  W.setTemp = (id, on) => { p.temp = on ? W.make(id) : null; if (on) p.temp.mag = 9999; W.equip(); };

  // ---------- Nachladen ----------
  const evR = { weapon: '', time: 0, phase: '' }; // phase: start | shell | end | cancel
  function startReload() {
    const w = p.weapon; if (!w || w.def.temp || p.reloading > 0 || !w.s.mag || w.mag >= w.s.mag || w.reserve <= 0 || p.useT > 0) return false;
    p.reloading = 0.0001; w.rt = 0; w.reloading = 0.0001;
    evR.weapon = w.id; evR.time = w.def.reloadMode === 'shell' ? w.s.reload * Math.min(w.s.mag - w.mag, w.reserve) : w.s.reload; evR.phase = 'start'; S.emit('reload', evR);
    if (p.actor && p.actor.play) p.actor.play(w.def.grip === 'pistol' ? 'reload_pistol' : 'reload_rifle', { layer: 'upper', loop: w.def.reloadMode === 'shell', speed: 2.1 / evR.time, restart: true });
    return true;
  }
  W.reload = startReload;
  W.cancelReload = () => { const w = p.weapon; if (p.reloading > 0) { p.reloading = 0; if (w) { w.reloading = 0; evR.weapon = w.id; evR.phase = 'cancel'; S.emit('reload', evR); } if (p.actor && p.actor.play) p.actor.play(null, { layer: 'upper', fade: 0.12 }); } };
  function updReload(w, dt) {
    w.rt += dt;
    if (w.def.reloadMode === 'shell') {
      const need = w.s.mag - w.mag; p.reloading = w.reloading = clamp(w.rt / w.s.reload, 0.01, 1);
      if (w.rt >= w.s.reload) { w.rt = 0; const n = Math.min(w.pap ? 1 + (w.pap > 1 ? 1 : 0) : 1, need, w.reserve); w.mag += n; w.reserve -= n; evR.weapon = w.id; evR.phase = 'shell'; S.emit('reload', evR); if (w.mag >= w.s.mag || w.reserve <= 0) endReload(w); }
    } else {
      p.reloading = w.reloading = clamp(w.rt / w.s.reload, 0.01, 1);
      if (w.rt >= w.s.reload) { const n = Math.min(w.s.mag - w.mag, w.reserve); w.mag += n; w.reserve -= n; endReload(w); }
    }
  }
  function endReload(w) { p.reloading = 0; w.reloading = 0; evR.weapon = w.id; evR.phase = 'end'; S.emit('reload', evR); if (p.actor && p.actor.play) p.actor.play(null, { layer: 'upper', fade: 0.15 }); }

  // ---------- Schaden durch Spieler ----------
  const O = { src: 'bullet', w: null, dx: 0, dz: 0, head: false, limb: null, knock: 0, stagger: 0, dismember: 0, points: true, bounce: false, perp: 0, byPlayer: true, weak: null, x: 0, z: 0, noFx: false };
  const fresh = (w, src) => { O.src = src; O.w = w; O.dx = p.aimDir.x; O.dz = p.aimDir.z; O.head = false; O.limb = null; O.knock = 0; O.stagger = 0; O.dismember = 0; O.points = true; O.bounce = false; O.perp = 0; O.byPlayer = true; O.weak = null; O.noFx = false; O.x = p.pos.x; O.z = p.pos.z; return O; };
  // Einzelner Zusatztreffer (Abpraller, Kettenblitz ...). Eigenes Objekt, damit laufende Treffer nicht überschrieben werden
  W.deal = (e, dmg, w, x) => { if (!e.alive) return 0; const o = { ...fresh2(w, x.src || 'bullet'), ...x }; o.dx = e.pos.x - p.pos.x; o.dz = e.pos.z - p.pos.z; const l = Math.hypot(o.dx, o.dz) || 1; o.dx /= l; o.dz /= l; const r = S.enemySys.damage(e, dmg, o); if (!e.alive && w && w.uImpl && w.uImpl.kill && !x.bounce) w.uImpl.kill(S, w, w.unique, e); return r; };
  const fresh2 = (w, src) => ({ src, w, dx: 0, dz: 0, head: false, limb: null, knock: 0, stagger: 0, dismember: 0, points: false, bounce: true, perp: 0, byPlayer: true, weak: null, noFx: false, x: p.pos.x, z: p.pos.z });

  function dealWeapon(e, base, w, scale) {
    // base = Schaden nach Abfall; Kopf/Glied sind in O schon gesetzt
    const d = w.def; let dmg = base * w.shotMul; if (w.s.pct) dmg += e.maxHp * w.s.pct * (e.boss ? 0.04 : e.def.family === 'mutant' ? 0.45 : 1) * scale;
    if (O.head) dmg *= d.head;
    O.stagger = d.stagger; O.dismember = d.dismember; O.knock = d.knock;
    S.enemySys.damage(e, dmg, O);
    if (w.uImpl && w.uImpl.hit && !O.bounce) w.uImpl.hit(S, w, w.unique, e, dmg, O);
    if (w.element && e.alive) W.applyElement(e, w, scale, dmg);
    if (!e.alive && w.uImpl && w.uImpl.kill) w.uImpl.kill(S, w, w.unique, e);
    return dmg;
  }

  W.applyElement = (e, w, scale, dmg) => {
    const el = ELEMENTS[w.element]; if (S.time < e.elemAt || rng() > el.chance * clamp(scale * 1.6, 0.15, 1) * (w.pap > 2 ? 1.4 : 1)) return;
    e.elemAt = S.time + el.cd; const big = e.boss ? 0.05 : e.def.family === 'mutant' ? 0.5 : 1;
    if (w.element === 'fire') S.enemySys.burn(e, el.time, e.maxHp * el.dps * big + w.s.dmg * 0.4, w);
    else if (w.element === 'cryo') S.enemySys.chill(e, el);
    else if (w.element === 'rad') S.enemySys.irradiate(e, el.time, e.maxHp * el.dps * big + w.s.dmg * 0.3, w);
    else if (w.element === 'shock') { S.enemySys.stun(e, el.stun * (e.boss ? 0.15 : 1), 'shock'); W.chain(e, w, el.chain, el.range, Math.max(dmg, w.s.dmg) * el.mul, 0.8); }
  };
  const chained = new Set();
  W.chain = (from, w, n, range, dmg, fall) => {
    chained.clear(); chained.add(from); let a = from; const list = [];
    for (let i = 0; i < n; i++) { const t = S.enemySys.nearest(a.pos.x, a.pos.z, range, chained); if (!t) break; chained.add(t); list.push(t); A.set(a.pos.x, 1.2, a.pos.z); B.set(t.pos.x, 1.2, t.pos.z); arc(A, B); a = t; }
    for (const t of list) { S.enemySys.stun(t, 0.6 * (t.boss ? 0.1 : 1), 'shock'); W.deal(t, dmg, w, { src: 'shock', bounce: true }); dmg *= fall; }
    return list.length;
  };
  const arcs = [];
  function arc(a, b) { if (S.fx.arc) { S.fx.arc(a, b, '#8fd8ff', 0.16); return; } const h = S.fx.beam(a, b, 'arc', '#8fd8ff'); arcs.push({ h, t: 0.13 }); S.fx.light(b, '#7fc8ff', 3, 5, 0.15); }

  // ---------- Kugelstrahl ----------
  const hE = [], hT = [], hP = [];
  function gather(ox, oz, dx, dz, max, extra) {
    let n = 0; const list = S.enemies;
    for (let i = 0; i < list.length; i++) {
      const e = list[i]; if (!e.alive || e.hidden) continue;
      const ex = e.pos.x - ox, ez = e.pos.z - oz, t = ex * dx + ez * dz; if (t < -0.2 || t > max + e.r) continue;
      const perp = ex * dz - ez * dx, R = e.r + extra; if (perp > R || perp < -R) continue;
      let j = n++; while (j > 0 && hT[j - 1] > t) { hE[j] = hE[j - 1]; hT[j] = hT[j - 1]; hP[j] = hP[j - 1]; j--; }
      hE[j] = e; hT[j] = t; hP[j] = perp;
    }
    return n;
  }
  W.muzzleAt = o => { muzzle(); return o.copy(M); }; W.gather = gather; W.hitList = hE; W.hitDist = hT;
  function muzzle() {
    if (p.actor && p.actor.muzzleWorld) { p.actor.muzzleWorld(M, MD); if (Number.isFinite(M.x)) { if ((M.x - p.pos.x) ** 2 + (M.z - p.pos.z) ** 2 < 4) return; } }
    M.set(p.pos.x + p.aimDir.x * 0.75, C.aim.height, p.pos.z + p.aimDir.z * 0.75);
  }
  function rollHead(w, e, t, perp) {
    if (w.sureHead) return true; if (e.noHead) return false;
    const center = 1 - Math.min(1, Math.abs(perp) / (e.r + 0.1)); let c = C.aim.headBase + C.aim.headSteady * p.steady * center + w.s.head;
    if (w.def.pellets > 1) c *= 0.55; if (e.crawler) c *= 1.3; c *= t > w.s.range * 0.7 ? 0.7 : 1; return rng() < c;
  }
  function fall(w, t) { const f = w.def.falloff; if (!f || t <= f[0]) return 1; return lerp(1, f[1], clamp((t - f[0]) / Math.max(1, w.s.range - f[0]), 0, 1)); }

  function fireBullets(w) {
    const s = w.s, d = w.def, ox = p.pos.x, oz = p.pos.z, sp = p.spread * deg, sc = 1 / s.pellets;
    shotId++; w.bounced.clear();
    for (let i = 0; i < s.pellets; i++) {
      const a = p.aimYaw + (rng() + rng() - 1) * sp, dx = Math.sin(a), dz = Math.cos(a);
      const wall = S.col.raycast(ox, oz, dx, dz, s.range); let end = wall ? wall.t : s.range;
      const n = gather(ox, oz, dx, dz, end, 0.1); let left = s.pierce, mul = 1, stopT = -1;
      const grow = w.unique && w.unique.t === 'pierceGrow' ? 1 + w.unique.add : 0.8;
      for (let k = 0; k < n && left > 0; k++) {
        const e = hE[k], t = hT[k], perp = hP[k]; if (!e.alive) continue;
        fresh(w, 'bullet'); O.dx = dx; O.dz = dz; O.perp = perp; O.head = rollHead(w, e, t, perp); O.points = e.shotId !== shotId; e.shotId = shotId;
        HP.set(ox + dx * t, O.head ? e.h * 0.92 : Math.min(C.aim.height, e.h * 0.7), oz + dz * t); O.hx = HP.x; O.hy = HP.y; O.hz = HP.z;
        dealWeapon(e, s.dmg * fall(w, t) * mul, w, sc);
        // dahinter wird es durchs Durchschlagen schwächer
        mul *= grow; left--; stopT = t; if (e.solid) left = 0;
      }
      if (left > 0 || stopT < 0) { if (wall) { HP.set(wall.x, 0.9 + rng() * 0.8, wall.z); NV.set(wall.nx, 0, wall.nz); S.fx.impact(HP, NV, wall.mat || 'concrete', clamp(d.recoil + 0.3, 0.3, 1.2)); if (i === 0) { evImp.mat = wall.mat || 'concrete'; evImp.pos.copy(HP); S.emit('impact', evImp); } } }
      else end = stopT;
      if (d.tracer !== 'none' && (s.pellets <= 2 || i % 2 === 0)) { T.set(ox + dx * end, C.aim.height, oz + dz * end); S.fx.tracer(M, T, w.element || (w.pap ? 'pap' : d.tracer === 'heavy' ? 'sniper' : d.pellets ? 'shotgun' : 'normal')); }
    }
  }

  // ---------- Schuss ----------
  let shotId = 1; const evImp = { mat: '', pos: new Vector3() }, MUZ = { pistole: 'pistol', nashorn: 'revolver', mp: 'smg', sturm: 'rifle', lmg: 'lmg', schrot: 'shotgun', scharf: 'sniper', m79: 'launcher', tesla: 'tesla', tscherenkow: 'tscherenkow', minigun: 'minigun' };
  const evS = { weapon: '', pos: new Vector3(), pap: 0, element: null, kind: '' };
  function kickback(w) {
    const r = w.s.recoil; if (p.actor && p.actor.recoil) p.actor.recoil(r);
    S.cam.kick(-p.aimDir.x, -p.aimDir.z, r * 0.5); if (r > 0.45) S.cam.shake(r * 0.22);
    if (r > 0.6) { p.kx -= p.aimDir.x * r * 1.6; p.kz -= p.aimDir.z * r * 1.6; }
  }
  function shoot(w) {
    const d = w.def, s = w.s;
    if (d.mag && !d.temp) w.mag--;
    if (w.uImpl && w.uImpl.shot) w.uImpl.shot(S, w, w.unique);
    muzzle();
    if (d.type === 'hitscan') fireBullets(w);
    else if (d.type === 'projectile') { const g = d.proj; W.launch({ kind: g.kind, x: M.x, y: M.y, z: M.z, dx: p.aimDir.x, dz: p.aimDir.z, speed: g.speed, vy: g.arc, r: g.r, contact: g.contact, boom: g.boom, dmg: (d.dmg + d.dmgRound * S.round) * s.mul, w, owner: 'p', life: 2.2 }); }
    else if (d.type === 'tesla') fireTesla(w);
    if (d.type !== 'melee') { S.fx.muzzle(M, p.aimDir, MUZ[w.id] || MUZ[d.cls] || 'rifle', w.element ? ELEMENTS[w.element].color : w.pap ? PAP[1].tracer : undefined); if (d.shell && d.shell !== 'none') { NV.set(p.aimDir.z, 0.6, -p.aimDir.x); S.fx.shell(M, NV, d.shell); } }
    kickback(w); w.bloom = Math.min(w.bloom + (d.bloom || 0), 7); p.steady *= 1 - clamp(s.recoil * 0.45, 0, 0.6);
    p.lastShot = S.time; evS.weapon = w.id; evS.pos.copy(M); evS.pap = w.pap; evS.element = w.element; evS.kind = d.cls; S.emit('shot', evS); S.makeNoise(p.pos.x, p.pos.z, 26);
    w.sureHead = false;
  }
  function fireTesla(w) {
    const d = w.def, ox = p.pos.x, oz = p.pos.z; const wall = S.col.raycast(ox, oz, p.aimDir.x, p.aimDir.z, w.s.range), end = wall ? wall.t : w.s.range;
    let best = null, bs = 1e9; for (const e of S.enemies) { if (!e.alive || e.hidden) continue; const dx = e.pos.x - ox, dz = e.pos.z - oz, l = Math.hypot(dx, dz), a = Math.abs(angDiff(p.aimYaw, Math.atan2(dx, dz))); if (l < end + 1 && a < 0.26 + e.r / Math.max(1, l) && e.losOk && l + a * 10 < bs) { bs = l + a * 10; best = e; } }
    if (!best) { T.set(ox + p.aimDir.x * end, 1.2, oz + p.aimDir.z * end); arc(M, T); S.fx.spark(T, UP, 10); return; }
    T.set(best.pos.x, 1.2, best.pos.z); arc(M, T); shotId++; fresh(w, 'shock'); O.points = true; dealWeapon(best, w.s.dmg, w, 1); S.enemySys.stun(best, best.boss ? 0.2 : 1.2, 'shock');
    chained.clear(); chained.add(best); let a = best, dmg = w.s.dmg; const list = [];
    for (let i = 0; i < d.chain + w.pap * 2; i++) { const t = S.enemySys.nearest(a.pos.x, a.pos.z, d.chainRange, chained); if (!t) break; chained.add(t); list.push(t); A.set(a.pos.x, 1.2, a.pos.z); B.set(t.pos.x, 1.2, t.pos.z); arc(A, B); a = t; }
    for (const t of list) { dmg *= d.chainFall; fresh(w, 'shock'); O.points = true; dealWeapon(t, dmg, w, 1); if (t.alive) S.enemySys.stun(t, t.boss ? 0.2 : 1, 'shock'); }
    S.cam.shake(0.3);
  }

  // Flammenkegel und Dauerstrahl (je Tick)
  function flameTick(w) {
    const d = w.def, s = w.s; muzzle(); shotId++;
    for (const e of S.enemies) {
      if (!e.alive || e.hidden) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz); if (l > s.range + e.r) continue;
      if (Math.abs(angDiff(p.aimYaw, Math.atan2(dx, dz))) > d.spread * deg + Math.atan2(e.r, Math.max(0.5, l)) || !e.losOk) continue;
      fresh(w, 'fire'); O.points = S.time - e.lastPoint > 0.35; if (O.points) e.lastPoint = S.time; dealWeapon(e, s.dmg, w, 0.1); if (e.alive) S.enemySys.burn(e, 3, e.maxHp * 0.12 * (e.boss ? 0.05 : 1) + s.dmg, w);
    }
    T.set(M.x + p.aimDir.x * s.range, 1, M.z + p.aimDir.z * s.range); S.fx.flame(M, p.aimDir, s.range); if (w.mag % 5 === 0) S.fx.light(T, '#ff8030', 4, 7, 0.12);
  }
  let beamH = null, beamW = null; const bA = new Vector3(), bB = new Vector3();
  function stopBeam() { if (beamH) { beamH.stop && beamH.stop(); beamH = null; S.emit('beam', { on: false, weapon: beamW, pos: p.pos }); } }
  function beamAim(w) {
    muzzle(); const wall = S.col.raycast(p.pos.x, p.pos.z, p.aimDir.x, p.aimDir.z, w.s.range), end = wall ? wall.t : w.s.range;
    bA.copy(M); bB.set(p.pos.x + p.aimDir.x * end, C.aim.height, p.pos.z + p.aimDir.z * end);
    if (!beamH) { beamH = S.fx.beam(bA, bB, 'tscherenkow', '#3aa0ff'); beamW = w.id; S.emit('beam', { on: true, weapon: w.id, pos: p.pos }); } else if (beamH.set) beamH.set(bA, bB);
    w.beamEnd = end; w.beamWall = wall;
  }
  function beamTick(w) {
    shotId++; const n = gather(p.pos.x, p.pos.z, p.aimDir.x, p.aimDir.z, w.beamEnd, w.def.width);
    for (let k = 0; k < n; k++) { const e = hE[k]; if (!e.alive) continue; fresh(w, 'rad'); O.points = S.time - e.lastPoint > 0.3; if (O.points) e.lastPoint = S.time; dealWeapon(e, w.s.dmg, w, 0.12); if (e.alive) S.enemySys.irradiate(e, 4, e.maxHp * 0.1 * (e.boss ? 0.04 : 1), w); }
    if (w.beamWall && w.mag % 3 === 0) { NV.set(w.beamWall.nx, 0, w.beamWall.nz); S.fx.impact(bB, NV, 'metal', 0.5); }
    S.cam.shake(0.05);
  }

  // ---------- Nahkampf ----------
  let mel = null; const evM = { weapon: '', pos: p.pos };
  W.melee = w => {
    if (mel || p.down) return; const d = w.def; mel = { w, t: d.wind || 0.1, cool: 60 / d.rpm }; p.meleeCd = mel.cool; W.cancelReload();
    if (p.actor && p.actor.play) p.actor.play('melee_p', { layer: 'upper', loop: false, restart: true, speed: 1.3, fade: 0.06 }); evM.weapon = w.id; S.emit('meleeSwing', evM);
    // kleiner Satz nach vorn zum nächsten Ziel
    const t = S.enemySys.nearest(p.pos.x + p.aimDir.x, p.pos.z + p.aimDir.z, 2, null); if (t && d.id !== 'saege') { const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, l = Math.hypot(dx, dz) || 1; if (l > 1.1) { p.kx += dx / l * 5; p.kz += dz / l * 5; } p.wantYaw = p.aimYaw = Math.atan2(dx, dz); p.aimDir.set(dx / l, 0, dz / l); }
  };
  function swing(w) {
    const d = w.def, arc = (w.unique && w.unique.t === 'spin' ? 360 : d.arc) * deg / 2; let hits = 0; shotId++;
    for (const e of S.enemies) {
      if (!e.alive || e.hidden || hits >= d.pierce + w.pap) continue; const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, l = Math.hypot(dx, dz); if (l > d.range + e.r) continue;
      if (l > 0.6 && Math.abs(angDiff(p.aimYaw, Math.atan2(dx, dz))) > arc) continue; if (l > 1.2 && !S.col.los(p.pos.x, p.pos.z, e.pos.x, e.pos.z)) continue;
      hits++; fresh(w, 'melee'); O.dx = dx / (l || 1); O.dz = dz / (l || 1); O.head = !e.noHead && rng() < 0.25; const m = w.s.dmg; w.s.dmg *= p.fx.melee || 1; dealWeapon(e, w.s.dmg, w, d.fuel ? 0.12 : 1); w.s.dmg = m;
    }
    if (hits && !d.fuel) { S.hitstop(C.feel.hitstopMelee); S.cam.shake(0.22); } else if (hits) S.cam.shake(0.08);
    if (hits && d.fuel && p.hp < p.hpCap && w.unique) p.heal(0);
    return hits;
  }

  // ---------- Granaten ----------
  const evT = { id: '', pos: p.pos };
  W.throwGrenade = id => {
    const own = !id; id = id || p.grenadeId; const g = GRENADES[id]; if (!g || p.down || p.throwCd > 0) return false;
    if (own) { if (p.grenades <= 0) { S.emit('denied', { reason: 'grenade' }); return false; } p.grenades--; }
    p.throwCd = 0.7; W.cancelReload(); if (p.actor && p.actor.play) p.actor.play('throw_p', { layer: 'upper', loop: false, restart: true, speed: 1.4 });
    const dist = clamp(p.aimDist || 8, 3, 13), dirx = p.aimDir.x, dirz = p.aimDir.z;
    evT.id = id; S.emit('throw', evT);
    S.after(0.16, () => {
      if (p.dead) return; const t = g.contact ? dist / g.speed : Math.min(0.9, dist / g.speed + 0.15), sp = dist / Math.max(0.25, t);
      W.launch({ kind: g.kind === 'mine' ? 'mine' : g.kind, x: p.pos.x + dirx * 0.4, y: 1.5, z: p.pos.z + dirz * 0.4, dx: dirx, dz: dirz, speed: sp, vy: 9.8 * t * 0.5 - 1.4 / t, r: g.r, contact: g.contact, dmg: g.dmg + g.dmgRound * S.round, owner: 'p', life: g.fuse || 60, fuse: g.fuse, grenade: g, bounce: !g.contact && g.kind !== 'mine', w: null });
    });
    return true;
  };

  // ---------- Geschosse (Spieler und Gegner) ----------
  const projPool = [];
  W.launch = o => {
    if (W.projectiles.length >= lim.projectiles) return null;
    const q = projPool.pop() || { pos: new Vector3() }; q.pos.set(o.x, o.y, o.z); q.kind = o.kind; q.vx = o.dx * o.speed; q.vz = o.dz * o.speed; q.vy = o.vy || 0; q.g = o.vy === undefined || o.flat ? 0 : 9.8;
    q.r = o.r; q.dmg = o.dmg; q.owner = o.owner; q.w = o.w || null; q.life = o.life || 3; q.fuse = o.fuse || 0; q.contact = !!o.contact; q.boom = o.boom || null; q.bounce = !!o.bounce; q.grenade = o.grenade || null; q.stuck = null; q.armT = 0; q.t = 0; q.pool = o.pool || null; q.enemy = o.enemy || null; q.splash = !!o.splash; q.onHit = o.onHit || null; q.dead = false; q.rest = false;
    q.fx = S.fx.proj(o.kind, q.pos); W.projectiles.push(q); return q;
  };
  function endProj(i) { const q = W.projectiles[i]; if (q.fx && q.fx.stop) q.fx.stop(); q.fx = null; W.projectiles.splice(i, 1); projPool.push(q); }
  function detonate(q) {
    const x = q.pos.x, z = q.pos.z;
    if (q.owner === 'p') {
      const g = q.grenade;
      if (g && g.kind === 'molotow') { W.explode(x, z, q.r, q.dmg, 'fire', 'p', q.w); W.hazard({ x, z, r: g.pool.r, time: g.pool.time, kind: 'fire', pct: g.pool.dps, owner: 'p', w: q.w }); }
      else { W.explode(x, z, q.r, q.dmg, q.boom || 'frag', 'p', q.w); if (q.w && q.w.uImpl && q.w.uImpl.boom) q.w.uImpl.boom(S, q.w, q.w.unique, x, z, q.dmg); if (q.w && q.w.element === 'fire') W.hazard({ x, z, r: q.r * 0.7, time: 4, kind: 'fire', pct: 0.25, owner: 'p', w: q.w }); }
    } else {
      if (q.kind === 'acid') { S.fx.explosion(q.pos, q.r + 0.5, 'acid'); } else if (q.splash) { S.fx.dust(q.pos); S.fx.explosion(q.pos, q.r, 'dust'); S.cam.shake(0.25); }
      if (Math.hypot(p.pos.x - x, p.pos.z - z) < q.r + C.player.radius) p.hurt(q.dmg, { kind: q.kind === 'acid' ? 'acidhit' : 'projectile', x: x - q.vx * 0.1, z: z - q.vz * 0.1, enemy: q.enemy, knock: q.splash ? 5 : 1.5 });
      if (q.pool) W.hazard({ x, z, r: q.pool.r, time: q.pool.time, kind: q.pool.kind || 'acid', dps: q.pool.dps, owner: 'e' });
      evE.pos.copy(q.pos); evE.radius = q.r; evE.kind = q.kind; S.emit('explosion', evE);
    }
  }
  function updProj(dt) {
    for (let i = W.projectiles.length - 1; i >= 0; i--) {
      const q = W.projectiles[i]; q.t += dt; q.life -= dt; let boom = false, gone = false;
      if (q.stuck) { if (q.stuck.alive) { q.pos.x = q.stuck.pos.x; q.pos.z = q.stuck.pos.z; } else q.stuck = null; }
      if (q.rest) { // Mine liegt
        q.armT += dt; const g = q.grenade; if (g && g.kind === 'mine' && q.armT > g.arm) { const near = S.enemySys.nearest(q.pos.x, q.pos.z, g.trigger, null); if (near || q.stuck && q.armT > 1.6) boom = true; }
      } else {
        q.vy -= q.g * dt; const st = Math.hypot(q.vx, q.vz) * dt;
        if (st > 0) {
          const dx = q.vx * dt / st, dz = q.vz * dt / st; let hit = S.col.raycast(q.pos.x, q.pos.z, dx, dz, st + 0.12);
          if (q.owner === 'p') {
            if (q.contact || q.grenade && q.grenade.kind === 'mine') { const n = gather(q.pos.x, q.pos.z, dx, dz, st, 0.15); if (n && hT[0] < st + 0.3 && q.pos.y < hE[0].h + 0.4 && !(hit && hit.t < hT[0])) { if (q.contact) boom = true; else { q.stuck = hE[0]; q.rest = true; q.vx = q.vz = 0; } } }
          } else if (!q.lobbed) {
            const px = p.pos.x - q.pos.x, pz = p.pos.z - q.pos.z, t = clamp(px * dx + pz * dz, 0, st), cx = px - dx * t, cz = pz - dz * t;
            if (cx * cx + cz * cz < (Math.min(q.r, 0.6) + C.player.radius) ** 2 && q.pos.y < 2.1) { if (q.onHit) { q.onHit(q); gone = true; } else { q.pos.x += dx * t; q.pos.z += dz * t; boom = true; } }
          }
          if (hit && !boom && !gone) { if (q.bounce) { const dot = q.vx * hit.nx + q.vz * hit.nz; q.vx = (q.vx - 2 * dot * hit.nx) * 0.45; q.vz = (q.vz - 2 * dot * hit.nz) * 0.45; } else if (q.grenade && q.grenade.kind === 'mine') { q.rest = true; q.vx = q.vz = q.vy = 0; } else { q.pos.x = hit.x + hit.nx * 0.1; q.pos.z = hit.z + hit.nz * 0.1; boom = true; } }
          if (!boom && !q.rest) { q.pos.x += q.vx * dt; q.pos.z += q.vz * dt; }
        }
        q.pos.y += q.vy * dt;
        if (q.pos.y <= 0.08) { q.pos.y = 0.08; if (q.bounce) { q.vy = Math.abs(q.vy) * 0.25; q.vx *= 0.25; q.vz *= 0.25; if (q.vy < 0.6) q.vy = 0; } else if (q.grenade && q.grenade.kind === 'mine') { q.rest = true; q.vx = q.vz = 0; } else boom = true; }
      }
      if (q.life <= 0) boom = q.owner === 'p' || q.splash ? true : (gone = true, boom);
      if (q.fx && q.fx.pos && q.fx.pos !== q.pos && q.fx.pos.copy) q.fx.pos.copy(q.pos);
      if (boom || gone) { if (boom) detonate(q); const j = W.projectiles.indexOf(q); if (j >= 0) endProj(j); }
    }
  }

  // ---------- Explosionen ----------
  const evE = { pos: new Vector3(), radius: 0, kind: '' };
  W.explode = (x, z, r, dmg, kind, owner, w = null, o = {}) => {
    evE.pos.set(x, 0.4, z); evE.radius = r; evE.kind = kind; S.fx.explosion(evE.pos, r, kind); S.emit('explosion', evE); S.makeNoise(x, z, 30);
    const pd = Math.hypot(p.pos.x - x, p.pos.z - z); S.cam.shake(clamp((o.small ? 0.25 : 0.8) * (1 - pd / 22), 0, 0.9));
    const list = S.enemies;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i]; if (!e || !e.alive || e.hidden) continue; const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.max(0, Math.hypot(dx, dz) - e.r * 0.6); if (d > r) continue;
      if (d > 1 && !S.col.los(x, z, e.pos.x, e.pos.z)) continue; const f = 1 - 0.6 * (d / r), l = Math.hypot(dx, dz) || 1;
      const ob = { ...fresh2(w, kind === 'fire' ? 'fire' : kind === 'rad' ? 'radblast' : 'explosion'), dx: dx / l, dz: dz / l, knock: (o.small ? 3 : 8) * f, stagger: 1, dismember: o.small ? 0.4 : 1, points: owner === 'p' && !o.noPoints, byPlayer: owner === 'p', gib: f > 0.55 && !o.small, x, z };
      S.enemySys.damage(e, dmg * f * (owner === 'e' ? 1 : 1), ob);
    }
    if (!o.noSelf && pd < r + 0.3 && S.col.los(x, z, p.pos.x, p.pos.z)) p.hurt((o.playerDmg !== undefined ? o.playerDmg : 75) * (1 - 0.6 * pd / r), { kind: 'explosion', self: owner === 'p', x, z, knock: 6 });
  };

  // ---------- Bodenflächen: Säure, Strahlung, Feuer, Gas, Schock ----------
  const hazPool = [];
  W.hazard = o => {
    if (W.hazards.length >= lim.hazards) removeHaz(0);
    // gleiche Fläche an fast gleicher Stelle verlängern statt stapeln
    for (const h of W.hazards) if (h.kind === o.kind && h.owner === o.owner && Math.hypot(h.pos.x - o.x, h.pos.z - o.z) < Math.min(h.r, o.r) * 0.5) { h.t = Math.max(h.t, o.time); h.r = Math.max(h.r, o.r); return h; }
    const h = hazPool.pop() || { pos: new Vector3() }; h.pos.set(o.x, 0.02, o.z); h.r = o.r; h.t = o.time; h.kind = o.kind; h.dps = o.dps || 0; h.pct = o.pct || 0; h.owner = o.owner; h.w = o.w || null; h.tick = 0; h.age = 0; h.follow = o.follow || null;
    h.fx = S.fx.area(h.pos, o.r, o.time, o.kind); W.hazards.push(h);
    return h;
  };
  function removeHaz(i) { const h = W.hazards[i]; if (h.fx && h.fx.stop) h.fx.stop(); h.fx = null; W.hazards.splice(i, 1); hazPool.push(h); }
  function updHaz(dt) {
    for (let i = W.hazards.length - 1; i >= 0; i--) {
      const h = W.hazards[i]; h.t -= dt; h.age += dt; if (h.t <= 0) { removeHaz(i); continue; }
      const dx = p.pos.x - h.pos.x, dz = p.pos.z - h.pos.z;
      if (h.owner === 'e' && h.age > 0.35 && dx * dx + dz * dz < h.r * h.r && p.rolling <= 0) {
        if (h.kind === 'rad') { p.addRad(h.dps * dt); p.hurt(h.dps * 0.35 * dt, { kind: 'rad' }); } else p.hurt(h.dps * dt, { kind: h.kind }); if (h.kind === 'acid') { p.slowT = 0.2; p.slowMul = 0.78; }
      }
      h.tick -= dt; if (h.tick > 0) continue; h.tick = 0.3;
      if (h.kind === 'shock') { A.set(h.pos.x, 1.6, h.pos.z); const t = S.enemySys.nearest(h.pos.x + rng() * 2 - 1, h.pos.z + rng() * 2 - 1, h.r, null); if (t) { B.set(t.pos.x, 1.1, t.pos.z); arc(A, B); } }
      if (h.owner === 'p' || h.kind === 'fire') {
        for (let k = S.enemies.length - 1; k >= 0; k--) { const e = S.enemies[k]; if (!e || !e.alive || e.hidden) continue; const ex = e.pos.x - h.pos.x, ez = e.pos.z - h.pos.z; if (ex * ex + ez * ez > (h.r + e.r * 0.5) ** 2) continue;
          if (h.owner === 'p') { const big = e.boss ? 0.04 : e.def.family === 'mutant' ? 0.4 : 1; W.deal(e, e.maxHp * h.pct * 0.3 * big + (h.w ? h.w.s.dmg * 0.1 : 10), h.w, { src: h.kind, noFx: true, bounce: true }); if (e.alive && h.kind === 'fire') S.enemySys.burn(e, 1.5, e.maxHp * 0.1 * big, h.w); if (e.alive && h.kind === 'shock') S.enemySys.stun(e, e.boss ? 0.05 : 0.5, 'shock'); }
          else if (h.kind === 'fire') S.enemySys.burn(e, 1.5, e.maxHp * 0.08 * (e.boss ? 0 : 1), null); }
      }
    }
  }

  // ---------- Hauptschritt ----------
  let lastFire = false, buffer = 0, dryT = 0, tickAcc = 0; p.throwCd = 0; p.meleeCd = 0;
  W.updateWorld = dt => { updProj(dt); updHaz(dt); for (let i = arcs.length - 1; i >= 0; i--) { const a = arcs[i]; a.t -= dt; if (a.t <= 0) { if (a.h.stop) a.h.stop(); arcs.splice(i, 1); } } };
  W.update = dt => {
    const inp = p.input, w = p.weapon; p.throwCd = Math.max(0, p.throwCd - dt); p.meleeCd = Math.max(0, p.meleeCd - dt); switchT = Math.max(0, switchT - dt); dryT -= dt;
    for (const x of p.weapons) x.cool = Math.max(-0.05, x.cool - dt); if (p.temp) p.temp.cool = Math.max(-0.05, p.temp.cool - dt);
    if (mel) { mel.t -= dt; if (mel.t <= 0) { const m = mel; mel = null; swing(m.w); } }
    if (p.dead) { stopBeam(); W.updateWorld(dt); return; }
    const busy = p.rolling > 0 || p.held > 0 || p.useT > 0 || p.interacting;
    // Wechseln
    if (!p.temp && !p.down) {
      const n = p.weapons.length; let to = -1; if (inp.pressed('swap') && n > 1) to = (p.cur + 1) % n;
      for (let i = 0; i < 3; i++) if (inp.pressed('weapon' + (i + 1)) && i < n) to = i;
      if (p.carry && p.carry.pistolOnly && to >= 0 && p.weapons[to].def.cls !== 'pistole') { S.emit('denied', { reason: 'carry' }); to = -1; }
      if (to >= 0 && to !== p.cur) { W.cancelReload(); p.cur = to; W.equip(); }
    }
    if (inp.pressed('reload')) startReload();
    if (inp.pressed('grenade') && !busy) W.throwGrenade();
    if (inp.pressed('melee') && !busy && p.meleeCd <= 0) W.melee(p.meleeWeapon);
    const cw = p.weapon; let firing = false;
    if (cw) {
      const d = cw.def, s = cw.s, trig = !!inp.fire && !busy && switchT <= 0 && !p.sprinting && (!p.carry || !p.carry.pistolOnly || d.cls === 'pistole');
      const edge = trig && !lastFire; if (edge) buffer = 0.16; else buffer -= dt;
      p.spread = s.spread + cw.bloom + (d.moveSpread || 0) * clamp(p.speed / C.player.walk, 0, 1.3) * (p.steady > 0.3 ? 0.7 : 1); if (p.down) p.spread += 2;
      cw.bloom = Math.max(0, cw.bloom - (4 + s.spread * 1.5) * dt);
      if (d.spin) cw.spinT = clamp(cw.spinT + (trig ? dt : -dt * 2) / d.spin, 0, 1);
      if (p.reloading > 0) { updReload(cw, dt); if (trig && cw.mag > 0 && (d.reloadMode === 'shell' ? edge || !d.shellHold : false) && cw.cool <= 0 && d.reloadMode === 'shell' && (edge || cw.mag >= Math.min(cw.s.mag, 3))) W.cancelReload(); }
      if (trig && p.reloading <= 0) {
        if (s.mag && cw.mag <= 0) { if (edge || dryT <= 0) { dryT = 0.5; if (!startReload()) { S.emit('dryFire', { weapon: cw.id, pos: p.pos }); const o = p.weapons.findIndex(x => x.mag + x.reserve > 0); if (o >= 0 && !p.temp && cw.reserve <= 0 && !p.carry) { p.cur = o; W.equip(); } } } stopBeam(); }
        else if (!d.spin || cw.spinT >= 1) {
          firing = true; const rpm = s.rpm * cw.rateMul, gap = 60 / rpm;
          if (d.type === 'beam') { beamAim(cw); while (cw.cool <= 0 && cw.mag > 0) { cw.cool += gap; if (!d.temp) cw.mag -= (tickAcc = (tickAcc + 1) % 2) ? 1 : 0; beamTick(cw); } if (rng() < dt * 6) S.makeNoise(p.pos.x, p.pos.z, 20); }
          else if (d.type === 'flame') { while (cw.cool <= 0 && cw.mag > 0) { cw.cool += gap; cw.mag--; flameTick(cw); } if (edge || S.time - (cw.evT || 0) > 0.35) { cw.evT = S.time; evS.weapon = cw.id; evS.pos.copy(M); evS.pap = cw.pap; evS.kind = 'flame'; S.emit('shot', evS); S.makeNoise(p.pos.x, p.pos.z, 18); } }
          else if (d.type === 'melee') { while (cw.cool <= 0 && cw.mag > 0) { cw.cool += gap; cw.mag--; swing(cw); } if (edge || S.time - (cw.evT || 0) > 0.35) { cw.evT = S.time; evS.weapon = cw.id; evS.pos.copy(p.pos); evS.kind = 'saw'; S.emit('shot', evS); S.makeNoise(p.pos.x, p.pos.z, 18); } }
          else if (d.auto) { let g = 0; while (cw.cool <= 0 && cw.mag > 0 && g++ < 4) { cw.cool += gap; shoot(cw); } }
          else if (cw.cool <= 0 && (buffer > 0 || edge)) { buffer = 0; cw.cool = gap; shoot(cw); }
          else if (cw.cool <= -0.0 && !edge && cw.cool <= 0) { cw.cool = gap * 1.3; shoot(cw); }
        }
      }
      if (!firing || d.type !== 'beam') stopBeam();
      if (cw.uImpl && cw.uImpl.tick) cw.uImpl.tick(S, cw, cw.unique, dt, firing);
      const auto = !G.settings || G.settings.autoReload !== false; if (auto && s.mag && cw.mag <= 0 && p.reloading <= 0 && cw.reserve > 0 && switchT <= 0 && !busy) startReload();
      lastFire = trig;
    }
    p.firing = firing;
    W.updateWorld(dt);
  };
  W.dispose = () => { stopBeam(); for (const a of arcs) if (a.h.stop) a.h.stop(); arcs.length = 0; while (W.projectiles.length) endProj(W.projectiles.length - 1); while (W.hazards.length) removeHaz(W.hazards.length - 1); };
  return W;
}
