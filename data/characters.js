// Spielfiguren und Anpassung (reine Daten + kleine Helfer). Beschreibung von cfg: docs/NOTES-ui.md
export const CHARACTERS = {
  p_soldat: { id: 'p_soldat', model: 'p_soldat', name: 'Viktor', sex: 'Mann', role: 'Ex-Soldat, 41', height: 1.86,
    bio: 'War beim Räumtrupp, als Block 3 hochging. Kennt jeden Gang im Werk.',
    zones: { top: '#3c4043', pants: '#5a5342', vest: '#7a6c4e', gloves: '#38342e', hair: '#2b2622', skin: '#b98a6d' } },
  p_einsatz: { id: 'p_einsatz', model: 'p_einsatz', name: 'Lena', sex: 'Frau', role: 'Einsatzkräfte, 32', height: 1.74,
    bio: 'Letzte ihrer Einheit. Hat den Funkspruch gehört, den keiner beantwortet hat.',
    zones: { top: '#4a5156', pants: '#454c51', vest: '#2a2c2e', gloves: '#1f2021', hair: '#3e2a20', skin: '#c99a80' } },
};
export const PLAYER_IDS = Object.keys(CHARACTERS);

export const ZONES = [
  { id: 'top', name: 'Oberteil', camo: true, focus: 'torso' },
  { id: 'pants', name: 'Hose', camo: true, focus: 'legs' },
  { id: 'vest', name: 'Weste', camo: true, focus: 'torso' },
  { id: 'gloves', name: 'Handschuhe, Stiefel', camo: true, focus: 'hands' },
  { id: 'hair', name: 'Haare, Bart', focus: 'head' },
  { id: 'skin', name: 'Hautton', focus: 'head' },
];
// Kamera-Zonen: Höhe relativ zur Körpergröße, Abstand in m, Drehung der Figur (rad)
export const ZONE_FOCUS = {
  full: { bone: 'hips', h: .5, dist: 4.95, yaw: .35 },
  head: { bone: 'head', h: .915, dist: 1.35, yaw: .3 },
  torso: { bone: 'chest', h: .75, dist: 2.25, yaw: .3 },
  back: { bone: 'chest', h: .72, dist: 2.1, yaw: 2.75 },
  shoulder: { bone: 'chest', h: .8, dist: 1.6, yaw: .75 },
  hands: { bone: 'hips', h: .5, dist: 2.6, yaw: .45 },
  hips: { bone: 'hips', h: .56, dist: 1.8, yaw: .4 },
  legs: { bone: 'hips', h: .33, dist: 2.3, yaw: .3 },
  knee: { bone: 'lowerLegL', h: .3, dist: 1.6, yaw: .35 },
  lamp: { bone: 'chest', h: .6, dist: 4.2, yaw: 1.05 },
  arm: { bone: 'upperArmL', h: .74, dist: 1.9, yaw: -1.35 },
};

// Gedeckte, zur Welt passende Farbkarten je Zone
export const SWATCHES = {
  cloth: ['#1b1d1e', '#33373a', '#5b6063', '#8b8d88', '#b9b3a3', '#3d4431', '#565b3c', '#75704e', '#8a7650', '#a48d63',
    '#4b3a2a', '#6b4a30', '#27333f', '#37506a', '#4f6d78', '#5a2320', '#7c2e24', '#a1532b', '#b98a2e', '#c4b23a'],
  hair: ['#0f0e0d', '#241c17', '#3e2a20', '#5a3d28', '#7b5736', '#a27a4b', '#c9a671', '#e0cfa6', '#8b8a86', '#d4d2cc', '#6e2b18', '#94401f'],
  skin: ['#f0cdb4', '#e2b597', '#d39f80', '#c0896a', '#a87352', '#8b5a3e', '#6d442e', '#4f3021', '#37211a', '#a9a08e'],
  light: ['#fff1d6', '#ffffff', '#d7e8ff', '#ffd08a', '#ffb052', '#d8ffcf', '#ff8d7a'],
  laser: ['#ff2a1f', '#37ff4d', '#3f8bff', '#ffb01f', '#c45cff', '#ffffff'],
};

// price 0 = frei. cols: [Zweitfarbe, Drittfarbe] als Vorschlag
export const CAMOS = [
  { id: 'none', name: 'Ohne', price: 0, cols: ['#2b2d2b', '#111312'] },
  { id: 'fleck', name: 'Flecktarn', price: 0, cols: ['#4a3a26', '#1e221b'] },
  { id: 'streifen', name: 'Streifen', price: 600, cols: ['#2f3a2b', '#17191a'] },
  { id: 'digital', name: 'Digital', price: 1000, cols: ['#6d7069', '#25282a'] },
  { id: 'hex', name: 'Hexagon', price: 1600, cols: ['#51564f', '#1c1f20'] },
  { id: 'schwarz', name: 'Schwarz', price: 2400, cols: ['#17181a', '#060707'] },
];

export const GEAR_SLOTS = [
  { id: 'head', name: 'Kopf', focus: 'head' }, { id: 'face', name: 'Maske', focus: 'head' }, { id: 'eyes', name: 'Augen', focus: 'head' },
  { id: 'back', name: 'Rücken', focus: 'back' }, { id: 'shoulder', name: 'Schultern', focus: 'shoulder' },
  { id: 'knee', name: 'Knie', focus: 'knee' }, { id: 'belt', name: 'Gürtel', focus: 'hips' }, { id: 'radio', name: 'Funk', focus: 'torso' },
];
const g = (slot, id, name, bone, price, x) => ({ id, slot, name, bone, price, model: id, ...x });
export const GEAR = [
  g('head', 'muetze', 'Strickmütze', 'head', 0, { hidesHair: true }),
  g('head', 'barett', 'Barett', 'head', 300),
  g('head', 'kapuze', 'Kapuze', 'head', 500, { hidesHair: true }),
  g('head', 'helm_schutz', 'Werkshelm', 'head', 600),
  g('head', 'helm_stahl', 'Stahlhelm', 'head', 1400, { hidesHair: true }),
  g('head', 'helm_kevlar', 'Kevlarhelm', 'head', 2600, { hidesHair: true }),
  g('face', 'tuch', 'Halstuch', 'head', 0),
  g('face', 'atemmaske', 'Atemmaske', 'head', 700),
  g('face', 'gasmaske', 'Gasmaske', 'head', 2000),
  g('eyes', 'brille', 'Schießbrille', 'head', 250),
  g('eyes', 'schutzbrille', 'Schutzbrille', 'head', 550),
  g('eyes', 'nachtsicht', 'Nachtsichtgerät', 'head', 3600),
  g('back', 'ruck_klein', 'Tagesrucksack', 'chest', 0),
  g('back', 'ruck_sturm', 'Sturmrucksack', 'chest', 950),
  g('back', 'flaschen', 'Atemluftflaschen', 'chest', 1700),
  g('back', 'ruck_funk', 'Funkrucksack', 'chest', 2250),
  g('shoulder', 'schulter_kevlar', 'Kevlarpolster', 'shoulder', 750, { pair: true }),
  g('shoulder', 'schulter_stahl', 'Stahlplatten', 'shoulder', 1900, { pair: true }),
  g('knee', 'knie_schoner', 'Knieschoner', 'lowerLeg', 300, { pair: true }),
  g('knee', 'knie_stahl', 'Stahlschienen', 'lowerLeg', 1300, { pair: true }),
  g('belt', 'dosimeter', 'Stabdosimeter', 'hips', 0),
  g('belt', 'guertel_patronen', 'Patronengürtel', 'hips', 900),
  g('radio', 'funk', 'Handfunkgerät', 'chest', 350),
];
export const GEAR_BY_ID = Object.fromEntries(GEAR.map(x => [x.id, x]));

export const BADGES = [
  { id: 'keins', name: 'Ohne', price: 0 }, { id: 'atom', name: 'Reaktorblock', price: 0 }, { id: 'winkel', name: 'Dienstgrad', price: 0 },
  { id: 'kreuz', name: 'Sanitäter', price: 200 }, { id: 'stern', name: 'Stern', price: 350 }, { id: 'kranich', name: 'Kranich', price: 650 },
  { id: 'wolf', name: 'Wolf', price: 1000 }, { id: 'zahn', name: 'Zahnrad', price: 500 },
];
export const POSES = [
  { id: 'stand', name: 'Locker', price: 0 }, { id: 'bereit', name: 'Bereit', price: 0 }, { id: 'arme', name: 'Hände verschränkt', price: 250 },
  { id: 'gruss', name: 'Meldung', price: 350 }, { id: 'schulter', name: 'Waffe geschultert', price: 600 }, { id: 'sieg', name: 'Sieg', price: 1000 },
];
export const CALLSIGNS = ['VIKTOR', 'LENA', 'GRAUWOLF', 'KRÄHE', 'FALKE', 'ROST', 'SCHICHT 3', 'ASCHE', 'NACHTDIENST', 'KESSEL', 'MARDER', 'NORDTOR'];

export function defaultCfg(char = 'p_soldat') {
  const c = CHARACTERS[char] || CHARACTERS.p_soldat;
  return {
    v: 1, char: c.id, callsign: c.name.toUpperCase(),
    zones: { top: null, pants: null, vest: null, gloves: null, hair: null, skin: null },
    camo: { pattern: 'none', strength: .8, scale: 1, c2: '#4a3a26', c3: '#1e221b', on: { top: true, pants: true, vest: false, gloves: false } },
    dirt: .25, wear: .3, blood: 0,
    gear: { head: null, face: null, eyes: null, back: null, shoulder: null, knee: null, belt: null, radio: null },
    body: { height: 1, build: 0 },
    lamp: '#fff1d6', laser: '#ff2a1f',
    badge: { id: 'atom', color: '#c9b98a' }, pose: 'stand',
  };
}
const HEX = /^#[0-9a-f]{6}$/i;
const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
// Prüft fremde/alte cfg-Daten Feld für Feld (Import!)
export function sanitizeCfg(c) {
  if (!c || !CHARACTERS[c.char]) return defaultCfg('p_soldat');
  const d = defaultCfg(c.char), col = (v, f) => HEX.test(v) ? v.toLowerCase() : f;
  d.callsign = String(c.callsign || d.callsign).replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 14) || d.callsign;
  for (const k in d.zones) d.zones[k] = col(c.zones?.[k], null);
  const m = c.camo || {};
  if (CAMOS.some(x => x.id === m.pattern)) d.camo.pattern = m.pattern;
  d.camo.strength = num(m.strength, 0, 1, .8); d.camo.scale = num(m.scale, .5, 2, 1);
  d.camo.c2 = col(m.c2, d.camo.c2); d.camo.c3 = col(m.c3, d.camo.c3);
  for (const k in d.camo.on) if (typeof m.on?.[k] === 'boolean') d.camo.on[k] = m.on[k];
  for (const k of ['dirt', 'wear', 'blood']) d[k] = num(c[k], 0, 1, d[k]);
  for (const k in d.gear) { const it = GEAR_BY_ID[c.gear?.[k]]; d.gear[k] = it && it.slot === k ? it.id : null; }
  d.body.height = num(c.body?.height, .94, 1.06, 1); d.body.build = num(c.body?.build, -1, 1, 0);
  d.lamp = col(c.lamp, d.lamp); d.laser = col(c.laser, d.laser);
  if (BADGES.some(b => b.id === c.badge?.id)) d.badge.id = c.badge.id;
  d.badge.color = col(c.badge?.color, d.badge.color);
  if (POSES.some(p => p.id === c.pose)) d.pose = c.pose;
  return d;
}
// Zufall nur aus freigeschalteten Dingen
export function randomCfg(char, isFree, rnd = Math.random) {
  const pick = a => a[Math.floor(rnd() * a.length)], d = defaultCfg(char);
  const base = pick(SWATCHES.cloth), alt = pick(SWATCHES.cloth);
  d.zones.top = base; d.zones.pants = rnd() < .5 ? base : alt; d.zones.vest = rnd() < .5 ? alt : pick(SWATCHES.cloth.slice(0, 10));
  d.zones.gloves = pick(SWATCHES.cloth.slice(0, 13)); d.zones.hair = pick(SWATCHES.hair); d.zones.skin = pick(SWATCHES.skin.slice(0, 9));
  const cam = pick(CAMOS.filter(c => isFree('camo', c))); d.camo.pattern = cam.id; [d.camo.c2, d.camo.c3] = cam.cols;
  d.camo.strength = .5 + rnd() * .5; d.camo.scale = .7 + rnd() * .8; d.camo.on.vest = rnd() < .4;
  d.dirt = rnd() * .7; d.wear = rnd() * .7; d.blood = rnd() < .4 ? rnd() * .6 : 0;
  for (const s of GEAR_SLOTS) { const l = GEAR.filter(x => x.slot === s.id && isFree('gear', x)); if (l.length && rnd() < .55) d.gear[s.id] = pick(l).id; }
  d.body.height = .95 + rnd() * .1; d.body.build = rnd() * 1.6 - .8;
  d.lamp = pick(SWATCHES.light); d.laser = pick(SWATCHES.laser);
  d.badge = { id: pick(BADGES.filter(b => isFree('badge', b))).id, color: pick(['#c9b98a', '#b3a89a', '#8f2f26', '#6f7f66', '#d0cdc4']) };
  d.pose = pick(POSES.filter(p => isFree('pose', p))).id; d.callsign = pick(CALLSIGNS);
  return d;
}
