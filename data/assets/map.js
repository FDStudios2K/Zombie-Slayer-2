// Assets der Karte (Pfade relativ zur Seite). Austausch: docs/MAP.md
export default {
  maps: {
    akw: {
      data: () => import('../maps/akw.js'),
      geo: './assets/maps/akw.bin', meta: './assets/maps/akw.json',
      lightmaps: { off: './assets/maps/akw_off.webp', on: './assets/maps/akw_on.webp' },
      decals: './assets/tex/decals.webp', scans: './assets/maps/scans.glb',
    },
  },
  // Texturschichten: Reihenfolge = Schichtindex im Array. <name>_c.webp (Farbe) und <name>_n.webp (Normal XY, Rauheit)
  layers: ['epoxid', 'beton', 'betonwand', 'wandputz', 'fliesen', 'linoleum', 'riffel', 'gitter', 'asphalt', 'erde', 'schotter', 'metall', 'rost', 'rostlack', 'edelstahl', 'pult', 'holz', 'stoff', 'schutt', 'schilder'],
  layerPath: './assets/tex/',
};
