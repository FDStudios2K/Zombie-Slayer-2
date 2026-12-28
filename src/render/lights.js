// Licht: Taschenlampe (Schatten + Cookie), fester Licht-Pool für level.lights und Kampf-FX, Umgebungslicht,
// nasse Böden (Pfützen, Spiegelung). Anzahl der Lichter ist je Stufe konstant -> keine Shader-Neukompilierung im Spiel.
import * as THREE from '../../vendor/three.module.js';
export const NL = 8;                                 // Größe der gemeinsamen Licht-Uniforms (Partikel, Nebel, Pfützen)
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), C = new THREE.Color();

export function createLightUniforms(U) {
  U.uLP = { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -99, 0, 1)) };   // xyz, Reichweite
  U.uLC = { value: Array.from({ length: NL }, () => new THREE.Vector4()) };              // rgb * cd, Lampenradius
  U.uLD = { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -1, 0, -2)) };       // Richtung, cos außen (-2 = rundum)
  U.uLB = { value: Array.from({ length: NL }, () => new THREE.Vector4(-1e4, -1e4, 1e4, 1e4)) }; // Raumgrenzen x0,z0,x1,z1 (kein Durchscheinen durch Wände)
  U.uFP = { value: new THREE.Vector3(0, 1.5, 0) }; U.uFD = { value: new THREE.Vector3(0, 0, -1) };
  U.uFC = { value: new THREE.Vector3() }; U.uFA = { value: new THREE.Vector4(0.8, 0.95, 30, 1.2) }; // cos außen/innen, Reichweite, Abfall
  U.uAmb = { value: new THREE.Vector3(0.012, 0.016, 0.022) };
}
// Beleuchtung im Volumen/an Partikeln. LCOUNT per define.
export const LIGHT_GLSL = /* glsl */`
#ifndef LCOUNT
#define LCOUNT 8
#endif
uniform vec4 uLP[8]; uniform vec4 uLC[8]; uniform vec4 uLD[8]; uniform vec4 uLB[8]; uniform vec3 uFP,uFD,uFC,uAmb; uniform vec4 uFA;
float fxWin(float d,float r){ float x=d/r; x*=x; x=clamp(1.-x*x,0.,1.); return x*x; }
vec3 fxFlash(vec3 p){ vec3 l=p-uFP; float d=length(l)+1e-3; float c=dot(l/d,uFD);
  float s=smoothstep(uFA.x,uFA.y,c); float core=smoothstep(uFA.y,1.,c);
  return uFC*(s*(.16+.84*core*core))*fxWin(d,uFA.z)/pow(max(d,.7),uFA.w); }
vec3 fxPoints(vec3 p,out vec3 dir){ vec3 c=vec3(0.); dir=vec3(0.,.15,0.);
  for(int i=0;i<LCOUNT;i++){ vec3 l=uLP[i].xyz-p; float d2=dot(l,l); float d=sqrt(d2)+1e-3;
    vec3 k=uLC[i].rgb*(fxWin(d,uLP[i].w)/max(d2,.25)*smoothstep(uLD[i].w,uLD[i].w+.12,dot(-l/d,uLD[i].xyz))); vec2 bi=min(p.xz-uLB[i].xy,uLB[i].zw-p.xz); k*=clamp(min(bi.x,bi.y)*4.+1.,0.,1.); c+=k; dir+=l/d*dot(k,vec3(.3,.6,.1)); }
  return c; }`;

const hash = s => { let h = 7; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return (h >>> 0) % 1000 / 100; };
const n1 = x => Math.sin(x) * 0.5 + Math.sin(x * 2.37 + 1.3) * 0.3 + Math.sin(x * 5.11 + 4.1) * 0.2;

export function createLights(ctx) {
  const { G, scene, renderer, U } = ctx;
  const root = new THREE.Group(); root.name = 'gfxLights'; scene.add(root);
  const hemi = new THREE.HemisphereLight(0x8fa6c4, 0x26231f, 0.62); root.add(hemi);
  const fill = new THREE.PointLight(0xb4c6dd, 2.1, 9, 1.5); root.add(fill);

  // --- Taschenlampe ---
  const flash = new THREE.SpotLight(0xfff1dc, 0, 30, 0.62, 0.35, 1.2);
  flash.castShadow = true; flash.map = ctx.tex.cookie; flash.shadow.bias = -0.0022; flash.shadow.normalBias = 0.02;
  flash.shadow.camera.near = 0.3; root.add(flash, flash.target);
  const fl = {
    on: true, color: new THREE.Color(0xfff1dc), intensity: 250, tilt: -0.15, _k: 1, _p: new THREE.Vector3(0, 1.5, 0), _d: new THREE.Vector3(0, 0, -1),
    setPose(pos, dir) { fl._p.copy(pos); fl._d.copy(dir).normalize(); },
    setColor(c) { fl.color.set(c || 0xfff1dc); },
  };
  let malfunction = 0;

  // --- Pools ---
  let points = [], spots = [], lamps = [], fxs = [];
  let sources = [], dyn = [], timer = 0, power = 0, level = null;
  const focus = new THREE.Vector3();
  function slot(light) { return { light, src: null, next: null, k: 0 }; }
  function build(q) {
    for (const l of [points, spots, lamps, fxs]) for (const s of l) { root.remove(s.light); if (s.light.target) root.remove(s.light.target); if (s.light.shadow) s.light.shadow.dispose(); s.light.dispose(); }
    points = []; spots = []; lamps = []; fxs = [];
    if (flash.shadow.map) { flash.shadow.map.dispose(); flash.shadow.map = null; }
    flash.shadow.mapSize.set(q.shadow.flash, q.shadow.flash); flash.shadow.radius = q.shadow.radius;
    for (let i = 0; i < q.lights.points; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.position.y = -50; root.add(l); points.push(slot(l)); }
    for (let i = 0; i < q.lights.fx; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 2); l.position.y = -50; root.add(l); fxs.push({ light: l, i: 0, t: 0, d: 1, pow: 2, keep: false }); }
    let nl = q.shadow.lamps; if (renderer.capabilities.maxTextures < 24) nl = Math.min(nl, 1);
    for (let i = 0; i < nl + q.lights.spots; i++) {
      const l = new THREE.SpotLight(0xffffff, 0, 14, 1.05, 0.6, 2); l.position.y = -50; root.add(l, l.target);
      if (i < nl) { l.castShadow = true; l.shadow.mapSize.set(q.shadow.lampSize, q.shadow.lampSize); l.shadow.bias = -0.002; l.shadow.normalBias = 0.03; l.shadow.radius = 3.5; l.shadow.camera.near = 0.25; const sl = slot(l); sl.lamp = true; lamps.push(sl); }
      else spots.push(slot(l));
    }
    timer = 0;
  }
  const lum = s => s.lum;
  function prep(L) {
    C.set(L.color ?? 0xffe0b0);
    const s = { L, col: new THREE.Vector3(C.r, C.g, C.b), lum: 0, ph: hash(L.id ?? Math.random()), pos: L.pos, score: 0, cur: 0, taken: 0 };
    s.man = L.full !== undefined; s.base = s.man ? L.full : (L.intensity ?? 10); s.real = s.man ? Math.max(.0001, 1 - (L.baked || 0)) : 1; s.vk = 0;
    s.lum = (C.r * 0.3 + C.g * 0.6 + C.b * 0.1) * s.base; return s;
  }
  // aktuelle Helligkeit 0..1 einer Quelle (Flackern, Strom)
  function live(s, t) {
    const L = s.L; if (L.on === false) return 0; if (s.man) return L.level ?? 1;
    let k = 1; const p = s.ph;
    if (L.needsPower) k = level && typeof level.power === 'number' ? level.power : power;
    if (L.offWithPower) k = 1 - power;
    if (L.baked) k *= 0.4;                                  // schon in der Lightmap: nur noch Glanz/Figurenlicht
    switch (L.type) {
      case 'flicker': { const a = n1(t * 2.1 + p * 9), b = n1(t * 23 + p * 5); k *= a > 0.28 ? 0.12 + 0.75 * Math.max(0, b) : a > 0.12 ? 0.7 + 0.3 * b : 1; break; }
      case 'fire': k *= 0.82 + 0.20 * n1(t * 7.3 + p * 7) + 0.12 * n1(t * 17.7 + p); break;
      case 'emergency': k *= 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + p), 2); break;
      case 'pool': k *= 0.9 + 0.1 * Math.sin(t * 0.9 + p); break;
      case 'headlight': k *= n1(t * 1.3 + p) > 0.72 ? 0.35 + 0.4 * Math.abs(n1(t * 30)) : 1; break;
    }
    return k < 0 ? 0 : k;
  }
  const byScore = (a, b) => b.score - a.score;
  function assign(slots, ok) {
    const n = slots.length; if (!n) return;
    let c = 0;
    for (let i = 0; i < sources.length && c < n; i++) { const s = sources[i]; if (s.taken || s.score <= 0 || !ok(s)) continue; s.taken = 2; c++; }
    for (const sl of slots) { sl.next = null; if (sl.src && sl.src.taken === 2) { sl.next = sl.src; sl.src.taken = 1; } }
    for (let i = 0; i < sources.length; i++) {
      const s = sources[i]; if (s.taken !== 2) continue; s.taken = 1;
      for (const sl of slots) if (!sl.next) { sl.next = s; break; }
    }
  }
  const okLamp = s => (s.L.type === 'lamp' || s.L.type === 'flicker' || s.L.type === 'headlight') && s.pos.y > 0.4;
  const okSpot = s => !!s.L.dir && s.real > .02; const okAll = s => s.real > .02;
  function reassign() {
    for (const s of sources) {
      const dx = s.pos.x - focus.x, dz = s.pos.z - focus.z, d = Math.sqrt(dx * dx + dz * dz), r = (s.L.range ?? 9) + 13;
      s.taken = 0; s.score = d > r + 6 ? 0 : lum(s) * (0.25 + live(s, 0) ) / (1 + d * d * 0.03);
    }
    sources.sort(byScore);
    let m = 0; for (const s of sources) s.want = s.score > 0 && m++ < NL ? 1 : 0;                  // Liste für Nebel/Partikel/Spiegelung
    assign(lamps, okLamp); assign(spots, okSpot); assign(points, okAll);
  }
  function apply(sl, dt, t, isSpot) {
    const l = sl.light;
    if (sl.src !== sl.next) { sl.k -= dt * 5; if (sl.k <= 0 || !sl.src) { sl.k = 0; sl.src = sl.next; if (sl.src) place(sl, isSpot); } }
    else if (sl.src) sl.k = Math.min(1, sl.k + dt * 3);
    if (!sl.src) { l.intensity = 0; return; }
    const s = sl.src; s.cur = live(s, t) * sl.k; l.intensity = s.base * s.cur * (sl.lamp ? Math.max(s.real, .30) : s.real) * (isSpot ? 1.25 : 1);
    if (s.L.type === 'fire') { l.position.x = s.pos.x + n1(t * 9 + s.ph) * 0.07; l.position.z = s.pos.z + n1(t * 8 + s.ph * 3) * 0.07; l.position.y = s.pos.y + 0.12 * n1(t * 6); }
  }
  function place(sl, isSpot) {
    const l = sl.light, L = sl.src.L; l.color.setRGB(sl.src.col.x, sl.src.col.y, sl.src.col.z); l.distance = L.range ?? 9; l.position.copy(L.pos);
    if (isSpot) {
      if (L.dir) V.copy(L.dir); else V.set(0, -1, 0);
      l.angle = L.dir ? (L.angle ?? 0.5) : 1.12; l.penumbra = L.dir ? 0.45 : 0.8;
      l.target.position.copy(L.pos).addScaledVector(V, 4); if (l.castShadow) { l.shadow.camera.far = l.distance; l.shadow.needsUpdate = true; }
    } else if (L.dir) l.position.addScaledVector(L.dir, 2.2);
  }

  // --- Umgebung (dunkle Halle mit schwachen Leuchtflächen) für PBR-Glanz ---
  function makeEnv() {
    const s = new THREE.Scene(), box = new THREE.BoxGeometry(1, 1, 1), mats = [];
    const add = (x, y, z, sx, sy, sz, c, i, side) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: side || THREE.FrontSide }); mats.push(m); const o = new THREE.Mesh(box, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); s.add(o); };
    add(0, 4, 0, 30, 14, 30, 0x2a3340, 0.10, THREE.BackSide); add(0, -2.9, 0, 30, 0.2, 30, 0x14110e, 0.12);
    add(-6, 10.8, -4, 7, 0.1, 0.8, 0xbcd2ee, 3.2); add(7, 10.8, 3, 7, 0.1, 0.8, 0xbcd2ee, 2.2); add(14.8, 3, -6, 0.1, 2.5, 5, 0xffb070, 1.0); add(-14.8, 4, 5, 0.1, 5, 3, 0x5f86b8, 1.1); add(2, 5, -14.8, 10, 1.2, 0.1, 0x7fa0c8, 1.2);
    const g = new THREE.PMREMGenerator(renderer), rt = g.fromScene(s, 0.02, 0.1, 60); g.dispose(); box.dispose(); mats.forEach(m => m.dispose());
    return rt.texture;
  }
  scene.environment = makeEnv(); scene.environmentIntensity = 0.32;

  const api = {
    flashlight: fl, flash, hemi, fill, focus,
    get points() { return points; }, get lamps() { return lamps; }, get fxs() { return fxs; },
    build,
    attach(l) { level = l; const pr = l && l.probe; hemi.intensity = pr ? .10 : .62; scene.environmentIntensity = pr ? .16 : .32; sources = (l && l.lights ? l.lights : []).map(prep); for (const d of dyn) sources.push(d); timer = 0; for (const p of [points, spots, lamps]) for (const s of p) { s.src = s.next = null; s.k = 0; } power = l && typeof l.power === 'number' ? l.power : 0; },
    setPower(v) { power = v; },
    malfunction(t) { malfunction = Math.max(malfunction, t); },
    // dynamische Dauerquelle (Feuer); {pos,color,intensity,range,type}
    addSource(L) { const s = prep(L); dyn.push(s); sources.push(s); timer = 0; return s; },
    removeSource(s) { let i = dyn.indexOf(s); if (i >= 0) dyn.splice(i, 1); i = sources.indexOf(s); if (i >= 0) sources.splice(i, 1); for (const p of [points, spots, lamps]) for (const sl of p) { if (sl.next === s) sl.next = null; } timer = 0; },
    // kurzer Lichtblitz (Mündungsfeuer, Explosion): verdrängt den schwächsten
    pulse(pos, color, intensity, range, dur, pow = 2) {
      let b = null, bs = Infinity;
      for (const f of fxs) { const s = f.i * Math.pow(Math.max(0, 1 - f.t / f.d), f.pow); if (s < bs) { bs = s; b = f; } }
      if (!b || bs > intensity * 1.5) return;
      b.light.position.copy(pos); b.light.color.set(color); b.light.distance = range; b.i = intensity; b.t = 0; b.d = dur; b.pow = pow;
    },
    update(dt, rawDt) {
      const t = U.uTime.value;
      if (level && typeof level.power === 'number') power = level.power;
      if ((timer -= dt) <= 0) { timer = 0.2; reassign(); }
      for (const s of points) apply(s, dt, t, false); for (const s of spots) apply(s, dt, t, true); for (const s of lamps) apply(s, dt, t, true);
      for (const f of fxs) { f.t += dt; const k = Math.max(0, 1 - f.t / f.d); f.light.intensity = f.i * Math.pow(k, f.pow); }
      // Taschenlampe
      malfunction = Math.max(0, malfunction - dt);
      const want = fl.on ? (malfunction > 0 ? (n1(t * 40) > 0.1 ? 0.7 : 0.05) : 1) : 0; fl._k += (want - fl._k) * Math.min(1, dt * 30);
      flash.color.copy(fl.color); flash.intensity = fl.intensity * fl._k;
      V.copy(fl._d); V.y += fl.tilt; V.normalize();
      flash.position.copy(fl._p); flash.position.y = Math.max(flash.position.y, 1.62); flash.target.position.copy(flash.position).addScaledVector(V, 6);
      U.uFP.value.copy(flash.position); U.uFD.value.copy(V); C.copy(fl.color);
      U.uFC.value.set(C.r, C.g, C.b).multiplyScalar(flash.intensity); U.uFA.value.set(Math.cos(flash.angle), Math.cos(flash.angle * 0.45), flash.distance, flash.decay);
      // gemeinsame Uniforms: FX zuerst, dann die stärksten Quellen (volle Helligkeit, auch wenn sie in der Lightmap stecken)
      let i = 0; const P = U.uLP.value, K = U.uLC.value, D = U.uLD.value, B = U.uLB.value;
      for (const f of fxs) { const l = f.light; if (l.intensity < .05) continue; const k = l.intensity; P[i].set(l.position.x, l.position.y, l.position.z, l.distance); K[i].set(l.color.r * k, l.color.g * k, l.color.b * k, .2); D[i].set(0, -1, 0, -2); B[i].set(-1e4, -1e4, 1e4, 1e4); i++; }
      for (const s of sources) {
        s.vk += ((s.want || 0) - s.vk) * Math.min(1, dt * 5); if (s.vk < .01 || i >= NL) continue; const L = s.L, k = s.base * live(s, t) * s.vk; if (k < .02) continue;
        P[i].set(s.pos.x, s.pos.y, s.pos.z, L.range ?? 9); K[i].set(s.col.x * k, s.col.y * k, s.col.z * k, L.type === 'fire' ? .3 : L.tube ? .22 : .1);
        if (L.dir) D[i].set(L.dir.x, L.dir.y ?? 0, L.dir.z, Math.cos(L.angle ?? .5)); else D[i].set(0, -1, 0, -2);
        const r = L.rect; if (r) B[i].set(r[0] ?? r.x0, r[1] ?? r.z0, r[2] ?? r.x1, r[3] ?? r.z1); else B[i].set(-1e4, -1e4, 1e4, 1e4); i++;
      }
      for (; i < NL; i++) { P[i].set(0, -99, 0, 1); K[i].set(0, 0, 0, 0); }
    },
  };
  return api;
}

// ---------------------------------------------------------------- nasser Boden
// U.uWet: x Grundnässe innen, y außen, z Regenstärke; Zonenkarte uZone (R außen, G Nässe-Zuschlag)
export function createFloor(ctx) {
  const { U } = ctx; const mats = new Map(); let mode = 'spec', ripples = false, count = 5;
  U.uWet = { value: new THREE.Vector4(0.42, 0.85, 0, 1) }; U.uRefl = { value: null };
  function patch(m) {
    if (mats.has(m)) return m; if (m.userData.gfx) { mats.set(m, 1); m.needsUpdate = true; return m; } m.userData.gfx = true;   // nie doppelt einhängen
    const pre = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    mats.set(m, 1);
    m.onBeforeCompile = (s, r) => {
      if (pre) pre.call(m, s, r);
      for (const k of ['uNoise', 'uZone', 'uZoneR', 'uWet', 'uRefl', 'uTime', 'uLP', 'uLC', 'uLD', 'uRes']) s.uniforms[k] = U[k];
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 gw=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          gw=instanceMatrix*gw;
          #endif
          vGW=(modelMatrix*gw).xyz; }`);
      const defs = `#define F_${mode.toUpperCase()}\n#define F_LC ${count}\n${ripples ? '#define F_RIP\n' : ''}`;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${defs}
        varying vec3 vGW; uniform sampler2D uNoise,uZone; uniform vec4 uZoneR,uWet; uniform float uTime; uniform vec4 uRes;
        #ifdef F_PLANAR
        uniform sampler2D uRefl;
        #endif
        #if defined(F_PLANAR)||defined(F_LIGHTS)
        uniform vec4 uLP[8]; uniform vec4 uLC[8]; uniform vec4 uLD[8];
        #endif
        float gPud=0.,gWet=0.;
        vec2 ripple(vec2 p,float t){ vec2 c=floor(p),f=fract(p)-.5; vec4 h=texture2D(uNoise,(c+.5)/256.); vec4 h2=texture2D(uNoise,(c.yx+37.5)/256.);
          float k=fract(t+h.b); vec2 d=f-(vec2(h.b,h2.b)-.5)*.45; float r=length(d); float w=sin((r-k*.42)*62.)*smoothstep(.07,0.,abs(r-k*.42))*(1.-k); return d/(r+.02)*w; }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { vec2 zu=(vGW.xz-uZoneR.xy)*uZoneR.zw; vec4 z=texture2D(uZone,zu); float outd=z.r;
          vec4 a=texture2D(uNoise,vGW.xz*.062+.13); vec4 b=texture2D(uNoise,vGW.zx*.11);
          float h=clamp((a.a*.72+b.r*.28-.5)*1.9+.5,0.,1.); float w=mix(uWet.x,uWet.y,outd)+z.g*.6;
          gPud=smoothstep(1.-w*.62,1.-w*.62+.06,h)*uWet.w; gWet=clamp(smoothstep(1.-w*1.15,1.-w*.6,h)*.9+outd*uWet.z*.5,0.,1.)*uWet.w;
          float dk=mix(1.,.72,gWet)*mix(1.,.55,gPud); diffuseColor.rgb*=dk;
          roughnessFactor=mix(roughnessFactor,roughnessFactor*.52+.03,gWet); roughnessFactor=mix(roughnessFactor,.055,gPud); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 rp=vec2(0.);
          #ifdef F_RIP
          float rain=uWet.z*texture2D(uZone,(vGW.xz-uZoneR.xy)*uZoneR.zw).r; if(rain>.02){ rp=(ripple(vGW.xz*2.3,uTime*1.4)+ripple(vGW.xz*3.7+9.,uTime*1.9))*.10*rain; }
          #endif
          vec2 wv=(texture2D(uNoise,vGW.xz*.16+uTime*.006).rg-.5)*.03;
          vec3 up=normalize((viewMatrix*vec4(rp.x+wv.x,1.,rp.y+wv.y,0.)).xyz); normal=normalize(mix(normal,up,gPud*.96)); }`)
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight );\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color*=.10;\n#endif'))   // Figuren-Aufhelllicht (erstes Punktlicht) kaum auf dem Boden
        .replace('#include <opaque_fragment>', `
        #if defined(F_PLANAR)||defined(F_LIGHTS)
        { vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz); vec3 wv=normalize(cameraPosition-vGW); float fr=.05+.95*pow(1.-clamp(dot(wn,wv),0.,1.),5.);
          float gl=max(gPud,gWet*.38); vec3 refl=vec3(0.);
          if(gl>.01){
          vec3 rd=reflect(-wv,wn); float rr=mix(.60,.06,gPud);
          #pragma unroll_loop_start
          for(int i=0;i<8;i++){
            #if UNROLLED_LOOP_INDEX < F_LC
            { vec3 l=uLP[i].xyz-vGW; float t=max(dot(l,rd),0.); vec3 q=l-rd*t; q-=normalize(vec3(rd.x,0.,rd.z)+1e-4)*dot(q,normalize(vec3(rd.x,0.,rd.z)+1e-4))*.45; float w=uLC[i].w+rr*(.35+t*.45); float e=exp(-dot(q,q)/(w*w)); float dc=smoothstep(uLD[i].w,uLD[i].w+.35,dot(-normalize(l),uLD[i].xyz)); refl+=uLC[i].rgb*e*dc*.030/(w*w*3.+.25); }
            #endif
          }
          #pragma unroll_loop_end
          refl*=fr*1.6;
          #ifdef F_PLANAR
          vec2 su=gl_FragCoord.xy*uRes.zw; su.x=1.-su.x; vec2 ds=wn.xz*vec2(-.30,.30); vec3 pr=textureLod(uRefl,su+ds,mix(3.6,.6,gPud)).rgb; refl+=min(pr,vec3(14.))*(fr*2.6+.16)+vec3(.010,.014,.022);
          #endif
          outgoingLight+=refl*gl; } }
        #endif
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => key() + '|wet' + mode + count + ripples;
    m.needsUpdate = true; return m;
  }
  // Kartenmaterial aus levelmat.js: Pfützen rechnet es selbst, hier kommt nur die Planarspiegelung und das gedämpfte Aufhelllicht dazu
  function patchLevel(m) {
    if (mats.has(m)) return m; mats.set(m, 2); if (m.userData.gfx) { m.needsUpdate = true; return m; } m.userData.gfx = true; const pre = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
      pre.call(m, s, r); s.uniforms.uRefl = U.uRefl; s.uniforms.uRes = U.uRes; const pl = mode === 'planar';
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uRes;' + (pl ? 'uniform sampler2D uRefl;' : ''))
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight );\n#if UNROLLED_LOOP_INDEX == 0\ndirectLight.color*=lvN0.y>.8?.10:.6;\n#endif'));
      if (pl) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
        if(lvDamp>.03&&lvN0.y>.9){ vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz),wv=normalize(cameraPosition-vWP); float fr=.05+.95*pow(1.-clamp(dot(wn,wv),0.,1.),5.);
          vec2 su=gl_FragCoord.xy*uRes.zw; su.x=1.-su.x; vec3 pr=textureLod(uRefl,su+wn.xz*vec2(-.30,.30),mix(3.6,.6,lvPud)).rgb; outgoingLight+=(min(pr,vec3(14.))*(fr*2.6+.16+.14*lvPud)+vec3(.012,.017,.026)*(.6+wn.x*3.))*max(lvPud,lvDamp*.4); }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => key() + '|gfx' + (mode === 'planar'); m.needsUpdate = true; return m;
  }
  return {
    patch, patchLevel,
    setQuality(q) { mode = q.reflection.mode; count = Math.max(1, q.reflection.lights); ripples = q.weather.ripples; for (const m of mats.keys()) m.needsUpdate = true; },
    clear() { mats.clear(); },
  };
}
