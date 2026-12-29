// Karte laden und darstellen. Mit gebackenen Assets (tools/map_build.py) oder als Boxen direkt aus den Kartendaten.
import { fetchBin } from '../core/bin.js';
import * as THREE from '../../vendor/three.module.js';
import { mapSolids, mapSegments, mapSpawns, mapStations, mapZones, mapQuestSpots, mapExtracts, makeZoneAt, makeMaterialAt, openDoorLogic, wallPieces, createCollision } from '../game/collision.js';
import { createNav } from '../game/nav.js';
import { levelUniforms, levelMaterial, waterMaterial, MAX_LAMPS } from './levelmat.js';

// Anteil je Lampentyp, der in Lightmap/Sonde steckt (Rest = echtes Licht, flackert). Gleich in tools/map_build.py.
export const BAKED = { flicker: .6, fire: .7, headlight: .5 };
const PLANKS = 5, POS_S = 512, UV_S = 16;
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

// ---------------------------------------------------------------- Geometrie-Sammler für den Fallback (gleiche Attribute wie das gebackene Format)
class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.l = []; this.f = []; this.t = []; this.i = []; }
  quad(P, n, uv, layer, tint, flag) {
    const b = this.p.length / 3; for (let k = 0; k < 4; k++) { this.p.push(...P[k]); this.n.push(...n); this.uv.push(...uv[k]); this.l.push(layer); this.f.push(flag / 127); this.t.push(...tint); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  box(cx, cy, cz, w, h, d, yaw = 0, { layer = 1, tint = [.5, .5, .5, 0], flag = 3, tile = 2 } = {}) {
    const c = Math.cos(yaw), s = Math.sin(yaw), W = w / 2, H = h / 2, D = d / 2;
    const F = [[[0, 0, 1], [-W, -H, D], [W, -H, D], [W, H, D], [-W, H, D], w, h], [[0, 0, -1], [W, -H, -D], [-W, -H, -D], [-W, H, -D], [W, H, -D], w, h], [[1, 0, 0], [W, -H, D], [W, -H, -D], [W, H, -D], [W, H, D], d, h], [[-1, 0, 0], [-W, -H, -D], [-W, -H, D], [-W, H, D], [-W, H, -D], d, h], [[0, 1, 0], [-W, H, D], [W, H, D], [W, H, -D], [-W, H, -D], w, d]];
    const R = v => [cx + v[0] * c + v[2] * s, cy + v[1], cz - v[0] * s + v[2] * c];
    for (const [n, a, b, e, g, u, v] of F) this.quad([a, b, e, g].map(R), [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c], [[0, 0], [u / tile, 0], [u / tile, v / tile], [0, v / tile]], layer, tint, flag);
  }
  floor(r, y, o = {}) { const t = o.tile || 2; this.quad([[r[0], y, r[3]], [r[2], y, r[3]], [r[2], y, r[1]], [r[0], y, r[1]]], [0, 1, 0], [[r[0] / t, -r[3] / t], [r[2] / t, -r[3] / t], [r[2] / t, -r[1] / t], [r[0] / t, -r[1] / t]], o.layer || 0, o.tint || [.5, .5, .5, 0], o.flag ?? 3); }
  build() {
    const g = new THREE.BufferGeometry(), A = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)), v = this.p.length / 3;
    A('position', this.p, 3); A('normal', this.n, 3); A('aUv', this.uv, 2); A('aLayer', this.l, 1); A('aFlag', this.f, 1); A('aTint', this.t, 4); A('aux0', new Array(v * 4).fill(0), 4); A('aux1', new Array(v * 4).fill(0), 4);
    g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}

// ---------------------------------------------------------------- Laden
// Eine gemeinsame Leinwand, Bilder nacheinander: iOS begrenzt den Speicher aller Leinwände zusammen
let CV = null, CX = null;
const loadImg = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
async function loadImageData(url, size) {                        // url oder schon laufendes loadImg()
  const img = await (typeof url === 'string' ? loadImg(url) : url);
  const w = size || img.naturalWidth, h = size || img.naturalHeight; if (!CV) { CV = document.createElement('canvas'); CX = CV.getContext('2d', { willReadFrequently: true }); }
  if (CV.width !== w || CV.height !== h) { CV.width = w; CV.height = h; } else CX.clearRect(0, 0, w, h);
  CX.imageSmoothingQuality = 'high'; CX.drawImage(img, 0, 0, w, h); return CX.getImageData(0, 0, w, h);
}
const freeCanvas = () => { if (CV) { CV.width = CV.height = 1; CV = CX = null; } };
function arrayTex(data, w, h, n, { srgb = false, format = THREE.RGBAFormat, repeat = true, mip = true, aniso = 4 } = {}) {
  const t = new THREE.DataArrayTexture(data, w, h, n); t.format = format; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = aniso; t.unpackAlignment = 1; t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t;   // CPU-Kopie freigeben
}
/** Farbe+Rauheit je Schicht, dazu Normal (RG) oder mit Höhe (RGBA, für Parallaxe). _n.webp ist ein 2x2-Graubild: Normal X | Normal Y / Rauheit | Höhe */
async function loadLayers(A, size, { height = false, aniso = 8, detail = false } = {}) {
  const n = A.layers.length, P = size * size, nc = height ? 4 : 2, C = new Uint8Array(P * 4 * n), N = new Uint8Array(P * nc * n), avg = [], S2 = size * 2, get = e => A.layers.map(l => { const p = loadImg(A.layerPath + l + e); p.catch(() => {}); return p; }), nI = get('_n.webp'), cI = get('_c.webp');
  for (let k = 0; k < n; k++) {
    const r = (await loadImageData(nI[k], S2)).data, R = (x, y) => (y * S2 + x) * 4;
    for (let y = 0, i = 0, o = k * P * 4 + 3, q = k * P * nc; y < size; y++) { let a = R(0, y), b = R(size, y), c = R(0, y + size), d = R(size, y + size); for (let x = 0; x < size; x++, i++, a += 4, b += 4, c += 4, d += 4, o += 4, q += nc) { N[q] = r[a]; N[q + 1] = r[b]; C[o] = r[c]; if (height) { N[q + 2] = r[d]; N[q + 3] = 255; } } }
  }
  // Feinzeichnung: eigene kleine Schichten (Normal X, Normal Y, Helligkeit/Mittel * .5). Ein Zugriff statt zwei und nur 512 px: die großen Schichten so dicht gekachelt kosteten auf dem PC 6 ms je Bild
  const DS = Math.min(512, size), f = size / DS, D = detail ? new Uint8Array(DS * DS * 4 * DETAIL_L.length) : null, SR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
  for (let k = 0; k < n; k++) {
    const c = (await loadImageData(cI[k], size)).data; nI[k] = cI[k] = null; let o = k * P * 4, m = 0;
    for (let i = 0; i < c.length; i += 4, o += 4) { C[o] = c[i]; C[o + 1] = c[i + 1]; C[o + 2] = c[i + 2]; if (!(i & 60)) m += .2126 * (c[i] / 255) ** 2.2 + .7152 * (c[i + 1] / 255) ** 2.2 + .0722 * (c[i + 2] / 255) ** 2.2; }
    avg[k] = m / (P / 16); const di = D ? DETAIL_L.indexOf(A.layers[k]) : -1; if (di < 0) continue;
    for (let y = 0, q = di * DS * DS * 4; y < DS; y++) for (let x = 0; x < DS; x++, q += 4) {
      let l = 0, u = 0, v = 0; for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) { const p = (y * f + j) * size + x * f + i, a = p * 4, b = (k * P + p) * nc; l += .2126 * SR[c[a]] + .7152 * SR[c[a + 1]] + .0722 * SR[c[a + 2]]; u += N[b]; v += N[b + 1]; }
      const w = 1 / (f * f); D[q] = u * w; D[q + 1] = v * w; D[q + 2] = Math.min(255, l * w / avg[k] * 127.5); D[q + 3] = 255;
    }
  }
  return { avg, det: D && arrayTex(D, DS, DS, DETAIL_L.length, { aniso: 4 }), alb: arrayTex(C, size, size, n, { srgb: true, aniso }), nrm: arrayTex(N, size, size, n, { format: height ? THREE.RGBAFormat : THREE.RGFormat, aniso }) };
}
// Feinzeichnung aus der Nähe: [Schicht, Wiederholung je Kachel, Stärke Farbe, Stärke Relief, Parallaxentiefe in m]
const DETAIL = { epoxid: ['beton', 5.3, .55, .5, .014], beton: ['beton', 4.7, .7, .55, .018], betonwand: ['beton', 4.3, .8, .7, .022], wandputz: ['wandputz', 4.6, .6, .6, .02], fliesen: ['beton', 3.7, .3, .15, .01], linoleum: ['beton', 5.1, .45, .4, .01], riffel: ['rost', 2.3, .4, .2, .006], gitter: ['rost', 2.1, .3, .15, 0],
  asphalt: ['asphalt', 4.3, .7, .7, .02], erde: ['erde', 3.9, .7, .7, .05], schotter: ['schotter', 2.9, .4, .4, .06], metall: ['rost', 2.7, .35, .3, 0], rost: ['rost', 3.3, .6, .5, .006], rostlack: ['rost', 2.9, .5, .4, .005], edelstahl: ['metall', 3.1, .3, .15, 0], holz: ['holz', 2.7, .4, .3, .008], schutt: ['schutt', 3.1, .5, .5, .06], pult: ['metall', 2, 0, 0, 0], stoff: ['stoff', 3, .3, .4, 0], schilder: ['metall', 2, 0, 0, 0] };
const DETAIL_L = [...new Set(Object.values(DETAIL).filter(d => d[2] + d[3] > 0).map(d => d[0]))];
// akw.bin auspacken: gzip, je Block getrennte Byteebenen mit Differenzen (siehe squeeze in tools/map_pack.py)
async function unsqueeze(buf, meta) {
  const raw = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), out = new Uint8Array(meta.bytes); let q = 0;
  const pl = (o, n, s) => { for (let k = 0; k < s; k++) { let v = 0, p = o + k; for (let i = 0; i < n; i++, p += s) { v = (v + raw[q++]) & 255; out[p] = v; } } };
  const chunk = c => { let o = c.vo; for (const s of [8, 4, 4, 4, 4, 4]) { pl(o, c.vc, s); o += c.vc * s; } pl(c.io, c.ic, c.i32 ? 4 : 2); };
  meta.chunks.forEach(chunk); for (const k in meta.models) meta.models[k].forEach(chunk); const p = meta.probe; pl(p.off, p.nx * p.nz * 2, 3); if (q !== raw.length) throw new Error('akw.bin passt nicht zu akw.json'); return out.buffer;
}
async function loadBaked(M, lmSize) {
  const [meta, bin] = await Promise.all([fetch(M.meta).then(r => r.json()), fetchBin(M.geo)]), buf = meta.z ? await unsqueeze(bin, meta) : bin;
  if (buf.byteLength < meta.bytes) throw new Error('akw.bin unvollständig');
  const P = meta.lm.pages, S = Math.min(lmSize, meta.lm.size), D = new Uint8Array(S * S * 4 * P * 2);
  const put = async (url, base) => { for (let p = 0; p < P; p++) { const im = await loadImageData(url.replace('.webp', (P > 1 ? '_' + p : '') + '.webp'), S); D.set(im.data, (base + p) * S * S * 4); } };
  await Promise.all([put(M.lightmaps.off, 0), put(M.lightmaps.on, P)]);
  return { meta, buf, lm: arrayTex(D, S, S, P * 2, { repeat: false, mip: false, aniso: 1 }) };
}
function bakedGeo(buf, c) {
  const g = new THREE.BufferGeometry(), n = c.vc; let o = c.vo; const I = THREE.InterleavedBufferAttribute, IB = THREE.InterleavedBuffer;
  const p = new IB(new Int16Array(buf, o, n * 4), 4); o += n * 8; const nn = new IB(new Int8Array(buf, o, n * 4), 4); o += n * 4;
  g.setAttribute('position', new I(p, 3, 0)); g.setAttribute('aLayer', new I(p, 1, 3)); g.setAttribute('normal', new I(nn, 3, 0, true)); g.setAttribute('aFlag', new I(nn, 1, 3, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(new Int16Array(buf, o, n * 2), 2, true)); o += n * 4;
  for (const k of ['aTint', 'aux0', 'aux1']) { g.setAttribute(k, new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 4; }
  g.setIndex(new THREE.BufferAttribute(c.i32 ? new Uint32Array(buf, c.io, c.ic) : new Uint16Array(buf, c.io, c.ic), 1));
  const b = c.bbox; g.boundingBox = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]).multiplyScalar(POS_S), new THREE.Vector3(b[3], b[4], b[5]).multiplyScalar(POS_S)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
}

// ---------------------------------------------------------------- Level
export async function createLevel(G, mapId = 'akw', opts = {}) {
  const A = opts.assets || (await import('../../data/assets/map.js')).default, M = A.maps[mapId], map = opts.map || (await M.data()).default;
  let PERK = {}; try { PERK = (await import('../../data/perks.js')).PERKS || {}; } catch { /* optional */ }
  const Q = G.quality || {}, qid = Q.id || 'high', QT = Q.tex || {}, hasH = !!QT.parallax || !(typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches), U = levelUniforms(), root = new THREE.Group(); root.name = 'level';
  // Notbremse für Geräte mit wenig Speicher: bricht das Laden zweimal hintereinander ab (Seite vom System beendet), kommen kleinere Texturen
  let lean = 1; const mem = v => { try { if (v === undefined) return +localStorage.getItem('zs2.ladeversuch') || 0; if (v) localStorage.setItem('zs2.ladeversuch', v); else localStorage.removeItem('zs2.ladeversuch'); } catch { /* gesperrt */ } return 0; };
  if (!hasH) { const n = mem(); if (n >= 2) lean = 2; mem(n + 1); setTimeout(() => { if (lean === 1) mem(0); }, 20000); }
  const texSize = opts.texSize || (QT.level || 1024) / lean, lmSize = opts.lmSize || (QT.lightmap || 2048) / lean;
  let baked = null, tex = null, scans = null;
  await Promise.all([
    (async () => { if (opts.fallback) return; try { baked = await loadBaked(M, lmSize); } catch (e) { console.warn('[level] keine gebackene Karte, nutze Boxen:', e.message || e); } })(),
    (async () => { if (opts.noTex) return; try { tex = await loadLayers(A, texSize, { height: hasH, aniso: QT.aniso || 8, detail: QT.detail || hasH }); } catch (e) { console.warn('[level] Texturen fehlen:', e.message || e.type || e); } })(),
    (async () => { if (!Q.scans || !hasH || !M.scans || !map.scans || opts.noTex) return; try { const { readMeshes } = await import('./charload.js'); scans = await readMeshes(M.scans, { uProbe: U.uProbe, uProbeBox: U.uProbeR, uProbeK: { value: 1 }, uFill: { value: new THREE.Color(.006, .008, .011) } }, QT.aniso); } catch (e) { console.warn('[level] Requisiten fehlen:', e.message || e); } })(),
  ]);
  freeCanvas();
  const L = A.layers, LI = n => Math.max(0, L.indexOf(n));
  // Ersatzfarben + Parameter je Schicht: Farbe(sRGB), Rauheit, Metall, Normalstärke
  const LP = { epoxid: [0x5d6f62, .5, 0, 1], beton: [0x6a6862, .85, 0, 1], wandputz: [0x7a776c, .85, 0, 1], fliesen: [0x8d9088, .4, 0, 1], linoleum: [0x5a5a50, .6, 0, .8], riffel: [0x55585a, .45, .8, 1], gitter: [0x3a3b3c, .5, .8, 1.2], asphalt: [0x2e2f31, .8, 0, 1], erde: [0x37301f, .95, 0, 1], schotter: [0x4a4742, .9, 0, 1], metall: [0x6d7072, .5, .15, 1], rost: [0x5e3a22, .85, .1, 1], edelstahl: [0x8c9296, .35, .9, .7], pult: [0x57605c, .5, .1, 1], holz: [0x5d4a33, .85, 0, 1], stoff: [0x45463c, .95, 0, 1], betonwand: [0x6f6d66, .85, 0, 1], rostlack: [0x6a665c, .7, .1, 1], schutt: [0x5a5751, .9, 0, 1.2], schilder: [0xb8b8b0, .45, 0, .5] };
  L.forEach((n, i) => { const p = LP[n] || LP.beton; _c.setHex(p[0]); U.uLayerCol.value[i].set(_c.r, _c.g, _c.b, p[1]); U.uLayerPar.value[i].set(p[2], p[3], 2, tex ? tex.avg[i] : .15); const d = DETAIL[n] || DETAIL.beton; U.uLayerDet.value[i].set(DETAIL_L.indexOf(d[0]), d[1], d[2], d[3]); U.uLayerPom.value[i] = d[4]; });
  if (tex) { U.uAlb.value = tex.alb; U.uNrm.value = tex.nrm; U.uDet.value = tex.det; }
  if (baked) { U.uLM.value = baked.lm; U.uLMRange.value = baked.meta.lm.range; }
  const pages = baked ? baked.meta.lm.pages : 1, lamps = Q.levelLamps || 5, base = { tex: !!tex, pages, lamps };
  const mStatic = levelMaterial(U, { ...base, baked: !!baked, macro: qid !== 'low', detail: !!(tex && tex.det && QT.detail), pom: hasH && !!QT.parallax, uvScale: baked ? UV_S : 1 }), mModel = levelMaterial(U, { ...base, uvScale: baked ? UV_S : 1 }), mSimple = levelMaterial(U, base);
  const mats = [mStatic, mModel, mSimple];

  const level = {
    map, id: map.id, root, U, baked: !!baked, power: 0, solids: mapSolids(map), segments: mapSegments(map), segmentsVersion: 0, bounds: map.bounds, doors: {}, barricades: {},
    stations: mapStations(map), extracts: mapExtracts(map), questSpots: mapQuestSpots(map), spawns: mapSpawns(map), zones: mapZones(map), traps: map.stations.filter(s => s.type === 'trap'),
    playerSpawn: new THREE.Vector3(map.playerSpawn.x, 0, map.playerSpawn.z), playerYaw: map.playerSpawn.yaw, zoneAt: makeZoneAt(map), materialAt: makeMaterialAt(map), lights: [], probe: null, col: null, nav: null,
    isDoorOpen: id => !!level.doors[id]?.open, reactor: { pos: { x: 3, y: 0, z: -24 } },
  };
  const add = (g, m, { cast = true, recv = true, scale = 1, parent = root, name = '' } = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; o.scale.setScalar(scale); o.name = name; parent.add(o); return o; };

  // ------------------------------------------------------------ feste Geometrie
  if (baked && scans) placeScans(map, scans, baked, add);
  if (baked) {
    let mDecal = null;
    for (const c of baked.meta.chunks) {
      const g = bakedGeo(baked.buf, c); let m = mStatic;
      if (c.mat === 'decal') { if (!mDecal) { mDecal = levelMaterial(U, { ...base, baked: true, decal: true, uvScale: UV_S }); mats.push(mDecal); U.uDecal.value = await new THREE.TextureLoader().loadAsync(M.decals); const t = U.uDecal.value; t.flipY = false; t.anisotropy = QT.aniso || 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; } m = mDecal; }
      const o = add(g, m, { scale: 1 / POS_S, name: c.name, cast: c.mat !== 'decal' }); o.matrixAutoUpdate = false; o.updateMatrix(); if (c.mat === 'decal') o.renderOrder = 1;
    }
  } else buildFallback(map, add, mSimple, LI);

  // ------------------------------------------------------------ Modelle (Türen, Stationen): aus akw.bin oder Boxen
  const models = baked ? baked.meta.models : {};
  function model(name, mat) {                                    // -> {group, parts:{name:Object3D}}
    const def = models[name]; if (!def) return null; const group = new THREE.Group(), parts = {};
    for (const p of def) { const piv = new THREE.Group(); piv.position.set(p.pivot[0], p.pivot[1], p.pivot[2]); const o = add(bakedGeo(baked.buf, p), mat, { scale: 1 / POS_S, parent: piv }); o.name = p.part; group.add(piv); parts[p.part] = piv; }
    return { group, parts };
  }
  const boxPart = (list, mat) => { const g = new Geo(); for (const b of list) g.box(...b); return add(g.build(), mat, { parent: new THREE.Group() }).parent; };

  // Türen
  const doorAnim = [];
  for (const d of map.doors) {
    const yaw = d.axis === 'x' ? 0 : Math.PI / 2, st = level.doors[d.id] = { ...d, open: false, t: 0 };
    let md = model('door_' + d.id, mModel);
    if (!md) {
      const T = { layer: LI('metall'), tint: d.kind === 'schott' ? [.42, .43, .36, 0] : d.kind === 'roll' ? [.4, .42, .45, 0] : [.36, .42, .38, 0] }, group = new THREE.Group(), parts = {};
      if (d.kind === 'doppel') { for (const s of [-1, 1]) { const p = boxPart([[-s * d.w / 4, d.h / 2, 0, d.w / 2 - .02, d.h, .09, 0, T]], mSimple); p.position.x = s * d.w / 2; group.add(p); parts[s < 0 ? 'leafL' : 'leafR'] = p; } }
      else { const p = boxPart([[0, d.h / 2, 0, d.w, d.h, .12, 0, T], [0, d.h * .55, 0, d.w * .92, .12, .18, 0, T]], mSimple); group.add(p); parts.leaf = p; }
      md = { group, parts };
    }
    md.group.position.set(d.x, 0, d.z); md.group.rotation.y = yaw; root.add(md.group); st.parts = md.parts; st.obj = md.group;
  }
  function poseDoor(d) {
    const t = d.t, e = t * t * (3 - 2 * t), P = d.parts;
    if (P.leafL) { P.leafL.rotation.y = -e * 1.75; P.leafR.rotation.y = e * 1.75; }
    else if (d.kind === 'roll') { P.leaf.scale.y = 1 - e * .93; P.leaf.position.y = d.h * e * .93; }
    else P.leaf.position.x = -e * d.w * .97;
  }

  // Barrikaden: alle Bretter in einem InstancedMesh
  const nW = map.windows.length, plankGeo = (() => { const g = new Geo(); g.box(0, 0, 0, 1, .19, .045, 0, { layer: LI('holz'), tint: [.62, .56, .48, 0], tile: 1.1 }); return g.build(); })();
  const planks = new THREE.InstancedMesh(plankGeo, mSimple, nW * PLANKS); planks.castShadow = planks.receiveShadow = true; planks.frustumCulled = false; root.add(planks);
  const pk = Array.from({ length: nW * PLANKS }, () => ({ t: 1, target: 1, vx: 0, vz: 0, spin: 0 })); let pkBusy = true;
  function posePlank(i) {
    const w = map.windows[(i / PLANKS) | 0], k = i % PLANKS, p = pk[i], r = Math.sin(i * 12.9) * .5 + Math.sin(i * 4.1) * .5, dx = Math.sin(w.yaw), dz = Math.cos(w.yaw), f = 1 - p.t;
    _p.set(w.x + dx * .27 + p.vx * f * 1.6, w.sill + .16 + (w.h - w.sill - .3) * k / (PLANKS - 1) - f * f * 1.6, w.z + dz * .27 + p.vz * f * 1.6); _p.y = Math.max(.04, _p.y);
    _e.set(f * p.spin, w.yaw, r * .13 + f * p.spin * .7, 'YXZ'); _q.setFromEuler(_e); const s = p.target === 1 || f < .98 ? 1 : 0; _s.set((w.w + .34) * s, s, s); planks.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  const winIx = {}; map.windows.forEach((w, i) => { winIx[w.id] = i; level.barricades[w.id] = PLANKS; }); for (let i = 0; i < pk.length; i++) posePlank(i);

  // Stationen
  const ST = {}, COL = { power: 0xffb020, box: 0x6fd0ff, pap: 0x7fc4ff, trap: 0xffa030, install: 0xffc860, startup: 0x58e08a, valve: 0xffc860, craft: 0x5fb8ff, radio: 0x66e08c, tunnelgate: 0xffa030, wallbuy: 0xbfe4ff, perk: 0xffffff };
  for (const s of level.stations) {
    if (s.type === 'door') continue;
    const glow = { value: new THREE.Vector4(0, 0, 0, 0) }, mat = levelMaterial(U, { ...base, glow, uvScale: models['st_' + s.id] ? UV_S : 1 }); mats.push(mat);
    let md = model('st_' + s.id, mat);
    if (!md) {
      const [w, d, h] = s.solid || (s.type === 'wallbuy' ? [1.3, .06, .7] : [.5, .2, .5]), y0 = s.solid ? 0 : 1, T = { layer: LI('metall'), tint: [.34, .36, .38, 0] }, E = { layer: LI('metall'), tint: [.5, .5, .5, 0], flag: 4 }, parts = {}, group = new THREE.Group();
      const body = boxPart([[0, y0 + h / 2, 0, w, h, d, 0, T], [0, y0 + h * .78, d / 2 + .015, w * .8, Math.min(.3, h * .3), .03, 0, E]], mat); group.add(body); parts.body = body;
      if (s.type === 'box') { const l = boxPart([[0, .04, d / 2, w, .08, d, 0, T]], mat); l.position.set(0, h, -d / 2); group.add(l); parts.lid = l; }
      md = { group, parts };
    }
    md.group.position.set(s.x, 0, s.z); md.group.rotation.y = s.yaw; root.add(md.group);
    const col = new THREE.Color(s.type === 'perk' && PERK[s.perk] ? PERK[s.perk].color : COL[s.type] || 0xffffff); if (s.type === 'perk') col.offsetHSL(0, .12, .05);
    s.object = md.group; ST[s.id] = { s, md, glow, col, state: 'off', cur: 0, target: 0, open: 0, openT: 0, spin: 0, blink: 0 };
  }
  // Zustand -> [Leuchten, Klappe/Hebel, Drehung, Blinken]
  const STATES = { off: [0, 0, 0, 0], on: [1, 0, 0, 0], ready: [1, 0, 0, 0], here: [1, 0, 0, 0], idle: [.25, 0, 0, 0], empty: [.35, 0, 0, 1], highlight: [1.4, 0, 0, 1], next: [1.6, 0, 0, 2], active: [1.8, 1, 1, 0], working: [2, 1, 3, 0], cooldown: [.15, .5, 0, 0], used: [.3, 1, 0, 0], bought: [.8, 0, 0, 0], open: [1.8, 1, 0, 0], closed: [1, 0, 0, 0], done: [1, 1, 0, 0], installed: [1, 1, 0, 0], taken: [.2, 1, 0, 0], hidden: [0, 0, 0, 0], gone: [0, 0, 0, 0] };
  const ALWAYS = { wallbuy: 'on', valve: 'idle', install: 'empty', radio: 'idle', craft: 'idle', box: 'closed' };

  // ------------------------------------------------------------ Lichter
  const zoneRect = (x, z) => { const id = level.zoneAt(x, z), Z = map.zones.find(q => q.id === id); if (!Z) return [-99, -99, 99, 99]; let b = null; for (const r of Z.rects) if (x >= r[0] - .1 && z >= r[1] - .1 && x <= r[2] + .1 && z <= r[3] + .1) { b = r; break; } b = b || Z.rects[0]; return [b[0], b[1], b[2], b[3]]; };
  map.lights.forEach((l, i) => {
    const o = { id: l.id, type: l.type, pos: new THREE.Vector3(l.x, l.y, l.z), color: new THREE.Color(l.color), full: l.intensity, base: l.intensity, intensity: l.intensity, range: l.range, needsPower: l.when === 'on', when: l.when, tube: l.tube || null, seed: i * 7.13, level: 1, baked: 0, mast: !!l.mast, rect: zoneRect(l.x, l.z) };
    if (l.dir) { o.dir = new THREE.Vector3(...l.dir).normalize(); o.angle = l.angle; } if (l.size) o.size = l.size;
    o.baked = BAKED[l.type] ?? 1; level.lights.push(o);
  });

  // ------------------------------------------------------------ Bodensonde: Helligkeit/Farbe über xz
  const pr = baked && baked.meta.probe ? { nx: baked.meta.probe.nx, nz: baked.meta.probe.nz } : { nx: 88, nz: 72 }, pn = pr.nx * pr.nz, pOff = new Float32Array(pn * 3), pOn = new Float32Array(pn * 3), pTex = new Uint16Array(pn * 4), half = THREE.DataUtils.toHalfFloat, B = map.bounds;
  level.col = createCollision(level);
  if (baked && baked.meta.probe) { const D = new Uint8Array(baked.buf, baked.meta.probe.off, pn * 6), R = baked.meta.lm.range; for (let i = 0; i < pn * 3; i++) { const a = D[i] / 255, b = D[pn * 3 + i] / 255; pOff[i] = a * a * a * R; pOn[i] = b * b * b * R; } }
  else for (let j = 0; j < pr.nz; j++) for (let i = 0; i < pr.nx; i++) {
    const x = B.x0 + (i + .5) * (B.x1 - B.x0) / pr.nx, z = B.z0 + (j + .5) * (B.z1 - B.z0) / pr.nz, k = (j * pr.nx + i) * 3, zn = map.zones.find(q => q.id === level.zoneAt(x, z)), out = !zn || !zn.indoor, amb = out ? [.035, .045, .062] : [.014, .016, .019];
    let sky = 0; if (!out) for (const s of map.skylights || []) { const q = Math.max(Math.abs(x - s[0]) - s[2] / 2, Math.abs(z - s[1]) - s[3] / 2, 0); sky += Math.exp(-q * 1.4) * .5; } for (let c = 0; c < 3; c++) pOff[k + c] = pOn[k + c] = amb[c] + Math.min(1, sky) * [.05, .068, .1][c];
    for (const l of level.lights) { const dx = l.pos.x - x, dz = l.pos.z - z, d2 = dx * dx + dz * dz; if (d2 > l.range * l.range * 1.4) continue; if (d2 > 1 && l.type !== 'pool' && !level.col.los(l.pos.x + (dx > 0 ? -.4 : .4) * Math.min(1, Math.abs(dx)), l.pos.z + (dz > 0 ? -.4 : .4) * Math.min(1, Math.abs(dz)), x, z, 2.7)) continue;
      const h = l.pos.y - .3; let e = l.full * l.baked / (d2 + h * h + .5) / Math.PI * (.35 + .65 * Math.abs(h) / Math.sqrt(d2 + h * h)) * Math.max(0, 1 - d2 / (l.range * l.range * 1.4)); if (l.dir) { const q = -(dx * l.dir.x + dz * l.dir.z) / Math.sqrt(d2 + .01); e *= Math.max(0, (q - .8) * 5); }
      const c = l.color; if (!l.needsPower) { pOff[k] += c.r * e; pOff[k + 1] += c.g * e; pOff[k + 2] += c.b * e; } const w = l.when === 'off' ? 0 : l.type === 'emergency' ? .4 : 1; pOn[k] += c.r * e * w; pOn[k + 1] += c.g * e * w; pOn[k + 2] += c.b * e * w; }
  }
  const probeTex = new THREE.DataTexture(pTex, pr.nx, pr.nz, THREE.RGBAFormat, THREE.HalfFloatType); probeTex.minFilter = probeTex.magFilter = THREE.LinearFilter;
  const probeOut = new Uint8Array(pn); for (let i = 0; i < pn; i++) { const x = B.x0 + (i % pr.nx + .5) * (B.x1 - B.x0) / pr.nx, z = B.z0 + (((i / pr.nx) | 0) + .5) * (B.z1 - B.z0) / pr.nz, q = map.zones.find(k => k.id === level.zoneAt(x, z)); probeOut[i] = !q || !q.indoor ? 1 : 0; }
  function mixProbe(p) { for (let i = 0; i < pn; i++) { const a = i * 3, b = i * 4; pTex[b] = half(pOff[a] + (pOn[a] - pOff[a]) * p); pTex[b + 1] = half(pOff[a + 1] + (pOn[a + 1] - pOff[a + 1]) * p); pTex[b + 2] = half(pOff[a + 2] + (pOn[a + 2] - pOff[a + 2]) * p); pTex[b + 3] = half(probeOut[i]); } probeTex.needsUpdate = true; }
  mixProbe(0);
  level.probe = { tex: probeTex, min: new THREE.Vector2(B.x0, B.z0), size: new THREE.Vector2(B.x1 - B.x0, B.z1 - B.z0), setPower: mixProbe,
    /** CPU-Abfrage: Helligkeit an x,z in out (Color) */
    sample(x, z, out) { const i = Math.max(0, Math.min(pr.nx - 1, Math.floor((x - B.x0) / (B.x1 - B.x0) * pr.nx))), j = Math.max(0, Math.min(pr.nz - 1, Math.floor((z - B.z0) / (B.z1 - B.z0) * pr.nz))), a = (j * pr.nx + i) * 3, p = level.power; return out.setRGB(pOff[a] + (pOn[a] - pOff[a]) * p, pOff[a + 1] + (pOn[a + 1] - pOff[a + 1]) * p, pOff[a + 2] + (pOn[a + 2] - pOff[a + 2]) * p); } };
  U.uProbe.value = probeTex; U.uProbeR.value.set(B.x0, B.z0, B.x1 - B.x0, B.z1 - B.z0);

  // ------------------------------------------------------------ Wasser
  const mWater = waterMaterial(U), wasser = [];
  for (const p of map.pools || []) { const r = p.rect, g = new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1]); g.rotateX(-Math.PI / 2); g.translate((r[0] + r[2]) / 2, p.water, (r[1] + r[3]) / 2); const o = add(g, mWater, { cast: false, recv: false, name: 'wasser' }); o.renderOrder = 2; U.uWaterY.value = p.water; wasser.push(o); if (wasser.length < 3) U.uPools.value[wasser.length - 1].fromArray(r); }
  if (wasser.length) level.water = { pools: map.pools.slice(0, 2), U, /** true: water.js zeichnet die Oberfläche */ setFull(v) { for (const o of wasser) o.visible = !v; U.uFull.value = v ? 1 : 0; } };

  // ------------------------------------------------------------ Gras (instanziert, Wind im Vertexshader)
  const mGrass = levelMaterial(U, { ...base, wind: true, double: true, nocut: true }); mats.push(mGrass); buildTapes(map, mGrass, add, LI); buildGrass(map, level, mGrass, root, LI, qid === 'low' ? .4 : qid === 'mid' ? .7 : 1);

  // ------------------------------------------------------------ API
  let target = 0, flickT = 0, lampT = 0, emergency = 1; const lampPos = new THREE.Vector3(level.playerSpawn.x, 0, level.playerSpawn.z), order = level.lights.map((_, i) => i), score = new Float32Array(level.lights.length);
  level.setPower = v => { v = +v; if (v > target) flickT = 1.5; target = v; for (const id in ST) refresh(ST[id]); };
  level.openDoor = id => { if (!openDoorLogic(level, id)) return false; doorAnim.push(level.doors[id]); return true; };
  level.setBarricade = (id, n) => { const w = winIx[id]; if (w === undefined) return; level.barricades[id] = n; const y = map.windows[w].yaw; for (let k = 0; k < PLANKS; k++) { const p = pk[w * PLANKS + [2, 0, 4, 1, 3][k]], t = k < n ? 1 : 0; if (p.target !== t) { p.target = t; if (!t) { const a = Math.sin(k * 3.3 + w) * .7; p.vx = Math.sin(y + a); p.vz = Math.cos(y + a); p.spin = 3 + k; } } } pkBusy = true; };
  function refresh(e) {
    const needs = e.s.type === 'perk' ? (PERK[e.s.perk]?.power ?? true) : e.s.type === 'pap' || e.s.power, S = STATES[e.state] || STATES.off;
    const k = e.state === 'off' && !needs && ALWAYS[e.s.type] ? STATES[ALWAYS[e.s.type]] : e.state === 'off' && target > .5 && needs ? STATES.on : S;
    e.target = needs && target < .5 ? 0 : k[0]; e.openT = k[1]; e.spin = k[2]; e.blink = k[3]; const hide = e.state === 'hidden' || e.state === 'gone'; for (const n in e.md.parts) e.md.parts[n].visible = !hide || n === 'base'; if (e.md.parts.part) e.md.parts.part.visible = e.state === 'installed' || e.state === 'done';
  }
  level.setStation = (id, state) => { const e = ST[id]; if (!e) return; e.state = typeof state === 'object' && state ? state.state || (state.on ? 'on' : 'off') : state === true ? 'on' : state === false ? 'off' : state; refresh(e); };
  for (const id in ST) refresh(ST[id]);
  /** Waffenmodelle an die Wandhalter hängen: level.attachWeapons(id => Object3D) */
  level.attachWeapons = fn => { for (const id in ST) { const e = ST[id]; if (e.s.type !== 'wallbuy' || e.weapon) continue; let o = null; try { o = fn(e.s.weapon); } catch { /* fehlt */ } if (!o) continue; o.position.set(-(o.userData.len || .7) * .3, 1.42, .1); o.rotation.y = Math.PI / 2; o.scale.setScalar(1.25); e.md.group.add(o); e.weapon = o; } };
  level.setCutaway = (p, c) => { if (!p) { U.uCutP.value.w = 0; return; } U.uCutP.value.set(p.x, p.y || 0, p.z, 1); if (c) U.uCutC.value.copy(c); lampPos.set(p.x, 0, p.z); };
  level.setRain = v => { U.uRain.value = v; };
  level.setWet = v => { U.uWet.value = v; };
  level.setPoolGlow = v => { U.uPoolGlow.value = v; };      // Reaktor läuft: 2..3

  function pickLamps() {
    const n = level.lights.length; for (let i = 0; i < n; i++) { const l = level.lights[i], dx = l.pos.x - lampPos.x, dz = l.pos.z - 3 - lampPos.z; score[i] = l.level * l.full < .5 ? 1e9 : (dx * dx + dz * dz) / (1 + l.full * .02); }
    order.sort((a, b) => score[a] - score[b]);
  }
  function writeLamps() { for (let k = 0; k < MAX_LAMPS; k++) { const l = level.lights[order[k]], c = U.uLampC.value[k]; if (!l || score[order[k]] > 700) { c.set(0, 0, 0, 0); continue; } const q = l.full * l.level * (l.type === 'pool' ? .15 : 1); U.uLampP.value[k].set(l.pos.x, l.pos.y, l.pos.z, l.tube ? .22 : .06); c.set(l.color.r * q, l.color.g * q, l.color.b * q, 1); U.uLampB.value[k].set(l.rect[0] - .1, l.rect[1] - .1, l.rect[2] + .1, l.rect[3] + .1); } }

  const fires = []; let t = 0, probeP = 0;
  level.update = dt => {
    t += dt; U.uTime.value = t % 1000;
    // Strom: beim Einschalten flackern
    if (level.power !== target || flickT > 0) { flickT = Math.max(0, flickT - dt); const s = Math.sign(target - level.power); level.power = s ? Math.max(0, Math.min(1, level.power + s * dt / (target ? 1.4 : .25))) : target; if ((s > 0 && level.power > target) || (s < 0 && level.power < target)) level.power = target; }
    U.uPower.value = level.power; U.uFlick.value = flickT > 0 ? (Math.sin(t * 47) + Math.sin(t * 31.7) > -.2 ? 1 : .25) : 1;
    const pv = level.power * U.uFlick.value; if (Math.abs(pv - probeP) > .03 || (pv === 0 && probeP !== 0) || (pv === 1 && probeP !== 1)) { probeP = pv; mixProbe(pv); }
    emergency = 1 - level.power * .6;
    for (let i = 0; i < level.lights.length; i++) {
      const l = level.lights[i]; let k = 1;
      if (l.type === 'fire') k = .8 + .14 * Math.sin(t * 9.1 + l.seed) + .12 * Math.sin(t * 17.3 + l.seed * 2) + .08 * Math.sin(t * 31 + l.seed);
      else if (l.type === 'flicker') { const q = Math.sin(t * 1.3 + l.seed) + Math.sin(t * 2.9 + l.seed * 3); k = q > 1.1 ? (Math.sin(t * 53 + l.seed) > 0 ? 1 : .12) : q < -1.6 ? .05 : 1; }
      else if (l.type === 'emergency') k = emergency; else if (l.type === 'pool') k = U.uPoolGlow.value * (.95 + .05 * Math.sin(t * 1.3)); else if (l.type === 'headlight') k = Math.sin(t * .9 + 2) > .96 ? (Math.sin(t * 40) > 0 ? .3 : 1) : 1;
      if (l.needsPower) k *= pv; else if (l.when === 'off') k *= 1 - pv; l.level = k; l.intensity = l.full * k * (1 - l.baked);
    }
    lampT -= dt; if (lampT <= 0) { lampT = .3; pickLamps(); } writeLamps();
    for (let i = doorAnim.length - 1; i >= 0; i--) { const d = doorAnim[i]; d.t = Math.min(1, d.t + dt / (d.kind === 'doppel' ? .7 : 1.3)); poseDoor(d); if (d.t >= 1) doorAnim.splice(i, 1); }
    if (pkBusy) { pkBusy = false; for (let i = 0; i < pk.length; i++) { const p = pk[i]; if (p.t !== p.target) { p.t = p.target ? Math.min(1, p.t + dt * 4) : Math.max(0, p.t - dt * 1.5); posePlank(i); pkBusy = true; } } planks.instanceMatrix.needsUpdate = true; }
    for (const id in ST) {
      const e = ST[id]; e.cur += (e.target - e.cur) * Math.min(1, dt * 5); const b = e.blink ? .55 + .45 * Math.sin(t * (e.blink > 1 ? 9 : 3)) : 1; e.glow.value.set(e.col.r, e.col.g, e.col.b, e.cur * b * (e.s.type === 'pap' ? .9 + .1 * Math.sin(t * 6) : 1) * 1.6);
      e.open += (e.openT - e.open) * Math.min(1, dt * 6); const P = e.md.parts; if (P.lid) P.lid.rotation.x = -e.open * 1.75; if (P.lever) P.lever.rotation.x = (e.s.type === 'power' ? target : e.open) * 1.9 - .95; if (P.wheel) P.wheel.rotation.z = e.open * 9; if (P.ring) P.ring.rotation.z += dt * (e.target > 0 ? .5 + e.spin * 4 : 0);
    }
    if (G.fx && G.fx.fire && !fires.length) for (const l of level.lights) if (l.type === 'fire') fires.push(G.fx.fire(new THREE.Vector3(l.pos.x, .92, l.pos.z), .55, Infinity) || {});
  };
  level.materials = mats; level.stationObj = id => ST[id]?.md.group || null;
  level.setLite = v => { U.uLite.value = v; };            // Spiegelbild: ohne Parallaxe und Nahstruktur
  level.setQuality = q => { const t = q.tex || {}; for (const m of mats) m.userData.setDetail?.(!!(tex && tex.det && t.detail), hasH && !!t.parallax); };
  level.dispose = () => { for (const f of fires) f.stop && f.stop(); root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); mats.forEach(m => m.dispose()); mWater.dispose(); probeTex.dispose(); if (scans) scans.dispose(); if (tex) { tex.alb.dispose(); tex.nrm.dispose(); if (tex.det) tex.det.dispose(); } if (baked) baked.lm.dispose(); root.removeFromParent(); };
  createNav(level, level.col);
  if (G.scene) G.scene.add(root); if (G.weaponMesh) level.attachWeapons(id => G.weaponMesh(id, 0));
  if (baked) baked.buf = null; level.update(0); return level;
}

// ---------------------------------------------------------------- Fotorealistische Requisiten: gebackene Fassung ausschneiden, Modelle je 16-m-Feld zu einem Mesh zusammenfassen
function placeScans(map, scans, baked, add) {
  const cells = new Map(), cuts = [], tint = new THREE.Color();
  const put = (n, x, z, r, o = {}) => {
    const g = scans.geo[n]; if (!g) { console.warn('[level] Requisite unbekannt:', n); return; } const s = o.s || 1, k = Math.floor(x / 16) + '_' + Math.floor(z / 16), y = o.lie ? (o.y || 0) + g.half * s : o.y || 0;
    _e.set(o.lie ? Math.PI / 2 : 0, r, 0, 'YXZ'); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e), _s.set(s * (o.sx || 1), s, s)); if (o.lie) _m.multiply(new THREE.Matrix4().makeTranslation(0, -g.mid, 0));
    if (!cells.has(k)) cells.set(k, { p: [], n: [], u: [], c: [], i: [] }); const C = cells.get(k), b = C.p.length / 3, N = new THREE.Matrix3().getNormalMatrix(_m), c = tint.setScalar(o.c || .52 + .16 * Math.abs(Math.sin(x * 7.3 + z * 3.1)));
    for (let i = 0; i < g.pos.count; i++) { _p.fromBufferAttribute(g.pos, i).applyMatrix4(_m); C.p.push(_p.x, _p.y, _p.z); _p.fromBufferAttribute(g.nrm, i).applyMatrix3(N).normalize(); C.n.push(_p.x, _p.y, _p.z); C.u.push(g.uv.getX(i), g.uv.getY(i)); const q = _m.elements[13] < .1 ? .62 + .38 * Math.min(1, C.p[C.p.length - 2] * 3) : 1; C.c.push(c.r * q, c.g * q, c.b * q); }
    for (let i = 0; i < g.idx.count; i++) C.i.push(b + g.idx.getX(i));
  };
  for (const p of map.props) {
    const w = map.scans.swap[p.v && map.scans.swap[p.k + ':' + p.v] ? p.k + ':' + p.v : p.k]; if (!w) continue; const r = p.r || 0, c = Math.cos(r), s = Math.sin(r); if (w.cut) cuts.push({ x: p.x, z: p.z, c, s, b: w.cut });
    for (const [n, x, z, a, o] of w.put[Math.floor(Math.abs(Math.sin(p.x * 12.7 + p.z * 5.3)) * 97) % w.put.length]) put(n, p.x + x * c + z * s, p.z - x * s + z * c, r + a, o);
  }
  for (const [n, x, z, a, o] of map.scans.add) put(n, x, z, a, o);
  for (const C of cells.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(C.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(C.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(C.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C.c, 3)); g.setIndex(C.i); add(g, scans.mat, { name: 'scans' }); }
  // Dreiecke der alten Fassung zusammenklappen
  for (const c of baked.meta.chunks) {
    if (c.mat === 'decal') continue; const b = c.bbox, near = cuts.filter(k => k.x > b[0] - 2 && k.x < b[3] + 2 && k.z > b[2] - 2 && k.z < b[5] + 2); if (!near.length) continue;
    const P = new Int16Array(baked.buf, c.vo, c.vc * 4), I = c.i32 ? new Uint32Array(baked.buf, c.io, c.ic) : new Uint16Array(baked.buf, c.io, c.ic), hit = new Int16Array(c.vc);
    for (let i = 0; i < c.vc; i++) { const x = P[i * 4] / POS_S, y = P[i * 4 + 1] / POS_S, z = P[i * 4 + 2] / POS_S; for (let k = 0; k < near.length; k++) { const q = near[k], B = q.b, dx = x - q.x, dz = z - q.z, lx = dx * q.c - dz * q.s, lz = dx * q.s + dz * q.c; if (lx > B[0] && lx < B[3] && y > B[1] - .02 && y < B[4] && lz > B[2] && lz < B[5]) { hit[i] = k + 1; break; } } }
    for (let i = 0; i < c.ic; i += 3) { const h = hit[I[i]]; if (!h || hit[I[i + 1]] !== h || hit[I[i + 2]] !== h) continue; if (Math.max(P[I[i] * 4 + 1], P[I[i + 1] * 4 + 1], P[I[i + 2] * 4 + 1]) / POS_S < .012) continue; I[i + 1] = I[i + 2] = I[i]; }
  }
}

// ---------------------------------------------------------------- Fallback aus Daten: ein Mesh je 20-m-Kachel
const WALL_LAYER = { halle: 'wandputz', flur: 'wandputz', fliesen: 'fliesen', beton: 'beton', aussen: 'beton', zaun: 'metall' }, MAT_LAYER = { metal: 'metall', concrete: 'beton', wood: 'holz', dirt: 'erde', tile: 'fliesen' };
function buildFallback(map, add, mat, LI) {
  const tiles = new Map(), at = (x, z) => { const k = Math.floor(x / 20) + '_' + Math.floor(z / 20); if (!tiles.has(k)) tiles.set(k, new Geo()); return tiles.get(k); };
  const G0 = new Geo(), b = map.bounds; G0.floor([b.x0 - 14, b.z0 - 14, b.x1 + 14, b.z1 + 14], -.03, { layer: LI('erde'), tint: [.4, .4, .4, .5] }); let y = 0;
  const holes = map.pools || []; for (const f of map.floors) { y += .0015; let R = [f.rect]; for (const h of holes) { const n = []; for (const r of R) { const q = h.rect; if (q[0] >= r[2] || q[2] <= r[0] || q[1] >= r[3] || q[3] <= r[1]) { n.push(r); continue; } if (q[1] > r[1]) n.push([r[0], r[1], r[2], q[1]]); if (q[3] < r[3]) n.push([r[0], q[3], r[2], r[3]]); const z0 = Math.max(r[1], q[1]), z1 = Math.min(r[3], q[3]); if (q[0] > r[0]) n.push([r[0], z0, q[0], z1]); if (q[2] < r[2]) n.push([q[2], z0, r[2], z1]); } R = n; } for (const r of R) G0.floor(r, y, { layer: LI(f.mat), tint: [.5, .5, .5, f.wet || 0] }); }
  for (const h of holes) { const r = h.rect, cx = (r[0] + r[2]) / 2, cz = (r[1] + r[3]) / 2, w = r[2] - r[0], d = r[3] - r[1], T = { layer: LI('edelstahl') }; G0.floor(r, -h.depth, T); G0.box(cx, -h.depth / 2, r[1] - .1, w, h.depth, .2, 0, T); G0.box(r[0] - .1, -h.depth / 2, cz, .2, h.depth, d, 0, T); G0.box(r[2] + .1, -h.depth / 2, cz, .2, h.depth, d, 0, T); for (const [x, z, a, e] of [[cx, r[1], w, .05], [cx, r[3], w, .05], [r[0], cz, .05, d], [r[2], cz, .05, d]]) for (const q of [.55, 1.1]) G0.box(x, q, z, a, .05, e, 0, { layer: LI('metall'), tint: [.8, .62, .1, 0] }); for (let x = r[0] + 1; x < r[2]; x += 1.3) for (let z = r[1] + 1; z < r[3]; z += 1.3) G0.box(x, -h.depth + 1.1, z, .9, 2.2, .9, 0, T); }
  add(G0.build(), mat, { cast: false, name: 'boden' });
  for (const p of wallPieces(map)) { const w = p.horiz ? p.x1 - p.x0 : p.t, d = p.horiz ? p.t : p.z1 - p.z0, x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; const n = Math.max(1, Math.round(Math.max(w, d) / 10)); for (let i = 0; i < n; i++) { const X = p.horiz ? p.x0 + (i + .5) * w / n : x, Z = p.horiz ? z : p.z0 + (i + .5) * d / n; at(X, Z).box(X, (p.y0 + p.y1) / 2, Z, p.horiz ? w / n : w, p.y1 - p.y0, p.horiz ? d : d / n, 0, { layer: LI(WALL_LAYER[p.style] || 'beton'), tile: 3 }); } }
  for (const s of mapSolids({ ...map, walls: [], doors: [], stations: [], pools: [] })) at(s.x, s.z).box(s.x, s.h / 2, s.z, s.hw * 2, s.h, s.hd * 2, Math.atan2(s.s, s.c), { layer: LI(MAT_LAYER[s.mat] || 'metall'), tint: s.ref.startsWith('fass') ? [.75, .6, .12, 0] : [.42, .43, .42, 0] });
  for (const l of map.lights) if (l.tube) at(l.x, l.z).box(l.x, l.y + .05, l.z, l.tube[1] === 'x' ? l.tube[0] : .12, .06, l.tube[1] === 'x' ? .12 : l.tube[0]);
  for (const g of tiles.values()) add(g.build(), mat);
}

// Absperrband: rot-weiß, hängt durch und flattert (tint.a = Ausschlag im Wind)
function buildTapes(map, mat, add, LI) {
  if (!map.tapes || !map.tapes.length) return; const g = new Geo();
  for (const [x0, z0, x1, z1, h] of map.tapes) {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(4, Math.round(L / .22)), nx = -(z1 - z0) / L, nz = (x1 - x0) / L, P = t => { const s = 4 * t * (1 - t), a = Math.sin(t * 9 + x0) * .5; return [x0 + (x1 - x0) * t, h - s * .05 * L, z0 + (z1 - z0) * t, s, a]; };
    for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n), q = (p, up) => [p[0] + nx * p[4] * up * .07, p[1] + up * .035, p[2] + nz * p[4] * up * .07], c = i % 2 ? [.62, .6, .56] : [.5, .07, .05], V = [q(a, -1), q(b, -1), q(b, 1), q(a, 1)], w = [a[3], b[3], b[3], a[3]];
      const k = g.p.length / 3; for (let j = 0; j < 4; j++) { g.p.push(...V[j]); g.n.push(0, .8, .6); g.uv.push(0, 0); g.l.push(LI('stoff')); g.f.push(3 / 127); g.t.push(c[0], c[1], c[2], w[j] * .16); } g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  }
  add(g.build(), mat, { cast: false, name: 'band' });
}
function buildGrass(map, level, mat, root, LI, density) {
  const g = new Geo(), blades = 5; let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < blades; i++) { const a = R() * 6.28, r = R() * .12, h = .25 + R() * .3, w = .012 + R() * .012, x = Math.cos(a) * r, z = Math.sin(a) * r, dx = Math.cos(a) * h * .5, dz = Math.sin(a) * h * .5, px = -Math.sin(a) * w, pz = Math.cos(a) * w, c = [.34 + R() * .1, .4 + R() * .1, .2, 0], n = [0, 1, 0];
    const b = g.p.length / 3; for (const [X, Y, Z, k] of [[x - px, 0, z - pz, 0], [x + px, 0, z + pz, 0], [x + dx * .4 + px * .7, h * .6, z + dz * .4 + pz * .7, .25], [x + dx * .4 - px * .7, h * .6, z + dz * .4 - pz * .7, .25], [x + dx, h, z + dz, .6]]) { g.p.push(X, Y, Z); g.n.push(...n); g.uv.push(X, Z); g.l.push(LI('stoff')); g.f.push(3 / 127); g.t.push(c[0], c[1], c[2], k * .35); } g.i.push(b, b + 1, b + 2, b, b + 2, b + 3, b + 3, b + 2, b + 4); }
  const geo = g.build(), list = []; const b = map.bounds;
  for (let i = 0; i < 9000; i++) {
    const x = b.x0 - 8 + R() * (b.x1 - b.x0 + 16), z = b.z0 - 8 + R() * (b.z1 - b.z0 + 16), zn = level.zoneAt(x, z); if (zn && zn !== 'hof' && zn !== 'lichthof') continue;
    const m = zn ? level.materialAt(x, z) : 'dirt', nz = Math.sin(x * .9) * Math.cos(z * .7) + Math.sin(x * .33 + z * .41); if (m !== 'dirt' ? R() > .035 : nz + R() * .9 < .1) continue; if (zn && !level.col.circleFree(x, z, .1)) continue; list.push([x, z]);
  }
  const cells = new Map(); for (const p of list) { if (R() > density) continue; const k = Math.floor(p[0] / 24) + '_' + Math.floor(p[1] / 24); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
  for (const L of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((p, i) => { _e.set(0, R() * 6.28, 0); const s = .6 + R() * .9; im.setMatrixAt(i, _m.compose(_p.set(p[0], 0, p[1]), _q.setFromEuler(_e), _s.set(s, s * (.8 + R() * .5), s))); }); im.computeBoundingSphere(); im.receiveShadow = true; im.name = 'gras'; root.add(im); }
}
