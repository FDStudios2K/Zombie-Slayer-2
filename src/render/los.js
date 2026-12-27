// Sichtlinie: 1D-Winkelpuffer (Abstand zur nächsten Wand je Winkel) um den Spieler. post.js dunkelt damit per
// Tiefenrekonstruktion alles ab, was der Spieler nicht sehen kann. Billig: nur CPU, keine Allokation, ein 1024x1-Upload.
import * as THREE from '../../vendor/three.module.js';
const N = 1024, TAU = Math.PI * 2, MAXD = 60;

export function createLos(ctx) {
  const target = new Float32Array(N), cur = new Float32Array(N).fill(MAXD);
  const tex = new THREE.DataTexture(cur, N, 1, THREE.RedFormat, THREE.FloatType);
  tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.wrapS = THREE.RepeatWrapping; tex.needsUpdate = true;
  const U = ctx.U;
  U.uLos = { value: tex }; U.uLosO = { value: new THREE.Vector4(0, 0, 0, 0) };  // x,z,aktiv,weich
  U.uLosDark = { value: 0.11 };                                                // Resthelligkeit außerhalb der Sicht
  let level = null, active = 0, ox = 0, oz = 0, has = false;
  const open = new Set();
  if (ctx.G.events) ctx.G.events.on('doorOpen', d => { const id = d && (d.id ?? d.door ?? d); if (id != null) open.add(id); });

  function cast() {
    target.fill(MAXD);
    const segs = level.segments;
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if ((s[4] ?? 3) < 1.45) continue;                                   // hüfthohe Hindernisse verdecken nicht
      if (s[5] != null && (open.has(s[5]) || (level.isDoorOpen && level.isDoorOpen(s[5])))) continue;
      const x1 = s[0] - ox, z1 = s[1] - oz, x2 = s[2] - ox, z2 = s[3] - oz;
      const ex = x2 - x1, ez = z2 - z1, l2 = ex * ex + ez * ez;
      if (l2 < 1e-6) continue;
      let t = -(x1 * ex + z1 * ez) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const cx = x1 + ex * t, cz = z1 + ez * t;
      if (cx * cx + cz * cz > 34 * 34) continue;
      let a1 = Math.atan2(z1, x1), a2 = Math.atan2(z2, x2), d = a2 - a1;
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      if (d < 0) { a1 = a1 + d; d = -d; }
      const cr = x1 * ez - z1 * ex;                                         // Abstand: cr / (dir x e)
      const b0 = Math.floor(a1 / TAU * N), b1 = Math.ceil((a1 + d) / TAU * N);
      for (let b = b0; b <= b1; b++) {
        let a = (b + 0.5) / N * TAU; if (a < a1) a = a1; else if (a > a1 + d) a = a1 + d;
        const den = Math.cos(a) * ez - Math.sin(a) * ex;
        const q = Math.abs(den) < 1e-5 ? Math.hypot(cx, cz) : cr / den;
        const k = ((b % N) + N) % N;
        if (q > 0 && q < target[k]) target[k] = q;
      }
    }
  }
  return {
    attach(l) { level = l && l.segments ? l : null; open.clear(); cur.fill(MAXD); },
    setOrigin(x, z) { ox = x; oz = z; has = true; },
    setEnabled(v) { has = v; },
    update(dt) {
      const on = level && has ? 1 : 0;
      active += (on - active) * Math.min(1, dt * 5);
      U.uLosO.value.set(ox, oz, active, 0);
      if (!on) return;
      cast();
      const g = 34 * dt;                                                    // Sicht wächst weich auf (Tür/Ecke), schrumpft sofort
      for (let i = 0; i < N; i++) { const t = target[i], c = cur[i]; cur[i] = t > c + g ? c + g : t; }
      tex.needsUpdate = true;
    },
    dispose() { tex.dispose(); },
  };
}
// GLSL: Sichtfaktor 0..1 für Weltpunkt xz
export const LOS_GLSL = /* glsl */`
uniform highp sampler2D uLos; uniform vec4 uLosO; uniform float uLosDark;
float losVis(vec3 w){
  vec2 d=w.xz-uLosO.xy; float r=length(d);
  float a=atan(d.y,d.x)/6.2831853; float s=0.;
  float sp=.0016+.0035/(1.+r*.25);
  float m=r-.55-.12*w.y;                       // Wandstärke / Wandflächen nicht selbst abdunkeln
  for(int i=-3;i<=3;i++){ float q=texture2D(uLos,vec2(a+float(i)*sp,.5)).r; s+=1.-smoothstep(q-.05,q+.55,m); }
  float v=s/7.; v=max(v,1.-smoothstep(1.2,2.2,r));
  return mix(1.,mix(uLosDark,1.,v),uLosO.z);
}`;
