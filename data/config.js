// ===== Grundeinstellungen der Spiellogik =====
// Alles hier sind reine Zahlen. Einheiten: Meter, Sekunden, Lebenspunkte.
// Waffen -> weapons.js, Gegner -> enemies.js, Bosse -> bosses.js, Runden -> rounds.js

export const CONFIG = {
  // ---- Spieler ----
  player: {
    radius: 0.34,
    hp: 120,              // Grundleben (Perk "Bleimantel" hebt auf 250)
    regenDelay: 2.2,      // so lange kein Treffer, dann heilt man
    regenRate: 44,        // Leben je Sekunde
    leech: { kill: 4, head: 6, melee: 14, mutant: 14, boss: 60 },   // Leben je Abschuss, unabhängig von der Regeneration
    walk: 4.1,            // Gehtempo
    sprint: 6.3,          // Sprinttempo
    aimSlow: 0.86,        // Tempo-Faktor beim Zielen
    backSlow: 0.86,       // rückwärts etwas langsamer
    accel: 38,            // wie schnell man anzieht/abbremst
    stamina: 5.0,         // Sekunden Sprint
    staminaRegen: 1.15,   // je Sekunde
    staminaDelay: 0.7,
    hitGrace: 0.6,        // kurze Unverwundbarkeit nach Treffer (gegen "alles auf einmal")
    hitCap: { boss: 0.4, grab: 0.2, other: 0.45 }, // ein einzelner Treffer nimmt höchstens diesen Anteil des Maximallebens (grab = Wurf nach dem Packen)
    armorAbsorb: 0.55,    // Anteil des Schadens, den Rüstung schluckt
    dodge: { on: true, dur: 0.42, speed: 9.4, cd: 1.15, stamina: 1.4, iframes: 0.30 },
    turn: 22,             // Drehgeschwindigkeit der Figur
    interactRange: 1.9,
    melee: 'messer',      // Nahkampf ohne Ausrüstung
  },
  // ---- Zu Boden gehen ----
  down: {
    time: 6,              // Sekunden am Boden, dann Selbstwiederbelebung
    crawl: 0.9,           // Tempo am Boden
    grace: 3,             // Schutz nach dem Aufstehen
    blast: 5,             // Druckwelle beim Aufstehen (Radius)
    losePerks: 1,         // so viele weitere Perks gehen verloren
    maxRevives: 3,        // "Zweites Herz" höchstens so oft
  },
  // ---- Strahlung ----
  rad: {
    decay: 2.2,           // Dosis sinkt je Sekunde außerhalb
    max: 100,
    hpCap: 0.5,           // bei voller Dosis: so viel vom Maximalleben ist blockiert
    hurtAt: 70,           // ab dieser Dosis Schaden über Zeit
    hurt: 5,              // Schaden je Sekunde bei voller Dosis
  },
  // ---- Zielen ----
  aim: {
    height: 1.25,         // Schusshöhe (Brust)
    steadyGain: 1.5,      // ruhiges Zielen: Aufbau je Sekunde (0..1)
    steadyMove: 0.45,     // höchstens so ruhig beim Laufen
    headBase: 0.13,       // Grundchance Kopftreffer
    headSteady: 0.34,     // zusätzlich bei ganz ruhigem Zielen + Treffer mittig
    assistAngle: 13,      // Zielhilfe Touch: Kegel in Grad
    assistRange: 17,
    assistStrength: 0.62, // 0..1, überschreibbar durch G.settings.aimAssist
    padAngle: 9,
    mouseAngle: 0,        // Maus: keine Zielhilfe
  },
  // ---- Punkte in der Runde ----
  points: { start: 500, hit: 10, kill: 60, head: 100, melee: 130, trap: 0, plank: 10, plankMax: 100, bossHit: 10, boss: 2000, nuke: 400, carpenter: 200, revive: 0 },
  // ---- Grenzen ----
  limits: {
    alive: { touch: 24, pc: 36, sandbox: 120 },   // gleichzeitig lebende Gegner
    aliveByRound: [7, 2],                          // zusätzlich höchstens a + b * Runde
    corpses: 26,          // falls G.quality.corpses fehlt
    projectiles: 96,
    hazards: 40,
    pickups: 40,
    weapons: 2,           // Waffenplätze (Perk "Dritter Gurt": 3)
    perks: 4,
  },
  // ---- Wucht ----
  feel: {
    hitstopHead: 0.028, hitstopKill: 0.018, hitstopBoss: 0.05, hitstopMelee: 0.055, hitstopGap: 0.16,
    lastKillSlow: 0.32, lastKillTime: 0.7,         // Zeitlupe beim letzten Kill der Runde
    bossDeathSlow: 0.22, bossDeathTime: 1.5,
  },
  // ---- Drops ----
  drops: {
    powerup: 0.03, powerupMaxRound: 4,
    ammo: 0.12, ammoFrac: 0.35,                     // kleine Munitionskiste: Grundchance je Gegner, Anteil der vollen Reserve
    ammoPity: 9,                                    // so viele Gegner ohne Munition, dann kommt sicher welche (nur wenn die Reserve knapp ist)
    ammoFind: [2, 4], ammoFindLife: 150,            // Kisten, die zu jeder Runde in offenen Räumen liegen (Anfang, Höchstzahl)
    loot: 0.045, lootMutant: 0.35,
    life: 30, ammoLife: 40, lootLife: 75,
    magnet: 1.5,                                    // Aufsammelradius
  },
  // ---- Euro (bleibt nach erfolgreicher Extraktion) ----
  money: { kill: 3, special: 9, mutant: 28, boss: 600, round: 40, roundGrow: 8, extract: 250, quest: 1200, deathKeep: 0.15, streak: 0.1, streakMax: 5 },
  // ---- Nächster Einsatz ----
  next: { deathBack: 3 },
  // ---- Stationen ----
  station: {
    doorCost: 1000,
    box: { cost: 950, saleCost: 10, spin: 3.6, take: 11, minUses: 4, moveChance: 0.22, moveTime: 4 },
    pap: { cost: [5000, 10000, 20000], time: 3.4, take: 14, reactorFactor: 0.5 },
    trap: {
      steam: { cost: 1000, time: 16, cd: 45, dps: 2.2, player: 28, kind: 'steam' },     // dps als Anteil des Gegnerlebens/s
      fence: { cost: 1000, time: 22, cd: 60, dps: 3.0, player: 45, kind: 'shock' },
    },
    wallAmmo: 0.5,                                 // Nachkauf-Munition = Anteil vom Waffenpreis
    papAmmo: 2500,                                 // Nachkauf für verstärkte Waffen
    plankTime: 0.65,
    holdPower: 1.2,
  },
  // ---- Bretter ----
  window: { tear: 1.7, climb: 1.15, reach: 1.7 },
};

// ===== Dauerhafte Fähigkeiten (Werkbank): Wirkung je Stufe. Preise stehen in shop.js (UI). =====
export const SKILLS = {
  leben:       { name: 'Zähigkeit',    max: 5, hp: 8 },          // + Leben je Stufe
  ausdauer:    { name: 'Ausdauer',     max: 5, stamina: 0.10 },  // + Anteil je Stufe
  nachladen:   { name: 'Handgriffe',   max: 5, reload: 0.05 },   // schneller je Stufe
  tragkraft:   { name: 'Tragkraft',    max: 5, ammo: 0.05 },     // + Anteil Reservemunition
  startpunkte: { name: 'Vorkasse',     max: 5, points: 150 },
  glueck:      { name: 'Glück',        max: 5, luck: 0.08 },     // bessere Beute
};

// ===== Schwierigkeitsgrad (Auswahl im Menü). Faktoren auf die normalen Werte =====
export const DIFFICULTY = {
  leicht: { name: 'Einfach', text: 'Gegner halten weniger aus, treffen schwächer und sind langsamer. Einmal stehst du von selbst wieder auf. Dafür gibt es 20 % weniger Euro.', hp: 0.65, boss: 0.65, dmg: 0.55, speed: 0.9, spawn: 1.2, ammo: 1.35, leech: 1.5, euro: 0.8, revives: 1 },
  normal: { name: 'Normal',  text: 'Gegner und Bosse wie bisher.', hp: 1, boss: 1, dmg: 1, speed: 1, spawn: 1, ammo: 1, leech: 1, euro: 1, revives: 0 },
};

// ===== Schwierigkeit durch mitgebrachte Ausrüstung =====
// threat = 1 + perScore * Ausrüstungswert (Summe der "score"-Werte + Stufen)
export const VERSION = '1.7.1';     // wird im Menü und in der Sandbox angezeigt, bei jeder Ausgabe erhöhen
export const THREAT = { perScore: 0.035, hp: 0.75, dmg: 0.28, speed: 0.12, special: 0.9, max: 3.2 };
