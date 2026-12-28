// ===== Bosse =====
// Aufbau wie Gegner (enemies.js), zusätzlich:
// hp       Faktor auf das Zombieleben der Runde
// phases   Liste ab Lebensanteil "at" (1 = von Anfang an). Jede Phase legt ihre Angriffe (parts) fest,
//          "enter" läuft beim Wechsel (Bausteine: scream, adds, emp, clones, gas).
// base     Bausteine, die in allen Phasen gelten
// weak     Schwachstellen: { id, name, bone, r, hp (Anteil vom Bossleben), mul (Schadensfaktor), back (nur von hinten),
//          open: 'always'|'attack', onBreak }
// loot     garantierte Beute: Anzahl Teile + Mindestseltenheit
// Weitere Angriffsbausteine nur für Bosse:
//  hook    {min,max,wind,speed,dmg,cd}          Kettenhaken: zieht den Spieler heran
//  beam    {range,wind,dur,dps,cd,turn}         Kernstrahl, dreht sich langsam mit
//  rain    {n,r,spread,delay,dmg,cd,pool,kind}  Einschläge auf markierten Kreisen
//  wave    {r,speed,dmg,wind,cd,n}              Bodenwelle (ausrollen, Abstand oder Deckung)
//  adds    {type,n,cd,max}                      ruft Helfer
//  blink   {min,max,wind,dmg,r,cd,n}            Teleportsprung hinter/auf den Spieler
//  clones  {n,hp,time}   emp {time}   gas {time,dps}

export const BOSSES = {
  schlaechter: { name: 'Der Schlächter', model: 'm_vielarm', family: 'boss', hp: 12, dmg: 36, walkSpeed: 3.0, r: 0.95, h: 2.7, scale: 1.35, mass: 30, stagger: 1, tint: '#9a7a72', glow: '#5a1208',
    clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_run'], sprint: ['brute_run'] },
    base: [{ t: 'noHead' }], loot: { n: 2, min: 'uncommon', bag: 1 },
    weak: [{ id: 'arm', name: 'Greifarm', bone: 'upperArmR', r: 0.55, hp: 0.16, mul: 1.5, onBreak: { limb: 'armR', stun: 3, dmgMul: 0.8 } }],
    phases: [
      { at: 1, speed: 1, parts: [{ t: 'charge', min: 5, max: 15, wind: 1.15, speed: 10.5, dur: 1.5, dmg: 28, cd: 8.5, grab: true, throwDmg: 18 }, { t: 'melee', range: 2.5, dmg: 1, wind: 0.75, cd: 1.6, arc: 130, clips: ['atk_z3', 'atk_z1'], knock: 6, ring: true }] },
      { at: 0.66, speed: 1.12, enter: [{ t: 'scream', r: 10, stun: 0.6, rage: 6 }], parts: [{ t: 'charge', min: 5, max: 15, wind: 0.85, speed: 12, dur: 1.4, dmg: 34, cd: 7, grab: true, throwDmg: 20 }, { t: 'shoot', proj: 'rubble', min: 6, max: 18, wind: 0.9, speed: 16, dmg: 36, r: 1.2, cd: 5, lob: true, splash: true, clip: 'throw' }, { t: 'melee', range: 2.5, dmg: 1, wind: 0.55, cd: 1.2, arc: 130, clips: ['atk_z3', 'atk_z1'], knock: 6, ring: true }] },
      { at: 0.33, speed: 1.28, enter: [{ t: 'scream', r: 12, stun: 0.8, rage: 9 }], parts: [{ t: 'charge', min: 4, max: 15, wind: 0.75, speed: 12.5, dur: 1.2, dmg: 36, cd: 6, grab: true, throwDmg: 20, chain: 2 }, { t: 'slam', range: 3.8, r: 4.6, dmg: 48, wind: 1.0, cd: 6 }, { t: 'shoot', proj: 'rubble', min: 6, max: 18, wind: 0.8, speed: 16, dmg: 36, r: 1.2, cd: 5, n: 2, spread: 14, lob: true, splash: true, clip: 'throw' }, { t: 'melee', range: 2.5, dmg: 1, wind: 0.5, cd: 1.0, arc: 140, clips: ['atk_z3', 'atk_z1'], knock: 6, ring: true }] },
    ] },

  liquidator: { name: 'Der Liquidator', model: 'b_liquidator', family: 'boss', hp: 21, dmg: 55, walkSpeed: 2.5, r: 0.85, h: 2.5, scale: 1.0, mass: 30, stagger: 1, glow: '#7a3408',
    clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_walk'], sprint: ['brute_run'] },
    base: [{ t: 'resist', fire: 0, bullet: 0.85 }], loot: { n: 2, min: 'rare', bag: 1 },
    weak: [{ id: 'tank', name: 'Tanks', bone: 'chest', r: 0.75, hp: 0.22, mul: 2.2, back: true, onBreak: { boom: { r: 5, dmg: 40 }, hpLoss: 0.12, stun: 3.5, disable: 'flame' } }],
    phases: [
      { at: 1, speed: 1, parts: [{ t: 'flame', range: 6.2, arc: 44, dps: 34, wind: 0.9, dur: 2.4, cd: 4.5, ground: true, clip: 'throw' }, { t: 'hook', min: 5, max: 14, wind: 0.9, speed: 19, dmg: 18, cd: 9 }, { t: 'melee', range: 2.2, dmg: 1, wind: 0.6, cd: 1.4, arc: 120, clips: ['atk_z3'], knock: 6 }] },
      { at: 0.66, speed: 1.15, enter: [{ t: 'adds', type: 'z_verbrannt', n: 5 }], parts: [{ t: 'flame', range: 6.8, arc: 60, dps: 36, wind: 0.85, dur: 2.8, cd: 4, ground: true, sweep: 1, clip: 'throw' }, { t: 'hook', min: 5, max: 15, wind: 0.8, speed: 21, dmg: 18, cd: 7 }, { t: 'rain', n: 4, r: 1.8, spread: 5, delay: 1.1, dmg: 35, cd: 10, kind: 'fire', pool: { r: 1.7, dps: 20, time: 6, kind: 'fire' } }, { t: 'melee', range: 2.2, dmg: 1, wind: 0.55, cd: 1.3, arc: 120, clips: ['atk_z3'], knock: 6 }] },
      { at: 0.33, speed: 1.35, enter: [{ t: 'scream', r: 8, stun: 0.4, rage: 6 }], parts: [{ t: 'flame', range: 7, arc: 360, dps: 34, wind: 1.2, dur: 2.0, cd: 7, clip: 'scream' }, { t: 'hook', min: 4, max: 16, wind: 0.7, speed: 23, dmg: 20, cd: 5 }, { t: 'rain', n: 6, r: 1.9, spread: 6, delay: 1.05, dmg: 35, cd: 8, kind: 'fire', pool: { r: 1.7, dps: 20, time: 7, kind: 'fire' } }, { t: 'melee', range: 2.3, dmg: 1, wind: 0.5, cd: 1.1, arc: 130, clips: ['atk_z3'], knock: 7 }] },
    ] },

  kollektiv: { name: 'Das Kollektiv', model: 'm_klumpen', family: 'boss', hp: 26, dmg: 62, walkSpeed: 1.7, r: 1.5, h: 2.95, scale: 1.35, mass: 60, stagger: 1, glow: '#3a4a12',
    clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_walk'], sprint: ['brute_walk'] },
    base: [{ t: 'resist', bullet: 0.8, acid: 0 }], loot: { n: 3, min: 'rare', bag: 2 },
    weak: [
      { id: 'b1', name: 'Beule', bone: 'shoulderL', r: 0.65, hp: 0.12, mul: 2, onBreak: { boom: { r: 4, dmg: 25, kind: 'acid' }, hpLoss: 0.06, stun: 1.5 } },
      { id: 'b2', name: 'Beule', bone: 'shoulderR', r: 0.65, hp: 0.12, mul: 2, onBreak: { boom: { r: 4, dmg: 25, kind: 'acid' }, hpLoss: 0.06, stun: 1.5 } },
      { id: 'b3', name: 'Beule', bone: 'spine', r: 0.7, hp: 0.14, mul: 2, back: true, onBreak: { boom: { r: 4, dmg: 25, kind: 'acid' }, hpLoss: 0.08, stun: 2.5, disable: 'rain' } }],
    phases: [
      { at: 1, speed: 1, parts: [{ t: 'slam', range: 4.4, r: 5, dmg: 60, wind: 1.05, cd: 4.5 }, { t: 'rain', n: 5, r: 2.0, spread: 6, delay: 1.2, dmg: 34, cd: 8, kind: 'acid', pool: { r: 2.0, dps: 20, time: 6, kind: 'acid' } }, { t: 'adds', type: 'z_kriecher', n: 3, cd: 11, max: 8 }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.7, cd: 1.7, arc: 140, clips: ['atk_z3'], knock: 7 }] },
      { at: 0.66, speed: 1.15, enter: [{ t: 'gas', time: 9, dps: 9 }], parts: [{ t: 'slam', range: 4.6, r: 5.2, dmg: 60, wind: 1.0, cd: 4.2, wave: true }, { t: 'rain', n: 7, r: 2.1, spread: 7, delay: 1.15, dmg: 34, cd: 7, kind: 'acid', pool: { r: 2.0, dps: 20, time: 7, kind: 'acid' } }, { t: 'adds', type: 'z_kriecher', n: 4, cd: 10, max: 10 }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.65, cd: 1.5, arc: 140, clips: ['atk_z3'], knock: 7 }] },
      { at: 0.33, speed: 1.6, enter: [{ t: 'scream', r: 12, stun: 0.8, rage: 8 }, { t: 'gas', time: 9, dps: 10 }], parts: [{ t: 'slam', range: 4.8, r: 5.5, dmg: 62, wind: 0.95, cd: 3.8, wave: true }, { t: 'charge', min: 3.6, max: 14, wind: 1.0, speed: 9, dur: 1.4, dmg: 50, cd: 9 }, { t: 'rain', n: 8, r: 2.1, spread: 7, delay: 1.05, dmg: 34, cd: 7, kind: 'acid', pool: { r: 2.0, dps: 22, time: 7, kind: 'acid' } }, { t: 'adds', type: 'm_beule', n: 1, cd: 18, max: 2 }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.6, cd: 1.4, arc: 140, clips: ['atk_z3'], knock: 7 }] },
    ] },

  koloss: { name: 'Reaktorkoloss', model: 'b_koloss', family: 'boss', hp: 26, dmg: 66, walkSpeed: 2.3, r: 1.2, h: 3.0, scale: 1.0, mass: 80, stagger: 1, glow: '#1c4c8a',
    clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_walk'], sprint: ['brute_run'] },
    base: [{ t: 'resist', bullet: 0.35, explosion: 0.6, fire: 0.5, rad: 0, shock: 0.8 }, { t: 'aura', r: 3.4, dps: 10, kind: 'rad' }], loot: { n: 3, min: 'epic', bag: 2 },
    weak: [{ id: 'kern', name: 'Reaktorkern', bone: 'chest', r: 0.95, hp: 0, mul: 3.4, front: true, open: 'attack' }],
    phases: [
      { at: 1, speed: 1, parts: [{ t: 'beam', range: 18, wind: 1.3, dur: 2.6, dps: 40, cd: 8, turn: 0.75, open: 2.5, clip: 'scream' }, { t: 'wave', r: 13, speed: 9.5, dmg: 40, wind: 1.0, cd: 7, n: 1, open: 1.6 }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.7, cd: 1.6, arc: 130, clips: ['atk_z3'], knock: 8, ring: true }] },
      { at: 0.66, speed: 1.15, enter: [{ t: 'adds', type: 'z_strahl', n: 4 }], parts: [{ t: 'beam', range: 20, wind: 1.2, dur: 3.2, dps: 42, cd: 7.5, turn: 0.95, open: 2.2, clip: 'scream' }, { t: 'wave', r: 14, speed: 10, dmg: 40, wind: 0.95, cd: 7, n: 2, open: 1.6 }, { t: 'charge', min: 5, max: 14, wind: 1.0, speed: 9.5, dur: 1.3, dmg: 52, cd: 11, open: 2.2 }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.65, cd: 1.4, arc: 130, clips: ['atk_z3'], knock: 8, ring: true }] },
      { at: 0.33, speed: 1.35, enter: [{ t: 'emp', time: 6 }], parts: [{ t: 'beam', range: 20, wind: 1.1, dur: 3.6, dps: 42, cd: 7, turn: 1.1, open: 2, twin: true, clip: 'scream' }, { t: 'wave', r: 15, speed: 10.5, dmg: 40, wind: 0.9, cd: 6, n: 3, open: 1.4 }, { t: 'rain', n: 6, r: 2, spread: 7, delay: 1.1, dmg: 38, cd: 9, kind: 'rad', pool: { r: 1.9, dps: 16, time: 6, kind: 'rad' } }, { t: 'melee', range: 2.8, dmg: 1, wind: 0.6, cd: 1.3, arc: 130, clips: ['atk_z3'], knock: 8, ring: true }] },
    ] },

  erster: { name: 'Der Erste', model: 'm_langer', family: 'boss', hp: 24, dmg: 60, walkSpeed: 5.0, r: 0.95, h: 2.6, scale: 1.2, mass: 30, stagger: 1, glow: '#2f7ad0', tint: '#b8c6d8',
    clips: { idle: 'idle_z', walk: ['stalk_run'], run: ['stalk_run'], sprint: ['stalk_run'] },
    base: [{ t: 'resist', rad: 0.2 }], loot: { n: 3, min: 'epic', bag: 2, sure: 'irradiated' },
    weak: [{ id: 'kopf', name: 'Schädel', bone: 'head', r: 0.55, hp: 0.2, mul: 2.2, onBreak: { stun: 4, hpLoss: 0.05 } }],
    phases: [
      { at: 1, speed: 1, parts: [{ t: 'leap', min: 1.8, max: 13, wind: 0.6, dur: 0.5, dmg: 55, r: 2.2, cd: 5 }, { t: 'blink', min: 2.5, max: 22, wind: 0.75, dmg: 48, r: 2.4, cd: 8, n: 1 }, { t: 'melee', range: 2.4, dmg: 1, wind: 0.42, cd: 1.1, arc: 120, clips: ['atk_z1', 'atk_z2'], knock: 4 }] },
      { at: 0.66, speed: 1.08, enter: [{ t: 'clones', n: 2, hp: 0.05, time: 25 }, { t: 'emp', time: 8 }], parts: [{ t: 'leap', min: 1.8, max: 13, wind: 0.55, dur: 0.48, dmg: 55, r: 2.2, cd: 4.5 }, { t: 'blink', min: 2.5, max: 22, wind: 0.7, dmg: 48, r: 2.4, cd: 7, n: 2 }, { t: 'melee', range: 2.4, dmg: 1, wind: 0.4, cd: 1.0, arc: 120, clips: ['atk_z1', 'atk_z2'], combo: 2, gap: 0.22, knock: 3 }] },
      { at: 0.33, speed: 1.18, enter: [{ t: 'clones', n: 4, hp: 0.04, time: 25 }, { t: 'emp', time: 10 }], parts: [{ t: 'blink', min: 3, max: 24, wind: 0.62, dmg: 48, r: 2.5, cd: 5.5, n: 3 }, { t: 'leap', min: 1.8, max: 14, wind: 0.5, dur: 0.45, dmg: 55, r: 2.3, cd: 4 }, { t: 'rain', n: 7, r: 1.9, spread: 8, delay: 1.0, dmg: 36, cd: 8, kind: 'rad', pool: { r: 1.6, dps: 14, time: 5, kind: 'rad' } }, { t: 'melee', range: 2.4, dmg: 1, wind: 0.38, cd: 0.9, arc: 130, clips: ['atk_z1', 'atk_z2'], combo: 3, gap: 0.2, knock: 3 }] },
    ] },
};

// Reihenfolge der Bossrunden (alle "every" Runden, danach wieder von vorn)
export const BOSS_ORDER = ['schlaechter', 'liquidator', 'kollektiv', 'koloss', 'erster'];
export const BOSS_RULES = { every: 5, doubleFrom: 20, doubleHp: 0.62, cycleHp: 1.25, dmgCap: 0.045, addsShare: 0.55 };
// dmgCap: ein einzelner Treffer nimmt höchstens diesen Anteil des Bosslebens (verhindert Sofortkills)
