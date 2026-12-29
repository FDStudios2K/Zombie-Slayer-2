// Session: ein Einsatz von Start bis Extraktion oder Tod. Verbindet alle Teilsysteme.
import { CONFIG, SKILLS, THREAT, DIFFICULTY } from '../../data/config.js';
import { EMERGENCY, ITEMS } from '../../data/items.js';
import { createRng, clamp, Vector3 } from './util.js';
import { createPlayer } from './player.js';
import { createWeapons } from './weapons.js';
import { createEnemies } from './enemies.js';
import { createBosses } from './bosses.js';
import { createRounds } from './rounds.js';
import { createPowerups } from './powerups.js';
import { createStations } from './stations.js';
import { createQuest } from './quest.js';
import { createExtraction } from './extraction.js';
import { createLoot, gearScore } from './loot.js';
import { createCollision } from './collision.js';
import { createNav } from './nav.js';

const noop = () => {};
const DEAD = { set: noop, stop: noop, pos: null, on: false };
// Fehlende Module (z.B. im Test) durch leere Funktionen ersetzen
const soft = (o, names) => { const r = {}; for (const n of names) r[n] = o && typeof o[n] === 'function' ? o[n].bind(o) : noop; return r; };
const handle = (o, n) => o && typeof o[n] === 'function' ? (...a) => o[n](...a) || DEAD : () => DEAD;

export function createSession(G, opts = {}) {
  if (!G.col && G.level) G.col = G.level.col || (G.level.col = createCollision(G.level));
  if (!G.nav && G.level) G.nav = G.level.nav || createNav(G.level, G.col);
  const rng = createRng(opts.seed ?? (Date.now() & 0xffffffff));
  const fxS = soft(G.fx, ['muzzle', 'tracer', 'shell', 'impact', 'blood', 'gib', 'bloodPool', 'explosion', 'scorch', 'dust', 'spark', 'light', 'damageFlash', 'lowHealth', 'chroma', 'radiation', 'ring', 'laser', 'smoke']);
  for (const n of ['fire', 'acid', 'beam', 'pickupGlow']) fxS[n] = handle(G.fx, n);
  fxS.proj = G.fx && G.fx.proj ? handle(G.fx, 'proj') : (kind, pos) => fxS.pickupGlow(pos, PROJ_COLOR[kind] || '#ffb060');
  // Feinabgleich auf fx.js: Lichtstärke in Candela, Staubstoß, Blitz, Flammenstrahl, Zonenring
  const rawLight = fxS.light, rawBoom = fxS.explosion, rawRing = fxS.ring; fxS.light = (p, c, i, r, d) => rawLight(p, c, i * 8, r, d);
  fxS.explosion = (p, r, k) => { if (k === 'dust') { fxS.dust(p); rawRing(p, r, '#b8b0a0', 0.4, 'wave'); } else rawBoom(p, r, k); };
  fxS.arc = G.fx && G.fx.arc ? (a, b, c, d) => G.fx.arc(a, b, c, d) : null; fxS.zone = handle(G.fx, 'zone'); fxS.steam = handle(G.fx, 'steam'); fxS.smokeH = handle(G.fx, 'smoke');
  fxS.flame = (p, d, len) => { if (G.fx && G.fx.flameJet) G.fx.flameJet(p, d, len); else fxS.muzzle(p, d, 'flame'); };
  fxS.desaturate = v => { if (G.fx && G.fx.desaturate) G.fx.desaturate(v); };
  // Bodenflächen: Säure = Pfütze, Strahlung/Gas = Schwaden mit farbigem Rand
  fxS.area = (p, r, t, kind) => {
    if (kind === 'fire') return fxS.fire(p, Math.min(1.6, r * 0.6), t); if (kind === 'acid') return fxS.acid(p, r, t); if (kind === 'shock') return fxS.zone(p, r, '#7fd4ff');
    const a = fxS.smokeH(p, r * 0.9, t), b = fxS.zone(p, r, kind === 'rad' ? '#3f9dff' : '#9fae4a'); return { pos: p, set: noop, stop() { a.stop && a.stop(); b.stop && b.stop(); } };
  };
  const camS = soft(G.gfx && G.gfx.cam, ['follow', 'shake', 'kick']);
  const levS = soft(G.level, ['setPower', 'openDoor', 'setBarricade', 'setCutaway', 'setStation']);

  const fxP = new Vector3();
  const S = {
    G, cfg: CONFIG, rng, opts, level: G.level, nav: G.nav, col: G.col || G.collision,
    fx: fxS, cam: camS, lev: levS,
    device: (G.input && G.input.device) || 'mouse',
    sandbox: !!opts.sandbox, mapId: opts.mapId || 'akw',
    time: 0, dt: 0, timeScale: 1, paused: false, ended: false,
    state: 'pause', round: Math.max(1, opts.startRound | 0 || 1), startRound: Math.max(1, opts.startRound | 0 || 1),
    points: 0, pointsTotal: 0, kills: 0, heads: 0, bossKills: 0, money: 0, left: 0,
    power: false, zone: null, boss: null, bosses: [], activePowerups: [], prompt: null, bag: [], noise: { x: 0, z: 0, t: -99, r: 0 },
    enemies: [], skills: opts.skills || (G.save && G.save.data && G.save.data.skills) || {},
    diffId: DIFFICULTY[opts.difficulty] ? opts.difficulty : 'normal', diff: DIFFICULTY[opts.difficulty] || DIFFICULTY.normal,
    owned: new Set(opts.owned || []), finds: new Set(), streak: opts.streak | 0,
    loadout: normLoadout(opts.loadout), killer: null, result: null,
    god: false, freeze: false, speedMul: 1, maxAlive: 24,
  };
  S.score = gearScore(S.loadout);
  S.threat = clamp(1 + THREAT.perScore * S.score, 1, THREAT.max);
  S.threatK = S.threat - 1;
  S.maxAlive = S.sandbox ? CONFIG.limits.alive.sandbox : (G.quality && (G.quality.maxAlive || G.quality.crowd && G.quality.crowd.maxAlive)) || (S.device === 'touch' ? CONFIG.limits.alive.touch : CONFIG.limits.alive.pc);
  S.skill = (id, key) => (S.skills[id] || 0) * (SKILLS[id] ? SKILLS[id][key] : 0);
  S.emit = (n, d) => { if (G.events) G.events.emit(n, d); };

  // ---- Zeitgeber (Spielzeit, hält bei Pause an) ----
  const timers = [];
  S.after = (t, fn) => { const o = { t: S.time + t, fn }; timers.push(o); return o; };
  S.cancel = o => { const i = timers.indexOf(o); if (i >= 0) timers.splice(i, 1); };

  // ---- Wucht: Hitstop und Zeitlupe ----
  let stop = 0, stopCd = 0, slowT = 0, slowMul = 1;
  S.hitstop = t => { if (stopCd <= 0) { stop = Math.max(stop, t); stopCd = CONFIG.feel.hitstopGap; } };
  S.slowmo = (mul, t) => { slowMul = mul; slowT = t; };

  // ---- Punkte und Nachrichten ----
  const evP = { delta: 0, total: 0, why: '' };
  S.addPoints = (n, why = '') => {
    if (!n) return;
    if (n > 0 && S.powerups && S.powerups.has('doppelpunkte') && why !== 'cost') n *= 2;
    n = Math.round(n); S.points = Math.max(0, S.points + n); if (n > 0) S.pointsTotal += n;
    evP.delta = n; evP.total = S.points; evP.why = why; S.emit('points', evP);
  };
  S.pay = (cost, id) => {
    if (S.points < cost) { S.emit('denied', { reason: 'points', cost, id }); return false; }
    if (cost) { S.points -= cost; evP.delta = -cost; evP.total = S.points; evP.why = 'cost'; S.emit('points', evP); }
    S.emit('purchase', { id, cost }); return true;
  };
  S.msg = (text, sub = '', kind = 'info') => S.emit('message', { text, sub, kind });
  S.makeNoise = (x, z, r) => { const n = S.noise; if (r >= n.r || S.time - n.t > 0.5) { n.x = x; n.z = z; n.r = r; n.t = S.time; } };

  if (S.nav && S.nav.setTarget) { const sp = G.level.playerSpawn.pos || G.level.playerSpawn; S.nav.setTarget(sp.x, sp.z); }

  // ---- Teilsysteme (Reihenfolge wichtig) ----
  S.loot = createLoot(S);
  S.player = createPlayer(S, opts.character);
  S.weapons = createWeapons(S);
  S.enemySys = createEnemies(S);
  S.bossSys = createBosses(S);
  S.powerups = createPowerups(S);
  S.stations = createStations(S);
  S.quest = createQuest(S);
  S.extraction = createExtraction(S);
  S.rounds = createRounds(S);
  S.player.setup();

  S.points = CONFIG.points.start + S.skill('startpunkte', 'points');
  // Wer später einsteigt, bekommt ein Startpolster statt Runde-1-Geld
  if (S.startRound > 1) S.points += Math.min(6000, (S.startRound - 1) * 350);
  S.pointsTotal = S.points;

  const listenerPos = new Vector3(), v = new Vector3(), la = new Vector3(), lb = new Vector3();
  // Notnagel: Steht der Spieler irgendwo, wohin kein Gegner kommen kann, geht es zurück zur letzten guten Stelle
  S.safe = { x: 0, z: 0 }; S.rescue = () => { if (S.safe.x || S.safe.z) S.player.pos.set(S.safe.x, 0, S.safe.z); };
  // Laserpunkt der eigenen Waffe: zeigt beim Zielen, wo die Kugel ankommt
  S.laser = () => {
    const p = S.player, w = p.weapon, on = p.aiming && w && !p.sprinting && !p.down && !p.dead && p.reloading <= 0 && w.def.type !== 'melee' && w.def.type !== 'flame' && w.def.type !== 'beam' && !(G.settings && G.settings.laser === false);
    if (!on) { fxS.laser(la, lb, false); return; } S.weapons.muzzleAt(la); const h = S.col.raycast(p.pos.x, p.pos.z, p.aimDir.x, p.aimDir.z, w.s.range); let d = h ? h.t : w.s.range; if (S.weapons.gather(p.pos.x, p.pos.z, p.aimDir.x, p.aimDir.z, d, 0) > 0) d = Math.max(0.6, S.weapons.hitDist[0] - 0.2); lb.set(p.pos.x + p.aimDir.x * d, CONFIG.aim.height, p.pos.z + p.aimDir.z * d); fxS.laser(la, lb, true);
  };
  S.update = realDt => {
    if (S.paused || S.ended && !S.afterglow) { S.timeScale = S.paused ? 0 : 1; return; }
    realDt = Math.min(realDt || 0, 0.05);
    stopCd -= realDt;
    let ts = 1;
    if (stop > 0) { stop -= realDt; ts = 0.04; } else if (slowT > 0) { slowT -= realDt; ts = slowMul + (1 - slowMul) * clamp(1 - slowT / 0.25, 0, 1); }
    S.timeScale = ts;
    const dt = realDt * ts; S.dt = dt; S.time += dt; G.time = S.time; G.dt = dt;
    for (let i = timers.length - 1; i >= 0; i--) { const o = timers[i]; if (o && S.time >= o.t) { timers.splice(i, 1); o.fn(); } }
    if (S.ended) { S.enemySys.update(dt); S.weapons.updateWorld(dt); return; }
    if (S.nav && S.nav.update) S.nav.update(S.player.pos.x, S.player.pos.z);
    S.player.update(dt, realDt);
    S.stations.update(dt);
    S.weapons.update(dt);
    S.enemySys.update(dt);
    S.bossSys.update(dt);
    S.loot.update(dt);
    S.powerups.update(dt);
    S.quest.update(dt);
    S.extraction.update(dt);
    S.rounds.update(dt);
    if (S.level && S.level.zoneAt) S.zone = S.level.zoneAt(S.player.pos.x, S.player.pos.z);
    // Kamera, Ton, Sicht
    const p = S.player;
    camS.follow(p.pos, p.aimDir, realDt);
    if (G.gfx) {
      S.laser(); if (G.gfx.setLosOrigin) G.gfx.setLosOrigin(p.pos.x, p.pos.z);
      const fl = G.gfx.flashlight; if (fl && fl.setPose) { fl.on = p.light && !p.dead; const a = p.actor, k = a && a.hold_ && a.hold_.grip === 'pistol' ? a.readyW || 0 : 0; let f = 0.25; if (k > 0.01) { const h = S.col.raycast(p.pos.x, p.pos.z, p.aimDir.x, p.aimDir.z, 1.3); f += (Math.max(0.25, Math.min(Math.hypot(a.muzzleP.x - p.pos.x, a.muzzleP.z - p.pos.z) + 0.04, h ? h.t - 0.1 : 1.2)) - 0.25) * k; }   // Pistole im Anschlag: Licht sitzt an der Muendung
        v.set(p.pos.x + p.aimDir.x * f, 1.45, p.pos.z + p.aimDir.z * f); fl.setPose(v, p.aimDir); }
    }
    if (G.camera) levS.setCutaway(p.pos, G.camera.position);
    if (G.audio) { listenerPos.copy(p.pos); if (G.audio.setListener) G.audio.setListener(listenerPos); if (G.audio.heartbeat) G.audio.heartbeat(p.down ? 1 : clamp(1 - p.hp / (p.maxHp * 0.45), 0, 1)); }
  };

  // ---- Ende ----
  S.end = result => {
    if (S.ended) return S.result;
    const doneRound = Math.max(1, S.state === 'pause' && S.round > S.startRound ? S.round - 1 : S.round);
    S.ended = true; S.afterglow = result === 'dead'; S.state = 'ended';
    if (S.stations.papWeapon) { S.player.weapons.push(S.stations.papWeapon); S.stations.papWeapon = null; }
    const p = S.player, gross = Math.round(S.money * S.diff.euro), won = result === 'extracted', loot = S.loot.value();
    if (won) for (const w of p.weapons) if (!w.def.temp && !S.owned.has(w.id)) S.finds.add(w.id); if (won && p.meleeWeapon && p.meleeWeapon.id !== CONFIG.player.melee && !S.owned.has(p.meleeWeapon.id)) S.finds.add(p.meleeWeapon.id);
    const bonus = won ? Math.round(Math.min(S.streak, CONFIG.money.streakMax) * CONFIG.money.streak * 100) / 100 : 0;
    const summary = {
      result, round: doneRound, startRound: S.startRound, difficulty: S.diffId, kills: S.kills, headshots: S.heads, heads: S.heads, bosses: S.bossKills,
      time: Math.round(S.time), points: S.pointsTotal, euro: gross, loot, bonus, streak: S.streak, kept: won ? Math.round((gross + loot) * (1 + bonus)) : Math.round(gross * CONFIG.money.deathKeep),
      bag: S.bag.map(i => ({ ...i })), finds: [...S.finds], quest: S.quest.done, killer: S.killer, threat: S.threat,
      nextRound: won ? doneRound + 1 : Math.max(1, S.startRound - CONFIG.next.deathBack),
    };
    S.result = summary;
    S.emit('sessionEnd', { result, summary });
    return summary;
  };
  S.dispose = () => {
    S.ended = true; S.afterglow = false; timers.length = 0;
    for (const k of ['weapons', 'loot', 'stations', 'quest', 'extraction', 'bossSys', 'enemySys', 'player']) if (S[k].dispose) S[k].dispose();
    fxS.lowHealth(0); fxS.radiation(0); fxS.chroma(0); fxS.desaturate(0); fxS.laser(fxP, fxP, false);
  };

  // ---- Schnittstelle für die Sandbox ----
  S.api = {
    get god() { return S.god; }, set god(v) { S.god = !!v; },
    get freeze() { return S.freeze; }, set freeze(v) { S.freeze = !!v; },
    giveWeapon: (id, pap = 0) => S.weapons.give(id, pap), giveItem: (id, n) => S.loot.add(id, n), equip: id => sandboxEquip(S, id), spawnNear: (id, n) => sandboxSpawn(S, id, n),
    givePerk: id => S.player.addPerk(id), giveGrenades: n => { S.player.grenades += n; },
    spawn: (id, n = 1) => { let c = 0; for (let i = 0; i < n; i++) if (S.rounds.spawnOne(id, { extra: true, force: true })) c++; return c; },
    spawnAt: (id, x, z) => S.enemySys.spawn(id, { x, z, extra: true }),
    killAll: () => S.enemySys.killAll(), clear: () => { S.enemySys.clear(); S.bosses.length = 0; S.boss = null; },
    setRound: n => S.rounds.jump(n), spawning: on => { S.rounds.enabled = on; },
    togglePower: () => S.stations.setPower(!S.power), givePoints: (n = 5000) => S.addPoints(n, 'cheat'),
    giveParts: () => S.quest.giveAll(), quest: step => S.quest.goto(step),
    dropPowerup: id => S.powerups.drop(id, S.player.pos.x + S.player.aimDir.x * 2, S.player.pos.z + S.player.aimDir.z * 2),
    teleport: z => S.stations.teleport(z), setSpeed: m => { S.speedMul = m; },
    openAll: () => S.stations.openAll(), heal: () => S.player.heal(9999), hurt: n => S.player.hurt(n, { kind: 'cheat' }),
    extractReady: () => S.extraction.unlock(), setMaxAlive: n => { S.maxAlive = n; },
  };
  S.rounds.begin();
  return S;
}

// Sandbox: Gegenstand gleich benutzbar machen (anlegen, in den Gürtel, sonst zur Beute)
function sandboxEquip(S, id) {
  const p = S.player, d = ITEMS[id]; if (!d) return false;
  if (p.wear(id)) return 'angelegt';
  if (d.kind !== 'use') { S.loot.add(id, 1); return 'bei der Beute'; }
  let i = p.belt.findIndex(b => b && (d.grenade ? b.linked : b.id === id)); if (i < 0) i = p.belt.findIndex(b => !b); if (i < 0) i = p.belt[0].linked ? 1 : 0;
  p.belt[i] = { id, n: d.stack || 1 }; if (d.grenade) { p.grenadeId = d.grenade; p.grenades = d.stack || 1; p.belt[i].linked = true; }
  return 'im Gürtel';
}
// Sandbox: Gegner in Sichtweite auf freien Boden setzen, zuerst links vom Spieler, weil rechts die Tafel liegt
function sandboxSpawn(S, id, n = 1) {
  const p = S.player.pos, spots = [];
  for (let r = 3.5; r < 22 && spots.length < Math.max(n, 40); r += 1.3) for (let k = 0, m = Math.ceil(r * 3.2); k < m && spots.length < Math.max(n, 40); k++) {
    const a = Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) / m * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (S.nav.isFree(x, z) && S.nav.reachable(x, z) && (r > 14 || S.col.los(p.x, p.z, x, z))) spots.push([x, z]);
  }
  if (S.enemySys.def(id)?.family === 'boss') { const q = spots.find(o => Math.hypot(o[0] - p.x, o[1] - p.z) > 5) || spots[0]; return S.bossSys.spawn(id, q ? { at: { pos: { x: q[0], z: q[1] } } } : {}) ? 1 : 0; }
  let c = 0; for (let i = 0; i < n; i++) { const q = spots[i] || spots[0]; if (q ? S.enemySys.spawn(id, { x: q[0], z: q[1], extra: true }) : S.rounds.spawnOne(id, { extra: true, force: true })) c++; }
  return c;
}

const PROJ_COLOR = { acid: '#9ad03a', axe: '#c8c0b0', rubble: '#8a8478', flesh: '#b04030', frag: '#b0b0a0', grenade40: '#ffb060', molotow: '#ff8a30', mine: '#ff3020', hook: '#b0b0b0' };

// Ausrüstung aus UI/Lager in eine einheitliche Form bringen
export function normLoadout(L) {
  const E = EMERGENCY, i = o => !o ? null : typeof o === 'string' ? { id: o } : o;
  if (!L) L = E;
  const belt = L.belt || [L.belt1, L.belt2];
  const r = { primary: i(L.primary), secondary: i(L.secondary), melee: i(L.melee) || { id: E.melee }, vest: i(L.vest), helmet: i(L.helmet), backpack: i(L.backpack) || { ...E.backpack }, belt: [i(belt[0]), i(belt[1])], talisman: i(L.talisman) };
  if (!r.primary && !r.secondary) r.primary = { ...E.primary };
  return r;
}
export default createSession;
