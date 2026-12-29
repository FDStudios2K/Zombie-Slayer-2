// G.fx: Kampf- und Umgebungseffekte. Baut aus particles/decals/lights zusammen; alles aus Pools fester Größe.
import * as THREE from '../../vendor/three.module.js';
import { TILE, KIND } from './decals.js';
import { DEPTH_GLSL } from './particles.js';
import { LIGHT_GLSL } from './lights.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), pick = a => a[(R() * a.length) | 0];
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();

// --- Daten: Aussehen je Waffen-/Effektart (hier anpassen) ---
export const MUZZLE = { // size m, tiles, light cd, Farbe, smoke, sparks
  pistol: { size: 0.34, tile: [3], light: 26, smoke: 1, sparks: 2 }, smg: { size: 0.38, tile: [1, 3], light: 28, smoke: 1, sparks: 2 },
  rifle: { size: 0.62, tile: [0, 1], light: 44, smoke: 1, sparks: 4 }, lmg: { size: 0.74, tile: [0, 1], light: 52, smoke: 2, sparks: 5 },
  shotgun: { size: 0.95, tile: [2], light: 85, smoke: 4, sparks: 12 }, sniper: { size: 1.05, tile: [0, 2], light: 95, smoke: 4, sparks: 8 },
  revolver: { size: 0.6, tile: [2, 3], light: 60, smoke: 3, sparks: 7 }, launcher: { size: 0.6, tile: [2], light: 40, smoke: 6, sparks: 4 },
  minigun: { size: 0.8, tile: [0, 1], light: 55, smoke: 1, sparks: 6 },
  tesla: { size: 0.5, tile: [4, 5], light: 70, smoke: 0, sparks: 6, color: 0x7fb8ff }, tscherenkow: { size: 0.6, tile: [4, 5], light: 90, smoke: 0, sparks: 3, color: 0x4aa8ff },
};
MUZZLE.special = MUZZLE.launcher; MUZZLE.ar = MUZZLE.rifle; MUZZLE.mg = MUZZLE.lmg;
export const TRACER = { normal: [0xffc27a, 0.020, 2.2, 5], shotgun: [0xffb060, 0.014, 1.2, 3], sniper: [0xffe2b8, 0.030, 6, 7], pap: [0xff7a2a, 0.034, 4, 9], fire: [0xff6a1a, 0.036, 4, 9], shock: [0x7fc0ff, 0.034, 4, 9], cryo: [0xa8e4ff, 0.034, 4, 8], rad: [0x54b6ff, 0.034, 4, 9] };
const BEAM_KIND = { laser: 1, tscherenkow: 2, rad: 2, arc: 3, tesla: 3, hook: 4, kern: 5, shaft: 6 };
const SURF = { // Einschlag je Material: Staubfarbe, Staubmenge, Funken, Splitterfarbe, Splitter, Decal
  concrete: [[.46, .43, .39], 1, .35, [.36, .34, .31], 5, 'hole_concrete'], asphalt: [[.25, .25, .25], .8, .4, [.1, .1, .1], 4, 'hole_concrete'], tile: [[.6, .6, .57], .9, .3, [.6, .6, .56], 6, 'hole_tile'],
  metal: [[.3, .3, .3], .18, 1.6, [.2, .2, .2], 1, 'hole_metal'], grate: [[.3, .3, .3], .1, 1.6, [.2, .2, .2], 0, null], dirt: [[.2, .15, .1], 1.3, 0, [.09, .07, .05], 7, null],
  water: [[.35, .4, .45], .3, 0, [.3, .35, .4], 0, null], wood: [[.38, .29, .2], .6, 0, [.3, .2, .12], 7, 'hole_concrete'], glass: [[.6, .65, .68], .2, .1, [.5, .6, .62], 8, 'hole_tile'],
};
export const BLOOD = 0x6e0d0a;                       // sRGB frisches Blut

export function createFx(ctx) {
  const { G, U, scene, fxScene, particles: P, decals: D, lights: L, post, cam } = ctx;
  let q = ctx.q, ps = 1; const col = c => { C.set(c); return C; };
  const ray = (x, z, dx, dz, m) => { const c = G.col || G.collision || (G.level && (G.level.col || G.level.collision)); return c && c.raycast ? c.raycast(x, z, dx, dz, m) : null; };
  const near = (p, r = 26) => { const f = cam.focus, dx = p.x - f.x, dz = p.z - f.z; return dx * dx + dz * dz < r * r; };
  const dop = {}, sop = {};                                                                      // wiederverwendete Optionsobjekte
  const dec = (pos, n, sx, sy, rot, tile, kind, r, g, b, a, grow = 0, g0 = 1, dry = 45, delay = 0) => { dop.tile = tile; dop.kind = kind; dop.r = r; dop.g = g; dop.b = b; dop.a = a; dop.grow = grow; dop.g0 = g0; dop.dry = dry; dop.delay = delay; return D.add(pos, n, sx, sy, rot, dop); };
  const o = (frame, frames, drag, grav, stretch, em, wind, mode, spin, rot) => { sop.frame = frame; sop.frames = frames; sop.drag = drag; sop.grav = grav; sop.stretch = stretch; sop.em = em; sop.wind = wind; sop.mode = mode; sop.spin = spin; sop.rot = rot; return sop; };
  const cnt = n => { const x = n * ps; return Math.floor(x) + (R() < x % 1 ? 1 : 0); };
  const puff = (x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag = 1.5, grav = 0, delay = 0, em = 0) => P.smoke.emit(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, o(((R() * 4) | 0) * 4, 4, drag, grav, 0, em, .55, 0, .7), delay);
  const spark = (x, y, z, vx, vy, vz, life, s, c, em = 9, stretch = 9) => P.sprite.emit(x, y, z, vx, vy, vz, life, s, s * .5, c.r, c.g, c.b, 1, o(7, 1, 1.4, 9.8, stretch, em, .1, 1));
  const flare = (x, y, z, s0, s1, life, c, em, tile = 6, delay = 0, a = 1) => P.sprite.emit(x, y, z, 0, 0, 0, life, s0, s1, c.r, c.g, c.b, a, o(tile, 1, 0, 0, 0, em, 0, 0), delay);
  const basis = d => { A.set(-d.z, 0, d.x); if (A.lengthSq() < 1e-4) A.set(1, 0, 0); A.normalize(); B.crossVectors(d, A).normalize(); };
  const cone = (d, s, out) => { const a = R() * 6.283, k = s * Math.sqrt(R()); return out.copy(d).addScaledVector(A, Math.cos(a) * k).addScaledVector(B, Math.sin(a) * k).normalize(); };

  // --- Strahlen/Leuchtspuren: ein instanzierter Draw Call ---
  const BN = 72, BH = 24, bd = new Float32Array(BN * 16), bg = new THREE.InstancedBufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); bg.setIndex([0, 1, 2, 0, 2, 3]);
  const bb = new THREE.InstancedInterleavedBuffer(bd, 16, 1); bb.setUsage(THREE.DynamicDrawUsage); ['bA', 'bB', 'bC', 'bD'].forEach((n, i) => bg.setAttribute(n, new THREE.InterleavedBufferAttribute(bb, 4, i * 4))); bg.instanceCount = BN;
  const pre = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const beamMat = new THREE.ShaderMaterial({ ...pre, name: 'fxBeam', defines: { LCOUNT: 3 }, uniforms: { uTex: { value: ctx.tex.sprites }, uNoise: U.uNoise, uTime: U.uTime, uDepth: U.uDepth, uNF: U.uNF, uFxRes: U.uFxRes, uLP: U.uLP, uLC: U.uLC, uLD: U.uLD, uLB: U.uLB, uFP: U.uFP, uFD: U.uFD, uFC: U.uFC, uFA: U.uFA, uAmb: U.uAmb },
    vertexShader: `attribute vec4 bA,bB,bC,bD; uniform float uTime; uniform vec4 uFxRes; varying vec2 vU; varying vec4 vC; varying vec4 vK; varying float vZ,vLen; varying vec3 vL; ${LIGHT_GLSL}
      void main(){ // bA von,birth · bB bis,dauer(<0 = dauerhaft) · bC rgb*em, breite · bD art,seed,laenge,alpha
      float t=uTime-bA.w; bool perm=bB.w<0.; vLen=distance(bA.xyz,bB.xyz); if((!perm&&(t<0.||t>bB.w))||bD.w<=0.||vLen<.01){ gl_Position=vec4(2.); vU=vec2(0.); vC=vec4(0.); vK=vec4(0.); vZ=0.; vL=vec3(0.); return; }
      float x=position.x; vec3 a=bA.xyz,b=bB.xyz; float fade=1.;
      if(bD.x<.5){ float h=t/bB.w*(1.+bD.z/vLen); float s=clamp(h-bD.z/vLen,0.,1.); h=clamp(h,0.,1.); vec3 d=b-a; b=a+d*h; a=a+d*s; }
      vec4 va=viewMatrix*vec4(a,1.),vb=viewMatrix*vec4(b,1.); vec4 m=mix(va,vb,x); vec2 d=vb.xy-va.xy; d=length(d)>1e-5?normalize(d):vec2(1.,0.);
      float wb=max(bC.w,-m.z*1.1/(projectionMatrix[1][1]*uFxRes.y)); m.xy+=vec2(-d.y,d.x)*position.y*wb; if(bD.x<.5) m.xy+=d*(x-.5)*bC.w*2.;
      vU=vec2(x,position.y); vC=vec4(bC.rgb,bD.w); vK=vec4(bD.x,bD.y,t,perm?0.:t/bB.w); vZ=-m.z; vec3 q; vec3 p=mix(a,b,x); vL=(fxPoints(p,q)+fxFlash(p))*.35+uAmb*3.; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D uTex,uNoise; uniform float uTime; varying vec2 vU; varying vec4 vC; varying vec4 vK; varying float vZ,vLen; varying vec3 vL; ${DEPTH_GLSL}
      void main(){ float z=sceneZ(); if(z<vZ-.03) discard; float soft=clamp((z-vZ)/.08+.2,0.,1.); float v=abs(vU.y),k=vK.x,x=vU.x*vLen; vec3 c=vec3(0.); float al=0.; float ends=smoothstep(0.,.04,vU.x)*smoothstep(1.,.985,vU.x);
        if(k<.5){ float w=exp(-v*v*9.)+exp(-v*v*70.)*2.; c=vC.rgb*w*smoothstep(0.,1.,vU.x)*smoothstep(1.,.94,vU.x); c+=vec3(dot(c,vec3(.33)))*exp(-v*v*70.)*.6; }
        else if(k<1.5){ float d=texture2D(uNoise,vec2(x*.09-uTime*.05,uTime*.03)).r; c=vC.rgb*(exp(-v*v*40.)*1.2+exp(-v*v*7.)*.22)*(.45+.9*d)*mix(1.,.35,vU.x); }
        else if(k<2.5){ float n1=texture2D(uNoise,vec2(x*.05-uTime*2.1,vU.y*.10+vK.y)).r, n2=texture2D(uNoise,vec2(x*.13-uTime*3.7,vU.y*.2+uTime*.4)).g; float off=(n1-.5)*.35; float u=abs(vU.y+off); float core=exp(-u*u*160.)*3.; float mid=exp(-u*u*16.)*(.45+1.1*n2); float halo=exp(-v*v*4.5)*.16; c=vC.rgb*(mid+halo)+mix(vC.rgb,vec3(1.)*dot(vC.rgb,vec3(.4)),.75)*core; float hx=sin(x*5.-uTime*26.+vK.y*6.)*.42; c+=vC.rgb*exp(-(vU.y-hx)*(vU.y-hx)*121.)*.7; c*=ends*vC.a; }
        else if(k<3.5){ float fr=floor(uTime*22.+vK.y*9.); float r=fract(sin(fr*12.989)*43758.5); vec2 uv=vec2(fract(x*.28+r),clamp(.5+vU.y*(r>.5?.5:-.5),.02,.98)); float a=texture2D(uTex,(vec2(3.,3.)+vec2(clamp(uv.x,.01,.99),uv.y))*.25).r; c=vC.rgb*a*1.2+vec3(1.)*smoothstep(.6,1.,a)*dot(vC.rgb,vec3(.4)); c*=(.55+.45*r)*ends*vC.a*(1.-vK.w); }
        else if(k<4.5){ float s=fract(x*9.); float link=step(.12,s)*step(s,.88)*step(v,mod(floor(x*9.),2.)<.5?.85:.4); al=link; c=vec3(.045,.043,.04)*vL*(1.2-v*.7); }
        else if(k<5.5){ float n=texture2D(uNoise,vec2(x*.04-uTime*1.6,vU.y*.18+vK.y)).r; float u=v+(n-.5)*.22; c=vC.rgb*(exp(-u*u*5.)*(.5+.9*n))+vec3(1.,.97,.9)*exp(-u*u*26.)*dot(vC.rgb,vec3(.4))*1.6; c*=ends*vC.a; }
        else { float n=texture2D(uNoise,vec2(vU.y*.12+vK.y,x*.10-uTime*.10)).r; c=vC.rgb*exp(-v*v*5.)*pow(max(1.-vU.x,0.),2.2)*(.4+.9*n)*vC.a; }
        gl_FragColor=vec4(c*soft,al); }` });
  const beamMesh = new THREE.Mesh(bg, beamMat); beamMesh.frustumCulled = false; beamMesh.renderOrder = 7; fxScene.add(beamMesh);
  let bHead = BH, bDirty = false; const bUsed = new Array(BH).fill(null);                         // 0..BH-1 dauerhafte Handles, Rest Leuchtspuren
  function bw(i, a, b, birth, dur, c, em, w, kind, seed, len, alpha) { const j = i * 16, d = bd; d[j] = a.x; d[j + 1] = a.y; d[j + 2] = a.z; d[j + 3] = birth; d[j + 4] = b.x; d[j + 5] = b.y; d[j + 6] = b.z; d[j + 7] = dur; d[j + 8] = c.r * em; d[j + 9] = c.g * em; d[j + 10] = c.b * em; d[j + 11] = w; d[j + 12] = kind; d[j + 13] = seed; d[j + 14] = len; d[j + 15] = alpha; bDirty = true; }

  // --- Bodenringe ---
  const RN = 28, rd = new Float32Array(RN * 12), rg = new THREE.InstancedBufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); rg.setIndex([0, 2, 1, 0, 3, 2]);
  const rb = new THREE.InstancedInterleavedBuffer(rd, 12, 1); rb.setUsage(THREE.DynamicDrawUsage); ['rA', 'rB', 'rC'].forEach((n, i) => rg.setAttribute(n, new THREE.InterleavedBufferAttribute(rb, 4, i * 4))); rg.instanceCount = RN;
  const ringMat = new THREE.ShaderMaterial({ ...pre, name: 'fxRing', uniforms: { uTime: U.uTime, uNoise: U.uNoise, uDepth: U.uDepth, uNF: U.uNF, uFxRes: U.uFxRes },
    vertexShader: `attribute vec4 rA,rB,rC; uniform float uTime; varying vec2 vU; varying vec4 vC; varying vec3 vK; varying float vZ; void main(){ float t=uTime-rC.x; if(rB.w<=0.||t<0.||(rC.y>0.&&t>rC.y)){ gl_Position=vec4(2.); vU=vec2(0.); vC=vec4(0.); vK=vec3(0.); vZ=0.; return; }
      vU=position.xz; vC=rB; vK=vec3(rC.y>0.?t/rC.y:fract(t),rC.z,rA.w); vec4 m=viewMatrix*vec4(rA.xyz+position*rA.w*1.08,1.); vZ=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU; varying vec4 vC; varying vec3 vK; varying float vZ; ${DEPTH_GLSL}
      void main(){ if(sceneZ()<vZ-.12) discard; float r=length(vU)*1.08,k=vK.x,s=vK.y; float px=.035/vK.z; float a=0.; float n=texture2D(uNoise,vU*vK.z*.13+uTime*.02).r;
        if(s<.5){ float e=smoothstep(px*2.6,0.,abs(r-1.+px*2.)); float g=smoothstep(.55,1.,r)*step(r,1.)*.28; float f=step(r,k)*.10+smoothstep(px*3.,0.,abs(r-k))*.5*step(r,1.); a=(e*.95+g+f)*(.65+.6*n)*(1.-smoothstep(.93,1.,k)); a*=.8+.2*sin(uTime*9.); }
        else if(s<1.5){ float R=1.-pow(max(1.-k,0.),3.); float w=.10*(1.-k)+.02; float d=r-R; a=exp(-d*d/(w*w))*step(d,w*2.)*(1.-k)*(1.-k)*.7; }
        else if(s<2.5){ float d=r-.72; a=exp(-r*r*3.4)*.55+exp(-d*d*260.)*.35*(.6+.6*n); a*=.72+.28*sin(uTime*2.6); }
        else { float an=atan(vU.y,vU.x); float e=smoothstep(px*4.,0.,abs(r-1.+px*3.))*step(.25,fract(an*3.8197+uTime*.25)); a=(e*.9+smoothstep(.75,1.,r)*step(r,1.)*.18)*(.7+.5*n); }
        gl_FragColor=vec4(vC.rgb*a*vC.a,0.); }` });
  const ringMesh = new THREE.Mesh(rg, ringMat); ringMesh.frustumCulled = false; ringMesh.renderOrder = -1; fxScene.add(ringMesh);
  let rHead = 12, rDirty = false; const rUsed = new Array(12).fill(null);
  function rw(i, p, r, c, em, a, birth, dur, style) { const j = i * 12, d = rd; d[j] = p.x; d[j + 1] = Math.max(p.y || 0, 0) * 0 + 0.03; d[j + 2] = p.z; d[j + 3] = r; d[j + 4] = c.r * em; d[j + 5] = c.g * em; d[j + 6] = c.b * em; d[j + 7] = a; d[j + 8] = birth; d[j + 9] = dur; d[j + 10] = style; rDirty = true; }
  const ringOnce = (p, r, c, em, dur, style) => { rw(rHead, p, r, c, em, 1, U.uTime.value, dur, style); rHead = 12 + (rHead - 11) % (RN - 12); };

  // --- Hülsen und Gibs: instanzierte Kleinkörper mit einfacher Physik ---
  function bodies(geo, mat, onLand) {
    let max = 0, mesh = null, n = 0, head = 0, act = 0; let p, v, w, qv, s, st, lim;
    return {
      setMax(m, shadow) { if (mesh) { scene.remove(mesh); mesh.dispose(); } max = m; n = head = act = 0; mesh = new THREE.InstancedMesh(geo, mat, m); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m * 3).fill(1), 3); mesh.name = 'fxBodies';
        p = new Float32Array(m * 3); v = new Float32Array(m * 3); w = new Float32Array(m * 3); qv = new Float32Array(m * 4); s = new Float32Array(m * 3); st = new Uint8Array(m); lim = new Float32Array(m); scene.add(mesh); },
      add(x, y, z, vx, vy, vz, sx, sy, sz, r, g, b, sp) {
        const i = head; head = (head + 1) % max; if (n < max) mesh.count = ++n; const j = i * 3; p[j] = x; p[j + 1] = y; p[j + 2] = z; v[j] = vx; v[j + 1] = vy; v[j + 2] = vz; w[j] = (R() - .5) * sp; w[j + 1] = (R() - .5) * sp; w[j + 2] = (R() - .5) * sp;
        Q.setFromAxisAngle(V.set(R() - .5, R() - .5, R() - .5).normalize(), R() * 6.28); qv[i * 4] = Q.x; qv[i * 4 + 1] = Q.y; qv[i * 4 + 2] = Q.z; qv[i * 4 + 3] = Q.w; s[j] = sx; s[j + 1] = sy; s[j + 2] = sz; st[i] = 1; act = 1;
        const h = Math.hypot(vx, vz), ht = h > .1 ? ray(x, z, vx / h, vz / h, h * 1.4) : null; lim[i] = ht ? Math.max(0, ht.t - .08) / Math.max(h, .1) : 99; mesh.instanceColor.setXYZ(i, r, g, b); mesh.instanceColor.needsUpdate = true; return i;
      },
      update(dt) {
        if (!act) return; act = 0;
        for (let i = 0; i < n; i++) {
          if (!st[i]) continue; act = 1; const j = i * 3, k = i * 4, rad = Math.min(s[j], s[j + 1], s[j + 2]) * .5; v[j + 1] -= 9.8 * dt; lim[i] -= dt; if (lim[i] < 0) { v[j] *= -.3; v[j + 2] *= -.3; lim[i] = 99; if (onLand && Math.abs(v[j]) + Math.abs(v[j + 2]) > .3) onLand(p[j], p[j + 1], p[j + 2], s[j], true); }
          p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
          if (p[j + 1] < rad) { p[j + 1] = rad; const imp = -v[j + 1]; if (imp > .9) { v[j + 1] = imp * .33; if (onLand) onLand(p[j], 0, p[j + 2], s[j], false); w[j] = (R() - .5) * imp * 9; w[j + 2] = (R() - .5) * imp * 9; } else v[j + 1] = 0; const f = Math.max(0, 1 - 5 * dt); v[j] *= f; v[j + 2] *= f; w[j] *= f; w[j + 1] *= f; w[j + 2] *= f; if (imp < .9 && Math.abs(v[j]) + Math.abs(v[j + 2]) < .06) st[i] = 0; }
          Q.set(qv[k], qv[k + 1], qv[k + 2], qv[k + 3]); Q2.set(w[j] * dt * .5, w[j + 1] * dt * .5, w[j + 2] * dt * .5, 0).multiply(Q); Q.set(Q.x + Q2.x, Q.y + Q2.y, Q.z + Q2.z, Q.w + Q2.w).normalize(); qv[k] = Q.x; qv[k + 1] = Q.y; qv[k + 2] = Q.z; qv[k + 3] = Q.w;
          M.compose(V.set(p[j], p[j + 1], p[j + 2]), Q, SC.set(s[j], s[j + 1], s[j + 2])); mesh.setMatrixAt(i, M);
        }
        mesh.instanceMatrix.needsUpdate = true;
      },
      clear() { n = head = act = 0; if (mesh) mesh.count = 0; }, get mesh() { return mesh; },
    };
  }
  const shellGeo = new THREE.LatheGeometry([[0, -.5], [.5, -.5], [.5, -.42], [.42, -.38], [.42, -.34], [.5, -.3], [.5, .3], [.40, .5], [.30, .5], [.30, .2]].map(a => new THREE.Vector2(a[0], a[1])), 9);
  const shells = bodies(shellGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .85, roughness: .32, name: 'fxShell' }), null);
  const gibGeo = (() => { const g = new THREE.IcosahedronGeometry(.5, 2), a = g.attributes.position; for (let i = 0; i < a.count; i++) { V.fromBufferAttribute(a, i); const k = 1 + .28 * Math.sin(V.x * 11 + 1) * Math.sin(V.y * 9 + 2) + .18 * Math.sin(V.z * 17 + V.x * 7) + .1 * Math.sin(V.y * 27); V.multiplyScalar(k); a.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); return g; })();
  const bc = new THREE.Color(BLOOD);
  const gibs = bodies(gibGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .24, metalness: 0, name: 'fxGib' }), (x, y, z, s, wall) => { V2.set(x, y, z); if (R() < .75) dec(V2, null, s * rr(1.4, 2.6), s * rr(1.4, 2.6), R() * 6.28, pick(TILE.splat), KIND.blood, bc.r, bc.g, bc.b, .95, .1, .6, 50); });

  // --- Blut ---
  function bloodPool(pos, size = .7, c) { col(c || BLOOD); dec(pos, null, size * rr(.9, 1.1), size * rr(.85, 1.15), R() * 6.28, pick(TILE.pool), KIND.blood, C.r, C.g, C.b, .98, rr(7, 11), .06, 70); }
  function blood(pos, dir, strength = 1, opt) {
    col((opt && opt.color) || BLOOD); const r = C.r, g = C.g, b = C.b, s = strength; V.copy(dir || UP); if (V.lengthSq() < .01) V.set(0, 1, 0); V.normalize(); basis(V); const dx = V.x, dy = V.y, dz = V.z, hl = Math.hypot(dx, dz) || 1, hx = dx / hl, hz = dz / hl;
    if (!near(pos)) return;
    // Schlieren in Schussrichtung
    for (let i = cnt(1.5 + s); i > 0; i--) { cone(V.set(dx, dy, dz), .30, V2); const sp = rr(3.5, 7) * (.7 + .3 * s); P.sprite.emit(pos.x + V2.x * .12, pos.y + V2.y * .12, pos.z + V2.z * .12, V2.x * sp, V2.y * sp + .6, V2.z * sp, rr(.16, .30), rr(.06, .10) * (.8 + .3 * s), rr(.13, .23) * (.7 + .4 * s), r, g, b, .9, o(R() < .5 ? 8 : 9, 1, 3.6, 8, 2.1, 0, 0, 5)); }
    // Tropfen
    for (let i = cnt(9 + 9 * s); i > 0; i--) { cone(V.set(dx, dy, dz), .62, V2); const sp = rr(1.2, 6.5) * (.7 + .35 * s), z = rr(.010, .036); P.sprite.emit(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + rr(.2, 1.9), V2.z * sp, rr(.5, 1.0), z, z * .8, r, g, b, 1, o(14, 1, .5, 9.8, 1.6, 0, 0, 2)); }
    P.sprite.emit(pos.x + dx * .15, pos.y, pos.z + dz * .15, dx * 2.2, dy * 2 + .5, dz * 2.2, .3, .09, .30 * (.7 + .3 * s), r, g, b, .9, o(10, 1, 2, 7, 0, 0, 0, 0, 3));
    // Nebel
    for (let i = cnt(2.4 + s); i > 0; i--) { const sp = rr(.5, 2.4); puff(pos.x + dx * .1, pos.y, pos.z + dz * .1, dx * sp + rr(-.3, .3), dy * sp + rr(-.1, .4), dz * sp + rr(-.3, .3), rr(.4, .85), .09, rr(.30, .55) * (.75 + .3 * s), r * .9, g, b, .8, 3.2, 1.0); }
    // Spuren am Boden / an der Wand
    const y = Math.max(.1, pos.y), hit = ray(pos.x, pos.z, hx, hz, 2.6 + s), ang = Math.atan2(hx, hz);
    if (hit && hit.t < 2.4 + s) { V.set(hit.x, Math.max(.35, y + dy * hit.t - .15 * hit.t), hit.z); N3.set(hit.nx, 0, hit.nz); const z = rr(.32, .52) * (.7 + .35 * s) * (1 + hit.t * .15); dec(V, N3, z, z, rr(-.12, .12), R() < .6 ? TILE.drip[0] : pick(TILE.splat), KIND.blood, r, g, b, .95, rr(1.5, 4), .55, 55, hit.t / 7); }
    const d1 = Math.min(rr(.5, 1.0), hit ? hit.t * .5 : 9), z1 = rr(.55, .90) * (.7 + .4 * s); V.set(pos.x + hx * (d1 + z1 * .35), 0, pos.z + hz * (d1 + z1 * .35)); if (!hit || hit.t > d1 + z1) dec(V, null, z1 * 1.15, z1 * .8, ang + rr(-.2, .2), pick(TILE.spray), KIND.blood, r, g, b, .95, .12, .5, 50, .22);
    if (R() < .45 + s * .2) { const z = rr(.22, .42) * (.7 + .4 * s); V.set(pos.x + rr(-.35, .35), 0, pos.z + rr(-.35, .35)); dec(V, null, z, z, R() * 6.28, pick(TILE.splat), KIND.blood, r, g, b, .95, .2, .5, 50, .35); }
  }
  const N3 = new THREE.Vector3();

  // --- Einschläge ---
  function impact(pos, normal, mat = 'concrete', strength = 1) {
    if (mat === 'flesh') return blood(pos, normal, strength * .6); if (!near(pos)) return; const m = SURF[mat] || SURF.concrete, s = strength; V.copy(normal || UP).normalize(); const nx = V.x, ny = V.y, nz = V.z; basis(V);
    for (let i = cnt(2.2 * m[1] * s); i > 0; i--) { cone(V.set(nx, ny, nz), .5, V2); const sp = rr(.5, 2.6); puff(pos.x + nx * .05, pos.y + ny * .05, pos.z + nz * .05, V2.x * sp, V2.y * sp + .3, V2.z * sp, rr(.6, 1.5), .06, rr(.25, .5) * (.7 + .4 * s), m[0][0], m[0][1], m[0][2], .55, 3.4, -.1); }
    col(0xffb060); for (let i = cnt(8 * m[2] * s); i > 0; i--) { cone(V.set(nx, ny, nz), .85, V2); const sp = rr(2, 9); spark(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + 1, V2.z * sp, rr(.12, .5), rr(.006, .013), C, 11, 11); }
    if (m[2] > .3) flare(pos.x + nx * .05, pos.y, pos.z + nz * .05, .10, .05, .06, C, 5 * s);
    for (let i = cnt(m[4] * s); i > 0; i--) { cone(V.set(nx, ny, nz), .7, V2); const sp = rr(1.2, 5), z = rr(.008, .022); P.sprite.emit(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + 1.2, V2.z * sp, rr(.4, .9), z, z, m[3][0], m[3][1], m[3][2], 1, o(13, 1, .4, 9.8, 0, 0, 0, 1, 20)); }
    if (mat === 'water') P.sprite.emit(pos.x, pos.y + .08, pos.z, 0, 0, 0, .3, .08, .22, .5, .55, .6, .8, o(11, 1, 0, 0, 0, 0, 0, 0, 0, 0));
    if (m[5]) { const z = rr(.075, .115) * (.8 + .3 * s); dec(pos, normal || UP, z, z, R() * 6.28, TILE[m[5]][0], KIND.plain, 1, 1, 1, 1); }
  }

  // --- Mündungsfeuer ---
  function muzzle(pos, dir, kind = 'rifle', tint) {
    const m = MUZZLE[kind] || MUZZLE.rifle; V.copy(dir).normalize(); const dx = V.x, dy = V.y, dz = V.z; col(tint || m.color || 0xffa552); const r = C.r, g = C.g, b = C.b, z = m.size * rr(.8, 1.2);
    P.sprite.emit(pos.x + dx * z * .92, pos.y + dy * z, pos.z + dz * z * .92, dx * .01, dy * .01, dz * .01, rr(.045, .06), z, z * 1.08, r, g, b, 1, o(pick(m.tile) % 4 + (m.tile[0] > 3 ? 4 : 0), 1, 0, 0, 1.0, 15, 0, 5));
    P.sprite.emit(pos.x + dx * .06, pos.y + .03, pos.z + dz * .06, 0, 0, 0, .05, z * .42, z * .55, r, g, b, 1, o(4 + (R() * 2 | 0), 1, 0, 0, 0, 9, 0, 0)); flare(pos.x + dx * .1, pos.y, pos.z + dz * .1, z * 1.5, z * 2.1, .07, C, .55);
    L.pulse(V2.set(pos.x + dx * .45, pos.y + .35, pos.z + dz * .45), C, m.light * rr(.8, 1.15), 11, .075, 1.3);
    basis(V.set(dx, dy, dz)); for (let i = cnt(m.sparks * .7); i > 0; i--) { cone(V.set(dx, dy, dz), .3, V2); const sp = rr(4, 13); spark(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + .4, V2.z * sp, rr(.06, .22), rr(.004, .009), C, 10, 10); }
    for (let i = cnt(m.smoke); i > 0; i--) { const sp = rr(.6, 2.4); puff(pos.x + dx * .25, pos.y, pos.z + dz * .25, dx * sp, dy * sp + .25, dz * sp, rr(.7, 1.5), .07, rr(.26, .5) * (.6 + m.size * .5), .42, .41, .40, .20, 2.4, -.25); }
  }
  function tracer(from, to, kind = 'normal') { const t = TRACER[kind] || TRACER.normal, d = from.distanceTo ? from.distanceTo(to) : Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z); if (d < .6) return; bw(bHead, from, to, U.uTime.value, Math.max(.035, d / 190), col(t[0]), t[3], t[1], 0, R(), t[2], 1); bHead = BH + (bHead - BH + 1) % (BN - BH); }
  function shell(pos, dir, kind = 'rifle') {
    const a = Math.atan2(dir.x, dir.z) - 1.5708 + rr(-.35, .35), sp = rr(1.3, 2.6), sh = kind === 'shotgun', len = sh ? .085 : kind === 'pistol' || kind === 'smg' ? .034 : kind === 'sniper' ? .085 : .060, w = sh ? .030 : kind === 'pistol' || kind === 'smg' ? .016 : .018;
    const vy = rr(1.6, 2.8), ft = (vy + Math.sqrt(vy * vy + 19.6 * (pos.y + .45))) / 9.8; if (ctx.water) ctx.water.drop(pos.x + Math.sin(a) * sp * ft, pos.z + Math.cos(a) * sp * ft, .06, .03, ft);
    shells.add(pos.x, pos.y, pos.z, Math.sin(a) * sp, vy, Math.cos(a) * sp, w, len, w, sh ? .42 : .78, sh ? .03 : .52, sh ? .02 : .20, 45);
  }
  function gib(pos, dir, n = 6) {
    bc.set(BLOOD); V.copy(dir || UP); const dx = V.x, dy = V.y, dz = V.z; n = Math.max(1, cnt(n)); for (let i = 0; i < n; i++) { const a = R() * 6.28, sp = rr(.5, 3.2), z = rr(.05, .15), bone = R() < .18; const k = bone ? .5 : 1; gibs.add(pos.x + rr(-.12, .12), Math.max(.2, pos.y + rr(-.25, .25)), pos.z + rr(-.12, .12), dx * rr(1, 4) + Math.cos(a) * sp, Math.abs(dy) * 2 + rr(1.4, 4.6), dz * rr(1, 4) + Math.sin(a) * sp, z * k, z * rr(.6, 1.2) * k, z * (bone ? 2.2 : rr(.8, 1.6)), bone ? .50 : rr(.13, .24), bone ? .42 : rr(.008, .02), bone ? .32 : rr(.006, .015), 22); }
    for (let i = cnt(3); i > 0; i--) puff(pos.x, pos.y, pos.z, rr(-1, 1), rr(.2, 1.4), rr(-1, 1), rr(.5, 1), .15, rr(.5, .85), bc.r, bc.g, bc.b, .55, 3, 1.4);
  }

  // --- Explosionen ---
  function explosion(pos, radius = 4, kind = 'frag') {
    const x = pos.x, y = Math.max(.35, pos.y || 0), z = pos.z, r = radius, acid = kind === 'acid', rad = kind === 'rad'; if (!near(pos, 40)) return; if (ctx.water) ctx.water.blast(x, z, r); const hue = acid ? 0x9fd84a : rad ? 0x59b4ff : 0xff9a45; col(hue); const cr = acid ? .45 : rad ? .22 : 1, cg = acid ? 1.1 : rad ? .62 : 1, cb = acid ? .15 : rad ? 1.5 : 1;
    L.pulse(V2.set(x, y + 1.1, z), hue, (acid ? 60 : 260) * (r / 4), r * 4.5, acid ? .5 : .55, 2.4); L.pulse(V2.set(x + .3, y + .5, z), hue, acid ? 20 : 130, r * 2.5, 1.1, 1.6);
    flare(x, y + .3, z, r * .55, r * 1.1, .11, C, acid ? 1.2 : 9); flare(x, y + .3, z, r * 1.3, r * .7, .4, C, acid ? .2 : .5);
    if (!acid) {
      for (let i = Math.max(3, cnt(7)); i > 0; i--) { const a = R() * 6.28, d = rr(.05, .30) * r, h = rr(0, .30) * r; P.fire.emit(x + Math.cos(a) * d * .5, y + h * .5, z + Math.sin(a) * d * .5, Math.cos(a) * d * 2.4, h * 2 + .6, Math.sin(a) * d * 2.4, rr(1.0, 1.7), r * rr(.38, .52), r * rr(.72, 1.0), cr, cg, cb, 1, o(0, 64, 3, -.5, 0, 3.4, .3, 0, .5), i * .012); }
      for (let i = cnt(34); i > 0; i--) { const a = R() * 6.28, e = rr(.05, 1.25), sp = rr(3, 15); spark(x, y, z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, rr(.35, 1.2), rr(.008, .020), C, 13, 7); }
      for (let i = cnt(16); i > 0; i--) { const a = R() * 6.28, sp = rr(2, 8), s = rr(.02, .06); P.sprite.emit(x, y, z, Math.cos(a) * sp, rr(3, 9), Math.sin(a) * sp, rr(.8, 1.7), s, s, .10, .09, .08, 1, o(13, 1, .3, 9.8, 0, 0, 0, 1, 16)); }
      for (let i = cnt(14); i > 0; i--) { const a = R() * 6.28, sp = rr(.4, 2); P.sprite.emit(x + rr(-.5, .5) * r * .4, y + rr(.2, 1), z + rr(-.5, .5) * r * .4, Math.cos(a) * sp, rr(.6, 2.2), Math.sin(a) * sp, rr(1.5, 3.2), .010, .006, C.r, C.g, C.b, 1, o(14, 1, 1.2, -.3, 0, 5, 1.2, 0), rr(.1, .4)); }
    }
    const sr = acid ? [.30, .42, .10] : rad ? [.12, .17, .22] : [.075, .068, .062];
    for (let i = Math.max(3, cnt(9)); i > 0; i--) { const a = R() * 6.28, d = rr(.1, .5) * r; puff(x + Math.cos(a) * d * .5, y + rr(0, .9), z + Math.sin(a) * d * .5, Math.cos(a) * d * .9, rr(.5, 1.7), Math.sin(a) * d * .9, rr(2.2, 4.2), r * .20, r * rr(.38, .62), sr[0], sr[1], sr[2], acid ? .45 : .62, 1.3, -.12, acid ? 0 : rr(.10, .35)); }
    for (let i = cnt(12); i > 0; i--) { const a = i / 12 * 6.28 + rr(-.2, .2), sp = r * rr(1.8, 2.9); puff(x + Math.cos(a) * .4, .22, z + Math.sin(a) * .4, Math.cos(a) * sp, rr(.05, .4), Math.sin(a) * sp, rr(.9, 1.9), r * .10, r * rr(.20, .32), .30, .28, .25, .42, 3, 0); }
    ringOnce(pos, r * 1.35, C, acid ? .15 : .35, .38, 1); V2.set(x, 0, z);
    if (acid) dec(V2, null, r * .8, r * .8, R() * 6.28, TILE.puddle[0], KIND.acid, .20, .30, .04, .9, .8, .1, 14); else { scorch(V2, r * .62); if (kind === 'frag') dec(V2, null, r * .20, r * .20, R() * 6.28, TILE.crater[0], KIND.plain, .8, .8, .8, .95); }
    const f = cam.focus, dist = Math.hypot(x - f.x, z - f.z), k = Math.max(0, 1 - dist / (r * 4.5)); cam.shake(.75 * k); api.chroma(k * .6); if (dist < r * 1.6) L.malfunction(.5);
  }
  function scorch(pos, r = 1) { dec(pos, null, r * rr(.9, 1.1), r * rr(.9, 1.1), R() * 6.28, TILE.scorch[0], KIND.plain, 1, 1, 1, .92); }

  // --- Dauer-Emitter (Feuer, Rauch, Säure, Aufheb-Glühen) ---
  const EN = 40, em = Array.from({ length: EN }, () => { const h = { live: false, type: '', pos: new THREE.Vector3(), size: 1, end: 0, acc: 0, src: null, ring: -1, beam: -1, dec: -1, col: new THREE.Color(), gen: 0, max: 1 }; return h; });
  const L0 = Array.from({ length: EN }, () => ({ pos: new THREE.Vector3(), color: 0xff8a35, intensity: 20, range: 9, type: 'fire' }));
  const DEAD = { pos: new THREE.Vector3(), stop() {} };
  function emitter(type, pos, size, dur) {
    let i = em.findIndex(e => !e.live); if (i < 0) return DEAD; const e = em[i], gen = ++e.gen; e.live = true; e.type = type; e.pos.copy(pos); e.size = size; e.end = dur > 0 ? U.uTime.value + dur : Infinity; e.acc = R(); e.src = null; e.ring = e.beam = e.dec = -1; e.i = i;
    return { pos: e.pos, stop() { if (e.gen === gen && e.live) kill(e); }, get alive() { return e.gen === gen && e.live; } };
  }
  function kill(e) { e.live = false; if (e.src) { L.removeSource(e.src); e.src = null; } if (e.ring >= 0) { rd[e.ring * 12 + 7] = 0; rUsed[e.ring] = null; rDirty = true; } if (e.beam >= 0) { bd[e.beam * 16 + 15] = 0; bUsed[e.beam] = null; bDirty = true; } if (e.dec >= 0) D.fade(e.dec); }
  function light(e, color, cd, range, h, type) { const l = L0[e.i]; l.pos.copy(e.pos); l.pos.y += h; l.color = color; l.intensity = cd; l.range = range; l.type = type; e.src = L.addSource(l); e.h = h; }
  const E = p => em.find(e => e.pos === p);
  function fire(pos, size = 1, duration = 0, opt) { const h = emitter('fire', pos, size, duration), e = E(h.pos); if (!e) return h; const lv = ctx.level && ctx.level.lights; if (!(opt && opt.light === false) && !(lv && lv.some(l => l.type === 'fire' && Math.hypot(l.pos.x - pos.x, l.pos.z - pos.z) < 1))) light(e, 0xff7e2e, 26 * size, 6 + 4.5 * size, .55 * size + .3, 'fire'); if (!(opt && opt.scorch === false) && (pos.y || 0) < .3) scorch(pos, size * .75); return h; }
  function smoke(pos, size = 1, dur = 3) { return emitter('smoke', pos, size, dur); }
  function steam(pos, dir, size = 1, dur = 0) { const h = emitter('steam', pos, size, dur), e = E(h.pos); if (e) { e.dx = dir.x; e.dy = dir.y; e.dz = dir.z; } return h; }
  function acid(pos, r = 1, dur = 8) { const h = emitter('acid', pos, r, dur), e = E(h.pos); if (!e) return h; e.dec = dec(pos, null, r * 1.12, r * 1.12, R() * 6.28, TILE.puddle[0], KIND.acid, .24, .34, .05, .92, .9, .15, 60); light(e, 0x9fd850, 2.6 * r, 2.5 + r, .35, 'pool'); return h; }
  function pickupGlow(pos, color = 0xffc060) {
    const h = emitter('glow', pos, 1, 0), e = E(h.pos); if (!e) return h; e.col.set(color); let i = rUsed.indexOf(null); if (i >= 0) { rUsed[i] = e; e.ring = i; rw(i, pos, .62, e.col, .55, 1, U.uTime.value, 0, 2); } i = bUsed.indexOf(null); if (i >= 0) { bUsed[i] = e; e.beam = i; V.copy(pos); V2.copy(pos); V2.y += 1.5; bw(i, V, V2, 0, -1, e.col, .42, .24, 6, R(), 0, 1); } light(e, color, 3.2, 3.6, .5, 'pool'); return h;
  }
  function runEmitters(dt) {
    const t = U.uTime.value;
    for (let i = 0; i < EN; i++) {
      const e = em[i]; if (!e.live) continue; if (t > e.end) { kill(e); continue; } const p = e.pos, s = e.size; if (e.src) { const l = e.src.L.pos; l.x = p.x; l.y = p.y + e.h; l.z = p.z; }
      if (!near(p, 24)) continue; e.acc += dt;
      if (e.type === 'fire') {
        const rate = (4 + 4 * s) * Math.max(.6, ps); while (e.acc > 1 / rate) { e.acc -= 1 / rate; const a = R() * 6.28, d = Math.sqrt(R()) * .32 * s, z = rr(.62, 1.0) * s * (1.15 - d / s); P.flame.emit(p.x + Math.cos(a) * d, p.y - .10 * s, p.z + Math.sin(a) * d, rr(-.05, .05), rr(.05, .25), 0, rr(.8, 1.35), z * .8, z, 1, 1, 1, .85, o((R() * 64) | 0, 40, 1, 0, 0, 2.6, .25, 3, 0, 0));
          if (R() < .5) puff(p.x + rr(-.15, .15) * s, p.y + .85 * s, p.z + rr(-.1, .1) * s, rr(-.1, .1), rr(.8, 1.4), rr(-.1, .1), rr(1.8, 3.2), .14 * s, rr(.5, .85) * s, .085, .08, .075, .34, .5, -.12);
          if (R() < .55 * ps) { col(0xff8030); P.sprite.emit(p.x + rr(-.25, .25) * s, p.y + .3 * s, p.z + rr(-.2, .2) * s, rr(-.4, .4), rr(1, 2.6), rr(-.4, .4), rr(.8, 1.9), .008, .004, C.r, C.g, C.b, 1, o(14, 1, .7, -.4, 0, 8, 1.4, 0)); } }
      } else if (e.type === 'smoke') { const rate = 7 * Math.max(.5, ps); while (e.acc > 1 / rate) { e.acc -= 1 / rate; puff(p.x + rr(-.2, .2) * s, p.y + .1, p.z + rr(-.2, .2) * s, rr(-.3, .3), rr(.5, 1.3), rr(-.3, .3), rr(2, 4), .2 * s, rr(.7, 1.2) * s, .20, .195, .19, .40, .7, -.05); } }
      else if (e.type === 'steam') { const rate = 26 * Math.max(.5, ps); while (e.acc > 1 / rate) { e.acc -= 1 / rate; const v = rr(4, 7) * s; puff(p.x, p.y, p.z, e.dx * v + rr(-.5, .5), e.dy * v + rr(0, .5), e.dz * v + rr(-.5, .5), rr(.7, 1.4), .06 * s, rr(.5, .85) * s, .6, .62, .64, .34, 2.4, -.7); } }
      else if (e.type === 'acid') { const rate = 5 * s * Math.max(.5, ps); while (e.acc > 1 / rate) { e.acc -= 1 / rate; const a = R() * 6.28, d = Math.sqrt(R()) * s * .75; if (R() < .55) puff(p.x + Math.cos(a) * d, .08, p.z + Math.sin(a) * d, 0, rr(.15, .5), 0, rr(1, 2.2), .10, rr(.3, .55), .20, .30, .07, .30, .6, 0); else P.sprite.emit(p.x + Math.cos(a) * d, .04, p.z + Math.sin(a) * d, 0, rr(.1, .6), 0, rr(.25, .5), .010, .04, .3, .42, .08, .8, o(12, 1, 1, 2, 0, 0, 0, 0)); } }
      else if (e.type === 'glow') { if (e.ring >= 0) { const j = e.ring * 12; rd[j] = p.x; rd[j + 2] = p.z; rDirty = true; } if (e.beam >= 0) { const j = e.beam * 16; bd[j] = bd[j + 4] = p.x; bd[j + 2] = bd[j + 6] = p.z; bd[j + 1] = p.y; bd[j + 5] = p.y + 1.5; bDirty = true; } while (e.acc > .22) { e.acc -= .22; if (R() < ps) P.sprite.emit(p.x + rr(-.3, .3), p.y + rr(0, .2), p.z + rr(-.3, .3), 0, rr(.25, .6), 0, rr(1, 2), .009, .004, e.col.r, e.col.g, e.col.b, 1, o(14, 1, .2, 0, 0, 4, .3, 0)); } }
    }
  }
  // --- Strahlen-Handles ---
  const BD = { tscherenkow: [0x3f9dff, 5.5, .24, 11], rad: [0x3f9dff, 5.5, .24, 11], arc: [0x86b8ff, 5, .42, 9], tesla: [0x86b8ff, 5, .42, 9], hook: [0x888888, 1, .024, 0], kern: [0xffb46a, 6, .62, 26], laser: [0xff2a1c, 1.3, .016, 0] };
  function beam(from, to, kind = 'tscherenkow', color) {
    let i = bUsed.indexOf(null, 1); if (i < 0) return { set() {}, stop() {} }; const d = BD[kind] || BD.tscherenkow, id = BEAM_KIND[kind] || 2, c = new THREE.Color(color || d[0]), seed = R(); let a = 1, last = 0;
    const h = { set(f, t) { if (bUsed[i] !== h) return; bw(i, f, t, U.uTime.value, -1, c, d[1], d[2], id, seed, 0, a); if (d[3] && U.uTime.value - last > .045) { last = U.uTime.value; L.pulse(V2.copy(f).lerp(t, .2), c, d[3], 8, .14, 1); L.pulse(V2.copy(t), c, d[3] * 1.4, 7, .14, 1); if (id !== 1) { spark(t.x, t.y, t.z, rr(-3, 3), rr(0, 4), rr(-3, 3), rr(.1, .35), .008, c, 9, 9); flare(t.x, t.y, t.z, .22, .12, .09, c, 2.5); } } }, stop() { if (bUsed[i] === h) { bUsed[i] = null; bd[i * 16 + 15] = 0; bDirty = true; } } };
    bUsed[i] = h; h.set(from, to); return h;
  }
  function arc(from, to, color = 0x86b8ff, dur = .18) { bw(bHead, from, to, U.uTime.value, dur, col(color), 5, .4, 3, R(), 0, 1); bHead = BH + (bHead - BH + 1) % (BN - BH); L.pulse(V2.copy(to), color, 22, 7, dur, 1.2); }
  // Laser belegt fest Platz 0
  let laserCol = new THREE.Color(0xff2a1c); bUsed[0] = 'laser';
  function laser(from, to, visible = true) { if (!visible) { if (bd[15] > 0) { bd[15] = 0; bDirty = true; } return; } bw(0, from, to, 0, -1, laserCol, 1.25, .017, 1, 0, 0, 1); flare(to.x, to.y, to.z, .045, .045, .05, laserCol, 3.2); }

  // --- Geschossmodelle (G.fx.proj) ---
  const pm = { metal: new THREE.MeshStandardMaterial({ color: 0x30352a, metalness: .6, roughness: .5 }), steel: new THREE.MeshStandardMaterial({ color: 0x9a9a98, metalness: .9, roughness: .35 }), glass: new THREE.MeshStandardMaterial({ color: 0x3a4a24, roughness: .12 }), rock: new THREE.MeshStandardMaterial({ color: 0x6d6a64, roughness: .95 }), wood: new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: .8 }), meat: new THREE.MeshStandardMaterial({ color: 0x4a0d0a, roughness: .28 }), acid: new THREE.MeshStandardMaterial({ color: 0x5f7a1c, roughness: .1, emissive: 0x2a3a06 }) };
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 10), sph = new THREE.IcosahedronGeometry(1, 2), bx = new THREE.BoxGeometry(1, 1, 1), parts = { frag: [[sph, 'metal', 0, 0, 0, .042, .052, .042], [cyl, 'steel', 0, .055, 0, .014, .035, .014], [bx, 'steel', .02, .045, 0, .01, .07, .014]], grenade40: [[cyl, 'metal', 0, 0, 0, .022, .06, .022], [sph, 'steel', 0, .03, 0, .022, .03, .022]], molotow: [[cyl, 'glass', 0, 0, 0, .042, .15, .042], [cyl, 'glass', 0, .11, 0, .016, .08, .016], [bx, 'rock', 0, .16, 0, .02, .05, .02]], mine: [[cyl, 'metal', 0, 0, 0, .10, .045, .10], [cyl, 'steel', 0, .03, 0, .045, .02, .045]], axe: [[bx, 'wood', 0, 0, 0, .035, .8, .045], [bx, 'steel', .09, .33, 0, .2, .15, .025]], acid: [[sph, 'acid', 0, 0, 0, .13, .13, .13]], rubble: [[gibGeo, 'rock', 0, 0, 0, .55, .42, .48]], flesh: [[gibGeo, 'meat', 0, 0, 0, .36, .28, .32]], hook: [[cyl, 'steel', 0, 0, 0, .02, .26, .02], [bx, 'steel', .06, -.12, 0, .14, .03, .03], [bx, 'steel', .13, -.07, 0, .03, .11, .03]] };
  const pool = {}; const live = [];
  function proj(kind, pos) {
    const k = parts[kind] ? kind : 'rubble', l = pool[k] || (pool[k] = []); let g = l.pop(); if (!g) { g = new THREE.Group(); for (const a of parts[k]) { const m = new THREE.Mesh(a[0], pm[a[1]]); m.position.set(a[2], a[3], a[4]); m.scale.set(a[5], a[6], a[7]); m.castShadow = true; g.add(m); } }
    g.position.copy(pos); scene.add(g); const h = { pos: g.position, rot: g.rotation, spin: kind === 'axe' ? 13 : kind === 'mine' ? 0 : 7, kind, g, _t: 0, _l: g.position.clone(), stop() { const i = live.indexOf(h); if (i < 0) return; live.splice(i, 1); scene.remove(g); l.push(g); if (h.f) { h.f.stop(); h.f = null; } } }; live.push(h); return h;
  }
  function runProj(dt) { for (const h of live) { const sp = h._l.distanceTo(h.pos) / Math.max(dt, 1e-3); if (sp > .3) { h.g.rotation.x += h.spin * dt; h.g.rotation.z += h.spin * .4 * dt; } h._l.copy(h.pos); h._t += dt; if (h._t > .03) { h._t = 0; const p = h.pos; if (h.kind === 'molotow') { col(0xff8030); P.flame.emit(p.x, p.y + .05, p.z, 0, .3, 0, .35, .13, .07, 1, .9, .8, .9, o((R() * 64) | 0, 20, 1, 0, 0, 4, 0, 3, 0, 0)); } else if (h.kind === 'grenade40' && sp > 2) puff(p.x, p.y, p.z, 0, .1, 0, .7, .04, .16, .4, .4, .4, .25, 1, 0); else if (h.kind === 'acid' && sp > 1) P.sprite.emit(p.x, p.y, p.z, rr(-.4, .4), rr(-.2, .4), rr(-.4, .4), .5, .03, .02, .3, .42, .08, .9, o(14, 1, .5, 9.8, 1, 0, 0, 2)); else if (h.kind === 'flesh' && sp > 1) { bc.set(BLOOD); P.sprite.emit(p.x, p.y, p.z, rr(-.4, .4), 0, rr(-.4, .4), .5, .025, .02, bc.r, bc.g, bc.b, .9, o(14, 1, .5, 9.8, 1, 0, 0, 2)); } } } }

  /** Flammenwerfer-Stoß: je Bild/Schuss aufrufen */
  function flameJet(pos, dir, len = 6) { V.copy(dir).normalize(); const dx = V.x, dy = V.y, dz = V.z; basis(V); for (let i = Math.max(1, cnt(3)); i > 0; i--) { cone(V.set(dx, dy, dz), .10, V2); const sp = len * rr(2.0, 2.6), l = rr(.5, .75); P.fire.emit(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + .2, V2.z * sp, l * 1.5, .16, rr(1.0, 1.5), 1, 1, 1, .75, o(1, 30, 2.1, -1.2, 0, 4.5, .3, 0, 2)); } if (R() < .4) { col(0xffa050); spark(pos.x + dx, pos.y, pos.z + dz, dx * 9 + rr(-1, 1), rr(0, 2), dz * 9 + rr(-1, 1), .6, .008, C); } L.pulse(V2.set(pos.x + dx * len * .45, pos.y + .5, pos.z + dz * len * .45), 0xff8a3c, 46 * rr(.7, 1.2), 11, .16, 1); }

  const api = {
    muzzle, tracer, shell, impact, blood, gib, bloodPool, explosion, scorch, fire, smoke, steam, acid, beam, arc, laser, pickupGlow, proj, flameJet,
    dust(pos, n = 4) { for (let i = cnt(n); i > 0; i--) puff(pos.x + rr(-.3, .3), .12, pos.z + rr(-.3, .3), rr(-.8, .8), rr(.1, .6), rr(-.8, .8), rr(.8, 1.8), .10, rr(.35, .7), .36, .33, .29, .38, 2.4, 0); },
    spark(pos, dir, n = 10) { col(0xffb463); V.copy(dir || UP).normalize(); const dx = V.x, dy = V.y, dz = V.z; basis(V); for (let i = Math.max(1, cnt(n)); i > 0; i--) { cone(V.set(dx, dy, dz), .7, V2); const sp = rr(2, 8); spark(pos.x, pos.y, pos.z, V2.x * sp, V2.y * sp + .8, V2.z * sp, rr(.2, .8), rr(.005, .012), C, 11, 9); } flare(pos.x, pos.y, pos.z, .14, .08, .08, C, 5); L.pulse(pos, 0xffc080, 9, 4.5, .12); },
    light(pos, color = 0xffffff, intensity = 20, range = 8, dur = .2) { L.pulse(pos, color, intensity, range, dur, 1.5); },
    smear(from, to, w = .3) { const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz); if (l < .05) return; bc.set(BLOOD); V.set((from.x + to.x) / 2, 0, (from.z + to.z) / 2); dec(V, null, l * .58, w, Math.atan2(dx, dz), TILE.smear[0], KIND.blood, bc.r, bc.g, bc.b, .85, .1, .75, 40); },
    ring(pos, radius = 2, color = 0xff4030, dur = 1, style) { ringOnce(pos, radius, col(color), style === 'wave' ? 1.1 : .8, dur, style === 'wave' ? 1 : style === 'zone' ? 3 : 0); },
    zone(pos, radius, color = 0x8fd0ff) { const i = rUsed.indexOf(null); if (i < 0) return DEAD; const h = { pos: new THREE.Vector3().copy(pos), stop() { if (rUsed[i] === h) { rUsed[i] = null; rd[i * 12 + 7] = 0; rDirty = true; } } }; rUsed[i] = h; rw(i, pos, radius, col(color), .8, 1, U.uTime.value, 0, 3); return h; },
    damageFlash(v = 1) { post.state.damage = Math.max(post.state.damage, v); }, lowHealth(v) { post.state.low = v; }, chroma(v) { post.state.chroma = Math.max(post.state.chroma, v); }, radiation(v) { post.state.rad = v; }, desaturate(v) { post.state.desat = v; },
    setLaserColor(c) { laserCol.set(c || 0xff2a1c); },
    clear(all) { for (const e of em) if (e.live && (all || e.end !== Infinity || e.type !== 'fire')) kill(e); for (const h of live.slice()) h.stop(); D.clear(); P.clear(); shells.clear(); gibs.clear(); rd.fill(0); bd.fill(0); rDirty = bDirty = true; rUsed.fill(null); bUsed.fill(null); bUsed[0] = 'laser'; Object.assign(post.state, { damage: 0, low: 0, chroma: 0, rad: 0, desat: 0 }); },
    setQuality(nq) { q = nq; ps = q.particles.scale; shells.setMax(q.shells, false); gibs.setMax(q.gibs, q.id === 'high' || q.id === 'ultra'); beamMat.defines.LCOUNT = 3; },
    update(dt) { runEmitters(dt); runProj(dt); shells.update(dt); gibs.update(dt); if (bDirty) { bb.needsUpdate = true; bDirty = false; } if (rDirty) { rb.needsUpdate = true; rDirty = false; } },
    _mats: [beamMat, ringMat],
  };
  if (G.events) {
    G.events.on('step', d => { if (!d || !d.pos) return; const wet = d.mat === 'water' || (ctx.isOutside(d.pos.x, d.pos.z) && U.uWet.value.z > .1); if (wet && near(d.pos, 16)) P.sprite.emit(d.pos.x, .07, d.pos.z, 0, 0, 0, .28, .08, .20, .35, .4, .45, .55, o(11, 1, 0, 0, 0, 0, 0, 0, 0, 0)); });
    G.events.on('emp', d => { if (d && d.on) L.malfunction(3); });
  }
  return api;
}
