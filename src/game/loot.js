// Beute und Aufsammelbares: Powerups, Munitionskisten, Fundstücke, Ausrüstungswert
import { CONFIG } from '../../data/config.js';
import { ITEMS, RARITY } from '../../data/items.js';
import { WEAPONS, UPGRADES } from '../../data/weapons.js';
import { applyGear } from '../../data/shop.js';
import { Vector3, clamp, TAU } from './util.js';

const RAR = Object.keys(RARITY);
export const rarityIndex = r => typeof r === 'number' ? r : Math.max(0, RAR.indexOf(r));

// Ausrüstungswert (gleiche Formel wie im Lager)
export function gearScore(L) {
  let s = 0; const add = i => { if (!i) return; const w = WEAPONS[i.id]; if (w) { s += w.score || 0; for (const u in i.up || {}) if (UPGRADES[u]) s += UPGRADES[u].score * i.up[u]; s += (i.pap || 0) * 2; } else if (ITEMS[i.id]) s += applyGear({ ...ITEMS[i.id] }, i).score || 0; };
  for (const k of ['primary', 'secondary', 'melee', 'vest', 'helmet', 'backpack', 'talisman']) add(L[k]); for (const b of L.belt || []) add(b);
  return Math.round(s * 10) / 10;
}

export function createLoot(S) {
  const C = CONFIG.drops, rng = S.rng, L = { items: [] }, pool = [];
  const defOf = id => ITEMS[id] || WEAPONS[id];
  // Geldwert der Beute: S.bag = was beim Extrahieren zu Euro wird, S.finds = neue Ausrüstung, die dann dauerhaft dir gehört
  L.value = () => Math.round(S.bag.reduce((n, i) => n + (defOf(i.id).value || 0) * i.n, 0) * S.diff.euro);

  // ---------- Würfeln ----------
  const table = Object.entries(ITEMS).filter(([, d]) => d.weight > 0).map(([id, d]) => ({ id, w: d.weight, r: rarityIndex(d.rarity), mutant: !!d.mutant }))
    .concat(Object.entries(WEAPONS).filter(([, d]) => d.box > 0).map(([id, d]) => ({ id, w: d.box * 0.12, r: rarityIndex(d.rarity), mutant: false })));
  const RW = RAR.map(k => RARITY[k].weight);
  L.roll = (o = {}) => {
    const luck = 1 + (S.player ? S.player.luck : 0) + (o.luck || 0) + S.round * 0.015, min = o.only ? rarityIndex(o.only) : rarityIndex(o.min || 'common');
    let sum = 0; const w = RW.map((v, i) => i < min || o.only && i !== min ? 0 : v * Math.pow(luck, i)); for (const v of w) sum += v; let x = rng() * sum, r = min; for (let i = 0; i < w.length; i++) { x -= w[i]; if (w[i] && x <= 0) { r = i; break; } }
    const c = table.filter(t => t.r === r && (!t.mutant || o.mutant)); return c.length ? rng.weighted(c, t => t.w * (t.mutant ? 3 : 1)).id : 'kabel';
  };

  // ---------- Fallen lassen ----------
  L.spawn = (kind, id, n, x, z, life, color) => {
    if (L.items.length >= CONFIG.limits.pickups) { const i = L.items.findIndex(k => k.kind !== 'powerup' && k.kind !== 'quest'); if (i >= 0) remove(i); }
    const o = pool.pop() || { pos: new Vector3() }; const f = { x, z }; if (S.nav.nearest && S.nav.isFree && !S.nav.isFree(x, z)) S.nav.nearest(x, z, f); o.pos.set(f.x, 0.05, f.z); o.kind = kind; o.id = id; o.n = n; o.t = life; o.age = 0; o.color = color; o.fx = S.fx.pickupGlow(o.pos, color); o.found = false; L.items.push(o); return o;
  };
  L.drop = (id, n, x, z) => { const d = ITEMS[id] || WEAPONS[id]; if (d) return L.spawn('loot', id, n, x, z, C.lootLife, RARITY[RAR[rarityIndex(d.rarity)]].color); };
  L.dropFrom = (e, o) => {
    const x = e.pos.x, z = e.pos.z, mut = e.def.family === 'mutant'; if (e.boss || !S.nav.reachable(x, z)) return;
    if (S.powerups.tryDrop(x, z)) return;
    dry++; const nd = need();
    if (rng() < C.ammo * (mut ? 3 : 1) * nd * S.diff.ammo || nd > 1.7 && dry >= C.ammoPity) { dry = 0; L.spawn('ammo', 'ammo', 1, x, z, C.ammoLife, '#d8c08a'); return; }
    if (rng() < (mut ? C.lootMutant : C.loot) * (1 + S.player.luck * 0.6)) L.drop(L.roll({ mutant: mut, luck: mut ? 0.5 : 0 }), 1, x, z);
  };
  // Wer wenig Munition hat, findet deutlich eher welche: volle Taschen 0,6-fach, leere 2,4-fach
  let dry = 0; const need = () => { let f = 0, n = 0; for (const w of S.player.weapons) if (w.s.reserve) { f += w.reserve / w.s.reserve; n++; } return n ? clamp(2.4 - f / n * 2, 0.6, 2.4) : 1; };
  // Zu Rundenbeginn liegen Munitionskisten in Räumen, die schon offen sind, nicht direkt vor den Füßen
  L.scatter = () => {
    const have = L.items.filter(o => o.kind === 'ammo' && o.found).length, want = Math.min(C.ammoFind[1], C.ammoFind[0] + Math.floor(S.round / 5)), p = S.player.pos;
    for (let i = have, tr = 0; i < want && tr < 60; tr++) { const a = rng() * TAU, d = 8 + rng() * 20, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (!S.nav.isFree(x, z) || !S.nav.reachable(x, z) || S.nav.dist && S.nav.dist(x, z) > 45 || L.items.some(o => Math.hypot(o.pos.x - x, o.pos.z - z) < 5)) continue; L.spawn('ammo', 'ammo', 1, x, z, C.ammoFindLife, '#d8c08a').found = true; i++; }
  };

  // ---------- Beute ----------
  const evI = { item: null, n: 1, fresh: false, pos: new Vector3() };
  L.add = (id, n = 1) => {
    const d = defOf(id); if (!d) return false; evI.fresh = false;
    if (d.kind === 'use') {
      const P = S.player, max = d.stack || 1; if (!S.owned.has(id)) { evI.fresh = !S.finds.has(id); S.finds.add(id); }
      for (const b of P.belt) if (b && b.id === id) { if (b.linked) { if (P.grenades < max) { P.grenades++; return true; } } else if (b.n < max) { b.n = Math.min(max, b.n + n); return true; } }
      for (let i = 0; i < 2; i++) if (!P.belt[i]) { P.belt[i] = { id, n }; if (d.grenade && P.grenades === 0) { P.grenadeId = d.grenade; P.grenades = n; P.belt[i].linked = true; } return true; }
    } else if (d.kind !== 'loot' && !S.owned.has(id) && !S.finds.has(id)) { S.finds.add(id); evI.fresh = true; return true; }
    const st = S.bag.find(b => b.id === id); if (st) st.n += n; else S.bag.push({ id, n }); return true;
  };

  function remove(i) { const o = L.items[i]; if (o.fx && o.fx.stop) o.fx.stop(); o.fx = null; L.items.splice(i, 1); pool.push(o); }
  L.remove = o => { const i = L.items.indexOf(o); if (i >= 0) remove(i); };
  function take(o) {
    evI.pos.copy(o.pos); evI.fresh = false;
    if (o.kind === 'powerup') { S.powerups.collect(o.id, o.pos); return true; }
    if (o.kind === 'ammo') { const p = S.player; if (p.weapons.every(w => w.reserve >= w.s.reserve)) return false; S.weapons.refill(C.ammoFrac); evI.item = { id: 'ammo', name: 'Munition', n: 1 }; S.emit('pickup', evI); return true; }
    if (o.kind === 'loot') { const d = defOf(o.id); if (!d || !L.add(o.id, o.n)) return false; evI.item = { id: o.id, name: d.name, n: o.n, rarity: rarityIndex(d.rarity), value: d.value, fresh: evI.fresh }; S.emit('pickup', evI); return true; }
    return false;
  }
  L.update = dt => {
    const p = S.player.pos; if (S.player.dead) return; const m2 = C.magnet * C.magnet;
    for (let i = L.items.length - 1; i >= 0; i--) { const o = L.items[i]; o.t -= dt; o.age += dt; if (o.hold > 0) { o.hold -= dt; continue; } const dx = p.x - o.pos.x, dz = p.z - o.pos.z, d2 = dx * dx + dz * dz;
      if (d2 < m2 && o.age > 0.25) { if (take(o)) { remove(i); continue; } } if (o.t <= 0) remove(i); }
  };
  L.dispose = () => { while (L.items.length) remove(0); };
  return L;
}
