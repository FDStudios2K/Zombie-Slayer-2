// Detaillierte Waffen fuer den PC: je Waffe ein GLB mit eigenem Textursatz (Farbe, Relief, Rauheit/Metall), nachgeladen im Hintergrund.
// Im Spiel 1024er Texturen, im Menue (big) 2048er. Verstaerkerstufen: Anlassfarben und gluehende Adern im Shader.
import * as THREE from '../../vendor/three.module.js';
import { read, texture, attr } from './charload.js';
import { WEAPONS_HD as HD } from '../../data/assets/weapons_hd.js';
const DIR = './assets/weapons/hd/', S = 1024, geos = new Map(), files = new Map(), texs = new Map(), mats = new Map(), blank = new THREE.BufferGeometry();
export const hdWanted = () => matchMedia('(pointer: fine)').matches && !/[?&]hd=0/.test(location.search);
const file = id => { if (!files.has(id)) files.set(id, read(DIR + id + '.glb')); return files.get(id); };
// Schulterstuetze abgenommen (alles hinter z in m): die Skorpion wird wie eine Pistole mit gestreckten Armen gehalten
const CUT = { skorpion: -.0885 };
export function cutStock(id, g) {
  const z = CUT[id]; if (z === undefined) return g; const p = g.attributes.position, i = g.index; for (let k = 0; k < i.count; k += 3) if (Math.min(p.getZ(i.getX(k)), p.getZ(i.getX(k + 1)), p.getZ(i.getX(k + 2))) < z) { i.setX(k + 1, i.getX(k)); i.setX(k + 2, i.getX(k)); }
  return g;
}
async function geometry(id, big) { // Netz 0: voll, Netz 1: vereinfacht fuer die Spielansicht
  const k = id + (big ? '+' : ''); if (geos.has(k)) return geos.get(k); const f = await file(id), p = (big ? f.js.meshes[0] : f.js.meshes.at(-1)).primitives[0], a = p.attributes, g = new THREE.BufferGeometry();
  g.setAttribute('position', attr(f, a.POSITION)); g.setAttribute('normal', attr(f, a.NORMAL, true)); g.setAttribute('uv', attr(f, a.TEXCOORD_0)); g.setIndex(attr(f, p.indices)); cutStock(id, g); g.computeBoundingSphere(); g.computeBoundingBox(); if (!geos.has(k)) geos.set(k, g); return geos.get(k);
}
function textures(id, big) {
  const k = id + (big ? '+' : ''); if (texs.has(k)) { const t = texs.get(k); if (big) { texs.delete(k); texs.set(k, t); } return t; }
  const t = (async () => { const f = await file(id), m = f.js.materials[0], p = m.pbrMetallicRoughness, z = big ? 0 : S, [map, nrm, orm, emi] = await Promise.all([texture(f, p.baseColorTexture.index, true, z), texture(f, m.normalTexture.index, false, z), texture(f, p.metallicRoughnessTexture.index, false, big ? 1024 : 512), texture(f, m.emissiveTexture && m.emissiveTexture.index, true, 512)]); for (const x of [map, nrm]) x.anisotropy = 8; return { map, nrm, orm, emi }; })();
  texs.set(k, t); if (big) { const old = [...texs.keys()].filter(q => q.endsWith('+')); if (old.length > 3) drop(old[0]); } return t;
}
function drop(k) { const t = texs.get(k); texs.delete(k); for (const [q, m] of mats) if (q.startsWith(k + '|')) { mats.delete(q); m.dispose(); } t.then(o => Object.values(o).forEach(x => x && x.dispose())); }

const HEAD = `#include <common>
uniform sampler2D uOrm; uniform float uPap,uWTime; uniform vec3 uPapCol; varying vec3 vOP; vec3 wOrm;
float wH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float wN(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(wH(i),wH(i+vec3(1,0,0)),f.x),mix(wH(i+vec3(0,1,0)),wH(i+vec3(1,1,0)),f.x),f.y),mix(mix(wH(i+vec3(0,0,1)),wH(i+vec3(1,0,1)),f.x),mix(wH(i+vec3(0,1,1)),wH(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
const COL = `#include <map_fragment>
  wOrm = texture2D(uOrm, vMapUv).rgb; float wv = 0., wm = smoothstep(.25, .7, wOrm.b);
  { float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)); // Holz und heller Kunststoff bleiben, Stahl wird behandelt
    float st = max(wm, 1. - smoothstep(.05, .22, l) * smoothstep(.1, .35, (max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b))) / (l + .02)));
    if (uPap > .5 && uPap < 1.5) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (uPapCol * .9 + .45) + uPapCol * .012, st * .55);
    if (uPap > 1.5) { diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(.5), uPapCol * 1.1 + .1, .4), st * .7); wOrm.g = mix(wOrm.g, .28, st * .6); }
    if (uPap > .5) { vec3 wp = vOP * vec3(58., 58., 30.); float q = wN(wp) + .5 * wN(wp * 2.3 + 7.), ww = max(.03, fwidth(q) * .9); wv = smoothstep(ww, 0., abs(q - .75)) * (.03 / ww) * smoothstep(.50, .76, wN(vOP * 15. + 3.) + (uPap > 2.5 ? .16 : uPap > 1.5 ? .02 : -.12)) * st; }
  }`;
const EMI = `#include <emissivemap_fragment>
  totalEmissiveRadiance += uPapCol * wv * (uPap > 2.5 ? 3.2 : uPap > 1.5 ? 1.7 : .9) * (.6 + .4 * sin(vOP.z * 18. - uWTime * 3.1));
  if (uPap > .5) totalEmissiveRadiance *= .96 + .04 * sin(uWTime * 21.);`;
// normalScale y = -1: glTF-Relief ohne Tangenten, die Texturen stehen hier nicht auf dem Kopf (sonst Kanten zwischen UV-Inseln)
function material(id, pap, col, big, t, time) {
  const key = id + (big ? '+' : '') + '|' + pap + col; if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.nrm, roughness: 1, metalness: 1, envMapIntensity: 1.5, emissiveMap: t.emi, emissive: t.emi ? 0xffffff : 0, emissiveIntensity: 2.4, normalScale: new THREE.Vector2(1, -1) }), u = { uOrm: { value: t.orm }, uPap: { value: pap }, uPapCol: { value: new THREE.Color(col) }, uWTime: time }; m.userData.pap = u.uPapCol; m.userData.shared = true; m.userData.hd = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', HEAD).replace('#include <map_fragment>', COL).replace('#include <roughnessmap_fragment>', 'float wr = wOrm.g + (wN(vOP * 420.) * .5 + wN(vOP * 1100.) * .5 - .42) * .34 * smoothstep(.05, .3, wOrm.g); float roughnessFactor = clamp(wr, .2, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = wOrm.b;').replace('#include <emissivemap_fragment>', EMI);
  };
  m.customProgramCacheKey = () => 'waffehd'; mats.set(key, m); return m;
}
const wait = new THREE.MeshBasicMaterial({ visible: false });
/** Object3D einer Waffe; Netz und Texturen erscheinen, sobald sie geladen sind (im Spiel sind sie vorgeladen) */
export function hdMesh(id, pap, col, big, time) {
  const i = HD[id], q = id + (big ? '+' : ''), o = new THREE.Mesh(geos.get(q) || blank, wait); o.name = 'waffe_' + id; o.castShadow = o.receiveShadow = true;
  o.userData = { id, pap, muzzle: new THREE.Vector3(...i.muzzle), gripR: new THREE.Vector3(), gripL: new THREE.Vector3(...i.gripL), len: i.len, back: i.back };
  const set = t => { o.geometry = geos.get(q); o.material = material(id, pap, col, big, t, time); }, r = ready.get(q); if (r && geos.has(q)) set(r); else o.userData.ready = Promise.all([geometry(id, big), textures(id, big)]).then(([, t]) => { ready.set(q, t); if (big) for (const k of ready.keys()) if (k.endsWith('+') && !texs.has(k)) ready.delete(k); set(t); }).catch(e => console.warn('[Waffen]', id, e)); return o;
}
const ready = new Map();
/** alle Waffen nacheinander vorladen (im Hintergrund) */
export async function hdLoad(ids) { for (const id of ids) try { await geometry(id); ready.set(id, await textures(id, false)); } catch (e) { console.warn('[Waffen]', id, e); } }
