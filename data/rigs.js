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
  pistol: { aim: [-.02, .20, .84], low: [-.05, -.52, .66], pitch: 46, yaw: 6, roll: 0, turn: [4, 0], kick: [.05, 9], elbowR: [-.62, -.78, -.1], elbowL: [.62, -.78, -.1], cheek: 0, duck: .16 },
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
  mp5k: { r: 12, y: .03, back: .235, l: 'schaft', lp: [0, .040, .175], w: .024, turn: [16, 14] }, skorpion: { as: 'rifle', r: 4, y: .01, l: 'stuetz', turn: [20, 18] },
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
    p_soldat: { R: { p: [-.0249, -.0315, -.0526], q: [.5763, -.5151, -.4654, -.4312], f: [[11, 9, -14, 7, 3], [17, 35, 36, 11, 8], [55, 72, 29, -5, 4], [52, 71, 35, 0, -3], [55, 75, 34, 0, -2]] },
      L: { p: [.0526, -.0115, -.0508], q: [.4386, .4757, .4788, -.5934], f: [[10, -10, 2, 12, -35], [51, 40, 20, -8, 5], [40, 36, 62, -5, -8], [37, 28, 5, 12, -3], [62, 88, 1, 11, -7]] }, Z: [-12, 0, 0, -5, 1] },
    p_einsatz: { R: { p: [-.0339, -.0329, -.0617], q: [.5846, -.5672, -.2796, -.5082], f: [[4, 13, -9, 11, 3], [35, 9, 24, 10, 7], [64, 47, 59, -4, 4], [57, 46, 52, 0, 2], [43, 46, 45, 0, -2]] },
      L: { p: [.0523, -.0234, -.0398], q: [.4651, .4838, .5098, -.5383], f: [[16, -10, -15, 13, -48], [66, 48, 34, -10, 5], [82, 24, 28, -10, -4], [72, 24, 59, -6, 3], [52, 39, 43, -3, 0]] }, Z: [-2, 1, 1, 12, 5] },
  },
  nashorn: { size: 1,
    p_soldat: { R: { p: [-.0328, -.0425, -.0612], q: [.5771, -.603, -.237, -.4972], f: [[5, 19, 12, 4, 6], [38, 37, 2, 11, 8], [56, 86, 52, -5, 3], [56, 88, 39, 0, 0], [59, 77, 41, -5, 0]] },
      L: { p: [.0531, -.0347, -.0426], q: [.4448, .4893, .5816, -.4739], f: [[-25, 18, 34, 26, -44], [52, 36, 32, -7, -4], [58, 60, 0, -8, 0], [36, 64, 13, -10, -8], [53, 42, 34, -4, 4]] }, Z: [2, 4, 13, 12, 8] },
    p_einsatz: { R: { p: [-.0416, -.0397, -.0567], q: [.59, -.5839, -.2645, -.491], f: [[2, 20, 25, 3, 4], [43, 28, 18, 10, 8], [43, 51, 49, -6, 5], [53, 63, 44, 0, 0], [41, 80, 52, 0, 0]] },
      L: { p: [.0523, -.0334, -.0416], q: [.4508, .4756, .5487, -.5191], f: [[-19, 15, 16, 28, -40], [78, 38, 9, -6, 8], [69, 43, 3, -6, -8], [80, 38, 15, 0, 7], [70, 26, 34, 11, -3]] }, Z: [1, 4, 13, 12, 8] },
  },
  skorpion: { size: 1,
    p_soldat: { R: { p: [-.0253, -.0339, -.0613], q: [.6, -.5431, -.2889, -.5115], f: [[40, -10, -15, 2, -2], [-3, 63, 23, 10, 8], [40, 41, 50, 0, 5], [40, 30, 52, 0, 0], [20, 26, 61, 0, -3]] },
      L: { p: [.0458, -.0096, -.0433], q: [.4403, .3553, .5944, -.5714], f: [[-9, -7, -3, 4, 4], [61, 32, 15, -9, -8], [44, 54, 8, -9, -5], [36, 36, 48, -2, -8], [76, 24, 22, 1, -2]] }, Z: [10, 1, 0, 12, 8] },
    p_einsatz: { R: { p: [-.0341, -.033, -.0532], q: [.5854, -.5536, -.2784, -.5228], f: [[11, 9, 12, 2, 4], [33, 26, 26, 6, 3], [54, 53, 46, -1, 3], [53, 39, 45, 0, -5], [34, 39, 41, -4, -7]] },
      L: { p: [.0525, -.0128, -.039], q: [.4649, .4822, .4901, -.5578], f: [[-23, 8, 39, 30, -34], [76, 15, 61, 10, -8], [72, 32, 31, -10, 3], [61, 32, 27, -10, -6], [30, 44, 43, -1, 4]] }, Z: [0, 5, 3, 12, 5] },
  },
};

// Menueposen mit Waffe: ueberschreiben die gesenkte Haltung, je Griffart. one = nur rechte Hand, off = Waffe ausblenden, Arme aus dem Clip
export const POSE_HOLD = {
  pose_menu: { pistol: { low: [-.02, -.60, .56], pitch: 50, yaw: 14, roll: 0, turn: [0, 0] }, rifle: { pitch: 40, yaw: 36, roll: 8, turn: [0, 22] }, heavy: { low: [-.24, -.66, .40], pitch: 6, yaw: 34, turn: [0, 26] } },
  pose_bereit: { pistol: { low: [-.04, -.22, .72], pitch: 6, yaw: 6, turn: [0, 6] }, rifle: { pitch: 10, yaw: 14, roll: 0, turn: [0, 30] } },
  pose_schulter: { pistol: { low: [-.36, -.06, .42], pitch: -78, yaw: 14, roll: 0, turn: [0, 0], one: true, elbowR: [-.55, -.85, -.1] }, all: { stock: false, low: [-.40, -.30, .42], pitch: -140, yaw: 4, roll: 0, turn: [0, 0], one: true, elbowR: [-.6, -.8, -.3] } },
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
