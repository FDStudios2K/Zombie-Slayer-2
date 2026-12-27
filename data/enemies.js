// ===== Gegner =====
// Neuer Gegner: Eintrag kopieren, id und Werte ändern, "parts" kombinieren.
//
// name    Anzeigename        model   Figuren-id (assets/chars, siehe characters)
// family  'zombie' | 'mutant' | 'boss'
// hp      Faktor auf das Zombieleben der Runde       dmg     Schaden des Standardschlags
// speed   Faktor auf das Rundentempo; oder fest: walkSpeed in m/s
// r       Körperradius   h: Höhe (für Treffer)   scale: Größe   mass: 1 = Mensch (Rückstoß)
// stagger 0..1 Widerstand gegen Taumeln (1 = nie)
// points  Faktor auf Kill-Punkte    money: 'kill' | 'special' | 'mutant' (siehe config.money)
// spawn   { from: ab Runde, weight: Häufigkeit, grow: Zuwachs je Runde, max: gleichzeitig }  0 = kommt nie von selbst
// clips   Animationen für stehen/gehen/laufen/sprinten
// parts   Bausteine des Verhaltens, beliebig kombinierbar. Alle Bausteine:
//
// --- Angriffe (cd = Pause, wind = Ankündigung in s, min/max = Abstand zum Spieler) ---
//  melee   {range,dmg,wind,cd,arc,clips,knock}      Schlag. combo:n = Schlaghagel, bash:true = Stoß
//  leap    {min,max,wind,dur,dmg,r,cd}              Sprung auf markierte Stelle
//  charge  {min,max,wind,speed,dur,dmg,cd,grab}     Sturmangriff, an der Wand betäubt; grab = packt und wirft
//  shoot   {proj,min,max,wind,speed,dmg,r,cd,n,spread,back,pool}  Geschoss ('acid','axe','rubble','flesh'); back = auch nach hinten
//  slam    {range,r,dmg,wind,cd,wave}               Bodenschlag im Kreis; wave = Druckwelle läuft weiter
//  flame   {range,arc,dps,wind,dur,cd}              Flammenkegel (Schweißer, Liquidator)
//  scream  {r,stun,rage,wind,cd}                    Schrei: Spieler verwackelt, Horde rasend
//  call    {n,type,cd,wind,max}                     ruft Verstärkung
// --- Eigenschaften (immer aktiv) ---
//  armor   {body,head,reduce}    Weste/Helm: Anteil Leben, schluckt reduce, bis sie bricht
//  block   {arc,reduce,when}     blockt Kugeln von vorn
//  resist  {fire,shock,cryo,rad,explosion,bullet}   Schadensfaktoren (0 = immun)
//  aura    {r,dps,kind}          schadet in der Nähe ('rad','fire','acid')
//  cloud   {r,dps,time,kind}     Wolke/Pfütze beim Tod
//  burst   {r,dmg,kind,delay}    platzt beim Tod
//  brood   {type,n}              gebiert beim Tod
//  tank    {hp,r,dmg,kind}       Behälter am Rücken: Treffer von hinten sprengen ihn
//  buff    {r,speed}             macht Nachbarn schneller
//  heal    {r,hps}               heilt Nachbarn (Anteil des Lebens je s)
//  dodge   {chance,cd,speed}     weicht dem Zielen aus
//  twitch  {burst,every}         zuckende Tempoausbrüche
//  blind   {hear,memory}         sieht nichts, geht nach Geräuschen
//  noHead  {}                    keine Kopftreffer möglich
//  lives   {n,frac,speed}        steht wieder auf
//  ignite  {dps,time}            Schlag setzt Spieler in Brand
//  keep    {dist}                hält Abstand

export const ENEMIES = {
  // =============== ZOMBIES (8) ===============
  z_arbeiter: { name: 'Arbeiter', model: 'z_arbeiter', family: 'zombie', hp: 1, dmg: 35, speed: 1, r: 0.36, h: 1.8, scale: 1, mass: 1, stagger: 0, points: 1, money: 'kill',
    spawn: { from: 1, weight: 100, grow: 0, max: 999 }, clips: { idle: 'idle_z', walk: ['walk_z1', 'walk_z2', 'walk_z3'], run: ['run_z1', 'run_z2'], sprint: ['sprint_z'] },
    parts: [{ t: 'melee', range: 1.25, dmg: 1, wind: 0.42, cd: 0.95, arc: 95, clips: ['atk_z1', 'atk_z2', 'atk_z3'] }] },

  z_labor: { name: 'Laborantin', model: 'z_labor', family: 'zombie', hp: 0.7, dmg: 28, speed: 1.28, r: 0.32, h: 1.7, scale: 1, mass: 0.8, stagger: 0, points: 1, money: 'kill',
    spawn: { from: 2, weight: 16, grow: 2, max: 10 }, clips: { idle: 'idle_z', walk: ['walk_z2'], run: ['run_z2'], sprint: ['sprint_z'] },
    parts: [{ t: 'melee', range: 1.2, dmg: 1, wind: 0.30, cd: 0.7, arc: 95, clips: ['atk_z1', 'atk_z2'] },
      { t: 'dodge', chance: 0.55, cd: 1.8, speed: 7 }, { t: 'twitch', burst: 1.7, every: 1.6 }] },

  z_strahl: { name: 'Strahlenschutz', model: 'z_strahl', family: 'zombie', hp: 1.15, dmg: 35, speed: 0.92, r: 0.38, h: 1.85, scale: 1, mass: 1.1, stagger: 0.1, points: 1.3, money: 'special',
    spawn: { from: 4, weight: 10, grow: 1.2, max: 5 }, clips: { idle: 'idle_z', walk: ['walk_z1', 'walk_z3'], run: ['run_z1'], sprint: ['sprint_z'] },
    parts: [{ t: 'melee', range: 1.25, dmg: 1, wind: 0.45, cd: 1.0, arc: 95, clips: ['atk_z1', 'atk_z3'] },
      { t: 'aura', r: 2.3, dps: 9, kind: 'rad' }, { t: 'resist', rad: 0, fire: 0.7 }, { t: 'cloud', r: 2.8, dps: 16, time: 7, kind: 'rad' }] },

  z_wache: { name: 'Wachschutz', model: 'z_wache', family: 'zombie', hp: 1.3, dmg: 35, speed: 0.94, r: 0.4, h: 1.86, scale: 1.02, mass: 1.5, stagger: 0.45, points: 1.5, money: 'special',
    spawn: { from: 5, weight: 8, grow: 1.3, max: 6 }, clips: { idle: 'idle_z', walk: ['walk_z1'], run: ['run_z1'], sprint: ['sprint_z'] },
    parts: [{ t: 'melee', range: 1.3, dmg: 1, wind: 0.42, cd: 1.0, arc: 95, clips: ['atk_z1', 'atk_z2'] },
      { t: 'melee', bash: true, range: 2.0, min: 1.0, dmg: 0.8, wind: 0.6, cd: 6, arc: 80, clips: ['atk_z3'], knock: 9, ring: true },
      { t: 'armor', body: 1.0, head: 0.35, reduce: 0.7 }] },

  z_verbrannt: { name: 'Verbrannter', model: 'z_verbrannt', family: 'zombie', hp: 0.55, dmg: 26, speed: 1.35, r: 0.34, h: 1.75, scale: 1, mass: 0.8, stagger: 0, points: 1.1, money: 'kill',
    spawn: { from: 6, weight: 7, grow: 1.3, max: 7 }, clips: { idle: 'idle_z', walk: ['walk_z2'], run: ['run_z2'], sprint: ['sprint_z'] }, fx: 'fire',
    parts: [{ t: 'melee', range: 1.2, dmg: 1, wind: 0.32, cd: 0.8, arc: 95, clips: ['atk_z1', 'atk_z2'] },
      { t: 'ignite', dps: 9, time: 2.5 }, { t: 'resist', fire: 0, cryo: 1.8 }, { t: 'aura', r: 1.3, dps: 7, kind: 'fire' }, { t: 'cloud', r: 1.4, dps: 18, time: 3.5, kind: 'fire' }] },

  z_feuerwehr: { name: 'Feuerwehrmann', model: 'z_feuerwehr', family: 'zombie', hp: 1.7, dmg: 42, speed: 0.96, r: 0.4, h: 1.88, scale: 1.03, mass: 1.4, stagger: 0.3, points: 1.5, money: 'special',
    spawn: { from: 7, weight: 7, grow: 1.0, max: 4 }, clips: { idle: 'idle_z', walk: ['walk_z1'], run: ['run_z1'], sprint: ['sprint_z'] },
    parts: [{ t: 'melee', range: 1.35, dmg: 1, wind: 0.45, cd: 1.0, arc: 95, clips: ['atk_z1', 'atk_z3'] },
      { t: 'shoot', proj: 'axe', min: 4, max: 13, wind: 0.75, speed: 13, dmg: 38, r: 0.35, cd: 7, clip: 'throw' }, { t: 'resist', fire: 0 }] },

  z_schweisser: { name: 'Schweißer', model: 'z_schweisser', family: 'zombie', hp: 1.3, dmg: 35, speed: 0.95, r: 0.38, h: 1.82, scale: 1, mass: 1.2, stagger: 0.2, points: 1.5, money: 'special',
    spawn: { from: 8, weight: 7, grow: 1.0, max: 4 }, clips: { idle: 'idle_z', walk: ['walk_z1', 'walk_z3'], run: ['run_z1'], sprint: ['sprint_z'] },
    parts: [{ t: 'flame', range: 3.6, arc: 32, dps: 46, wind: 0.65, dur: 1.5, cd: 3.4, clip: 'spit' },
      { t: 'melee', range: 1.2, dmg: 1, wind: 0.45, cd: 1.1, arc: 95, clips: ['atk_z1'] },
      { t: 'tank', hp: 0.35, r: 3.2, dmg: 55, kind: 'fire' }, { t: 'resist', fire: 0.2 }] },

  z_schichtleiter: { name: 'Schichtleiter', model: 'z_schichtleiter', family: 'zombie', hp: 1.4, dmg: 35, speed: 0.95, r: 0.38, h: 1.82, scale: 1, mass: 1.1, stagger: 0.2, points: 2, money: 'special',
    spawn: { from: 9, weight: 5, grow: 0.7, max: 2 }, clips: { idle: 'idle_z', walk: ['walk_z1'], run: ['run_z1'], sprint: ['sprint_z'] },
    parts: [{ t: 'call', n: 4, type: 'z_arbeiter', wind: 1.6, cd: 15, max: 14 }, { t: 'buff', r: 7, speed: 1.22 }, { t: 'keep', dist: 6.5 },
      { t: 'melee', range: 1.25, dmg: 1, wind: 0.45, cd: 1.0, arc: 95, clips: ['atk_z1', 'atk_z2'] }] },

  // Kriecher (wird geboren, z.B. von "Die Masse"); kommt nie von selbst
  z_kriecher: { name: 'Kriecher', model: 'z_arbeiter', family: 'zombie', hp: 0.45, dmg: 26, speed: 1, walkSpeed: 2.6, r: 0.36, h: 0.7, scale: 0.92, mass: 0.7, stagger: 0, points: 0.6, money: 'kill', crawler: true,
    spawn: null, clips: { idle: 'crawl', walk: ['crawl'], run: ['crawl'], sprint: ['crawl'] },
    parts: [{ t: 'melee', range: 1.1, dmg: 1, wind: 0.38, cd: 0.9, arc: 120, clips: ['crawl'] }] },

  // =============== MUTANTEN (8) ===============
  m_langer: { name: 'Der Lange', model: 'm_langer', family: 'mutant', hp: 4.2, dmg: 48, speed: 1, walkSpeed: 5.5, r: 0.5, h: 1.5, scale: 1, mass: 1.8, stagger: 0.6, points: 4, money: 'mutant',
    spawn: { from: 6, weight: 10, grow: 0.6, max: 3 }, clips: { idle: 'idle_z', walk: ['stalk_run'], run: ['stalk_run'], sprint: ['stalk_run'] },
    parts: [{ t: 'leap', min: 4.5, max: 11, wind: 0.62, dur: 0.5, dmg: 52, r: 1.7, cd: 5.5 },
      { t: 'melee', range: 1.9, dmg: 1, wind: 0.38, cd: 1.0, arc: 110, clips: ['atk_z1', 'atk_z2'] }] },

  m_beule: { name: 'Der Patient', model: 'm_beule', family: 'mutant', hp: 5.5, dmg: 44, speed: 1, walkSpeed: 2.5, r: 0.62, h: 1.9, scale: 1, mass: 2.6, stagger: 0.75, points: 4, money: 'mutant',
    spawn: { from: 5, weight: 10, grow: 0.4, max: 3 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_walk'], sprint: ['brute_run'] },
    parts: [{ t: 'shoot', proj: 'acid', min: 3.5, max: 14, wind: 0.8, speed: 11, dmg: 26, r: 1.0, cd: 4.2, n: 1, lob: true, pool: { r: 1.9, dps: 20, time: 6 }, clip: 'spit' },
      { t: 'melee', range: 1.7, dmg: 1, wind: 0.55, cd: 1.2, arc: 120, clips: ['atk_z3'] },
      { t: 'resist', acid: 0 }, { t: 'burst', r: 3.4, dmg: 46, kind: 'acid', delay: 0.7, pool: { r: 2.4, dps: 20, time: 7 } }] },

  m_vielarm: { name: 'Der Greifer', model: 'm_vielarm', family: 'mutant', hp: 8, dmg: 55, speed: 1, walkSpeed: 3.4, r: 0.72, h: 2.1, scale: 1, mass: 4, stagger: 0.9, points: 6, money: 'mutant',
    spawn: { from: 9, weight: 7, grow: 0.5, max: 2 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_run'], sprint: ['brute_run'] },
    parts: [{ t: 'noHead' }, { t: 'charge', min: 5, max: 14, wind: 0.85, speed: 10.5, dur: 1.5, dmg: 40, cd: 8, grab: true, throwDmg: 28 },
      { t: 'shoot', proj: 'rubble', min: 7, max: 17, wind: 0.95, speed: 15, dmg: 42, r: 0.9, cd: 7, lob: true, clip: 'throw', splash: true },
      { t: 'melee', range: 1.95, dmg: 1, wind: 0.5, cd: 1.1, arc: 140, clips: ['atk_z3', 'atk_z1'], knock: 5 }] },

  m_kopflos: { name: 'Der Kopflose', model: 'm_kopflos', family: 'mutant', hp: 5, dmg: 58, speed: 1, walkSpeed: 4.3, r: 0.5, h: 1.8, scale: 1, mass: 1.8, stagger: 0.6, points: 4, money: 'mutant',
    spawn: { from: 7, weight: 8, grow: 0.5, max: 2 }, clips: { idle: 'idle_z', walk: ['walk_z2'], run: ['run_z2'], sprint: ['sprint_z'] },
    parts: [{ t: 'noHead' }, { t: 'blind', hear: 22, memory: 2.6, near: 2.4 }, { t: 'scream', r: 9, stun: 1.0, rage: 6, wind: 1.0, cd: 11 },
      { t: 'melee', range: 1.7, dmg: 1, wind: 0.42, cd: 0.95, arc: 160, clips: ['atk_z2', 'atk_z3'] }] },

  m_finger: { name: 'Der Fingrige', model: 'm_finger', family: 'mutant', hp: 5.5, dmg: 22, speed: 1, walkSpeed: 3.7, r: 0.5, h: 1.95, scale: 1, mass: 2, stagger: 0.7, points: 5, money: 'mutant',
    spawn: { from: 10, weight: 7, grow: 0.5, max: 2 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_run'], sprint: ['brute_run'] },
    parts: [{ t: 'block', arc: 110, reduce: 0.85 }, { t: 'melee', range: 2.4, dmg: 1, wind: 0.6, cd: 2.4, arc: 90, combo: 5, gap: 0.17, clips: ['atk_z3', 'atk_z1', 'atk_z2'], ring: true }] },

  m_klumpen: { name: 'Die Masse', model: 'm_klumpen', family: 'mutant', hp: 13, dmg: 60, speed: 1, walkSpeed: 1.9, r: 0.95, h: 2.0, scale: 1, mass: 8, stagger: 0.97, points: 8, money: 'mutant',
    spawn: { from: 11, weight: 5, grow: 0.4, max: 2 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_walk'], sprint: ['brute_walk'] },
    parts: [{ t: 'slam', range: 3.6, r: 4.2, dmg: 62, wind: 1.05, cd: 4.5 }, { t: 'melee', range: 2.1, dmg: 1, wind: 0.65, cd: 1.6, arc: 130, clips: ['atk_z3'], knock: 6 },
      { t: 'resist', bullet: 0.8, explosion: 1.2 }, { t: 'brood', type: 'z_kriecher', n: 3 }] },

  m_verwachsen: { name: 'Die Verwachsenen', model: 'm_verwachsen', family: 'mutant', hp: 4, dmg: 44, speed: 1, walkSpeed: 4.7, r: 0.66, h: 1.85, scale: 1, mass: 2.6, stagger: 0.75, points: 6, money: 'mutant',
    spawn: { from: 12, weight: 6, grow: 0.5, max: 2 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_run'], sprint: ['brute_run'] },
    parts: [{ t: 'lives', n: 1, frac: 0.7, speed: 1.2 }, { t: 'melee', range: 1.9, dmg: 1, wind: 0.42, cd: 0.8, arc: 360, clips: ['atk_z1', 'atk_z2', 'atk_z3'] },
      { t: 'charge', min: 4, max: 9, wind: 0.6, speed: 9, dur: 0.9, dmg: 38, cd: 7 }] },

  m_ruecken: { name: 'Huckepack', model: 'm_ruecken', family: 'mutant', hp: 5, dmg: 42, speed: 1, walkSpeed: 3.1, r: 0.58, h: 2.0, scale: 1, mass: 2.2, stagger: 0.7, points: 6, money: 'mutant',
    spawn: { from: 13, weight: 6, grow: 0.5, max: 2 }, clips: { idle: 'idle_z', walk: ['brute_walk'], run: ['brute_run'], sprint: ['brute_run'] },
    parts: [{ t: 'heal', r: 6, hps: 0.06 }, { t: 'shoot', proj: 'flesh', min: 3, max: 15, wind: 0.65, speed: 12, dmg: 24, r: 0.4, cd: 3.4, n: 3, spread: 16, back: true, clip: 'throw' },
      { t: 'melee', range: 1.6, dmg: 1, wind: 0.45, cd: 1.0, arc: 360, clips: ['atk_z1', 'atk_z2'] }, { t: 'keep', dist: 5 }] },
};
