// Material der Karte: ein Shader für alles (Texturschichten im Array, Lightmap aus/an, Nässe, Wandausblendung, Unterwasser).
import * as THREE from '../../vendor/three.module.js';
import { GLOW } from './water.js';
export const MAX_LAMPS = 8, MAX_LAYERS = 20;

/** Uniforms, die alle Kartenmaterialien teilen. GFX darf uPlanar/uPlanarOn/uPlanarMat/uRain setzen. */
export function levelUniforms() {
  const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
  return {
    uTime: { value: 0 }, uPower: { value: 0 }, uFlick: { value: 1 },
    uAlb: { value: null }, uNrm: { value: null }, uDet: { value: null }, uLite: { value: 0 }, uLM: { value: null }, uLMRange: { value: 6 }, uLMGain: { value: new THREE.Vector2(1, 1) },
    uLayerCol: { value: Array.from({ length: MAX_LAYERS }, () => new THREE.Vector4(.3, .3, .3, .8)) }, uLayerPar: { value: v4(MAX_LAYERS) }, // x Metall, y Normalstärke, z Kachelgröße (m), w mittlere Helligkeit
    uLayerDet: { value: v4(MAX_LAYERS) }, uLayerPom: { value: new Array(MAX_LAYERS).fill(0) }, // Feinzeichnung (Schicht, Wiederholung, Farbe, Relief), Parallaxentiefe in m
    uProbe: { value: null }, uProbeR: { value: new THREE.Vector4(0, 0, 1, 1) }, uProbeGain: { value: 1 },
    uCutP: { value: new THREE.Vector4(0, 0, 0, 0) }, uCutC: { value: new THREE.Vector3(0, 20, 0) },
    uLampP: { value: v4(MAX_LAMPS) }, uLampC: { value: v4(MAX_LAMPS) }, uLampB: { value: v4(MAX_LAMPS) },
    uWaterY: { value: -.45 }, uPoolGlow: { value: 1 }, uFull: { value: 0 }, uPools: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uRain: { value: 1 }, uWet: { value: 1 },
    uPlanar: { value: null }, uPlanarOn: { value: 0 }, uDecal: { value: null },
    uWind: { value: new THREE.Vector4(.8, .3, 1, 0) },
  };
}

const VERT_PARS = /* glsl */`
attribute float aLayer; attribute float aFlag; attribute vec2 aUv; attribute vec4 aTint, aux0, aux1;
varying vec2 vUvL; flat varying float vLayer; flat varying float vFlag; varying vec4 vTint; varying vec4 vLitA; varying vec4 vLitB; varying vec3 vWP; varying vec3 vWN;
uniform float uTime; uniform vec4 uWind;
`;
const VERT_MAIN = /* glsl */`
#include <begin_vertex>
vUvL = aUv * LV_UVSCALE; vLayer = floor(aLayer + .5); vFlag = floor(aFlag * LV_FLAGSCALE + .5); vTint = aTint;
vLitA = aux0; vLitB = aux1;
if (vFlag == 1.) { vLitA = vec4((aux0.x * 65280. + aux0.y * 255.) / 65535., (aux0.z * 65280. + aux0.w * 255.) / 65535., floor(aux1.x * 255. + .5), 0.); }
`;
const VERT_WORLD = /* glsl */`
#include <project_vertex>
vec4 lvw = vec4(transformed, 1.);
vec3 lvn = objectNormal;
#ifdef USE_INSTANCING
  lvw = instanceMatrix * lvw; lvn = mat3(instanceMatrix) * lvn;
#endif
lvw = modelMatrix * lvw; vWN = normalize(mat3(modelMatrix) * lvn);
#ifdef LV_WIND
  float lvk = aTint.a * uWind.z;
  float lvs = sin(uTime * 1.7 + lvw.x * .7 + lvw.z * .5) * .6 + sin(uTime * 3.9 + lvw.x * 2.1 - lvw.z * 1.3) * .3 + .35;
  lvw.xz += uWind.xy * lvs * lvk;
  mvPosition = viewMatrix * lvw; gl_Position = projectionMatrix * mvPosition;
#endif
vWP = lvw.xyz;
`;
const FRAG_PARS = /* glsl */`
precision highp sampler2DArray;
varying vec2 vUvL; flat varying float vLayer; flat varying float vFlag; varying vec4 vTint; varying vec4 vLitA; varying vec4 vLitB; varying vec3 vWP; varying vec3 vWN;
uniform float uTime, uPower, uFlick, uLMRange, uProbeGain, uWaterY, uPoolGlow, uRain, uWet, uPlanarOn;
uniform vec2 uLMGain; uniform float uFull; uniform vec4 uPools[2];
${GLOW}
uniform vec4 uLayerCol[${MAX_LAYERS}]; uniform vec4 uLayerPar[${MAX_LAYERS}];
uniform sampler2D uProbe; uniform vec4 uProbeR;
uniform vec4 uCutP; uniform vec3 uCutC;
uniform vec4 uLampP[${MAX_LAMPS}]; uniform vec4 uLampC[${MAX_LAMPS}]; uniform vec4 uLampB[${MAX_LAMPS}];
uniform vec4 uGlow;
#ifdef LV_TEX
uniform sampler2DArray uAlb; uniform sampler2DArray uNrm; uniform float uLite;
#ifdef LV_DETAIL
uniform sampler2DArray uDet;
#endif
 uniform vec4 uLayerDet[${MAX_LAYERS}]; uniform float uLayerPom[${MAX_LAYERS}];
#endif
#ifdef LV_BAKED
uniform sampler2DArray uLM;
#endif
#ifdef LV_DECAL
uniform sampler2D uDecal;
#endif
#ifdef LV_PLANAR
uniform sampler2D uPlanar;
#endif
float lvHash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float lvNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(lvHash(i), lvHash(i + vec2(1, 0)), f.x), mix(lvHash(i + vec2(0, 1)), lvHash(i + vec2(1, 1)), f.x), f.y); }
vec3 lvDec(vec3 c) { return c * c * c * uLMRange; }
vec3 lvProbe(vec2 xz) { return texture2D(uProbe, (xz - uProbeR.xy) / uProbeR.zw).rgb * uProbeGain; }
float lvIGN(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void lvCut(vec3 w, float wide) {
  float lo = mix(.95, .5, wide); if (uCutP.w <= 0. || w.y < lo) return;
  vec3 P0 = uCutP.xyz + vec3(0., .9, 0.), d = uCutC - P0; float t = dot(w - P0, d) / dot(d, d);
  if (t <= .015) return;
  vec3 q = w - (P0 + d * t); q.x *= mix(1., .75, wide);
  float R = mix(1.05, 2.7, wide) * (1. - t * .75), k = (1. - smoothstep(R * .88, R, length(q))) * smoothstep(lo, lo + .3, w.y) * smoothstep(.015, .05, t);
  if (k * uCutP.w * 1.03 > lvIGN(gl_FragCoord.xy)) discard;
}
`;
// Albedo, Rauheit, Metall, Nässe
const FRAG_COLOR = /* glsl */`
#include <color_fragment>
#ifdef LV_TEX
if (uLite > .5 && vWP.y < -.03) discard; // Beckeninneres gehört nicht ins Spiegelbild
#endif
#ifndef LV_NOCUT
lvCut(vWP, vFlag == 2. ? 1. : vLitB.a);
#endif
int lvL = int(vLayer); vec4 lvPar = uLayerPar[lvL]; vec3 lvLight = vec3(0.); vec3 lvEmis = vec3(0.); float lvRough = .8, lvWet = 0., lvPud = 0., lvOut = 0.; vec2 lvNxy = vec2(0.);
vec3 lvAlb, lvTex = vec3(1.); float lvDirt = 0., lvMac = 1.;
#ifdef LV_DECAL
  vec4 lvD = texture2D(uDecal, vUvL); diffuseColor.a = lvD.a * vTint.a; if (diffuseColor.a < .02) discard;
  lvAlb = lvD.rgb * lvD.rgb; lvAlb *= vTint.rgb * 2.; lvRough = .75;
#else
  #ifdef LV_TEX
    vec2 lvUV = vUvL, lvGx = dFdx(vUvL), lvGy = dFdy(vUvL); float lvCav = 1.;
    #ifdef LV_MACRO
    vec2 mp = vec2(vWP.x + vWP.z * step(abs(vWN.y), .5), abs(vWN.y) > .5 ? vWP.z : vWP.y); float mk = smoothstep(.44, .56, lvNoise(mp * .31 + 3.7) + (lvNoise(mp * 2.3) - .5) * .35); vec2 lvO2 = vec2(.5, .375);
    #ifdef LV_POM
    float lvPm = uLayerPom[lvL];
    if (vFlag == 1. && lvPm > 0. && uLite < .5) { // Parallaxe: Sichtstrahl durch das Höhenfeld (B der Normalschicht), Tiefe in Metern
      vec3 V = cameraPosition - vWP; float vd = length(V); V /= vd; vec3 Ng = normalize(vWN), q0 = dFdx(vWP), q1 = dFdy(vWP), cu = cross(q1, Ng), cv = cross(Ng, q0); float dt = dot(q0, cu);
      if (abs(dt) > 1e-12) {
        float vn = max(dot(V, Ng), .25); vec3 S = -(V - Ng * dot(V, Ng)) / vn * lvPm; vec2 st = vec2(dot(S, cu * lvGx.x + cv * lvGy.x), dot(S, cu * lvGx.y + cv * lvGy.y)) / dt;
        vec2 u0 = vUvL + (mk > .5 ? lvO2 : vec2(0.)); const int NS = 12; float ds = 1. / floor(mix(12., 7., vn)), d = 0., hp = 1. - textureGrad(uNrm, vec3(u0, vLayer), lvGx, lvGy).b, dp = 0., h = hp; bool hit = false;
        for (int i = 0; i < NS; i++) { if (d >= h) { hit = true; break; } dp = d; hp = h; d += ds; h = 1. - textureGrad(uNrm, vec3(u0 + st * d, vLayer), lvGx, lvGy).b; }
        float a = h - d, b = hp - dp; d = d - ds * clamp(a / min(a - b, -1e-4), 0., 1.); d = clamp(d, 0., 1.); lvUV += st * d; lvCav = 1. - .5 * smoothstep(.45, 1., d);
      }
    }
    #endif
    #endif
    vec4 lvT = textureGrad(uAlb, vec3(lvUV, vLayer), lvGx, lvGy); vec3 lvNt = textureGrad(uNrm, vec3(lvUV, vLayer), lvGx, lvGy).rgb;
    #ifdef LV_MACRO
    if (vFlag == 1.) { // gegen sichtbare Wiederholung: zweite, versetzte Probe über Rauschen gemischt
      if (mk > .002) { vec2 u2 = lvUV + lvO2; lvT = mix(lvT, textureGrad(uAlb, vec3(u2, vLayer), lvGx, lvGy), mk); lvNt = mix(lvNt, textureGrad(uNrm, vec3(u2, vLayer), lvGx, lvGy).rgb, mk); }
      float dr = lvNoise(mp * .47 + 11.) * .5 + lvNoise(mp * 1.31) * .27 + lvNoise(mp * 3.7) * .15 + lvNoise(mp * 11.3) * .08; lvDirt = smoothstep(.46, .74, dr); lvMac = .8 + .42 * lvNoise(mp * .19 + 40.);
    }
    #endif
    lvT.rgb *= lvCav;
    #ifdef LV_DETAIL
    { // Feinzeichnung: dieselbe Art Oberfläche noch einmal viel kleiner gekachelt, nur als Abweichung vom Mittelwert
      vec4 dp = uLayerDet[lvL]; if (dp.z + dp.w > 0. && uLite < .5) { mat2 rm = mat2(.857, .515, -.515, .857) * dp.y; vec2 ud = rm * lvUV, dx = rm * lvGx, dy = rm * lvGy;
        vec3 dc = textureGrad(uDet, vec3(ud, dp.x), dx, dy).rgb; vec2 dn = dc.rg * 2. - 1.; float dl = dc.b * 2.;
        lvT.rgb *= mix(1., clamp(dl, .35, 1.9), dp.z); lvNt.rg += transpose(mat2(.857, .515, -.515, .857)) * dn * dp.w * .5; }
    }
    #endif
    lvAlb = lvT.rgb * lvMac * mix(vec3(1.), vec3(.50, .43, .33), lvDirt * .8); lvTex = lvT.rgb; lvRough = clamp(lvT.a + lvDirt * .22, 0., 1.);
    lvNxy = (lvNt.rg * 2. - 1.) * lvPar.y;
  #else
    lvAlb = uLayerCol[lvL].rgb; lvRough = uLayerCol[lvL].a;
  #endif
  lvAlb *= vTint.rgb * 2.;
#endif
float lvMetal = lvPar.x * (1. - smoothstep(.55, .8, lvRough));
vec3 lvN0 = normalize(vWN);
if (vFlag == 2.) { lvEmis = mix(vLitA.rgb * vLitA.rgb * vLitA.a, vLitB.rgb * vLitB.rgb * vLitB.a, uPower * uFlick) * 12. * lvTex; }
else if (vFlag == 4.) { lvEmis = uGlow.rgb * uGlow.w * lvTex * (vTint.rgb * 2.); }
#ifdef LV_BAKED
else if (vFlag == 1.) { vec3 a = lvDec(texture(uLM, vec3(vLitA.xy, vLitA.z)).rgb) * uLMGain.x, b = lvDec(texture(uLM, vec3(vLitA.xy, vLitA.z + LV_PAGES)).rgb) * uLMGain.y; lvLight = mix(a, b, uPower * uFlick); }
else if (vFlag == 0.) { lvLight = mix(lvDec(vLitA.rgb) * uLMGain.x, lvDec(vLitB.rgb) * uLMGain.y, uPower * uFlick); }
#endif
if (vFlag >= 2.) { vec2 q = vWP.xz + lvN0.xz * .7; lvLight = lvProbe(q) * (.62 + .38 * lvN0.y) * smoothstep(-1.5, .6, vWP.y + .9); }
// Nässe: Pfützenmaske aus Rauschen, tint.a = Nässe der Fläche
if (lvN0.y > .92 && vWP.y < .06 && vWP.y > -.2) {
  float n = lvNoise(vWP.xz * .43) * .6 + lvNoise(vWP.xz * 1.17 + 7.3) * .28 + lvNoise(vWP.xz * 4.1) * .12;
  #ifdef LV_DECAL
  lvWet = vTint.b * 0.;
  #else
  lvWet = vTint.a * uWet;
  #endif
  lvPud = smoothstep(.0, .095, n - (.90 - lvWet * .40)) * step(.01, lvWet);
  lvPud *= 1. - smoothstep(.5, .9, length(lvNxy)) * .5;
}
float lvDamp = clamp(lvWet * .55 + lvPud, 0., 1.);
lvAlb *= mix(1., .58, lvDamp); lvRough = mix(mix(lvRough, lvRough * .72, lvWet), .07, lvPud); lvMetal *= 1. - lvPud;
// Unterwasser: Blaufilter + Kaustik
if (uFull > .5) {
  vec4 R = vWP.x < (uPools[0].z + uPools[1].x) * .5 ? uPools[0] : uPools[1];
  if (vWP.y < uWaterY) { // Licht der Brennelemente; Tiefe, Färbung und Lichtnetze rechnet water.js
    vec3 g = vec3(0.); for (int i = 0; i < 5; i++) { vec3 l = glowSrc(i, R) - vWP; float d2 = dot(l, l); g += vec3(.16, .52, 1.) * exp(-sqrt(d2) * vec3(.5, .18, .08)) * (.30 + .70 * max(dot(lvN0, l) / sqrt(d2 + .01), 0.)) / (d2 + .8); }
    lvLight = lvLight * vec3(.20, .25, .30) + g * uPoolGlow * 1.5;
    if (abs(vWP.y + 3.59) < .04 && lvN0.y > .5) { // Zellen der Gestelle leuchten von innen
      vec2 c = (R.xy + R.zw) * .5, l = (vWP.xz - c) / 1.18 + floor((R.zw - R.xy - .7) / 1.18) * .5, id = floor(l), ce = floor((fract(l) * 1.18 - .07) / .1733);
      float h = fract(sin(dot(id * 6. + ce, vec2(12.9898, 78.233)) + R.x) * 43758.5453), k = smoothstep(.05, .02, dot(lvAlb, vec3(.33))), e = exp(-dot(vWP.xz - c, (vWP.xz - c) * vec2(.16, .055)));
      lvEmis += vec3(.03, .30, 1.) * k * (.10 + 1.0 * h * h * h) * (.25 + e) * uPoolGlow * .8; }
    lvEmis *= vec3(.8, 1.1, 1.3) * uPoolGlow; lvRough = max(lvRough, .55);
  } else if (vWP.y > .12 && vWP.y < 5.) { // tanzendes Licht an Geländer, Kran und Wänden
    vec2 q = max(max(R.xy - vWP.xz, vWP.xz - R.zw), 0.); float d = length(q); if (d < 4.) { vec2 w = vWP.xz * 1.1 + vWP.y * vec2(.9, 1.3); float t = uTime * .35, a = abs(lvNoise(w + vec2(t, -t * .7)) * 2. - 1.), b = abs(lvNoise(w * 1.7 + vec2(-t * .8, t)) * 2. - 1.); float k = pow(1. - min(a, b), 7.); lvLight += vec3(.012, .085, .23) * uPoolGlow * (.35 + 1.5 * k) * (1. - d / 4.) * (1. - vWP.y / 5.) * (.6 - .4 * lvN0.y); }
  } else if (vWP.y < -.02) lvAlb *= mix(1., .45, smoothstep(-.24, -.38, vWP.y));
}
else if (vWP.y < uWaterY) { float dd = uWaterY - vWP.y; vec2 c = vWP.xz * 1.3 + vWP.y * .6; float k = abs(sin(c.x * 2.1 + uTime * .7 + sin(c.y * 1.7 - uTime * .5) * 1.4)) * abs(sin(c.y * 2.3 - uTime * .6 + sin(c.x * 1.9 + uTime * .4) * 1.3));
  k = pow(max(1. - k, 0.), 5.); lvAlb *= exp(-dd * vec3(.42, .1, .03)); lvLight *= vec3(.55, .9, 1.25) * (1. + k * 1.6); lvLight += vec3(.02, .16, .5) * uPoolGlow * exp(-abs(dd - 4.2) * .45) * .6; }
diffuseColor.rgb = lvAlb;
`;
const FRAG_NORMAL = /* glsl */`
#include <normal_fragment_maps>
{
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUvL), s1 = dFdy(vUvL);
  vec3 q1p = cross(q1, normal), q0p = cross(normal, q0); vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
  float det = max(dot(T, T), dot(B, B)), sc = det == 0. ? 0. : inversesqrt(det);
  vec2 nxy = lvNxy * (1. - lvPud * .97);
  if (lvPud > .01 && uRain > 0.) { // Regenringe
    vec2 g = vWP.xz * 5.5, id = floor(g); float ph = fract(uTime * 1.1 + lvHash(id) * 7.); vec2 cc = fract(g) - .5 - (vec2(lvHash(id + 3.1), lvHash(id + 9.7)) - .5) * .5; float r = length(cc);
    nxy += cc / max(r, .01) * sin((r - ph * .5) * 42.) * (1. - smoothstep(.0, .09, abs(r - ph * .5))) * (1. - ph) * .28 * uRain * lvPud * lvOut;
  }
  vec3 nD = normalize(T * (nxy.x * sc) + B * (nxy.y * sc) + normal * sqrt(max(0., 1. - min(1., dot(nxy, nxy)))));
  // Relief im gebackenen Licht: schwache feste Hauptrichtung
  vec3 kd = normalize((viewMatrix * vec4(-.45, .75, -.35, 0.)).xyz);
  lvLight *= clamp(1. + dot(nD - normal, kd) * 1.5, .25, 1.9);
  normal = nD;
}
`;
const FRAG_LIGHT = /* glsl */`
#include <lights_fragment_maps>
irradiance += lvLight * PI;
`;
const FRAG_END = /* glsl */`
#include <lights_fragment_end>
{ // Glanz der gebackenen Lampen + Umgebungsspiegelung über die Sonde
  vec3 V = normalize(cameraPosition - vWP), Nw = inverseTransformDirection(normal, viewMatrix), R = reflect(-V, Nw);
  float ndv = clamp(dot(Nw, V), .001, 1.), a = max(material.roughness, .13); a *= a; float a2 = a * a; vec3 F0 = material.specularColorBlended; vec3 spec = vec3(0.);
  for (int i = 0; i < LV_LAMPS; i++) {
    if (uLampC[i].w <= 0.) continue; vec4 b = uLampB[i]; if (vWP.x < b.x || vWP.z < b.y || vWP.x > b.z || vWP.z > b.w) continue;
    vec3 L = uLampP[i].xyz - vWP; vec3 cr = dot(L, R) * R - L; L += cr * clamp(uLampP[i].w / max(length(cr), .001), 0., 1.); float d2 = dot(L, L); L *= inversesqrt(d2);
    vec3 H = normalize(L + V); float nh = clamp(dot(Nw, H), 0., 1.), nl = clamp(dot(Nw, L), 0., 1.), vh = clamp(dot(V, H), 0., 1.); float q = nh * nh * (a2 - 1.) + 1.;
    spec += uLampC[i].rgb * (nl * a2 / (4. * q * q * max(nl, .15) * max(ndv, .25)) / (d2 + .4) * smoothstep(.1, .8, d2)) * (F0 + (1. - F0) * pow(1. - vh, 5.));
  }
  float gl = 1. - material.roughness; vec3 F = F0 + (max(vec3(gl), F0) - F0) * pow(1. - ndv, 5.);
  vec3 env = lvProbe(vWP.xz + R.xz * (R.y > 0. ? 3. : 1.)) * mix(.35, .8, clamp(R.y, 0., 1.)) * gl;
  #ifdef LV_PLANAR
  if (uPlanarOn > 0. && lvDamp > .02) { vec2 suv = gl_FragCoord.xy / vec2(textureSize(uPlanar, 0)); }
  #endif
  if (vWP.y < uWaterY) { reflectedLight.directSpecular *= 0.; if (uFull > .5) { reflectedLight.directDiffuse *= vec3(.18, .24, .30); spec *= 0.; env *= .2; } } // kein Lampenglanz auf dem Stahl unter Wasser
  reflectedLight.indirectSpecular += min(spec, vec3(24.)) * clamp(dot(lvLight, vec3(6.)) + .15, 0., 1.) + env * F * 2.2;
}
`;

/** Kartenmaterial erzeugen. opts: {tex, baked, pages, decal, wind, lamps, glow, double, nocut} */
export function levelMaterial(U, opts = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, side: opts.double ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.DoubleSide });
  const glow = opts.glow || { value: new THREE.Vector4(0, 0, 0, 0) };
  const D = m.defines = { ...m.defines, LV_LAMPS: Math.min(MAX_LAMPS, opts.lamps ?? 5), LV_PAGES: (opts.pages || 1).toFixed(1), LV_FLAGSCALE: '127.', LV_UVSCALE: (opts.uvScale || 1).toFixed(1) };
  if (opts.tex) D.LV_TEX = ''; if (opts.baked) D.LV_BAKED = ''; if (opts.wind) D.LV_WIND = ''; if (opts.nocut) D.LV_NOCUT = ''; if (opts.macro) D.LV_MACRO = ''; if (opts.detail) D.LV_DETAIL = ''; if (opts.pom) D.LV_POM = '';
  if (opts.decal) { D.LV_DECAL = ''; m.transparent = true; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }
  m.userData.glow = glow; m.userData.level = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U); sh.uniforms.uGlow = glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_PARS).replace('#include <begin_vertex>', VERT_MAIN).replace('#include <project_vertex>', VERT_WORLD);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(lvRough, .05, 1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = lvMetal;')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lvEmis + vec3(.010, .014, .021) * lvPud * mix(.35, 1., lvOut);')
      .replace('#include <lights_fragment_maps>', FRAG_LIGHT).replace('#include <lights_fragment_end>', FRAG_END);
    m.userData.shader = sh;
  };
  m.customProgramCacheKey = () => 'lv' + JSON.stringify(D);
  /** Feinzeichnung/Parallaxe nachträglich umschalten (Wechsel der Qualitätsstufe) */
  m.userData.setDetail = (detail, pom) => { if (!('LV_MACRO' in D)) return; const on = (k, v) => { if (v) D[k] = ''; else delete D[k]; }; on('LV_DETAIL', detail); on('LV_POM', pom); m.needsUpdate = true; };
  return m;
}

/** Beckenwasser: Wellen, blauer Schein, Glanz */
export function waterMaterial(U) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...U },
    vertexShader: `varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position,1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
    varying vec3 vWP; uniform float uTime, uPoolGlow; uniform vec4 uLampP[${MAX_LAMPS}]; uniform vec4 uLampC[${MAX_LAMPS}]; uniform vec4 uLampB[${MAX_LAMPS}];
    vec2 wv(vec2 p, vec2 d, float f, float s) { return d * cos(dot(p, d) * f + uTime * s); }
    void main() {
      vec2 p = vWP.xz; vec2 g = wv(p, vec2(.8, .6), 2.3, 1.1) * .5 + wv(p, vec2(-.5, .86), 3.7, 1.5) * .35 + wv(p, vec2(.2, -.98), 6.1, 2.1) * .22 + wv(p + g_o(p), vec2(-.9, -.4), 11., 3.1) * .14;
      vec3 N = normalize(vec3(-g.x * .055, 1., -g.y * .055)), V = normalize(cameraPosition - vWP); float f = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
      vec3 c = vec3(0.); for (int i = 0; i < ${MAX_LAMPS}; i++) { if (uLampC[i].w <= 0.) continue; vec4 b = uLampB[i]; if (vWP.x < b.x || vWP.z < b.y || vWP.x > b.z || vWP.z > b.w) continue; vec3 L = normalize(uLampP[i].xyz - vWP), H = normalize(L + V); c += uLampC[i].rgb * pow(max(dot(N, H), 0.), 1400.) * .12; } c = c / (1. + c * .9);
      float s = g.x * .5 + g.y * .5; vec3 glow = vec3(.01, .13, .42) * uPoolGlow * (.55 + .35 * s);
      gl_FragColor = vec4(c + glow * .55 + vec3(.03, .06, .09) * f, clamp(.16 + f * .6 + dot(c, vec3(.4)), 0., 1.));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace('void main() {', 'vec2 g_o(vec2 p) { return vec2(sin(p.y * 1.7 + uTime * .6), cos(p.x * 1.3 - uTime * .5)) * .4; }\n    void main() {'),
  });
}
