// Entwickler-Tafel: alles aus session.api, Horden-Benchmark, Licht/Wetter/Qualität, Debug-Ansichten, Animationsbetrachter.
import { h, raw, segmented, slider, toggle, num } from './dom.js';
import { icon } from './icons.js';
import { WEAPONS } from '../../data/weapons.js';
import { ENEMIES } from '../../data/enemies.js';
import { BOSSES } from '../../data/bosses.js';
import { PERKS } from '../../data/perks.js';
import { POWERUPS } from '../../data/powerups.js';
import { ITEMS } from '../../data/items.js';
import { QUEST } from '../../data/quest.js';
import { PLAYER_IDS } from '../../data/characters.js';

export function createSandbox(U) {
  const { G } = U, S = () => G.session, A = () => G.session?.api; let tab = 'spieler', pap = 0, count = 5, bench = null, results = [], dbg = {}, anim = null, free = null, collapsed = false;
  const body = h('div.body.scroll'), tabs = h('div.filters'), pan = h('div.sbx.metal', { hidden: true }, h('header', tabs, h('button.btn.sm.sq', { type: 'button', 'aria-label': 'Tafel schließen', onclick: () => open(false) }, raw(icon('close')))), body);
  const opener = h('button.btn.sm.sbx-open', { type: 'button', hidden: true, onclick: () => open(true) }, raw(icon('sandbox')), 'Sandbox'), info = h('div.dbg', { hidden: true }), over = h('canvas', { hidden: true, style: 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:15' }), look = h('div', { hidden: true, style: 'position:absolute;inset:0;z-index:30;touch-action:none;cursor:move' });
  const els = [over, look, info, opener, pan];
  const B = (t, fn, cls = '') => h('button.btn.sm' + cls, { type: 'button', onclick: e => { try { const r = fn(e); U.snd('click'); if (r === false) U.toast('Nicht möglich', 'bad'); } catch (x) { console.error(x); U.toast('Fehler: ' + x.message, 'bad'); } } }, t);
  const G_ = (t, ...k) => h('div.grp', h('div.t', t), ...k), bg = (...k) => h('div.bg', ...k);
  const names = o => Object.entries(o).map(([id, d]) => [id, d.name]);
  const boss = id => A().spawnBoss ? A().spawnBoss(id) : S().bossSys?.spawn ? S().bossSys.spawn(id) : A().spawn(id, 1);
  const T = {
    spieler: ['Spieler', () => [bg(tgl('Unverwundbar', () => A().god, v => { A().god = v; }), tgl('Gegner eingefroren', () => A().freeze, v => { A().freeze = v; }), B('Heilen', () => A().heal()), B('+5000 Punkte', () => A().givePoints(5000)), B('Granaten +4', () => A().giveGrenades(4)), B('Strom schalten', () => A().togglePower()), B('Alle Türen auf', () => A().openAll()), B('Bauteile geben', () => A().giveParts()), B('Extraktion frei', () => A().extractReady())),
      slider({ label: 'Tempo der Figur', min: .5, max: 4, step: .1, mid: 1, value: S().speedMul || 1, fmt: v => '×' + v.toFixed(1), on: v => A().setSpeed(v) }), G_('Runde', bg(...[1, 5, 10, 15, 20, 25, 30].map(n => B('Runde ' + n, () => A().setRound(n))))), G_('Teleport', bg(...zones().map(([id, n]) => B(n, () => A().teleport(id))))), G_('Mission', bg(...QUEST.steps.map((s, i) => B(s.id, () => A().quest(s.id))))), G_('Perks', bg(...names(PERKS).map(([id, n]) => B(n, () => A().givePerk(id))))), G_('Powerups', bg(...names(POWERUPS).map(([id, n]) => B(n, () => A().dropPowerup(id)))))]],
    waffen: ['Waffen', () => [segmented([[0, 'Normal'], [1, 'Stufe I'], [2, 'Stufe II'], [3, 'Stufe III']], pap, v => { pap = +v; }, 'Verstärkerstufe'), bg(...names(WEAPONS).map(([id, n]) => B(n, () => A().giveWeapon(id, pap)))), G_('Gegenstände', bg(...names(ITEMS).map(([id, n]) => B(n, () => A().giveItem(id, 1)))))]],
    gegner: ['Gegner', () => [segmented([[1, '1'], [5, '5'], [20, '20'], [50, '50']], count, v => { count = +v; }, 'Anzahl'), bg(B('Alle töten', () => A().killAll(), '.bad'), B('Leeren', () => A().clear()), tgl('Spawns aus', () => S().rounds?.enabled === false, v => A().spawning(!v))), G_('Zombies', bg(...names(ENEMIES).filter(([i]) => ENEMIES[i].family === 'zombie').map(([id, n]) => B(n, () => A().spawn(id, count))))), G_('Mutanten', bg(...names(ENEMIES).filter(([i]) => ENEMIES[i].family === 'mutant').map(([id, n]) => B(n, () => A().spawn(id, Math.min(count, 10)))))), G_('Bosse', bg(...names(BOSSES).map(([id, n]) => B(n, () => boss(id)))))]],
    test: ['Benchmark', () => [h('p', { style: 'color:var(--dim)' }, 'Misst nacheinander 30, 60 und 100 Zombies in deiner Nähe, je 6 Sekunden. Am besten in der Turbinenhalle oder im Hof.'), bench ? B('Abbrechen', () => stopBench(), '.bad') : B('Messung starten', () => startBench(), '.pri'), table()]],
    welt: ['Welt', () => [G_('Qualität', segmented([['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch']], G.quality?.id || G.settings.quality, v => G.gfx?.setQuality?.(v), 'Qualität')), slider({ label: 'Strom / Lampen', value: S().power ? 1 : 0, on: v => G.level?.setPower?.(v) }), slider({ label: 'Regen', value: 1, on: v => { G.level?.setRain?.(v); G.gfx?.weather?.setRain?.(v); } }), slider({ label: 'Wind', value: .4, on: v => G.gfx?.weather?.setWind?.(v) }), slider({ label: 'Beckenleuchten', max: 3, value: 1, step: .05, fmt: v => v.toFixed(1), on: v => G.level?.setPoolGlow?.(v) }), slider({ label: 'Helligkeit', min: .6, max: 1.6, value: 1, on: v => G.gfx?.setBrightness?.(v) }), bg(tgl('Gewitter', () => dbg.storm, v => { dbg.storm = v; G.gfx?.weather?.setStorm?.(v); }), B('Blitz', () => G.gfx?.weather?.lightning?.()), B('Lampenausfall', () => G.gfx?.lights?.malfunction?.(3)))]],
    debug: ['Ansicht', () => [bg(tgl('Kollision', () => dbg.col, v => { dbg.col = v; }), tgl('Navigation', () => dbg.nav, v => { dbg.nav = v; }), tgl('Gegner', () => dbg.hit, v => { dbg.hit = v; }), tgl('Spawnpunkte', () => dbg.sp, v => { dbg.sp = v; }), tgl('Messwerte', () => dbg.info, v => { dbg.info = v; info.hidden = !v; }), tgl('Freie Kamera', () => !!free, v => freeCam(v)), tgl('HUD ausblenden', () => dbg.hud, v => { dbg.hud = v; U.hud.el.style.visibility = v ? 'hidden' : ''; })), h('p', { style: 'color:var(--dim)' }, 'Freie Kamera hält das Spiel an. Ziehen dreht, WASD oder linker Stick bewegt, Mausrad ändert die Höhe.')]],
    figuren: ['Animation', () => { const ids = [...new Set([...PLAYER_IDS, ...Object.values(ENEMIES).map(e => e.model), ...Object.values(BOSSES).map(b => b.model)])], cl = Object.keys(G.crowd?.anims?.clips || {}); return [G_('Figur', bg(...ids.map(id => B(id, () => viewer(id))))), anim && B('Figur entfernen', () => { anim.remove(); anim = null; render(); }), anim && slider({ label: 'Drehung', min: -3.14, max: 3.14, step: .02, value: anim.yaw, fmt: v => Math.round(v * 57.3) + '°', on: v => { anim.yaw = v; } }), anim && G_('Clip', bg(...cl.map(c => B(c, () => anim.play(c, { fade: .2, loop: true, restart: true }))))), anim && bg(...['head', 'armL', 'armR', 'legL', 'legR'].map(l => B('Ab: ' + l, () => anim.detach(l))), B('Ragdoll', () => anim.ragdoll({ x: 2, y: 2, z: 3 }, 'chest')))]; }],
  };
  const tgl = (t, get, set) => { const b = B(t, () => { set(!get()); b.classList.toggle('pri', !!get()); }); b.classList.toggle('pri', !!get()); return b; };
  const zones = () => { const z = G.level?.zones; return Array.isArray(z) ? z.filter(q => !q.blocked).map(q => [q.id, q.name || q.id]) : Object.keys(z || {}).map(k => [k, k]); };
  async function viewer(id) { if (!G.crowd) return; await G.crowd.load([id]); anim?.remove(); anim = G.crowd.spawn(id, {}); if (anim) { const p = S().player; anim.pos.set(p.pos.x, 0, p.pos.z - 2.5); anim.yaw = 0; } render(); }

  // --- Benchmark ---
  function ring(n) { const p = S().player.pos, a = A(); let k = 0, r = 3; const ids = ['z_arbeiter', 'z_labor', 'z_wache', 'z_verbrannt']; for (let t = 0; t < 4000 && k < n; t++) { const w = t * 2.39996; r = 3 + Math.sqrt(t) * .55; const x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r; if (G.nav?.isFree && !G.nav.isFree(x, z)) continue; if (r > 24) break; a.spawnAt(ids[k % ids.length], x, z); k++; } for (; k < n; k++) a.spawn('z_arbeiter', 1); }
  function startBench() { results = []; const a = A(); a.god = true; a.spawning(false); a.setMaxAlive?.(130); bench = { i: 0, t: 0, fr: [], state: 'set', n: [30, 60, 100] }; render(); }
  function stopBench() { bench = null; A()?.clear(); A()?.spawning(true); render(); }
  function stepBench(rdt) {
    const b = bench, n = b.n[b.i]; b.t += rdt; if (b.state === 'set') { A().clear(); ring(n); b.state = 'wait'; b.t = 0; return; }
    if (b.state === 'wait') { if (b.t > 2) { b.state = 'run'; b.t = 0; b.fr.length = 0; } return; }
    b.fr.push(rdt * 1000); if (b.t < 6 || b.fr.length < 5) return; const f = b.fr.sort((x, y) => x - y), avg = f.reduce((x, y) => x + y, 0) / f.length, p99 = f[Math.min(f.length - 1, Math.floor(f.length * .99))], s = G.gfx?.stats || {};
    results.push({ n, fps: 1000 / avg, low: 1000 / p99, ms: avg, cpu: s.cpuMs, dc: s.drawCalls, tris: s.tris, sc: s.scale }); console.info('[Benchmark]', JSON.stringify(results.at(-1))); b.i++; b.state = 'set'; if (b.i >= b.n.length) { bench = null; A().clear(); A().spawning(true); U.toast('Messung fertig'); } render();
  }
  const table = () => h('table.tbl', { style: 'font-size:.86rem' }, h('thead', h('tr', ['Zombies', 'FPS', '1 % tief', 'ms', 'Draw Calls', 'Dreiecke', 'Auflösung'].map(t => h('th', t)))), h('tbody', results.map(r => h('tr', h('td', r.n), h('td', Math.round(r.fps)), h('td', Math.round(r.low)), h('td', r.ms.toFixed(1)), h('td', r.dc ?? '–'), h('td', r.tris ? num(r.tris / 1000) + 'k' : '–'), h('td', r.sc ? Math.round(r.sc * 100) + ' %' : '–'))), bench && h('tr', h('td', { colSpan: 7, style: 'color:var(--amber2)' }, `Messe ${bench.n[bench.i]} Zombies`))));

  // --- Freie Kamera ---
  function freeCam(v) { const c = G.gfx?.cam; if (!c?.freeMode) return U.toast('Kamera nicht verfügbar', 'bad'); if (v) { const e = G.camera; free = { x: e.position.x, y: e.position.y, z: e.position.z, yaw: Math.PI, pitch: -.96, was: S().paused }; S().paused = true; } else { S().paused = free.was; free = null; } c.freeMode(v); look.hidden = !v; }
  let lp = null; look.addEventListener('pointerdown', e => { lp = e; look.setPointerCapture(e.pointerId); }); look.addEventListener('pointermove', e => { if (!lp || !free) return; free.yaw -= (e.clientX - lp.clientX) * .005; free.pitch = Math.max(-1.5, Math.min(1.2, free.pitch - (e.clientY - lp.clientY) * .005)); lp = e; }); look.addEventListener('pointerup', () => { lp = null; }); look.addEventListener('wheel', e => { if (free) free.y = Math.max(.3, free.y + Math.sign(e.deltaY)); }, { passive: true });

  function drawOver() {
    const any = dbg.col || dbg.nav || dbg.hit || dbg.sp; over.hidden = !any; if (!any) return; const w = innerWidth, hh = innerHeight; if (over.width !== w || over.height !== hh) { over.width = w; over.height = hh; } const g = over.getContext('2d'), P = (x, y, z) => { const q = U.hud.project(x, y, z); return q && q.vis ? [q.x, q.y] : null; }, p = S().player.pos; g.clearRect(0, 0, w, hh);
    const line = (a, b) => { if (a && b) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }, circ = (x, z, r) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const q = P(x + Math.cos(i / 14 * 6.283) * r, .05, z + Math.sin(i / 14 * 6.283) * r); if (!q) return; i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); };
    if (dbg.col) { g.lineWidth = 2; for (const s of G.level?.segments || []) { if (Math.min(Math.hypot(s[0] - p.x, s[1] - p.z), Math.hypot(s[2] - p.x, s[3] - p.z)) > 28) continue; g.strokeStyle = s[5] ? '#f3c36b' : '#58c3d6'; line(P(s[0], .05, s[1]), P(s[2], .05, s[3])); } g.strokeStyle = '#fff'; circ(p.x, p.z, S().player.r || .34); }
    if (dbg.nav && G.nav) { g.lineWidth = 1; g.strokeStyle = '#8fa76a'; const o = { x: 0, y: 0, z: 0 }; for (let x = Math.round(p.x) - 14; x < p.x + 14; x++) for (let z = Math.round(p.z) - 9; z < p.z + 9; z++) { if (G.nav.isFree && !G.nav.isFree(x, z)) continue; G.nav.dir(x, z, o); const dz = o.z || 0; line(P(x, .05, z), P(x + o.x * .6, .05, z + dz * .6)); } }
    if (dbg.hit) { g.lineWidth = 1.5; g.font = '11px monospace'; for (const e of S().enemies) if (e.pos && !e.dead) { g.strokeStyle = '#e2482f'; circ(e.pos.x, e.pos.z, e.r || .36); const q = P(e.pos.x, 2, e.pos.z); if (q) { g.fillStyle = '#fff'; g.fillText(`${e.def?.id || e.id || ''} ${Math.round(e.hp)}`, q[0] - 20, q[1]); } } }
    if (dbg.sp) { g.font = '11px monospace'; for (const s of G.level?.spawns || []) { const q = P(s.pos.x, .1, s.pos.z); if (q) { g.fillStyle = '#dd9a2e'; g.fillRect(q[0] - 4, q[1] - 4, 8, 8); g.fillText(s.type, q[0] + 6, q[1] + 4); } } }
  }
  function render() { tabs.replaceChildren(...Object.entries(T).map(([k, [t]]) => h('button', { type: 'button', 'aria-pressed': String(k === tab), onclick: () => { tab = k; render(); } }, t))); if (!pan.hidden && S()) body.replaceChildren(...T[tab][1]().filter(Boolean)); }
  function open(v) { pan.hidden = !v; opener.hidden = v || !on; if (v) render(); }
  let on = false, last = 0, it = 0;
  return {
    els, get isOpen() { return !pan.hidden; },
    show(v) { on = v; opener.hidden = !v; pan.hidden = true; if (!v) { if (free) freeCam(false); info.hidden = over.hidden = look.hidden = true; anim = null; bench = null; dbg = {}; U.hud.el.style.visibility = ''; } },
    toggle() { open(pan.hidden); }, startBench, get results() { return results; }, get running() { return !!bench; },
    update(dt) {
      if (!on || !S()) return; const now = performance.now(), rdt = last ? (now - last) / 1000 : dt; last = now; if (bench) stepBench(rdt); drawOver();
      if (free) { const i = G.input, c = G.camera, sp = dt * 12, sy = Math.sin(free.yaw), cy = Math.cos(free.yaw); free.x += (-i.moveZ * sy + -i.moveX * cy) * sp; free.z += (-i.moveZ * cy + i.moveX * sy) * sp; c.position.set(free.x, free.y, free.z); const cp = Math.cos(free.pitch); c.up.set(0, 1, 0); c.lookAt(free.x + sy * cp, free.y + Math.sin(free.pitch), free.z + cy * cp); c.updateMatrixWorld(); }
      if (!info.hidden && (it = (it + 1) % 15) === 0) { const s = G.gfx?.stats || {}, p = S().player.pos; info.textContent = `fps ${Math.round(s.fps || 0)}  frame ${(s.frameMs || 0).toFixed(1)} ms  cpu ${(s.cpuMs || 0).toFixed(1)} ms\ndraw ${s.drawCalls || 0}  tris ${Math.round((s.tris || 0) / 1000)}k  res ${s.width || 0}x${s.height || 0} (${Math.round((s.scale || 1) * 100)} %)\nGegner ${S().enemies.length}  Bedrohung ${(S().threat || 1).toFixed(2)}\npos ${p.x.toFixed(1)} ${p.z.toFixed(1)}  Zone ${S().zone || '-'}\n${s.gpu || ''}`; }
    },
  };
}
