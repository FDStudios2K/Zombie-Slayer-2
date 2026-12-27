// Qualitätsstufen als reine Daten. Neue Stufe = neuer Eintrag. GFX, crowd.js (CHAR) und session.js (GAME) lesen von hier.
export const QUALITY = {
  low: {
    id: 'low', name: 'Niedrig', targetFps: 60,
    pixelRatio: 1.0, maxPixels: 0.62e6, minScale: 0.6, dynamicRes: true,   // Auflösung (Bildschirm-Pixel gedeckelt)
    aa: 'fxaa', msaa: 0,
    shadow: { flash: 512, radius: 1.6, every: 1, lamps: 0, lampSize: 0 },  // nur Taschenlampe
    lights: { points: 3, fx: 1, spots: 0 },                                // konstante Anzahl, siehe lights.js
    volume: { scale: 0.25, steps: 5, shadow: false, lights: 3, fog: 0.8 }, // Bodennebel + Lichtkegel
    ao: null, bloom: { levels: 4, strength: 0.75 },
    reflection: { mode: 'spec', scale: 0, lights: 0 },                     // nur Glanzlichter
    tiltShift: 0, chroma: 0.6, grain: 0.7, sharpen: 0,
    particles: { scale: 0.45, fxRes: 0.5, smoke: 220, fire: 60, flame: 60, sprite: 420, lights: 3 },
    decals: { max: 140, contact: 48 }, shells: 40, gibs: 24, corpses: 10,
    weather: { rain: 700, splash: 120, dust: 60, ripples: false },
    crowd: { lod0: 7, lod1: 14, maxAlive: 24, normalMaps: false },
  },
  mid: {
    id: 'mid', name: 'Mittel', targetFps: 60,
    pixelRatio: 2.0, maxPixels: 1.15e6, minScale: 0.6, dynamicRes: true,
    aa: 'fxaa', msaa: 0,
    shadow: { flash: 1024, radius: 2.2, every: 1, lamps: 0, lampSize: 0 },
    lights: { points: 4, fx: 2, spots: 1 },
    volume: { scale: 0.25, steps: 10, shadow: true, lights: 5, fog: 1 },
    ao: { scale: 0.5, samples: 6, radius: 0.55, strength: 1.0 }, bloom: { levels: 5, strength: 0.85 },
    reflection: { mode: 'lights', scale: 0, lights: 5 },                   // Leuchtquellen analytisch gespiegelt
    tiltShift: 0, chroma: 1, grain: 0.85, sharpen: 0.15,
    particles: { scale: 0.75, fxRes: 0.6, smoke: 420, fire: 120, flame: 110, sprite: 900, lights: 5 },
    decals: { max: 320, contact: 72 }, shells: 80, gibs: 48, corpses: 18,
    weather: { rain: 1700, splash: 320, dust: 140, ripples: true },
    crowd: { lod0: 9, lod1: 18, maxAlive: 24, normalMaps: true },
  },
  high: {
    id: 'high', name: 'Hoch', targetFps: 60,
    pixelRatio: 2.0, maxPixels: 3.7e6, minScale: 0.55, dynamicRes: true,
    aa: 'msaa', msaa: 4,
    shadow: { flash: 2048, radius: 3.0, every: 1, lamps: 2, lampSize: 1024 }, // bei nur 16 Texturplätzen: 1 Lampe
    lights: { points: 7, fx: 3, spots: 1 },
    volume: { scale: 0.333, steps: 22, shadow: true, lights: 8, fog: 1 },
    ao: { scale: 0.5, samples: 14, radius: 0.7, strength: 1.15 }, bloom: { levels: 6, strength: 0.9 },
    reflection: { mode: 'planar', scale: 0.5, lights: 8 },                 // echte Spiegelung + Leuchtquellen
    tiltShift: 0.55, chroma: 1, grain: 1, sharpen: 0,
    particles: { scale: 1, fxRes: 1, smoke: 900, fire: 260, flame: 220, sprite: 2200, lights: 8 },
    decals: { max: 700, contact: 140 }, shells: 200, gibs: 110, corpses: 36,
    weather: { rain: 4200, splash: 900, dust: 360, ripples: true },
    crowd: { lod0: 14, lod1: 28, maxAlive: 36, normalMaps: true },
  },
};
export const QUALITY_ORDER = ['low', 'mid', 'high'];

// Automatische Erkennung: erste passende Regel über den GPU-Namen gewinnt, danach Messlauf (gfx.js autoDetect)
export const GPU_RULES = [
  [/swiftshader|llvmpipe|software|basic render/i, 'low'],
  [/rtx|radeon rx|radeon pro|geforce gtx (9[78]0|1\d{3})|arc.*a[57]\d\d|apple m\d/i, 'high'],
  [/geforce|radeon|iris|uhd graphics 7|arc/i, 'mid'],
  [/intel|mali-g[1-6]\d\b|adreno.*[1-5]\d\d|powervr/i, 'low'],
  [/adreno.*[67]\d\d|mali-g[7-9]\d|apple/i, 'mid'],
];
// Messlauf: ms je Bild (1280x720-Äquivalent) oberhalb -> eine Stufe tiefer, unterhalb -> eine Stufe höher (nur PC)
export const BENCH = { frames: 8, downMs: 13, upMs: 3.5 };
export default QUALITY;
