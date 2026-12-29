// Einstieg Grafik: Renderer, Reihenfolge der Durchgänge, Qualitätsstufen, dynamische Auflösung, Erkennung, Vorwärmen.
import * as THREE from '../../vendor/three.module.js';
import { QUALITY, QUALITY_ORDER, GPU_RULES, BENCH } from '../../data/quality.js';
import { FX_ASSETS } from '../../data/assets/fx.js';
import { createLights, createLightUniforms, createFloor } from './lights.js';
import { createLos } from './los.js';
import { createDecals } from './decals.js';
import { createParticles } from './particles.js';
import { createWeather } from './weather.js';
import { createCamera } from './camera.js';
import { createPost } from './post.js';
import { createFx } from './fx.js';
import { createWater } from './water.js';

function loadTextures(renderer) {
  const l = new THREE.TextureLoader(), out = {}, jobs = [];
  for (const k in FX_ASSETS) {
    const a = FX_ASSETS[k]; let done; jobs.push(new Promise(r => { done = r; }));
    const t = l.load(a.url, () => { renderer.initTexture(t); done(); }, undefined, () => { console.warn('[gfx] Textur fehlt:', a.url); done(); });
    t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = a.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = a.wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    t.generateMipmaps = !!a.mip; t.minFilter = a.mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = k === 'decals' ? 4 : 1; out[k] = t;
  }
  return { tex: out, ready: Promise.all(jobs) };
}

export function createGfx(G, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.autoClear = false; renderer.info.autoReset = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.NoToneMapping; renderer.setClearColor(0x000000, 1);
  const scene = G.scene || (G.scene = new THREE.Scene()), camera = G.camera || (G.camera = new THREE.PerspectiveCamera(40, 16 / 9, 1, 90)); scene.background = null;
  const fxScene = new THREE.Scene(); fxScene.matrixWorldAutoUpdate = false; const { tex, ready } = loadTextures(renderer);
  const zoneTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); zoneTex.needsUpdate = true;
  const blackTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackTex.needsUpdate = true;
  const U = { uTime: { value: 0 }, uWind: { value: new THREE.Vector3(.3, 0, .2) }, uNoise: { value: tex.noise }, uZone: { value: zoneTex }, uZoneR: { value: new THREE.Vector4(0, 0, 1, 1) }, uDepth: { value: null }, uNF: { value: new THREE.Vector2(1, 90) }, uFxRes: { value: new THREE.Vector4(1, 1, 1, 1) }, uRes: { value: new THREE.Vector4(1, 1, 1, 1) }, uFog: { value: new THREE.Vector4(.55, .012, .055, 0) }, uFlash: { value: 0 }, uClipY: { value: -99 } };
  createLightUniforms(U);
  const ctx = { G, renderer, scene, fxScene, canvas, U, tex, q: QUALITY.mid, isOutside: () => false };
  const cam = ctx.cam = createCamera(ctx), floor = createFloor(ctx), los = createLos(ctx), lights = ctx.lights = createLights(ctx), weather = ctx.weather = createWeather(ctx), decals = ctx.decals = createDecals(ctx), particles = ctx.particles = createParticles(ctx), post = ctx.post = createPost(ctx), water = ctx.water = createWater(ctx), fx = createFx(ctx);
  G.fx = fx;
  let q = null, mode = 'auto', scale = 1, baseW = 1, baseH = 1, outW = 1, outH = 1, refl = null, level = null, zone = null, playerSet = false, warmed = false;
  const rcam = new THREE.PerspectiveCamera(), stats = { fps: 60, frameMs: 16, drawCalls: 0, tris: 0, scale: 1, cpuMs: 0, width: 0, height: 0, gpu: '' };
  const losP = new THREE.Vector3();

  // --- Erkennung ---
  function gpuName() { try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch (e) { return ''; } }
  // Notebooks mit Touchbildschirm sind keine Tablets: es zählt der Hauptzeiger
  const touch = () => (navigator.maxTouchPoints || 0) > 1 && Math.min(screen.width, screen.height) < 1100 && !(window.matchMedia && matchMedia('(pointer: fine)').matches && !/iphone|ipad|android/i.test(navigator.userAgent) && !/apple|mac/i.test(navigator.platform || ''));
  function detect() {
    const n = stats.gpu = gpuName(); if (touch()) { const small = (navigator.hardwareConcurrency || 4) <= 4 && !/apple/i.test(n); const m = GPU_RULES.find(r => r[0].test(n)); return small || (m && m[1] === 'low') ? 'low' : 'mid'; }
    const m = GPU_RULES.find(r => r[0].test(n)); return m ? m[1] : 'mid';
  }
  /** kurzer Messlauf: mittlere ms je Bild, hochgerechnet auf 1280x720 */
  function benchmark(n = BENCH.frames) {
    const gl = renderer.getContext(), px = new Uint8Array(4), rt = new THREE.WebGLRenderTarget(4, 4); const sync = () => { renderer.setRenderTarget(rt); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); renderer.setRenderTarget(null); };
    frame(0.0001, 0.016); sync(); const t = performance.now(); for (let i = 0; i < n; i++) frame(0.0001, 0.016); sync(); const ms = (performance.now() - t) / n; rt.dispose(); return ms * (0.45 + 0.55 * 921600 / (stats.width * stats.height));
  }

  // --- Qualität ---
  function setQuality(id) {
    mode = id || 'auto'; const want = mode === 'auto' ? detect() : mode; const nq = QUALITY[want] || QUALITY.mid; apply(nq); return q.id;
  }
  function apply(nq) {
    if (nq === q) return; q = ctx.q = nq; G.quality = q; scale = 1;
    lights.build(q); floor.setQuality(q); weather.setQuality(q); decals.setQuality(q); particles.setQuality(q); post.setQuality(q); fx.setQuality(q); water.setQuality(q, touch()); U.uClipY.value = water.active ? -.45 : -99;
    if (refl) { refl.dispose(); refl = null; } U.uRefl.value = null; resize(); if (G.events) G.events.emit('quality', q); if (warmed) warmup(true);
  }
  // Einzige Quelle fuer die Bildgroesse: die wirkliche Groesse der Leinwand. iOS meldet 'resize' beim Drehen mit alten Massen oder gar nicht,
  // deshalb zusaetzlich ResizeObserver und Vergleich in regelmaessigen Bildern (syncSize). Alle anderen Teile lesen G.view, nie innerWidth/innerHeight.
  const view = G.view = { w: 0, h: 0 }; let dirty = true, tick = 0;
  function syncSize() {                                // vor jedem gezeichneten Bild
    if (!dirty && ++tick % 15) return false; dirty = false; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === view.w && h === view.h)) return false;
    resize(); if (G.events) G.events.emit('view', view); return true;
  }
  const mark = () => { dirty = true; };
  function resize() {
    if (!q) return; const w = view.w = canvas.clientWidth || window.innerWidth || 1280, h = view.h = canvas.clientHeight || window.innerHeight || 720;
    // Leinwand in Bildschirmauflösung (outRatio/outPixels), gerechnet wird mit pixelRatio/maxPixels; die Differenz überbrückt post.js (Hochrechnen)
    const dpr = window.devicePixelRatio || 1, u = (G.settings && G.settings.renderScale) || 1, lim = { ...q, ...(touch() ? null : q.desktop) }, cap = (r, m) => { r = Math.min(dpr, r); const px = w * h * r * r; return px > m ? r * Math.sqrt(m / px) : r; };
    const pr = cap(lim.pixelRatio, lim.maxPixels) * u, po = Math.max(pr, cap(lim.outRatio || lim.pixelRatio, lim.outPixels || lim.maxPixels)); outW = Math.max(16, Math.round(w * po)); outH = Math.max(16, Math.round(h * po));
    baseW = Math.max(16, Math.round(w * pr)); baseH = Math.max(16, Math.round(h * pr)); renderer.setPixelRatio(1); renderer.setSize(outW, outH, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sized();
  }
  function sized() {
    const w = scale === 1 ? baseW : Math.round(baseW * scale / 4) * 4, h = scale === 1 ? baseH : Math.round(baseH * scale / 4) * 4; if (post.outW !== outW || post.outH !== outH) { post.outW = outW; post.outH = outH; post.invalidate(); } post.setSize(w, h); stats.scale = scale; stats.width = w; stats.height = h;
    if (q.reflection.mode === 'planar') { const rw = Math.round(w * q.reflection.scale), rh = Math.round(h * q.reflection.scale); if (!refl) { refl = new THREE.WebGLRenderTarget(rw, rh, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.uRefl.value = refl.texture; } else refl.setSize(rw, rh); }
  }
  // Dynamische Auflösung: senkt schnell, hebt vorsichtig, merkt sich gescheiterte Stufen
  let ema = 16.7, bad = 0, good = 0, ceil = 1, ceilT = 0, lastT = 0, pinned = 0, hold = 60;
  function dynres() {
    const now = performance.now(), ms = now - lastT; lastT = now; if (ms > 250 || ms <= 0) return; ema += (ms - ema) * .08; stats.frameMs = ema; stats.fps = 1000 / ema; if (!q.dynamicRes || (G.settings && G.settings.dynamicRes === false) || hold-- > 0) return;
    const tgt = 1000 / q.targetFps; if (ema > tgt * 1.13) { bad++; good = 0; } else if (ema < tgt * 1.05) { good++; bad = 0; } else { bad = Math.max(0, bad - 1); }
    if (bad > 24 && scale > q.minScale) { ceil = scale - .02; ceilT = now + 25000; scale = Math.max(q.minScale, scale - (ema > tgt * 1.5 ? .2 : .1)); bad = 0; hold = 30; sized(); }
    else if (good > 240 && scale < 1) { const n = Math.min(1, scale + .08); if (now > ceilT || n < ceil) { scale = n; good = 0; hold = 30; sized(); } }
    if (mode === 'auto' && scale <= q.minScale && ema > tgt * 1.35) { if (++pinned > 420) { pinned = 0; const i = QUALITY_ORDER.indexOf(q.id); if (i > 0) apply(QUALITY[QUALITY_ORDER[i - 1]]); } } else pinned = 0;
  }

  // --- Level ---
  const ownFires = [];
  function attachLevel(l) {
    level = l; lights.attach(l); los.attach(l); water.attach(l, touch()); U.uClipY.value = water.active ? -.45 : -99; floor.clear(); fx.clear(); for (const h of ownFires) h.stop(); ownFires.length = 0; cam.reset(); if (!l) return;
    if (l.root) l.root.traverse(o => { if (!o.isMesh || !o.material) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; if (ms.some(m => m.userData && m.userData.level)) { ms.forEach(m => { if (m.isMeshStandardMaterial && !m.transparent) floor.patchLevel(m); }); return; } const fl = o.userData.floor || ms.some(m => m && m.userData && m.userData.floor) || /floor|boden/i.test(o.name); if (fl) { ms.forEach(m => { if (m && m.isMeshStandardMaterial) floor.patch(m); }); o.layers.set(1); o.receiveShadow = true; } });
    // Zonenkarte 0,5 m: R außen, G nasser
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; const b = l.bounds; if (b && b.x0 !== undefined) { x0 = b.x0; z0 = b.z0; x1 = b.x1; z1 = b.z1; } else if (b && b.min) { x0 = b.min.x; z0 = b.min.z ?? b.min.y; x1 = b.max.x; z1 = b.max.z ?? b.max.y; } else for (const s of l.segments || []) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); z0 = Math.min(z0, s[1], s[3]); z1 = Math.max(z1, s[1], s[3]); }
    if (!(x1 > x0)) { x0 = z0 = -50; x1 = z1 = 50; } x0 -= 6; z0 -= 6; x1 += 6; z1 += 6; const w = Math.min(512, Math.ceil((x1 - x0) * 2)), h = Math.min(512, Math.ceil((z1 - z0) * 2)), d = new Uint8Array(w * h * 4);
    ctx.level = l; const zs = l.zones, out = (x, z) => { if (l.isOutdoor) return l.isOutdoor(x, z) ? 1 : 0; const id = l.zoneAt ? l.zoneAt(x, z) : null; if (id == null) return 0; const Z = zs && (Array.isArray(zs) ? zs.find(q => q.id === id) : zs[id]); if (Z && Z.indoor != null) return Z.indoor ? 0 : 1; return Z && Z.outdoor != null ? (Z.outdoor ? 1 : 0) : /hof|aussen|außen|outdoor|yard/i.test(id) ? 1 : 0; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + (i + .5) / w * (x1 - x0), z = z0 + (j + .5) / h * (z1 - z0), k = (j * w + i) * 4; d[k] = out(x, z) * 255; d[k + 1] = l.materialAt && l.materialAt(x, z) === 'water' ? 255 : 0; d[k + 3] = 255; }
    if (zone) zone.dispose(); zone = new THREE.DataTexture(d, w, h); zone.minFilter = zone.magFilter = THREE.LinearFilter; zone.needsUpdate = true; U.uZone.value = zone; U.uZoneR.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)); ctx.isOutside = (x, z) => out(x, z) > 0;
    if (l.weather) { if (l.weather.rain != null) weather.setRain(l.weather.rain); if (l.weather.storm) weather.setStorm(true); if (l.weather.wind != null) weather.setWind(l.weather.wind); } else weather.setRain(.85);
    for (const L of l.lights || []) if (L.type === 'fire' && L.full === undefined && L.flames !== false) ownFires.push(fx.fire(L.flamePos || L.pos, L.size || .7, 0, { light: false, scorch: false }));
  }

  // --- Bild ---
  const BACK = new THREE.Matrix4().makeScale(-1, 1, 1), MIR = new THREE.Matrix4().makeScale(1, -1, 1);
  function reflection() {
    rcam.projectionMatrix.copy(camera.projectionMatrix); rcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); rcam.near = camera.near; rcam.far = camera.far; rcam.matrixAutoUpdate = false; rcam.matrixWorldAutoUpdate = false;
    rcam.matrixWorld.multiplyMatrices(MIR, camera.matrixWorld).multiply(BACK); rcam.matrixWorldInverse.copy(rcam.matrixWorld).invert(); rcam.layers.set(0); U.uRefl.value = blackTex; renderer.setRenderTarget(refl); renderer.clear(); if (level && level.setLite) level.setLite(1); renderer.render(scene, rcam); if (level && level.setLite) level.setLite(0); U.uRefl.value = refl.texture;
  }
  function frame(dt, raw) {
    const t0 = performance.now(); renderer.info.reset(); U.uTime.value += dt; cam.update(Math.min(raw, .05)); U.uNF.value.set(camera.near, camera.far);
    lights.focus.copy(cam.focus); const f = lights.fill; f.position.set(losP.x + .5, 2.0, losP.z + 2.3); f.visible = true; f.intensity = playerSet ? 30 : 0;
    fx.update(dt); lights.update(dt, raw); weather.update(dt, cam.focus); los.update(Math.min(raw, .05)); if (G.crowd) decals.contacts(G.crowd.actors, null); decals.update(); particles.update();
    if (gfx.skipDraw) return; renderer.shadowMap.needsUpdate = true; if (refl && !post.state.menu) reflection();
    const T = post.T; renderer.setRenderTarget(T.scene); renderer.clear(); renderer.render(scene, camera);
    post.sceneTex = post.state.menu && !water.warm ? null : water.render(camera, T, dt);
    post.pre(camera, lights.flash); renderer.setRenderTarget(T.fx); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(fxScene, camera); renderer.setClearColor(0, 1);
    post.finish(raw, camera, null); stats.drawCalls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles; stats.cpuMs += (performance.now() - t0 - stats.cpuMs) * .1;
  }
  function render(dt = .016) { syncSize(); const s = G.session, k = s ? (s.paused ? 0 : s.timeScale ?? 1) : 1; frame(dt * k, dt); dynres(); }
  /** Shader übersetzen und Texturen hochladen; nach Laden von Level/Figuren aufrufen. */
  async function warmup(quick) {
    await ready; warmed = true; const f = cam.focus, p = new THREE.Vector3(f.x, 1, f.z), d = new THREE.Vector3(0, 0, -1); const vis = []; if (!quick) scene.traverse(o => { if (o.isMesh && !o.visible) { vis.push(o); } });
    renderer.setRenderTarget(post.T.scene); try { await renderer.compileAsync(scene, camera); renderer.setRenderTarget(post.T.fx); await renderer.compileAsync(fxScene, camera); } catch (e) { console.warn('[gfx] warmup', e); }
    const st = { ...post.state }, tr = cam.trauma; if (!quick) { fx.explosion(p, 3); fx.blood(p, d, 1); fx.muzzle(p, d, 'rifle'); fx.shell(p, d); fx.gib(p, d, 3); fx.ring(p, 1); fx.tracer(p, d.clone().multiplyScalar(5)); const h = fx.fire(p, 1, .1); frame(.02, .016); frame(.2, .016); h.stop(); fx.clear(); cam.shake(-1); } else frame(.001, .016);
    Object.assign(post.state, st); renderer.setRenderTarget(null);
    if (mode === 'auto' && !quick && !touch()) { const ms = stats.benchMs = benchmark(); const i = QUALITY_ORDER.indexOf(q.id); if (ms > BENCH.downMs && i > 0) apply(QUALITY[QUALITY_ORDER[i - 1]]); else if (ms < BENCH.upMs && i < QUALITY_ORDER.length - 1) apply(QUALITY[QUALITY_ORDER[i + 1]]); }
    lastT = performance.now(); hold = 60; return q.id;
  }
  const flashlight = lights.flashlight;
  const gfx = {
    skipDraw: false,                                   // Tests: nur Simulation, kein Zeichnen
    renderer, cam, flashlight, stats, ready, fx, post: post.state, lights, weather, decals, particles, U, floor, water,
    render, resize, syncSize, setQuality, attachLevel, warmup, benchmark, detect, get quality() { return q; }, get mode() { return mode; },
    setLosOrigin(x, z) { losP.set(x, 0, z); playerSet = true; los.setOrigin(x, z); }, setLosEnabled(v) { los.setEnabled(v); if (!v) playerSet = false; },
    /** Figur, die der Boden-/Kontaktschatten-Pass nicht kennt: gfx.patchFloor(material) macht jedes Standardmaterial nass/spiegelnd */
    patchFloor(m) { return floor.patch(m); }, setWetness(inside, outside) { U.uWet.value.x = inside; U.uWet.value.y = outside; }, setFog(v) { U.uFog.value.x = .55 * v; U.uFog.value.y = .010 * (.4 + .6 * v); },
    /** Umgebungshelligkeit 0..2 (Einstellungen: Helligkeit) */ setBrightness(v) { post.state.exposure = v; }, setPower(v) { lights.setPower(v); },
    setMenu(v) { post.state.menu = v ? 1 : 0; los.setEnabled(!v && playerSet); },
    dispose() { post.dispose(); water.dispose(); renderer.dispose(); },
  };
  const mm = cam.menuMode; cam.menuMode = o => { mm(o); post.state.menu = o ? 1 : 0; if (o) { los.setEnabled(false); playerSet = false; } };
  G.gfx = gfx; if (G.events) G.events.on('powerOn', () => lights.setPower(1)); for (const n of ['resize', 'orientationchange', 'pageshow', 'focus']) window.addEventListener(n, mark); if (window.visualViewport) visualViewport.addEventListener('resize', mark); if (window.ResizeObserver) new ResizeObserver(mark).observe(canvas);
  setQuality((G.settings && G.settings.quality) || 'auto'); return gfx;
}
export default createGfx;
