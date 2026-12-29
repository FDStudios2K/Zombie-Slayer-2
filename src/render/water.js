// Beckenwasser am PC: Wellensimulation (Tropfen, Druckwellen, Echo an den Wänden), daraus gerechnete Lichtnetze, Lichtbrechung über das fertige Bild,
// Spiegelung und blaues Leuchten der Brennelemente als Lichtstreuung im Wasser. Läuft als eigener Durchgang nach der Szene, nur wenn ein Becken im Bild ist.
import * as THREE from '../../vendor/three.module.js';
import { LIGHT_GLSL } from './lights.js';
const HF = THREE.HalfFloatType, DX = 1 / 32, MAXD = 8;     // Raster der Simulation in m, Tropfen je Schritt
const SPEC = 4;                                            // Kachelgröße der feinen Wellen in m

// Leuchten der Brennelemente (Tscherenkow-Licht): fünf Quellen je Becken knapp über den Gestellen. glowAt = Licht an einem Punkt, air = aufsummierte Streuung entlang des Sehstrahls
export const GLOW = /* glsl */`
vec3 glowSrc(int i,vec4 R){ vec2 c=(R.xy+R.zw)*.5; vec2 o=i==0?vec2(.1,.2):i==1?vec2(-1.35,-2.4):i==2?vec2(1.25,-2.0):i==3?vec2(-1.15,2.5):vec2(1.45,2.7); return vec3(c.x+o.x,-3.35,c.y+o.y); }
vec3 glowAt(vec3 p,vec4 R){ vec3 s=vec3(0.); for(int i=0;i<5;i++){ vec3 l=glowSrc(i,R)-p; float d2=dot(l,l); s+=(vec3(.10,.44,.95)+vec3(.22,.26,.10)*exp(-d2*1.6))*exp(-sqrt(d2)*vec3(.55,.20,.10))*(i==0?1.35:.85)/(d2+.55); } return s; }
vec3 air(vec3 a,vec3 d,float L,vec4 R){ vec3 s=vec3(0.); for(int i=0;i<5;i++){ vec3 v=glowSrc(i,R)-a; float b=dot(v,d),h=sqrt(max(dot(v,v)-b*b,0.)+.30); float k=(atan((L-b)/h)+atan(b/h))/h; s+=(vec3(.006,.060,.20)+vec3(.06,.26,.30)*exp(-h*h*.9))*k*exp(-(length(v)*.35+h*1.1)*vec3(.55,.34,.17))*(i==0?1.35:.85); } return s*.20; }`;

/** kachelbare Wellen: Steigung x,z und Höhe aus vielen ebenen Wellen */
function waveTexture() {
  const n = 256, H = new Float32Array(n * n), GX = new Float32Array(n * n), GZ = new Float32Array(n * n); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 64; k++) {
    const m = 2 + Math.pow(rnd(), 1.6) * 20, a = rnd() * 6.283, kx = Math.round(Math.cos(a) * m), kz = Math.round(Math.sin(a) * m), l = Math.hypot(kx, kz); if (l < 1.5) continue;
    const ph = rnd() * 6.283, A = Math.exp(-l * .10) / Math.pow(l, 1.15), w = 6.28318 / n, cx = new Float32Array(n), sx = new Float32Array(n); for (let i = 0; i < n; i++) { cx[i] = Math.cos(kx * i * w); sx[i] = Math.sin(kx * i * w); }
    for (let j = 0; j < n; j++) { const c = Math.cos(kz * j * w + ph), s = Math.sin(kz * j * w + ph); for (let i = 0; i < n; i++) { const S = sx[i] * c + cx[i] * s, q = (cx[i] * c - sx[i] * s) * A, o = j * n + i; H[o] += S * A; GX[o] += q * kx; GZ[o] += q * kz; } }
  }
  let r = 0; for (let i = 0; i < n * n; i++) r += GX[i] * GX[i] + GZ[i] * GZ[i]; r = 1 / Math.sqrt(r / n / n); const d = new Uint16Array(n * n * 4), h = THREE.DataUtils.toHalfFloat;
  for (let i = 0; i < n * n; i++) { d[i * 4] = h(GX[i] * r); d[i * 4 + 1] = h(GZ[i] * r); d[i * 4 + 2] = h(H[i]); d[i * 4 + 3] = h(1); }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, HF); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

const SLOPE = /* glsl */`uniform sampler2D uSim, uWave; uniform vec4 uBox; uniform vec2 uPx; uniform float uTime;
  vec2 simUv(vec2 p){ return (p-uBox.xy)/uBox.zw; }
  vec2 simSlope(vec2 p){ vec2 u=simUv(p); return vec2(texture2D(uSim,u+vec2(uPx.x,0.)).r-texture2D(uSim,u-vec2(uPx.x,0.)).r,texture2D(uSim,u+vec2(0.,uPx.y)).r-texture2D(uSim,u-vec2(0.,uPx.y)).r)*${(.5 / DX).toFixed(1)}; }
  vec2 fineSlope(vec2 p){ float t=uTime; vec2 q=p/${SPEC.toFixed(1)};
    vec2 a=texture2D(uWave,q+t*vec2(.021,.013)).xy, b=texture2D(uWave,vec2(q.y,-q.x)*1.37+t*vec2(-.017,.024)).xy, c=texture2D(uWave,q*.43+t*vec2(-.011,.008)).xy;
    vec2 e=texture2D(uWave,q*3.3+t*vec2(.05,-.06)).xy;
    return a*.017+vec2(-b.y,b.x)*.015+c*.024+e*.010; }`;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export function createWater(ctx) {
  const { renderer, U } = ctx, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(), tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const full = new THREE.Mesh(tri); full.frustumCulled = false; sc.add(full); const wScene = new THREE.Scene(), cScene = new THREE.Scene(); wScene.matrixWorldAutoUpdate = cScene.matrixWorldAutoUpdate = false;
  let level = null, pools = [], on = false, S = null, rt = null, acc = 0, dripT = 1, ambT = 0; const drops = [], later = [], boxes = [], fr = new THREE.Frustum(), M4 = new THREE.Matrix4();
  const uBox = { value: new THREE.Vector4(0, 0, 1, 1) }, uPx = { value: new THREE.Vector2() }, uSim = { value: null }, uWave = { value: null }, uTime = { value: 0 }, uPools = { value: [new THREE.Vector4(), new THREE.Vector4()] };
  const base = { uSim, uWave, uBox, uPx, uTime };
  const raw = (fragmentShader, uniforms, o) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...o });

  // --- Wellensimulation: Höhe, Geschwindigkeit; an den Beckenwänden wird zurückgeworfen ---
  const simM = raw(`varying vec2 vUv; uniform sampler2D uSim; uniform vec4 uBox,uPools[2],uDrop[${MAXD}]; uniform vec2 uPx;
    float in1(vec2 p,vec4 r){ return step(r.x,p.x)*step(r.y,p.y)*step(p.x,r.z)*step(p.y,r.w); } float inP(vec2 p){ return max(in1(p,uPools[0]),in1(p,uPools[1])); }
    void main(){ vec2 p=uBox.xy+vUv*uBox.zw; if(inP(p)<.5){ gl_FragColor=vec4(0.); return; } vec2 s=textureLod(uSim,vUv,0.).rg; float a=0.; vec2 e=uPx*uBox.zw;
      for(int i=0;i<4;i++){ vec2 o=i==0?vec2(1.,0.):i==1?vec2(-1.,0.):i==2?vec2(0.,1.):vec2(0.,-1.); a+=mix(s.r,textureLod(uSim,vUv+o*uPx,0.).r,inP(p+o*e)); }
      s.g+=(a*.25-s.r)*.62; s.g*=.9935; s.r+=s.g; s.r*=.9994;
      for(int i=0;i<${MAXD};i++){ vec4 d=uDrop[i]; if(d.w==0.) continue; vec2 q=p-d.xy; float k=dot(q,q)/(d.z*d.z); if(k<9.) s.r-=d.w*(1.-k)*exp(-k); }
      gl_FragColor=vec4(clamp(s,-1.,1.),0.,1.); }`, { uSim: { value: null }, uBox, uPx, uPools, uDrop: { value: Array.from({ length: MAXD }, () => new THREE.Vector4()) } }, { blending: THREE.NoBlending });

  // --- Lichtnetze: Oberfläche als Gitter auf den Grund gebrochen, Helligkeit = Verhältnis der Flächen ---
  const cauM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide, uniforms: { ...base },
    vertexShader: `${SLOPE} varying vec2 vA,vB; void main(){ vec2 p=position.xz; vA=p; vec2 q=p-(simSlope(p)*1.25+fineSlope(p)*1.5)*1.25; vB=q; gl_Position=vec4(simUv(q)*2.-1.,0.,1.); }`,
    fragmentShader: 'varying vec2 vA,vB; void main(){ vec2 ax=dFdx(vA),ay=dFdy(vA),bx=dFdx(vB),by=dFdy(vB); float a=abs(ax.x*ay.y-ax.y*ay.x),b=abs(bx.x*by.y-bx.y*by.x); gl_FragColor=vec4(vec3(min(a/max(b,1e-9),14.)),1.); }' });
  const copyM = raw('varying vec2 vUv; uniform sampler2D uT; void main(){ gl_FragColor=texture2D(uT,vUv); }', { uT: { value: null } }, { blending: THREE.NoBlending });

  // --- Oberfläche ---
  const surfU = { ...base, uPools, uScene: { value: null }, uCaus: { value: null }, uDepth: U.uDepth, uRefl: U.uRefl, uRes: U.uRes, uNoise: U.uNoise, uVP: { value: new THREE.Matrix4() }, uIVP: { value: new THREE.Matrix4() }, uGlow: { value: 1 }, uPower: { value: 0 }, uY: { value: -.45 }, uProbe: { value: null }, uProbeR: { value: new THREE.Vector4(0, 0, 1, 1) } };
  for (const k of ['uLP', 'uLC', 'uLD', 'uLB', 'uFP', 'uFD', 'uFC', 'uFA', 'uAmb']) surfU[k] = U[k];
  const surfM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: surfU, defines: { LCOUNT: 8 },
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`varying vec3 vP; uniform sampler2D uScene,uCaus,uRefl,uNoise,uProbe; uniform highp sampler2D uDepth; uniform vec4 uRes,uPools[2],uProbeR; uniform highp mat4 uVP,uIVP; uniform float uGlow,uPower,uY;
    ${SLOPE} ${LIGHT_GLSL}
    vec3 at(vec2 u,float d){ vec4 p=uIVP*vec4(u*2.-1.,d*2.-1.,1.); return p.xyz/p.w; }
    ${GLOW}
    void main(){
      vec2 uv=gl_FragCoord.xy*uRes.zw; vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 sc0=texture2D(uScene,uv).rgb;
      float cov=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==2?-.6:.6,i<2?-.6:.6); cov+=step(gl_FragCoord.z-1e-5,textureLod(uDepth,uv+o*uRes.zw,0.).r)*.25; } 
      vec2 p=vP.xz; vec4 R=p.x<(uPools[0].z+uPools[1].x)*.5?uPools[0]:uPools[1]; vec2 ed=min(p-R.xy,R.zw-p); float edge=min(ed.x,ed.y);
      vec2 ss=simSlope(p), fs=fineSlope(p); vec2 sl=ss+fs; vec2 men=vec2(ed.x<ed.y?sign(R.x+R.z-2.*p.x):0.,ed.x<ed.y?0.:sign(R.y+R.w-2.*p.y)); sl+=men*-.55*exp(-edge*42.);   // Rand zieht sich an der Wand hoch
      vec3 Nv=normalize(vec3(-sl.x,1.,-sl.y)); vec3 d=-V;
      // Brechung: Abweichung gegenüber der glatten Oberfläche, damit am Beckenrand nichts fehlt
      vec3 r0=refract(d,vec3(0.,1.,0.),.752), r1=refract(d,Nv,.752); vec3 d2=normalize(d+(r1-r0)*1.05); float dz=textureLod(uDepth,uv,0.).r; vec3 X=at(uv,dz); float L=length(X-vP);
      vec3 T=vP+d2*L; vec4 c=uVP*vec4(T,1.); vec2 u2=c.xy/c.w*.5+.5; vec2 du=u2-uv; float k=1.;
      for(int i=0;i<3;i++){ float z2=textureLod(uDepth,uv+du*k,0.).r; if(z2>gl_FragCoord.z+1e-5&&at(uv+du*k,z2).y<uY+.02) break; k*=i==1?0.:.45; }
      u2=uv+du*k; X=at(u2,textureLod(uDepth,u2,0.).r); L=length(X-vP); vec2 ca=du*k*.055;
      vec3 bed=vec3(texture2D(uScene,u2-ca).r,texture2D(uScene,u2).g,texture2D(uScene,u2+ca).b);
      float dp=max(0.,uY-X.y); vec2 xi=X.xz-R.xy, xo=R.zw-X.xz; vec2 wn=vec2(step(xi.x,.06)-step(xo.x,.06),step(xi.y,.06)-step(xo.y,.06)); vec2 cu=X.xz+(vec2(.10,-.16)+wn*.75)*dp; vec3 cs=vec3(texture2D(uCaus,simUv(cu+ss*.03)).r,texture2D(uCaus,simUv(cu)).r,texture2D(uCaus,simUv(cu-ss*.03)).r);
      float cf=smoothstep(0.,1.4,dp); cs=mix(vec3(1.),cs,cf*.85); bed*=.42+.62*cs; bed+=bed*max(cs-1.15,0.)*(.7+.9*uPower);
      vec3 tr=exp(-L*vec3(.34,.075,.026)); vec3 col=bed*tr;
      col+=air(vP,d2,L,R)*uGlow*(1.+.10*(texture2D(uCaus,simUv(p)).r-1.)); col+=vec3(.0015,.010,.026)*(1.-tr.r)*(.6+uPower);
      // Staub im Wasser, in drei Tiefen
      for(int i=0;i<3;i++){ float hy=.5+float(i)*.9; vec3 q=vP+d2*(hy/max(-d2.y,.2)); if(hy>dp-.2) break; vec2 g=q.xz*(5.+float(i)*2.)+vec2(uTime*.03,uTime*(.02+.01*float(i))); vec2 ic=floor(g); vec4 h=textureLod(uNoise,(ic+.5)/256.,0.); vec2 f=fract(g)-.5-(h.rb-.5)*.7; float m=smoothstep(.05,.0,length(f))*step(.60,h.a); col+=m*(.02+glowAt(q,R)*.16*uGlow)*exp(-hy*vec3(.3,.07,.03)); }
      // Spiegelung
      float nv=max(dot(Nv,V),0.); float F=.02+.98*pow(1.-nv,5.); vec3 rd=reflect(-V,Nv); rd.y=max(rd.y,.08); vec3 rf=vec3(.004,.006,.009);
      #ifdef W_PLANAR
      { vec4 c0=uVP*vec4(vP+rd*(-uY/rd.y),1.); vec2 su=c0.xy/c0.w*.5+.5; su+=vec2(sl.x,sl.y)*vec2(.42,-.42); su.x=1.-su.x; vec3 pr0=textureLod(uRefl,su,2.2).rgb; rf+=pr0/(1.+dot(pr0,vec3(.4))); }
      #endif
      { // Hallendecke: Strahlerreihen über den Becken und matte Oberlichter
        vec3 Q=vP+rd*((8.6-vP.y)/rd.y); vec2 cc=(R.xy+R.zw)*.5; vec2 q=Q.xz-cc; vec2 g=vec2(abs(q.x)-1.55,mod(q.y+1.6,3.2)-1.6); float w=max(length(fwidth(Q.xz))*.6,.05); float r=.105; float gl=length(g)/(r+w*.8); float e=exp(-gl*gl*1.3)*min(1.,r*r/(w*w)*1.5)*step(abs(q.x),4.)*step(abs(q.y),11.);
        rf+=vec3(.92,1.,1.12)*e*uPower*22.; vec2 b=abs(vec2(mod(q.x+2.2,4.4)-2.2,mod(q.y,5.)-2.5)); float sk=smoothstep(1.7,.3,b.x)*smoothstep(2.4,.7,b.y); rf+=vec3(.045,.065,.095)*sk*(1.+uPower*.6); }
      vec3 sp=vec3(0.); for(int i=0;i<8;i++){ if(uLP[i].y<uY+.2) continue; vec3 l=uLP[i].xyz-vP; float ld=length(l); l/=ld; vec2 bi=min(p-uLB[i].xy,uLB[i].zw-p); float h=max(dot(Nv,normalize(l+V)),0.); sp+=uLC[i].rgb*fxWin(ld,uLP[i].w)/max(ld*ld,.5)*smoothstep(uLD[i].w,uLD[i].w+.12,dot(-l,uLD[i].xyz))*3.5*pow(h,9000.)*clamp(min(bi.x,bi.y)*4.+1.,0.,1.); }
      vec3 fl=fxFlash(vP); { vec3 l=normalize(uFP-vP); sp+=fl*pow(max(dot(Nv,normalize(l+V)),0.),4000.)*8.; }
      vec2 pr=(p-uProbeR.xy)/uProbeR.zw; vec3 amb=texture2D(uProbe,pr).rgb;
      // Staubfilm: sammelt sich am Rand und in Schlieren
      float fn=texture2D(uNoise,p*.055+ss*.12+uTime*vec2(.0011,.0007)).r*.6+texture2D(uNoise,p*.21+ss*.25-uTime*.002).g*.4; float film=smoothstep(.55,.80,fn+.30*exp(-edge*2.2))*.30+.35*exp(-edge*16.);
      col=mix(col,(amb*.9+fl*.10+vec3(.004,.010,.02)*uGlow)*vec3(.40,.41,.36),film*.42);
      col=col*(1.-F)+rf*(F*2.6+.035)*(1.-film*.5)+sp*.9*(1.-film*.6);
      col+=vec3(.05,.16,.34)*uGlow*exp(-edge*60.)*.5;                                  // helle Kante am Wandanschluss
      gl_FragColor=vec4(mix(sc0,min(max(col,vec3(0.)),vec3(40.)),cov),1.); }` });

  function draw(m, target) { full.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  function build() {
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of pools) { const r = p.rect; x0 = Math.min(x0, r[0]); z0 = Math.min(z0, r[1]); x1 = Math.max(x1, r[2]); z1 = Math.max(z1, r[3]); }
    x0 -= .25; z0 -= .25; x1 += .25; z1 += .25; const w = Math.round((x1 - x0) / DX), h = Math.round((z1 - z0) / DX); uBox.value.set(x0, z0, w * DX, h * DX); uPx.value.set(1 / w, 1 / h);
    const o = { type: HF, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; S = { a: new THREE.WebGLRenderTarget(w, h, o), b: new THREE.WebGLRenderTarget(w, h, o), c: new THREE.WebGLRenderTarget(w * 2, h * 2, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) };
    if (!uWave.value) uWave.value = waveTexture(); for (const m of [...wScene.children, ...cScene.children]) { m.geometry.dispose(); m.removeFromParent(); } boxes.length = 0;
    pools.forEach((p, i) => { const r = p.rect; uPools.value[i].fromArray(r); const g = (nx, nz) => { const q = new THREE.PlaneGeometry(r[2] - r[0], r[3] - r[1], nx, nz); q.rotateX(-Math.PI / 2); q.translate((r[0] + r[2]) / 2, p.water, (r[1] + r[3]) / 2); return q; }; for (const [s, q, m] of [[wScene, g(1, 1), surfM], [cScene, g(Math.round((r[2] - r[0]) * 22), Math.round((r[3] - r[1]) * 22)), cauM]]) { const o2 = new THREE.Mesh(q, m); o2.frustumCulled = false; o2.matrixAutoUpdate = false; s.add(o2); } boxes.push(new THREE.Box3(new THREE.Vector3(r[0], p.water - .05, r[1]), new THREE.Vector3(r[2], p.water + .05, r[3]))); });
    if (pools.length === 1) uPools.value[1].copy(uPools.value[0]); renderer.setRenderTarget(S.a); renderer.clear(); uSim.value = S.a.texture; for (let i = 0; i < 90; i++) { ambient(1 / 60); step(); }
  }
  const inPool = (x, z) => pools.find(p => x > p.rect[0] && z > p.rect[1] && x < p.rect[2] && z < p.rect[3]), rnd = (a, b) => a + Math.random() * (b - a);
  function ambient(dt) {                              // ständige Unruhe: Umwälzung in den Ecken, sanfte Störungen, einzelne Tropfen von Kran und Decke
    ambT -= dt; if (ambT <= 0) { ambT = .07; for (const p of pools) { const r = p.rect; drops.push([rnd(r[0], r[2]), rnd(r[1], r[3]), rnd(.22, .6), rnd(-.0045, .0045)]); drops.push([r[0] + .55 + rnd(-.1, .1), r[1] + .5 + rnd(-.1, .1), .13, rnd(-.006, .006)]); } }
    dripT -= dt; if (dripT <= 0) { dripT = rnd(.5, 2.2); const p = pools[Math.random() * pools.length | 0], r = p.rect; drops.push([rnd(r[0] + .3, r[2] - .3), rnd(r[1] + .3, r[3] - .3), .065, .035]); }
    for (let i = later.length - 1; i >= 0; i--) if ((later[i][4] -= dt) <= 0) drops.push(later.splice(i, 1)[0]);
  }
  function step() { const D = simM.uniforms.uDrop.value; for (let i = 0; i < MAXD; i++) { const d = drops.shift(); if (d) D[i].set(d[0], d[1], d[2], d[3]); else D[i].set(0, 0, 1, 0); } simM.uniforms.uSim.value = S.a.texture; draw(simM, S.b); const t = S.a; S.a = S.b; S.b = t; uSim.value = S.a.texture; }
  function freeRt() { if (rt) { rt.dispose(); rt = null; } }
  const api = {
    get active() { return on; }, warm: false,       // warm: nach dem Laden einmal zeichnen, auch wenn kein Becken im Bild ist (Shader übersetzen)
    /** Karte wechseln oder Stufe umschalten */
    attach(l, touch) { level = l; pools = l && l.water ? l.water.pools : []; if (S) { S.a.dispose(); S.b.dispose(); S.c.dispose(); S = null; } drops.length = later.length = 0; api.warm = true; api.setQuality(ctx.q, touch); },
    setQuality(q, touch) {
      const mode = q.reflection.mode === 'planar'; if (mode !== ('W_PLANAR' in surfM.defines)) { if (mode) surfM.defines.W_PLANAR = ''; else delete surfM.defines.W_PLANAR; surfM.needsUpdate = true; }
      on = !!(pools.length && (q.water || (!touch && q.desktop && q.desktop.water))); if (level && level.water) { level.water.setFull(on); if (on) { const L = level.water.U; surfU.uProbe.value = L.uProbe.value; surfU.uProbeR.value = L.uProbeR.value; surfU.uY.value = pools[0].water; if (!S) build(); } } if (!on) freeRt();
    },
    /** Störung der Oberfläche: r Radius, s Stärke in m, delay in s */
    drop(x, z, r, s, delay = 0) { if (on && inPool(x, z) && later.length < 40) later.push([x, z, r, s, delay]); },
    /** Druckwelle einer Explosion */
    blast(x, z, r) { if (!on) return; for (const p of pools) { const q = p.rect, cx = Math.max(q[0] + .2, Math.min(q[2] - .2, x)), cz = Math.max(q[1] + .2, Math.min(q[3] - .2, z)), d = Math.hypot(cx - x, cz - z); if (d > r * 1.6) continue; const k = 1 - d / (r * 1.6); later.push([cx, cz, .5, .11 * k, .03]); for (let i = 0; i < 10; i++) api.drop(cx + rnd(-1.6, 1.6), cz + rnd(-1.6, 1.6), rnd(.05, .12), .05 * k, rnd(.25, .9)); } },
    /** nach der Szene: liefert die Textur mit Wasser oder null, wenn kein Becken im Bild ist */
    render(camera, T, dt) {
      if (!on || !S) return null; M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(M4); if (!api.warm && !boxes.some(b => fr.intersectsBox(b))) return null; api.warm = false;
      uTime.value += dt; acc = Math.min(acc + dt, 3 / 60); while (acc >= 1 / 60) { acc -= 1 / 60; ambient(1 / 60); step(); }
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(S.c); renderer.clear(); renderer.render(cScene, cam); surfU.uCaus.value = S.c.texture;
      if (!rt || rt.width !== T.scene.width || rt.height !== T.scene.height) { freeRt(); rt = new THREE.WebGLRenderTarget(T.scene.width, T.scene.height, { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); }
      copyM.uniforms.uT.value = T.scene.texture; draw(copyM, rt); const L = level.water.U; surfU.uScene.value = T.scene.texture; surfU.uVP.value.copy(M4); surfU.uIVP.value.copy(M4).invert(); surfU.uGlow.value = L.uPoolGlow.value; surfU.uPower.value = L.uPower.value * L.uFlick.value;
      renderer.setRenderTarget(rt); renderer.render(wScene, camera); renderer.autoClear = ac; return rt.texture;
    },
    dispose() { freeRt(); if (S) { S.a.dispose(); S.b.dispose(); S.c.dispose(); S = null; } },
  };
  return api;
}
