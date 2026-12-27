// Seitenmission "Reaktor anfahren": Teile suchen, einbauen, Ventile, Verteidigung, Strahlenwaffe bauen
import { QUEST } from '../../data/quest.js';
import { CONFIG } from '../../data/config.js';
import { Vector3 } from './util.js';

export function createQuest(S) {
  const p = S.player, ST = S.stations, rng = S.rng, steps = QUEST.steps.map(s => s.id), V = new Vector3(), pos = o => o.pos || o;
  const Q = { step: 'power', index: 0, done: false, text: QUEST.steps[0].text, parts: {}, valves: [], defend: null, marker: null, spots: {} };
  const ids = Object.keys(QUEST.parts); for (const id of ids) Q.parts[id] = 'missing';
  const goto = id => { const i = steps.indexOf(id); if (i <= Q.index && id !== Q.step && i >= 0 && i < Q.index) { /* zurück erlaubt (Fehlschlag) */ } Q.index = i; Q.step = id; Q.text = QUEST.steps[i].text; S.emit('questStep', { step: id, text: Q.text, index: i }); S.msg(QUEST.name, Q.text, 'quest'); };
  const all = st => ids.every(i => Q.parts[i] === st || st === 'found' && Q.parts[i] === 'installed');

  // ---------- Teile ----------
  const spots = S.level.questSpots || [];
  function carryStart(id) { const d = QUEST.parts[id]; p.carry = { id, rad: d.rad, move: d.move, pistolOnly: d.pistolOnly }; const i = p.weapons.findIndex(w => w.def.cls === 'pistole'); if (d.pistolOnly && i >= 0) { p.cur = i; S.weapons.equip(); } S.msg(d.name, 'Verstrahlt dich. Ablegen mit Waffenwechsel', 'warn'); }
  function place(id, x, z) {
    const d = QUEST.parts[id]; V.set(x, 0.05, z); const o = Q.spots[id] = { x, z, fx: S.fx.pickupGlow(new Vector3(x, 0.05, z), d.carry ? '#4aa8ff' : '#e8c070') };
    o.spot = ST.addSpot({ id: 'teil_' + id, type: 'part', x, z, r: 1.6, hold: 0.5, prio: -0.3, get(u) { if (p.carry) return false; u.text = 'Aufheben: ' + d.name; return true; }, use() { clear(id); if (d.carry) { Q.parts[id] = 'carried'; carryStart(id); } else Q.parts[id] = 'found'; S.emit('partFound', { id, name: d.name }); if (Q.step === 'parts') check(); } });
  }
  function clear(id) { const o = Q.spots[id]; if (!o) return; if (o.fx && o.fx.stop) o.fx.stop(); ST.removeSpot(o.spot); Q.spots[id] = null; }
  for (const id of ids) { let c = spots.filter(s => s.part === id); if (!c.length) c = spots.filter(s => !s.part); if (!c.length) continue; const s = rng.pick(c), q = pos(s); place(id, q.x, q.z); }
  const check = () => { if (ids.every(i => Q.parts[i] !== 'missing')) goto('install'); };

  // ---------- Einbau, Pult, Ventile, Werkbank ----------
  const stat = t => ST.list.filter(s => s.type === t); let reactor = S.level.reactor && pos(S.level.reactor);
  for (const s of stat('install')) { const f = ST.front(s), id = s.part; if (!QUEST.parts[id]) continue; if (id === 'antrieb' && !reactor) reactor = { x: f.x, z: f.z };
    ST.addSpot({ id: s.id, type: 'install', ...f, r: 1.6, hold: QUEST.installTime, get(o) { const st = Q.parts[id]; if (st === 'installed') return false; if (!S.power) { o.text = 'Braucht Strom'; o.ok = false; return true; } if (st === 'missing') { o.text = 'Es fehlt: ' + QUEST.parts[id].name; o.ok = false; return true; } o.text = s.label || 'Einbauen'; return true; }, use() { Q.parts[id] = 'installed'; if (p.carry && p.carry.id === id) p.carry = null; S.lev.setStation(s.id, 'installed'); S.rounds.reinforce(null, QUEST.installWave); S.cam.shake(0.25); S.msg(QUEST.parts[id].name, 'eingebaut', 'good'); if (all('installed')) goto('valves'); else if (Q.step === 'parts') check(); } }); }
  let vT = 0, vRun = false, vNext = 0; const valveSt = stat('valve');
  function order() { Q.valves = rng.shuffle(valveSt.slice()).slice(0, QUEST.valves.count).map((s, i) => ({ id: s.id, label: s.label || 'Ventil ' + (i + 1), done: false, next: i === 0, s })); vNext = 0; for (const v of Q.valves) S.lev.setStation(v.id, 'ready'); if (Q.valves[0]) S.lev.setStation(Q.valves[0].id, 'next'); }
  const startup = stat('startup')[0] || stat('install').find(s => s.part === 'platine');
  if (startup) ST.addSpot({ id: startup.id + '_start', type: 'startup', ...ST.front(startup), r: 1.6, hold: 1.2, prio: -0.1, get(o) { if (Q.step !== 'valves' || vRun) return false; o.text = startup.type === 'startup' ? startup.label : 'Reaktor anfahren'; return true; }, use() { order(); vRun = true; vT = QUEST.valves.limit; S.msg('Ventilreihenfolge', Q.valves.map(v => v.label).join(' > '), 'quest'); S.emit('questStep', { step: 'valves', text: Q.text, order: Q.valves.map(v => v.label) }); } });
  for (const s of valveSt) ST.addSpot({ id: s.id, type: 'valve', ...ST.front(s), r: 1.5, hold: QUEST.valves.time, get(o) { if (!vRun) return false; const v = Q.valves.find(x => x.id === s.id); if (!v || v.done) return false; o.text = s.label || 'Ventil'; return true; }, use() {
    const i = Q.valves.findIndex(v => v.id === s.id), ok = i === vNext; S.emit('valve', { ok, id: s.id }); if (!ok) { fail('Falsches Ventil'); return; } Q.valves[i].done = true; Q.valves[i].next = false; S.lev.setStation(s.id, 'active'); vNext++; if (vNext >= Q.valves.length) { vRun = false; startDefend(); } else { Q.valves[vNext].next = true; S.lev.setStation(Q.valves[vNext].id, 'next'); } } });
  function fail(why) { vRun = false; Q.valves = []; for (const s of valveSt) S.lev.setStation(s.id, 'closed'); S.rounds.reinforce(null, QUEST.valves.penaltyWave); S.msg(why, 'Am Leitstand neu starten', 'warn'); S.emit('questStep', { step: 'valves', text: Q.text, failed: true }); }

  const DF = QUEST.defend, glow = v => { if (S.level.setPoolGlow) S.level.setPoolGlow(v); };
  function startDefend() { if (!reactor) { goto('craft'); return; } goto('defend'); Q.defend = { timer: DF.time, hp: DF.reactorHp, max: DF.reactorHp, away: false }; S.rounds.pressure = DF.spawnMul; glow(1.4); S.lev.setStation('reaktor', 'active'); }
  const craft = stat('craft')[0];
  if (craft) ST.addSpot({ id: craft.id, type: 'craft', ...ST.front(craft), r: 1.7, hold: QUEST.craftTime, get(o) { if (Q.step !== 'craft') return false; o.text = craft.label || 'Zusammenbauen'; return true; }, use() { S.weapons.give(QUEST.reward.weapon); Q.done = true; goto('done'); S.addPoints(QUEST.reward.points, 'quest'); S.money += CONFIG.money.quest; S.lev.setStation(craft.id, 'used'); S.cam.shake(0.5); } });

  // ---------- Schritt ----------
  Q.update = dt => {
    if (Q.step === 'power' && S.power) { goto('parts'); check(); }
    if (p.carry && (p.down || p.input.pressed('swap') && S.time - (Q.liftT || 0) > 0.6)) { const id = p.carry.id; p.carry = null; Q.parts[id] = 'missing'; place(id, p.pos.x, p.pos.z); if (Q.step === 'install' && ids.some(i => Q.parts[i] === 'missing')) { Q.step = 'parts'; Q.index = 1; Q.text = QUEST.steps[1].text; } }
    if (vRun) { vT -= dt; Q.valveTime = vT; if (vT <= 0) fail('Zeit abgelaufen'); }
    if (Q.step === 'defend' && Q.defend) {
      const d = Q.defend, dist = Math.hypot(p.pos.x - reactor.x, p.pos.z - reactor.z); d.away = dist > DF.radius && S.zone !== DF.zone; if (!d.away) d.timer -= dt; let n = 0; for (const e of S.enemies) if (e.alive && Math.hypot(e.pos.x - reactor.x, e.pos.z - reactor.z) < 4) n++; d.hp -= dt * (n * DF.zombieDps * 0.35 + (d.away ? 45 : 0)); glow(1.4 + 1.2 * (1 - d.timer / DF.time));
      if (d.hp <= 0) { Q.defend = null; S.rounds.pressure = 0; goto('valves'); S.msg('Notabschaltung', 'Reaktor am Leitstand neu anfahren', 'warn'); }
      else if (d.timer <= 0) { Q.defend = null; S.rounds.pressure = 0; ST.papHalf = QUEST.reward.papRounds; glow(2.6); V.set(reactor.x, 0.5, reactor.z); S.fx.light(V, '#3a9cff', 20, 25, 1.5); S.cam.shake(0.8); goto('craft'); S.msg('Reaktor läuft', 'Verstärker zum halben Preis', 'good'); }
    }
    // Zielmarke für die Anzeige
    const t = Q.step === 'craft' ? craft : Q.step === 'defend' ? reactor : Q.step === 'valves' ? (vRun ? Q.valves[vNext] && Q.valves[vNext].s : startup) : p.carry ? stat('install').find(s => s.part === p.carry.id) : null; Q.marker = t ? pos(t) : null;
  };
  Q.roundEnd = () => { if (ST.papHalf > 0 && Q.step !== 'defend') ST.papHalf--; };
  Q.giveAll = () => { for (const id of ids) if (Q.parts[id] === 'missing') { clear(id); Q.parts[id] = 'found'; } if (Q.step === 'parts') check(); };
  Q.goto = id => { if (steps.includes(id)) { if (steps.indexOf(id) > 1) for (const i of ids) { clear(i); Q.parts[i] = id === 'install' ? 'found' : 'installed'; } if (id === 'defend') startDefend(); else goto(id); } };
  Q.dispose = () => { for (const id of ids) clear(id); };
  return Q;
}
