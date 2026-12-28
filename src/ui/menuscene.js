// 3D-Hintergrund des Menüs: Schleusenraum im Bunker mit Studiolicht, darin die Spielfigur.
// Eigene THREE.Scene, damit Lichtanzahl und Shader der Spielszene unberührt bleiben. render(renderer) zeichnet direkt auf die Leinwand.
import { applyBadge } from './badge.js';
import * as THREE from '../../vendor/three.module.js';
import { ZONE_FOCUS, CHARACTERS } from '../../data/characters.js';
import { clamp } from './dom.js';

function noiseCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, rx = 1, ry = 1, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

function concrete(g, w, h) {
  g.fillStyle = '#6d6c64'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, r = 20 + R() * 120, q = g.createRadialGradient(x, y, 0, x, y, r), d = R() < .55; q.addColorStop(0, d ? `rgba(38,38,34,${.05 + R() * .1})` : `rgba(150,146,130,${.03 + R() * .06})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; for (const dx of [0, -w, w]) { g.setTransform(1, 0, 0, 1, dx, 0); g.fillRect(x - r, y - r, r * 2, r * 2); } g.setTransform(1, 0, 0, 1, 0, 0); }
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const n = (R() - .5) * 20 - (R() < .002 ? 40 : 0); d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(im, 0, 0);
  g.strokeStyle = 'rgba(20,20,18,.65)'; g.lineWidth = 3; for (let y = 0; y <= h; y += h / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += w / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  g.fillStyle = 'rgba(18,18,16,.8)'; for (let x = w / 8; x < w; x += w / 4) for (let y = h / 8; y < h; y += h / 4) { g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  for (let i = 0; i < 34; i++) { const x = R() * w, y = (Math.floor(R() * 4) * h) / 4, l = 40 + R() * 210, q = g.createLinearGradient(0, y, 0, y + l), a = .1 + R() * .28; q.addColorStop(0, R() < .4 ? `rgba(86,48,22,${a})` : `rgba(18,18,15,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x, y, 2 + R() * 12, l); }
}
function floorTex(g, w, h) {
  concrete(g, w, h); g.fillStyle = 'rgba(24,30,28,.45)'; g.fillRect(0, 0, w, h);
}
function roughTex(g, w, h) {                                    // dunkel = nass
  g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { const x = R() * w, y = R() * h, r = 30 + R() * 130, q = g.createRadialGradient(x, y, r * .3, x, y, r); q.addColorStop(0, 'rgba(18,18,18,.85)'); q.addColorStop(.75, 'rgba(40,40,40,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.save(); g.translate(x, y); g.scale(1, .5 + R() * .4); g.translate(-x, -y); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
}
function sign(g, w, h) {
  g.fillStyle = '#c9a227'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141310'; g.lineWidth = 12; g.strokeRect(14, 14, w - 28, h - 28);
  g.translate(w / 2, h * .4); g.fillStyle = '#141310'; g.beginPath(); g.arc(0, 0, 16, 0, 7); g.fill(); for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 90, -Math.PI / 2 - .52 + i * 2.094, -Math.PI / 2 + .52 + i * 2.094); g.arc(0, 0, 27, -Math.PI / 2 + .52 + i * 2.094, -Math.PI / 2 - .52 + i * 2.094, true); g.fill(); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.font = '600 46px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('Kontrollbereich', w / 2, h * .8); g.font = '500 32px "Barlow Condensed",sans-serif'; g.fillText('Zutritt nur mit Dosimeter', w / 2, h * .9);
  g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(70,45,20,${R() * .3})`; g.beginPath(); g.arc(R() * w, R() * h, R() * 40, 0, 7); g.fill(); }
}

// Einfache Gliederpuppe, solange die echten Figuren nicht geladen sind
function mannequin() {
  const root = new THREE.Group(), z = {}, mat = (k, c, o) => z[k] || (z[k] = new THREE.MeshStandardMaterial({ color: c, roughness: .82, ...o }));
  const cap = (m, r, l, x, y, zz, rx = 0, rz = 0, sx = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 6, 14), m); o.position.set(x, y, zz); o.rotation.set(rx, 0, rz); o.scale.set(sx, 1, sz); o.castShadow = o.receiveShadow = true; root.add(o); return o; };
  const top = mat('top', '#3c4043'), pa = mat('pants', '#5a5342'), ve = mat('vest', '#7a6c4e'), gl = mat('gloves', '#38342e'), ha = mat('hair', '#2b2622'), sk = mat('skin', '#b98a6d', { roughness: .6 });
  cap(top, .17, .34, 0, 1.28, 0, 0, 0, 1.12, .74); cap(ve, .185, .22, 0, 1.27, .005, 0, 0, 1.08, .82); cap(pa, .155, .08, 0, .98, 0, 0, 0, 1.1, .78);
  for (const s of [1, -1]) { cap(pa, .088, .34, s * .105, .72, 0, 0, s * .04); cap(pa, .066, .34, s * .125, .32, -.005, 0, s * .02); cap(gl, .06, .13, s * .13, .06, .05, Math.PI / 2); cap(gl, .062, .1, s * .13, .15, 0); cap(top, .062, .2, s * .245, 1.33, 0, 0, s * .3); cap(top, .05, .2, s * .315, 1.06, .03, -.18, s * .14); cap(gl, .042, .08, s * .34, .86, .07, -.2, s * .06); }
  cap(sk, .055, .06, 0, 1.56, 0); cap(sk, .088, .07, 0, 1.70, .012, 0, 0, .92, 1.05); cap(ha, .092, .05, 0, 1.735, -.012, 0, 0, .95, 1.05); cap(ha, .06, .02, 0, 1.635, .045, 0, 0, 1, .7);
  root.userData.zones = z; return root;
}

export function createMenuScene(G) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#070908'); scene.fog = new THREE.Fog('#0d1210', 7, 19);
  const camera = new THREE.PerspectiveCamera(26, 16 / 9, .1, 40);
  // --- Raum ---
  const wallT = tex(noiseCanvas(1024, 1024, concrete), 3.5, 1.35), flT = tex(noiseCanvas(1024, 1024, floorTex), 5, 5), flR = tex(noiseCanvas(512, 512, roughTex), 2, 2, false);
  const wallM = new THREE.MeshStandardMaterial({ map: wallT, roughness: .93 }), floorM = new THREE.MeshStandardMaterial({ map: flT, roughnessMap: flR, roughness: 1, metalness: .05, color: '#8d948f' });
  const metal = new THREE.MeshStandardMaterial({ color: '#3b4440', roughness: .5, metalness: .65 }), dark = new THREE.MeshStandardMaterial({ color: '#15191a', roughness: .6, metalness: .5 }), rust = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: .85, metalness: .3 });
  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.receiveShadow = true; scene.add(o); return o; };
  add(new THREE.PlaneGeometry(24, 24), floorM, 0, 0, 0, -Math.PI / 2); add(new THREE.PlaneGeometry(22, 5), wallM, 0, 2.5, -4.6); add(new THREE.PlaneGeometry(14, 5), wallM, -7.2, 2.5, 0, 0, Math.PI / 2); add(new THREE.PlaneGeometry(14, 5), wallM, 7.2, 2.5, 0, 0, -Math.PI / 2);
  // Schott mit Handrad
  add(new THREE.BoxGeometry(3.1, 3.4, .3), metal, 1.7, 1.7, -4.5); add(new THREE.BoxGeometry(2.45, 2.85, .22), dark, 1.7, 1.55, -4.32); add(new THREE.BoxGeometry(2.3, 2.7, .16), metal, 1.7, 1.55, -4.22);
  add(new THREE.TorusGeometry(.42, .035, 10, 36), rust, 1.7, 1.55, -4.02); for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(.02, .02, .82, 8), rust, 1.7, 1.55, -4.02, 0, 0, i * Math.PI / 3); add(new THREE.CylinderGeometry(.09, .09, .16, 16), rust, 1.7, 1.55, -4.06, Math.PI / 2);
  for (const y of [.5, 2.6]) for (const x of [.42, 2.98]) add(new THREE.BoxGeometry(.34, .16, .16), rust, x, y, -4.1);
  // Rohre, Kabeltrasse, Schrank
  for (const [y, r, m] of [[3.55, .16, metal], [3.95, .1, rust], [4.2, .07, metal]]) add(new THREE.CylinderGeometry(r, r, 22, 14), m, 0, y, -4.15, 0, 0, Math.PI / 2);
  for (const x of [-4.6, -4.25]) add(new THREE.CylinderGeometry(.09, .09, 5, 12), x < -4.5 ? rust : metal, x, 2.5, -4.35);
  for (let i = 0; i < 3; i++) { add(new THREE.BoxGeometry(.78, 2.1, .6), metal, -3.1 + i * .82, 1.05, -4.2); add(new THREE.BoxGeometry(.6, .5, .02), dark, -3.1 + i * .82, 1.62, -3.89); }
  const sg = add(new THREE.PlaneGeometry(.66, .84), new THREE.MeshStandardMaterial({ map: tex(noiseCanvas(400, 512, sign)), roughness: .7, metalness: .2 }), -.42, 2.0, -4.58); sg.position.z = -4.57;
  const lampM = new THREE.MeshBasicMaterial({ color: '#ffdca6' }), redM = new THREE.MeshBasicMaterial({ color: '#d4301c' }), ambM = new THREE.MeshBasicMaterial({ color: '#dd9a2e' });
  add(new THREE.BoxGeometry(1.3, .05, .12), lampM, -2.3, 3.15, -4.4); add(new THREE.SphereGeometry(.05, 12, 8), redM, 3.45, 2.75, -4.4); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.018, 8, 6), i === 3 ? redM : ambM, -3.28 + i * .4, 1.95, -3.88);
  // --- Licht ---
  scene.add(new THREE.HemisphereLight('#a9b9bb', '#3a332a', 1.1));
  const key = new THREE.SpotLight('#ffe3bd', 130, 12, .46, .75, 2); key.position.set(-2.3, 3.9, 3.1); key.target.position.set(0, 1, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.camera.near = 1.5; key.shadow.camera.far = 9; key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 4; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#9fc4d6', 95, 11, .5, .8, 2); rim.position.set(2.7, 2.9, -2.9); rim.target.position.set(0, 1.25, 0); scene.add(rim, rim.target);
  const rim2 = new THREE.SpotLight('#ffb668', 40, 9, .55, .9, 2); rim2.position.set(-2.8, 2.2, -2.6); rim2.target.position.set(0, 1.2, 0); scene.add(rim2, rim2.target);
  const fill = new THREE.PointLight('#d6d8d0', 17, 9, 2); fill.position.set(.9, 1.75, 3.4); scene.add(fill);
  const wl = new THREE.PointLight('#ffcf94', 9, 6, 2); wl.position.set(-2.3, 2.9, -3.7); scene.add(wl); const rl = new THREE.PointLight('#ff3a20', 2.2, 4, 2); rl.position.set(3.45, 2.75, -4); scene.add(rl); const dl = new THREE.PointLight('#b9d0cf', 16, 6, 2); dl.position.set(2.6, 2.7, -2.6); scene.add(dl);
  // Lichtkegel + Staub
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(.12, 1.7, 4.4, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n;varying vec3 v;varying float y;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n;varying vec3 v;varying float y;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.4);gl_FragColor=vec4(vec3(1.,.86,.66)*f*pow(max(y,0.),1.6)*.085,1.);}' }));
  cone.position.set(-1.25, 2.1, 1.75); cone.lookAt(-2.3, 3.9, 3.1); cone.rotateX(Math.PI / 2); scene.add(cone);
  const N = 130, dp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { dp[i * 3] = (R() - .5) * 6; dp[i * 3 + 1] = R() * 3.2; dp[i * 3 + 2] = (R() - .5) * 5; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: tex(noiseCanvas(32, 32, g => { const q = g.createRadialGradient(16, 16, 0, 16, 16, 16); q.addColorStop(0, '#fff'); q.addColorStop(.4, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 32, 32); })), color: '#cfc3a5', size: .02, transparent: true, opacity: .5, depthWrite: false })); scene.add(dust);

  // Vorschau Taschenlampe und Laser (nur Rubrik "Licht"); Lichtanzahl bleibt gleich
  const rig = new THREE.Group(); scene.add(rig); const beam = new THREE.SpotLight('#fff1d6', 0, 9, .3, .6, 1.6); beam.position.set(.14, 1.36, .28); beam.target.position.set(.14, 1.0, 3); rig.add(beam, beam.target);
  const bm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() } }, vertexShader: 'varying float y;varying vec3 n;varying vec3 v;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 c;varying float y;varying vec3 n;varying vec3 v;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),2.2);gl_FragColor=vec4(c*f*y*y*.11,1.);}' });
  const bc = new THREE.Mesh(new THREE.CylinderGeometry(.03, .62, 2.6, 32, 1, true).translate(0, -1.3, 0).rotateX(-Math.PI / 2 + .13), bm); bc.position.copy(beam.position);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(.024, 12, 8), new THREE.MeshBasicMaterial()); lens.position.copy(beam.position); const las = new THREE.Mesh(new THREE.CylinderGeometry(.0035, .0035, 5, 6).rotateX(Math.PI / 2).translate(-.05, 1.3, 2.75), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false })); const rigV = [bc, lens, las]; rig.add(...rigV); let lampOn = false; for (const o of rigV) o.visible = false;

  // --- Figur ---
  const spin = new THREE.Group(); scene.add(spin); let dummy = mannequin(); spin.add(dummy);
  let actor = null, cfg = null, char = '', loading = '', parent = null, active = false, t = 0, disposed = false, weapon = null, wGrip = 'rifle', clip = '';
  let yaw = .35, yawT = .35, vy = 0, frameT = 0, frame = 0, zone = 'full', zoom = 1;
  const cur = { h: .53, dist: 4.3 }, tgt = { h: .53, dist: 4.3 }, V = new THREE.Vector3();

  async function ensure(id) {
    if (!G.crowd?.load || loading === id || (actor && char === id)) return; loading = id;
    try { await G.crowd.load([id], { hi: true }); } catch (e) { console.warn('[Menü] Figur', id, e); loading = ''; return; }
    if (disposed || loading !== id) return; loading = '';
    if (G.crowd.has && !G.crowd.has(id) && !G.crowd.has(id + ':hi')) return;         // noch kein Modell vorhanden
    if (actor) actor.remove(); actor = active ? G.crowd.spawn(id, { hi: true }) : null; char = id;
    if (actor) { spin.visible = false; actor.pos.set(0, 0, 0); actor.castShadow = true; actor.customize?.(cfg); applyBadge(actor, cfg); clip = ''; pose(cfg.pose); if (weapon) actor.hold?.(weapon, wGrip); }
  }
  // Posen: Clips von CHAR, wenn vorhanden, sonst Ersatz
  const POSE = { stand: ['pose_menu', 'idle_p'], bereit: ['pose_bereit', 'idle_p'], arme: ['pose_arme', 'pose_menu'], gruss: ['pose_gruss', 'pose_menu'], schulter: ['pose_schulter', 'pose_menu'], sieg: ['pose_sieg', 'pose_menu'] };
  function pose(id) { if (!actor) return; const l = POSE[id] || POSE.stand, c = l.find(n => !G.crowd.clipInfo || G.crowd.clipInfo(n)) || 'idle_p'; if (c !== clip) { clip = c; actor.play(c, { fade: .35, loop: true }); } }

  const V2 = new THREE.Vector2(); let rt = null; const outScene = new THREE.Scene(), outCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const out = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, s: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform sampler2D t;uniform float s;varying vec2 u;void main(){vec3 c=texture2D(t,u).rgb;vec2 d=(u-.5)*vec2(1.25,1.);c*=1.-.75*smoothstep(.25,.95,length(d)*1.35);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\nfloat n=fract(sin(dot(gl_FragCoord.xy+s*61.,vec2(12.9898,78.233)))*43758.5453);gl_FragColor.rgb+=(n-.5)*.028;}' });
  outScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), out)); outScene.children[0].frustumCulled = false;

  const api = {
    scene, camera, get actor() { return actor; }, get active() { return active; },
    enter() { if (active) return; active = true; if (G.crowd?.root) { parent = G.crowd.root.parent; scene.add(G.crowd.root); } char = ''; if (cfg) ensure(cfg.char); },
    // Nur Posen anbieten, für die es einen eigenen Clip gibt (Platzhalterfigur: alle)
    hasPose: id => id === 'stand' || id === 'bereit' || !G.crowd?.clipInfo || !!G.crowd.clipInfo((POSE[id] || [])[0]),
    leave() { if (!active) return; active = false; if (actor) { actor.remove(); actor = null; } char = loading = ''; spin.visible = true; if (G.crowd?.root && parent) parent.add(G.crowd.root); parent = null; },
    setCfg(c) {
      cfg = c; const Z = dummy.userData.zones, base = CHARACTERS[c.char].zones; for (const k in Z) Z[k].color.set(c.zones[k] || base[k]);
      const b = 1 + .09 * c.body.build, s = CHARACTERS[c.char].height / 1.84 * c.body.height; dummy.scale.set(b * s * (c.char === 'p_einsatz' ? .92 : 1), s, b * s);
      for (const m of [beam.color, bm.uniforms.c.value, lens.material.color]) m.set(c.lamp); las.material.color.set(c.laser).multiplyScalar(2.5); if (active) { if (char !== c.char || !actor) ensure(c.char); else { actor.customize?.(c); applyBadge(actor, c); } pose(c.pose); }
    },
    focus(z) { zone = ZONE_FOCUS[z] ? z : 'full'; const f = ZONE_FOCUS[zone]; tgt.h = f.h; tgt.dist = f.dist; yawT = yaw + Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)); vy = 0; zoom = 1; },
    showLamp(v) { lampOn = v; for (const o of rigV) o.visible = v; beam.intensity = v ? 60 : 0; },
    setFrame(x) { frameT = x; },                                // waagerechte Verschiebung der Figur in Bildbreiten (-.5 .. .5)
    zoomBy(k) { zoom = clamp(zoom * k, .55, 1.35); },
    snap() { cur.h = tgt.h; cur.dist = tgt.dist; yaw = yawT; frame = frameT; },
    hold(mesh, grip = 'rifle') { weapon = mesh; wGrip = grip; actor?.hold?.(mesh, grip); },
    // Wischen auf dem Element dreht, zwei Finger / Rad zoomen
    bindDrag(el) {
      const pts = new Map(); let pd = 0;
      el.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); try { el.setPointerCapture(e.pointerId); } catch { /* */ } vy = 0; });
      el.addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; if (pts.size === 2) { pts.set(e.pointerId, e); const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pd) api.zoomBy(pd / d); pd = d; return; } const dx = e.clientX - o.clientX; pts.set(e.pointerId, e); yawT += dx * .011; yaw += dx * .011; vy = dx * .011 * 60; });
      const end = e => { pts.delete(e.pointerId); pd = 0; }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('wheel', e => { e.preventDefault(); api.zoomBy(e.deltaY > 0 ? 1.08 : .93); }, { passive: false });
    },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    update(dt) {
      t += dt; const k = 1 - Math.exp(-dt * 6); cur.h += (tgt.h - cur.h) * k; cur.dist += (tgt.dist * zoom - cur.dist) * k; frame += (frameT - frame) * k;
      if (Math.abs(vy) > .01) { yawT += vy * dt; vy *= Math.exp(-dt * 4); } yaw += (yawT - yaw) * (1 - Math.exp(-dt * 7)); spin.rotation.y = rig.rotation.y = yaw;
      const H = cfg ? CHARACTERS[cfg.char].height * cfg.body.height : 1.8, y = cur.h * H, { w, h } = G.view, asp = w / h;
      if (camera.aspect !== asp) camera.aspect = asp; const br = Math.sin(t * .6) * .008; camera.position.set(Math.sin(t * .17) * .05, y + .16 + cur.dist * .035 + br, cur.dist); V.set(0, y, 0); camera.lookAt(V);
      camera.setViewOffset(w, h, -frame * w, -h * .062, w, h); camera.updateProjectionMatrix();
      const fl = Math.sin(t * 13) + Math.sin(t * 7.3) > 1.72 ? .35 : 1; wl.intensity = 22 * fl; lampM.color.setRGB(1 * fl, .8 * fl, .52 * fl); rl.intensity = 1.2 + Math.sin(t * 2.4) * 1; redM.color.setRGB(.35 + .5 * (.5 + Math.sin(t * 2.4) * .5), .09, .05);
      const a = dg.attributes.position.array; for (let i = 0; i < N; i++) { a[i * 3 + 1] += dt * (.02 + (i % 7) * .004); a[i * 3] += Math.sin(t * .3 + i) * dt * .03; if (a[i * 3 + 1] > 3.2) a[i * 3 + 1] = 0; } dg.attributes.position.needsUpdate = true;
      if (actor) { actor.yaw = yaw; const c = G.camera, l = G.level; G.camera = camera; G.level = null; try { G.crowd.update(dt); } finally { G.camera = c; G.level = l; } }
    },
    render(renderer) {                                          // eigenes MSAA-Ziel, dann Ausgabe mit Tonwertkurve, Vignette, Korn
      const o = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure, sm: renderer.shadowMap.enabled, sa: renderer.shadowMap.autoUpdate, ac: renderer.autoClear };
      renderer.getDrawingBufferSize(V2); { const k = Math.sqrt(1.9e6 / (V2.x * V2.y)); if (k < 1 && navigator.maxTouchPoints > 1) V2.multiplyScalar(k).round(); } if (!rt || rt.width !== V2.x || rt.height !== V2.y) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(V2.x, V2.y, { type: THREE.HalfFloatType, samples: 4 }); out.uniforms.t.value = rt.texture; }
      renderer.autoClear = true; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; out.uniforms.s.value = t % 10; renderer.render(outScene, outCam);
      renderer.toneMapping = o.tm; renderer.toneMappingExposure = o.ex; renderer.shadowMap.enabled = o.sm; renderer.shadowMap.autoUpdate = o.sa; renderer.autoClear = o.ac;
    },
    dispose() { disposed = true; api.leave(); rt?.dispose(); scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
  return api;
}
export default createMenuScene;
