// Nachbearbeitung (eigene, schlanke Kette): SSAO -> Volumen (Nebel + Lichtkegel) -> FX-Ebene -> Bloom -> Komposition
// (Sichtlinie, ACES, Grading, Vignette, Blut am Rand, Korn, Strahlung) -> FXAA/Skalierung auf die Leinwand.
import * as THREE from '../../vendor/three.module.js';
import { LIGHT_GLSL } from './lights.js';
import { LOS_GLSL } from './los.js';
const HF = THREE.HalfFloatType;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const WORLD = `uniform highp sampler2D uDepth; uniform highp mat4 uIVP; uniform vec2 uNF; uniform vec3 uCam;
  vec3 worldAt(vec2 u,float d){ vec4 p=uIVP*vec4(u*2.-1.,d*2.-1.,1.); return p.xyz/p.w; } float linZ(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
  float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }`;

export function createPost(ctx) {
  const { renderer, U } = ctx; const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene();
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
  const mesh = new THREE.Mesh(tri); mesh.frustumCulled = false; sc.add(mesh);
  const mk = (name, fs, uniforms, defines = {}) => new THREE.ShaderMaterial({ name, vertexShader: VS, fragmentShader: fs, uniforms, defines, depthTest: false, depthWrite: false });
  const state = { damage: 0, low: 0, chroma: 0, rad: 0, desat: 0, exposure: 1.0, menu: 0 };
  U.uIVP = { value: new THREE.Matrix4() }; U.uCam = { value: new THREE.Vector3() };
  const W = { uDepth: U.uDepth, uIVP: U.uIVP, uNF: U.uNF, uCam: U.uCam };

  // --- SSAO (Alchemy, aus Tiefe) ---
  const aoM = mk('aoPass', `varying vec2 vUv; uniform vec4 uP; uniform vec2 uAsp; ${WORLD}
    void main(){ float d=texture2D(uDepth,vUv).r; if(d>=1.){ gl_FragColor=vec4(1.); return; } vec3 p=worldAt(vUv,d); float z=linZ(d); vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      float phi=ign(gl_FragCoord.xy)*6.2831853; float r=uP.x*uAsp.y/z; float s=0.;
      for(int i=0;i<AO_N;i++){ float k=(float(i)+.5)/float(AO_N); float a=phi+float(i)*2.3999632; vec2 o=vec2(cos(a)*uAsp.x,sin(a))*k*r; vec2 u=vUv+o; vec3 v=worldAt(u,texture2D(uDepth,u).r)-p; float vv=dot(v,v); s+=max(0.,dot(v,n)-.025)/(vv+.02)*step(vv,uP.x*uP.x*2.2); }
      float ao=pow(max(0.,1.-s*uP.y*uP.x*1.35/float(AO_N)),1.25); gl_FragColor=vec4(ao,ao,ao,1.); }`, { ...W, uP: { value: new THREE.Vector4(.6, 1, 0, 0) }, uAsp: { value: new THREE.Vector2(1, 1) } }, { AO_N: 8 });
  const blurM = mk('biBlur', `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uDir; ${WORLD}
    void main(){ float z0=linZ(texture2D(uDepth,vUv).r); vec4 s=texture2D(uT,vUv)*.28; float w=.28; for(int i=1;i<=3;i++){ float g=i==1?.2:i==2?.12:.06; for(int k=-1;k<=1;k+=2){ vec2 u=vUv+uDir*float(i*k); float q=g*max(0.,1.-abs(linZ(texture2D(uDepth,u).r)-z0)*BL_K); s+=texture2D(uT,u)*q; w+=q; } } gl_FragColor=s/w; }`, { ...W, uT: { value: null }, uDir: { value: new THREE.Vector2() } }, { BL_K: '2.5' });
  const blurV = blurM.clone(); blurV.defines = { BL_K: '.55' }; blurV.uniforms = { ...W, uT: { value: null }, uDir: { value: new THREE.Vector2() } };

  // --- Volumen: Bodennebel, Staub, Lichtkegel, Lampenhöfe in einem Strahlmarsch durch die Schicht 0..4,2 m ---
  const volM = mk('volPass', `varying vec2 vUv; ${WORLD} ${LIGHT_GLSL}
    uniform sampler2D uNoise,uZone; uniform vec4 uZoneR,uFog,uWet; uniform vec3 uWind; uniform float uTime,uFlash,uClipY;
    #ifdef V_SHADOW
    uniform highp sampler2DShadow uShad; uniform highp mat4 uShadM;
    #endif
    void main(){ float d=texture2D(uDepth,vUv).r; vec3 p1=worldAt(vUv,min(d,.99999)); vec3 ro=uCam, rd=p1-ro; float tm=length(rd); rd/=tm;
      float t0=rd.y<-.01?max(0.,(4.2-ro.y)/rd.y):0.; float t1=tm; if(ro.y<4.2) t0=0.; t1=min(t1,t0+16.); if(rd.y<-.01) t1=min(t1,(uClipY-ro.y)/rd.y); if(t1<=t0){ gl_FragColor=vec4(0.,0.,0.,1.); return; }
      float st=(t1-t0)/float(V_N); float j=ign(gl_FragCoord.xy+vec2(3.7,9.1)); vec3 acc=vec3(0.); float tr=1.; float outd=texture2D(uZone,(p1.xz-uZoneR.xy)*uZoneR.zw).r;
      for(int i=0;i<V_N;i++){ vec3 p=ro+rd*(t0+(float(i)+j)*st);
        vec2 wv=uWind.xz*uTime; float n=texture2D(uNoise,p.xz*.045-wv*.035).r*.65+texture2D(uNoise,p.xz*.13-wv*.075+p.y*.09).g*.35; float hh=mix(.55,.75,outd)*(.4+1.1*n);
        float fog=exp(-max(p.y,0.)/hh)*smoothstep(.36,.70,n)*uFog.x*(1.+outd*.8); float dn=uFog.y*(.7+.6*n)*(1.+outd*uWet.z*.7)+fog*.34;
        vec3 q; vec3 L=fxPoints(p,q)*.115+uAmb*mix(1.,1.8,outd)+uFlash*vec3(.30,.36,.5)*outd; vec3 f=fxFlash(p);
        #ifdef V_SHADOW
        if(dot(f,vec3(1.))>.002){ vec4 s=uShadM*vec4(p,1.); s.xyz/=s.w; f*=texture(uShad,vec3(s.xy,s.z-.002)); }
        #endif
        L+=f*uFog.z; float e=exp(-dn*st); acc+=tr*(1.-e)*L; tr*=e; }
      gl_FragColor=vec4(acc,tr); }`, { ...W, uLP: U.uLP, uLC: U.uLC, uLD: U.uLD, uLB: U.uLB, uFP: U.uFP, uFD: U.uFD, uFC: U.uFC, uFA: U.uFA, uAmb: U.uAmb, uNoise: U.uNoise, uZone: U.uZone, uZoneR: U.uZoneR, uWind: U.uWind, uWet: U.uWet, uTime: U.uTime, uFlash: U.uFlash, uFog: U.uFog, uClipY: U.uClipY, uShad: { value: null }, uShadM: { value: new THREE.Matrix4() } }, { V_N: 10, LCOUNT: 5 });

  // --- gemeinsame HDR-Zusammenführung ---
  const COMB = `uniform sampler2D uScene,uVol,uFx; uniform float uVolOn; ${WORLD} ${LOS_GLSL}
    #ifdef C_AO
    uniform sampler2D uAO; uniform float uAOk;
    #endif
    vec3 combine(vec2 u,out float vis){ vec3 c=texture2D(uScene,u).rgb; if(!(dot(c,vec3(1.))>=0.)) c=vec3(0.); c=min(c,vec3(60.)); float d=texture2D(uDepth,u).r; vis=1.;
      #ifdef C_AO
      float l=dot(c,vec3(.3,.6,.1)); c*=mix(1.,texture2D(uAO,u).r,uAOk*(1.-.45*smoothstep(.15,1.2,l)));
      #endif
      vec4 v=texture2D(uVol,u); if(d<1.){ vis=losVis(worldAt(u,d)); vec3 g=vec3(dot(c,vec3(.3,.6,.1))); c=mix(g*vec3(.82,.95,1.12),c,.35+.65*vis)*vis; }
      c=mix(c,c*v.a+v.rgb*(.30+.70*vis),uVolOn); vec4 f=texture2D(uFx,u); return c*(1.-f.a)+f.rgb*(.30+.70*vis); }`;
  const combU = { ...W, uScene: { value: null }, uVol: { value: null }, uFx: { value: null }, uAO: { value: null }, uAOk: { value: 1 }, uVolOn: { value: 1 }, uLos: U.uLos, uLosO: U.uLosO, uLosDark: U.uLosDark };
  // --- Bloom ---
  const preM = mk('bloomPre', `varying vec2 vUv; uniform vec2 uPx; ${COMB} void main(){ vec3 s=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i==0||i==2?-.5:.5,i<2?-.5:.5); float v; vec3 c=combine(vUv+o*uPx,v); float k=1./(1.+dot(c,vec3(.3,.6,.1))*.5); s+=c*k; w+=k; } gl_FragColor=vec4(max(s/w,vec3(0.)),1.); }`, { ...combU, uPx: { value: new THREE.Vector2() } });
  const dnM = mk('bloomDn', `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; void main(){ vec3 a=texture2D(uT,vUv).rgb*4.; a+=texture2D(uT,vUv+uPx).rgb+texture2D(uT,vUv-uPx).rgb+texture2D(uT,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(uT,vUv+vec2(-uPx.x,uPx.y)).rgb; gl_FragColor=vec4(a*.125,1.); }`, { uT: { value: null }, uPx: { value: new THREE.Vector2() } });
  const upM = mk('bloomUp', `varying vec2 vUv; uniform sampler2D uT,uB; uniform vec2 uPx; uniform float uK; void main(){ vec3 a=texture2D(uT,vUv).rgb*4.; a+=2.*(texture2D(uT,vUv+vec2(uPx.x,0.)).rgb+texture2D(uT,vUv-vec2(uPx.x,0.)).rgb+texture2D(uT,vUv+vec2(0.,uPx.y)).rgb+texture2D(uT,vUv-vec2(0.,uPx.y)).rgb); a+=texture2D(uT,vUv+uPx).rgb+texture2D(uT,vUv-uPx).rgb+texture2D(uT,vUv+vec2(uPx.x,-uPx.y)).rgb+texture2D(uT,vUv+vec2(-uPx.x,uPx.y)).rgb; gl_FragColor=vec4(mix(texture2D(uB,vUv).rgb,a*.0625,uK),1.); }`, { uT: { value: null }, uB: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: .6 } });

  // --- Komposition ---
  const cmpM = mk('composite', `varying vec2 vUv; ${COMB} uniform sampler2D uBloom,uB0,uNoise,uScr; uniform vec4 uG,uS,uT4; uniform float uTime,uAspect; uniform vec2 uOut; uniform vec4 uMenu;
    vec3 aces(vec3 v){ v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v; vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; v=a/b; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.); }
    void main(){ vec2 u=vUv,q=u-.5; float r2=dot(q*vec2(1.,.85),q*vec2(1.,.85)); float vis;
      if(uS.w>.001){ float ln=floor(u.y*90.)/90.; float h=fract(sin(ln*91.7+floor(uTime*24.)*7.13)*43758.5); u.x+=(h-.5)*.012*step(1.-.12*uS.w,h)*uS.w; }
      vec3 c=combine(u,vis);
      if(uS.z>.004){ vec2 o=q*(.004+.022*r2*4.)*uS.z; c.r=mix(c.r,texture2D(uB0,u+o).r,min(1.,uS.z*1.6)); c.b=mix(c.b,texture2D(uB0,u-o).b,min(1.,uS.z*1.6)); }
      #ifdef C_TILT
      float ts=smoothstep(.27,.55,abs(q.y+.02)); c=mix(c,texture2D(uB0,u).rgb,ts*uT4.x);
      #endif
      c=mix(c,texture2D(uBloom,u).rgb,uG.x); c*=uG.y;
      c*=mix(1.,1.-smoothstep(.10,.62,r2*1.5),.72);                                   // Vignette
      float l=dot(c,vec3(.2126,.7152,.0722)); if(uG.w>.001){ float lb=dot(texture2D(uBloom,u).rgb,vec3(.2126,.7152,.0722)); c*=mix(1.,clamp(pow((l+.015)/(lb+.015),.24),.74,1.32)*mix(1.12,.62,smoothstep(.10,.75,lb)),uG.w); l=dot(c,vec3(.2126,.7152,.0722)); }   // Tiefenzeichnung: Abstand zur Umgebungshelligkeit verstärken
      c=mix(vec3(l),c,(.80+.17*uG.w)*(1.-uT4.y));          // entsättigt
      c*=mix(vec3(.84,.98,1.14),vec3(1.03,1.,.95),smoothstep(.0,.45,l));              // kühle Schatten, neutrale Lichter
      c=aces(c*1.7); c=c*c*(3.-2.*c)*.22+c*.78;
      float dmg=max(uS.x,uS.y); if(dmg>.004){ float e=max(abs(q.x)*2.,abs(q.y)*2.); float pulse=1.+uS.y*.10*sin(uTime*6.); float m=texture2D(uScr,vUv).r; float th=1.-dmg*.80*pulse; float a=smoothstep(th,th+.16,m+e*.22)*smoothstep(.42,.95,e+m*.3); float ln2=dot(c,vec3(.33)); c=mix(c,vec3(.085,.003,.003)*(1.15-m*.95)*(.6+ln2*1.5)+c*vec3(.30,.03,.03)*(1.-m*.6),a*(.80+.15*m)); c=mix(c,c*vec3(1.,.42,.38),dmg*.65*smoothstep(.2,1.1,e)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.-uS.y*.35); }
      vec2 gp=vUv*uOut/256.; vec2 jt=fract(vec2(floor(uTime*24.)*.7548,floor(uTime*24.)*.5698)); float g=texture2D(uNoise,gp+jt).b-.5; float gl=dot(c,vec3(.33)); c=pow(max(c,vec3(0.)),vec3(1./2.2)); if(uG.w>.001){ vec3 k=.27*pow(c/.27,vec3(1.17)); c=mix(c,mix(k,1.-(1.-c)*.96,smoothstep(.45,1.,c)),uG.w); } c+=g*uG.z*(.055*(1.-gl)+.018);
      if(uS.w>.001){ float s=texture2D(uNoise,gp*.73+jt.yx).b; float sp=step(1.-.0022*uS.w-.010*uS.w*uS.w,s); float s2=texture2D(uNoise,gp*.31+jt).b; c+=sp*vec3(.75,.85,.8)+step(1.-.003*uS.w,s2)*.4+g*.16*uS.w; c=mix(c,c*vec3(.92,1.04,.96),uS.w*.6); }
      gl_FragColor=vec4(clamp(c,0.,1.),dot(c,vec3(.299,.587,.114))); }`,
    { ...combU, uBloom: { value: null }, uB0: { value: null }, uNoise: U.uNoise, uScr: { value: ctx.tex.screen }, uG: { value: new THREE.Vector4(.06, 1, 1, 0) }, uS: { value: new THREE.Vector4() }, uT4: { value: new THREE.Vector4() }, uMenu: { value: new THREE.Vector4() }, uTime: U.uTime, uAspect: { value: 1 }, uOut: { value: new THREE.Vector2(1, 1) } });
  // --- FXAA (kompakt) + kontrastabhängige Schärfung in Bildauflösung; danach bei Bedarf kantengerichtet auf die Leinwand hochrechnen ---
  const aaM = mk('fxaa', `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uPx; uniform float uSh;
    void main(){ vec4 m=texture2D(uT,vUv); vec3 c=m.rgb;
      #ifdef A_FXAA
      float nw=texture2D(uT,vUv+vec2(-1.,-1.)*uPx).a,ne=texture2D(uT,vUv+vec2(1.,-1.)*uPx).a,sw=texture2D(uT,vUv+vec2(-1.,1.)*uPx).a,se=texture2D(uT,vUv+vec2(1.,1.)*uPx).a; float lo=min(m.a,min(min(nw,ne),min(sw,se))),hi=max(m.a,max(max(nw,ne),max(sw,se)));
      if(hi-lo>max(.06,hi*.16)){ vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float rd=max((nw+ne+sw+se)*.03125,.0078125); float rc=1./(min(abs(d.x),abs(d.y))+rd); d=clamp(d*rc,-8.,8.)*uPx;
        vec3 a=.5*(texture2D(uT,vUv+d*(1./3.-.5)).rgb+texture2D(uT,vUv+d*(2./3.-.5)).rgb); vec3 b=a*.5+.25*(texture2D(uT,vUv-d*.5).rgb+texture2D(uT,vUv+d*.5).rgb); float lb=dot(b,vec3(.299,.587,.114)); c=(lb<lo||lb>hi)?a:b; }
      #endif
      if(uSh>0.){ // wie AMD CAS: stark in flauen Flächen, zurückhaltend an harten Kanten, kein Überschwingen
        vec3 n=texture2D(uT,vUv+vec2(0.,uPx.y)).rgb,s=texture2D(uT,vUv-vec2(0.,uPx.y)).rgb,e=texture2D(uT,vUv+vec2(uPx.x,0.)).rgb,w=texture2D(uT,vUv-vec2(uPx.x,0.)).rgb;
        vec3 mn=min(c,min(min(n,s),min(e,w))),mx=max(c,max(max(n,s),max(e,w))); vec3 am=sqrt(clamp(min(mn,1.-mx)/max(mx,1e-4),0.,1.)); float k=dot(am,vec3(.3,.6,.1))*-mix(.125,.2,uSh)*min(1.,uSh*2.);
        c=clamp((c+(n+s+e+w)*k)/(1.+4.*k),max(mn-.04,0.),mx+.04); }
      gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114))); }`, { uT: { value: null }, uPx: { value: new THREE.Vector2() }, uSh: { value: 0 } });
  // Hochrechnen nach dem Prinzip von AMD FSR 1 (EASU): 12 Punkte, Filter entlang der Kante gestreckt, Ergebnis auf die 4 Nachbarn begrenzt
  const upsM = mk('hochrechnen', `varying vec2 vUv; uniform sampler2D uT; uniform vec2 uS;
    void st(inout vec2 dir,inout float len,float w,float lA,float lB,float lC,float lD,float lE){ float dc=lD-lC,cb=lC-lB,dx=lD-lB,ec=lE-lC,ca=lC-lA,dy=lE-lA; float lx=clamp(abs(dx)/max(max(abs(dc),abs(cb)),1e-5),0.,1.),ly=clamp(abs(dy)/max(max(abs(ec),abs(ca)),1e-5),0.,1.); dir+=vec2(dx,dy)*w; len+=(lx*lx+ly*ly)*w; }
    void tp(inout vec3 ac,inout float aw,vec2 o,vec2 d,vec2 l,float lob,float clp,vec3 c){ vec2 v=vec2(o.x*d.x+o.y*d.y,-o.x*d.y+o.y*d.x)*l; float d2=min(dot(v,v),clp); float wB=.4*d2-1.,wA=lob*d2-1.; wB*=wB; wA*=wA; wB=1.5625*wB-.5625; float w=wB*wA; ac+=c*w; aw+=w; }
    #define F(x,y) texelFetch(uT,clamp(ip+ivec2(x,y),ivec2(0),mxi),0)
    void main(){ vec2 pp=vUv*uS-.5; vec2 fp=floor(pp); pp-=fp; ivec2 ip=ivec2(fp),mxi=ivec2(uS)-1;
      vec4 b=F(0,-1),c=F(1,-1),e=F(-1,0),f=F(0,0),g=F(1,0),h=F(2,0),i=F(-1,1),j=F(0,1),k=F(1,1),l=F(2,1),n=F(0,2),o=F(1,2);
      vec2 dir=vec2(0.); float len=0.; st(dir,len,(1.-pp.x)*(1.-pp.y),b.a,e.a,f.a,g.a,j.a); st(dir,len,pp.x*(1.-pp.y),c.a,f.a,g.a,h.a,k.a); st(dir,len,(1.-pp.x)*pp.y,f.a,i.a,j.a,k.a,n.a); st(dir,len,pp.x*pp.y,g.a,j.a,k.a,l.a,o.a);
      float r=dot(dir,dir); bool z=r<1./32768.; dir=z?vec2(1.,0.):dir*inversesqrt(r); len=len*.5; len*=len; float sr=dot(dir,dir)/max(abs(dir.x),abs(dir.y)); vec2 l2=vec2(1.+(sr-1.)*len,1.-.5*len); float lob=.5-.29*len,clp=1./lob;
      vec3 ac=vec3(0.); float aw=0.;
      tp(ac,aw,vec2(0.,-1.)-pp,dir,l2,lob,clp,b.rgb); tp(ac,aw,vec2(1.,-1.)-pp,dir,l2,lob,clp,c.rgb); tp(ac,aw,vec2(-1.,1.)-pp,dir,l2,lob,clp,i.rgb); tp(ac,aw,vec2(0.,1.)-pp,dir,l2,lob,clp,j.rgb); tp(ac,aw,vec2(0.,0.)-pp,dir,l2,lob,clp,f.rgb); tp(ac,aw,vec2(-1.,0.)-pp,dir,l2,lob,clp,e.rgb);
      tp(ac,aw,vec2(1.,1.)-pp,dir,l2,lob,clp,k.rgb); tp(ac,aw,vec2(2.,1.)-pp,dir,l2,lob,clp,l.rgb); tp(ac,aw,vec2(2.,0.)-pp,dir,l2,lob,clp,h.rgb); tp(ac,aw,vec2(1.,0.)-pp,dir,l2,lob,clp,g.rgb); tp(ac,aw,vec2(1.,2.)-pp,dir,l2,lob,clp,o.rgb); tp(ac,aw,vec2(0.,2.)-pp,dir,l2,lob,clp,n.rgb);
      vec3 mn=min(min(f.rgb,g.rgb),min(j.rgb,k.rgb)),mx=max(max(f.rgb,g.rgb),max(j.rgb,k.rgb)); gl_FragColor=vec4(clamp(ac/aw,mn,mx),1.); }`, { uT: { value: null }, uS: { value: new THREE.Vector2() } });

  const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  let T = null, q = null, w = 0, h = 0;
  function free() { if (!T) return; for (const k in T) { const x = T[k]; if (Array.isArray(x)) x.forEach(t => t.dispose()); else if (x) { if (x.depthTexture) x.depthTexture.dispose(); x.dispose(); } } T = null; }
  function draw(m, target) { mesh.material = m; renderer.setRenderTarget(target); renderer.render(sc, cam); }
  return {
    state, sceneTex: null, get T() { return T; }, mats: [aoM, blurM, blurV, volM, preM, dnM, upM, cmpM, aaM, upsM], outW: 0, outH: 0,   // outW/outH: Leinwandgröße (gfx.js)
    setQuality(nq) {
      q = nq; aoM.defines.AO_N = q.ao ? q.ao.samples : 4; volM.defines.V_N = q.volume.steps; volM.defines.LCOUNT = q.volume.lights; if (q.volume.shadow) volM.defines.V_SHADOW = 1; else delete volM.defines.V_SHADOW;
      for (const m of [preM, cmpM]) { if (q.ao) m.defines.C_AO = 1; else delete m.defines.C_AO; } if (q.tiltShift > 0) cmpM.defines.C_TILT = 1; else delete cmpM.defines.C_TILT;
      if (q.aa === 'fxaa') aaM.defines.A_FXAA = 1; else delete aaM.defines.A_FXAA; for (const m of this.mats) m.needsUpdate = true; w = 0;
    },
    invalidate() { w = 0; },
    setSize(nw, nh) {
      nw = Math.max(16, nw | 0); nh = Math.max(16, nh | 0); if (nw === w && nh === h) return; free(); w = nw; h = nh; T = {};
      T.scene = new THREE.WebGLRenderTarget(w, h, { type: HF, samples: q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
      const fs = q.particles.fxRes; T.fx = rt(w * fs, h * fs); const vs = q.volume.scale; T.vol = rt(w * vs, h * vs); T.volB = rt(w * vs, h * vs);
      if (q.ao) { const o = { type: THREE.UnsignedByteType }; T.ao = rt(w * q.ao.scale, h * q.ao.scale, o); T.aoB = rt(w * q.ao.scale, h * q.ao.scale, o); }
      T.dn = []; T.up = []; let a = w / 2, b = h / 2; for (let i = 0; i < q.bloom.levels; i++) { T.dn.push(rt(a, b)); if (i < q.bloom.levels - 1) T.up.push(rt(a, b)); a /= 2; b /= 2; }
      T.ldr = rt(w, h, { type: THREE.UnsignedByteType }); T.aa = this.outW > w * 1.03 ? rt(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null;
      U.uDepth.value = T.scene.depthTexture; U.uFxRes.value.set(T.fx.width, T.fx.height, 1 / T.fx.width, 1 / T.fx.height); U.uRes.value.set(w, h, 1 / w, 1 / h);
    },
    pre(camera, flash) {                              // nach der Szene, vor der FX-Ebene
      U.uIVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); U.uCam.value.setFromMatrixPosition(camera.matrixWorld);
      if (q.ao) { aoM.uniforms.uP.value.set(q.ao.radius, q.ao.strength, 0, 0); aoM.uniforms.uAsp.value.set(1 / camera.aspect, camera.projectionMatrix.elements[5] * .5); draw(aoM, T.ao); blurM.uniforms.uT.value = T.ao.texture; blurM.uniforms.uDir.value.set(1 / T.ao.width, 0); draw(blurM, T.aoB); blurM.uniforms.uT.value = T.aoB.texture; blurM.uniforms.uDir.value.set(0, 1 / T.ao.height); draw(blurM, T.ao); }
      volM.uniforms.uShad.value = flash.shadow.map ? flash.shadow.map.depthTexture : null; volM.uniforms.uShadM.value.copy(flash.shadow.matrix); draw(volM, T.vol);
      blurV.uniforms.uT.value = T.vol.texture; blurV.uniforms.uDir.value.set(1.2 / T.vol.width, 0); draw(blurV, T.volB); blurV.uniforms.uT.value = T.volB.texture; blurV.uniforms.uDir.value.set(0, 1.2 / T.vol.height); draw(blurV, T.vol);
    },
    finish(dt, camera, out) {
      const s = state; s.damage = Math.max(0, s.damage - dt * 1.5); s.chroma = Math.max(0, s.chroma - dt * 2.2);
      combU.uScene.value = this.sceneTex || T.scene.texture; combU.uVol.value = T.vol.texture; combU.uFx.value = T.fx.texture; combU.uAO.value = q.ao ? T.ao.texture : null; combU.uAOk.value = 1; combU.uVolOn.value = 1 - s.menu;
      preM.uniforms.uPx.value.set(1 / w, 1 / h); draw(preM, T.dn[0]);
      for (let i = 1; i < T.dn.length; i++) { const a = T.dn[i - 1]; dnM.uniforms.uT.value = a.texture; dnM.uniforms.uPx.value.set(1 / a.width, 1 / a.height); draw(dnM, T.dn[i]); }
      let last = T.dn[T.dn.length - 1]; for (let i = T.up.length - 1; i >= 0; i--) { upM.uniforms.uT.value = last.texture; upM.uniforms.uB.value = T.dn[i].texture; upM.uniforms.uPx.value.set(1 / last.width, 1 / last.height); draw(upM, T.up[i]); last = T.up[i]; }
      const c = cmpM.uniforms; c.uBloom.value = last.texture; c.uB0.value = T.dn[0].texture; c.uG.value.set(.085 * q.bloom.strength, s.exposure, q.grain, q.film || 0); c.uS.value.set(s.damage, s.low, s.chroma * q.chroma, s.rad); c.uT4.value.set(q.tiltShift, s.desat, 0, 0); c.uOut.value.set(w, h);
      draw(cmpM, T.ldr); aaM.uniforms.uT.value = T.ldr.texture; aaM.uniforms.uPx.value.set(1 / w, 1 / h); aaM.uniforms.uSh.value = q.sharpen;
      if (T.aa) { draw(aaM, T.aa); upsM.uniforms.uT.value = T.aa.texture; upsM.uniforms.uS.value.set(w, h); draw(upsM, out || null); } else draw(aaM, out || null);
    },
    dispose: free,
  };
}
