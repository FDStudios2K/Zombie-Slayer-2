// Einstieg: baut alle Teile zusammen und hält die Hauptschleife. Reihenfolge und Schnittstellen: docs/ARCH.md, docs/NOTES-*.md
import * as THREE from '../../vendor/three.module.js';
import { createEvents } from './events.js';
import { createSettings } from './settings.js';
import { createSave } from './save.js';
import { createCloud } from './cloud.js';
import { createInput } from './input.js';
import { createFullscreen } from './fullscreen.js';
import { createAudio, attachAudioEvents } from './audio.js';
import { createGfx } from '../render/gfx.js';
import { createLevel } from '../render/level.js';
import { createCrowd } from '../render/crowd.js';
import { loadWeaponModels, loadIcons, iconUrl, hasIcon } from '../render/weaponmodels.js';
import { createSession } from '../game/session.js';
import { createUI } from '../ui/ui.js';
import { setWeaponIconPath, setPicSource } from '../ui/icons.js';
import { applyBadge } from '../ui/badge.js';
import { ENEMIES } from '../../data/enemies.js';
import { BOSSES } from '../../data/bosses.js';

const Q = new URLSearchParams(location.search);              // ?q=low|mid|high erzwingt eine Stufe, ?man=1 = Bilder nur auf Zuruf (Tests)
const canvas = document.getElementById('game');
const events = createEvents(), settings = createSettings(events);
if (Q.has('q')) settings.quality = Q.get('q');
const G = { events, settings, scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(40, 16 / 9, 1, 90), time: 0, dt: 0, session: null, level: null, col: null, nav: null };
globalThis.ZS2 = G;                                          // für Entwicklerkonsole und Tests
G.save = createSave(events); G.full = createFullscreen(G); G.input = createInput(G);

const EXPOSURE = 1.4;                                       // Grundhelligkeit, der Regler in den Einstellungen multipliziert darauf
const nextFrame = () => new Promise(r => setTimeout(r, 30));  // Ladebalken zeichnen lassen
const figures = () => [...new Set([...Object.values(ENEMIES), ...Object.values(BOSSES)].map(e => e.model))];
const step = async (p, text) => { G.ui.loading.set(p, text); await nextFrame(); };

function fail(title, detail) {
  const box = document.getElementById('loading'), t = document.getElementById('ltxt'), p = document.getElementById('ltip'); if (!box) return;
  box.hidden = false; box.classList.remove('out'); t.textContent = title; p.textContent = detail;
}

// ---------- Start bis zum Menü ----------
async function boot() {
  G.ui = createUI(G); const { loading } = G.ui; loading.tip();
  await step(.08, 'Grafik wird vorbereitet');
  let gfx; try { gfx = createGfx(G, canvas); } catch (e) { console.error(e); fail('3D-Grafik nicht verfügbar', 'Der Browser stellt kein WebGL 2 bereit. Bitte Browser aktualisieren oder Hardwarebeschleunigung einschalten.'); return; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; fail('Die Grafik wurde vom Gerät angehalten', 'Bitte die Seite neu laden. Der Spielstand im Lager ist gespeichert.'); });
  gfx.setBrightness(EXPOSURE * settings.brightness);
  G.audio = createAudio(G); G.audio.load('menu').catch(() => {}); attachAudioEvents(G);
  G.crowd = createCrowd(G);
  await step(.25, 'Figuren und Waffen werden geladen');
  const jobs = [G.ui.ready, G.crowd.load([G.save.data.character.char], { hi: true }), loadWeaponModels(G), loadIcons(), gfx.ready]; let done = 0;
  await Promise.all(jobs.map(j => Promise.resolve(j).then(() => loading.set(.25 + .65 * ++done / jobs.length))));
  setWeaponIconPath(id => iconUrl(id)); setPicSource(hasIcon, iconUrl);
  G.ui.initScene(); G.ui.showMenu(); loading.set(1, 'Bereit'); lastT = performance.now(); running = true;
  if (!Q.has('man')) requestAnimationFrame(loop); else frame(.016);
  loading.hide(); G.cloud = createCloud(G); G.audio.load('core').then(() => G.audio.load('boss')).catch(() => {});
}

// ---------- Einsatz ----------
let used = false;                                             // Karte schon bespielt: für den nächsten Einsatz frisch aufbauen
async function buildLevel(mapId) {
  if (G.level && !used && G.level.id === mapId) return;
  if (G.level) { G.gfx.attachLevel(null); G.level.dispose(); G.level = G.col = G.nav = null; }
  const l = await createLevel(G, mapId); G.level = l; G.col = l.col; G.nav = l.nav; used = false;
}
G.startSession = async o => {
  G.endSession(); G.ui.scene?.leave();                        // Figuren zurück in die Spielszene, damit das Vorwärmen echte Shader übersetzt
  await step(.05, 'Kraftwerk wird geladen'); await buildLevel(o.mapId || 'akw');
  await step(.4, 'Gegner werden geladen');
  const ids = [...new Set([o.character?.char || 'p_soldat', ...figures()])]; let n = 0;
  for (let i = 0; i < ids.length; i += 4) { const part = ids.slice(i, i + 4); await G.crowd.load(part); n += part.length; await step(.4 + .4 * n / ids.length); }
  G.gfx.attachLevel(G.level); used = true;
  const c = G.save.data.character; G.gfx.flashlight.setColor?.(c.lamp || '#ffffff'); G.fx?.setLaserColor?.(c.laser || '#ff2a1a');
  await step(.85, 'Licht wird eingeschaltet');
  const s = G.session = createSession(G, o); if (s.player.actor) applyBadge(s.player.actor, c);
  G.gfx.cam.menuMode?.(false); G.gfx.cam.snap?.(s.player.pos); G.gfx.setLosOrigin(s.player.pos.x, s.player.pos.z);
  G.level.update(0); G.crowd.update(0);
  try { await G.crowd.prewarm(G.gfx.renderer, G.scene, G.camera); await G.gfx.warmup(warmedOnce); warmedOnce = true; } catch (e) { console.warn('[main] Vorwärmen', e); }
  G.ui.loading.set(1, 'Los'); lastT = performance.now();
};
let warmedOnce = false;
G.endSession = () => { if (!G.session) return; try { G.session.dispose(); } catch (e) { console.warn(e); } G.session = null; G.fx?.clear?.(true); G.crowd.clearGibs?.(); };

// ---------- Hauptschleife ----------
let lastT = 0, running = false, errors = 0;
function frame(dt) {
  G.input.update(dt); const s = G.session;
  if (s && !G.ui.menuActive) { if (!s.paused) { s.update(dt); G.level.update(dt); G.crowd.update(dt * s.timeScale); } G.ui.update(dt); if (G.session && !G.ui.menuActive) G.gfx.render(dt); }
  else { G.gfx.syncSize(); G.ui.update(dt); if (G.ui.menuActive) G.ui.renderMenu(G.gfx.renderer); }
  G.audio.tick?.(dt); G.input.endFrame();
}
function loop(t) {
  if (!running) return; requestAnimationFrame(loop);
  const dt = Math.min(.05, Math.max(.001, (t - lastT) / 1000)); lastT = t;
  try { frame(dt); } catch (e) { if (errors++ < 5) console.error(e); if (errors > 300) { running = false; fail('Unerwarteter Fehler', String(e && e.message || e)); } }
}
G.step = (n = 1, dt = 1 / 60, draw = true) => { G.gfx.skipDraw = true; for (let i = 0; i < n; i++) { G.gfx.skipDraw = !(draw && i === n - 1); frame(dt); } G.gfx.skipDraw = false; };

events.on('settings', ({ key }) => { if (!G.gfx) return; if (key === 'brightness' || key === '*') G.gfx.setBrightness(EXPOSURE * settings.brightness); if (key === '*') G.gfx.setQuality(settings.quality); });
events.on('quality', () => { G.crowd?.setQuality?.(); G.level?.setQuality?.(G.quality); });
// Bildschirm während des Einsatzes wach halten (wo erlaubt)
let lock = null; events.on('menu', async ({ on }) => { try { if (on) { await lock?.release(); lock = null; } else lock = await navigator.wakeLock?.request('screen'); } catch { /* nicht erlaubt */ } });
addEventListener('contextmenu', e => { if (e.target === canvas) e.preventDefault(); });

performance.setResourceTimingBufferSize?.(2000);
boot().catch(e => { console.error(e); fail('Laden fehlgeschlagen', 'Bitte die Seite neu laden. ' + (e && e.message || e)); });
