// Materialien der Figuren: MeshStandardMaterial + eigenes Skinning, Sondenlicht, Randlicht, Blut/Naesse/Schmutz, Schnittmaske, Dither, Spieler-Zonen
import * as THREE from '../../vendor/three.module.js';
const PARC = 156; // = MAXB*3 (crowd.js)

function noiseTex(n = 128) { // R grob, G fein, B Spritzer, A Kratzer (kachelbar)
  const d = new Uint8Array(n * n * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const layer = f => { const g = Array.from({ length: f * f }, rnd); return (x, y) => { x = x / n * f; y = y / n * f; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = (i % f) + (j % f) * f, b = ((i + 1) % f) + (j % f) * f, c = (i % f) + ((j + 1) % f) * f, e = ((i + 1) % f) + ((j + 1) % f) * f; return (g[a] * (1 - u) + g[b] * u) * (1 - v) + (g[c] * (1 - u) + g[e] * u) * v; }; };
  const A = [4, 8, 16, 32].map(layer), B = [16, 32, 64].map(layer), sp = new Float32Array(n * n), kr = new Float32Array(n * n);
  for (let k = 0; k < 90; k++) { const x = rnd() * n, y = rnd() * n, r = 1 + rnd() ** 4 * 9; for (let j = -12; j <= 12; j++) for (let i = -12; i <= 12; i++) { const q = Math.hypot(i, j * (.6 + rnd() * .1)) / r; if (q < 1) { const p = ((Math.floor(y + j) + n) % n) * n + (Math.floor(x + i) + n) % n; sp[p] = Math.max(sp[p], 1 - q * q); } } }
  for (let k = 0; k < 60; k++) { let x = rnd() * n, y = rnd() * n; const a = rnd() * 6.28, l = 6 + rnd() * 26; for (let i = 0; i < l; i++) { kr[((Math.floor(y) + n * 4) % n) * n + (Math.floor(x) + n * 4) % n] = .4 + rnd() * .6; x += Math.cos(a); y += Math.sin(a); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, i = y * n + x; d[o] = 255 * (A[0](x, y) * .45 + A[1](x, y) * .3 + A[2](x, y) * .15 + A[3](x, y) * .1); d[o + 1] = 255 * (B[0](x, y) * .4 + B[1](x, y) * .35 + B[2](x, y) * .25); d[o + 2] = 255 * sp[i]; d[o + 3] = 255 * kr[i]; }
  return wrap(d, n, THREE.RGBAFormat);
}
function wrap(d, n, f) { const t = new THREE.DataTexture(d, n, n, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }

// Tarnmuster: R = Anteil Farbe 2, G = Anteil Farbe 3 (kachelbar)
export const PATTERNS = {};
export function patternTex(id) {
  if (PATTERNS[id]) return PATTERNS[id]; const n = 256, d = new Uint8Array(n * n * 4); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const L = f => { const g = Array.from({ length: f * f }, rnd); return (x, y) => { x = ((x % 1) + 1) % 1 * f; y = ((y % 1) + 1) % 1 * f; const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (a, b) => g[(a % f) + (b % f) * f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const a = L(6), b = L(12), c = L(24), e = L(7), f = L(14), h = L(28), st = (x, t, w) => Math.max(0, Math.min(1, (x - t) / w + .5));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let u = x / n, v = y / n, r = 0, g = 0; const F = (p, q) => a(p, q) * .5 + b(p, q) * .32 + c(p, q) * .18, H = (p, q) => e(p, q) * .5 + f(p, q) * .32 + h(p, q) * .18;
    if (id === 'digital') { const k = 48; u = Math.floor(u * k) / k; v = Math.floor(v * k) / k; r = F(u, v) > .54 ? 1 : 0; g = H(u, v) > .59 ? 1 : 0; }
    else if (id === 'streifen') { const w = F(u, v) * 1.5, z = Math.sin((v * 7 + w + Math.sin(u * 12.566) * .12) * 6.283); r = st(z + (c(u, v) - .5) * 1.1, .42, .12); g = st(-z + (h(u, v) - .5) * 1.3, .62, .12); }
    else if (id === 'hex') { const k = 10, p = u * k, q = v * k * 1.2; const cell = (px, py) => { const j = Math.round(py), i = Math.round(px - (j & 1) * .5); const dx = Math.abs(px - (j & 1) * .5 - i), dy = Math.abs(py - j) * .8660254; return [((i % k) + k) % k, ((j % 12) + 12) % 12, Math.max(dx, dx * .5 + dy)]; }; let [i, j, m] = cell(p, q); const n1 = b(i / k + .03, j / 12 + .02), n2 = f(i / k + .05, j / 12); r = n1 > .55 ? 1 : n1 > .42 ? .45 : 0; g = n2 > .60 ? 1 : 0; const ed = st(m, .455, .03); g = Math.max(g * .95, ed * .55); }
    else if (id === 'schwarz') { r = .85; g = st(F(u, v), .56, .2) * .7; }
    else { r = st(F(u, v), .53, .035); g = st(H(u, v), .60, .035); }
    const o = (y * n + x) * 4; d[o] = r * 255; d[o + 1] = g * 255; d[o + 3] = 255;
  }
  return PATTERNS[id] = wrap(d, n, THREE.RGBAFormat);
}

// Feinstruktur (Gewebe, Leder, Poren): Array mit 6 Schichten, geladen von loadFein(); bis dahin neutral
export const FEIN = { url: './assets/chars/fein.webp', n: 6, s: 512 };
function feinTex(d, s) { const t = new THREE.DataArrayTexture(d, s, s, FEIN.n); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = s > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = s > 1; t.anisotropy = 8; t.needsUpdate = true; return t; }
export async function loadFein(sh) {
  if (sh._fein) return sh._fein; const go = async () => {
    const im = new Image(); im.src = FEIN.url; await im.decode(); const s = FEIN.s, c = document.createElement('canvas'); c.width = s; c.height = s * 3; const x = c.getContext('2d', { willReadFrequently: true }), d = new Uint8Array(s * s * 4 * FEIN.n);
    for (let k = 0; k < FEIN.n; k++) { x.drawImage(im, k * s, 0, s, s * 3, 0, 0, s, s * 3); const p = x.getImageData(0, 0, s, s * 3).data, P = s * s * 4; for (let i = 0, o = k * P; i < P; i += 4) { d[o + i] = p[i]; d[o + i + 1] = p[P + i]; d[o + i + 2] = p[2 * P + i]; d[o + i + 3] = 255; } }
    c.width = c.height = 1; const old = sh.uFein.value; sh.uFein.value = feinTex(d, s); old.dispose();
  };
  Object.defineProperty(sh, '_fein', { value: go().catch(e => console.warn('[Figuren] Feinstruktur fehlt', e)), enumerable: false }); return sh._fein;
}

export function shared(tex) {
  const w = new THREE.DataTexture(new Uint8Array([90, 90, 95, 255]), 1, 1, THREE.RGBAFormat); w.needsUpdate = true;
  return { uBones: { value: tex }, uNoise: { value: noiseTex() }, uFein: { value: feinTex(new Uint8Array(24).fill(128), 1) }, uProbe: { value: w }, uProbeBox: { value: new THREE.Vector4(0, 0, 1, 1) }, uProbeK: { value: 0 }, uTime: { value: 0 }, uFill: { value: new THREE.Color(.018, .022, .028) }, uRimK: { value: 1 }, uFigK: { value: 1 }, uSkyDir: { value: new THREE.Vector3(.25, .8, -.55).normalize() } };
}

const VPARS = `
uniform highp sampler2D uBones; attribute float iRow; attribute vec4 aJ; attribute vec4 aW; attribute vec4 aCut;
varying float vCut; varying float vOp;
vec4 gr0, gr1, gr2; int gRow; float gSolo;
vec4 par(int i){ return texelFetch(uBones, ivec2(${PARC} + i, gRow), 0); }
void zsSkin(){
  gRow = int(iRow + .5); gr0 = gr1 = gr2 = vec4(0.);
  for (int i = 0; i < 4; i++) { float w = aW[i]; if (w > 0.) { int b = int(aJ[i] + .5) * 3; gr0 += w * texelFetch(uBones, ivec2(b, gRow), 0); gr1 += w * texelFetch(uBones, ivec2(b + 1, gRow), 0); gr2 += w * texelFetch(uBones, ivec2(b + 2, gRow), 0); } }
  vCut = -1.; vOp = par(1).a;
#ifdef ZS_CUT
  int limb = int(aCut.x + .5); float d = aCut.y / 127.5 - 1.; int mask = int(par(2).a + .5); gSolo = par(4).a;
  if (gSolo > .5) vCut = limb == int(gSolo + .5) ? -d : 1.;
  else if (limb > 0 && ((mask >> limb) & 1) == 1) vCut = d;
#endif
}
vec3 zsPos(vec3 p){ vec4 q = vec4(p, 1.); return vec3(dot(gr0, q), dot(gr1, q), dot(gr2, q)); }
vec3 zsNrm(vec3 n){ return vec3(dot(gr0.xyz, n), dot(gr1.xyz, n), dot(gr2.xyz, n)); }
`;
const DITHER = `
float zsBayer(vec2 p){ ivec2 q = ivec2(mod(p, 4.)); int i = q.x + q.y * 4; int m[16] = int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[i]) + .5) / 16.; }
`;
const FCUT = `#ifdef ZS_CUT
  if (vOp < .996 && zsBayer(gl_FragCoord.xy) > vOp) discard;
  float zc = vCut + (texture2D(uNoise, zsUv * 7.).g - .5) * .16; if (zc > 0.) discard;
#endif
`;
const PROBE_V = `
uniform sampler2D uProbe; uniform vec4 uProbeBox; uniform float uProbeK; uniform vec3 uFill;
varying vec3 vProbe; varying vec2 vPGrad;
vec3 zsProbeAt(vec2 p){ return texture2D(uProbe, clamp((p - uProbeBox.xy) / uProbeBox.zw, 0., 1.)).rgb * uProbeK; }
void zsProbe(vec3 w){
  vec3 c = zsProbeAt(w.xz), l = vec3(.3333); float e = 1.1, x1 = dot(zsProbeAt(w.xz + vec2(e, 0.)), l), x0 = dot(zsProbeAt(w.xz - vec2(e, 0.)), l), z1 = dot(zsProbeAt(w.xz + vec2(0., e)), l), z0 = dot(zsProbeAt(w.xz - vec2(0., e)), l);
  vProbe = c + uFill; vPGrad = clamp(vec2(x1 - x0, z1 - z0) / (dot(c, l) * .9 + .05), -1.2, 1.2);
}
`;
const PROBE_F = `
  vec3 zsWN = inverseTransformDirection(geometryNormal, viewMatrix); float zsHemi = .62 + .38 * zsWN.y;
  vec3 zsAmb = vProbe * max(.12, zsHemi + dot(zsWN.xz, vPGrad) * .55); irradiance += zsAmb * PI * zsAO;
`;
const PROBE_S = `
#if defined( RE_IndirectSpecular )
  { vec3 zsR = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix); float up = smoothstep(-.3, .9, zsR.y + dot(zsR.xz, vPGrad) * .4); radiance += vProbe * (.25 + 1.5 * up) * zsAO; iblIrradiance += vec3(0.); }
#endif
`;

function patchVertex(s, lit) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VPARS + (lit ? PROBE_V + 'varying vec3 vBP; varying vec3 vBN; varying vec4 vP0; varying vec4 vP1; varying vec4 vP2; varying vec4 vP4; varying float vSeed; varying float vWY;\n' : ''));
  if (lit) {
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'zsSkin(); vec3 objectNormal = zsNrm(normal);')
      .replace('#include <begin_vertex>', `vec3 transformed = zsPos(position); vBP = position; vBN = normal; vP0 = par(0); vP1 = par(1); vP2 = par(2); vP4 = par(4); vSeed = par(3).a; vWY = transformed.y; zsProbe(transformed);`);
  } else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `zsSkin(); vec3 transformed = zsPos(position); zsUv = uv;`).replace('void main() {', 'varying vec2 zsUv;\nvoid main() {');
}

const FPARS = `
uniform sampler2D uNoise; uniform sampler2D uOrm; uniform float uTime; uniform float uRimK; uniform float uFigK; uniform float uRim; uniform vec3 uSkyDir;
varying float vCut; varying float vOp; varying vec3 vBP; varying vec3 vBN; varying vec4 vP0; varying vec4 vP1; varying vec4 vP2; varying vec4 vP4; varying float vSeed; varying float vWY; varying vec3 vProbe; varying vec2 vPGrad;
float zsAO = 1., zsBlood = 0., zsFlesh = 0., zsWet = 0.; vec3 zsOrm;
#ifdef ZS_CUSTOM
uniform sampler2D uMask; uniform vec3 uZCol[6]; uniform float uZOn[6]; uniform vec3 uZAvg[6]; uniform float uZCamo[6]; uniform sampler2D uPat; uniform vec3 uC2; uniform vec3 uC3; uniform vec2 uCamo; uniform float uDirt; uniform float uWear; uniform float uHide;
uniform sampler2D uBadge; uniform mat4 uBadgeM; uniform float uBadgeOn; float zsSkin = 0., zsAuge = 0.;
#ifdef ZS_FEIN
uniform highp sampler2DArray uFein; vec3 zsFn = vec3(0.); vec4 zsFd = vec4(0.);
// je Zone: Schicht, Kachel in m, Stärke Relief, Stärke Helligkeit (Oberteil, Hose, Weste, Leder, Haar, Haut)
const vec4 ZF[6] = vec4[6](vec4(0., .20, 1.0, .20), vec4(1., .15, 1.1, .16), vec4(2., .17, 1.25, .22), vec4(3., .24, 1.1, .16), vec4(5., .05, .0, .0), vec4(4., .085, .14, .03));
#endif
#endif
`;
// Haar- und Wimpernkarten: Deckung je Bildpunkt nachschaerfen (Kantenglaettung ueber die MSAA-Proben)
const HAAR = `float zsHaar(float a, vec2 uv){ if (uv.x < .7495 || uv.y < .666 || uv.y > .917) return 1.; vec2 d = fwidth(uv) * vec2(4096., 3072.); float l = max(0., log2(max(max(d.x, d.y), 1e-4))); float sch = clamp((a - .46) / max(fwidth(a), .02) + .5, 0., 1.), roh = clamp(a * (1.12 + l * .05), 0., 1.); float r = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); return clamp(mix(sch, roh, smoothstep(.3, 1.3, l)) + (r - .5) * .22, 0., 1.); }
`;
const FMAP = `
#include <map_fragment>
vec2 zsUv = vMapUv;
#ifdef ZS_HAAR
  diffuseColor.a = zsHaar(diffuseColor.a, vMapUv); if (diffuseColor.a < .12) discard;
#endif
${FCUT}
zsOrm = texture2D(uOrm, vMapUv).rgb; zsAO = zsOrm.r;
vec4 zn = texture2D(uNoise, vMapUv * 3. + vSeed), zg = texture2D(uNoise, vBP.xy * 1.7 + vBP.z * .9 + vSeed * 3.);
#ifdef ZS_CUSTOM
{
  vec3 mk = texture2D(uMask, vMapUv).rgb, ik = 1. - mk; float wz[6]; wz[0] = mk.r * ik.g * ik.b; wz[1] = ik.r * mk.g * ik.b; wz[2] = ik.r * ik.g * mk.b; wz[3] = mk.r * mk.g * ik.b; wz[4] = ik.r * mk.g * mk.b; wz[5] = mk.r * ik.g * mk.b;
  if (uHide > .5 && wz[4] > .5 && vBP.y > uHide) discard;
  vec3 an = abs(vBN); vec2 cuv = an.x > max(an.z, an.y) ? vBP.zy : an.y > an.z ? vBP.xz : vBP.xy; vec2 pt = texture2D(uPat, cuv * uCamo.y).rg;
  vec3 c0 = diffuseColor.rgb, src = c0; float lum = dot(src, vec3(.2126, .7152, .0722));
  { float sk = wz[4] * smoothstep(3.2, 5.5, lum / max(dot(uZAvg[4], vec3(.2126, .7152, .0722)), .004)); wz[4] -= sk; wz[5] += sk; }   // helle Haut, die in der Maske zum Haar zählt (unter der Tolle)
  for (int i = 0; i < 6; i++) { float w = wz[i]; if (w < .01) continue; float la = dot(uZAvg[i], vec3(.2126, .7152, .0722)); vec3 base = mix(uZAvg[i], uZCol[i], uZOn[i]); vec3 tex = i == 5 ? src / max(uZAvg[i], vec3(.01)) : vec3(lum / max(la, .004)); tex = mix(vec3(1.), tex, i == 4 ? .8 : 1.); vec3 rec = base * min(tex, vec3(4.)); vec3 plain = mix(src, rec, uZOn[i]);
    float cs = uCamo.x * uZCamo[i]; if (cs > 0.) { float dt = min(lum / max(la, .004), 3.); vec3 cb = mix(mix(base, uC2, pt.r), uC3, pt.g) * dt; plain = mix(plain, cb, cs); }
    c0 += (plain - src) * w; }
  float cloth = clamp(wz[0] + wz[1] + wz[2] + wz[3], 0., 1.);
  if (uBadgeOn > .5) { vec3 bq = (uBadgeM * vec4(vBP, 1.)).xyz; if (all(lessThan(abs(bq), vec3(.5))) && vBN.x > .35) { vec4 bt = texture2D(uBadge, bq.xy + .5); c0 = mix(c0, bt.rgb * (.55 + .45 * min(lum * 6., 1.)), bt.a); } }
  zsSkin = wz[5]; zsAuge = step(.875, vMapUv.x) * step(.6667, vMapUv.y) * step(vMapUv.y, .8333) * step(.5, 1. - wz[4]);
#ifdef ZS_FEIN
  { int zi = 2; float zw = .0, zs = 0.; for (int i = 0; i < 6; i++) { zs += wz[i]; if (wz[i] > zw) { zw = wz[i]; zi = i; } } if (zs < .4) { zi = 2; zw = 1. - zs; } vec4 F = ZF[zi]; F.zw *= smoothstep(.45, .85, zw) * (1. - zsAuge); bool ax = an.x > max(an.z, an.y), ay = !ax && an.y > an.z; vec3 gx = dFdx(vBP), gy = dFdy(vBP);
    zsFd = vec4(ax ? gx.zy : ay ? gx.xz : gx.xy, ax ? gy.zy : ay ? gy.xz : gy.xy) / F.y; vec3 f = textureGrad(uFein, vec3(cuv / F.y, F.x), zsFd.xy, zsFd.zw).rgb;
    zsFn = vec3((f.r * 2. - 1.) * F.z, (1. - f.g * 2.) * F.z, 1.); c0 *= 1. + (f.b - .5) * 2. * F.w * 2.; zsOrm.g = clamp(zsOrm.g + (.5 - f.b) * .3, .2, 1.); }
#endif
  zsOrm.g = mix(mix(zsOrm.g, max(zsOrm.g, .66), wz[4]), clamp(zsOrm.g, .34, .62), zsSkin); if (zsAuge > .5) zsOrm.g = .10;
  float edge = smoothstep(.55, .95, zg.g + (1. - zsAO) * .35) , wr = uWear * (smoothstep(.52, .75, zn.g) * .55 + zn.a * .9 * uWear); c0 = mix(c0, mix(vec3(dot(c0, vec3(.33))) * 1.35 + .02, c0 * 1.4, .4), clamp(wr, 0., .8) * cloth);
  float dl = uDirt * (smoothstep(1.35, .0, vBP.y) * .75 + .35) * smoothstep(.25, .72, zg.r + (1. - zsAO) * .5); c0 = mix(c0, vec3(.052, .040, .027) * (.7 + zn.g * .8), clamp(dl, 0., .88)); zsOrm.g = mix(zsOrm.g, .95, dl * .7);
  { float l = dot(c0, vec3(.2126, .7152, .0722)); c0 = max(vec3(0.), mix(vec3(l), c0, 1. + (1. - uFigK) * .5)); }
  diffuseColor.rgb = c0;
}
#endif
diffuseColor.rgb *= vP0.rgb;
{ // Schmutz, Brand, Blut
  float dl = vP2.z * smoothstep(1.1, .0, vBP.y) * smoothstep(.3, .75, zg.r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.045, .037, .027), clamp(dl, 0., .85));
  float ch = vP4.x * smoothstep(.75 - vP4.x * .8, .95 - vP4.x * .5, zg.r * .6 + zn.g * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .010, .009), clamp(ch, 0., .95));
  float b = vP2.y; zsBlood = b <= 0. ? 0. : smoothstep(1.02 - b * .75, 1.12 - b * .55, zg.r * .62 + zn.g * .38 + zn.b * .35 * b);
#ifdef ZS_CUT
  if (vCut > -.999) zsBlood = max(zsBlood, smoothstep(-.75, -.12, vCut + (zn.g - .5) * .7));
  zsFlesh = gl_FrontFacing ? 0. : 1.;
#endif
  vec3 bc = mix(vec3(.115, .006, .004), vec3(.028, .003, .002), smoothstep(.35, .7, zn.g)); diffuseColor.rgb = mix(diffuseColor.rgb, bc, zsBlood * .93);
  if (zsFlesh > .5) { float m = texture2D(uNoise, vMapUv * 11.).g; diffuseColor.rgb = mix(vec3(.16, .012, .010), vec3(.33, .06, .045), smoothstep(.45, .7, m)); if (vCut < -.42) diffuseColor.rgb *= .18; }
  zsWet = vP2.x; diffuseColor.rgb *= 1. - .38 * zsWet;
}
`;
// Gewebe und Poren: Tangentenrahmen aus den Ableitungen, damit es auf der bewegten Figur stimmt
const FNRM = `
#include <normal_fragment_maps>
#if defined( ZS_CUSTOM ) && defined( ZS_FEIN )
{ vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition), c1 = cross(q1, normal), c0 = cross(normal, q0), T = c1 * zsFd.x + c0 * zsFd.z, B = c1 * zsFd.y + c0 * zsFd.w; float dt = max(dot(T, T), dot(B, B)); if (dt > 0.) { dt = inversesqrt(dt); normal = normalize(T * (zsFn.x * dt) + B * (zsFn.y * dt) + normal); } }
#endif
`;
// Haut: Licht dringt ein, die Schattengrenze wird weich und rötlich
const FSKIN = `
{ float z = dot(reflectedLight.directDiffuse, vec3(.2126, .7152, .0722)); if (z > .19) { float k = .19 * (1. + log(z / .19) * .66) / z; reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= mix(1., k, .7); } }   // dicht an Lampen nicht ausbrennen
#ifdef ZS_CUSTOM
{ reflectedLight.directDiffuse *= uFigK; reflectedLight.indirectDiffuse *= uFigK; reflectedLight.directSpecular *= uFigK; reflectedLight.indirectSpecular *= uFigK; }   // Spielfigur hebt sich dunkler und satter vom hellen Boden ab
#endif
`;
const FDIR = `
#ifdef ZS_CUSTOM
void zsDirect(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
  RE_Direct_Physical(l, p, n, v, cn, m, r); if (zsSkin < .02) return;
  float d = dot(n, l.direction); vec3 w = vec3(.34, .22, .17), k = saturate((d + w) / (1. + w)); k *= k * vec3(.97, .93, .91); r.directDiffuse += (k - saturate(d)) * zsSkin * l.color * BRDF_Lambert(m.diffuseColor);   // Streulicht unter der Haut, Rot dringt am weitesten
}
#undef RE_Direct
#define RE_Direct zsDirect
#endif
`;
const FROUGH = `float roughnessFactor = mix(zsOrm.g, .28, zsBlood * .8 * step(.01, zsBlood)); roughnessFactor = mix(roughnessFactor, .30, zsFlesh); roughnessFactor = clamp(mix(roughnessFactor, roughnessFactor * .42, zsWet), .08, 1.);`;
const FMETAL = `float metalnessFactor = zsOrm.b * (1. - zsBlood) * (1. - zsFlesh);`;
const FEND = `
{ // Randlicht + Trefferblitz
  float nv = 1. - saturate(dot(normal, normalize(vViewPosition))), f = nv * nv * nv; vec3 wn = inverseTransformDirection(normal, viewMatrix);
  outgoingLight += (vProbe * 1.4 + vec3(.006, .009, .013)) * f * saturate(dot(wn, uSkyDir) * .8 + .35) * uRim * uRimK * zsAO;
  outgoingLight += vP1.rgb * (f * 2.2 + .10); outgoingLight += vec3(.12, .42, 1.) * vP4.y * (.25 + 1.6 * (1. - nv) * (1. - nv)) * (.7 + .3 * sin(uTime * 23. + vBP.y * 9.));
  outgoingLight = mix(outgoingLight, vec3(1.0, .30, .22) * (.35 + f), vP0.a * .75);
}
#include <opaque_fragment>
`;

function std(sh, own, cut, custom) {
  return s => {
    Object.assign(s.uniforms, sh, own); patchVertex(s, true);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS + DITHER + HAAR).replace('#include <map_fragment>', FMAP).replace('#include <roughnessmap_fragment>', FROUGH).replace('#include <metalnessmap_fragment>', FMETAL)
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + FDIR).replace('#include <normal_fragment_maps>', FNRM).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + FSKIN).replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + PROBE_F + PROBE_S).replace('#include <opaque_fragment>', FEND);
  };
}
const AVG = [[.045, .05, .055], [.09, .075, .05], [.16, .13, .08], [.03, .028, .025], [.03, .022, .016], [.42, .27, .19]];

export function makeMaterials(sh, glb, rig, { custom, normal, fein }) {
  const own = { uOrm: { value: glb.orm }, uRim: { value: rig.rim ?? 1 } };
  if (custom) {
    const av = glb.info.zoneAvg || AVG, blk = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, THREE.RGBAFormat); blk.needsUpdate = true;
    Object.assign(own, { uMask: { value: glb.mask || blk }, uZCol: { value: av.map(() => new THREE.Color()) }, uZOn: { value: [0, 0, 0, 0, 0, 0] }, uZAvg: { value: av.map(c => new THREE.Vector3(...c)) }, uZCamo: { value: [0, 0, 0, 0, 0, 0] }, uPat: { value: blk }, uC2: { value: new THREE.Color() }, uC3: { value: new THREE.Color() }, uCamo: { value: new THREE.Vector2(0, 2) }, uDirt: { value: 0 }, uWear: { value: 0 }, uHide: { value: 0 }, uBadge: { value: blk }, uBadgeM: { value: new THREE.Matrix4() }, uBadgeOn: { value: 0 } });
  }
  const mk = cut => {
    const m = new THREE.MeshStandardMaterial({ map: glb.map, normalMap: normal ? glb.normal : null, roughness: 1, metalness: 0, side: cut ? THREE.DoubleSide : THREE.FrontSide, shadowSide: cut ? THREE.DoubleSide : THREE.BackSide }); m.normalScale.set(1, 1); m.alphaToCoverage = !!glb.haar;
    m.defines = { ...m.defines }; if (cut) m.defines.ZS_CUT = 1; if (glb.haar) m.defines.ZS_HAAR = 1; if (custom) m.defines.ZS_CUSTOM = 1; if (custom && fein) m.defines.ZS_FEIN = 1; m.onBeforeCompile = std(sh, own, cut, custom); m.customProgramCacheKey = () => 'zsChar' + (cut ? 1 : 0) + (custom ? 1 : 0) + (fein ? 1 : 0) + (glb.haar ? 1 : 0); return m;
  };
  const out = { opaque: mk(false), cut: mk(true), own, setNormal(on) { for (const m of [out.opaque, out.cut]) { const n = on ? glb.normal : null; if (m.normalMap !== n) { m.normalMap = n; m.needsUpdate = true; } } } };
  if (custom) {
    const Z = ['top', 'pants', 'vest', 'gloves', 'hair', 'skin'];
    out.customize = cfg => {
      const z = cfg.zones || {}, c = cfg.camo || {}, on = c.on || {}; Z.forEach((k, i) => { const v = z[k]; own.uZOn.value[i] = v ? 1 : 0; if (v) own.uZCol.value[i].set(v); own.uZCamo.value[i] = i < 4 && on[k] !== false && (on[k] || i < 3) ? 1 : 0; });
      const has = c.pattern && c.pattern !== 'none'; own.uCamo.value.set(has ? c.strength ?? .8 : 0, 2.1 / (c.scale || 1)); if (has) own.uPat.value = patternTex(c.pattern); own.uC2.value.set(c.c2 || '#4a3a26'); own.uC3.value.set(c.c3 || '#1e221b'); own.uDirt.value = cfg.dirt || 0; own.uWear.value = cfg.wear || 0;
    };
    out.setBadge = (canvas, m4) => { if (!canvas) { own.uBadgeOn.value = 0; return; } const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.flipY = true; own.uBadge.value = t; own.uBadgeM.value.copy(m4); own.uBadgeOn.value = 1; };
    out.hideHair = v => { own.uHide.value = v ? (glb.info.hairY || 1e3) + (v === true ? 0 : v) : 0; };
  }
  return out;
}

// Schattenmaterialien (Richtung/Spot: d, Punkt: p; c = mit Schnitt/Dither)
export function makeDepth(sh, haar) {
  if (sh._depth && !haar) return sh._depth;
  const mk = (M, cut) => { const m = new M(cut ? { side: THREE.DoubleSide } : {}); m.defines = { ...(m.defines || {}) }; if (cut) m.defines.ZS_CUT = 1;
    m.onBeforeCompile = s => { s.uniforms.uBones = sh.uBones; s.uniforms.uNoise = sh.uNoise; if (haar) s.uniforms.uHaar = { value: haar }; patchVertex(s, false); s.fragmentShader = s.fragmentShader.replace('void main() {', DITHER + 'uniform sampler2D uNoise; varying vec2 zsUv; varying float vCut; varying float vOp;\n' + (haar ? 'uniform sampler2D uHaar;\n' : '') + 'void main() {\n' + (haar ? 'if (zsUv.x > .7495 && zsUv.y > .666 && zsUv.y < .917 && (zsUv.x < .875 ? texture2D(uHaar, zsUv, -1.).a < .5 || zsUv.y > .8333 : zsUv.y < .8333)) discard;\n' : '') + FCUT); }; m.customProgramCacheKey = () => 'zsDepth' + M.name + (cut ? 1 : 0) + (haar ? 'h' : ''); return m; };
  const all = { d: mk(THREE.MeshDepthMaterial, 0), dc: mk(THREE.MeshDepthMaterial, 1), p: mk(THREE.MeshDistanceMaterial, 0), pc: mk(THREE.MeshDistanceMaterial, 1) }; if (haar) return all;
  return Object.defineProperty(sh, '_depth', { value: all, enumerable: false })._depth;
}

// starre Teile mit demselben Sondenlicht
export function makeGearMaterial(sh, o) {
  const m = new THREE.MeshStandardMaterial({ map: o.map || null, normalMap: o.normal || null, color: o.color ? new THREE.Color(o.color[0], o.color[1], o.color[2]) : 0xffffff, roughness: o.rough ?? 1, metalness: o.metal ?? 1, side: o.double ? THREE.DoubleSide : THREE.FrontSide, transparent: !!o.alpha, opacity: o.alpha && o.color ? o.color[3] : 1 }); if (o.emissive) m.emissive.fromArray(o.emissive);
  const own = { uOrmG: { value: o.orm } }, has = !!o.orm; if (!has && o.metal === undefined) m.metalness = 0;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uProbe: sh.uProbe, uProbeBox: sh.uProbeBox, uProbeK: sh.uProbeK, uFill: sh.uFill }, own);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + PROBE_V).replace('#include <begin_vertex>', '#include <begin_vertex>\nzsProbe((modelMatrix * vec4(position, 1.)).xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vProbe; varying vec2 vPGrad; uniform sampler2D uOrmG; float zsAO = 1.; vec3 zsO = vec3(1.);');
    if (has) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nzsO = texture2D(uOrmG, vMapUv).rgb; zsAO = zsO.r;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * zsO.g;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * zsO.b;');
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', '#include <lights_fragment_begin>\n' + PROBE_F + PROBE_S);
  }; m.customProgramCacheKey = () => 'zsGear' + (has ? 1 : 0); return m;
}
