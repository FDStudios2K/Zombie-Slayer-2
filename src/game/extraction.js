// Extraktion: Hubschrauber (rufen, überstehen, einsteigen) und Versorgungstunnel
import { EXTRACT } from '../../data/quest.js';
import { CONFIG } from '../../data/config.js';
import { Vector3 } from './util.js';

export function createExtraction(S) {
  const ST = S.stations, p = S.player, pos = o => o.pos || o, V = new Vector3();
  const X = { state: 'locked', timer: 0, hold: 0, pointId: null, points: [], inZone: false, need: EXTRACT.afterRounds }; let done = 0, ring = 0, fx = null, cur = null;
  const evH = { state: '', pos: null };
  for (const e of S.level.extracts || []) {
    const k = e.type || e.id, d = EXTRACT[k] || EXTRACT.heli, q = pos(e), pt = { id: e.id, kind: k, name: e.name || d.name, pos: { x: q.x, y: 0, z: q.z }, r: e.r || d.r, cost: d.cost, power: d.power, d, used: false }; X.points.push(pt);
    const st = ST.list.find(s => s.id === e.call) || ST.list.find(s => s.type === 'radio' && (s.extract === e.id || (k === 'tunnel') === !!s.power)); const f = st ? ST.front(st) : { x: q.x, z: q.z };
    ST.addSpot({ id: st ? st.id : 'ruf_' + e.id, type: 'extract', ...f, r: 1.7, hold: 0.8, get(o) {
      if (X.state === 'called' || X.state === 'waiting') return false; if (X.state === 'locked') { o.text = pt.name + ': ab Runde ' + (S.startRound + X.need); o.ok = false; return true; } if (pt.power && !S.power) { o.text = pt.name + ': braucht Strom'; o.ok = false; return true; } if (X.state !== 'ready') { o.text = 'Kein Funkkontakt. Nächste Runde wieder'; o.ok = false; return true; } o.text = st && st.label || pt.name; o.cost = pt.cost; return true; },
      use() { if (pt.cost && !S.pay(pt.cost, 'extract')) return; X.call(pt); } });
  }
  X.unlock = () => { if (X.state !== 'locked') return; X.state = 'ready'; S.emit('extractAvailable', { points: X.points }); S.msg('Extraktion möglich', 'Hubschrauber im Hof oder Tunnel', 'good'); };
  X.call = pt => { cur = pt; X.pointId = pt.id; X.pos = pt.pos; X.state = 'called'; X.timer = pt.d.call; X.hold = 0; S.rounds.pressure = pt.d.spawnMul; S.emit('extractCall', { pointId: pt.id, time: X.timer, pos: pt.pos, kind: pt.kind }); S.msg(pt.kind === 'heli' ? 'Hubschrauber unterwegs' : 'Tunneltor öffnet', Math.round(X.timer) + ' Sekunden', 'warn'); };
  X.speedUp = s => { if (X.state === 'called' && cur.kind === 'heli') X.timer = Math.max(4, X.timer - s); };
  X.roundEnd = () => { done++; if (X.state === 'locked' && done >= X.need) X.unlock(); if (X.state === 'gone') { X.state = 'ready'; } };
  X.update = dt => {
    if (X.state === 'called') { X.timer -= dt; if (cur.kind === 'heli' && !cur.near && X.timer < 9) { cur.near = true; evH.state = 'near'; evH.pos = cur.pos; S.emit('heli', evH); } if (X.timer <= 0) { X.state = 'waiting'; X.timer = cur.d.window; X.hold = 0; V.set(cur.pos.x, 0.05, cur.pos.z); fx = S.fx.zone(V.clone(), cur.r, '#7fe08a'); evH.state = 'land'; evH.pos = cur.pos; S.emit('heli', evH); S.msg(cur.kind === 'heli' ? 'Hubschrauber gelandet' : 'Tunnel offen', 'In die Zone!', 'good'); } }
    else if (X.state === 'waiting') {
      const d = Math.hypot(p.pos.x - cur.pos.x, p.pos.z - cur.pos.z); X.inZone = d < cur.r; ring -= dt; if (ring <= 0) { ring = 0.9; V.set(cur.pos.x, 0, cur.pos.z); S.fx.ring(V, cur.r, X.inZone ? '#7fe08a' : '#e0d27a', 1); }
      if (X.inZone && !p.down) X.hold += dt; if (cur.d.window > 0) { X.timer -= dt; if (X.timer <= 0 && !X.inZone) { leave(); return; } } X.need2 = cur.d.hold;
      if (X.hold >= cur.d.hold) { X.state = 'done'; S.money += CONFIG.money.extract + S.round * 20; S.rounds.pressure = 0; stopFx(); const summary = S.end('extracted'); S.emit('extractSuccess', { summary }); }
    }
  };
  Object.defineProperty(X, 'progress', { get: () => cur ? Math.min(1, X.hold / cur.d.hold) : 0 });
  function stopFx() { if (fx && fx.stop) fx.stop(); fx = null; }
  function leave() { stopFx(); X.state = 'gone'; X.inZone = false; S.rounds.pressure = 0; cur.near = false; evH.state = 'leave'; evH.pos = cur.pos; S.emit('heli', evH); S.msg('Zu spät', 'Nächste Runde erneut rufen', 'warn'); }
  X.dispose = stopFx;
  return X;
}
