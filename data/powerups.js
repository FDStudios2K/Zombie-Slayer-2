// ===== Powerups (liegen als Glut am Boden) =====
// time: Wirkdauer (0 = sofort). weight: Häufigkeit. from: ab Runde.
export const POWERUPS = {
  munition:     { name: 'Volle Munition',   weight: 10, time: 0,  color: '#6fd06a', from: 1 },
  sofortkill:   { name: 'Sofortkill',       weight: 10, time: 30, color: '#ff5a3c', from: 1 },
  doppelpunkte: { name: 'Doppelte Punkte',  weight: 10, time: 30, color: '#ffc845', from: 1 },
  kernschmelze: { name: 'Kernschmelze',     weight: 8,  time: 0,  color: '#5ab8ff', from: 1 },
  zimmermann:   { name: 'Zimmermann',       weight: 5,  time: 0,  color: '#c9a06a', from: 1 },
  feuerverkauf: { name: 'Feuerverkauf',     weight: 4,  time: 30, color: '#ff8fd0', from: 4 },
  blutgeld:     { name: 'Blutgeld',         weight: 5,  time: 0,  color: '#e0d27a', from: 1, euro: [80, 260] },
  todesmaschine:{ name: 'Todesmaschine',    weight: 3,  time: 30, color: '#ff3a3a', from: 5, weapon: 'minigun' },
};
