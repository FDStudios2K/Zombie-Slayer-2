// Skelett und Figuren-Feineinstellung (reine Daten). Besitzer: CHAR
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'upperArmL', 'lowerArmL', 'handL', 'shoulderR', 'upperArmR', 'lowerArmR', 'handR',
  'upperLegL', 'lowerLegL', 'footL', 'toeL', 'upperLegR', 'lowerLegR', 'footR', 'toeR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
export const LIMBS = { head: 1, armL: 2, armR: 3, legL: 4, legR: 5 };          // Nummer in der Schnittmaske
export const LIMB_BONES = { head: ['neck', 'head'], armL: ['upperArmL', 'lowerArmL', 'handL'], armR: ['upperArmR', 'lowerArmR', 'handR'], legL: ['upperLegL', 'lowerLegL', 'footL', 'toeL'], legR: ['upperLegR', 'lowerLegR', 'footR', 'toeR'] };

// Waffenhaltung. Waffen mit Schaft (stock) haengen an der rechten Schulter: Schaftende in der Schultermulde, Griff und Lauf ergeben sich daraus.
// pocket = Schultermulde ab Schultergelenk in m [zur Mitte, hoch, vorn], [Anschlag, gesenkt]; pitch/yaw/roll in Grad = gesenkte Haltung (nach unten / nach links / Verkanten)
// Waffen ohne Schaft: Griffpunkt aim/low ab Schultermitte in Armlaengen (x links, y oben, z vorn)
// turn = Oberkoerper seitlich eindrehen in Grad (linke Schulter vor), [Anschlag, gesenkt]; cheek = Kopf zum Schaft neigen
export const HOLDS = {
  pistol: { aim: [-.05, -.10, .86], low: [-.05, -.52, .66], pitch: 46, yaw: 6, roll: 0, turn: [4, 0], kick: [.05, 9], elbowR: [-.50, -.85, -.1], elbowL: [.50, -.85, -.1], cheek: .25 },
  rifle: { stock: true, pocket: [[.045, .010, .060], [.040, -.030, .060]], pitch: 38, yaw: 34, roll: 6, turn: [32, 26], kick: [.022, 2.2], elbowR: [-.62, -.78, -.12], elbowL: [.30, -.95, .02], cheek: 1 },
  heavy: { aim: [-.30, -.62, .34], low: [-.28, -.66, .36], pitch: 12, yaw: 22, roll: 0, turn: [30, 28], kick: [.05, 1.6], elbowR: [-.55, -.2, -.85], elbowL: [.6, -.5, -.1], cheek: 0 },
};

// Griffe je Waffe: as = andere Grundhaltung, r = Neigung des Pistolengriffs in Grad, y = Hoehe der Schaftmitte ueber dem Griff, back = Griff bis Schaftende (sonst aus den Modelldaten)
// px = Schaftende weiter zur Mitte (+) oder unter den Arm (-) in m
// l = linke Hand: schaft (von unten am Vorderschaft), griff (senkrechter Vordergriff), stuetz (um die rechte Hand), buegel (Tragebuegel oben); lp = Lage, w = halbe Breite des Vorderschafts
export const GRIPS = {
  std: { r: 16, y: .02, l: 'schaft', w: .026 },
  p8: { r: 14, l: 'stuetz' }, nashorn: { r: 16, l: 'stuetz' },
  mp5k: { r: 12, y: .03, back: .235, l: 'schaft', lp: [0, .040, .175], w: .024, turn: [16, 14] }, skorpion: { as: 'rifle', r: 4, y: .01, l: 'griff', lp: [0, -.075, .022], w: .016, turn: [20, 18] },
  pumpe870: { r: 42, y: -.030, lp: [0, -.004, .400], w: .024 }, doppellauf: { r: 42, y: -.028, lp: [0, .018, .290], w: .028 }, saiga: { r: 18, y: -.005, lp: [0, .038, .340], w: .026 },
  g36: { r: 22, y: .035, lp: [0, .055, .330], w: .028 }, ak74: { r: 20, y: .022, lp: [0, .060, .320], w: .026 }, fal: { r: 40, y: -.022, lp: [0, .010, .310], w: .026 }, rpk: { r: 20, y: -.010, lp: [0, .042, .310], w: .026 },
  mg3: { as: 'rifle', r: 14, y: .045, lp: [0, .040, .330], w: .030 }, swd: { r: 42, y: -.022, lp: [0, .012, .370], w: .026 }, m79: { r: 14, y: .040, l: 'griff', lp: [0, .025, .306], w: .018 },
  tesla: { as: 'rifle', r: 12, y: .17, back: .16, px: -.05, l: 'griff', lp: [0, .020, .463], w: .016 }, tscherenkow: { as: 'rifle', r: 8, y: .19, back: .17, px: -.05, l: 'griff', lp: [0, .040, .438], w: .018 },
  minigun: { r: 10, l: 'buegel', lp: [0, .068, .165], w: .018 }, flammenwerfer: { r: 14 }, saege: { r: 10, l: 'buegel' },
  machete: { r: 0, faust: true }, messer: { r: 0, faust: true },
};

// Finger: Beugung in Grad je Glied (Grund, Mitte, Spitze) fuer Daumen, Zeige-, Mittel-, Ring-, kleinen Finger
export const FINGERS = {
  offen: [[4, 6, 6], [10, 16, 8], [14, 20, 10], [18, 24, 12], [22, 26, 14]],
  flach: [[2, 2, 2], [0, 2, 0], [0, 2, 0], [0, 2, 0], [0, 2, 0]],
  griff: [[34, 22, 18], [24, 44, 20], [62, 78, 40], [66, 80, 42], [70, 78, 44]],
  faust: [[30, 34, 24], [64, 78, 42], [66, 80, 42], [68, 82, 42], [70, 80, 44]],
  schaft: [[14, 10, 8], [44, 40, 22], [48, 44, 24], [50, 46, 26], [52, 46, 26]],
  stuetz: [[20, 8, 6], [58, 54, 26], [60, 56, 28], [62, 58, 30], [64, 58, 30]],
};

// Menueposen mit Waffe: ueberschreiben die gesenkte Haltung, je Griffart. one = nur rechte Hand, off = Waffe ausblenden, Arme aus dem Clip
export const POSE_HOLD = {
  pose_menu: { pistol: { low: [-.02, -.60, .56], pitch: 50, yaw: 14, roll: 0, turn: [0, 0] }, rifle: { pitch: 40, yaw: 36, roll: 8, turn: [0, 22] }, heavy: { low: [-.24, -.66, .40], pitch: 6, yaw: 34, turn: [0, 26] } },
  pose_bereit: { pistol: { low: [-.04, -.22, .72], pitch: 6, yaw: 6, turn: [0, 6] }, rifle: { pitch: 10, yaw: 14, roll: 0, turn: [0, 30] } },
  pose_schulter: { all: { stock: false, low: [-.40, -.30, .42], pitch: -140, yaw: 4, roll: 0, turn: [0, 0], one: true, elbowR: [-.6, -.8, -.3] } },
  pose_sieg: { all: { stock: false, low: [-.56, .22, .50], pitch: -72, yaw: 10, roll: 0, turn: [0, 0], one: true, elbowR: [-.9, -.2, .1] } },
  pose_gruss: { off: true, finger: 'flach' },
  pose_arme: { off: true, wrists: { L: [.10, -.79, .46], R: [-.13, -.83, .46], dirL: [-.86, -.50, .06], dirR: [.80, -.60, .05], backL: [-.05, .22, .97], backR: [.05, .22, .97] } },   // Haende vor dem Koerper verschraenkt: Handgelenke in Armlaengen, Finger- und Handrueckenrichtung
};

// back = Hoehe von Flaschen/Reiter hinter dem Ruecken in m (Ragdoll liegt darauf); hand = Handlaenge in m bei Ueberlaenge (Finger bleiben ueber dem Boden), quad = Clips auf allen Vieren
// je Figur: twist = Verteilung der Oberkoerperdrehung, tilt = Grundhaltung (Grad) auf Knochen, breath = Atmung, mass fuer Ragdoll, rim = Randlichtstaerke, jiggle fuer Zusatzknochen
const def = { twist: [.30, .38, .10, .10], mass: 1, rough: 1, blood: 0, dirt: .15, scale: 1 };
export const RIGS = {
  default: def,
  p_soldat: { ...def, dirt: 0 },
  p_einsatz: { ...def, dirt: 0 },
  z_verbrannt: { ...def, burn: .1, dirt: 0 },                       // Modell ist schon verkohlt
  z_schweisser: { ...def, back: .20, rim: .45 }, b_liquidator: { ...def, back: .32, rim: .6 }, m_ruecken: { ...def, back: .18 },
  m_langer: { ...def, hand: .48, quad: ['stalk_run', 'crawl'] }, m_finger: { ...def, hand: .49, quad: ['crawl'] },
};
export const rigOf = id => RIGS[id] || def;
