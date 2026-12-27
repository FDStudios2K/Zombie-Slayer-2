// Zustandslose GPU-Partikel: Flugbahn wird im Vertex-Shader aus Startwerten berechnet, CPU schreibt nur beim Ausstoß in
// einen Ringpuffer. Ein Draw Call je Art: smoke (Rauch/Staub/Blutnebel), fire (Explosions-Flipbook), flame (Flammenschleife),
// sprite (Funken, Blitze, Tropfen, Splitter). Gezeichnet in ctx.fxScene (eigenes Ziel, weiche Kanten gegen Szenentiefe).
import * as THREE from '../../vendor/three.module.js';
import { LIGHT_GLSL } from './lights.js';
const S = 24;
export const DEPTH_GLSL = /* glsl */`
uniform highp sampler2D uDepth; uniform vec2 uNF; uniform vec4 uFxRes;
float sceneZ(){ float d=texture2D(uDepth,gl_FragCoord.xy*uFxRes.zw).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }`;
export const FIRE_GLSL = /* glsl */`
vec3 fireCol(float t){ float g=clamp((t-.06)/.80,0.,1.),b=clamp((t-.42)/.75,0.,1.); return vec3(1.35*smoothstep(.0,.55,t)*t*1.25,.72*g*g,.40*b*b); }`;

const VERT = /* glsl */`
attribute vec4 iA,iB,iC,iD,iE,iF; // iA pos,birth · iB vel,life · iC size0,size1,rot,drot · iD rgb,alpha · iE frame,frames,drag,grav · iF stretch,emissiv,wind,modus
uniform float uTime; uniform vec3 uWind; uniform vec4 uFxRes; varying vec2 vU; varying vec4 vC; varying vec4 vF; varying vec3 vL; varying vec3 vP; varying float vZ; varying vec2 vLd;
${LIGHT_GLSL}
void main(){
  float t=uTime-iA.w, life=iB.w; if(t<0.||t>=life||life<=0.){ gl_Position=vec4(2.,2.,2.,1.); vU=vec2(0.); vC=vec4(0.); vF=vec4(0.); vL=vec3(0.); vP=vec3(0.); vZ=0.; vLd=vec2(0.); return; }
  float n=t/life, k=max(iE.z,.001), e=exp(-k*t), q=(1.-e)/k;
  vec3 p=iA.xyz+iB.xyz*q; vec3 vel=iB.xyz*e; p.y-=iE.w*(k<.02?.5*t*t:(t-q)/k); vel.y-=iE.w*q;
  p+=uWind*iF.z*t*(.4+n);
  float a=iD.a;
  if(iF.w>.5&&iF.w<1.5){ if(p.y<.03){ p.y=.03+abs(p.y-.03)*.28; vel.y=abs(vel.y)*.28; } }      // Funken prallen ab
  else if(iF.w>1.5&&iF.w<2.5){ if(p.y<.02) a=0.; }                                            // Tropfen verschwinden im Boden
  float size=mix(iC.x,iC.y,1.-(1.-n)*(1.-n));
  vec4 mv=viewMatrix*vec4(p,1.); vec2 ax=vec2(1.,0.),ay=vec2(0.,1.); vec2 c=position.xy;
  float mn=-mv.z*.95/(projectionMatrix[1][1]*uFxRes.y); if(size<mn){ a*=max(.25,size/mn); size=mn; }                    // nie dünner als ein Bildpunkt
  if(iF.x>0.){ vec3 vv=(viewMatrix*vec4(vel,0.)).xyz; float l=length(vv.xy); if(l>.001) ax=vv.xy/l; ay=vec2(-ax.y,ax.x); float st=size*iF.x*(iF.w>4.5?1.:clamp(length(vel)*.12,.25,3.)); mv.xy+=ax*c.x*max(st,size*.6)+ay*c.y*size; }
  else if(iF.w>2.5&&iF.w<3.5){ vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.55,0.)); vec3 rt=normalize(vec3(1.,0.,0.)); mv.xyz+=rt*c.x*size+up*(c.y+.55)*size*1.25; } // Flamme aufrecht
  else { float r=iC.z+iC.w*t; float cs=cos(r),sn=sin(r); ax=vec2(cs,sn); ay=vec2(-sn,cs); mv.xy+=(ax*c.x+ay*c.y)*size; }
  vU=c*.5+.5; vC=vec4(iD.rgb,a); vF=vec4(iE.x,iE.y,n,iF.y); vZ=-mv.z; vP=p;
  vec3 dw; vec3 L=fxPoints(p,dw); vec3 fl=fxFlash(p); dw+=normalize(uFP-p+vec3(0.,.001,0.))*dot(fl,vec3(.33)); L+=fl; vL=L*.34+uAmb*3.; vec3 dv=(viewMatrix*vec4(normalize(dw),0.)).xyz; vLd=vec2(dot(dv.xy,ax),dot(dv.xy,ay));
  gl_Position=projectionMatrix*mv;
}`;
const FRAG = /* glsl */`
uniform sampler2D uTex; varying vec2 vU; varying vec4 vC; varying vec4 vF; varying vec3 vL; varying vec3 vP; varying float vZ; varying vec2 vLd;
${DEPTH_GLSL}
${FIRE_GLSL}
vec2 cell(float f,float n){ f=floor(f+.01); return (vec2(mod(f,n),floor(f/n))+vec2(clamp(vU.x,.01,.99),1.-clamp(vU.y,.01,.99)))/n; }
float lit(vec4 s){ float r=max(vLd.x,0.)*clamp(1.35-s.b,0.,1.)+max(-vLd.x,0.)*s.b+max(vLd.y,0.)*s.g+max(-vLd.y,0.)*clamp(1.35-s.g,0.,1.); return .32+1.15*r; }
void main(){
  float z=sceneZ();
  if(vC.a<=0.) discard;
  float n=vF.z;
#if defined(P_SMOKE)
  float f=min(n*3.6,2.999); float fi=floor(f); vec2 du=dFdx(vU)*.25,dv=dFdy(vU)*.25;
  vec4 s=mix(texture2D(uTex,cell(vF.x+fi,4.)),texture2D(uTex,cell(vF.x+fi+1.,4.)),f-fi);
  float a=s.a*vC.a*smoothstep(0.,.10,n)*(1.-smoothstep(.45,1.,n)); a*=clamp((z-vZ)/.55+.15,0.,1.)*clamp(vZ*.5-.3,0.,1.);
  vec3 L=vL/(1.+dot(vL,vec3(.38))); float li=lit(s); vec3 c=vC.rgb*(L*li*mix(1.,li,.6)*.85+vF.w); gl_FragColor=vec4(c*a,a);
#elif defined(P_FIRE)
  float f=min(n,.999)*(vF.y-1.); float fi=floor(f); vec4 s=mix(texture2D(uTex,cell(vF.x+fi,8.)),texture2D(uTex,cell(min(vF.x+fi+1.,63.),8.)),f-fi);
  float fade=1.-smoothstep(.55,1.,n); float a=s.a*vC.a*fade*clamp((z-vZ)/.5+.25,0.,1.); if(z<vZ-.6) a=0.;
  float tq=s.r*s.r*(1.7-.5*s.r)*(.72+.55*s.g); vec3 fc=fireCol(tq*1.2); vec3 em=mix(fc*vC.rgb,vC.rgb*dot(fc,vec3(.75)),step(vC.r,.5))*vF.w*mix(.30,2.6,tq*tq); gl_FragColor=vec4((em+vec3(.10,.095,.09)*vL/(1.+dot(vL,vec3(.12)))*lit(s))*a,a);
#elif defined(P_FLAME)
  float f=mod(vF.x+n*vF.y,64.); float fi=floor(f); float s=mix(texture2D(uTex,cell(fi,8.)).r,texture2D(uTex,cell(mod(fi+1.,64.),8.)).r,f-fi);
  s*=(1.-smoothstep(.50,.90,vU.y))*smoothstep(.05,.30,vU.y-.9*(vU.x-.5)*(vU.x-.5)); float w=smoothstep(0.,.18,n)*(1.-smoothstep(.62,1.,n)); s*=mix(.55,1.,w); float a=w*vC.a*clamp((z-vZ)/.25+.4,0.,1.); s=s*(.55+.55*s); vec3 em=fireCol(s*1.12)*vC.rgb*vF.w; float al=clamp(s*.9,0.,.75)*a; gl_FragColor=vec4(em*a,al);
#else
  vec4 s=texture2D(uTex,cell(vF.x,4.)); if(z<vZ-.02) discard; float soft=clamp((z-vZ)/.12+.25,0.,1.);
  if(vF.w>0.){ float k=s.r*s.a; vec3 c=mix(vC.rgb,vec3(dot(vC.rgb,vec3(.4))+.3),smoothstep(.55,1.,k)*.75)*k*vF.w*vC.a*mix(1.,(1.-n)*(1.-n),step(.5,vF.y)); gl_FragColor=vec4(c*soft,0.); }
  else { float a=s.a*vC.a*(1.-smoothstep(.75,1.,n)); float th=s.r; vec3 L=vL/(1.+dot(vL,vec3(.22))); vec3 c=vC.rgb*L*mix(1.15,.34,th)+L*pow(th,8.)*.05; gl_FragColor=vec4(c*a,a); }
#endif
}`;

function system(ctx, name, def, order) {
  const { U, fxScene } = ctx; let max = 0, data, buf, mesh, head = 0, a0 = 1e9, a1 = -1;
  const mat = new THREE.ShaderMaterial({ name: 'fx_' + name, defines: { [def]: 1, LCOUNT: 5 }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
  mat.uniforms = { uTex: { value: ctx.tex[{ smoke: 'smoke', fire: 'explo', flame: 'flame', sprite: 'sprites' }[name]] } };
  for (const k of ['uTime', 'uWind', 'uLP', 'uLC', 'uLD', 'uLB', 'uFP', 'uFD', 'uFC', 'uFA', 'uAmb', 'uDepth', 'uNF', 'uFxRes']) mat.uniforms[k] = U[k];
  return {
    mat,
    setMax(n, lc) {
      if (mesh) { fxScene.remove(mesh); mesh.geometry.dispose(); } max = n; data = new Float32Array(n * S); head = 0; if (mat.defines.LCOUNT !== lc) { mat.defines.LCOUNT = lc; mat.needsUpdate = true; }
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      buf = new THREE.InstancedInterleavedBuffer(data, S, 1); buf.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'].forEach((a, i) => g.setAttribute(a, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)));
      g.instanceCount = 0; mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; fxScene.add(mesh); this.last = -1;
    },
    last: -1,
    /** schreibt ein Partikel. p,v = {x,y,z} */
    emit(px, py, pz, vx, vy, vz, life, s0, s1, r, g, b, a, o, delay = 0) {
      const i = head; head = (head + 1) % max; const j = i * S, d = data, t = U.uTime.value + delay; if (mesh.geometry.instanceCount < max) mesh.geometry.instanceCount = Math.max(mesh.geometry.instanceCount, i + 1);
      d[j] = px; d[j + 1] = py; d[j + 2] = pz; d[j + 3] = t; d[j + 4] = vx; d[j + 5] = vy; d[j + 6] = vz; d[j + 7] = life;
      d[j + 8] = s0; d[j + 9] = s1; d[j + 10] = o.rot ?? Math.random() * 6.283; d[j + 11] = o.spin ? (Math.random() - 0.5) * o.spin : 0;
      d[j + 12] = r; d[j + 13] = g; d[j + 14] = b; d[j + 15] = a;
      d[j + 16] = o.frame || 0; d[j + 17] = o.frames ?? 1; d[j + 18] = o.drag || 0; d[j + 19] = o.grav || 0;
      d[j + 20] = o.stretch || 0; d[j + 21] = o.em || 0; d[j + 22] = o.wind || 0; d[j + 23] = o.mode || 0;
      if (i < a0) a0 = i; if (i > a1) a1 = i; const end = t + life; if (end > this.last) this.last = end;
    },
    update() { mesh.visible = U.uTime.value < this.last; if (a1 >= 0) { buf.addUpdateRange(a0 * S, (a1 - a0 + 1) * S); buf.needsUpdate = true; a0 = 1e9; a1 = -1; } },
    clear() { data.fill(0); buf.needsUpdate = true; this.last = -1; }, get max() { return max; },
    get mesh() { return mesh; },
  };
}
export function createParticles(ctx) {
  const s = { smoke: system(ctx, 'smoke', 'P_SMOKE', 1), fire: system(ctx, 'fire', 'P_FIRE', 2), flame: system(ctx, 'flame', 'P_FLAME', 3), sprite: system(ctx, 'sprite', 'P_SPRITE', 4) };
  return {
    ...s,
    setQuality(q) { for (const k in s) s[k].setMax(q.particles[k], q.particles.lights); },
    update() { for (const k in s) s[k].update(); }, clear() { for (const k in s) s[k].clear(); },
  };
}
