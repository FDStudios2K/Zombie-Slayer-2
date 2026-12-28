// 3D-Hintergrund des Menüs: Schleusenraum im Bunker mit Studiolicht, darin die Spielfigur.
// Eigene THREE.Scene, damit Lichtanzahl und Shader der Spielszene unberührt bleiben. render(renderer) zeichnet direkt auf die Leinwand.
import { applyBadge } from './badge.js';
import * as THREE from '../../vendor/three.module.js';
import { ZONE_FOCUS, CHARACTERS } from '../../data/characters.js';
import { clamp } from './dom.js';

function noiseCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
function tex(c, rx = 1, ry = 1, srgb = true) { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; }
let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;

// Raum: Foto einer stillgelegten Kraftwerkshalle (Poly Haven, CC0) als Hintergrund, davor echter Betonboden. Umgebungslicht aus derselben Halle.
const loadImg = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
function pixels(im, x, y, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, x, y, w, h, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; c.width = c.height = 1; return d; }
// *_n.webp der Karte (Normal X | Normal Y / Rauheit | Höhe) -> Normal- und Rauheitstextur
async function floorMaps(name) {
  const [c, n] = await Promise.all([loadImg(`./assets/tex/${name}_c.webp`), loadImg(`./assets/tex/${name}_n.webp`)]), s = n.naturalWidth / 2, X = pixels(n, 0, 0, s, s), Y = pixels(n, s, 0, s, s), Q = pixels(n, 0, s, s, s), N = new Uint8Array(s * s * 4), O = new Uint8Array(s * s * 4);
  for (let i = 0; i < N.length; i += 4) { N[i] = X[i]; N[i + 1] = 255 - Y[i]; N[i + 2] = 230; N[i + 3] = O[i + 3] = 255; O[i] = 255; O[i + 1] = Q[i]; }
  const mk = d => { const t = new THREE.DataTexture(d, s, s, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t; }, C = new THREE.Texture(c); C.colorSpace = THREE.SRGBColorSpace; C.flipY = false;
  return [C, mk(N), mk(O)].map(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.needsUpdate = true; return t; });
}
async function envMap() { // env_*.png: Wert = (rgb * a)² * 64
  const r = await fetch('./assets/tex/env_halle.png').then(r => r.blob()), im = await createImageBitmap(r, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), w = im.width, h = im.height, c = document.createElement('canvas'); c.width = w; c.height = h; const gl = c.getContext('webgl2', { premultipliedAlpha: false });
  // über WebGL auslesen: eine 2D-Leinwand würde mit Alpha multiplizieren und runden
  const t = gl.createTexture(), f = gl.createFramebuffer(), d = new Uint8Array(w * h * 4); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.getExtension('WEBGL_lose_context')?.loseContext();
  const o = new Float32Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 4, q = ((h - 1 - y) * w + x) * 4, a = d[p + 3] / 65025; for (let e = 0; e < 3; e++) o[q + e] = (d[p + e] * a) ** 2 * 64; o[q + 3] = 1; }
  const T = new THREE.DataTexture(o, w, h, THREE.RGBAFormat, THREE.FloatType); T.mapping = THREE.EquirectangularReflectionMapping; T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; return T;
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
  const add = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.receiveShadow = true; scene.add(o); return o; };
  const ZB = -7, BW = 12.6, backM = new THREE.MeshBasicMaterial({ color: 0, fog: false }), back = add(new THREE.PlaneGeometry(BW, BW * 9 / 16), backM, 0, 1.45, ZB);
  const floorM = new THREE.MeshStandardMaterial({ color: '#000', roughness: 1, metalness: 0, transparent: true, depthWrite: false });
  floorM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vF;\nvoid main() {\nvF = position.xy;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec2 vF;\nvoid main() {').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a *= smoothstep(1., .35, length(vF * vec2(.17, .30)));'); };
  const floor = add(new THREE.PlaneGeometry(16, 12), floorM, 0, 0, 0, -Math.PI / 2); floor.renderOrder = 1;
  loadImg('./assets/tex/menue_halle.webp').then(im => { const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; backM.map = t; backM.color.set('#fff'); backM.needsUpdate = true; }).catch(() => { });
  floorMaps('beton').then(([c, n, r]) => { for (const t of [c, n, r]) t.repeat.set(16 / 2.4, 12 / 2.4); floorM.map = c; floorM.normalMap = n; floorM.roughnessMap = r; floorM.normalScale.set(1.1, 1.1); floorM.color.set('#83867f'); floorM.needsUpdate = true; }).catch(() => { });
  let env = null, envRT = null; envMap().then(t => { env = t; }).catch(e => console.warn('[Menü] Umgebungslicht', e)); scene.environmentIntensity = .34; scene.environmentRotation.y = 2.2;
  // --- Licht ---
  // warme Lampe von links oben, kalter Mondschein als Kante von hinten rechts, Notlicht rot; das Gesicht bleibt unter Vollweiß
  scene.add(new THREE.HemisphereLight('#8fa6b4', '#2a2520', .22));
  const key = new THREE.SpotLight('#ffd9ac', 62, 12, .46, .8, 2); key.position.set(-2.5, 3.5, 3.0); key.target.position.set(0, 1, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 1.5; key.shadow.camera.far = 9; key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 3; scene.add(key, key.target);
  const rim = new THREE.SpotLight('#9cc6e6', 95, 11, .5, .8, 2); rim.position.set(2.7, 2.9, -2.9); rim.target.position.set(0, 1.25, 0); rim.castShadow = true; rim.shadow.mapSize.set(1024, 1024); rim.shadow.camera.near = 1; rim.shadow.camera.far = 8; rim.shadow.bias = -.0006; rim.shadow.normalBias = .015; rim.shadow.radius = 3; scene.add(rim, rim.target);
  const rim2 = new THREE.SpotLight('#ffb068', 34, 9, .55, .9, 2); rim2.position.set(-2.8, 2.2, -2.6); rim2.target.position.set(0, 1.2, 0); scene.add(rim2, rim2.target);
  const fill = new THREE.PointLight('#b9cbd6', 3.4, 9, 2); fill.position.set(1.6, 1.5, 3.2); scene.add(fill);
  const rl = new THREE.PointLight('#ff3a20', 2.2, 5, 2); rl.position.set(2.4, 1.5, -1.6); scene.add(rl);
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
  const spin = new THREE.Group(); scene.add(spin); let dummy = mannequin(); spin.add(dummy); spin.visible = false; // Ersatzfigur nur, wenn das Modell nicht geladen werden kann
  let actor = null, cfg = null, char = '', loading = '', parent = null, active = false, t = 0, disposed = false, weapon = null, wGrip = 'rifle', clip = '';
  let yaw = .35, yawT = .35, vy = 0, frameT = 0, frame = 0, zone = 'full', zoom = 1;
  const cur = { h: .53, dist: 4.3 }, tgt = { h: .53, dist: 4.3 }, V = new THREE.Vector3();

  async function ensure(id) {
    if (!G.crowd?.load || loading === id || (actor && char === id)) return; loading = id;
    try { await G.crowd.load([id], { hi: true }); } catch (e) { console.warn('[Menü] Figur', id, e); loading = ''; spin.visible = !actor; return; }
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
    leave() { if (!active) return; active = false; if (actor) { actor.remove(); actor = null; } char = loading = ''; if (G.crowd?.root && parent) parent.add(G.crowd.root); parent = null; },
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
      if (camera.aspect !== asp) camera.aspect = asp; const br = Math.sin(t * .6) * .008; camera.position.set(Math.sin(t * .17) * .05, y + .16 * Math.min(1, cur.dist / 3.2) * (cur.dist < 2 ? cur.dist / 2 : 1) + cur.dist * .035 + br, cur.dist); V.set(0, y, 0); camera.lookAt(V);
      camera.setViewOffset(w, h, -frame * w, -h * .062, w, h); camera.updateProjectionMatrix();
      const fl = Math.sin(t * 13) + Math.sin(t * 7.3) > 1.72 ? .35 : 1; if (backM.map) backM.color.setScalar(.92 + .08 * fl); rl.intensity = 1.6 + Math.sin(t * 2.4) * 1.3;
      const a = dg.attributes.position.array; for (let i = 0; i < N; i++) { a[i * 3 + 1] += dt * (.02 + (i % 7) * .004); a[i * 3] += Math.sin(t * .3 + i) * dt * .03; if (a[i * 3 + 1] > 3.2) a[i * 3 + 1] = 0; } dg.attributes.position.needsUpdate = true;
      if (actor) { actor.yaw = yaw; const c = G.camera, l = G.level; G.camera = camera; G.level = null; try { G.crowd.update(dt); } finally { G.camera = c; G.level = l; } }
    },
    render(renderer) {                                          // eigenes MSAA-Ziel, dann Ausgabe mit Tonwertkurve, Vignette, Korn
      const o = { tm: renderer.toneMapping, ex: renderer.toneMappingExposure, sm: renderer.shadowMap.enabled, sa: renderer.shadowMap.autoUpdate, ac: renderer.autoClear };
      renderer.getDrawingBufferSize(V2); { const k = Math.sqrt(1.9e6 / (V2.x * V2.y)); if (k < 1 && navigator.maxTouchPoints > 1) V2.multiplyScalar(k).round(); } if (!rt || rt.width !== V2.x || rt.height !== V2.y) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(V2.x, V2.y, { type: THREE.HalfFloatType, samples: 4 }); out.uniforms.t.value = rt.texture; }
      if (env) { const g = new THREE.PMREMGenerator(renderer); envRT = g.fromEquirectangular(env); g.dispose(); env.dispose(); env = null; scene.environment = envRT.texture; }
      renderer.autoClear = true; renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null);
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2; out.uniforms.s.value = t % 10; renderer.render(outScene, outCam);
      renderer.toneMapping = o.tm; renderer.toneMappingExposure = o.ex; renderer.shadowMap.enabled = o.sm; renderer.shadowMap.autoUpdate = o.sa; renderer.autoClear = o.ac;
    },
    dispose() { disposed = true; api.leave(); rt?.dispose(); envRT?.dispose(); scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
  return api;
}
export default createMenuScene;
