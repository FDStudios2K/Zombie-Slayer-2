// ===== Perk-Automaten =====
// power: braucht Strom. fx: Wirkung (siehe player.js / weapons.js). color: Leuchtfarbe für Anzeige.
export const PERKS = {
  bleimantel:   { name: 'Bleimantel',      cost: 2500, power: true,  color: '#b9423a', icon: 'heart',   desc: 'Leben 100 auf 250.', fx: { hp: 150 } },
  flinke_finger:       { name: 'Flinke Finger',   cost: 3000, power: true,  color: '#4fae6b', icon: 'reload',  desc: 'Doppelt so schnell nachladen.', fx: { reload: 2 } },
  doppelschlag: { name: 'Doppelschlag',    cost: 2000, power: true,  color: '#d08a35', icon: 'double',  desc: 'Feuerrate +33 %, doppelte Kugeln.', fx: { rate: 1.33, double: true } },
  adrenalin:    { name: 'Adrenalin',       cost: 2000, power: true,  color: '#d9b83c', icon: 'run',     desc: 'Schneller und mehr Ausdauer.', fx: { speed: 1.09, stamina: 1.9 } },
  zweites_herz:  { name: 'Zweites Herz',    cost: 500,  power: false, color: '#5aa7d6', icon: 'revive',  desc: 'Einmal wieder aufstehen. Höchstens 3x.', fx: { revive: true }, max: 3 },
  dritter_gurt:         { name: 'Dritter Gurt',    cost: 4000, power: true,  color: '#8f7a5a', icon: 'gun3',    desc: 'Eine dritte Waffe tragen.', fx: { slots: 1 } },
  falkenauge:   { name: 'Falkenauge',      cost: 1500, power: true,  color: '#c9c3b0', icon: 'eye',     desc: 'Mehr Kopftreffer, weniger Streuung.', fx: { head: 0.16, spread: 0.6 } },
  strahlenschild:       { name: 'Strahlenschild',  cost: 2000, power: true,  color: '#6fc6c0', icon: 'shield',  desc: 'Strahlung und Säure -70 %, eigene Explosionen harmlos.', fx: { hazard: 0.3, blast: true } },
};
