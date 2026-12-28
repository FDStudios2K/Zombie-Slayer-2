// Eigene SVG-Zeichnungen im Stil technischer Zeichnungen (Ersatzteilkatalog). s = Strich, f = Fläche.
const I = {
  // --- Navigation ---
  einsatz: '<path class="f" d="M3 20 12 4l9 16-9-4z"/><path d="M3 20 12 4l9 16-9-4zM12 4v12"/>',
  lager: '<path class="f" d="M3 9h18v11H3z"/><path d="M3 9h18v11H3zM3 9l2-5h14l2 5M9 9v4h6V9M7 17h3"/>',
  werkbank: '<path class="f" d="M14 6a4 4 0 0 1 5-2l-2.6 2.6 1 2 2.200.8L22 6.500a4.500 4.500 0 0 1-6 5.500l-8 8a2 2 0 0 1-3-3l8-8a4.500 4.500 0 0 1 1-3z"/><path d="M14 6a4.500 4.500 0 0 1 5-2l-2.600 2.600 1 2 2 .8L22 6.800a4.500 4.500 0 0 1-6 5.200l-8 8a2 2 0 0 1-3-3l8-8a4.500 4.500 0 0 1 1-3z"/>',
  haendler: '<path class="f" d="M4 10h16v10H4z"/><path d="M4 10v10h16V10M2 10l3-6h14l3 6zM8 10v2a2 2 0 0 1-4 0M12 10v2a2 2 0 0 1-4 0M16 10v2a2 2 0 0 1-4 0M20 10v2a2 2 0 0 1-4 0M9 20v-4h6v4"/>',
  figur: '<path class="f" d="M5 21v-3c0-4 3-6 7-6s7 2 7 6v3z"/><circle cx="12" cy="7" r="4"/><path d="M5 21v-3c0-4 3-6 7-6s7 2 7 6v3"/>',
  statistik: '<path class="f" d="M4 12h4v8H4zM10 6h4v14h-4zM16 9h4v11h-4z"/><path d="M4 12h4v8H4zM10 6h4v14h-4zM16 9h4v11h-4z"/>',
  einstellungen: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  sandbox: '<path class="f" d="M9 3h6v6l5 10a1.500 1.500 0 0 1-1.500 2h-13A1.500 1.500 0 0 1 4 19L9 9z"/><path d="M8 3h8M9 3v6L4 19a1.500 1.500 0 0 0 1.500 2h13a1.500 1.500 0 0 0 1.500-2L15 9V3M6.500 15h11"/>',
  // --- Aktionen ---
  hand: '<path class="f" d="M8 13V6a1.500 1.500 0 0 1 3 0V4.500a1.500 1.500 0 0 1 3 0V6a1.500 1.500 0 0 1 3 0v2a1.500 1.500 0 0 1 3 0v6c0 4-2.500 7-6.500 7-3 0-4.500-1.500-6-4l-3-4.500c-.8-1.300 1-2.500 2-1.500z"/><path d="M8 13V6a1.500 1.500 0 0 1 3 0v5M11 6V4.500a1.500 1.500 0 0 1 3 0V11M14 6a1.500 1.500 0 0 1 3 0v5M17 8a1.500 1.500 0 0 1 3 0v6c0 4-2.500 7-6.500 7-3 0-4.500-1.500-6-4l-3-4.500c-.8-1.300 1-2.500 2-1.500l1.500 2"/>',
  reload: '<path d="M19.500 9A8 8 0 1 0 20 13.500"/><path d="M20 4v5h-5"/><path class="f" d="M10 8.500h4V16h-4z"/><path d="M10 8.500h4V16h-4z"/>',
  swap: '<path d="M3 8h15l-4-4M21 16H6l4 4"/>',
  grenade: '<path class="f" d="M7 13a5.500 5.500 0 0 1 11 0v2a5.500 5.500 0 0 1-11 0z"/><path d="M7 13a5.500 5.500 0 0 1 11 0v2a5.500 5.500 0 0 1-11 0zM10 8V5h5v3M15 5l4 1v5M7.500 14h10M12.500 8v12"/><circle cx="7.500" cy="5" r="2"/>',
  vollbild: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" stroke-width="2"/>', fenster: '<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" stroke-width="2"/>',
  pause: '<path d="M9 5v14M15 5v14" stroke-width="3"/>',
  torch: '<path class="f" d="M3 14.500 11 8l4 5-8 6.500z"/><path d="M3 14.500 11 8l4 5-8 6.500zM11 8l1-3.500L18 12l-3 1M17 5l1.500-2M20 8l2-1M19.500 11.500H22"/>',
  knife: '<path class="f" d="M9 15 20 3c1 4-1 9-7 13z"/><path d="M9 15 20 3c1 4-1 9-7 13zM8 13l5 5M9.500 16.500 5 21l-2-2 4.500-4.500"/>',
  boot: '<path class="f" d="M7 3h7v8l5 3c1.500 1 2 2 2 4H5l1-7z"/><path d="M7 3h7v8l5 3c1.500 1 2 2 2 4H5l1-7zM5 18v3h16v-3M14 7h-3M14 10h-3"/>',
  gadget: '<path class="f" d="M4 9h16v10H4z"/><path d="M4 9h16v10H4zM9 9V6h6v3M12 11.500v5M9.500 14h5"/>',
  map: '<path class="f" d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  rotate: '<path d="M4 12a8 8 0 0 1 14-5.500L20 9M20 4v5h-5M20 12a8 8 0 0 1-14 5.500"/>',
  sort: '<path d="M4 5h16M4 10h11M4 15h7M4 20h4M18 13v7m0 0 3-3m-3 3-3-3"/>',
  dice: '<path class="f" d="M4 4h16v16H4z"/><path d="M4 4h16v16H4z"/><g class="d"><circle cx="8.500" cy="8.500" r="1.300"/><circle cx="15.500" cy="15.500" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="15.500" cy="8.500" r="1.300"/><circle cx="8.500" cy="15.500" r="1.300"/></g>',
  lock: '<path class="f" d="M5 11h14v9H5z"/><path d="M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3M12 14.500v2"/>',
  check: '<path d="m4 13 5 5L20 6" stroke-width="2.200"/>', close: '<path d="M5 5l14 14M19 5 5 19" stroke-width="2"/>',
  back: '<path d="M15 4 7 12l8 8" stroke-width="2"/>', fwd: '<path d="m9 4 8 8-8 8" stroke-width="2"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  part: '<path class="f" d="M12 2.500 20 7v10l-8 4.500L4 17V7z"/><path d="M12 2.500 20 7v10l-8 4.500L4 17V7z"/><circle cx="12" cy="12" r="3.500"/>',
  phone: '<path class="f" d="M7 2h10v20H7z"/><path d="M7 2h10v20H7zM10.500 19h3M10 4.500h4"/>',
  skull: '<path class="f" d="M4 11a8 8 0 0 1 16 0c0 3-1 4.500-3 5.500V20H7v-3.500C5 15.500 4 14 4 11z"/><path d="M4 11a8 8 0 0 1 16 0c0 3-1 4.500-3 5.500V20H7v-3.500C5 15.500 4 14 4 11zM10.500 20v-2.500M13.500 20v-2.500"/><circle cx="8.800" cy="11.500" r="1.800"/><circle cx="15.200" cy="11.500" r="1.800"/>',
  exit: '<path class="f" d="M4 3h9v18H4z"/><path d="M13 7V3H4v18h9v-4M9 12h12m0 0-4-4m4 4-4 4"/>',
  heli: '<path class="f" d="M4 12c0-3 3-4 6-4h3c3 0 5 3 5 6H9c-3 0-5-1-5-2z"/><path d="M2 4h16M10 4v4M4 12c0-3 3-4 6-4h3c3 0 5 3 5 6H9c-3 0-5-1-5-2zM17 11l5-1v-3M7 14v3M14 14v3M4 17.500h13"/>',
  arrow: '<path class="f" d="M12 2 20 21l-8-4.500L4 21z"/><path d="M12 2 20 21l-8-4.500L4 21z"/>',
  // --- Perks / Fähigkeiten ---
  heart: '<path class="f" d="M12 20.500C5 15.500 3 12 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2c0 3.500-2 7-9 12z"/><path d="M12 20.500C5 15.500 3 12 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2c0 3.500-2 7-9 12zM5 12h4l1.500-3 2.500 6 1.500-3h4.500"/>',
  double: '<path class="f" d="M5 21V9l2.500-5L10 9v12zM14 21V9l2.500-5L19 9v12z"/><path d="M5 21V9l2.500-5L10 9v12zM14 21V9l2.500-5L19 9v12zM5 17h5M14 17h5"/>',
  run: '<path d="M13 4.500 9 9l4 3-2 7M9 9 5.500 8.500M13 12l4 1.500M9.500 14 5 18M2 7h4M1 11h3M12 9l4 1 3-2"/><circle cx="16" cy="4" r="2"/>',
  revive: '<path class="f" d="M12 20.500C5 15.500 3 12 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2c0 3.500-2 7-9 12z"/><path d="M12 20.500C5 15.500 3 12 3 8.500A4.700 4.700 0 0 1 12 6.500a4.700 4.700 0 0 1 9 2c0 3.500-2 7-9 12zM12 9v7M8.500 12.500h7"/>',
  gun3: '<path class="f" d="M3 5h13v3H9l-1 3H5zM6 13h13v3h-7l-1 3H8z"/><path d="M3 5h13v3H9l-1 3H5V8H3zM8 13h13v3h-7l-1 3h-3v-3H8z"/>',
  eye: '<path class="f" d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><path d="M2 12c3-5 6.500-7 10-7s7 2 10 7c-3 5-6.500 7-10 7s-7-2-10-7z"/><circle cx="12" cy="12" r="3.200"/><path d="M12 7v1.500M12 15.500V17M7 12h1.500M15.500 12H17"/>',
  shield: '<path class="f" d="M12 2.500 20 5v6c0 5-3 8.500-8 10.500C7 19.500 4 16 4 11V5z"/><path d="M12 2.500 20 5v6c0 5-3 8.500-8 10.500C7 19.500 4 16 4 11V5z"/><circle cx="12" cy="11.500" r="1.400"/><path d="M12 8.500 10 5.800h4zM9.400 13l-3.300.2 1.700 2.900zM14.600 13l3.300.2-1.700 2.900z"/>',
  mag: '<path class="f" d="M8 3h8l1 18H9z"/><path d="M8 3h8l1 18H9zM8.500 8h7.800M8.600 12h7.900M8.800 16h7.900"/>',
  pack: '<path class="f" d="M5 9a7 7 0 0 1 14 0v12H5z"/><path d="M5 9a7 7 0 0 1 14 0v12H5zM9 2.500h6M8 14h8v7M8 14v7M5 11h14"/>',
  coin: '<circle class="f" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M16 8.500a5 5 0 1 0 0 7M6.500 10.700H13M6.500 13.300H13"/>',
  // --- Powerups ---
  munition: '<path class="f" d="M3 10h18v10H3z"/><path d="M3 10h18v10H3zM6 10V6l1.500-3L9 6v4M10.500 10V6L12 3l1.500 3v4M15 10V6l1.500-3L18 6v4M8 15h8"/>',
  doppelpunkte: '<path d="M3 8.500C3 6 4.500 5 6.500 5S10 6.200 10 8c0 3-7 6-7 10h7.500M13 9l8 9M21 9l-8 9" stroke-width="2"/>',
  kernschmelze: '<circle cx="12" cy="12" r="9.500"/><circle class="f d" cx="12" cy="12" r="1.800"/><path class="f" d="M12 9 9 3.800a9.500 9.500 0 0 1 6 0zM9.500 13.400 3.500 13.500a9.500 9.500 0 0 0 3 5.200zM14.500 13.400l6 .1a9.500 9.500 0 0 1-3 5.200z"/><path d="M12 9 9 3.800a9.500 9.500 0 0 1 6 0zM9.500 13.400 3.500 13.500a9.500 9.500 0 0 0 3 5.200zM14.500 13.400l6 .1a9.500 9.500 0 0 1-3 5.200z"/>',
  zimmermann: '<path class="f" d="M9 3h9l3 3v3H9z"/><path d="M9 3h8l4 4H9zM12 7l1 14h-3L9 7M3 12h5M3 17h5"/>',
  feuerverkauf: '<path class="f" d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-6.500C10.500 8 11.500 5.500 12 2z"/><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.500-6.500C10.500 8 11.500 5.500 12 2zM10 17l4-5"/>',
  todesmaschine: '<path class="f" d="M2 8h5v8H2z"/><path d="M2 8h5v8H2zM7 9h14M7 12h14M7 15h14M17 7.500v9M4 16v4h3M4 8V5h5"/>',
};
I.sofortkill = I.skull; I.blutgeld = I.coin; I.nadel = I.arrow;
// --- Gegenstände, 48er Raster ---
const T = {
  vest: '<path class="f" d="M12 6 19 4c2 5 8 5 10 0l7 2v10c2 2 3 4 3 6v20H9V22c0-2 1-4 3-6z"/><path d="M12 6 19 4c2 5 8 5 10 0l7 2v10c2 2 3 4 3 6v20H9V22c0-2 1-4 3-6zM16 20h16v8H16zM13 32h6v7h-6zM21 32h6v7h-6zM29 32h6v7h-6zM12 16h5M31 16h5"/>',
  vestlead: '<path class="f" d="M11 5 18 3c2 6 10 6 12 0l7 2v10l3 5v24H8V20l3-5z"/><path d="M11 5 18 3c2 6 10 6 12 0l7 2v10l3 5v24H8V20l3-5zM24 11v32M8 22h32M8 34h32"/><circle cx="13" cy="26" r="1"/><circle cx="35" cy="26" r="1"/><circle cx="13" cy="39" r="1"/><circle cx="35" cy="39" r="1"/>',
  helmhard: '<path class="f" d="M7 29C7 17 14 10 24 10s17 7 17 19z"/><path d="M7 29C7 17 14 10 24 10s17 7 17 19M4 29h40v4H4zM20 10.500 19 29M28 10.500 29 29M12 33c1 5 5 8 12 8s11-3 12-8"/>',
  helmmask: '<path class="f" d="M10 20C10 10 16 5 24 5s14 5 14 15c0 9-4 14-8 17H18c-4-3-8-8-8-17z"/><path d="M10 20C10 10 16 5 24 5s14 5 14 15c0 9-4 14-8 17H18c-4-3-8-8-8-17z"/><circle cx="17.500" cy="19" r="5"/><circle cx="30.500" cy="19" r="5"/><path d="M19 30h10v11H19zM19 34h10M19 38h10M10 16 4 14M38 16l6-2"/>',
  helmcombat: '<path class="f" d="M6 28C5 14 13 7 25 7c11 0 17 8 17 18l-6 3H20l-3 8-7-2z"/><path d="M6 28C5 14 13 7 25 7c11 0 17 8 17 18l-6 3H20l-3 8-7-2zM21 10h8v5h-8zM17 36c3 4 9 5 14 3M10 24h8"/>',
  helmfull: '<path class="f" d="M7 24C7 12 14 5 24 5s17 7 17 19v10l-7 9H14l-7-9z"/><path d="M7 24C7 12 14 5 24 5s17 7 17 19v10l-7 9H14l-7-9zM11 19h26v9H11zM19 33h10M19 37h10M7 24h4M37 24h4"/>',
  pack1: '<path class="f" d="M9 18h30v22H9z"/><path d="M9 18h30v22H9zM9 18c0-7 4-8 6-8h18c2 0 6 1 6 8M9 27h30M20 24h8v7h-8zM12 10C14 4 34 4 36 10"/>',
  pack2: '<path class="f" d="M10 16C10 8 16 6 24 6s14 2 14 10v27H10z"/><path d="M10 16C10 8 16 6 24 6s14 2 14 10v27H10zM15 28h18v15M15 28v15M10 20h28M20 6V3h8v3M6 26h4v13H6zM38 26h4v13h-4zM24 20v8"/>',
  pack3: '<path class="f" d="M12 12h24v31H12z"/><path d="M12 12h24v31H12zM9 4v40M39 4v40M9 8h30M10 6h28v6H10zM12 22h24M12 32h24M18 12v31M30 12v31"/>',
  verband: '<path class="f" d="M8 14h32v20H8z"/><path d="M8 14h32v20H8zM16 14v20M32 14v20M24 19v10M19 24h10"/>',
  jod: '<path class="f" d="M14 16h20v26H14z"/><path d="M14 16h20v26H14zM16 8h16v8H16zM14 23h20v12H14zM20 29h8M20 8v8M24 8v8M28 8v8"/>',
  spritze: '<path class="f" d="m14 28 12-12 7 7-12 12z"/><path d="m14 28 12-12 7 7-12 12zM8 41l9.500-9.500M29.500 19.500 38 11M34 7l8 8M18 24l4 4M22 20l4 4"/>',
  platten: '<path class="f" d="M12 8h24l4 6v26H8V14z"/><path d="M12 8h24l4 6v26H8V14zM13 13h22M13 35h22"/><circle cx="13" cy="24" r="1.500"/><circle cx="35" cy="24" r="1.500"/>',
  granate: '<path class="f" d="M13 26a11 11 0 0 1 22 0v4a11 11 0 0 1-22 0z"/><path d="M13 26a11 11 0 0 1 22 0v4a11 11 0 0 1-22 0zM19 16V9h10v7M29 9l8 3v9M13 28h22M24 16v25M18.500 17v22M29.500 17v22"/><circle cx="14" cy="10" r="4"/>',
  molotow: '<path class="f" d="M17 24c0-3 3-4 3-8h8c0 4 3 5 3 8v18H17z"/><path d="M17 24c0-3 3-4 3-8v-3h8v3c0 4 3 5 3 8v18H17zM17 29h14M17 37h14M24 13c-3-3 2-5 0-10 5 3 5 7 2 10"/>',
  haftmine: '<ellipse class="f" cx="24" cy="28" rx="17" ry="9"/><ellipse cx="24" cy="26" rx="17" ry="9"/><path d="M7 26v5c0 5 7 9 17 9s17-4 17-9v-5"/><ellipse cx="24" cy="25" rx="7" ry="3.500"/><path d="M24 21v-9M20 12h8"/>',
  signal: '<path class="f" d="M20 16h8v26h-8z"/><path d="M20 16h8v26h-8zM20 21h8M20 37h8M24 16V9M18 10l3 3M30 10l-3 3M24 5V3M14 6l2 2M34 6l-2 2"/>',
  zahn: '<path class="f" d="M16 8c4-2 6 1 8 1s4-3 8-1c4 3 2 10 0 15-2 6-4 17-8 17s-6-11-8-17c-2-5-4-12 0-15z"/><path d="M16 8c4-2 6 1 8 1s4-3 8-1c4 3 2 10 0 15-2 6-4 17-8 17s-6-11-8-17c-2-5-4-12 0-15zM20 14c-1 4 0 8 1 12"/>',
  dosi: '<path class="f" d="M18 6h12v36H18z"/><path d="M18 6h12v36H18zM30 10h4v14M21 12h6v14h-6zM21 16h3M21 19h4M21 22h3M18 32h12M22 37h4"/>',
  marke: '<path class="f" d="M15 18h18v22a3 3 0 0 1-3 3H18a3 3 0 0 1-3-3z"/><path d="M15 21a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6zM24 18V9M24 9c-6-6-10-4-14-3M24 9c6-6 10-4 14-3M19 27h10M19 31h10M19 35h6"/>',
  muenze: '<circle class="f" cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="12"/><path d="M24 17v14M20 20l4-3M20 31h8"/>',
  feder: '<path d="M24 24a3 3 0 1 1 3-3 6 6 0 1 1-6-6 9 9 0 1 1-9 9 12 12 0 1 1 12 12 16 16 0 0 0 16-16"/><path d="M40 20h3"/>',
  kern: '<path class="f" d="M15 15v18c0 3 4 5 9 5s9-2 9-5V15z"/><ellipse cx="24" cy="15" rx="9" ry="5"/><path d="M15 15v18c0 3 4 5 9 5s9-2 9-5V15M24 3v4M9 8l3 3M39 8l-3 3M6 24h4M38 24h4"/>',
  kabel: '<circle class="f" cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="16"/><circle cx="24" cy="24" r="12.500"/><circle cx="24" cy="24" r="9"/><path d="M38 32l5 9M12 13l-3-4M34 12.500l-4 4M14 34l4-4"/>',
  sicherung: '<path class="f" d="M14 14h20v20H14z"/><path d="M14 14h20v20H14zM17 8h14v6H17zM17 34h14v6H17zM21 4h6v4h-6zM21 40h6v4h-6zM24 14c-6 6 6 14 0 20"/>',
  werkzeug: '<path class="f" d="M6 18h36v22H6z"/><path d="M6 18h36v22H6zM17 18v-6h14v6M6 27h36M20 24h8v6h-8z"/>',
  flasche: '<path class="f" d="M16 22c0-3 4-4 4-8V6h8v8c0 4 4 5 4 8v20H16z"/><path d="M16 22c0-3 4-4 4-8V6h8v8c0 4 4 5 4 8v20H16zM20 10h8M16 26h16v10H16z"/>',
  ausweis: '<path class="f" d="M8 14h32v24H8z"/><path d="M8 14h32v24H8zM20 14v-4h8v4M12 20h10v13H12zM26 22h10M26 27h10M26 32h6"/><circle cx="17" cy="25" r="2.500"/>',
  platine: '<path class="f" d="M7 9h34v30H7z"/><path d="M7 9h34v30H7zM18 18h12v12H18zM21 18v-9M27 18v-5h7M21 30v9M27 30v4h8M18 21h-6v-6M18 27h-7M30 22h6M12 39v3M18 39v3M30 39v3M36 39v3"/>',
  geiger: '<path class="f" d="M9 16h30v26H9z"/><path d="M9 16h30v26H9zM14 16v-7h20v7M13 21h16v10H13zM15 29c3-5 9-5 12 0M21 29l3-5"/><circle cx="34" cy="25" r="2.500"/><circle cx="34" cy="35" r="2.500"/><path d="M13 36h12"/>',
  medizin: '<path class="f" d="M5 15h38v26H5z"/><path d="M5 15h38v26H5zM17 15V9h14v6M24 21v14M17 28h14"/>',
  gewebe: '<path class="f" d="M17 20h14v18c0 4-3 6-7 6s-7-2-7-6z"/><path d="M17 8v30c0 4 3 6 7 6s7-2 7-6V8M14 8h20M17 20h14M22 27c3-2 5 1 3 4s-5 2-5-1"/>',
  akte: '<path class="f" d="M10 6h20l8 8v28H10z"/><path d="M10 6h20l8 8v28H10zM30 6v8h8M16 20h16M16 25h16M16 30h10M20 40l14-8"/>',
  gold: '<path class="f" d="M10 18c3-2 4 0 6 0s3-2 6 0c2 3 0 8-1 12-1 3-2 6-5 6s-4-3-5-6c-1-4-3-9-1-12z"/><path d="M10 18c3-2 4 0 6 0s3-2 6 0c2 3 0 8-1 12-1 3-2 6-5 6s-4-3-5-6c-1-4-3-9-1-12zM27 12c3-2 4 0 6 0s3-2 6 0c2 3 0 8-1 12-1 3-2 6-5 6s-4-3-5-6c-1-4-3-9-1-12z"/>',
  lager: '<circle class="f" cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="7"/><circle cx="24" cy="12" r="3"/><circle cx="34.400" cy="18" r="3"/><circle cx="34.400" cy="30" r="3"/><circle cx="24" cy="36" r="3"/><circle cx="13.600" cy="30" r="3"/><circle cx="13.600" cy="18" r="3"/>',
  knoten: '<path class="f" d="M15 17c4-7 14-6 18 0 5 6 3 16-4 19-8 3-17 0-18-8 0-4 1-8 4-11z"/><path d="M15 17c4-7 14-6 18 0 5 6 3 16-4 19-8 3-17 0-18-8 0-4 1-8 4-11zM18 15 12 5M30 14l5-9M36 26l8 2M12 31l-7 6M25 37l2 8M18 22c4-2 8 3 12 0M17 29c4-2 7 3 12 1"/>',
  disk: '<path class="f" d="M9 6h30v36H9z"/><path d="M9 6h30v36H9z"/><circle cx="24" cy="21" r="11"/><circle cx="24" cy="21" r="3"/><path d="M15 37l8-10M31 37h4"/>',
  kat: '<path class="f" d="M14 12h20v24H14z"/><path d="M14 12h20v24H14zM18 12V5h12v7M18 36v7h12v-7M14 20h20M14 28h20M20.500 12v24M27.500 12v24"/>',
  isotop: '<path class="f" d="M14 12h20v30H14z"/><path d="M14 12h20v30H14zM17 6h14v6H17zM21 6V3h6v3M14 18h20M14 37h20"/><circle cx="24" cy="27.500" r="1.500"/><path d="M24 24.500 21.500 20.500h5zM21.500 29l-4.500 0 2.200 3.800zM26.500 29l4.500 0-2.200 3.800z"/>',
  herz: '<path class="f" d="M24 41C10 34 8 24 12 18c3-5 9-4 12 0 3-4 9-5 12 0 4 6 2 16-12 23z"/><path d="M24 41C10 34 8 24 12 18c3-5 9-4 12 0 3-4 9-5 12 0 4 6 2 16-12 23zM19 14V6h6v8M29 14l4-7 5 2-4 7M16 22c0 6 3 9 7 12M30 21c1 4 0 8-3 11"/>',
  box: '<path class="f" d="M8 14l16-8 16 8v20l-16 8-16-8z"/><path d="M8 14l16-8 16 8v20l-16 8-16-8zM8 14l16 8 16-8M24 22v20"/>',
};
const ITEM_ICON = { weste1: 'vest', weste2: 'vest', weste3: 'vest', weste4: 'vestlead', helm1: 'helmhard', helm2: 'helmmask', helm3: 'helmcombat', helm4: 'helmfull', ruck1: 'pack1', ruck2: 'pack2', ruck3: 'pack2', ruck4: 'pack3',
  tal_zahn: 'zahn', tal_dosimeter: 'dosi', tal_marke: 'marke', tal_muenze: 'muenze', tal_feder: 'feder', tal_kern: 'kern', messgeraet: 'geiger', medizin: 'medizin', schnaps: 'flasche', goldzahn: 'gold', praezision: 'lager', festplatte: 'disk', platin: 'kat' };
const KIND_ICON = { vest: 'vest', helmet: 'helmcombat', backpack: 'pack2', use: 'verband', talisman: 'marke' };
// --- Waffenumrisse je Klasse, 120x40, Lauf nach rechts ---
const W = {
  pistole: 'M34 10h48l2 3v6H62l-1 5H50l-4 14H33l5-20-4-3z',
  mp: 'M14 13h22l3-3h38l2 3h22v5H79v4H66l3 15h-8l-4-15h-6l-3 12h-9l3-12H22l-4 5h-4z',
  schrot: 'M4 16l26-5h54l30 1v5H92l-2 5H62l-1-3H46l-6 9h-9l2-8-25 9H4z',
  sturm: 'M4 13h22l4-3h26l2-4h12l1 4h16l2 3h26v4H94l-1 4H74l5 15-8 1-7-16h-8l-3 11h-8l2-11H26l-6 4H4z',
  lmg: 'M3 12h23l4-4h36l2-3h8v3h22l2 3h18v5h-18l-2 4h-8l6 14h-3l-8-14h-7l1 12H56l-2-12h-6l-3 11h-9l3-11H24l-5 4H3z',
  scharf: 'M2 16l22-3 5-2h12l2-5h26l2 5h16l31 1v3H86l-2 5H62l1 10h-7l-2-10h-8l-6 9h-8l2-9H22L6 28H2z',
  spezial: 'M4 15l24-4h20l2-4h40l3 3h16v8H92l-2 5H66l-2 10h-9l1-10h-8l-5 10h-9l3-10-26 7H4z',
  wunder: 'M3 13h20l5-4h22l3-5h14l3 5h34l6-3h6v16h-6l-6-3H74l-2 5H60l-2 11h-9l2-11h-6l-5 10h-9l3-10H18l-5 5H3z',
  nahkampf: 'M4 22h24l2-4h4v3c30-7 58-9 80-4-18 9-46 13-80 11v3h-4l-2-3H4z',
};
const wrap = (b, v, c) => `<svg class="ic ${c || ''}" viewBox="${v}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${b}</svg>`;
export const icon = (n, c) => wrap(I[n] || I.part, '0 0 24 24', c);
export const hasIcon = n => !!I[n];
export function itemSvg(d) {
  if (d.kind === 'weapon') return wrap(`<path class="wf" d="${W[d.cls] || W.sturm}"/>`, '0 0 120 40', 'wsil');
  return wrap(T[ITEM_ICON[d.id] || d.id] || T[KIND_ICON[d.kind]] || T.box, '0 0 48 48', 'itm');
}
// Waffenbild vom WAFFEN-Bereich; fehlt es, erscheint der Umriss. Fehlende werden gemerkt (nur 1 Anfrage).
const missing = new Set(); let iconPath = id => `./assets/weapons/icons/${id}.webp`;
export const setWeaponIconPath = fn => { iconPath = fn; };
let picHas = () => false, picUrl = null;                      // Bilder für alle übrigen Gegenstände: setPicSource(hat, url)
export const setPicSource = (has, url) => { picHas = has; picUrl = url; };
export function itemPic(d) {
  if (d.kind !== 'weapon' && picUrl && picHas(d.id) && !missing.has(d.id)) return `<span class="wpic ipic" data-w="${d.id}"><img src="${picUrl(d.id)}" alt="" draggable="false">${itemSvg(d)}</span>`;
  if (d.kind !== 'weapon' || missing.has(d.id)) return itemSvg(d);
  return `<span class="wpic" data-w="${d.id}"><img src="${iconPath(d.id)}" alt="" draggable="false">${itemSvg(d)}</span>`;
}
document.addEventListener('error', e => {
  const s = e.target?.parentNode; if (e.target?.tagName !== 'IMG' || !s?.dataset?.w) return;
  missing.add(s.dataset.w); s.classList.add('no'); e.target.remove();
}, true);
document.addEventListener('load', e => { const s = e.target?.parentNode; if (e.target?.tagName === 'IMG' && s?.dataset?.w) s.classList.add('ok'); }, true);

// --- Ärmelabzeichen: SVG für die Auswahl und Canvas für die 3D-Figur ---
const B = {
  atom: 'M32 27 23 11.500a24 24 0 0 1 18 0zM27.500 34.500l-18 .2a24 24 0 0 0 9 15.500zM36.500 34.500l18 .2a24 24 0 0 1-9 15.500zM32 28.500a3.500 3.500 0 1 0 .01 0z',
  winkel: 'M12 40 32 28l20 12v7L32 35 12 47zM12 28l20-12 20 12v7L32 23 12 35z',
  kreuz: 'M25 12h14v13h13v14H39v13H25V39H12V25h13z',
  stern: 'M32 9l6.500 15.500 16.500 1.300-12.600 10.800 4 16.200L32 44l-14.400 8.800 4-16.200L9 25.800l16.500-1.300z',
  kranich: 'M10 22c10 0 16 4 20 9 1-9 6-16 22-19-6 5-9 9-10 14l8 1-9 4c-1 8-6 13-13 14l3 8h-4l-4-9c-7-3-11-10-13-22z',
  wolf: 'M12 10l9 8h22l9-8-1 18-5 6-4 14-10 8-10-8-4-14-5-6zM22 29l7 4-1-4zM42 29l-7 4 1-4zM28 45h8l-4 4z',
  zahn: 'M28 8h8l1.500 6 5 2 5.500-3 5.500 5.500-3 5.500 2 5 6 1.500v3l-6 1.500-2 5 3 5.500-5.500 5.500-5.500-3-5 2-1.500 6h-8l-1.500-6-5-2-5.500 3-5.500-5.500 3-5.500-2-5-6-1.500v-3l6-1.500 2-5-3-5.500 5.500-5.500 5.500 3 5-2zM32 23a9 9 0 1 0 .01 0z',
};
export const badgeSvg = (b, c) => `<svg class="ic bdg ${c || ''}" viewBox="0 0 64 64"><path fill="${b.color || '#c9b98a'}" fill-rule="evenodd" d="${B[b.id] || 'M14 30h36v4H14z'}"/></svg>`;
export function badgeCanvas(b, px = 128) {
  const c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d'); g.scale(px / 64, px / 64);
  if (!B[b.id]) return c;
  g.fillStyle = '#20231f'; g.beginPath(); g.roundRect ? g.roundRect(2, 2, 60, 60, 7) : g.rect(2, 2, 60, 60); g.fill();
  g.strokeStyle = b.color; g.globalAlpha = .7; g.lineWidth = 1.5; g.setLineDash([2.500, 1.500]); g.strokeRect(5, 5, 54, 54); g.globalAlpha = 1; g.setLineDash([]);
  g.fillStyle = b.color; g.fill(new Path2D(B[b.id]), 'evenodd'); return c;
}
