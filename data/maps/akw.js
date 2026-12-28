// AKW Grauwald – Kartendaten (reine Daten, keine Logik). Anleitung: docs/MAP.md
// Meter, +X Ost, +Z Süd (Kamera), yaw 0 = Blick nach +Z, yaw in Radiant.
const O = Math.PI / 2;   // Blick nach Osten (+X)
const W = -Math.PI / 2;  // Blick nach Westen (-X)
const N = Math.PI;       // Blick nach Norden (-Z)
const S = 0;             // Blick nach Süden (+Z, zur Kamera)

export default {
  id: 'akw',
  name: 'AKW Grauwald',
  sub: 'Block 2 · stillgelegt 1996',
  bounds: { x0: -45, z0: -35, x1: 41, z1: 35 },
  playerSpawn: { x: 6, z: 27, yaw: N },

  // ------------------------------------------------------------------ Zonen
  // rects: [x0,z0,x1,z1]. Erste passende Zone gewinnt.
  zones: [
    { id: 'schleuse', name: 'Schleuse', indoor: true, rects: [[2, 17, 19, 30]] },
    { id: 'flur', name: 'Flur', indoor: true, rects: [[-13, -11, 19, -5], [12, -5, 19, 17]] },
    { id: 'leitstand', name: 'Leitstand', indoor: true, rects: [[-13, -5, 12, 10]] },
    { id: 'pumpen', name: 'Pumpenraum', indoor: true, rects: [[-29, -11, -13, 5]] },
    { id: 'diesel', name: 'Notstromdiesel', indoor: true, rects: [[-45, -11, -29, 5]] },
    { id: 'turbine', name: 'Turbinenhalle', indoor: true, rects: [[-45, -35, -13, -11]] },
    { id: 'reaktor', name: 'Reaktorhalle', indoor: true, rects: [[-13, -35, 19, -11]] },
    { id: 'lager', name: 'Atommülllager', indoor: true, rects: [[19, -35, 34, -19]] },
    { id: 'labor', name: 'Labor', indoor: true, rects: [[19, -19, 34, -5]] },
    { id: 'tunnel', name: 'Versorgungstunnel', indoor: true, rects: [[34, -35, 41, 1.5], [19, -5, 41, 1.5]] },
    { id: 'lichthof', name: 'Lichthof', indoor: false, blocked: true, rects: [[2, 10, 12, 17]] },
    { id: 'hof', name: 'Hof', indoor: false, rects: [[-45, 5, 2, 35]] },
  ],

  // ------------------------------------------------------------------ Boden
  // mat = Texturschicht, step = Schritt-/Einschlagmaterial, wet 0..1. Spätere Einträge liegen über früheren.
  floors: [
    { rect: [-45, 5, 2, 35], mat: 'asphalt', step: 'asphalt', wet: .7 },
    { rect: [2, 10, 12, 17], mat: 'erde', step: 'dirt', wet: .8 },
    { rect: [2, 17, 19, 30], mat: 'fliesen', step: 'tile', wet: .35 },
    { rect: [-13, -11, 19, -5], mat: 'epoxid', step: 'concrete', wet: .55 },
    { rect: [12, -5, 19, 17], mat: 'epoxid', step: 'concrete', wet: .5 },
    { rect: [-13, -5, 12, 10], mat: 'linoleum', step: 'tile', wet: .15 },
    { rect: [-29, -11, -13, 5], mat: 'beton', step: 'concrete', wet: .8 },
    { rect: [-45, -11, -29, 5], mat: 'beton', step: 'concrete', wet: .3 },
    { rect: [-45, -35, -13, -11], mat: 'epoxid', step: 'concrete', wet: .45 },
    { rect: [-13, -35, 19, -11], mat: 'epoxid', step: 'concrete', wet: .6 },
    { rect: [19, -35, 34, -19], mat: 'beton', step: 'concrete', wet: .4 },
    { rect: [19, -19, 34, -5], mat: 'fliesen', step: 'tile', wet: .2 },
    { rect: [34, -35, 41, 1.5], mat: 'beton', step: 'concrete', wet: .9 },
    { rect: [19, -5, 34, 1.5], mat: 'beton', step: 'concrete', wet: .9 },
    // Einlagen
    { rect: [-30.5, -28, -27, -20], mat: 'gitter', step: 'grate', wet: 0 },
    { rect: [-22.2, -10.8, -19.8, 4.8], mat: 'gitter', step: 'grate', wet: 0 },
    { rect: [-28.8, -4.2, -13.2, -1.8], mat: 'gitter', step: 'grate', wet: 0 },
    { rect: [-42.8, -6.2, -39.2, .4], mat: 'riffel', step: 'metal', wet: 0 },
    { rect: [-36.8, -6.2, -33.2, .4], mat: 'riffel', step: 'metal', wet: 0 },
    { rect: [1.5, -29.2, 4.5, -18.8], mat: 'riffel', step: 'metal', wet: .4 },
    { rect: [36.4, -35, 38.6, -1.2], mat: 'schotter', step: 'dirt', wet: .5 },
    { rect: [-45, 31, -13, 35], mat: 'erde', step: 'dirt', wet: .9 },
    { rect: [-45, 5, -41, 35], mat: 'erde', step: 'dirt', wet: .9 },
  ],

  // Wasserbecken: Vertiefung, nicht begehbar, Geländer rundum
  pools: [
    { id: 'becken_w', rect: [-5, -29, 1.5, -19], depth: 6, water: -.45, rail: 1.1 },
    { id: 'becken_o', rect: [4.5, -29, 11, -19], depth: 6, water: -.45, rail: 1.1 },
  ],

  // ------------------------------------------------------------------ Wände (Mittellinien)
  // style: halle | flur | fliesen | beton | aussen | zaun ; Öffnungen entstehen automatisch aus doors/windows
  walls: [
    { a: [-45, -35], b: [-13, -35], h: 5.4, t: .5, style: 'halle' },
    { a: [-13, -35], b: [19, -35], h: 5.4, t: .5, style: 'halle' },
    { a: [19, -35], b: [34, -35], h: 3.8, t: .5, style: 'beton' },
    { a: [34, -35], b: [41, -35], h: 3.8, t: .5, style: 'beton' },
    { a: [-45, -35], b: [-45, -11], h: 5.0, t: .5, style: 'halle' },
    { a: [-45, -11], b: [-45, 5], h: 3.6, t: .5, style: 'beton' },
    { a: [-13, -35], b: [-13, -11], h: 5.0, t: .5, style: 'halle' },
    { a: [19, -35], b: [19, -11], h: 4.6, t: .5, style: 'halle' },
    { a: [34, -35], b: [34, -5], h: 3.4, t: .5, style: 'beton' },
    { a: [41, -35], b: [41, 1.5], h: 3.4, t: .5, style: 'beton' },
    { a: [19, -19], b: [34, -19], h: 3.4, t: .4, style: 'beton' },
    { a: [-45, -11], b: [-13, -11], h: 3.6, t: .5, style: 'flur' },
    { a: [-13, -11], b: [19, -11], h: 3.6, t: .5, style: 'flur' },
    { a: [-29, -11], b: [-29, 5], h: 3.2, t: .4, style: 'beton' },
    { a: [-13, -11], b: [-13, 5], h: 3.2, t: .4, style: 'flur' },
    { a: [-13, 5], b: [-13, 10], h: 3.2, t: .4, style: 'aussen' },
    { a: [-13, -5], b: [12, -5], h: 3.2, t: .35, style: 'flur' },
    { a: [12, -5], b: [12, 17], h: 3.2, t: .35, style: 'flur' },
    { a: [19, -11], b: [19, 17], h: 3.2, t: .4, style: 'flur' },
    { a: [19, -5], b: [34, -5], h: 3.2, t: .4, style: 'fliesen' },
    { a: [19, 1.5], b: [41, 1.5], h: 3.0, t: .5, style: 'beton' },
    { a: [-45, 5], b: [-13, 5], h: 3.4, t: .5, style: 'aussen' },
    { a: [-13, 10], b: [12, 10], h: 3.0, t: .4, style: 'aussen' },
    { a: [2, 10], b: [2, 17], h: 3.0, t: .4, style: 'aussen' },
    { a: [2, 17], b: [19, 17], h: 3.2, t: .4, style: 'fliesen' },
    { a: [2, 17], b: [2, 30], h: 3.2, t: .4, style: 'fliesen' },
    { a: [19, 17], b: [19, 30], h: 3.2, t: .4, style: 'fliesen' },
    { a: [2, 30], b: [19, 30], h: 2.8, t: .4, style: 'aussen' },
    // Außenzaun Hof
    { a: [-45, 5], b: [-45, 35], h: 2.6, t: .15, style: 'zaun' },
    { a: [-45, 35], b: [2, 35], h: 2.2, t: .15, style: 'zaun' },
    { a: [2, 30], b: [2, 35], h: 2.6, t: .15, style: 'zaun' },
  ],

  // ------------------------------------------------------------------ Türen
  // axis = Laufrichtung der Wand; kind: schott | roll | doppel | gitter ; power=true braucht Strom
  doors: [
    { id: 't_hof', x: 2, z: 23.5, axis: 'z', w: 3.2, h: 2.6, cost: 750, kind: 'doppel', links: ['schleuse', 'hof'], name: 'Hof' },
    { id: 't_flur', x: 15.5, z: 17, axis: 'x', w: 3.2, h: 2.5, cost: 750, kind: 'schott', links: ['schleuse', 'flur'], name: 'Flur' },
    { id: 't_leit_o', x: 12, z: 4.5, axis: 'z', w: 3.0, h: 2.5, cost: 1000, kind: 'doppel', links: ['flur', 'leitstand'], name: 'Leitstand' },
    { id: 't_leit_n', x: -9.5, z: -5, axis: 'x', w: 3.0, h: 2.5, cost: 750, kind: 'doppel', links: ['flur', 'leitstand'], name: 'Leitstand' },
    { id: 't_reaktor', x: 3, z: -11, axis: 'x', w: 4.0, h: 3.0, cost: 1250, kind: 'schott', links: ['flur', 'reaktor'], name: 'Reaktorhalle' },
    { id: 't_pump_flur', x: -13, z: -8, axis: 'z', w: 3.0, h: 2.5, cost: 1000, kind: 'schott', links: ['flur', 'pumpen'], name: 'Pumpenraum' },
    { id: 't_pump_hof', x: -21, z: 5, axis: 'x', w: 3.2, h: 2.7, cost: 1000, kind: 'roll', links: ['hof', 'pumpen'], name: 'Pumpenraum' },
    { id: 't_diesel', x: -29, z: -3, axis: 'z', w: 3.0, h: 2.5, cost: 1250, kind: 'schott', links: ['pumpen', 'diesel'], name: 'Notstromdiesel' },
    { id: 't_diesel_turb', x: -38, z: -11, axis: 'x', w: 3.2, h: 2.7, cost: 1250, kind: 'roll', links: ['diesel', 'turbine'], name: 'Turbinenhalle' },
    { id: 't_pump_turb', x: -21, z: -11, axis: 'x', w: 3.2, h: 2.7, cost: 1250, kind: 'doppel', links: ['pumpen', 'turbine'], name: 'Turbinenhalle' },
    { id: 't_turb_reaktor', x: -13, z: -22, axis: 'z', w: 4.0, h: 3.0, cost: 1500, kind: 'schott', links: ['turbine', 'reaktor'], name: 'Reaktorhalle' },
    { id: 't_lager', x: 19, z: -28, axis: 'z', w: 3.2, h: 2.6, cost: 1250, kind: 'schott', links: ['reaktor', 'lager'], name: 'Atommülllager' },
    { id: 't_labor', x: 19, z: -8, axis: 'z', w: 3.0, h: 2.5, cost: 1000, kind: 'doppel', links: ['flur', 'labor'], name: 'Labor' },
    { id: 't_lager_labor', x: 26.5, z: -19, axis: 'x', w: 3.0, h: 2.5, cost: 1000, kind: 'schott', links: ['lager', 'labor'], name: 'Durchgang' },
    { id: 't_tunnel_flur', x: 19, z: -1.75, axis: 'z', w: 3.2, h: 2.6, cost: 750, kind: 'gitter', power: true, links: ['flur', 'tunnel'], name: 'Versorgungstunnel' },
    { id: 't_tunnel_lager', x: 34, z: -26, axis: 'z', w: 3.2, h: 2.6, cost: 750, kind: 'gitter', power: true, links: ['lager', 'tunnel'], name: 'Versorgungstunnel' },
  ],

  // ------------------------------------------------------------------ Fenster mit Barrikade
  // yaw = Richtung nach innen. Der Zombie steht bei spawn außerhalb und klettert nach inside.
  windows: [
    { id: 'f_schl_n', x: 7, z: 17, yaw: S, w: 1.9, sill: .85, h: 2.3, zone: 'schleuse' },
    { id: 'f_schl_o', x: 19, z: 23, yaw: W, w: 1.9, sill: .85, h: 2.3, zone: 'schleuse' },
    { id: 'f_schl_s', x: 12.5, z: 30, yaw: N, w: 1.9, sill: .85, h: 2.2, zone: 'schleuse' },
    { id: 'f_flur_w', x: 12, z: 13.5, yaw: O, w: 1.9, sill: .85, h: 2.3, zone: 'flur' },
    { id: 'f_flur_o', x: 19, z: 8, yaw: W, w: 1.9, sill: .85, h: 2.3, zone: 'flur' },
    { id: 'f_leit_s', x: 7, z: 10, yaw: N, w: 1.9, sill: .85, h: 2.2, zone: 'leitstand' },
    { id: 'f_turb_w1', x: -45, z: -29, yaw: O, w: 2.2, sill: .85, h: 2.6, zone: 'turbine' },
    { id: 'f_turb_w2', x: -45, z: -17, yaw: O, w: 2.2, sill: .85, h: 2.6, zone: 'turbine' },
    { id: 'f_turb_n', x: -20, z: -35, yaw: S, w: 2.2, sill: .85, h: 2.6, zone: 'turbine' },
    { id: 'f_diesel_w', x: -45, z: -7.5, yaw: O, w: 1.9, sill: .85, h: 2.4, zone: 'diesel' },
    { id: 'f_reak_n1', x: -2, z: -35, yaw: S, w: 2.2, sill: .85, h: 2.6, zone: 'reaktor' },
    { id: 'f_reak_n2', x: 7.5, z: -35, yaw: S, w: 2.2, sill: .85, h: 2.6, zone: 'reaktor' },
    { id: 'f_lager_n', x: 26.5, z: -35, yaw: S, w: 1.9, sill: .85, h: 2.4, zone: 'lager' },
  ],

  // weitere Spawns: ground (Erde/Grab), hole (Loch im Boden), vent (Schacht in der Wand)
  spawns: [
    { id: 's_hof1', type: 'ground', x: -40, z: 28.5, yaw: O, zone: 'hof' },
    { id: 's_hof2', type: 'ground', x: -24, z: 33, yaw: N, zone: 'hof' },
    { id: 's_hof3', type: 'ground', x: -14.5, z: 32.8, yaw: N, zone: 'hof' },
    { id: 's_hof4', type: 'ground', x: -1.2, z: 32.6, yaw: W, zone: 'hof' },
    { id: 's_hof5', type: 'ground', x: -34, z: 7.4, yaw: S, zone: 'hof' },
    { id: 's_hof6', type: 'ground', x: 0, z: 13, yaw: S, zone: 'hof' },
    { id: 's_hof7', type: 'ground', x: -43, z: 33, yaw: O, zone: 'hof' },
    { id: 's_hof8', type: 'ground', x: -15.2, z: 8, yaw: S, zone: 'hof' },
    { id: 's_flur1', type: 'vent', x: 13.8, z: -5.6, yaw: S, zone: 'flur', wall: 'boden' },
    { id: 's_flur2', type: 'hole', x: -5.5, z: -9.6, yaw: S, zone: 'flur' },
    { id: 's_leit1', type: 'vent', x: -12.3, z: 7.5, yaw: O, zone: 'leitstand' },
    { id: 's_leit2', type: 'hole', x: 9.6, z: -3.2, yaw: S, zone: 'leitstand' },
    { id: 's_pump1', type: 'hole', x: -27.2, z: 3.2, yaw: N, zone: 'pumpen' },
    { id: 's_pump2', type: 'hole', x: -14.8, z: -3, yaw: W, zone: 'pumpen' },
    { id: 's_dies1', type: 'vent', x: -29.9, z: -8.6, yaw: W, zone: 'diesel' },
    { id: 's_turb1', type: 'hole', x: -42, z: -13.6, yaw: N, zone: 'turbine' },
    { id: 's_turb2', type: 'hole', x: -28.8, z: -33, yaw: S, zone: 'turbine' },
    { id: 's_turb3', type: 'vent', x: -13.7, z: -31, yaw: W, zone: 'turbine' },
    { id: 's_reak1', type: 'vent', x: -12.3, z: -14, yaw: O, zone: 'reaktor' },
    { id: 's_reak2', type: 'vent', x: 18.3, z: -14, yaw: W, zone: 'reaktor' },
    { id: 's_reak3', type: 'hole', x: 16.6, z: -24, yaw: W, zone: 'reaktor' },
    { id: 's_lager1', type: 'hole', x: 32.4, z: -21.2, yaw: W, zone: 'lager' },
    { id: 's_lab1', type: 'vent', x: 33.3, z: -8.4, yaw: W, zone: 'labor' },
    { id: 's_lab2', type: 'vent', x: 19.8, z: -16.5, yaw: O, zone: 'labor' },
    { id: 's_tun1', type: 'hole', x: 39.6, z: -30, yaw: S, zone: 'tunnel' },
    { id: 's_tun2', type: 'hole', x: 39.6, z: 0, yaw: N, zone: 'tunnel' },
    { id: 's_tun3', type: 'vent', x: 28, z: .6, yaw: N, zone: 'tunnel' },
  ],

  // ------------------------------------------------------------------ Stationen
  // pos = Standfläche des Geräts, yaw = Vorderseite. solid = [Breite, Tiefe, Höhe]
  stations: [
    { id: 'perk_herz', type: 'perk', perk: 'zweites_herz', x: 11.2, z: 17.62, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_blei', type: 'perk', perk: 'bleimantel', x: -26.5, z: -10.32, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_finger', type: 'perk', perk: 'flinke_finger', x: 10.2, z: -10.32, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_doppel', type: 'perk', perk: 'doppelschlag', x: -40, z: -34.3, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_adrenalin', type: 'perk', perk: 'adrenalin', x: -26.5, z: 5.68, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_gurt', type: 'perk', perk: 'dritter_gurt', x: -4.4, z: -4.4, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_falke', type: 'perk', perk: 'falkenauge', x: 31.6, z: -18.38, yaw: S, solid: [1.1, .8, 2.1] },
    { id: 'perk_strahl', type: 'perk', perk: 'strahlenschild', x: 21.4, z: -34.3, yaw: S, solid: [1.1, .8, 2.1] },

    { id: 'verstaerker', type: 'pap', x: 14.6, z: -33.2, yaw: S, solid: [3.4, 1.9, 2.3] },

    { id: 'kiste_flur', type: 'box', x: 18.1, z: 12.6, yaw: W, solid: [2.0, .9, .9], start: true },
    { id: 'kiste_hof', type: 'box', x: -9, z: 10.85, yaw: S, solid: [2.0, .9, .9] },
    { id: 'kiste_turbine', type: 'box', x: -16.6, z: -34.2, yaw: S, solid: [2.0, .9, .9] },
    { id: 'kiste_lager', type: 'box', x: 22.4, z: -19.9, yaw: N, solid: [2.0, .9, .9] },

    { id: 'wand_doppellauf', type: 'wallbuy', weapon: 'doppellauf', x: 3.6, z: 17.2, yaw: S },
    { id: 'wand_skorpion', type: 'wallbuy', weapon: 'skorpion', x: 18.8, z: 27.4, yaw: W },
    { id: 'wand_pumpe', type: 'wallbuy', weapon: 'pumpe870', x: 7.4, z: -10.75, yaw: S },
    { id: 'wand_mp5', type: 'wallbuy', weapon: 'mp5k', x: -11.5, z: -10.75, yaw: S },
    { id: 'wand_g36', type: 'wallbuy', weapon: 'g36', x: 11.82, z: 8.4, yaw: W },
    { id: 'wand_ak', type: 'wallbuy', weapon: 'ak74', x: -16, z: -10.75, yaw: S },
    { id: 'wand_fal', type: 'wallbuy', weapon: 'fal', x: -4.5, z: 10.2, yaw: S },
    { id: 'wand_rpk', type: 'wallbuy', weapon: 'rpk', x: -7, z: -34.75, yaw: S },
    { id: 'wand_saiga', type: 'wallbuy', weapon: 'saiga', x: 30.5, z: -34.75, yaw: S },
    { id: 'wand_granaten', type: 'wallbuy', weapon: 'granate', x: -31.2, z: -10.75, yaw: S },

    { id: 'strom', type: 'power', x: -33.6, z: -10.35, yaw: S, solid: [1.6, .7, 2.2] },

    // area = [x,z,Breite,Tiefe] der Wirkfläche
    { id: 'falle_dampf_flur', type: 'trap', trap: 'dampf', x: 1.2, z: -5.25, yaw: N, area: [-3, -8, 6, 5.5], cost: 1000, power: true },
    { id: 'falle_zaun_hof', type: 'trap', trap: 'strom', x: -17.6, z: 5.3, yaw: S, area: [-21, 7.2, 5, 3], cost: 1000, power: true },
    { id: 'falle_dampf_turb', type: 'trap', trap: 'dampf', x: -25.8, z: -21.2, yaw: S, area: [-28.75, -24, 3.4, 8], cost: 1000, power: true },

    { id: 'einbau_pumpe', type: 'install', part: 'laufrad', x: -17.5, z: 1.9, yaw: S, label: 'Laufrad einbauen' },
    { id: 'einbau_leitstand', type: 'install', part: 'platine', x: -1.5, z: 1.35, yaw: S, label: 'Regelplatine einbauen' },
    { id: 'einbau_reaktor', type: 'install', part: 'antrieb', x: 3, z: -16.6, yaw: S, solid: [1.8, .8, 1.1], label: 'Steuerstabantrieb einbauen' },
    { id: 'einbau_kern', type: 'install', part: 'brennelement', x: -7.6, z: -18.2, yaw: S, solid: [1.2, .8, 1.1], label: 'Brennelement einsetzen' },
    { id: 'anfahrpult', type: 'startup', x: 2.6, z: 1.35, yaw: S, label: 'Reaktor anfahren' },

    { id: 'ventil_1', type: 'valve', n: 1, x: -23.9, z: -10.5, yaw: S, label: 'Ventil A (Pumpenraum)' },
    { id: 'ventil_2', type: 'valve', n: 2, x: -31.5, z: -34.5, yaw: S, label: 'Ventil B (Turbinenhalle)' },
    { id: 'ventil_3', type: 'valve', n: 3, x: 22, z: -18.5, yaw: S, label: 'Ventil C (Labor)' },

    { id: 'werkbank_labor', type: 'craft', x: 33.15, z: -12, yaw: W, solid: [2.6, .9, 1.0], label: 'Tscherenkow zusammenbauen' },
    { id: 'funkgeraet', type: 'radio', x: -23.6, z: 18.2, yaw: S, solid: [.8, .6, 1.1], label: 'Hubschrauber rufen' },
    { id: 'tunnelpult', type: 'tunnelgate', x: 35, z: -33.4, yaw: O, solid: [.8, .6, 1.2], power: true, label: 'Tunneltor öffnen' },
  ],

  // Verstecke der Missionsteile (je Teil wird eines gewürfelt)
  questSpots: [
    { part: 'laufrad', x: -24, z: -28.8, zone: 'turbine' },
    { part: 'laufrad', x: -43, z: -9.6, zone: 'diesel' },
    { part: 'laufrad', x: -11.6, z: 26.8, zone: 'hof' },
    { part: 'antrieb', x: -11.6, z: -33.4, zone: 'reaktor' },
    { part: 'antrieb', x: 33, z: -31, zone: 'lager' },
    { part: 'antrieb', x: -43.4, z: -23, zone: 'turbine' },
    { part: 'platine', x: 26.5, z: -14, zone: 'labor' },
    { part: 'platine', x: 17.9, z: 16, zone: 'flur' },
    { part: 'platine', x: -30.6, z: 3.8, zone: 'diesel' },
    { part: 'brennelement', x: 26.5, z: -31.6, zone: 'lager' },
    { part: 'brennelement', x: 32.6, z: -23.5, zone: 'lager' },
    { part: 'brennelement', x: 20.3, z: -24, zone: 'lager' },
  ],

  // Absperrband im Wind: x0, z0, x1, z1, Höhe
  tapes: [[-13.1, 16.3, -18.7, 13.65, .8], [-21.7, 14.1, -24.6, 15.6, .75], [-10.1, 16.0, -7.4, 14.4, .78], [16.2, 4.6, 18.7, 3.2, .85]],
  extracts: [
    { id: 'heli', name: 'Hubschrauberlandeplatz', x: -31, z: 22.5, r: 4.5, call: 'funkgeraet', zone: 'hof', wait: 60, window: 20, hold: 5 },
    { id: 'tunnel', name: 'Versorgungstunnel', x: 37.5, z: -31.4, r: 3, call: 'tunnelpult', zone: 'tunnel', power: true, cost: 3000, wait: 30, window: 20, hold: 5 },
  ],

  // ------------------------------------------------------------------ Requisiten-Typen
  // boxes: [x,z,Breite,Tiefe,Höhe] lokal; circles: [x,z,r,Höhe]; mat = Einschlagmaterial; col=false: ohne Kollision
  propTypes: {
    saeule: { boxes: [[0, 0, .55, .55, 3.2]], mat: 'concrete' },
    spinde: { boxes: [[0, 0, 5, 1.0, 1.95]], mat: 'metal' },
    spinde_wand: { boxes: [[0, 0, 3.6, .5, 1.95]], mat: 'metal' },
    bank: { boxes: [[0, 0, 2.2, .45, .48]], mat: 'wood' },
    portal: { boxes: [[-.62, 0, .25, .9, 2.2], [.62, 0, .25, .9, 2.2]], mat: 'metal' },
    dusche: { boxes: [[0, -.55, 3.2, .1, 2.0], [-1.6, 0, .1, 1.2, 2.0], [1.6, 0, .1, 1.2, 2.0], [0, 0, .1, 1.2, 2.0]], mat: 'tile' },
    rollwagen: { boxes: [[0, 0, 1.0, .6, .95]], mat: 'metal' },
    pult: { boxes: [[0, 0, 11, 1.1, 1.15]], mat: 'metal' },
    pult_kurz: { boxes: [[0, 0, 3.4, 1.1, 1.15]], mat: 'metal' },
    pult_eck: { boxes: [[0, 0, 2.6, 1.1, 1.15]], mat: 'metal' },
    wartentafel: { boxes: [[0, 0, 9, .6, 2.9]], mat: 'metal' },
    stuhl: { circles: [[0, 0, .3, .9]], mat: 'metal', soft: true },
    schaltschrank: { boxes: [[0, 0, 2.4, .6, 2.1]], mat: 'metal' },
    pumpe: { boxes: [[0, 0, 2.6, 1.5, 1.5]], mat: 'metal' },
    diesel: { boxes: [[0, 0, 1.9, 4.8, 2.1]], mat: 'metal' },
    dieseltank: { boxes: [[0, 0, 3.4, 1.6, 1.8]], mat: 'metal' },
    turbine: { boxes: [[0, 0, 10, 3.6, 2.6]], mat: 'metal' },
    generator: { boxes: [[0, 0, 8.6, 3.2, 2.5]], mat: 'metal' },
    rotor: { boxes: [[0, 0, 6.4, 1.7, 1.7]], mat: 'metal' },
    reaktordeckel: { circles: [[0, 0, 1.55, 2.4]], mat: 'metal' },
    lademaschine: { boxes: [[0, -5.65, 1.6, .7, 3.4], [0, 5.65, 1.6, .7, 3.4]], mat: 'metal' },
    castor: { circles: [[0, 0, 1.15, 3.2]], mat: 'metal' },
    castor_liegend: { boxes: [[0, 0, 5.4, 2.3, 2.3]], mat: 'metal' },
    fasslager: { boxes: [[0, 0, 2.0, 6.6, 1.85]], mat: 'metal' },
    fass: { circles: [[0, 0, .31, .9]], mat: 'metal' },
    fassgruppe: { circles: [[-.33, -.1, .31, .9], [.34, 0, .31, .9], [0, .52, .31, .9]], mat: 'metal' },
    labortisch: { boxes: [[0, 0, 1.4, 5, .95]], mat: 'metal' },
    abzug: { boxes: [[0, 0, 1.8, .85, 2.3]], mat: 'metal' },
    heisse_zelle: { boxes: [[0, 0, 2.6, 1.3, 2.2]], mat: 'concrete' },
    regal: { boxes: [[0, 0, 2.4, .6, 2.0]], mat: 'metal' },
    lore: { boxes: [[0, 0, 1.4, 4.0, 1.1]], mat: 'metal' },
    kisten: { boxes: [[0, 0, 1.6, 1.2, 1.3]], mat: 'wood' },
    palette: { boxes: [[0, 0, 1.2, .8, .9]], mat: 'wood' },
    truemmer: { circles: [[0, 0, .85, .7]], mat: 'concrete' },
    truemmer_gross: { boxes: [[0, 0, 2.6, 1.7, 1.1]], mat: 'concrete' },
    kabeltrommel: { circles: [[0, 0, .65, 1.15]], mat: 'wood' },
    stapler: { boxes: [[0, 0, 1.2, 2.6, 2.1]], mat: 'metal' },
    feuertonne: { circles: [[0, 0, .33, .9]], mat: 'metal' },
    autowrack: { boxes: [[0, 0, 1.75, 4.3, 1.4]], mat: 'metal' },
    lkw: { boxes: [[0, 0, 2.5, 7.2, 2.9]], mat: 'metal' },
    container: { boxes: [[0, 0, 6.06, 2.44, 2.6]], mat: 'metal' },
    leitwand: { boxes: [[0, 0, 3, .55, .85]], mat: 'concrete' },
    trafo: { boxes: [[0, 0, 3.6, 2.2, 2.6]], mat: 'metal' },
    pfoertner: { boxes: [[0, 0, 2.8, 2.8, 2.7]], mat: 'concrete' },
    kuehlturm: { circles: [[0, 0, 7.6, 6]], mat: 'concrete' },
    sandsaecke: { boxes: [[0, 0, 2.6, .8, .95]], mat: 'dirt' },
    lampenmast: { circles: [[0, 0, .16, 6]], mat: 'metal' },
    // ohne Kollision
    landeplatz: { col: false }, papier: { col: false }, schutt: { col: false }, baum: { col: false }, busch: { col: false },
    kran: { col: false }, plane: { col: false }, leiche: { col: false }, gleis: { col: false }, tor: { col: false }, tuermonitor: { col: false },
    feuerloescher: { col: false }, heizung: { col: false }, wandkasten: { col: false }, helm: { col: false }, koffer: { col: false },
  },

  // ------------------------------------------------------------------ Requisiten
  props: [
    // Schleuse
    { k: 'spinde', x: 8.8, z: 23.6, r: O }, { k: 'bank', x: 8.0, z: 22.6, r: O }, { k: 'bank', x: 9.6, z: 24.9, r: O },
    
    { k: 'spinde_wand', x: 4.4, z: 29.5, r: N }, { k: 'portal', x: 15.5, z: 20.2, r: 0 }, { k: 'dusche', x: 17, z: 29.1, r: N },
    { k: 'rollwagen', x: 14.6, z: 25.2, r: .5 }, { k: 'fassgruppe', x: 18.1, z: 18.3, r: .4 }, { k: 'heizung', x: 2.3, z: 28, r: O },
    { k: 'feuerloescher', x: 13.2, z: 17.32, r: S }, { k: 'papier', x: 8, z: 27.6, n: 14, w: 5 }, { k: 'papier', x: 15, z: 22, n: 10, w: 4 },
    { k: 'helm', x: 14.6, z: 24, r: 1 }, { k: 'schutt', x: 18, z: 21.5, n: 14, w: 2 }, { k: 'schutt', x: 7, z: 18.4, n: 18, w: 3 }, { k: 'koffer', x: 7.5, z: 24.6, r: .3 },
    // Flur
    { k: 'saeule', x: 15.5, z: 1 }, { k: 'saeule', x: 15.5, z: 9 }, { k: 'saeule', x: -1, z: -8 }, { k: 'saeule', x: 11.5, z: -8 },
    { k: 'schaltschrank', x: 12.55, z: 9.4, r: O }, { k: 'rollwagen', x: 17.9, z: 4.2, r: 1.3 }, { k: 'truemmer', x: 18, z: -9.9 }, { k: 'fassgruppe', x: 12.95, z: 16.1 },
    { k: 'papier', x: 15, z: 4, n: 14, w: 5 }, { k: 'papier', x: 4, z: -7.4, n: 18, w: 7 }, { k: 'schutt', x: 17.2, z: -9.2, n: 24, w: 3 }, { k: 'schutt', x: -5.6, z: -9.4, n: 20, w: 2.4 },
    { k: 'feuerloescher', x: 12.25, z: 1.4, r: O }, { k: 'wandkasten', x: 18.75, z: 2.4, r: W }, { k: 'wandkasten', x: -7.6, z: -10.7, r: S }, { k: 'heizung', x: 5.6, z: -5.3, r: N },
    // Leitstand
    { k: 'wartentafel', x: 2.2, z: -4.45, r: S }, { k: 'pult', x: .6, z: .6, r: N }, { k: 'pult_kurz', x: -5.6, z: 4.6, r: N }, { k: 'pult_kurz', x: 1.4, z: 4.9, r: N },
    { k: 'stuhl', x: -3, z: 2.0, r: 2.6 }, { k: 'stuhl', x: 5, z: 2.1, r: 3.6 }, { k: 'stuhl', x: -5.4, z: 6.2, r: 2.2 }, { k: 'stuhl', x: 2.4, z: 6.6, r: .4 },
    { k: 'schaltschrank', x: -12.4, z: .6, r: O }, { k: 'schaltschrank', x: -12.4, z: 3.1, r: O }, { k: 'schaltschrank', x: -2.8, z: 9.4, r: N }, { k: 'schaltschrank', x: 11.5, z: 0, r: W },
    { k: 'papier', x: 0, z: 3, n: 40, w: 10 }, { k: 'papier', x: -6, z: 7.6, n: 18, w: 6 }, { k: 'schutt', x: 9.2, z: -2.8, n: 22, w: 2.6 }, { k: 'koffer', x: 4.6, z: 6.9, r: 1.2 },
    { k: 'feuerloescher', x: 11.75, z: 2.2, r: W },
    // Pumpenraum
    { k: 'pumpe', x: -24.9, z: -6.8, r: 0 }, { k: 'pumpe', x: -17.2, z: -6.6, r: N }, { k: 'pumpe', x: -24.9, z: .5, r: 0 }, { k: 'pumpe', x: -17.5, z: .6, r: 0, v: 'offen' },
    { k: 'schaltschrank', x: -13.55, z: 1.8, r: W }, { k: 'fass', x: -28.4, z: -10.2 }, { k: 'wandkasten', x: -28.75, z: 1.2, r: O }, { k: 'schutt', x: -27, z: 3, n: 16, w: 2.4 }, { k: 'rollwagen', x: -14.1, z: 4.1, r: .2 },
    { k: 'helm', x: -20, z: 3.6, r: 0 },
    // Diesel
    { k: 'diesel', x: -41, z: -2.9 }, { k: 'diesel', x: -35, z: -2.9 }, { k: 'dieseltank', x: -42.7, z: 3.8, r: 0 }, 
    { k: 'palette', x: -31.2, z: 1.2, r: .1 }, { k: 'schaltschrank', x: -41.8, z: -10.4, r: S }, { k: 'papier', x: -33, z: -8.6, n: 8, w: 3 }, { k: 'feuerloescher', x: -35.2, z: -10.7, r: S },
    { k: 'fassgruppe', x: -36.8, z: 4.1, r: .2 },
    // Turbinenhalle
    { k: 'turbine', x: -36, z: -24, r: 0 }, { k: 'generator', x: -22.1, z: -24, r: 0 }, { k: 'rotor', x: -35, z: -30.4, r: 0 },
    { k: 'kisten', x: -24, z: -16.2, r: .12 }, { k: 'kabeltrommel', x: -26.4, z: -15.4 }, { k: 'stapler', x: -33.4, z: -15.6, r: 1.2 }, { k: 'fassgruppe', x: -14.1, z: -13 },
    { k: 'schaltschrank', x: -32, z: -11.6, r: N }, { k: 'schaltschrank', x: -29.4, z: -11.6, r: N }, { k: 'truemmer_gross', x: -40.4, z: -18.2, r: .5 }, { k: 'schutt', x: -40, z: -17.6, n: 40, w: 5 },
    { k: 'schutt', x: -29, z: -32.6, n: 20, w: 3 }, { k: 'papier', x: -24, z: -18.4, n: 12, w: 6 }, { k: 'kran', x: -29, z: -32.6, r: 0 }, { k: 'palette', x: -17.4, z: -29, r: .3 }, { k: 'plane', x: -24.6, z: -33.4, r: 0 },
    // Reaktorhalle
    { k: 'lademaschine', x: 8, z: -24 }, { k: 'reaktordeckel', x: -9.1, z: -28.6 }, { k: 'castor', x: 15.4, z: -15.2 }, 
    { k: 'schaltschrank', x: -4.4, z: -11.6, r: N }, { k: 'schaltschrank', x: 9.6, z: -11.6, r: N }, { k: 'fass', x: 18.2, z: -20 }, { k: 'fass', x: 18.1, z: -20.8 }, { k: 'kisten', x: -10.6, z: -16.4, r: .2 },
    { k: 'papier', x: 3, z: -14, n: 16, w: 8 }, { k: 'schutt', x: 16.4, z: -24, n: 26, w: 2.6 }, { k: 'leiche', x: 13.2, z: -20.6, r: 1.1 }, { k: 'wandkasten', x: -12.7, z: -26, r: O }, { k: 'kran', x: 3, z: -33, r: 0 },
    // Atommülllager
    { k: 'fasslager', x: 23.4, z: -27.4 }, { k: 'fasslager', x: 29.6, z: -27.4 }, { k: 'castor', x: 32.3, z: -33.2 }, { k: 'fassgruppe', x: 32.9, z: -19.9, r: .3 },
    { k: 'fass', x: 25.9, z: -24.3, v: 'liegend' }, { k: 'schutt', x: 32.4, z: -21.4, n: 20, w: 2.4 }, { k: 'papier', x: 26.4, z: -28, n: 8, w: 3 }, { k: 'wandkasten', x: 19.3, z: -31.4, r: O },
    // Labor
    { k: 'labortisch', x: 23.6, z: -11.6 }, { k: 'labortisch', x: 28.8, z: -11.6 }, { k: 'abzug', x: 24.0, z: -18.35, r: S }, 
    { k: 'heisse_zelle', x: 31.8, z: -5.95, r: N }, { k: 'regal', x: 27.6, z: -5.55, r: N }, { k: 'stuhl', x: 25.2, z: -10.4, r: 1.4 }, { k: 'stuhl', x: 30.4, z: -13.4, r: 4 }, { k: 'papier', x: 26, z: -9, n: 24, w: 6 },
    { k: 'fass', x: 19.7, z: -18.3 }, { k: 'schutt', x: 20.4, z: -16.4, n: 12, w: 1.6 }, { k: 'leiche', x: 26.6, z: -7.6, r: 2.2 },
    // Tunnel
    { k: 'gleis', x: 37.5, z: -18, r: 0, l: 34 }, { k: 'lore', x: 37.5, z: -13 }, { k: 'saeule', x: 25.4, z: -1.75 }, { k: 'truemmer', x: 32.4, z: -.2 }, { k: 'tor', x: 37.5, z: -34.7, r: S },
    { k: 'schaltschrank', x: 40.45, z: -20, r: W }, { k: 'kabeltrommel', x: 40.1, z: -5.2 }, { k: 'schutt', x: 39.4, z: -.4, n: 24, w: 2.6 }, { k: 'schutt', x: 32.2, z: -.8, n: 22, w: 2.6 }, { k: 'fassgruppe', x: 35, z: -22.4 },
    // Hof
    { k: 'landeplatz', x: -31, z: 22.5 }, { k: 'kuehlturm', x: -47.5, z: 13 }, { k: 'autowrack', x: -7, z: 21.2, r: 2.25, v: 'licht' }, { k: 'autowrack', x: -18.6, z: 26.6, r: .5 },
    { k: 'lkw', x: -4.4, z: 29.6, r: O }, { k: 'container', x: -14.8, z: 29.8, r: .06 }, { k: 'trafo', x: -31, z: 7.2, r: 0 }, 
    { k: 'leitwand', x: -11.6, z: 16.2, r: .1 }, { k: 'leitwand', x: -20.2, z: 13.8, r: -.2 }, { k: 'sandsaecke', x: -21, z: 20.4, r: 1.35 }, { k: 'feuertonne', x: -15.4, z: 18.4 }, { k: 'feuertonne', x: -39.6, z: 31.6 }, { k: 'feuertonne', x: -2.2, z: 25.6 },
    { k: 'lampenmast', x: -24.6, z: 13.6, r: N }, { k: 'lampenmast', x: -9.6, z: 33.4, r: N }, { k: 'lampenmast', x: -38.6, z: 33.9, r: 2.4 }, { k: 'truemmer_gross', x: -37.8, z: 9.0, r: .3 }, { k: 'schutt', x: -37, z: 10, n: 36, w: 5 },
    { k: 'fassgruppe', x: -14, z: 11.6, r: .6 }, { k: 'schutt', x: -12, z: 13.4, n: 14, w: 3 }, { k: 'papier', x: -6, z: 16, n: 10, w: 6 }, { k: 'leiche', x: -9.6, z: 17.8, r: 2 },
    // Lichthof (Kulisse)
    { k: 'truemmer_gross', x: 4.4, z: 11.8, r: .3 }, { k: 'schutt', x: 6, z: 13, n: 40, w: 6 }, { k: 'baum', x: 4.2, z: 14.6, s: .7 }, { k: 'busch', x: 9.8, z: 11.4 }, { k: 'busch', x: 5.6, z: 15.8 },
    // Außen (Kulisse)
    { k: 'baum', x: 24, z: 8.4 }, { k: 'baum', x: 22.4, z: 14.6, s: .9 }, { k: 'baum', x: 27, z: 13 }, { k: 'baum', x: 24.4, z: 20 }, { k: 'baum', x: 23, z: 27.6, s: 1.1 }, { k: 'baum', x: 7, z: 35.4, s: .8 },
    { k: 'baum', x: -49.4, z: 27 }, { k: 'baum', x: -48.6, z: 32.6, s: .9 }, { k: 'baum', x: -48.8, z: -20 }, { k: 'baum', x: -49, z: -32 }, { k: 'baum', x: -50, z: 1.5 },
    { k: 'busch', x: 21.6, z: 25.6 }, { k: 'busch', x: 22, z: 18.6 }, { k: 'busch', x: 21.4, z: 11 }, { k: 'busch', x: 15.6, z: 32 }, { k: 'busch', x: 6, z: 32.4 }, { k: 'busch', x: -47, z: -24 }, { k: 'busch', x: -47, z: -12.4 },
  ],

  // ------------------------------------------------------------------ Fotorealistische Requisiten (assets/maps/scans.glb, nur Hoch/Ultra am PC)
  // swap: ersetzt die gebackene Fassung der Requisite. cut = Kasten [x0, y0, z0, x1, y1, z1] in ihren Koordinaten, put = Modelle darin, mehrere Listen = Auswahl nach Lage.
  // Modell: [Name, x, z, Drehung, { y, s: Größe, sx, lie: liegend, c: Helligkeit }]. add = zusätzliche Einzelstücke in Weltkoordinaten.
  scans: {
    swap: {
      fass: { cut: [-.4, -.05, -.4, .4, 1.05, .4], put: [[['fass_a', 0, 0, .8]], [['fass_c', 0, 0, 2.1]], [['fass_b', 0, 0, 1.3, { s: 1.12 }]]] },
      'fass:liegend': { cut: [-.65, -.05, -.65, .65, .75, .65], put: [[['fass_a', 0, 0, .3, { lie: 1 }]]] },
      fassgruppe: { cut: [-.72, -.05, -.5, .74, 1.05, .92], put: [
        [['fass_a', -.33, -.1, .4], ['fass_a', .34, 0, 2.6], ['fass_c', 0, .52, 1.1]], [['fass_c', -.33, -.1, 1.7], ['fass_b', .34, 0, 2.6, { s: 1.12 }], ['fass_c', 0, .52, 4]], [['fass_b', -.33, -.1, 1.7, { s: 1.12 }], ['fass_c', .34, 0, .6], ['fass_a', 0, .52, 5]]] },
      feuertonne: { cut: [-.42, -.05, -.42, .42, 1.1, .42], put: [[['fass_c', 0, 0, 1]]] },
      leitwand: { cut: [-1.6, -.05, -.36, 1.6, 1, .36], put: [[['sperre', -.77, 0, 0, { s: .96 }], ['sperre', .77, .02, 3.14, { s: .96 }]]] },
      kisten: { cut: [-.95, -.05, -.72, .85, 1.55, .72], put: [[['mkiste', -.08, -.3, 0], ['mkiste', -.04, .28, .04], ['mkiste', -.05, -.28, 3.12, { y: .465 }], ['mkiste', -.12, .26, 3.2, { y: .465 }], ['kiste', -.3, .02, 1.35, { y: .93, s: .92 }], ['munikiste', .42, -.2, .5, { y: .93, s: 1.35 }], ['munikiste', .42, .12, .2, { y: .93, s: 1.35 }]]] },
      regal: { cut: [-1.24, .1, -.34, 1.24, 2.4, .34], put: [[['gestell', -.6, 0, 0, { sx: 1.28 }], ['gestell', .6, 0, 0, { sx: 1.28 }], ['karton', -.9, 0, 1.5, { y: .94 }], ['karton', -.45, .02, 1.7, { y: .94, s: .9 }], ['behaelter', .3, 0, 1.57, { y: .44 }], ['behaelter', .9, 0, 1.62, { y: .44 }], ['werkzeug', .4, .05, .2, { y: .94 }], ['sani', .92, .05, -.1, { y: .94 }], ['sani', .92, .05, .06, { y: 1.04 }], ['kanister', -1, .04, .3, { y: .44 }], ['kanister', -.6, 0, 1.2, { y: .44 }], ['funk', -.5, 0, .1, { y: 1.42 }], ['karton', .5, 0, 1.6, { y: 1.42 }], ['korb', -.95, 0, 0, { y: 1.42 }], ['korb', 1, 0, .1, { y: 1.42 }]]] },
      rollwagen: { cut: [-.6, -.05, -.4, .6, 1.4, .4], put: [[['wagen', 0, 0, 0, { s: .92 }], ['werkzeug', -.2, 0, .3, { y: .83 }], ['kanister', .3, .02, 1.2, { y: .17, s: .85 }]], [['wagen', 0, 0, 3.14, { s: .92 }], ['sani', .1, 0, .2, { y: .83 }], ['karton', -.15, 0, 1.5, { y: .17, s: .9 }]]] },
      koffer: { cut: [-.3, -.05, -.3, .3, .5, .3], put: [[['werkzeug', 0, 0, 0, { s: 1.1 }]]] },
      feuerloescher: { cut: [-.24, .7, -.02, .26, 1.42, .34], put: [[['loescher', 0, .16, 0, { y: .74, s: .9 }]]] },
      wandkasten: { cut: [-.34, 1.05, -.02, .34, 1.93, .24], put: [[['sicherung', 0, .16, 0, { y: 1.06, s: 1.5 }]]] },
      palette: { put: [[['zement', -.32, -.02, .05, { y: .12 }], ['zement', .2, 0, 3.2, { y: .12 }], ['zement', -.3, .02, 3.1, { y: .29 }], ['zement', .18, -.02, .1, { y: .29 }], ['zement', -.06, 0, 1.5, { y: .46 }]], [['kiste', -.28, 0, 0, { y: .12, s: .9 }], ['kiste', .28, 0, 3.1, { y: .12, s: .9 }], ['karton', .1, .1, .7, { y: .54 }]]] },
      labortisch: { put: [[['mikroskop', .42, .75, 1.4, { y: .92 }], ['laptop', -.4, .9, -1.4, { y: .92, s: .62 }], ['sani', -.42, -2.1, 1.5, { y: .92 }], ['korb', .4, 2.0, .2, { y: .92, s: .85 }]], [['mikroskop', -.42, .3, -1.5, { y: .92 }], ['mikroskop', .42, 1.2, 1.7, { y: .92 }], ['laptop', .42, -.5, 1.5, { y: .92, s: .62 }]]] },
      autowrack: { put: [[['reifen', 1.5, 1.7, .4, { lie: 1 }], ['reifen', 1.42, 1.62, 1.4, { lie: 1, y: .16 }]]] },
    },
    add: [
      ['kanister', -44.4, 4.4, .4], ['kanister', -40.7, 4.5, 1.7], ['aggregat', -44.3, -10.3, 1.5], ['kanister', -43.5, -10.5, .3], ['werkzeug', -38.6, -10.5, .4], ['kamera', -29.4, -10.6, .8, { y: 3.0 }],
      ['karton', -44.4, -11.6, .3], ['karton', -43.9, -11.5, 1.2], ['karton', -44.2, -11.5, .8, { y: .34 }], ['gas', -13.5, -33.9, 0], ['gas', -13.6, -33.4, 1], ['karre', -13.6, -30.6, 4.7], ['werkzeug', -27.7, -15.2, .8], ['schild', -21, -12.4, .4], ['behaelter', -44.4, -34.3, .2], ['behaelter', -43.8, -34.4, .1], ['behaelter', -44.1, -34.4, 1.5, { y: .42 }],
      ['tonne', 18.5, -5.6, 1.6], ['tonne', 2.5, 18.0, .2], ['tonne', 33.4, -18.4, .4], ['sack', 2.5, 18.7, .5], ['sack', 18.5, -6.3, 2], ['schild', 9.2, -6.4, .5], ['schild', 12, 27.4, 2.6], ['rollstuhl', 21.2, -6.3, 2.3], ['gas', 20.0, -5.6, 0], ['gas', 20.4, -5.5, 1.4],
      ['stuhl', -16.7, 19.5, 2.2], ['stuhl', -14.4, 19.8, 3.6], ['stuhl', -38.4, 30.6, -.9], ['kiste', -3.2, 26.7, .5, { s: .9 }], ['munikiste', -20.2, 19.3, .4, { s: 1.3 }], ['munikiste', -20.3, 21.6, 1.1, { s: 1.3 }], ['sani', -20.4, 20.4, 1.4],
      ['sack', 1.4, 34.3, .3], ['sack', .8, 34.4, 1.9], ['sack', 1.3, 33.7, 4], ['sack', -11.3, 31.2, 2.2], ['sack', -10.9, 30.6, .9], ['tonne', 1.4, 6.0, 1.7], ['sack', 1.4, 6.8, .4], ['reifen', -44.2, 6.1, .2, { lie: 1 }], ['reifen', -44.1, 6.2, 1, { lie: 1, y: .16 }], ['reifen', -44.2, 6.1, 2, { lie: 1, y: .32 }],
      ['stromkasten', 40.6, -27.0, -1.571], ['stromkasten', 40.6, -28.1, -1.571], ['karre', 33.6, -34.2, 3.3], ['korb', 19.6, -19.7, .1], ['korb', 19.6, -19.7, .3, { y: .25 }], ['behaelter', 20.3, -19.6, 1.5], ['werkzeug', 40.4, -9.2, 1.2], ['kanister', 34.5, -1.0, .6], ['kanister', 34.6, -.6, 1.9],
      ['kamera', 11.7, -4.6, -.8, { y: 2.9 }], ['kamera', 18.7, -10.6, -.8, { y: 2.9 }],
    ],
  },

  // ------------------------------------------------------------------ Lichter
  // when: 'on' (nur mit Strom) | 'off' (nur ohne) | 'always'. intensity in Candela (three.js), y = Höhe.
  // shape tube: Leuchtstoffröhre [Länge, Richtung], sonst Punkt. bake: Faktor im Lightmap-Bake.
  lights: [
    // Leuchtstoffröhren (kaltes Grünweiß, einige defekt)
    { id: 'l_schl1', type: 'lamp', when: 'on', x: 5.4, y: 3.0, z: 21.5, color: 0xd6f0e4, intensity: 26, range: 9, tube: [1.5, 'x'] },
    { id: 'l_schl2', type: 'lamp', when: 'on', x: 13.6, y: 3.0, z: 21.5, color: 0xd6f0e4, intensity: 26, range: 9, tube: [1.5, 'x'] },
    { id: 'l_schl3', type: 'flicker', when: 'on', x: 13.6, y: 3.0, z: 27, color: 0xcfeee0, intensity: 22, range: 8, tube: [1.5, 'x'] },
    { id: 'l_flur1', type: 'lamp', when: 'on', x: 15.5, y: 3.0, z: 13, color: 0xd6f0e4, intensity: 22, range: 8, tube: [1.5, 'z'] },
    { id: 'l_flur2', type: 'flicker', when: 'on', x: 15.5, y: 3.0, z: 5, color: 0xd6f0e4, intensity: 20, range: 8, tube: [1.5, 'z'] },
    { id: 'l_flur3', type: 'lamp', when: 'on', x: 15.5, y: 3.0, z: -6.6, color: 0xd6f0e4, intensity: 22, range: 8, tube: [1.5, 'x'] },
    { id: 'l_flur4', type: 'lamp', when: 'on', x: 5, y: 3.0, z: -8, color: 0xd6f0e4, intensity: 22, range: 8, tube: [1.5, 'x'] },
    { id: 'l_flur5', type: 'lamp', when: 'on', x: -8, y: 3.0, z: -8, color: 0xd6f0e4, intensity: 20, range: 8, tube: [1.5, 'x'] },
    { id: 'l_leit1', type: 'lamp', when: 'on', x: -7.5, y: 3.0, z: 1.6, color: 0xe6f0ea, intensity: 24, range: 9, tube: [1.5, 'x'] },
    { id: 'l_leit2', type: 'lamp', when: 'on', x: 1.5, y: 3.0, z: 2.6, color: 0xe6f0ea, intensity: 24, range: 9, tube: [1.5, 'x'] },
    { id: 'l_leit3', type: 'flicker', when: 'on', x: 8.6, y: 3.0, z: 6, color: 0xe6f0ea, intensity: 18, range: 8, tube: [1.5, 'x'] },
    { id: 'l_lab1', type: 'lamp', when: 'on', x: 23.6, y: 3.0, z: -12, color: 0xdcecf6, intensity: 30, range: 9, tube: [1.5, 'z'] },
    { id: 'l_lab2', type: 'lamp', when: 'on', x: 29.6, y: 3.0, z: -12, color: 0xdcecf6, intensity: 30, range: 9, tube: [1.5, 'z'] },
    { id: 'l_lag1', type: 'lamp', when: 'on', x: 26.5, y: 3.2, z: -31.5, color: 0xffc48c, intensity: 26, range: 9 },
    { id: 'l_lag2', type: 'flicker', when: 'on', x: 26.5, y: 3.2, z: -23, color: 0xffc48c, intensity: 24, range: 9 },
    // Hallenstrahler / Natriumdampf
    { id: 'l_turb1', type: 'lamp', when: 'on', x: -40, y: 6.5, z: -20, color: 0xffb478, intensity: 90, range: 15 },
    { id: 'l_turb2', type: 'lamp', when: 'on', x: -29, y: 6.5, z: -28, color: 0xffb478, intensity: 90, range: 15 },
    { id: 'l_turb3', type: 'lamp', when: 'on', x: -18, y: 6.5, z: -18.4, color: 0xffb478, intensity: 90, range: 15 },
    { id: 'l_reak1', type: 'lamp', when: 'on', x: -8.6, y: 6.5, z: -19, color: 0xd8ecff, intensity: 70, range: 15 },
    { id: 'l_reak2', type: 'lamp', when: 'on', x: 14.6, y: 6.5, z: -28, color: 0xd8ecff, intensity: 70, range: 15 },
    { id: 'l_reak3', type: 'lamp', when: 'on', x: 6, y: 5, z: -14, color: 0xffb060, intensity: 45, range: 12 },
    { id: 'l_pump1', type: 'lamp', when: 'on', x: -25, y: 3.1, z: -3, color: 0xffc48c, intensity: 26, range: 9 },
    { id: 'l_pump2', type: 'lamp', when: 'on', x: -17, y: 3.1, z: -3, color: 0xffc48c, intensity: 26, range: 9 },
    { id: 'l_dies1', type: 'lamp', when: 'on', x: -38, y: 3.2, z: -7, color: 0xffc284, intensity: 30, range: 9 },
    { id: 'l_dies2', type: 'lamp', when: 'on', x: -38, y: 3.2, z: 1, color: 0xffc284, intensity: 26, range: 9 },
    { id: 'l_tun1', type: 'lamp', when: 'on', x: 28, y: 2.9, z: -1.8, color: 0xffb478, intensity: 20, range: 8 },
    { id: 'l_tun2', type: 'lamp', when: 'on', x: 37.5, y: 3.0, z: -5, color: 0xffb478, intensity: 20, range: 8 },
    { id: 'l_tun3', type: 'flicker', when: 'on', x: 37.5, y: 3.0, z: -18, color: 0xffb478, intensity: 20, range: 8 },
    { id: 'l_tun4', type: 'lamp', when: 'on', x: 37.5, y: 3.0, z: -30, color: 0xffb478, intensity: 24, range: 8 },
    { id: 'l_hof1', type: 'lamp', when: 'on', x: -24.6, y: 6.0, z: 14.8, color: 0xff9a42, intensity: 95, range: 16, mast: true },
    { id: 'l_hof2', type: 'flicker', when: 'on', x: -9.6, y: 6.0, z: 32.2, color: 0xff9a42, intensity: 80, range: 15, mast: true },
    { id: 'l_hof3', type: 'lamp', when: 'on', x: -38, y: 6.0, z: 33, color: 0xff9a42, intensity: 80, range: 15, mast: true },
    // Notbeleuchtung rot
    { id: 'n_schl', type: 'emergency', when: 'always', x: 15.5, y: 2.8, z: 17.5, color: 0xff2a18, intensity: 7, range: 7 },
    { id: 'n_schl2', type: 'emergency', when: 'always', x: 2.5, y: 2.9, z: 23.5, color: 0xff2a18, intensity: 6, range: 7 },
    { id: 'n_flur1', type: 'emergency', when: 'always', x: 3, y: 3.3, z: -10.5, color: 0xff2a18, intensity: 7, range: 7 },
    { id: 'n_flur2', type: 'emergency', when: 'always', x: 18.6, y: 2.9, z: -1.75, color: 0xff2a18, intensity: 6, range: 7 },
    { id: 'n_leit', type: 'emergency', when: 'always', x: 11.6, y: 2.8, z: 4.5, color: 0xff2a18, intensity: 6, range: 7 },
    { id: 'n_pump', type: 'emergency', when: 'always', x: -21, y: 3.0, z: -10.5, color: 0xff2a18, intensity: 7, range: 7 },
    { id: 'n_dies', type: 'emergency', when: 'always', x: -33.6, y: 2.9, z: -10.4, color: 0xff2a18, intensity: 7, range: 7 },
    { id: 'n_turb', type: 'emergency', when: 'always', x: -13.5, y: 3.4, z: -22, color: 0xff2a18, intensity: 9, range: 9 },
    { id: 'n_turb2', type: 'emergency', when: 'always', x: -40, y: 3.2, z: -34.5, color: 0xff2a18, intensity: 8, range: 9 },
    { id: 'n_reak', type: 'emergency', when: 'always', x: 18.5, y: 3.0, z: -28, color: 0xff2a18, intensity: 8, range: 8 },
    { id: 'n_lager', type: 'emergency', when: 'always', x: 26.5, y: 2.9, z: -19.5, color: 0xff2a18, intensity: 6, range: 7 },
    { id: 'n_labor', type: 'emergency', when: 'always', x: 19.5, y: 2.8, z: -8, color: 0xff2a18, intensity: 6, range: 7 },
    { id: 'n_tunnel', type: 'emergency', when: 'always', x: 37.5, y: 3.0, z: -34.2, color: 0xff2a18, intensity: 8, range: 8 },
    { id: 'n_tunnel2', type: 'emergency', when: 'always', x: 40.5, y: 2.9, z: -2, color: 0xff2a18, intensity: 6, range: 7 },
    // Feuer, Scheinwerfer, Becken, Monitore
    { id: 'f1', type: 'fire', when: 'always', x: -15.4, y: 1.25, z: 18.4, color: 0xff7a26, intensity: 32, range: 9 },
    { id: 'f2', type: 'fire', when: 'always', x: -39.6, y: 1.25, z: 31.6, color: 0xff7a26, intensity: 28, range: 9 },
    { id: 'f3', type: 'fire', when: 'always', x: -2.2, y: 1.25, z: 25.6, color: 0xff7a26, intensity: 28, range: 9 },
    { id: 'h1', type: 'headlight', when: 'always', x: -8.2, y: .72, z: 19.0, color: 0xffe2b0, intensity: 95, range: 17, dir: [-.62, -.12, -.78], angle: .5 },
    { id: 'p1', type: 'pool', when: 'always', x: -1.75, y: -2.2, z: -24, color: 0x2f8cff, intensity: 60, range: 11, size: [5, 8] },
    { id: 'p2', type: 'pool', when: 'always', x: 7.75, y: -2.2, z: -24, color: 0x2f8cff, intensity: 60, range: 11, size: [5, 8] },
    { id: 'm1', type: 'lamp', when: 'always', x: .6, y: 1.7, z: -3.6, color: 0x6fb7c8, intensity: 3.2, range: 6 },
    { id: 'm2', type: 'lamp', when: 'always', x: 24, y: 1.7, z: -17.4, color: 0x64e08a, intensity: 2.2, range: 5 },
  ],

  // Mondlicht/Dachöffnungen (nur Bake): Löcher [x,z,Breite,Tiefe] im sonst geschlossenen Dach
  moon: { dir: [-.42, -1, -.36], color: 0x8fb0dc, strength: .5 },
  skylights: [
    [7, 19.6, 3.4, 1.6], [13.2, 26, 2.2, 3], [15.5, 11, 3, 2.4], [15.5, 2, 3, 2.4], [15.5, -3.4, 2.4, 1.6], [-3.6, -8, 2.6, 2.6], [8, -8, 2.6, 2.6], [-10.4, -8, 2, 2.4],
    [-9, 6.2, 3.4, 3], [6.6, -1.4, 4, 2.4], [3, 7.4, 3, 2], [-21, -3, 3.4, 5], [-26.6, 2.4, 2, 2], [-38, -8.4, 3, 2], [-32, 1, 3, 3],
    [-41, -18, 5, 5], [-29, -25, 4, 9], [-20, -30.5, 5, 3], [-17, -16, 4, 4], [-34, -14.5, 6, 2], [-9, -22, 4, 6], [15.6, -22, 4, 7], [3, -14, 7, 2.6], [2, -32.4, 7, 2.4],
    [26.5, -26, 2.4, 6], [21.4, -33, 2.4, 2], [32, -22, 2, 3], [26.2, -9, 2.4, 3.4], [21.6, -14, 2, 4], [31, -8.4, 2, 2], [37.5, -9, 2, 2], [30, -2, 2.4, 1.6], [37.5, -24, 2, 2.4],
  ],
};
