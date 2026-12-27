// ===== Runden =====
export const ROUNDS = {
  // Gegner je Runde (BO2 solo), danach wächst es um "countGrow" je Runde
  count: [6, 8, 13, 18, 24, 27, 28, 28, 29, 33, 34, 36, 39, 41, 44, 47, 50, 53, 56, 60],
  countGrow: 3.5,
  hpStart: 150, hpAdd: 100, hpLinearTo: 9, hpMul: 1.1,
  dmgGrow: 0.012,                         // Gegnerschaden je Runde
  dmgMax: 1.45,
  // Zeit zwischen zwei Spawns: start * mul^(Runde-1), mindestens min
  spawn: { start: 1.9, mul: 0.93, min: 0.32, group: 0.22 },   // group: Chance auf Pulk aus 2-4
  // Tempo-Mischung ab Runde: Anteile [schlurfen, traben, rennen, sprinten]
  tempo: [
    { from: 1,  mix: [1, 0, 0, 0] },
    { from: 2,  mix: [0.85, 0.15, 0, 0] },
    { from: 3,  mix: [0.65, 0.35, 0, 0] },
    { from: 4,  mix: [0.45, 0.47, 0.08, 0] },
    { from: 5,  mix: [0.35, 0.47, 0.18, 0] },
    { from: 7,  mix: [0.15, 0.37, 0.46, 0.02] },
    { from: 9,  mix: [0.04, 0.26, 0.6, 0.1] },
    { from: 12, mix: [0, 0.1, 0.55, 0.35] },
    { from: 16, mix: [0, 0.03, 0.37, 0.6] },
    { from: 22, mix: [0, 0, 0.2, 0.8] },
  ],
  speeds: [1.25, 2.3, 4.1, 5.15],        // m/s je Tempostufe (Spieler: gehen 4.1, sprinten 6.3)
  speedJitter: 0.1,
  // Mutanten: Anteil an der Runde und höchstens gleichzeitig
  mutants: { from: 5, share: 0.02, grow: 0.0075, max: 0.2, alive: 2, aliveGrow: 0.28, aliveMax: 7 },
  specials: { from: 4, share: 0.12, grow: 0.025, max: 0.55 },  // Anteil der besonderen Zombies
  pause: 9,                               // Sekunden zwischen den Runden
  firstPause: 4,
  // ab dieser Runde hetzt der letzte Gegner den Spieler (kein endloses Warten)
  lastRush: 3,
};
