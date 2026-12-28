// Skelett und Figuren-Feineinstellung (reine Daten). Besitzer: CHAR
export const BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'upperArmL', 'lowerArmL', 'handL', 'shoulderR', 'upperArmR', 'lowerArmR', 'handR',
  'upperLegL', 'lowerLegL', 'footL', 'toeL', 'upperLegR', 'lowerLegR', 'footR', 'toeR'];
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];
export const LIMBS = { head: 1, armL: 2, armR: 3, legL: 4, legR: 5 };          // Nummer in der Schnittmaske
export const LIMB_BONES = { head: ['neck', 'head'], armL: ['upperArmL', 'lowerArmL', 'handL'], armR: ['upperArmR', 'lowerArmR', 'handR'], legL: ['upperLegL', 'lowerLegL', 'footL', 'toeL'], legR: ['upperLegR', 'lowerLegR', 'footR', 'toeR'] };

// Waffenhaltung: Lage des rechten Griffs, bezogen auf Schulterhoehe/-mitte, Einheit = Armlaenge; x links, y oben, z vorn. low = gesenkt (Laufen, Menue)
// pitch/yaw/roll in Grad fuer die gesenkte Haltung (nach unten / nach links / Verkanten)
// turn = Oberkoerper seitlich eindrehen in Grad (linke Schulter vor), [Anschlag, gesenkt]: ohne das reicht der linke Arm nicht an den Vorderschaft
export const HOLDS = {
  pistol: { aim: [-.06, -.10, .80], low: [-.10, -.50, .62], pitch: 48, yaw: 16, roll: 0, turn: [0, 0], kick: [.10, 11], elbowR: [-.55, -.8, -.25], elbowL: [.55, -.8, -.25] },
  rifle: { aim: [-.20, -.20, .46], low: [-.20, -.44, .50], pitch: 26, yaw: 40, roll: 8, turn: [34, 30], kick: [.10, 4], elbowR: [-.75, -.65, -.35], elbowL: [.35, -.9, .05] },
  heavy: { aim: [-.26, -.58, .40], low: [-.26, -.64, .40], pitch: 14, yaw: 26, roll: 0, turn: [38, 36], kick: [.07, 2], elbowR: [-.7, -.2, -.8], elbowL: [.5, -.6, -.2] },
};

// Menueposen mit Waffe: ueberschreiben die gesenkte Haltung, je Griffart. one = nur rechte Hand, off = Waffe ausblenden, Arme aus dem Clip
export const POSE_HOLD = {
  pose_menu: { pistol: { low: [-.35, -.93, .37], pitch: 56, yaw: 8, roll: 0, turn: [0, 0], one: true, elbowR: [-.45, -.4, -.9] }, rifle: { low: [-.26, -.60, .50], pitch: -34, yaw: 52, roll: -14, turn: [0, 14] }, heavy: { low: [-.24, -.62, .48], pitch: -8, yaw: 44, turn: [0, 26] } },
  pose_bereit: { rifle: { low: [-.22, -.40, .54], pitch: 24, yaw: 44, turn: [0, 30] } },
  pose_schulter: { all: { low: [-.40, -.16, .50], pitch: -148, yaw: 4, roll: 0, turn: [0, 0], one: true, elbowR: [-.6, -.8, -.3] } },
  pose_sieg: { all: { low: [-.56, .22, .50], pitch: -72, yaw: 10, roll: 0, turn: [0, 0], one: true, elbowR: [-.9, -.2, .1] } },
  pose_gruss: { off: true },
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
