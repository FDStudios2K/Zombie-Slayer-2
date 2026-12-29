// ===== Gegenstände: Ausrüstung, Verbrauchsgüter, Beute =====
// kind: 'vest' | 'helmet' | 'backpack' | 'talisman' | 'use' (Gürtel) | 'loot' (wird beim Extrahieren zu Euro) | 'quest'
// value: Verkaufswert €.  score: Ausrüstungswert (macht Gegner härter).
// weight: Häufigkeit als Beute (0 = nur zu kaufen).  from: ab Runde.
export const RARITY = {
  common:     { name: 'gewöhnlich',   color: '#a9a9a2', mul: 1.0,  weight: 100 },
  uncommon:   { name: 'ungewöhnlich', color: '#6fae6a', mul: 1.0,  weight: 45 },
  rare:       { name: 'selten',       color: '#4f8fd6', mul: 1.0,  weight: 16 },
  epic:       { name: 'episch',       color: '#a566d9', mul: 1.0,  weight: 5 },
  irradiated: { name: 'verstrahlt',   color: '#54d6e8', mul: 1.0,  weight: 1.4 },
};

export const ITEMS = {
  // ---------- Westen (armor = Rüstungspunkte) ----------
  weste1: { name: 'Arbeitsschutzweste',  kind: 'vest', rarity: 'common',   armor: 40,  value: 90,  score: 1, size: 2, weight: 6 },
  weste2: { name: 'Polizeiweste',        kind: 'vest', rarity: 'uncommon', armor: 75,  value: 260, score: 2, size: 2, weight: 4 },
  weste3: { name: 'Plattenträger',       kind: 'vest', rarity: 'rare',     armor: 120, value: 720, score: 4, size: 3, weight: 2, move: 0.97 },
  weste4: { name: 'Bleipanzerung',       kind: 'vest', rarity: 'epic',     armor: 170, value: 1700, score: 6, size: 3, weight: 1, move: 0.94, hazard: 0.75 },
  // ---------- Helme (headgear: hp = zusätzliches Leben, hazard = Strahlungsfaktor) ----------
  helm1:  { name: 'Schutzhelm',          kind: 'helmet', rarity: 'common',   armor: 15, value: 60,  score: 0.5, size: 1, weight: 6 },
  helm2:  { name: 'Gasmaske',            kind: 'helmet', rarity: 'uncommon', armor: 10, value: 190, score: 1, size: 1, weight: 4, hazard: 0.6 },
  helm3:  { name: 'Gefechtshelm',        kind: 'helmet', rarity: 'rare',     armor: 40, value: 560, score: 2.5, size: 1, weight: 2 },
  helm4:  { name: 'Vollschutzhelm',      kind: 'helmet', rarity: 'epic',     armor: 55, value: 1300, score: 4, size: 1, weight: 1, hazard: 0.6 },
  // ---------- Rucksäcke (ammo = Anteil zusätzliche Reservemunition) ----------
  ruck1:  { name: 'Umhängetasche',       kind: 'backpack', rarity: 'common',   ammo: 0.05, value: 50,  score: 0, size: 2, weight: 5 },
  ruck2:  { name: 'Wanderrucksack',      kind: 'backpack', rarity: 'uncommon', ammo: 0.15, value: 210, score: 0.5, size: 3, weight: 3 },
  ruck3:  { name: 'Einsatzrucksack',     kind: 'backpack', rarity: 'rare',     ammo: 0.30, value: 640, score: 1, size: 3, weight: 1.5 },
  ruck4:  { name: 'Lastentrage',         kind: 'backpack', rarity: 'epic',     ammo: 0.50, value: 1500, score: 1.5, size: 4, weight: 0.8, move: 0.97 },
  // ---------- Talismane (fx: kleine Dauerwirkung) ----------
  tal_zahn:     { name: 'Mutantenzahn',      kind: 'talisman', rarity: 'uncommon',   value: 240,  score: 1, size: 1, weight: 3, desc: 'Nahkampf +40 %.', fx: { melee: 1.4 } },
  tal_dosimeter:{ name: 'Altes Dosimeter',   kind: 'talisman', rarity: 'uncommon',   value: 220,  score: 1, size: 1, weight: 3, desc: 'Strahlung -35 %.', fx: { hazard: 0.65 } },
  tal_marke:    { name: 'Erkennungsmarke',   kind: 'talisman', rarity: 'rare',       value: 520,  score: 2, size: 1, weight: 1.5, desc: 'Platz für einen fünften Perk.', fx: { perks: 1 } },
  tal_muenze:   { name: 'Glücksgroschen',    kind: 'talisman', rarity: 'rare',       value: 480,  score: 1, size: 1, weight: 1.5, desc: 'Bessere Beute.', fx: { luck: 0.35 } },
  tal_feder:    { name: 'Uhrfeder',          kind: 'talisman', rarity: 'epic',       value: 980,  score: 3, size: 1, weight: 0.8, desc: 'Nachladen +20 %.', fx: { reload: 1.2 } },
  tal_kern:     { name: 'Brennstoffpellet',  kind: 'talisman', rarity: 'irradiated', value: 2400, score: 5, size: 1, weight: 0.5, desc: 'Waffenschaden +12 %, aber stete Strahlung.', fx: { dmg: 1.12, radPerSec: 0.9 } },
  // ---------- Gürtel ----------
  verband:   { name: 'Druckverband',   kind: 'use', rarity: 'common',   value: 30,  score: 0.2, size: 1, stack: 3, weight: 14, use: { heal: 70, time: 0.9 } },
  jod:       { name: 'Jodtabletten',   kind: 'use', rarity: 'common',   value: 35,  score: 0.2, size: 1, stack: 3, weight: 12, use: { rad: -70, time: 0.5 } },
  spritze:   { name: 'Adrenalinspritze', kind: 'use', rarity: 'rare',   value: 380, score: 1.5, size: 1, stack: 1, weight: 2.5, desc: 'Holt dich einmal selbst zurück.', use: { revive: true } },
  platten:   { name: 'Rüstungsplatte', kind: 'use', rarity: 'uncommon', value: 80,  score: 0.4, size: 1, stack: 3, weight: 8, use: { armor: 60, time: 1.1 } },
  granate:   { name: 'Splittergranaten', kind: 'use', rarity: 'common', value: 40,  score: 0.3, size: 1, stack: 4, weight: 8, grenade: 'granate' },
  molotow:   { name: 'Molotowcocktails', kind: 'use', rarity: 'uncommon', value: 45, score: 0.4, size: 1, stack: 3, weight: 6, grenade: 'molotow' },
  haftmine:  { name: 'Haftminen',      kind: 'use', rarity: 'rare',     value: 70,  score: 0.6, size: 1, stack: 3, weight: 4, grenade: 'haftmine' },
  signal:    { name: 'Signalfackel',   kind: 'use', rarity: 'rare',     value: 260, score: 0.8, size: 1, stack: 1, weight: 1.5, desc: 'Hubschrauber kommt 25 s früher.', use: { heli: -25, time: 0.4 } },
  // ---------- Beute zum Verkaufen ----------
  kabel:     { name: 'Kupferkabel',       kind: 'loot', rarity: 'common',   value: 25,  size: 1, weight: 26 },
  sicherung: { name: 'Hochlastsicherung', kind: 'loot', rarity: 'common',   value: 32,  size: 1, weight: 22 },
  werkzeug:  { name: 'Werkzeugsatz',      kind: 'loot', rarity: 'common',   value: 48,  size: 2, weight: 16 },
  schnaps:   { name: 'Selbstgebrannter',  kind: 'loot', rarity: 'common',   value: 38,  size: 1, weight: 14 },
  ausweis:   { name: 'Werksausweis',      kind: 'loot', rarity: 'common',   value: 20,  size: 1, weight: 16 },
  platine:   { name: 'Steuerplatine',     kind: 'loot', rarity: 'uncommon', value: 95,  size: 1, weight: 20 },
  messgeraet:{ name: 'Geigerzähler',      kind: 'loot', rarity: 'uncommon', value: 130, size: 1, weight: 14 },
  medizin:   { name: 'Medizinkoffer',     kind: 'loot', rarity: 'uncommon', value: 150, size: 2, weight: 12 },
  gewebe:    { name: 'Gewebeprobe',       kind: 'loot', rarity: 'uncommon', value: 120, size: 1, weight: 10, mutant: true },
  akte:      { name: 'Geheimakte',        kind: 'loot', rarity: 'rare',     value: 340, size: 1, weight: 12 },
  goldzahn:  { name: 'Goldzähne',         kind: 'loot', rarity: 'rare',     value: 290, size: 1, weight: 12 },
  praezision:{ name: 'Präzisionslager',   kind: 'loot', rarity: 'rare',     value: 380, size: 2, weight: 9 },
  knoten:    { name: 'Mutierter Nervenknoten', kind: 'loot', rarity: 'rare', value: 420, size: 1, weight: 8, mutant: true },
  festplatte:{ name: 'Leitstand-Festplatte', kind: 'loot', rarity: 'epic',  value: 900, size: 1, weight: 10 },
  platin:    { name: 'Platinkatalysator', kind: 'loot', rarity: 'epic',     value: 1150, size: 2, weight: 7 },
  isotop:    { name: 'Isotopenbehälter',  kind: 'loot', rarity: 'irradiated', value: 2300, size: 2, weight: 8 },
  herz:      { name: 'Leuchtendes Herz',  kind: 'loot', rarity: 'irradiated', value: 3200, size: 2, weight: 4, mutant: true },
};

// Kostenlose Notausrüstung (immer verfügbar)
export const EMERGENCY = { primary: { id: 'p8' }, secondary: null, melee: 'messer', vest: null, helmet: null, backpack: { id: 'ruck1' }, belt: [{ id: 'granate', n: 2 }, null], talisman: null };
