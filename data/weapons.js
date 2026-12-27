// ===== Waffen =====
// Neue Waffe: Eintrag kopieren, id ändern, fertig. Modell und Ton hängen an der gleichen id.
//
// type:     'hitscan' Kugeln | 'projectile' Geschoss | 'flame' Flammenkegel | 'beam' Dauerstrahl | 'tesla' Kettenblitz | 'melee' Nahkampf
// dmg:      Schaden je Kugel (Zombie in Runde 1: 150 Leben, Runde 10: 1045, Runde 20: 2710)
// rpm:      Schuss je Minute     auto: Dauerfeuer (Einzelschuss: gedrückt halten schießt langsamer nach)
// spread:   Streuung in Grad     bloom: Zuwachs je Schuss    moveSpread: Zuschlag beim Laufen
// recoil:   0..1 Rückstoß (Figur+Kamera)   pierce: durchschlägt so viele Gegner   head: Kopf-Faktor
// falloff:  [ab Meter, Restschaden bei Reichweite]   move: Lauftempo-Faktor   dismember: 0..1 Zerstückelung
// knock:    Rückstoß auf Gegner  stagger: 0..1 Chance auf Taumeln
// reloadMode: 'mag' ganzes Magazin | 'shell' einzeln (Zeit je Patrone, unterbrechbar)
// cost:     Preis als Wandwaffe (0 = nicht an der Wand)   box: Gewicht in der Asservatenkiste (0 = nie)
// score:    Ausrüstungswert (macht Gegner härter)         value: Verkaufswert in Euro
// element:  ab Verstärkerstufe II: 'fire' Brand | 'shock' Schock | 'cryo' Kälte | 'rad' Strahlung
// unique:   ab Stufe III: Baustein aus UNIQUES (src/game/weapons.js) mit Werten
// pap:      Namen der drei Verstärkerstufen

export const WEAPONS = {
  // ---------- Pistolen ----------
  p8: { name: 'P8', cls: 'pistole', type: 'hitscan', grip: 'pistol', rarity: 'common',
    dmg: 42, rpm: 380, auto: false, mag: 12, reserve: 96, reload: 1.35, spread: 1.6, bloom: 0.7, moveSpread: 1.2, recoil: 0.28, pierce: 1, range: 28, falloff: [16, 0.6], move: 1.0, dismember: 0.08, head: 2.6, knock: 0.7, stagger: 0.12,
    cost: 0, box: 0, score: 0, value: 40, shell: 'pistol', tracer: 'small', element: 'shock',
    pap: ['P8 "Nachtschicht"', 'P8 "Hochspannung"', 'P8 "Letzter Dienst"'], unique: { t: 'nthCrit', n: 5, mul: 3 } },
  nashorn: { name: 'Nashorn .44', cls: 'pistole', type: 'hitscan', grip: 'pistol', rarity: 'uncommon',
    dmg: 235, rpm: 150, auto: false, mag: 6, reserve: 60, reload: 2.3, spread: 0.9, bloom: 2.2, moveSpread: 1.4, recoil: 0.75, pierce: 3, range: 34, falloff: [20, 0.7], move: 1.0, dismember: 0.4, head: 2.8, knock: 2.2, stagger: 0.55,
    cost: 1400, box: 9, score: 2, value: 320, shell: 'none', tracer: 'heavy', element: 'fire',
    pap: ['Dickhäuter', 'Dickhäuter "Glut"', 'Dickhäuter "Querschläger"'], unique: { t: 'ricochet', n: 2, range: 8, mul: 0.7 } },

  // ---------- Maschinenpistolen ----------
  mp5k: { name: 'MP5K', cls: 'mp', type: 'hitscan', grip: 'rifle', rarity: 'common',
    dmg: 58, rpm: 780, auto: true, mag: 30, reserve: 210, reload: 1.9, spread: 2.2, bloom: 0.28, moveSpread: 1.0, recoil: 0.2, pierce: 1, range: 26, falloff: [13, 0.55], move: 0.99, dismember: 0.1, head: 2.0, knock: 0.7, stagger: 0.10,
    cost: 1000, box: 8, score: 2, value: 260, shell: 'pistol', tracer: 'small', element: 'cryo',
    pap: ['MP5K "Kurzschluss"', 'MP5K "Kältekammer"', 'MP5K "Endlosschleife"'], unique: { t: 'killReload', n: 5 } },
  skorpion: { name: 'Skorpion', cls: 'mp', type: 'hitscan', grip: 'pistol', rarity: 'uncommon',
    dmg: 50, rpm: 950, auto: true, mag: 20, reserve: 240, reload: 1.35, spread: 3.0, bloom: 0.3, moveSpread: 0.6, recoil: 0.18, pierce: 1, range: 22, falloff: [10, 0.5], move: 1.0, dismember: 0.08, head: 2.0, knock: 0.6, stagger: 0.08,
    cost: 1200, box: 9, score: 2, value: 300, shell: 'pistol', tracer: 'small', element: 'rad',
    pap: ['Skorpion "Stachel"', 'Skorpion "Gift"', 'Skorpion "Raserei"'], unique: { t: 'frenzy', rate: 0.9, time: 2.2 } },

  // ---------- Schrotflinten ----------
  pumpe870: { name: 'Pumpe 870', cls: 'schrot', type: 'hitscan', grip: 'rifle', rarity: 'common',
    dmg: 58, pellets: 8, rpm: 72, auto: false, mag: 7, reserve: 56, reload: 0.48, reloadMode: 'shell', spread: 7, bloom: 1, moveSpread: 0.6, recoil: 0.8, pierce: 2, range: 17, falloff: [6, 0.25], move: 0.96, dismember: 0.55, head: 1.6, knock: 3.0, stagger: 0.6,
    cost: 1500, box: 9, score: 2, value: 280, shell: 'shotgun', tracer: 'pellet', element: 'cryo',
    pap: ['Türöffner', 'Türöffner "Frost"', 'Türöffner "Druckwelle"'], unique: { t: 'shockwave', r: 4.5, knock: 9, mul: 0.5 } },
  doppellauf: { name: 'Doppellauf', cls: 'schrot', type: 'hitscan', grip: 'rifle', rarity: 'common',
    dmg: 92, pellets: 10, rpm: 190, auto: false, mag: 2, reserve: 52, reload: 1.9, spread: 9.5, bloom: 2, moveSpread: 0.6, recoil: 1, pierce: 2, range: 14, falloff: [5, 0.2], move: 0.98, dismember: 0.75, head: 1.5, knock: 4.2, stagger: 0.8,
    cost: 900, box: 7, score: 2, value: 240, shell: 'shotgun', tracer: 'pellet', element: 'fire',
    pap: ['Zwilling', 'Zwilling "Feuerstoß"', 'Zwilling "Drachenatem"'], unique: { t: 'dragon', len: 6, dps: 0.35, time: 4 } },
  saiga: { name: 'Saiga-12', cls: 'schrot', type: 'hitscan', grip: 'rifle', rarity: 'rare',
    dmg: 60, pellets: 7, rpm: 260, auto: true, mag: 8, reserve: 72, reload: 2.5, spread: 8, bloom: 1.1, moveSpread: 0.8, recoil: 0.62, pierce: 2, range: 16, falloff: [6, 0.25], move: 0.94, dismember: 0.5, head: 1.5, knock: 2.4, stagger: 0.5,
    cost: 0, box: 8, score: 4, value: 620, shell: 'shotgun', tracer: 'pellet', element: 'rad',
    pap: ['Kehrwoche', 'Kehrwoche "Heiß"', 'Kehrwoche "Splitterregen"'], unique: { t: 'boomPellets', r: 1.8, mul: 0.6, chance: 0.35 } },

  // ---------- Sturmgewehre ----------
  g36: { name: 'G36', cls: 'sturm', type: 'hitscan', grip: 'rifle', rarity: 'uncommon',
    dmg: 92, rpm: 720, auto: true, mag: 30, reserve: 240, reload: 2.1, spread: 1.3, bloom: 0.22, moveSpread: 1.6, recoil: 0.24, pierce: 2, range: 38, falloff: [24, 0.75], move: 0.95, dismember: 0.15, head: 2.2, knock: 0.9, stagger: 0.14,
    cost: 1800, box: 9, score: 3, value: 520, shell: 'rifle', tracer: 'rifle', element: 'shock',
    pap: ['G36 "Grenzschutz"', 'G36 "Umspannwerk"', 'G36 "Kettenreaktion"'], unique: { t: 'chainKill', n: 4, range: 6, mul: 1.0 } },
  ak74: { name: 'AK-74', cls: 'sturm', type: 'hitscan', grip: 'rifle', rarity: 'uncommon',
    dmg: 108, rpm: 640, auto: true, mag: 30, reserve: 240, reload: 2.3, spread: 1.8, bloom: 0.34, moveSpread: 1.6, recoil: 0.34, pierce: 2, range: 36, falloff: [22, 0.75], move: 0.95, dismember: 0.18, head: 2.2, knock: 1.0, stagger: 0.17,
    cost: 1800, box: 9, score: 3, value: 520, shell: 'rifle', tracer: 'rifle', element: 'rad',
    pap: ['AK-74 "Sperrzone"', 'AK-74 "Halbwertszeit"', 'AK-74 "Fallout"'], unique: { t: 'deathBurst', r: 3.0, mul: 1.2, kind: 'rad', cd: 0.35 } },
  fal: { name: 'FAL', cls: 'sturm', type: 'hitscan', grip: 'rifle', rarity: 'rare',
    dmg: 215, rpm: 330, auto: false, mag: 20, reserve: 160, reload: 2.4, spread: 0.9, bloom: 0.8, moveSpread: 2.0, recoil: 0.5, pierce: 3, range: 44, falloff: [30, 0.8], move: 0.93, dismember: 0.3, head: 2.4, knock: 1.6, stagger: 0.32,
    cost: 2200, box: 8, score: 4, value: 680, shell: 'rifle', tracer: 'rifle', element: 'fire',
    pap: ['FAL "Fallbeil"', 'FAL "Brandlast"', 'FAL "Vollstrecker"'], unique: { t: 'execute', below: 0.35 } },

  // ---------- Maschinengewehre ----------
  rpk: { name: 'RPK', cls: 'lmg', type: 'hitscan', grip: 'rifle', rarity: 'rare',
    dmg: 122, rpm: 620, auto: true, mag: 60, reserve: 300, reload: 3.6, spread: 2.0, bloom: 0.2, moveSpread: 2.2, recoil: 0.34, pierce: 3, range: 38, falloff: [26, 0.8], move: 0.86, dismember: 0.22, head: 2.0, knock: 1.2, stagger: 0.2,
    cost: 0, box: 8, score: 5, value: 820, shell: 'rifle', tracer: 'rifle', element: 'rad',
    pap: ['RPK "Volkszorn"', 'RPK "Strahlemann"', 'RPK "Blutspende"'], unique: { t: 'lifesteal', hp: 6 } },
  mg3: { name: 'MG3', cls: 'lmg', type: 'hitscan', grip: 'heavy', rarity: 'epic',
    dmg: 118, rpm: 1050, auto: true, mag: 100, reserve: 400, reload: 4.8, spread: 2.8, bloom: 0.12, moveSpread: 2.6, recoil: 0.4, pierce: 3, range: 40, falloff: [26, 0.8], move: 0.78, dismember: 0.28, head: 1.8, knock: 1.4, stagger: 0.18,
    cost: 0, box: 6, score: 6, value: 1100, shell: 'rifle', tracer: 'rifle', element: 'fire',
    pap: ['Singende Säge', 'Singende Säge "Glühlauf"', 'Singende Säge "Mähdrescher"'], unique: { t: 'rampUp', max: 1.2, time: 3 } },

  // ---------- Scharfschütze ----------
  swd: { name: 'SWD', cls: 'scharf', type: 'hitscan', grip: 'rifle', rarity: 'rare',
    dmg: 620, rpm: 110, auto: false, mag: 10, reserve: 70, reload: 2.7, spread: 0.2, bloom: 1.6, moveSpread: 3.2, recoil: 0.85, pierce: 7, range: 60, falloff: [50, 0.9], move: 0.9, dismember: 0.55, head: 3.0, knock: 3.2, stagger: 0.85, headBonus: 0.22,
    cost: 0, box: 8, score: 4, value: 760, shell: 'rifle', tracer: 'heavy', element: 'shock',
    pap: ['SWD "Fernmeldung"', 'SWD "Blitzableiter"', 'SWD "Linienbus"'], unique: { t: 'pierceGrow', add: 0.35 } },

  // ---------- Spezialwaffen ----------
  m79: { name: 'M79', cls: 'spezial', type: 'projectile', grip: 'rifle', rarity: 'rare',
    proj: { kind: 'grenade40', speed: 24, arc: 1.2, r: 3.6, contact: true, boom: 'frag' },
    dmg: 1250, dmgRound: 85, rpm: 60, auto: false, mag: 1, reserve: 26, reload: 1.7, spread: 0.6, bloom: 0, moveSpread: 0.6, recoil: 0.8, pierce: 1, range: 32, move: 0.95, dismember: 0.9, head: 1, knock: 7, stagger: 1,
    cost: 0, box: 7, score: 5, value: 780, shell: 'none', tracer: 'none', element: 'fire',
    pap: ['Knallfrosch', 'Knallfrosch "Napalm"', 'Knallfrosch "Schüttgut"'], unique: { t: 'cluster', n: 5, r: 2.2, mul: 0.4 } },
  flammenwerfer: { name: 'Flammenwerfer', cls: 'spezial', type: 'flame', grip: 'heavy', rarity: 'epic',
    dmg: 46, dmgPct: 0.03, rpm: 720, auto: true, mag: 120, reserve: 360, reload: 3.4, spread: 13, bloom: 0, moveSpread: 0, recoil: 0.05, pierce: 99, range: 7.5, move: 0.86, dismember: 0.02, head: 1, knock: 0.1, stagger: 0.03,
    cost: 0, box: 6, score: 5, value: 900, shell: 'none', tracer: 'none', element: 'fire', burn: true,
    pap: ['Heizer', 'Heizer "Blauflamme"', 'Heizer "Verbrannte Erde"'], unique: { t: 'scorched', every: 0.35, r: 1.4, dps: 0.3, time: 5 } },
  saege: { name: 'Kettensäge', cls: 'spezial', type: 'melee', grip: 'heavy', rarity: 'rare',
    dmg: 85, dmgPct: 0.05, rpm: 600, auto: true, mag: 150, reserve: 300, reload: 2.8, arc: 60, range: 2.1, spread: 0, bloom: 0, moveSpread: 0, recoil: 0.08, pierce: 4, move: 0.97, dismember: 0.8, head: 1.5, knock: 0.2, stagger: 0.35, fuel: true,
    cost: 0, box: 6, score: 4, value: 600, shell: 'none', tracer: 'none', element: 'shock',
    pap: ['Forstmeister', 'Forstmeister "Starkstrom"', 'Forstmeister "Aderlass"'], unique: { t: 'lifesteal', hp: 9 } },
  machete: { name: 'Machete', cls: 'nahkampf', type: 'melee', grip: 'pistol', rarity: 'uncommon', slot: 'melee',
    dmg: 420, dmgPct: 0.12, rpm: 105, auto: true, arc: 110, range: 2.2, pierce: 3, move: 1.03, dismember: 0.85, head: 1.7, knock: 2, stagger: 0.8, wind: 0.13, recoil: 0.2,
    cost: 1250, box: 0, score: 2, value: 210, element: 'cryo', pap: ['Heckenschere', 'Heckenschere "Eis"', 'Heckenschere "Rundumschlag"'], unique: { t: 'spin' } },
  messer: { name: 'Kampfmesser', cls: 'nahkampf', type: 'melee', grip: 'pistol', rarity: 'common', slot: 'melee',
    dmg: 160, dmgPct: 0.03, rpm: 95, auto: true, arc: 80, range: 1.75, pierce: 1, move: 1.05, dismember: 0.2, head: 1.6, knock: 1.4, stagger: 0.7, wind: 0.10, recoil: 0.2,
    cost: 0, box: 0, score: 0, value: 20, element: 'shock', pap: ['Skalpell', 'Skalpell II', 'Skalpell III'] },

  // ---------- Wunderwaffen ----------
  tesla: { name: 'Teslagewehr', cls: 'wunder', type: 'tesla', grip: 'heavy', rarity: 'epic',
    dmg: 900, dmgPct: 0.9, chain: 7, chainRange: 5.5, chainFall: 0.88, rpm: 95, auto: false, mag: 6, reserve: 36, reload: 3.0, spread: 0, bloom: 0, moveSpread: 0, recoil: 0.5, pierce: 1, range: 24, move: 0.93, dismember: 0.35, head: 1, knock: 1.5, stagger: 1,
    cost: 0, box: 3, score: 8, value: 2600, shell: 'none', tracer: 'none', element: 'shock',
    pap: ['Tesla "Hochspannung"', 'Tesla "Blackout"', 'Tesla "Gewitterfront"'], unique: { t: 'storm', r: 4, time: 4, mul: 0.25 } },
  tscherenkow: { name: 'Tscherenkow', cls: 'wunder', type: 'beam', grip: 'heavy', rarity: 'irradiated',
    dmg: 190, dmgPct: 0.16, rpm: 600, auto: true, mag: 80, reserve: 320, reload: 2.8, spread: 0, bloom: 0, moveSpread: 0, recoil: 0.06, pierce: 99, range: 30, width: 0.35, move: 0.9, dismember: 0.5, head: 1, knock: 0.15, stagger: 0.12, spin: 0.25,
    cost: 0, box: 0, score: 12, value: 6000, shell: 'none', tracer: 'none', element: 'rad', irradiate: true,
    pap: ['Tscherenkow "Kritisch"', 'Tscherenkow "Überkritisch"', 'Tscherenkow "Kernschmelze"'], unique: { t: 'meltdown', r: 4, mul: 1.6, cd: 0.4 } },

  // ---------- Nur als Powerup ----------
  minigun: { name: 'Todesmaschine', cls: 'wunder', type: 'hitscan', grip: 'heavy', rarity: 'epic', temp: true,
    dmg: 170, dmgPct: 0.10, rpm: 1500, auto: true, mag: 9999, reserve: 0, reload: 1, spread: 3.5, bloom: 0, moveSpread: 0.4, recoil: 0.3, pierce: 4, range: 40, falloff: [30, 0.9], move: 0.88, dismember: 0.5, head: 1.6, knock: 1.6, stagger: 0.3, spin: 0.3,
    cost: 0, box: 0, score: 0, value: 0, shell: 'rifle', tracer: 'heavy', element: 'fire', pap: ['Todesmaschine', 'Todesmaschine', 'Todesmaschine'] },
};

// ===== Wurfwaffen (Gürtel / Startausrüstung) =====
export const GRENADES = {
  granate:  { name: 'Splittergranate', kind: 'frag', dmg: 700, dmgRound: 95, r: 4.6, fuse: 1.7, speed: 13, max: 4, perRound: 2, value: 40 },
  molotow:  { name: 'Molotowcocktail', kind: 'molotow', dmg: 120, dmgRound: 10, r: 3.0, contact: true, speed: 12, pool: { r: 2.9, dps: 0.38, time: 7 }, max: 3, perRound: 1, value: 45 },
  haftmine: { name: 'Haftmine', kind: 'mine', dmg: 1300, dmgRound: 140, r: 4.2, speed: 8, arm: 0.6, trigger: 1.6, max: 3, perRound: 1, value: 70 },
};

// ===== Verstärker ("Teilchenbeschleuniger"), drei Stufen =====
// dmg/mag/reserve sind Faktoren auf den Grundwert
export const PAP = [
  null,
  { dmg: 2, mag: 1.4, reserve: 1.25, element: false, unique: false, tracer: '#58c8ff' },
  { dmg: 4, mag: 1.7, reserve: 1.5, element: true, unique: false },
  { dmg: 8, mag: 2.0, reserve: 1.75, element: true, unique: true },
];

// ===== Elemente (ab Stufe II) =====
// chance je Treffer (Schrot/Dauerstrahl zählen weniger), cd = Abstand je Gegner
export const ELEMENTS = {
  fire:  { name: 'Brand', color: '#ff7a2a', chance: 0.30, cd: 0.5, dps: 0.22, time: 3.5 },           // Anteil des Gegnerlebens je s
  shock: { name: 'Schock', color: '#7fd4ff', chance: 0.22, cd: 1.6, stun: 1.0, chain: 2, range: 4, mul: 0.6 },
  cryo:  { name: 'Kryo', color: '#bfe8ff', chance: 0.30, cd: 0.6, slow: 0.45, time: 3.0, freezeAt: 3, freeze: 2.0, shatter: 1.6 },
  rad:   { name: 'Strahlung', color: '#4fb4ff', chance: 0.28, cd: 0.6, dps: 0.16, time: 5, spread: 2.6 }, // springt beim Tod über
};

// ===== Dauerhafte Waffenverbesserungen (Werkbank). Wirkung je Stufe. =====
export const UPGRADES = {
  lauf:    { name: 'Lauf',    max: 5, dmg: 0.08, range: 0.04, score: 0.6 },
  magazin: { name: 'Magazin', max: 5, mag: 0.12, reserve: 0.08, score: 0.4 },
  visier:  { name: 'Visier',  max: 4, spread: -0.10, head: 0.025, score: 0.4 },
  griff:   { name: 'Griff',   max: 4, recoil: -0.12, reload: 0.06, score: 0.3 },
};
