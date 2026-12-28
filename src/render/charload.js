// Schlanker GLB-Leser fuer Figuren und Ansteckteile (ohne Blob-URLs, damit es im Sandbox-iframe laeuft)
import { fetchBin } from '../core/bin.js';
import * as THREE from '../../vendor/three.module.js';
import { makeGearMaterial } from './charmat.js';
const CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export async function read(url) {
  const b = await fetchBin(url), v = new DataView(b); if (v.getUint32(0, true) !== 0x46546C67) throw new Error('kein GLB: ' + url);
  let o = 12, js, bin = 0; while (o < b.byteLength) { const n = v.getUint32(o, true), t = v.getUint32(o + 4, true); if (t === 0x4E4F534A) js = JSON.parse(new TextDecoder().decode(new Uint8Array(b, o + 8, n))); else if (t === 0x004E4942) bin = o + 8; o += 8 + n; }
  return { js, b, bin };
}
function acc(f, i, keep4) { // eng gepackte Kopie; Schrittweite 4 bei i8x3 bleibt als 4er-Attribut erhalten
  const a = f.js.accessors[i], v = f.js.bufferViews[a.bufferView], C = CT[a.componentType], n = NC[a.type], st = v.byteStride || 0, o = f.bin + (v.byteOffset || 0) + (a.byteOffset || 0), n2 = keep4 && st ? st / C.BYTES_PER_ELEMENT : n;
  if (!st || st === n2 * C.BYTES_PER_ELEMENT) return { arr: new C(f.b.slice(o, o + a.count * n2 * C.BYTES_PER_ELEMENT)), n: n2, norm: !!a.normalized };
  const out = new C(a.count * n), src = new C(f.b.slice(o, o + st * (a.count - 1) + n * C.BYTES_PER_ELEMENT)), s = st / C.BYTES_PER_ELEMENT; for (let k = 0; k < a.count; k++) for (let e = 0; e < n; e++) out[k * n + e] = src[k * s + e]; return { arr: out, n, norm: !!a.normalized };
}
export async function decodeImage(blob, size) {
  try { const im = await createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (!size || im.width <= size) return im; const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, size, size); im.close && im.close(); return c; }
  catch (e) { // aeltere Browser: data-URL
    const url = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = j; f.readAsDataURL(blob); }); const im = new Image(); im.src = url; await im.decode(); return im;
  }
}
export function mkTex(img, srgb, o = {}) { const t = new THREE.Texture(img); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 2; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; }
export async function texture(f, ti, srgb, size) {
  if (ti === undefined) return null; const t = f.js.textures[ti], s = t.source ?? t.extensions.EXT_texture_webp.source, im = f.js.images[s], v = f.js.bufferViews[im.bufferView], o = f.bin + (v.byteOffset || 0);
  return mkTex(await decodeImage(new Blob([new Uint8Array(f.b, o, v.byteLength)], { type: im.mimeType }), size), srgb, { aniso: 4 });
}
export const attr = (f, i, k4) => { const a = acc(f, i, k4); return new THREE.BufferAttribute(a.arr, a.n, a.norm); };

export async function loadCharGlb(url, { size = 1024, mask = null } = {}) {
  const f = await read(url), { js } = f, sk = js.skins[0], nb = sk.joints.length, off = new Float32Array(nb * 3), par = new Int16Array(nb).fill(-1), ib = new Float32Array(nb * 12), src = acc(f, sk.inverseBindMatrices).arr, at = new Map(sk.joints.map((n, i) => [n, i]));
  sk.joints.forEach((n, i) => { const nd = js.nodes[n]; off.set(nd.translation || [0, 0, 0], i * 3); (nd.children || []).forEach(c => { if (at.has(c)) par[at.get(c)] = i; }); for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) ib[i * 12 + r * 4 + c] = src[i * 16 + c * 4 + r]; });
  const lods = js.meshes.map(m => { const p = m.primitives[0], a = p.attributes; return { attr: { position: attr(f, a.POSITION), normal: attr(f, a.NORMAL, true), uv: attr(f, a.TEXCOORD_0), aJ: attr(f, a.JOINTS_0), aW: attr(f, a.WEIGHTS_0), aCut: attr(f, a._CUT) }, index: attr(f, p.indices) }; });
  const m = js.materials[0], pb = m.pbrMetallicRoughness, info = js.extras || {}, big = /_hi\.glb/.test(url) ? (matchMedia('(pointer: fine)').matches ? 4096 : 2048) : size;
  const [map, normal, orm, mk] = await Promise.all([texture(f, pb.baseColorTexture.index, true, big), texture(f, m.normalTexture && m.normalTexture.index, false, big), texture(f, pb.metallicRoughnessTexture && pb.metallicRoughnessTexture.index, false, big),
    mask ? fetch(mask).then(r => r.ok ? r.blob() : null).then(b => b && decodeImage(b)).then(im => im && mkTex(im, false)).catch(() => null) : null]);
  return { haar: big >= 2048 && /p_\w+_hi\.glb/.test(url), nb, off, par, ib, lods, map, normal, orm, mask: mk, info, extra: info.extra || [] };
}

// kleine starre Teile: alle Meshes zu einem Object3D mit Sondenlicht
export async function loadStaticGlb(url, sh) {
  const f = await read(url), { js } = f, g = new THREE.Group(), mats = await Promise.all((js.materials || [{}]).map(async m => { const p = m.pbrMetallicRoughness || {}; return makeGearMaterial(sh, { map: await texture(f, p.baseColorTexture && p.baseColorTexture.index, true), normal: await texture(f, m.normalTexture && m.normalTexture.index, false), orm: await texture(f, p.metallicRoughnessTexture && p.metallicRoughnessTexture.index, false), color: p.baseColorFactor, rough: p.roughnessFactor, metal: p.metallicFactor, alpha: m.alphaMode === 'BLEND', double: m.doubleSided, emissive: m.emissiveFactor }); }));
  for (const m of js.meshes) for (const p of m.primitives) { const b = new THREE.BufferGeometry(), a = p.attributes; b.setAttribute('position', attr(f, a.POSITION)); b.setAttribute('normal', attr(f, a.NORMAL, true)); if (a.TEXCOORD_0 !== undefined) b.setAttribute('uv', attr(f, a.TEXCOORD_0)); b.setIndex(attr(f, p.indices)); const o = new THREE.Mesh(b, mats[p.material || 0]); o.castShadow = o.receiveShadow = true; g.add(o); }
  g.userData = js.extras || {}; return g;
}

// Modellsammlung mit gemeinsamem Atlas (assets/maps/scans.glb): Rohgeometrie je Name + ein Material
export async function readMeshes(url, sh, aniso = 8) {
  const f = await read(url), { js } = f, m = js.materials[0], p = m.pbrMetallicRoughness, [map, normal, orm] = await Promise.all([texture(f, p.baseColorTexture.index, true), texture(f, m.normalTexture.index, false), texture(f, p.metallicRoughnessTexture.index, false)]), geo = {};
  for (const t of [map, normal, orm]) t.anisotropy = aniso; const mat = makeGearMaterial(sh, { map, normal, orm }); mat.vertexColors = true;
  for (const q of js.meshes) { const r = q.primitives[0], a = r.attributes, b = js.extras[q.name]; geo[q.name] = { pos: attr(f, a.POSITION), nrm: attr(f, a.NORMAL), uv: attr(f, a.TEXCOORD_0), idx: attr(f, r.indices), mid: (b[1] + b[4]) / 2, half: (b[5] - b[2]) / 2 }; }
  return { geo, mat, dispose() { for (const t of [map, normal, orm]) t.dispose(); mat.dispose(); } };
}
