// Beute und Aufsammelbares: Powerups, Munitionskisten, Fundstücke, Rucksack, Ausrüstungswert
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
  const sizeOf = id => ITEMS[id] ? ITEMS[id].size || 1 : 3;
  L.used = () => S.bag.reduce((n, i) => n + sizeOf(i.id), 0);
  L.slots = () => S.player.slots();
  const nameOf = id => (ITEMS[id] || WEAPONS[id] || { name: id }).name;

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
    const o = pool.pop() || { pos: new Vector3() }; const f = { x, z }; if (S.nav.nearest && S.nav.isFree && !S.nav.isFree(x, z)) S.nav.nearest(x, z, f); o.pos.set(f.x, 0.05, f.z); o.kind = kind; o.id = id; o.n = n; o.t = life; o.age = 0; o.color = color; o.fx = S.fx.pickupGlow(o.pos, color); o.deny = 0; L.items.push(o); return o;
  };
  L.drop = (id, n, x, z) => { const d = ITEMS[id] || WEAPONS[id]; if (d) return L.spawn('loot', id, n, x, z, C.lootLife, RARITY[RAR[rarityIndex(d.rarity)]].color); };
  L.dropFrom = (e, o) => {
    const x = e.pos.x, z = e.pos.z, mut = e.def.family === 'mutant'; if (e.boss || !S.nav.reachable(x, z)) return;
    if (S.powerups.tryDrop(x, z)) return;
    if (rng() < C.ammo * (mut ? 3 : 1) * need()) { L.spawn('ammo', 'ammo', 1, x, z, C.ammoLife, '#d8c08a'); return; }
    if (rng() < (mut ? C.lootMutant : C.loot) * (1 + S.player.luck * 0.6)) L.drop(L.roll({ mutant: mut, luck: mut ? 0.5 : 0 }), 1, x, z);
  };
  // Wer wenig Munition hat, findet etwas eher welche
  const need = () => { let f = 0, n = 0; for (const w of S.player.weapons) if (w.s.reserve) { f += w.reserve / w.s.reserve; n++; } return n ? clamp(1.7 - f / n * 1.1, 0.6, 1.7) : 1; };

  // ---------- Rucksack ----------
  const evI = { item: null, n: 1, full: false, pos: new Vector3() };
  L.add = (id, n = 1, up) => {
    const d = ITEMS[id]; if (d && d.kind === 'use') { for (const b of S.player.belt) if (b && b.id === id) { if (b.linked) { if (S.player.grenades < (d.stack || 1)) { S.player.grenades++; return true; } } else if (b.n < (d.stack || 1)) { b.n += n; return true; } } for (let i = 0; i < 2; i++) if (!S.player.belt[i]) { S.player.belt[i] = { id, n }; if (d.grenade && S.player.grenades === 0) { S.player.grenadeId = d.grenade; S.player.grenades = n; S.player.belt[i].linked = true; } return true; } }
    const st = d && d.stack > 1 ? S.bag.find(b => b.id === id && b.n < d.stack) : null; if (st) { st.n += n; return true; }
    if (L.used() + sizeOf(id) > L.slots()) return false; S.bag.push(WEAPONS[id] ? { id, n, pap: 0, up: up || {} } : { id, n }); return true;
  };
  L.dropBag = i => { const it = S.bag[i]; if (it) { S.bag.splice(i, 1); L.drop(it.id, it.n, S.player.pos.x + S.player.aimDir.x * 2.2, S.player.pos.z + S.player.aimDir.z * 2.2).hold = 2; } };

  function remove(i) { const o = L.items[i]; if (o.fx && o.fx.stop) o.fx.stop(); o.fx = null; L.items.splice(i, 1); pool.push(o); }
  L.remove = o => { const i = L.items.indexOf(o); if (i >= 0) remove(i); };
  function take(o) {
    evI.pos.copy(o.pos); evI.full = false;
    if (o.kind === 'powerup') { S.powerups.collect(o.id, o.pos); return true; }
    if (o.kind === 'ammo') { const p = S.player; if (p.weapons.every(w => w.reserve >= w.s.reserve)) return false; S.weapons.refill(C.ammoFrac); evI.item = { id: 'ammo', name: 'Munition', n: 1 }; S.emit('pickup', evI); return true; }
    if (o.kind === 'loot') { const d = ITEMS[o.id] || WEAPONS[o.id]; if (L.add(o.id, o.n)) { evI.item = { id: o.id, name: d.name, n: o.n, rarity: rarityIndex(d.rarity), value: d.value }; S.emit('pickup', evI); return true; } if (S.time > o.deny) { o.deny = S.time + 4; S.emit('denied', { reason: 'bag', id: o.id }); S.msg('Rucksack voll', nameOf(o.id), 'warn'); } return false; }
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
