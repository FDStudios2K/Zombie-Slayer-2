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
  pistol: { side: -.02, rise: .20, reach: [.99, .98], pitch: 46, yaw: 4, roll: 0, turn: [2.5, 2.5], kick: [.05, 9], elbowR: [-.45, -.89, 0], elbowL: [.45, -.89, 0], cheek: 0, duck: .16 },
  klinge: { aim: [-.05, -.10, .86], low: [-.05, -.52, .66], pitch: 46, yaw: 6, roll: 0, turn: [4, 0], kick: [.05, 9], elbowR: [-.50, -.85, -.1], elbowL: [.50, -.85, -.1], cheek: 0 },
  rifle: { stock: true, pocket: [[.045, .010, .060], [.040, -.030, .060]], pitch: 38, yaw: 34, roll: 6, turn: [32, 26], kick: [.022, 2.2], elbowR: [-.62, -.78, -.12], elbowL: [.30, -.95, .02], cheek: 1 },
  heavy: { aim: [-.30, -.62, .34], low: [-.28, -.66, .36], pitch: 12, yaw: 22, roll: 0, turn: [30, 28], kick: [.05, 1.6], elbowR: [-.55, -.2, -.85], elbowL: [.6, -.5, -.1], cheek: 0 },
};

// Griffe je Waffe: as = andere Grundhaltung, r = Neigung des Pistolengriffs in Grad, y = Hoehe der Schaftmitte ueber dem Griff, back = Griff bis Schaftende (sonst aus den Modelldaten)
// px = Schaftende weiter zur Mitte (+) oder unter den Arm (-) in m
// l = linke Hand: schaft (von unten am Vorderschaft), griff (senkrechter Vordergriff), stuetz (um die rechte Hand), buegel (Tragebuegel oben); lp = Lage, w = halbe Breite des Vorderschafts
export const GRIPS = {
  std: { r: 16, y: .02, l: 'schaft', w: .026 },
  p8: { r: 14, l: 'stuetz' }, nashorn: { r: 16, l: 'stuetz' },
  mp5k: { r: 12, y: .03, back: .235, l: 'schaft', lp: [0, .040, .175], w: .024, turn: [16, 14] }, skorpion: { r: 4, y: .01, l: 'stuetz' },
  pumpe870: { r: 42, y: -.030, lp: [0, -.004, .400], w: .024 }, doppellauf: { r: 42, y: -.028, lp: [0, .018, .290], w: .028 }, saiga: { r: 18, y: -.005, lp: [0, .038, .340], w: .026 },
  g36: { r: 22, y: .035, lp: [0, .055, .330], w: .028 }, ak74: { r: 20, y: .022, lp: [0, .060, .320], w: .026 }, fal: { r: 40, y: -.022, lp: [0, .010, .310], w: .026 }, rpk: { r: 20, y: -.010, lp: [0, .042, .310], w: .026 },
  mg3: { as: 'rifle', r: 14, y: .045, lp: [0, .040, .330], w: .030 }, swd: { r: 42, y: -.022, lp: [0, .012, .370], w: .026 }, m79: { r: 14, y: .040, l: 'griff', lp: [0, .025, .306], w: .018 },
  tesla: { as: 'rifle', r: 12, y: .17, back: .16, px: -.05, l: 'griff', lp: [0, .020, .463], w: .016 }, tscherenkow: { as: 'rifle', r: 8, y: .19, back: .17, px: -.05, l: 'griff', lp: [0, .040, .438], w: .018 },
  minigun: { r: 10, l: 'buegel', lp: [0, .068, .165], w: .018 }, flammenwerfer: { r: 14 }, saege: { r: 10, l: 'buegel' },
  machete: { as: 'klinge', r: 0, faust: true }, messer: { as: 'klinge', r: 0, faust: true },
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

// Pistolenhaltung nach Fotos, aus Waffen- und Handmodell berechnet (tools/grip_fit.py), je Waffe und Figur. size = Groesse der Waffe in der Hand
// R/L: p = Handgelenk ab Griffpunkt in m, q = Drehung der Hand (Quaternion), f = Finger [Grund, Mitte, Spitze, Spreizen, Drehen] in Grad; Z = Zeigefinger gestreckt am Rahmen (Waffe gesenkt)
export const HANDS = {
  p8: { size: 1.18,
    p_soldat: { R: { p: [-.0425, -.0195, -.066], q: [-.4735, .5848, .4067, .5181], f: [[18, -2, -15, 0, 1], [-12, 53, 36, 4, 4], [42, 49, 57, 0, 2], [36, 35, 62, -5, -4], [83, 36, 23, 3, 0]] },
      L: { p: [.0527, -.0201, -.0402], q: [.4531, .5366, .51, -.4965], f: [[6, -10, -15, 24, -39], [56, 33, 42, -10, -1], [70, 27, 34, -2, -8], [62, 19, 46, -6, -7], [55, 42, 4, -10, -5]] }, Z: [-12, 0, 0, -8, 4] },
    p_einsatz: { R: { p: [-.0493, -.0187, -.0578], q: [-.4966, .5561, .4232, .5148], f: [[8, 17, -15, 7, -4], [36, 10, 13, 4, 8], [51, 60, 41, -6, 4], [52, 48, 43, 0, -2], [28, 51, 52, 0, -1]] },
      L: { p: [.0534, -.0126, -.042], q: [.4694, .5242, .4781, -.5257], f: [[4, -10, -15, 30, -32], [36, 34, 22, 12, 8], [74, 44, 20, 2, 4], [72, 37, 5, -2, -4], [51, 38, 27, -5, -8]] }, Z: [-12, 0, 0, -9, 6] },
  },
  nashorn: { size: 1,
    p_soldat: { R: { p: [-.0416, -.0339, -.0594], q: [-.5413, .5689, .3805, .4885], f: [[-8, 21, 24, 4, 9], [39, 19, 15, 12, 8], [50, 41, 49, -6, 4], [52, 87, 50, 0, 0], [52, 87, 53, 0, 0]] },
      L: { p: [.051, -.0348, -.0462], q: [.4436, .5356, .5342, -.4806], f: [[-24, 21, 8, 26, -43], [58, 22, 42, -9, 4], [64, 44, 13, -9, -4], [68, 29, 31, 7, -5], [55, 29, 45, -2, 4]] }, Z: [-5, 3, 7, 12, 3] },
    p_einsatz: { R: { p: [-.0574, -.0304, -.0512], q: [-.5047, .6026, .4039, .4679], f: [[3, 13, 20, 7, 4], [33, 26, 26, 11, 8], [54, 52, 44, -1, 7], [41, 74, 40, 3, -4], [51, 88, 62, 2, 0]] },
      L: { p: [.0527, -.0324, -.0419], q: [.5039, .5247, .4645, -.505], f: [[-24, -8, 58, 27, -21], [55, 45, 44, -9, -3], [70, 36, 14, -9, -8], [83, 24, 17, 6, -5], [72, 20, 31, -6, 8]] }, Z: [3, 7, 4, 7, 4] },
  },
  skorpion: { size: 1,
    p_soldat: { R: { p: [-.0422, -.0267, -.057], q: [-.5071, .6135, .3416, .4998], f: [[21, 8, -14, 4, -2], [-7, 56, 34, 4, 3], [40, 46, 53, 4, -2], [36, 31, 56, 0, 0], [93, 25, 58, 0, 0]] },
      L: { p: [.0525, -.0117, -.0496], q: [.4525, .5626, .4657, -.5117], f: [[-22, -6, 12, 34, -13], [36, 45, 39, -4, -2], [45, 32, 54, -10, -5], [34, 29, 50, -6, -6], [80, 16, 34, 0, 8]] }, Z: [-11, 4, 3, 8, 0] },
    p_einsatz: { R: { p: [-.0496, -.0209, -.047], q: [-.4895, .5358, .4248, .5412], f: [[7, 14, 0, 16, -11], [5, 67, 37, -7, -8], [58, 50, 31, 1, -3], [51, 43, 37, 0, 1], [29, 36, 53, 5, -2]] },
      L: { p: [.0516, -.0233, -.04], q: [.5346, .4925, .4882, -.4831], f: [[-20, -10, 35, 33, -3], [54, 49, 24, -10, 8], [58, 44, 25, 1, -8], [61, 34, 17, -10, -7], [38, 46, 25, -10, -6]] }, Z: [-12, 2, 3, -10, -8] },
  },
};

// Menueposen mit Waffe: ueberschreiben die gesenkte Haltung, je Griffart. one = nur rechte Hand, off = Waffe ausblenden, Arme aus dem Clip
export const POSE_HOLD = {
  pose_menu: { pistol: { pitch: 54, yaw: 0, roll: 0, turn: [4, 4] }, rifle: { pitch: 40, yaw: 36, roll: 8, turn: [0, 22] }, heavy: { low: [-.24, -.66, .40], pitch: 6, yaw: 34, turn: [0, 26] } },
  pose_bereit: { pistol: { pitch: 14, yaw: 4, reach: [.99, .98] }, rifle: { pitch: 10, yaw: 14, roll: 0, turn: [0, 30] } },
  pose_schulter: { pistol: { reach: null, low: [-.46, .06, .30], pitch: -70, yaw: 8, roll: 0, turn: [0, 0], one: true, elbowR: [-.15, -.95, .25] }, all: { stock: false, low: [-.40, -.30, .42], pitch: -140, yaw: 4, roll: 0, turn: [0, 0], one: true, elbowR: [-.6, -.8, -.3] } },
  pose_sieg: { pistol: { reach: null, low: [-.60, .46, .36], pitch: -76, yaw: 10, roll: 0, turn: [0, 0], one: true, elbowR: [-.75, -.6, .25] }, all: { stock: false, low: [-.56, .22, .50], pitch: -72, yaw: 10, roll: 0, turn: [0, 0], one: true, elbowR: [-.9, -.2, .1] } },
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
