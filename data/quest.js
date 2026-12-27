// ===== Seitenmission "Reaktor anfahren" =====
// Schritte laufen der Reihe nach. Texte sind frei änderbar.
export const QUEST = {
  id: 'reaktor', name: 'Reaktor anfahren',
  parts: {
    laufrad:  { name: 'Laufrad der Kühlmittelpumpe', install: 'pumpen' },
    antrieb:  { name: 'Steuerstabantrieb',           install: 'reaktor' },
    platine:  { name: 'Regelplatine',                install: 'leitstand' },
    brennelement: { name: 'Brennelement', install: 'reaktor', carry: true, zone: 'lager',
      rad: 6.5, move: 0.72, pistolOnly: true },     // Tragen: Dosis je s, langsamer, nur Pistole
  },
  installTime: 3.2,      // Sekunden halten
  installWave: 6,        // so viele Zusatzgegner beim Einbau
  valves: { count: 3, time: 1.4, limit: 75, penaltyWave: 5 }, // Reihenfolge wird angezeigt; falsches Ventil = Neustart + Gegner
  defend: { time: 90, zone: 'reaktor', radius: 16, reactorHp: 1000, zombieDps: 9, spawnMul: 0.45 },
  craftTime: 4,
  reward: { weapon: 'tscherenkow', papRounds: 2, points: 3000 },
  steps: [
    { id: 'power',   text: 'Strom im Dieselraum einschalten' },
    { id: 'parts',   text: 'Bauteile für den Reaktor finden' },
    { id: 'install', text: 'Teile einbauen' },
    { id: 'valves',  text: 'Ventile in der angezeigten Reihenfolge öffnen' },
    { id: 'defend',  text: 'Reaktor verteidigen' },
    { id: 'craft',   text: 'Strahlenwaffe im Labor zusammenbauen' },
    { id: 'done',    text: 'Reaktor läuft' },
  ],
};

// ===== Extraktion =====
export const EXTRACT = {
  afterRounds: 3,        // so viele Runden nach Einsatzbeginn
  heli:   { name: 'Hubschrauber', cost: 0,    call: 60, window: 20, hold: 5, r: 5,   power: false, spawnMul: 0.5 },
  tunnel: { name: 'Versorgungstunnel', cost: 3000, call: 30, window: 0, hold: 6, r: 4, power: true, spawnMul: 0.6 }, // window 0 = bleibt offen
};
