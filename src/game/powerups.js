// Powerups: Fallen lassen, Aufsammeln, Wirkung
import { CONFIG } from '../../data/config.js';
import { POWERUPS } from '../../data/powerups.js';
import { Vector3 } from './util.js';

export function createPowerups(S) {
  const C = CONFIG.drops, rng = S.rng, U = {}, ids = Object.keys(POWERUPS), V = new Vector3(); let dropped = 0, last = null, bag = [], nextAt = 2200;
  const ev = { id: '', state: '', pos: new Vector3() }, active = S.activePowerups;
  const emit = (id, state, pos) => { ev.id = id; ev.state = state; if (pos) ev.pos.copy(pos); S.emit('powerup', ev); };
  U.has = id => { for (let i = 0; i < active.length; i++) if (active[i].id === id) return true; return false; };
  U.newRound = () => { dropped = 0; };
  U.drop = (id, x, z) => { const d = POWERUPS[id]; if (!d) return null; const o = S.loot.spawn('powerup', id, 1, x, z, C.life, d.color); emit(id, 'spawn', o.pos); return o; };
  // Gemischter Beutel statt reinem Zufall: jedes Powerup kommt mal dran
  const next = () => { if (!bag.length) { for (const i of ids) if (S.round >= POWERUPS[i].from && (i !== last)) { const n = Math.max(1, Math.round(POWERUPS[i].weight / 4)); for (let k = 0; k < n; k++) bag.push(i); } rng.shuffle(bag); } return last = bag.pop(); };
  U.tryDrop = (x, z) => { if (dropped >= C.powerupMaxRound) return false; const due = S.pointsTotal > nextAt; if (!due && rng() > C.powerup * (1 + S.player.luck * 0.3)) return false; if (due) nextAt = S.pointsTotal + 2200 * Math.pow(1.14, S.round - S.startRound + 1) * 1.6; dropped++; U.drop(next(), x, z); return true; };
  U.collect = (id, pos) => {
    const d = POWERUPS[id]; if (!d) return; emit(id, 'take', pos); S.msg(d.name, '', 'powerup');
    if (d.time) { const a = active.find(x => x.id === id); if (a) a.left = d.time; else { active.push({ id, left: d.time, dur: d.time, name: d.name }); if (d.weapon) S.weapons.setTemp(d.weapon, true); } }
    if (id === 'munition') { S.weapons.refill(1, true); S.weapons.roundRefill(); }
    else if (id === 'kernschmelze') { S.fx.damageFlash(0.6); S.cam.shake(1); V.set(S.player.pos.x, 0, S.player.pos.z); S.fx.light(V, '#9fd8ff', 20, 30, 0.6); S.emit('explosion', { pos: V, radius: 30, kind: 'nuke' }); S.enemySys.killAll({ src: 'nuke', byPlayer: true, w: null, head: false }); S.addPoints(CONFIG.points.nuke, 'nuke'); }
    else if (id === 'zimmermann') { S.stations.repairAll(); S.addPoints(CONFIG.points.carpenter, 'carpenter'); }
    else if (id === 'blutgeld') { const n = Math.round(rng.range(d.euro[0], d.euro[1]) * (1 + S.round * 0.05)); S.money += n; S.msg('+' + n + ' Euro', '', 'money'); }
  };
  U.update = dt => { for (let i = active.length - 1; i >= 0; i--) { const a = active[i]; a.left -= dt; if (a.left <= 0) { active.splice(i, 1); if (POWERUPS[a.id].weapon) S.weapons.setTemp(null, false); emit(a.id, 'end'); } } };
  return U;
}
