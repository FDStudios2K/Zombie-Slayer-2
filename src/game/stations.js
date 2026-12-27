// Stationen: Türen, Wandwaffen, Asservatenkiste, Perks, Verstärker, Fallen, Strom, Fenster. Liefert S.prompt
import { CONFIG } from '../../data/config.js';
import { WEAPONS, GRENADES } from '../../data/weapons.js';
import { PERKS } from '../../data/perks.js';
import { Vector3, clamp } from './util.js';

const ALIAS = { wallbuy: 'wall', mystery: 'box', tunnelgate: 'radio' }, TRAP = { dampf: 'steam', strom: 'fence', steam: 'steam', fence: 'fence' };

export function createStations(S) {
  const C = CONFIG.station, rng = S.rng, T = { spots: [], list: [], papWeapon: null, papHalf: 0, boxes: [], traps: [], windows: [], doors: {} }, p = S.player, V = new Vector3(), UP = new Vector3(0, 1, 0);
  const at = o => o.pos || o, set = (id, st) => S.lev.setStation(id, st);
  // Bedienpunkt vor dem Gerät
  function front(s, k = 0.55) { const q = at(s), d = (s.solid ? s.solid[1] / 2 : 0.1) + k, y = s.yaw || 0; return { x: q.x + Math.sin(y) * d, z: q.z + Math.cos(y) * d }; }
  /** Bedienpunkt anmelden: get(out) füllt {text,cost,ok} und liefert true, wenn aktiv; hold = Haltedauer (0 = tippen) */
  T.addSpot = o => { T.spots.push(o); return o; };
  T.removeSpot = o => { const i = T.spots.indexOf(o); if (i >= 0) T.spots.splice(i, 1); };
  T.front = front;

  // ---------- Türen ----------
  const doors = S.level.doors || {}; const dl = Array.isArray(doors) ? doors : Object.values(doors); for (const s of S.level.stations || []) if (s.type === 'door' && !dl.some(d => d.id === (s.door || s.id))) dl.push({ ...at(s), ...s, id: s.door || s.id });
  T.openDoor = d => { if (d._open) return; d._open = true; S.lev.openDoor(d.id); S.emit('doorOpen', { id: d.id, pos: { x: d.x, y: 1, z: d.z } }); };
  for (const d0 of dl) {
    if (d0.open) continue; const d = { ...d0, ...(d0.pos ? { x: d0.pos.x, z: d0.pos.z } : {}) }; T.doors[d.id] = d;
    T.addSpot({ id: d.id, type: 'door', x: d.x, z: d.z, r: (d.w || 3) / 2 + 0.75, prio: 0.3, get(o) { if (d._open) return false; if (d.power && !S.power) { o.text = 'Braucht Strom'; o.ok = false; return true; } o.text = d.label || 'Öffnen: ' + (d.name || 'Tür'); o.cost = d.cost ?? C.doorCost; return true; }, use() { if (S.pay(d.cost ?? C.doorCost, d.id)) { T.openDoor(d); S.cam.shake(0.2); } } });
  }
  T.openAll = () => { for (const k in T.doors) T.openDoor(T.doors[k]); };

  // ---------- Strom ----------
  T.setPower = on => { if (S.power === on) return; S.power = on; S.lev.setPower(on ? 1 : 0); if (on) { S.emit('powerOn', {}); S.msg('Strom an', 'Automaten, Verstärker und Fallen laufen', 'good'); S.cam.shake(0.4); } for (const s of T.list) if (['perk', 'pap', 'trap', 'radio'].includes(s.type) || s.power) set(s.id, on ? 'ready' : 'off'); };

  const make = {
    power(s, f) { T.addSpot({ id: s.id, type: 'power', ...f, r: 1.5, hold: C.holdPower, get(o) { if (S.power) return false; o.text = 'Strom einschalten'; return true; }, use() { T.setPower(true); set(s.id, 'active'); } }); },
    wall(s, f) {
      const g = GRENADES[s.weapon], d = WEAPONS[s.weapon]; if (!g && !d) { console.warn('[stations] unbekannte Wandwaffe', s.weapon); return; }
      const cost = s.cost || (g ? 250 : d.cost) || (d && Math.round(d.value * 3 / 50) * 50) || 1000;
      T.addSpot({ id: s.id, type: 'wall', ...f, r: 1.35, get(o) {
        if (g) { if (p.grenades >= g.max && p.grenadeId === s.weapon) return false; o.text = g.name + ' auffüllen'; o.cost = cost; return true; }
        if (d.slot === 'melee') { if (p.meleeWeapon.id === s.weapon) return false; o.text = d.name; o.cost = cost; return true; }
        const h = S.weapons.has(s.weapon); o.cost = h ? (h.pap ? C.papAmmo : Math.round(cost * C.wallAmmo / 10) * 10) : cost; o.text = h ? 'Munition: ' + h.name : d.name; if (h && h.reserve >= h.s.reserve) { o.text = h.name + ': Munition voll'; o.cost = 0; o.ok = false; } return true;
      }, use(o) { if (!S.pay(o.cost, s.weapon)) return; if (g) { p.grenadeId = s.weapon; p.grenades = g.max; } else { const h = S.weapons.has(s.weapon); if (h) { h.reserve = h.s.reserve; h.mag = h.s.mag; } else S.weapons.give(s.weapon); } S.emit('pickup', { item: { id: s.weapon, name: (g || d).name } }); } });
    },
    perk(s, f) {
      const d = PERKS[s.perk]; if (!d) { console.warn('[stations] unbekannter Perk', s.perk); return; } let bought = 0;
      T.addSpot({ id: s.id, type: 'perk', perk: s.perk, ...f, r: 1.4, get(o) {
        if (p.hasPerk(s.perk) || d.max && bought >= d.max) return false; o.text = d.name; o.sub = d.desc; if (d.power && !S.power) { o.text = d.name + ': braucht Strom'; o.ok = false; return true; } if (p.perks.length >= p.perkMax) { o.text = 'Kein Platz für weitere Perks'; o.ok = false; return true; } o.cost = d.cost; return true;
      }, use() { if (S.pay(d.cost, s.perk)) { bought++; p.addPerk(s.perk); p.slowT = 0.7; p.slowMul = 0.5; set(s.id, 'used'); S.after(1, () => set(s.id, 'ready')); if (d.max && bought >= d.max) set(s.id, 'off'); } } });
    },
    pap(s, f) {
      let st = 'idle', w = null, t = 0;
      const cost = () => { const n = C.pap.cost[p.weapon.pap]; return T.papHalf > 0 ? Math.round(n * C.pap.reactorFactor) : n; };
      T.addSpot({ id: s.id, type: 'pap', ...f, r: 1.9, get(o) {
        if (!S.power) { o.text = 'Teilchenbeschleuniger: braucht Strom'; o.ok = false; return true; } if (st === 'busy') { o.text = 'Verstärkung läuft'; o.ok = false; return true; } if (st === 'done') { o.text = 'Nehmen: ' + w.name; return true; }
        const c = p.weapon; if (!c || c.def.temp) return false; if (c.pap >= 3) { o.text = c.name + ' ist voll verstärkt'; o.ok = false; return true; } o.text = c.def.name + ' verstärken (Stufe ' + 'I'.repeat(c.pap + 1) + ')'; o.sub = c.def.pap ? c.def.pap[c.pap] : ''; o.cost = cost(); return true;
      }, use() {
        if (st === 'done') { if (p.weapons.length >= S.weapons.slots()) { const old = p.weapons[p.cur]; p.weapons[p.cur] = w; if (old) S.loot.drop(old.id, 1, p.pos.x, p.pos.z); } else { p.weapons.push(w); p.cur = p.weapons.length - 1; } S.weapons.setPap(w, w.pap); w = null; T.papWeapon = null; st = 'idle'; set(s.id, 'ready'); return; }
        const c = p.weapon; if (!S.pay(cost(), 'pap')) return; w = c; T.papWeapon = w; p.weapons.splice(p.cur, 1); p.cur = 0; w.pap++; w.name = w.def.pap ? w.def.pap[w.pap - 1] : w.name; S.weapons.equip(); st = 'busy'; t = C.pap.time; set(s.id, 'active'); const q = at(s); V.set(q.x, 1.4, q.z); S.fx.light(V, '#4aa8ff', 8, 8, C.pap.time);
      }, tick(dt) { if (st === 'busy') { t -= dt; if (rng() < dt * 14) { const q = at(s); V.set(q.x + rng() * 2 - 1, 1.2, q.z + 0.5); S.fx.spark(V, UP, 4); } if (t <= 0) { st = 'done'; set(s.id, 'open'); S.msg('Waffe fertig', w.name, 'good'); } } } });
    },
    box(s, f) {
      const b = { s, f, active: !!s.start, st: 'idle', t: 0, id: null }; T.boxes.push(b); const ev = { state: '', id: s.id, pos: at(s), weapon: null }; const say = st => { ev.state = st; ev.weapon = b.id; S.emit('box', ev); }; b.say = say;
      T.addSpot({ id: s.id, type: 'box', ...f, r: 1.6, get(o) {
        if (!b.active || b.st === 'move') return false; if (b.st === 'spin') { return false; } if (b.st === 'offer') { o.text = 'Nehmen: ' + WEAPONS[b.id].name; return true; } o.text = 'Asservatenkiste'; o.cost = S.powerups.has('feuerverkauf') ? C.box.saleCost : C.box.cost; return true;
      }, use(o) {
        if (b.st === 'offer') { S.weapons.give(b.id); S.emit('pickup', { item: { id: b.id, name: WEAPONS[b.id].name } }); close('taken'); return; }
        if (!S.pay(o.cost, 'box')) return; b.paid = o.cost; T.boxUses = (T.boxUses || 0) + 1; b.st = 'spin'; b.t = C.box.spin; b.id = null; set(s.id, 'open'); say('open');
      }, tick(dt) {
        if (b.st === 'idle') return; b.t -= dt;
        if (b.st === 'spin' && b.t <= 0) { if (T.boxUses > C.box.minUses && T.boxes.length > 1 && !S.powerups.has('feuerverkauf') && rng() < C.box.moveChance) { b.st = 'move'; b.t = C.box.moveTime; say('warning'); S.addPoints(b.paid, 'refund'); S.msg('Strahlenwarnung', 'Die Kiste verschwindet', 'warn'); set(s.id, 'used'); return; } b.id = roll(); b.st = 'offer'; b.t = C.box.take; say('offer'); }
        else if (b.st === 'offer' && b.t <= 0) close('closed');
        else if (b.st === 'move' && b.t <= 0) { b.st = 'idle'; b.active = false; set(s.id, 'hidden'); T.boxUses = 0; const o = rng.pick(T.boxes.filter(x => x !== b)); o.active = true; set(o.s.id, 'ready'); o.say('arrive'); }
      } });
      function close(st) { b.st = 'idle'; set(s.id, 'closed'); say(st); b.id = null; }
      const roll = () => { const c = Object.entries(WEAPONS).filter(([id, d]) => d.box > 0 && !S.weapons.has(id)); return rng.weighted(c, ([, d]) => d.box * (d.rarity === 'epic' ? 1 + p.luck : 1))[0]; };
    },
    trap(s, f) {
      const kind = TRAP[s.trap] || 'steam', d = C.trap[kind], a = s.area || [at(s).x - 2, at(s).z - 2, 4, 4], x0 = a[0], z0 = a[1], x1 = a[0] + a[2], z1 = a[1] + a[3]; const t = { id: s.id, st: 'ready', t: 0, tick: 0, area: [x0, z0, x1, z1], kind }; T.traps.push(t); const ev = { id: s.id, state: '', kind, pos: { x: (x0 + x1) / 2, y: 1, z: (z0 + z1) / 2 } }; const say = st => { ev.state = st; S.emit('trap', ev); set(s.id, st); };
      T.addSpot({ id: s.id, type: 'trap', ...f, r: 1.4, get(o) { o.text = kind === 'steam' ? 'Dampfstrahl' : 'Elektrozaun'; if (!S.power) { o.text += ': braucht Strom'; o.ok = false; return true; } if (t.st !== 'ready') { o.text += t.st === 'active' ? ' läuft' : ' lädt: ' + Math.ceil(t.t) + ' s'; o.ok = false; return true; } o.cost = s.cost || d.cost; return true; }, use(o) { if (S.pay(o.cost, s.id)) { t.st = 'active'; t.t = d.time; say('active'); if (kind === 'steam') for (let k = 0; k < 4; k++) { V.set(x0 + (k + 0.5) / 4 * (x1 - x0), 0.3, z0 + (0.25 + 0.5 * (k % 2)) * (z1 - z0)); S.fx.steam(V, UP, 1.3, d.time); } } },
        tick(dt) {
          if (t.st === 'ready') return; t.t -= dt; if (t.st === 'cooldown') { if (t.t <= 0) { t.st = 'ready'; say('ready'); } return; } if (t.t <= 0) { t.st = 'cooldown'; t.t = d.cd; say('cooldown'); return; } t.tick -= dt; if (t.tick > 0) return; t.tick = 0.2;
          for (let k = 0; k < 3; k++) { V.set(x0 + rng() * (x1 - x0), 0.6, z0 + rng() * (z1 - z0)); if (kind === 'fence') S.fx.spark(V, UP, 3); }
          for (let i = S.enemies.length - 1; i >= 0; i--) { const e = S.enemies[i]; if (!e || !e.alive || e.hidden || e.pos.x < x0 || e.pos.x > x1 || e.pos.z < z0 || e.pos.z > z1) continue; const k = e.boss ? 0.01 : e.def.family === 'mutant' ? 0.12 : 1; S.enemySys.damage(e, e.maxHp * d.dps * 0.2 * k, trapHit(kind)); if (e.alive) { if (kind === 'fence') S.enemySys.stun(e, 0.35, 'shock'); else e.chillT = 0.4, e.chillK = 0.7; } }
          if (p.pos.x > x0 && p.pos.x < x1 && p.pos.z > z0 && p.pos.z < z1) p.hurt(d.player * 0.2, { kind: 'fire', dot: true });
        } });
    },
    ammo(s, f) { let left = 3; T.addSpot({ id: s.id, type: 'ammo', ...f, r: 1.4, get(o) { if (left <= 0) return false; o.text = 'Munitionskiste'; o.cost = 1500; return true; }, use(o) { if (S.pay(o.cost, 'ammo')) { left--; S.weapons.refill(1, true); if (left <= 0) set(s.id, 'used'); } } }); },
  };
  const trapO = { src: 'trap', byPlayer: true, points: false, w: null, dx: 0, dz: 1, head: false, knock: 0, stagger: 0, dismember: 0.2, perp: 0, noFx: false, bounce: true, weak: null, x: 0, z: 0 }; const trapHit = k => { trapO.src = 'trap'; trapO.weak = null; return trapO; };

  for (const s0 of S.level.stations || []) { const s = { ...s0, type: ALIAS[s0.type] || s0.type }; T.list.push(s); if (make[s.type]) make[s.type](s, front(s)); }
  if (T.boxes.length && !T.boxes.some(b => b.active)) T.boxes[0].active = true; for (const b of T.boxes) set(b.s.id, b.active ? 'ready' : 'hidden');

  // ---------- Fensterbretter ----------
  let plankPts = 0; const evPl = { pos: null, left: 0, by: 'player' }; const planks = new Map();
  T.planks = w => planks.get(w.id) || 0; T.setPlanks = (w, n) => { n = clamp(n, 0, 5); planks.set(w.id, n); S.lev.setBarricade(w.barricade || w.id, n); };
  T.repairAll = () => { for (const w of T.windows) T.setPlanks(w, 5); }; T.newRound = () => { plankPts = 0; };
  for (const w of S.level.spawns || []) if (w.type === 'window') {
    T.windows.push(w); T.setPlanks(w, 5); const i = w.inside || { x: w.pos.x + Math.sin(w.yaw) * 2.2, z: w.pos.z + Math.cos(w.yaw) * 2.2 };
    T.addSpot({ id: w.id, type: 'window', x: i.x, z: i.z, r: 1.35, hold: C.plankTime, repeat: true, prio: 0.6, get(o) { const n = T.planks(w); if (n >= 5 || w.user && w.user.alive && w.user.window === w && w.user.wph === 2) return false; o.text = 'Brett anbringen (' + n + '/5)'; return true; }, use() { const n = T.planks(w) + 1; T.setPlanks(w, n); evPl.pos = w.window || w.pos; evPl.left = n; S.emit('plank', evPl); if (plankPts < CONFIG.points.plankMax) { plankPts += CONFIG.points.plank; S.addPoints(CONFIG.points.plank, 'plank'); } } });
  }

  // ---------- Bedienen: nächster aktiver Punkt ----------
  const pr = { text: '', sub: '', cost: 0, key: 'interact', hold: null, ok: true, station: null, type: '' }, ev = { type: '', id: '', pos: new Vector3() }; let cur = null, holdT = 0, wait = false;
  T.update = dt => {
    const inp = p.input; let best = null, bs = 1e9; for (let i = 0; i < T.spots.length; i++) { const s = T.spots[i]; if (s.tick) s.tick(dt); const dx = s.x - p.pos.x, dz = s.z - p.pos.z, d = Math.hypot(dx, dz); if (d > s.r) continue; const k = d + (s.prio || 0); if (k >= bs) continue; pr.text = pr.sub = ''; pr.cost = 0; pr.ok = true; if (!s.get(pr)) continue; bs = k; best = s; }
    if (!best || p.down || p.dead || p.held > 0) { S.prompt = null; cur = null; holdT = 0; p.interacting = false; if (G_input(inp)) wait = false; return; }
    pr.text = pr.sub = ''; pr.cost = 0; pr.ok = true; best.get(pr); pr.station = best.id; pr.type = best.type; if (pr.ok && pr.cost > S.points) pr.short = true; else pr.short = false; S.prompt = pr;
    if (best !== cur) { cur = best; holdT = 0; }
    const press = inp.pressed('interact'), held = inp.held('interact') || press;
    if (!held) wait = false;
    if (best.hold) { pr.hold = holdT / best.hold; if (held && pr.ok && !wait) { p.interacting = true; holdT += dt; if (p.speed > 2.2 && !best.repeat) holdT = Math.max(0, holdT - dt * 2); if (holdT >= best.hold) { holdT = 0; if (!best.repeat) wait = true; done(best); } } else { p.interacting = false; holdT = Math.max(0, holdT - dt * 2); } }
    else { pr.hold = null; p.interacting = false; if (press) { if (pr.ok) done(best); else S.emit('denied', { reason: 'blocked', id: best.id }); } }
  };
  const G_input = i => !i.held('interact'); function done(s) { ev.type = s.type; ev.id = s.id; ev.pos.set(s.x, 1, s.z); s.use(pr); S.emit('stationUse', ev); }
  T.teleport = z => { const zones = S.level.zones || []; const q = Array.isArray(zones) ? zones.find(o => o.id === z) : zones[z]; if (!q) return false; let x = q.x, y = q.z; if (q.rects) { const r = q.rects[0]; x = (r[0] + r[2]) / 2; y = (r[1] + r[3]) / 2; } const o = { x, z: y }; if (S.nav.nearest) S.nav.nearest(x, y, o); p.pos.set(o.x, 0, o.z); S.col.moveCircle(p.pos, p.r, 0, 0); if (S.nav.setTarget) S.nav.setTarget(o.x, o.z); return true; };
  T.dispose = () => { T.spots.length = 0; S.prompt = null; };
  return T;
}
