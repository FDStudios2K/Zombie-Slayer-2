// Händler, Werkbank, Fähigkeiten-Preise, Startausrüstung (reine Daten + kleine Formeln).
// Wirkungen stehen bei GAME: UPGRADES in weapons.js, SKILLS in config.js. value in items/weapons = Verkaufswert in Euro.
export const START_EURO = 600;
export const START_PARTS = 15;
export const START_LOADOUT = { primary: { id: 'pumpe870' }, secondary: { id: 'p8' }, vest: { id: 'weste1' }, backpack: { id: 'ruck1' }, belt1: { id: 'granate', n: 2 }, belt2: { id: 'verband', n: 1 } };
export const START_STASH = [{ id: 'verband', n: 2 }, { id: 'jod', n: 1 }, { id: 'helm1' }, { id: 'kabel', n: 1 }, { id: 'werkzeug' }];

export const RARITY = [
  { id: 'common', name: 'Gewöhnlich', color: '#8b8f88' }, { id: 'uncommon', name: 'Ungewöhnlich', color: '#7d9b5f' }, { id: 'rare', name: 'Selten', color: '#5f91b4' },
  { id: 'epic', name: 'Episch', color: '#c28a35' }, { id: 'irradiated', name: 'Verstrahlt', color: '#58c3d6' },
];

// Form im Lagerraster [Breite, Höhe]; Rucksack im Einsatz zählt nur "size" (Plätze).
export const SHAPES = {
  pistole: [2, 1], mp: [3, 1], schrot: [4, 1], sturm: [4, 1], lmg: [5, 2], scharf: [5, 1], spezial: [4, 2], wunder: [5, 2], nahkampf: [1, 3],
  vest: [2, 2], helmet: [2, 2], backpack: [2, 2], use: [1, 1], talisman: [1, 1],
  loot1: [1, 1], loot2: [2, 1], loot3: [3, 1], loot4: [2, 2],
  // Ausnahmen je id
  p8: [2, 1], skorpion: [2, 1], doppellauf: [3, 1], m79: [3, 1], messer: [1, 2], ruck3: [2, 3], ruck4: [2, 3], weste3: [2, 3], weste4: [2, 3],
  medizin: [2, 2], isotop: [1, 2], herz: [2, 2], akte: [1, 2], platin: [1, 2], messgeraet: [1, 2],
};

// --- Verkaufen / Zerlegen ---
export const sellPrice = (def, inst = {}) => Math.max(1, Math.round((def.value || 5) * (inst.n || 1) + upgradeValue(def, inst) * .4));
export const scrapParts = (def, inst = {}) => Math.max(1, Math.round((Math.sqrt(def.value || 10) * .25 + (def.rarity || 0)) * (inst.n || 1)));

// --- Werkbank ---
// Preise je Stufe (Stufe 1 = 1x, Stufe 2 = 2x ...), Faktor nach Seltenheit
export const UPGRADE_PRICE = { lauf: [220, 4], magazin: [180, 3], visier: [200, 3], griff: [150, 3], platten: [240, 5], gurte: [160, 3], blei: [220, 4], faecher: [320, 6] };
// Rüstung/Helm/Rucksack: Wirkung je Stufe. GAME liest applyGear(def, inst).
export const GEAR_UPGRADES = {
  vest: { platten: { name: 'Platten', max: 4, armor: .12, score: .6 }, gurte: { name: 'Gurtsystem', max: 3, move: .01, score: .2 }, blei: { name: 'Bleieinlage', max: 3, hazard: -.08, score: .3 } },
  helmet: { platten: { name: 'Schale', max: 4, armor: .12, score: .4 }, blei: { name: 'Filter', max: 3, hazard: -.08, score: .3 } },
  backpack: { faecher: { name: 'Zusatzfächer', max: 3, slots: 2, score: .2 } },
};
export const upgradeCost = (id, lvl, def) => { const [e, p] = UPGRADE_PRICE[id]; return { euro: Math.round(e * (lvl + 1) * (1 + (def.rarity || 0) * .35) / 10) * 10, parts: p * (lvl + 1) }; };
export function upgradeValue(def, inst) {
  let v = 0; for (const u in inst.up || {}) if (UPGRADE_PRICE[u]) for (let i = 0; i < inst.up[u]; i++) v += upgradeCost(u, i, def).euro; return v;
}
// Kopie der Definition mit eingerechneten Stufen (Weste, Helm, Rucksack)
export function applyGear(def, inst) {
  const o = { ...def }, t = GEAR_UPGRADES[def.kind]; if (!t || !inst?.up) return o;
  for (const u in t) { const l = inst.up[u] || 0, e = t[u]; if (!l) continue;
    if (e.armor) o.armor = Math.round(def.armor * (1 + e.armor * l));
    if (e.move) o.move = Math.min(1, (def.move ?? 1) + e.move * l);
    if (e.hazard) o.hazard = +((def.hazard ?? 1) + e.hazard * l).toFixed(3);
    if (e.slots) o.slots = def.slots + e.slots * l;
    o.score = +((o.score || 0) + (e.score || 0) * l).toFixed(2);
  }
  return o;
}

// --- Fähigkeiten: Preise, Symbole, Text (Wirkung: data/config.js SKILLS, gleiche ids) ---
export const SKILL_SHOP = {
  leben: { cost: 500, icon: 'heart', unit: '+8 Leben', text: 'Man steckt mehr weg.' },
  ausdauer: { cost: 400, icon: 'boot', unit: '+10 % Ausdauer', text: 'Länger sprinten, schneller erholt.' },
  nachladen: { cost: 450, icon: 'mag', unit: '5 % schneller nachladen', text: 'Der Magazinwechsel sitzt im Schlaf.' },
  tragkraft: { cost: 600, icon: 'pack', unit: '+2 Rucksackplätze', text: 'Mehr Beute je Einsatz.' },
  startpunkte: { cost: 350, icon: 'coin', unit: '+150 Startpunkte', text: 'Früher Türen und Waffen kaufen.' },
  glueck: { cost: 700, icon: 'eye', unit: '+8 % Beuteglück', text: 'Bessere Funde.' },
};
export const skillCost = (id, lvl) => Math.round(SKILL_SHOP[id].cost * Math.pow(1.75, lvl) / 50) * 50;

// --- Händler --- Kaufpreis = value * MARKUP
export const MARKUP = 2.4;
export const TRADERS = [
  { id: 'waffen', name: 'Rüstkammer', who: 'Kowalke', line: 'Alles gereinigt. Meistens.', kinds: ['weapon'] },
  { id: 'schutz', name: 'Kleiderkammer', who: 'Frau Benda', line: 'Unterschreiben Sie hier für die Weste.', kinds: ['vest', 'helmet', 'backpack', 'talisman'] },
  { id: 'versorgung', name: 'Materialausgabe', who: 'Olaf', line: 'Bar bezahlen, keine Fragen.', kinds: ['use'] },
];
export const RARITY_ROUND = [0, 0, 5, 11, 999];   // ab dieser besten Runde liegt eine Seltenheit im Regal
export function stockFor(trader, defs, bestRound, seed) {
  const l = defs.filter(d => trader.kinds.includes(d.kind) && d.value > 0 && !d.temp && d.id !== 'messer' && (d.rarity || 0) < 4);
  l.sort((a, b) => (a.rarity - b.rarity) || (a.value - b.value));
  const open = l.filter(d => bestRound >= RARITY_ROUND[d.rarity]);
  const deal = open.length ? open[(seed * 7 + trader.id.length * 3) % open.length] : null;   // Angebot wechselt nach jedem Einsatz
  return l.map(d => ({ id: d.id, price: Math.round(d.value * MARKUP * (d === deal ? .75 : 1) / 5) * 5, deal: d === deal, lock: bestRound < RARITY_ROUND[d.rarity] ? RARITY_ROUND[d.rarity] : 0 }));
}
