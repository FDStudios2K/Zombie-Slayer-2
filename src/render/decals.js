// Bleibende Decals: ein instanzierter Draw Call (MeshStandardMaterial, reagiert auf alle Lichter/Schatten), Ringpuffer:
// ist er voll, blenden die ältesten aus. Dazu Kontaktschatten unter Figuren.
import * as THREE from '../../vendor/three.module.js';
// Kacheln im Atlas fx_decals
export const TILE = { pool: [0, 1], splat: [2, 3, 4], spray: [5, 6], drip: [7], smear: [8], hole_concrete: [9], hole_metal: [10], hole_tile: [11], scorch: [12], puddle: [13], crater: [14], blob: [15] };
const X = new THREE.Vector3(), Y = new THREE.Vector3(), N = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const FADE = 2.5, S = 20;
export const KIND = { blood: 0, plain: 1, acid: 2 };

export function createDecals(ctx) {
  const { U, scene } = ctx;
  let max = 0, mesh = null, buf = null, data = null, head = 0, used = 0, dirtyA = 1e9, dirtyB = -1;
  const mat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 1 });
  mat.name = 'fxDecals';
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = U.uTime; s.uniforms.uAtlas = { value: ctx.tex.decals };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 dPos,dX,dY,dCol,dTim; uniform float uTime; varying vec2 vDuv; varying vec4 vDc; varying vec4 vDk; varying float vTile;`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(cross(dX.xyz,dY.xyz));')
      .replace('#include <begin_vertex>', `float age=uTime-dTim.x; float fade=1.-smoothstep(dTim.w,dTim.w+${FADE.toFixed(1)},uTime);
        float gr=clamp(age/max(dTim.y,.001),0.,1.); gr=1.-(1.-gr)*(1.-gr); float g0=dX.w; gr=mix(g0,1.,gr);
        float sc=(fade<=0.||age<0.)?0.:1.;
        vec3 transformed=dPos.xyz+(dX.xyz*position.x+dY.xyz*position.y)*sc; vDuv=position.xy*.5+.5; vTile=dPos.w; vDc=vec4(dCol.rgb,dCol.a*fade);
        vDk=vec4(gr,clamp(age/max(dTim.z,.001),0.,1.),dY.w,age);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uAtlas; uniform float uTime; varying vec2 vDuv; varying vec4 vDc; varying vec4 vDk; varying float vTile; float gH=0.,gW=0.;`)
      .replace('#include <map_fragment>', `
        vec2 cell=vec2(mod(vTile+.5,4.)-.5,floor((vTile+.01)/4.)); cell.x=floor(cell.x+.5); vec2 q=clamp(vDuv,.004,.996); vec2 auv=(vec2(cell.x+q.x,cell.y+1.-q.y))*.25;
        vec4 tx=textureGrad(uAtlas,auv,dFdx(vDuv)*.25,dFdy(vDuv)*.25);
        if(vDk.z<.5||vDk.z>1.5){ // Blut / Säure: A = Dicke, wächst über Schwelle
          float th=mix(.80,.05,vDk.x); gH=clamp((tx.a-th)/(1.-th),0.,1.); float a=smoothstep(th,th+.05,tx.a);
          float dry=vDk.y; float thick=clamp(gH*2.1+.18,0.,1.); vec3 b=vDc.rgb*mix(.80,.17,thick)*(.72+.45*tx.r); 
          float rim=smoothstep(.12,.0,gH)*dry; b=mix(b,b*vec3(.50,.36,.33),dry*.8)*(1.-.45*rim);
          diffuseColor=vec4(b,a*vDc.a*mix(.88,.98,thick)); gW=1.-dry*.8;
        } else { diffuseColor=vec4(tx.rgb*vDc.rgb,tx.a*vDc.a); }
        if(diffuseColor.a<.004) discard;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vDk.z>.5&&vDk.z<1.5?.92:mix(.62,.17,gW);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif(gW<=0.){ material.specularColorBlended*=.12; material.specularF90*=.12; }')
      .replace('#include <normal_fragment_maps>', `
        if(gW>.0){ vec3 dpx=dFdx(-vViewPosition),dpy=dFdy(-vViewPosition); float hs=smoothstep(0.,.35,gH)*.014; vec3 r1=cross(dpy,normal),r2=cross(normal,dpx); float det=dot(dpx,r1);
          vec3 gr=sign(det)*(dFdx(hs)*r1+dFdy(hs)*r2); normal=normalize(max(abs(det),1e-9)*normal-gr*gW); }`);
  };
  function alloc(n) {
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    const old = data, oldMax = max, oldUsed = used, oldHead = head;
    max = n; data = new Float32Array(max * S); head = used = 0;
    if (old) { const c = Math.min(oldUsed, max); for (let i = 0; i < c; i++) { const j = ((oldHead - c + i) % oldMax + oldMax) % oldMax; data.set(old.subarray(j * S, j * S + S), i * S); } used = c; head = c % max; }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    buf = new THREE.InstancedInterleavedBuffer(data, S, 1); buf.setUsage(THREE.DynamicDrawUsage);
    ['dPos', 'dX', 'dY', 'dCol', 'dTim'].forEach((a, i) => g.setAttribute(a, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
    g.instanceCount = used; mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.layers.set(1); mesh.name = 'fxDecals'; scene.add(mesh);
  }
  // Kontaktschatten
  let cmesh = null, cdata = null, cbuf = null, cmax = 0;
  const cmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 cP; attribute vec4 cQ; varying vec2 u; varying float k; void main(){ u=position.xy; k=cP.w; float c=cos(cQ.z),s=sin(cQ.z); vec2 p=vec2(position.x*cQ.x,position.y*cQ.y); gl_Position=projectionMatrix*viewMatrix*vec4(cP.x+p.x*c+p.y*s,cP.y,cP.z-p.x*s+p.y*c,1.); }`,
    fragmentShader: `varying vec2 u; varying float k; void main(){ float r=dot(u,u); float a=exp(-r*3.2)*(1.-smoothstep(.7,1.,r)); float f=exp(-dot(u*vec2(2.4,2.2)-vec2(.85,.2),u*vec2(2.4,2.2)-vec2(.85,.2))*2.)+exp(-dot(u*vec2(2.4,2.2)+vec2(.85,.2),u*vec2(2.4,2.2)+vec2(.85,.2))*2.); gl_FragColor=vec4(0.,0.,0.,clamp(a*.62+f*.35,0.,.88)*k); }`,
  });
  function allocC(n) {
    if (cmesh) { scene.remove(cmesh); cmesh.geometry.dispose(); }
    cmax = n; cdata = new Float32Array(n * 8); const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    cbuf = new THREE.InstancedInterleavedBuffer(cdata, 8, 1); cbuf.setUsage(THREE.DynamicDrawUsage); g.setAttribute('cP', new THREE.InterleavedBufferAttribute(cbuf, 4, 0)); g.setAttribute('cQ', new THREE.InterleavedBufferAttribute(cbuf, 4, 4));
    g.instanceCount = 0; cmesh = new THREE.Mesh(g, cmat); cmesh.frustumCulled = false; cmesh.renderOrder = 0.5; cmesh.layers.set(1); cmesh.name = 'fxContact'; scene.add(cmesh);
  }
  const mark = i => { if (i < dirtyA) dirtyA = i; if (i > dirtyB) dirtyB = i; };
  const api = {
    mat, cmat,
    setQuality(q) { alloc(q.decals.max); allocC(q.decals.contact); },
    /** pos, normal (null = Boden), sx/sz halbe Größe, rot (rad; Kachel-+x zeigt bei rot in Weltrichtung (sin,cos)), o{tile,kind,r,g,b,a,grow,g0,dry,delay} */
    add(pos, normal, sx, sy, rot, o) {
      const i = head; head = (head + 1) % max; if (used < max) mesh.geometry.instanceCount = ++used;
      const j = i * S, d = data, t = U.uTime.value + (o.delay || 0);
      if (normal && Math.abs(normal.y) < 0.8) { N.copy(normal).normalize(); X.crossVectors(UP, N).normalize(); Y.crossVectors(N, X); const c = Math.cos(rot), s = Math.sin(rot), xx = X.x, xy = X.y, xz = X.z; X.set(xx * c + Y.x * s, xy * c + Y.y * s, xz * c + Y.z * s); Y.crossVectors(N, X); }
      else { N.copy(UP); X.set(Math.sin(rot), 0, Math.cos(rot)); Y.crossVectors(N, X); }
      const e = 0.005 + (i % 16) * 0.0006;
      d[j] = pos.x + N.x * e; d[j + 1] = (N.y > 0.5 ? Math.max(0, pos.y) : pos.y) + N.y * e; d[j + 2] = pos.z + N.z * e; d[j + 3] = o.tile;
      d[j + 4] = X.x * sx; d[j + 5] = X.y * sx; d[j + 6] = X.z * sx; d[j + 7] = o.g0 ?? 1;
      d[j + 8] = Y.x * sy; d[j + 9] = Y.y * sy; d[j + 10] = Y.z * sy; d[j + 11] = o.kind || 0;
      d[j + 12] = o.r; d[j + 13] = o.g; d[j + 14] = o.b; d[j + 15] = o.a ?? 1;
      d[j + 16] = t; d[j + 17] = o.grow || 0; d[j + 18] = o.dry || 45; d[j + 19] = 1e9; mark(i);
      if (used === max) { const k = (head + Math.max(4, max >> 5)) % max, m = k * S + 19; if (data[m] > 1e8) { data[m] = U.uTime.value; mark(k); } }
      return i;
    },
    fade(i, birth) { if (i >= 0 && i < max && data[i * S + 19] > 1e8) { data[i * S + 19] = U.uTime.value; mark(i); } },
    clear() { data.fill(0); used = head = 0; mesh.geometry.instanceCount = 0; buf.needsUpdate = true; },
    contacts(list, extra) {
      let n = 0;
      if (list) for (const a of list) {
        if (n >= cmax) break; if (!a || a.visible === false || !a.pos) continue;
        const j = n * 8, s = (a.scale && a.scale.x ? a.scale.x : a.scale) || 1, rd = a.isRagdoll;
        cdata[j] = a.pos.x; cdata[j + 1] = 0.011 + (n & 7) * 0.0004; cdata[j + 2] = a.pos.z; const h = Math.max(0, a.pos.y || 0); cdata[j + 3] = (a.opacity ?? 1) * (rd ? 0.75 : 1) / (1 + h * 2.2);
        const r = a.contactRadius || 0.62 * s; cdata[j + 4] = rd ? r * 1.25 : r; cdata[j + 5] = (rd ? r * 1.25 : r * 0.86) * (1 + h * 0.4); cdata[j + 6] = a.yaw || 0; cdata[j + 7] = 0; n++;
      }
      cmesh.geometry.instanceCount = n; if (n) { cbuf.addUpdateRange(0, n * 8); cbuf.needsUpdate = true; }
    },
    update() { if (dirtyB >= 0) { buf.addUpdateRange(dirtyA * S, (dirtyB - dirtyA + 1) * S); buf.needsUpdate = true; dirtyA = 1e9; dirtyB = -1; } },
    get count() { return used; },
  };
  return api;
}
