// Adapter auf die Inhaltsdaten von GAME. Vereinheitlicht Felder für Ausrüstung, Werkbank, HUD.
import { ITEMS, EMERGENCY } from '../../data/items.js';
import { WEAPONS, UPGRADES } from '../../data/weapons.js';
import { THREAT, SKILLS } from '../../data/config.js';
import { RARITY, SHAPES, GEAR_UPGRADES, applyGear } from '../../data/shop.js';

export { SKILLS, UPGRADES, EMERGENCY };
export const W_CLASS = { pistole: 'Pistole', mp: 'Maschinenpistole', schrot: 'Schrotflinte', sturm: 'Sturmgewehr', lmg: 'Maschinengewehr', scharf: 'Scharfschützengewehr', spezial: 'Spezialwaffe', wunder: 'Sonderwaffe', nahkampf: 'Nahkampfwaffe' };
export const KIND = { weapon: 'Waffe', vest: 'Weste', helmet: 'Kopfschutz', backpack: 'Rucksack', use: 'Gürtel', talisman: 'Talisman', loot: 'Fundstück', quest: 'Auftrag' };
const DEFS = new Map();
const rar = r => typeof r === 'number' ? r : Math.max(0, RARITY.findIndex(x => x.id === r));
const PURPOSE = { vest: 'Schützt den Oberkörper.', helmet: 'Schützt den Kopf.', backpack: 'Platz für zusätzliche Munition.', loot: 'Wird beim Extrahieren zu Euro und Teilen.', use: 'Kommt an den Gürtel.' };
function useText(d) {
  const u = d.use || {}, o = [];
  if (u.heal) o.push('Heilt ' + u.heal + ' Leben.'); if (u.rad) o.push('Dosis ' + u.rad + '.'); if (u.armor) o.push('Rüstung +' + u.armor + '.');
  if (d.grenade) o.push('Wurfwaffe.'); return o.join(' ') || PURPOSE.use;
}
for (const [id, d] of Object.entries(ITEMS)) {
  const kind = d.kind, s = SHAPES[id] || SHAPES[kind] || SHAPES['loot' + (d.size || 1)] || [1, 1];
  DEFS.set(id, { ...d, id, kind, rarity: rar(d.rarity), w: s[0], h: s[1], stack: d.stack || 1, desc: d.desc || (kind === 'use' ? useText(d) : PURPOSE[kind] || '') });
}
for (const [id, d] of Object.entries(WEAPONS)) {
  const s = SHAPES[id] || SHAPES[d.cls] || [4, 1];
  DEFS.set(id, { ...d, id, kind: 'weapon', rarity: rar(d.rarity), w: s[0], h: s[1], stack: 1, desc: d.desc || W_CLASS[d.cls] || 'Waffe' });
}
export const defOf = id => DEFS.get(id) || { id, name: String(id), kind: 'loot', w: 1, h: 1, rarity: 0, value: 1, stack: 1, unknown: true };
export const known = id => DEFS.has(id);
export const allDefs = () => [...DEFS.values()];
export const weaponName = (id, pap) => pap ? (WEAPONS[id]?.pap?.[pap - 1] || defOf(id).name + ' ' + 'I'.repeat(pap)) : defOf(id).name;
export const itemName = i => defOf(i.id).kind === 'weapon' ? weaponName(i.id, i.pap) : defOf(i.id).name;
export const rarityOf = d => RARITY[d.rarity || 0];

// Definition mit eingerechneten Stufen der Werkbank
export function effective(inst) {
  const d = defOf(inst.id); if (d.kind !== 'weapon') return applyGear(d, inst);
  const o = { ...d }; if (!inst.up) return o;
  for (const u in inst.up) {
    const e = UPGRADES[u], l = inst.up[u]; if (!e || !l) continue;
    for (const k in e) {
      if (k === 'name' || k === 'max' || o[k] === undefined) continue;
      if (k === 'score') o.score += e.score * l;
      else if (k === 'head') o.head += e.head * l * 10;
      else if (k === 'reload') o.reload *= 1 / (1 + e.reload * l);
      else { o[k] *= 1 + e[k] * l; if (k === 'mag' || k === 'reserve') o[k] = Math.round(o[k]); }
    }
  }
  return o;
}
export const upgradesOf = d => d.kind === 'weapon' ? (d.cls === 'nahkampf' ? {} : UPGRADES) : GEAR_UPGRADES[d.kind] || {};

export const SLOT_NAME = { primary: 'Primärwaffe', secondary: 'Zweitwaffe', melee: 'Nahkampf', vest: 'Weste', helmet: 'Kopf', backpack: 'Rucksack', belt1: 'Gürtel 1', belt2: 'Gürtel 2', talisman: 'Talisman' };
export function slotsFor(d) {
  if (d.kind === 'weapon') return d.slot === 'melee' || d.cls === 'nahkampf' ? ['melee'] : d.cls === 'pistole' ? ['secondary', 'primary'] : ['primary', 'secondary'];
  if (d.kind === 'use') return ['belt1', 'belt2'];
  return ['vest', 'helmet', 'backpack', 'talisman'].includes(d.kind) ? [d.kind] : [];
}
export const fits = (slot, d) => slotsFor(d).includes(slot);

export const gearScore = loadout => { let s = 0; for (const k in loadout) { const i = loadout[k]; if (i) s += (effective(i).score || 0) + (i.pap || 0) * 2; } return Math.round(s * 10) / 10; };
export const threatOf = s => Math.min(THREAT.max, 1 + THREAT.perScore * s);

// ---------- Besitz ----------
export const SLOTS = ['primary', 'secondary', 'melee', 'vest', 'helmet', 'backpack', 'belt1', 'belt2', 'talisman'];
export const instOf = id => ({ id, uid: id, up: {} });
export const isOwned = (data, id) => !!data.owned[id];
// Angelegtes als Gegenstände: Stufen aus dem Besitz, Gürtelsachen immer mit vollem Stapel
export const kitOf = data => Object.fromEntries(SLOTS.map(s => { const o = data.owned[data.loadout[s]], d = o && defOf(o.id); return [s, o ? { ...o, ...(d.kind === 'use' ? { n: d.stack } : {}) } : null]; }));
// Anlegen (id null = ablegen). Liegt das Teil schon auf dem Nachbarplatz, tauschen beide; ohne Schusswaffe geht es nie los.
export function equip(data, slot, id) {
  const L = data.loadout; if (id && (!isOwned(data, id) || !fits(slot, defOf(id)))) return false;
  const other = id && SLOTS.find(s => s !== slot && L[s] === id); if (other) L[other] = L[slot] && fits(other, defOf(L[slot])) ? L[slot] : null;
  L[slot] = id; if (!L.primary && !L.secondary) L[slot === 'primary' ? 'secondary' : 'primary'] = 'p8'; return true;
}

// Übergabeformat an GAME (createSession loadout)
export const toGameLoadout = L => ({ primary: L.primary, secondary: L.secondary, melee: L.melee ? L.melee.id : EMERGENCY.melee, vest: L.vest, helmet: L.helmet, backpack: L.backpack || { ...EMERGENCY.backpack }, belt: [L.belt1, L.belt2], talisman: L.talisman });

// Vergleichswerte: [Schlüssel, Bezeichnung, Maximum der Skala, mehr ist besser, Formatierer]
const n = v => String(Math.round(v)), f1 = v => v.toFixed(1).replace('.', ',');
const pc = v => Math.round(v * 100) + ' %';
export const STATS = {
  weapon: [['dmgT', 'Schaden', 700, true, n], ['rpm', 'Feuerrate', 1100, true, n], ['mag', 'Magazin', 120, true, n], ['reload', 'Nachladen', 5, false, v => f1(v) + ' s'], ['spread', 'Streuung', 14, false, v => f1(v) + '°'], ['recoil', 'Rückstoß', 1, false, pc], ['range', 'Reichweite', 60, true, v => n(v) + ' m'], ['pierce', 'Durchschlag', 7, true, n], ['score', 'Bedrohung', 14, false, f1]],
  vest: [['armor', 'Rüstung', 220, true, n], ['shield', 'Strahlenschutz', .6, true, pc], ['move', 'Beweglichkeit', 1, true, pc], ['score', 'Bedrohung', 10, false, f1]],
  helmet: [['armor', 'Rüstung', 90, true, n], ['shield', 'Strahlenschutz', .6, true, pc], ['score', 'Bedrohung', 10, false, f1]],
  backpack: [['ammo', 'Mehr Munition', .7, true, pc], ['score', 'Bedrohung', 10, false, f1]],
  use: [['score', 'Bedrohung', 4, false, f1]], talisman: [['score', 'Bedrohung', 8, false, f1]], loot: [], quest: [],
};
export const statVal = (d, k) => k === 'dmgT' ? (d.dmg || 0) * (d.pellets || 1) : k === 'shield' ? 1 - (d.hazard ?? 1) : k === 'move' ? d.move ?? 1 : d[k];
