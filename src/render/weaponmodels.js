// Waffenmodelle: ein GLB, ein gemeinsamer Oberflaechensatz (9 Ebenen), Material-Shader mit Kantenabrieb und Verstaerkerstufen
import { fetchBin } from '../core/bin.js';
import * as THREE from '../../vendor/three.module.js';
import { WEAPON_ASSETS as A, ICONS, ICON_SHEETS } from '../../data/assets/weapons.js';
import { WEAPONS, ELEMENTS, PAP } from '../../data/weapons.js';
import { WEAPONS_HD as HD } from '../../data/assets/weapons_hd.js';
import { hdWanted, hdMesh, hdLoad, cutStock } from './weaponhd.js';

const LAYERS = 9, geo = new Map(), mats = new Map(), time = { value: 0 }; let tex = null, ready = false, loading = null, raf = 0;

// ---------------------------------------------------------------- Laden
async function readGlb(url) {
  const b = await fetchBin(url), v = new DataView(b); if (v.getUint32(0, true) !== 0x46546C67) throw new Error('kein GLB: ' + url);
  const n = v.getUint32(12, true), js = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))); return { js, b, bin: 28 + n };
}
async function pixels(url, size) { // Bild -> RGBA, bei Bedarf verkleinert (Streifen: Hoehe = 9 x Kachel)
  const im = new Image(); im.decoding = 'async'; im.src = url; await im.decode(); const T = im.naturalHeight / LAYERS, k = Math.min(1, size / T), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data; c.width = c.height = 1; return { d, w: Math.round(im.naturalWidth * k), T: Math.round(T * k) };
}
function arrayTex(data, T, srgb) {
  const t = new THREE.DataArrayTexture(data, T, T, LAYERS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
async function loadTextures(size) {
  const [c, h] = await Promise.all([pixels(A.color, size), pixels(A.height, size)]), T = c.T, n = T * T, out = new Uint8Array(n * 4 * LAYERS), w = h.w; // links Hoehe, rechts Rauheit
  const k = T / 512 * 1.5;
  for (let l = 0; l < LAYERS; l++) for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const H = (a, b) => h.d[((l * T + ((b + T) % T)) * w + ((a + T) % T)) * 4] / 255, dx = (H(x - 1, y) - H(x + 1, y)) * k, dy = (H(x, y - 1) - H(x, y + 1)) * k, i = 1 / Math.hypot(dx, dy, 1), o = (l * n + y * T + x) * 4;
    out[o] = 127.5 + 127.5 * dx * i; out[o + 1] = 127.5 + 127.5 * dy * i; out[o + 2] = h.d[((l * T + y) * w + T + x) * 4]; out[o + 3] = H(x, y) * 255;
  }
  return { map: arrayTex(new Uint8Array(c.d.buffer), T, true), nrm: arrayTex(out, T, false) };
}
function readGeometry(g, i) {
  const { js, b, bin } = g, nd = js.nodes[i], p = js.meshes[nd.mesh].primitives[0], at = p.attributes, get = (k, C, n) => { const a = js.accessors[k], v = js.bufferViews[a.bufferView]; return new C(b.slice(bin + v.byteOffset, bin + v.byteOffset + a.count * n * C.BYTES_PER_ELEMENT)); };
  const q = get(at.POSITION, Int16Array, 4), n = q.length / 4, P = new Float32Array(n * 3), s = nd.scale[0] / 32767, t = nd.translation; for (let k = 0; k < n; k++) for (let e = 0; e < 3; e++) P[k * 3 + e] = q[k * 4 + e] * s + t[e];
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(get(at.NORMAL, Int8Array, 4), 4, true)); G.setAttribute('aTint', new THREE.BufferAttribute(get(at._TINT, Uint8Array, 4), 4, true)); G.setAttribute('aDat', new THREE.BufferAttribute(get(at._DAT, Uint8Array, 4), 4, false));
  G.setIndex(new THREE.BufferAttribute(get(p.indices, Uint16Array, 1), 1)); G.computeBoundingSphere(); G.computeBoundingBox(); return G;
}

// ---------------------------------------------------------------- Material
const VERT_HEAD = `#include <common>
attribute vec4 aTint; attribute vec4 aDat; varying vec4 vTint; varying vec3 vOP; varying vec3 vON; flat varying vec4 vDat;`;
const FRAG_HEAD = `#include <common>
precision highp sampler2DArray; uniform sampler2DArray uSurf,uSurfN; uniform vec3 uPapCol; uniform float uPap,uWTime; uniform mat3 normalMatrix;
varying vec4 vTint; varying vec3 vOP; varying vec3 vON; flat varying vec4 vDat;
float wH(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float wN(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(wH(i),wH(i+vec3(1,0,0)),f.x),mix(wH(i+vec3(0,1,0)),wH(i+vec3(1,1,0)),f.x),f.y),mix(mix(wH(i+vec3(0,0,1)),wH(i+vec3(1,0,1)),f.x),mix(wH(i+vec3(0,1,1)),wH(i+vec3(1,1,1)),f.x),f.y),f.z); }
const float WM[9]=float[9](1.,.85,0.,0.,0.,1.,1.,0.,0.); const float WW[9]=float[9](.75,.8,.30,.35,.42,.3,.4,.2,.9); const float WB[9]=float[9](.45,.38,.35,2.2,1.,.4,.4,.6,.55);`;
const FRAG_COL = `int wl=int(vDat.x+.5); float wglow=vDat.z; vec2 wuv=vDat.w<.5?vOP.zx:vDat.w<1.5?vOP.zy:vOP.yx; wuv*=(wl==3?8.8:4.);
  vec4 wA=texture(uSurf,vec3(wuv,float(wl))),wB=texture(uSurfN,vec3(wuv,float(wl))); vec3 wt=vTint.rgb*vTint.rgb*4.; float wao=vTint.a;
  float wn=wN(vOP*130.)*.6+wN(vOP*310.)*.4, wear=smoothstep(0.,.16,(wl==4||wl==2||wl==7?wn-.08:wn)-(1.02-.55*vDat.y))*step(.01,vDat.y)*WW[wl], wmet=WM[wl], wr=wB.z;
  vec3 wc=wA.rgb*wt; vec3 wear3=wl==4?vec3(.42,.24,.12):(wl==2||wl==3||wl==7)?vec3(.11):vec3(.50,.49,.47); wc=mix(wc,wear3,wear); if(wl==8) wmet=wear; wr=mix(wr,wmet>.5?.34:wr,wear);
  float wd=clamp((1.-wao)*1.3-.15+(wn-.5)*.5,0.,1.); wc=mix(wc,wc*vec3(.42,.38,.33),wd*.75); wr=mix(wr,.85,wd*.5); wmet*=1.-wd*.35;
  float wv=0.;
  if(uPap>1.5&&wglow<.5){ // ab Stufe II: angelassener, dunkler Stahl mit gluehenden Adern
    vec3 wp=vOP*vec3(62.,62.,34.); float wq=wN(wp)+.5*wN(wp*2.3+7.), ww=max(.034,fwidth(wq)*.9); if(wl!=2&&wl!=3&&wl!=4&&wl!=7) wv=smoothstep(ww,0.,abs(wq-.75))*(.034/ww)*smoothstep(.48,.74,wN(vOP*17.+3.)+(uPap>2.5?.10:-.05));
    if(wl!=4&&wl!=7) { float wk=.6; wc=mix(wc,wc*mix(vec3(.55),uPapCol*1.1+.12,.35),wk); wr=mix(wr,.26,wk*.8); if(wl==2||wl==8) wmet=max(wmet,.55); }
  }
  if(uPap>.5&&uPap<1.5&&(wl==0||wl==1)) { wc*=mix(vec3(1.),uPapCol*.7+.5,.35); wr*=.82; }
  if(wglow>.5){ wc=vec3(.012); wr=wglow>1.5?.10:.3; wmet=0.; }
  diffuseColor.rgb=wc;`;
const FRAG_EMI = `#include <emissivemap_fragment>
  { float wf=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    if(wglow>1.5){ float a=wN(vOP*vec3(90.,90.,40.)+vec3(0.,0.,-uWTime*5.)),b=wN(vOP*210.+uWTime*2.3); float arc=smoothstep(.13,.0,abs(a-.5))*(.5+b); totalEmissiveRadiance+=wt*(.5+.55*wf*wf+arc*.7*float(wt.b>wt.r))*(.92+.08*sin(uWTime*23.+a*6.)); }
    else if(wglow>.5){ float pu=.78+.22*sin(vOP.z*26.-uWTime*(2.+uPap*1.4)); totalEmissiveRadiance+=uPapCol*(1.5+uPap*.75)*pu; }
    totalEmissiveRadiance+=uPapCol*wv*(uPap>2.5?2.6:1.15)*(.6+.4*sin(vOP.z*18.-uWTime*3.1+wn*4.)); }`;
function material(pap, col) {
  const key = pap + col, old = mats.get(key); if (old) return old;
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1.6 }), u = { uSurf: { value: tex.map }, uSurfN: { value: tex.nrm }, uPap: { value: pap }, uPapCol: { value: new THREE.Color(col) }, uWTime: time }; m.userData.pap = u.uPapCol; m.userData.shared = true;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint=aTint; vDat=vec4(aDat.x,aDat.y/255.,aDat.zw); vOP=position; vON=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <map_fragment>', FRAG_COL).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(wr,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=wmet;')
      .replace('#include <normal_fragment_maps>', `{ vec2 nn=(wB.xy*2.-1.)*WB[wl]*(1.-wear*.7); vec3 on=normalize(vON),tu=vDat.w<.5||vDat.w<1.5?vec3(0.,0.,1.):vec3(0.,1.,0.),tv=vDat.w<.5?vec3(1.,0.,0.):vDat.w<1.5?vec3(0.,1.,0.):vec3(1.,0.,0.);
        if(wglow<.5) normal=normalize(normalMatrix*normalize(on+tu*nn.x+tv*nn.y))*faceDirection; }`)
      .replace('#include <emissivemap_fragment>', FRAG_EMI)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse*=wao; reflectedLight.indirectSpecular*=clamp(pow(clamp(dot(normal,normalize(vViewPosition)),0.,1.)+wao,exp2(-16.*wr-1.))-1.+wao,0.,1.);`);
  };
  m.customProgramCacheKey = () => 'waffe1'; mats.set(key, m); return m;
}

// ---------------------------------------------------------------- API
/** Laedt Modelle und Oberflaechen (einmal) und setzt G.weaponMesh / G.weaponIcon */
export function loadWeaponModels(G) {
  if (!loading) loading = (async () => {
    const q = G ? (G.quality && G.quality.id) || (G.settings && G.settings.quality) : null, size = q === 'low' ? 256 : 512, [g, t] = await Promise.all([readGlb(A.glb), loadTextures(size)]); tex = t;
    g.js.nodes.forEach((n, i) => { const full = cutStock(n.name, readGeometry(g, i)), base = new THREE.BufferGeometry(); for (const k in full.attributes) base.setAttribute(k, full.attributes[k]); base.setIndex(full.index); base.setDrawRange(0, A.models[n.name].n); base.boundingSphere = full.boundingSphere; base.boundingBox = full.boundingBox; geo.set(n.name, { full, base }); });
    ready = true; const t0 = performance.now(), tick = () => { time.value = ((performance.now() - t0) / 1000) % 600; raf = requestAnimationFrame(tick); }; if (!raf) tick();
  })();
  if (G) { G.weaponMesh = weaponMesh; G.weaponIcon = iconUrl; if (hdWanted()) loading.then(() => hdLoad(Object.keys(HD))); }
  return loading;
}
export const papColor = (id, pap) => pap < 2 ? PAP[1].tracer : (ELEMENTS[(WEAPONS[id] || {}).element] || ELEMENTS.shock).color;
/** Neues Object3D der Waffe; Geometrie und Material sind geteilt - nicht freigeben. pap 0..3 */
export function weaponMesh(id, pap = 0, big = false) {
  if (hdWanted() && HD[id]) return hdMesh(id, pap | 0, papColor(id, pap | 0), big, time);
  const g = geo.get(id) || geo.get('p8'), i = A.models[id] || A.models.p8, m = ready && g ? new THREE.Mesh(pap > 0 ? g.full : g.base, material(pap | 0, papColor(id, pap | 0))) : new THREE.Object3D();
  m.name = 'waffe_' + id; m.castShadow = true; m.userData = { id, pap, muzzle: new THREE.Vector3(...i.muzzle), gripR: new THREE.Vector3(), gripL: new THREE.Vector3(...i.gripL), len: i.len, back: i.back }; return m;
}
export const hasWeapon = id => geo.has(id);

// ---------------------------------------------------------------- Symbole (Waffen, Gegenstaende, Perks, Powerups, Aufgabenteile)
const sheets = new Map(), urls = new Map();
export const hasIcon = id => !!ICONS[id];
/** Boegen vorladen; danach liefert iconUrl(id) sofort eine data-URL (geht auch im Sandbox-iframe) */
export function loadIcons() { return Promise.all(ICON_SHEETS.map(async (f, i) => { if (sheets.has(i)) return; const im = new Image(); im.src = f; await im.decode(); sheets.set(i, im); })); }
export function iconUrl(id) {
  const r = ICONS[id]; if (!r) return ''; let u = urls.get(id); if (u) return u; const im = sheets.get(r[0]); if (!im) return ''; const c = document.createElement('canvas'); c.width = r[3]; c.height = r[4]; c.getContext('2d').drawImage(im, r[1], r[2], r[3], r[4], 0, 0, r[3], r[4]); u = c.toDataURL('image/png'); urls.set(id, u); return u;
}
/** Alternative ohne Kopie: CSS fuer ein Element der Breite w (px) */
export function iconCss(id, w = 256) { const r = ICONS[id], im = r && sheets.get(r[0]); if (!im) return ''; const k = w / r[3]; return `width:${w}px;height:${r[4] * k}px;background:url(${ICON_SHEETS[r[0]]}) ${-r[1] * k}px ${-r[2] * k}px/${im.naturalWidth * k}px auto no-repeat`; }
