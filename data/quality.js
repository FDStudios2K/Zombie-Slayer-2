// tex: level = Kantenlänge der Bodentexturen, detail = Feinzeichnung aus der Nähe, parallax = echte Tiefe in Fugen und Rissen (Faktor), aniso = Schärfe bei schrägem Blick
// scans = fotorealistische Requisiten (nur am PC geladen). film = Tiefenzeichnung, Kontrast und kräftigere Farben in der Endbearbeitung (0..1); crowd.texPc = Figurentexturen am PC (Bosse doppelt)
// pixelRatio/maxPixels = gerechnete Auflösung, outRatio/outPixels = Leinwand; ist die Leinwand größer, rechnet post.js kantenscharf hoch. desktop = Abweichungen am PC
// water = Beckenwasser mit Wellensimulation, Lichtbrechung und Lichtnetzen (water.js), sonst einfache Oberfläche
// Qualitätsstufen als reine Daten. Neue Stufe = neuer Eintrag. GFX, crowd.js (CHAR) und session.js (GAME) lesen von hier.
export const QUALITY = {
  low: {
    id: 'low', name: 'Niedrig', targetFps: 60,
    pixelRatio: 1.25, maxPixels: 0.75e6, outRatio: 2, outPixels: 1.6e6, minScale: 0.6, dynamicRes: true, desktop: { maxPixels: 1.0e6, outPixels: 2.1e6 }, levelLamps: 3,
    tex: { level: 512, lightmap: 1024, aniso: 4, detail: false, parallax: 0 },   // Auflösung (Bildschirm-Pixel gedeckelt)
    aa: 'fxaa', msaa: 0,
    shadow: { flash: 512, radius: 1.6, every: 1, lamps: 0, lampSize: 0 },  // nur Taschenlampe
    lights: { points: 3, fx: 1, spots: 0 },                                // konstante Anzahl, siehe lights.js
    volume: { scale: 0.25, steps: 5, shadow: false, lights: 3, fog: 0.8 }, // Bodennebel + Lichtkegel
    ao: null, bloom: { levels: 4, strength: 0.75 },
    reflection: { mode: 'spec', scale: 0, lights: 0 },                     // nur Glanzlichter
    tiltShift: 0, chroma: 0.6, grain: 0.35, sharpen: 0.6,
    particles: { scale: 0.45, fxRes: 0.5, smoke: 220, fire: 60, flame: 60, sprite: 420, lights: 3 },
    decals: { max: 140, contact: 48 }, shells: 40, gibs: 24, corpses: 10,
    weather: { rain: 700, splash: 120, dust: 60, ripples: false },
    crowd: { lod0: 7, lod1: 14, maxAlive: 24, normalMaps: false },
  },
  mid: {
    id: 'mid', name: 'Mittel', targetFps: 60,
    pixelRatio: 3.0, maxPixels: 2.0e6, outRatio: 3, outPixels: 3.2e6, minScale: 0.58, dynamicRes: true, desktop: { maxPixels: 2.1e6, outPixels: 3.7e6, water: true }, levelLamps: 5,
    tex: { level: 1024, lightmap: 2048, aniso: 8, detail: true, parallax: 0 },
    aa: 'fxaa', msaa: 0,
    shadow: { flash: 1024, radius: 2.2, every: 1, lamps: 0, lampSize: 0 },
    lights: { points: 4, fx: 2, spots: 1 },
    volume: { scale: 0.25, steps: 10, shadow: true, lights: 5, fog: 1 },
    ao: { scale: 0.5, samples: 7, radius: 0.55, strength: 1.1 }, bloom: { levels: 5, strength: 0.85 },
    reflection: { mode: 'lights', scale: 0, lights: 5 },                   // Leuchtquellen analytisch gespiegelt
    tiltShift: 0, chroma: 0.7, grain: 0.35, sharpen: 0.8,
    particles: { scale: 0.75, fxRes: 0.6, smoke: 420, fire: 120, flame: 110, sprite: 900, lights: 5 },
    decals: { max: 320, contact: 72 }, shells: 80, gibs: 48, corpses: 18,
    weather: { rain: 1700, splash: 320, dust: 140, ripples: true },
    crowd: { lod0: 15, lod1: 24, maxAlive: 24, normalMaps: true },
  },
  high: {
    id: 'high', name: 'Hoch', scans: true, water: true, targetFps: 60,
    pixelRatio: 2.0, maxPixels: 3.7e6, outRatio: 2, outPixels: 8.3e6, minScale: 0.55, dynamicRes: true, levelLamps: 8,
    tex: { level: 1024, lightmap: 2048, aniso: 16, detail: true, parallax: 1 },
    aa: 'msaa', msaa: 4,
    shadow: { flash: 2048, radius: 3.0, every: 1, lamps: 2, lampSize: 1024 }, // bei nur 16 Texturplätzen: 1 Lampe
    lights: { points: 7, fx: 3, spots: 1 },
    volume: { scale: 0.5, steps: 24, shadow: true, lights: 8, fog: 1 },
    ao: { scale: 0.75, samples: 16, radius: 0.7, strength: 1.25 }, bloom: { levels: 6, strength: 0.9 },
    reflection: { mode: 'planar', scale: 0.5, lights: 8 },                 // echte Spiegelung + Leuchtquellen
    tiltShift: 0, chroma: 0.6, grain: 0.32, film: 1, sharpen: 0.8,
    particles: { scale: 1, fxRes: 1, smoke: 900, fire: 260, flame: 220, sprite: 2200, lights: 8 },
    decals: { max: 700, contact: 140 }, shells: 200, gibs: 110, corpses: 36,
    weather: { rain: 4200, splash: 900, dust: 360, ripples: true },
    crowd: { lod0: 14, lod1: 28, maxAlive: 36, normalMaps: true, texPc: 2048 },
  },
  ultra: {
    id: 'ultra', name: 'Ultra', scans: true, water: true, targetFps: 60,
    pixelRatio: 2.0, maxPixels: 8.3e6, outRatio: 2, outPixels: 8.3e6, minScale: 0.55, dynamicRes: true, levelLamps: 8,
    tex: { level: 1024, lightmap: 2048, aniso: 16, detail: true, parallax: 1 },
    aa: 'msaa', msaa: 4,
    shadow: { flash: 4096, radius: 4.0, every: 1, lamps: 3, lampSize: 2048 }, // bei nur 16 Texturplätzen: 1 Lampe
    lights: { points: 9, fx: 4, spots: 2 },
    volume: { scale: 0.5, steps: 28, shadow: true, lights: 8, fog: 1 },
    ao: { scale: 0.75, samples: 16, radius: 0.7, strength: 1.25 }, bloom: { levels: 6, strength: 0.9 },
    reflection: { mode: 'planar', scale: 0.6, lights: 8 },                 // echte Spiegelung + Leuchtquellen
    tiltShift: 0, chroma: 0.6, grain: 0.22, film: 1, sharpen: 0.85,
    particles: { scale: 1, fxRes: 1, smoke: 1300, fire: 340, flame: 280, sprite: 3000, lights: 8 },
    decals: { max: 1200, contact: 160 }, shells: 320, gibs: 160, corpses: 60,
    weather: { rain: 6000, splash: 1300, dust: 600, ripples: true },
    crowd: { lod0: 20, lod1: 40, maxAlive: 36, normalMaps: true, texPc: 2048 },
  },
};
export const QUALITY_ORDER = ['low', 'mid', 'high', 'ultra'];

// Automatische Erkennung: erste passende Regel über den GPU-Namen gewinnt, danach Messlauf (gfx.js autoDetect)
export const GPU_RULES = [
  [/swiftshader|llvmpipe|software|basic render/i, 'low'],
  [/rtx [2-9]0[6-9]\d|rtx a?\d{4}|radeon rx (6[7-9]|7[7-9]|9)\d\d|apple m\d+ (pro|max|ultra)/i, 'ultra'],
  [/rtx|geforce|quadro|radeon|arc|iris|apple m\d/i, 'high'],             // schwächere Karten stuft der Messlauf zurück
  [/uhd graphics 7/i, 'mid'],
  [/intel|mali-g[1-6]\d\b|adreno.*[1-5]\d\d|powervr/i, 'low'],
  [/adreno.*[67]\d\d|mali-g[7-9]\d|apple/i, 'mid'],
];
// Messlauf: ms je Bild (1280x720-Äquivalent) oberhalb -> eine Stufe tiefer, unterhalb -> eine Stufe höher (nur PC)
export const BENCH = { frames: 8, downMs: 13, upMs: 3.2 };
export default QUALITY;
