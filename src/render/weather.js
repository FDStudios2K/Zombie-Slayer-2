// Wetter: Regen + Aufprall nur in Außenzonen (Zonenkarte), Staub im Lichtkegel, Wind, Blitze. Alles zustandslos auf der GPU.
import * as THREE from '../../vendor/three.module.js';
import { LIGHT_GLSL } from './lights.js';
import { DEPTH_GLSL } from './particles.js';
const QUAD = [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0];
export function createWeather(ctx) {
  const { U, fxScene, G } = ctx; const cam = { value: new THREE.Vector3() };
  const uni = names => { const o = { uCen: cam, uSpr: { value: ctx.tex.sprites } }; for (const k of names) o[k] = U[k]; return o; };
  const ALL = ['uTime', 'uWind', 'uWet', 'uZone', 'uZoneR', 'uLP', 'uLC', 'uLD', 'uLB', 'uFP', 'uFD', 'uFC', 'uFA', 'uAmb', 'uDepth', 'uNF', 'uFxRes', 'uFlash'];
  U.uFlash = { value: 0 };
  const H = `attribute vec4 aS; uniform float uTime; uniform vec3 uCen,uWind; uniform vec4 uWet,uZoneR; uniform sampler2D uZone; uniform float uFlash; uniform vec4 uFxRes; varying vec2 vU; varying vec4 vC; varying float vZ;
    ${LIGHT_GLSL} float outside(vec2 p){ return texture2D(uZone,(p-uZoneR.xy)*uZoneR.zw).r; } const float B=26.;
    vec2 wrap(vec2 p){ return uCen.xz+(fract((p-uCen.xz)/B)-.5)*B; }`;
  const base = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, defines: { LCOUNT: 5 } };
  const rain = new THREE.ShaderMaterial({ ...base, name: 'fxRain', uniforms: uni(ALL), vertexShader: `${H}
    void main(){ float sp=15.+5.*aS.w; float h=11.; float y=h-mod(uTime*sp+aS.y*h,h); vec3 wd=vec3(uWind.x*.9,-sp,uWind.z*.9); vec2 g=wrap(aS.xz*B); float k=(h-y)/sp; vec3 p=vec3(g.x-wd.x*(y/sp),y,g.y-wd.z*(y/sp));
      float o=outside(g)*step(aS.w,uWet.z*1.05); if(o<.4||uWet.z<.02){ gl_Position=vec4(2.); vU=vec2(0.); vC=vec4(0.); vZ=0.; return; }
      vec4 a=viewMatrix*vec4(p,1.), b=viewMatrix*vec4(p-wd*(.020+.012*aS.w),1.); vec2 d=normalize(b.xy-a.xy+1e-5); vec4 m=mix(a,b,position.y*.5+.5); float wp=-m.z*1.15/(projectionMatrix[1][1]*uFxRes.y), ww=max(.0052,wp); m.xy+=vec2(-d.y,d.x)*position.x*ww; vU=position.xy; vZ=-m.z;
      vec3 dd; vec3 L=(fxPoints(p,dd)+fxFlash(p)*1.4)*.5+uAmb*5.+uFlash*vec3(.5,.6,.8); L/=1.+dot(L,vec3(.25)); float nr=smoothstep(3.,9.,-m.z); vC=vec4((L*.42+vec3(.012,.015,.020))*nr,.05*nr)*sqrt(.0052/ww); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vZ; ${DEPTH_GLSL} void main(){ if(sceneZ()<vZ) discard; float a=(1.-vU.x*vU.x)*(1.-abs(vU.y)*.8); gl_FragColor=vec4(vC.rgb*a,vC.a*a); }` });
  const splash = new THREE.ShaderMaterial({ ...base, name: 'fxSplash', uniforms: uni(ALL), vertexShader: `${H} varying float vK;
    void main(){ float per=.34+.2*aS.w; float c=uTime/per+aS.y*7.; float id=floor(c), k=fract(c); vec2 r=fract(sin(vec2(id*12.9+aS.x*311.7,id*7.7+aS.z*183.3))*43758.5); vec2 g=wrap(r*B);
      if(outside(g)<.5||aS.w>uWet.z*1.05||uWet.z<.02){ gl_Position=vec4(2.); vU=vec2(0.); vC=vec4(0.); vZ=0.; vK=0.; return; }
      float s=(.05+.075*fract(aS.w*7.3))*(.45+.8*k); vec4 m=viewMatrix*vec4(g.x,.02,g.y,1.); m.xy+=vec2(position.x,position.y*.95+.62)*s; vU=position.xy*.5+.5; vZ=-m.z; vK=k;
      vec3 dd; vec3 L=(fxPoints(vec3(g.x,.1,g.y),dd)+fxFlash(vec3(g.x,.15,g.y)))*.6+uAmb*5.+uFlash*vec3(.5,.6,.8); L/=1.+dot(L,vec3(.25)); vC=vec4(L*.5+.008,1.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vZ,vK; uniform sampler2D uSpr; ${DEPTH_GLSL} void main(){ if(sceneZ()<vZ-.25) discard; float s=texture2D(uSpr,(vec2(3.,2.)+vec2(clamp(vU.x,.01,.99),1.-clamp(vU.y,.01,.99)))*.25).r; float a=s*(1.-vK)*(1.-vK); gl_FragColor=vec4(vC.rgb*a,a*.25); }` });
  const dust = new THREE.ShaderMaterial({ ...base, name: 'fxDust', uniforms: uni(ALL), vertexShader: `${H}
    void main(){ float t=uTime; vec3 q=aS.xyz; vec2 g=wrap(q.xz*B+vec2(sin(t*.23+aS.w*40.),cos(t*.19+aS.w*70.))*.6+uWind.xz*t*.12); vec3 p=vec3(g.x,.15+fract(q.y+t*(.006+.012*aS.w))*2.6+.1*sin(t*.7+aS.w*30.),g.y);
      vec4 m=viewMatrix*vec4(p,1.); vec3 dd; vec3 f=fxFlash(p); vec3 L=f*1.5+fxPoints(p,dd)*.45; float lum=dot(L,vec3(.33)); if(lum<.02){ gl_Position=vec4(2.); vU=vec2(0.); vC=vec4(0.); vZ=0.; return; }
      m.xy+=position.xy*(.010+.014*aS.w*aS.w); vU=position.xy; vZ=-m.z; float tw=.35+.65*pow(.5+.5*sin(t*(1.+aS.w*2.)+aS.w*90.),3.); vC=vec4(min(L,vec3(6.))*.17*tw,0.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vZ; ${DEPTH_GLSL} void main(){ if(sceneZ()<vZ) discard; float a=clamp(1.-dot(vU,vU),0.,1.); gl_FragColor=vec4(vC.rgb*a*a,0.); }` });
  const meshes = {};
  function mk(name, mat, n, order) {
    if (meshes[name]) { fxScene.remove(meshes[name]); meshes[name].geometry.dispose(); }
    const g = new THREE.InstancedBufferGeometry(), d = new Float32Array(n * 4); let s = 1234.5; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 2147483647; }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(QUAD), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aS', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = order; fxScene.add(m); meshes[name] = m;
  }
  let gust = 0, base2 = 0.35, dirA = 0.7, storm = false, next = 9, bolt = 0;
  return {
    mats: [rain, splash, dust],
    setQuality(q) { mk('rain', rain, q.weather.rain, 6); mk('splash', splash, q.weather.splash, 5); mk('dust', dust, q.weather.dust, 0); for (const m of [rain, splash, dust]) { m.defines.LCOUNT = Math.min(4, q.particles.lights); m.needsUpdate = true; } },
    setRain(v) { U.uWet.value.z = v; if (ctx.level && ctx.level.setRain) ctx.level.setRain(v); }, setWind(speed, angle) { base2 = speed; if (angle != null) dirA = angle; }, setStorm(v) { storm = v; },
    lightning() { bolt = 1; if (G.events) G.events.emit('thunder', { delay: 0.6 + Math.random() * 1.6 }); },
    update(dt, focus) {
      const t = U.uTime.value; gust = 0.65 + 0.35 * Math.sin(t * 0.31) + 0.25 * Math.sin(t * 0.83 + 2); const a = dirA + 0.3 * Math.sin(t * 0.07); U.uWind.value.set(Math.sin(a) * base2 * gust, 0, Math.cos(a) * base2 * gust);
      cam.value.copy(focus); const w = U.uWet.value.z > 0.02; meshes.rain.visible = meshes.splash.visible = w;
      if (storm && (next -= dt) <= 0) { next = 12 + Math.random() * 25; this.lightning(); }
      if (bolt > 0) { bolt = Math.max(0, bolt - dt * 1.6); const f = bolt > 0.86 || (bolt < 0.7 && bolt > 0.5) ? 1 : bolt * 0.4; U.uFlash.value = f * (0.7 + 0.3 * Math.sin(t * 90)); } else U.uFlash.value = 0;
    },
  };
}
