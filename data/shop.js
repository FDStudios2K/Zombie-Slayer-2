// Kaufpreise, Werkbank, Fähigkeiten-Preise, Startausrüstung (reine Daten + kleine Formeln).
// Wirkungen stehen bei GAME: UPGRADES in weapons.js, SKILLS in config.js. value in items/weapons = Geldwert der Beute in Euro.
export const START_EURO = 600;
export const START_PARTS = 15;
// Alles gehört dem Spieler dauerhaft, Gürtelsachen sind zu jedem Einsatz wieder voll
export const START_OWNED = ['p8', 'pumpe870', 'messer', 'weste1', 'helm1', 'ruck1', 'granate', 'verband', 'jod'];
export const START_LOADOUT = { primary: 'pumpe870', secondary: 'p8', melee: 'messer', vest: 'weste1', helmet: null, backpack: 'ruck1', belt1: 'granate', belt2: 'verband', talisman: null };

export const RARITY = [
  { id: 'common', name: 'Gewöhnlich', color: '#8b8f88' }, { id: 'uncommon', name: 'Ungewöhnlich', color: '#7d9b5f' }, { id: 'rare', name: 'Selten', color: '#5f91b4' },
  { id: 'epic', name: 'Episch', color: '#c28a35' }, { id: 'irradiated', name: 'Verstrahlt', color: '#58c3d6' },
];

// Form der Kachel auf der Ergebnisseite [Breite, Höhe]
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
  backpack: { faecher: { name: 'Munitionstaschen', max: 3, ammo: .05, score: .2 } },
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
    if (e.ammo) o.ammo = +((def.ammo || 0) + e.ammo * l).toFixed(3);
    o.score = +((o.score || 0) + (e.score || 0) * l).toFixed(2);
  }
  return o;
}

// --- Fähigkeiten: Preise, Symbole, Text (Wirkung: data/config.js SKILLS, gleiche ids) ---
export const SKILL_SHOP = {
  leben: { cost: 500, icon: 'heart', unit: '+8 Leben', text: 'Man steckt mehr weg.' },
  ausdauer: { cost: 400, icon: 'boot', unit: '+10 % Ausdauer', text: 'Länger sprinten, schneller erholt.' },
  nachladen: { cost: 450, icon: 'mag', unit: '5 % schneller nachladen', text: 'Der Magazinwechsel sitzt im Schlaf.' },
  tragkraft: { cost: 600, icon: 'pack', unit: '+5 % Reservemunition', text: 'Mehr Munition am Mann.' },
  startpunkte: { cost: 350, icon: 'coin', unit: '+150 Startpunkte', text: 'Früher Türen und Waffen kaufen.' },
  glueck: { cost: 700, icon: 'eye', unit: '+8 % Beuteglück', text: 'Bessere Funde.' },
};
export const skillCost = (id, lvl) => Math.round(SKILL_SHOP[id].cost * Math.pow(1.75, lvl) / 50) * 50;

// --- Kaufen --- einmaliger Preis, danach gehört es dem Spieler. Gürtelsachen kosten mehr, weil sie jedes Mal wieder voll sind.
export const priceOf = def => Math.round(def.value * (def.kind === 'use' ? 9 : 3.4) / 10) * 10;
export const RARITY_ROUND = [0, 0, 5, 11, 999];   // ab dieser besten Runde zu kaufen, 999 = nur im Einsatz zu finden
export function offer(def, bestRound, seed, defs) {
  const lock = bestRound < RARITY_ROUND[def.rarity || 0] ? RARITY_ROUND[def.rarity || 0] : 0, open = defs.filter(d => bestRound >= RARITY_ROUND[d.rarity || 0] && d.value > 0);
  const deal = !lock && open.length > 0 && open[(seed * 7) % open.length] === def;                  // das Angebot wechselt nach jedem Einsatz
  return { price: Math.round(priceOf(def) * (deal ? .75 : 1) / 10) * 10, deal, lock };
}
