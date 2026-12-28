// Eingabe: Touch (schwebende Sticks), Maus+Tastatur, Gamepad -> einheitlicher Zustand G.input.
import { icon } from '../ui/icons.js';

const TOUCH_BUTTONS = [   // [Aktion, Symbol, Beschriftung]; Lage per CSS (.tb-<aktion>)
  ['dodge', 'run', 'Rolle'], ['grenade', 'grenade', 'Granate'], ['melee', 'knife', 'Nahkampf'], ['swap', 'swap', 'Waffe'], ['reload', 'reload', 'Laden'],
  ['belt1', 'gadget', ''], ['belt2', 'gadget', ''], ['flashlight', 'torch', ''], ['pause', 'pause', ''],
];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export function createInput(G, root = document.body) {
  const S = G.settings;
  const held = new Map(), edge = new Set(), touchHeld = new Map();   // held: Aktion -> Anzahl Quellen
  const keyDown = new Set();
  let mode = 'menu', capture = null, mx = innerWidth / 2, my = innerHeight / 2, mouseSeen = false, lastPad = [], wheelAcc = 0;
  const VW = () => G.view?.w || innerWidth, VH = () => G.view?.h || innerHeight;
  const v = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }, copy(o) { this.x = o.x; this.y = o.y; this.z = o.z; return this; } };

  const I = {
    moveX: 0, moveZ: 0, aimX: 0, aimZ: -1, aiming: false, fire: false, aimPoint: null,
    device: matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', enabled: true,
    pressed: n => edge.has(n), held: n => (held.get(n) || 0) > 0,
    setMode(m) { mode = m; releaseAll(); layer.classList.toggle('on', m === 'game' && I.device === 'touch'); },
    get mode() { return mode; },
    press(n) { edge.add(n); },                       // für HUD-Elemente und Tests
    capture(fn) { capture = fn; },                   // nächste Taste an fn(code) (Belegung ändern), fn(null) = Abbruch
    update, endFrame() { edge.clear(); I.wheel = 0; }, layer: null, relayout, dispose, releaseAll, pad: null, wheel: 0,
  };

  const down = n => { held.set(n, (held.get(n) || 0) + 1); edge.add(n); };
  const up = n => { const c = (held.get(n) || 0) - 1; c > 0 ? held.set(n, c) : held.delete(n); };
  function releaseAll() { held.clear(); keyDown.clear(); touchHeld.clear(); L.id = R.id = null; L.x = L.y = R.x = R.y = 0; L.sprint = false; stickHide(L); stickHide(R); lastPad = []; for (const b of layer.querySelectorAll('.tb.dn')) b.classList.remove('dn'); }
  function setDevice(d) {
    if (I.device === d) return; I.device = d; document.documentElement.dataset.device = d;
    layer.classList.toggle('on', mode === 'game' && d === 'touch'); G.events?.emit('device', { device: d });
  }

  // --- Touch-Ebene ---
  const layer = document.createElement('div'); layer.id = 'touch';
  layer.innerHTML = `<div class="stick l"><i></i></div><div class="stick r"><i></i></div>` +
    TOUCH_BUTTONS.map(([a, ic, t]) => `<div class="tb tb-${a}" data-act="${a}">${icon(ic)}${t ? `<b>${t}</b>` : ''}</div>`).join('');
  root.appendChild(layer); I.layer = layer;
  const L = { el: layer.querySelector('.l'), id: null, x: 0, y: 0, ox: 0, oy: 0, sprint: false }, R = { el: layer.querySelector('.r'), id: null, x: 0, y: 0, ox: 0, oy: 0 };
  let rad = 56;
  function relayout() { const k = Math.min(1.3, Math.max(1, Math.min(VW(), VH()) / 460)); rad = 56 * k * S.stickSize; layer.style.setProperty('--sr', rad + 'px'); layer.style.setProperty('--bs', S.buttonScale * k); layer.style.setProperty('--op', S.uiOpacity); layer.classList.toggle('left', S.leftHanded); }
  function stickShow(s) { s.el.style.left = s.ox + 'px'; s.el.style.top = s.oy + 'px'; s.el.classList.add('act'); }
  function stickHide(s) { s.el.classList.remove('act', 'fire', 'run'); s.el.style.left = s.el.style.top = ''; s.el.firstChild.style.transform = ''; }
  function stickMove(s, x, y) {
    let dx = x - s.ox, dy = y - s.oy, d = Math.hypot(dx, dy);
    s.over = d / rad;
    const max = s === L ? 1.55 : 1.25;                           // Basis zieht nach, damit der Daumen nie "wegläuft"
    if (d > rad * max) { const k = (d - rad * max) / d; s.ox += dx * k; s.oy += dy * k; dx = x - s.ox; dy = y - s.oy; d = rad * max; s.el.style.left = s.ox + 'px'; s.el.style.top = s.oy + 'px'; }
    const k = d > rad ? rad / d : 1;
    s.x = dx * k / rad; s.y = dy * k / rad;
    s.el.firstChild.style.transform = `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px)`;
  }
  function drop(s) { s.id = null; s.x = s.y = 0; s.over = 0; if (s.sprint) { s.sprint = false; up('sprint'); } stickHide(s); }
  const actOf = t => t.closest && t.closest('[data-act]');
  // Finger auf Tafeln und Knoepfen der Oberflaeche (Sandbox, Meldungen) gehoeren dem Browser: kein preventDefault, sonst gibt es weder Klick noch Scrollen
  const mine = t => !!actOf(t) || layer.contains(t) || t.id === 'game', ours = e => { for (const t of e.changedTouches) if (mine(t.target)) return true; return false; };
  function tStart(e) {
    if (mode !== 'game') return;
    setDevice('touch'); if (!ours(e)) return;
    for (const t of e.changedTouches) {
      const b = actOf(t.target);
      if (b) { touchHeld.set(t.identifier, b); b.classList.add('dn'); down(b.dataset.act); continue; }
      if (!mine(t.target)) continue;   // game: Gerät wechselt gerade von Maus zu Touch
      const left = (t.clientX < VW() * .46) !== S.leftHanded, s = left ? L : R;
      if (s.id !== null) continue;
      s.id = t.identifier; s.ox = t.clientX; s.oy = t.clientY; s.x = s.y = 0; s.over = 0;
      if (!S.stickFloat) { const r = s.el.getBoundingClientRect(); s.ox = r.left + r.width / 2; s.oy = r.top + r.height / 2; }
      stickShow(s); stickMove(s, t.clientX, t.clientY);
    }
    if (e.cancelable) e.preventDefault();
  }
  function tMove(e) {
    if (mode !== 'game' || !ours(e)) return;
    for (const t of e.changedTouches) { if (t.identifier === L.id) stickMove(L, t.clientX, t.clientY); else if (t.identifier === R.id) stickMove(R, t.clientX, t.clientY); }
    if (e.cancelable) e.preventDefault();
  }
  function tEnd(e) {
    for (const t of e.changedTouches) {
      const b = touchHeld.get(t.identifier);
      if (b) { touchHeld.delete(t.identifier); b.classList.remove('dn'); up(b.dataset.act); }
      for (const s of [L, R]) if (s.id === t.identifier) drop(s);
    }
    // iOS verliert gelegentlich touchend: gegen die Liste der wirklich aufliegenden Finger prüfen
    const alive = new Set([...e.touches].map(t => t.identifier));
    for (const s of [L, R]) if (s.id !== null && !alive.has(s.id)) drop(s);
    for (const [id, b] of touchHeld) if (!alive.has(id)) { touchHeld.delete(id); b.classList.remove('dn'); up(b.dataset.act); }
    if (mode === 'game' && e.cancelable && ours(e)) e.preventDefault();
  }

  // --- Tastatur / Maus ---
  const actsFor = code => { const o = []; for (const a in S.keys) if (S.keys[a].includes(code)) o.push(a); return o; };
  const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName);
  function code(c, on, e) {
    if (capture && on) { const f = capture; capture = null; f(c === 'Escape' ? null : c); e.preventDefault(); return; }
    if (on ? keyDown.has(c) : !keyDown.has(c)) return;
    on ? keyDown.add(c) : keyDown.delete(c);
    for (const a of actsFor(c)) on ? down(a) : up(a);
  }
  const kd = e => {
    if (typing(e)) return;
    if (mode === 'game' || capture) { if (e.code === 'F11' || e.code === 'F12') return; if (!e.metaKey && !(e.ctrlKey && e.code !== 'ControlLeft')) e.preventDefault(); if (!e.repeat) { if (I.device !== 'mouse') setDevice('mouse'); code(e.code, true, e); } }
    else if (!e.repeat && S.keys.pause.includes(e.code)) G.events?.emit('menuBack');
  };
  const ku = e => code(e.code, false, e);
  const pm = e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; mouseSeen = true; if (I.device !== 'mouse' && (e.movementX || e.movementY)) setDevice('mouse'); };
  const pd = e => { if (e.pointerType === 'touch') return; if (capture) { code('Mouse' + e.button, true, e); return; } if (mode !== 'game') return; const b = actOf(e.target); if (b) { held.set(b.dataset.act, 1); edge.add(b.dataset.act); addEventListener('pointerup', () => held.delete(b.dataset.act), { once: true }); return; } if (I.device !== 'mouse') setDevice('mouse'); if (!mine(e.target)) return; code('Mouse' + e.button, true, e); };
  const pu = e => { if (e.pointerType !== 'touch') code('Mouse' + e.button, false, e); };
  const wh = e => { if (mode !== 'game' || !mine(e.target)) return; wheelAcc += e.deltaY; if (Math.abs(wheelAcc) > 40) { I.wheel = Math.sign(wheelAcc); wheelAcc = 0; edge.add('swap'); } if (e.cancelable) e.preventDefault(); };
  const scrollable = t => t && t.closest && t.closest('.scroll,.filters,.tray,input,textarea');
  const stop = e => { if (e.cancelable) e.preventDefault(); };
  const guardMove = e => { if (!scrollable(e.target) || (e.touches.length > 1 && mode !== 'game')) stop(e); };
  let lastTap = 0; const guardTap = e => { const n = e.timeStamp; if (n - lastTap < 320 && mine(e.target) && mode === 'game') stop(e); lastTap = n; };
  const hide = () => { if (document.hidden) { releaseAll(); G.events?.emit('appHidden'); } };
  const L3 = [];
  const on = (t, n, f, o) => { t.addEventListener(n, f, o); L3.push(() => t.removeEventListener(n, f, o)); };
  const np = { passive: false };
  on(document, 'touchstart', tStart, np); on(document, 'touchmove', tMove, np); on(document, 'touchend', tEnd, np); on(document, 'touchcancel', tEnd, np);
  on(document, 'touchmove', guardMove, np); on(document, 'touchend', guardTap, np);
  for (const n of ['gesturestart', 'gesturechange', 'gestureend', 'contextmenu', 'dblclick']) on(document, n, stop, np);
  on(document, 'selectstart', e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
  on(window, 'keydown', kd); on(window, 'keyup', ku); on(window, 'pointermove', pm); on(window, 'pointerdown', pd); on(window, 'pointerup', pu); on(window, 'wheel', wh, np);
  on(window, 'blur', releaseAll); on(window, 'resize', () => relayout()); G.events?.on('view', () => { scrollTo(0, 0); relayout(); }); on(document, 'visibilitychange', hide);

  // --- Gamepad ---
  function pollPad() {
    let gp = null; try { for (const g of navigator.getGamepads?.() || []) if (g && g.connected && g.mapping === 'standard') { gp = g; break; } } catch { /* gesperrt */ }
    I.pad = gp; if (!gp) return null;
    let any = false; const now = gp.buttons.map(b => b.value > .35 || b.pressed);
    now.forEach((p, i) => {
      if (p) any = true; if (p === !!lastPad[i]) return;
      if (mode === 'game') { for (const a in S.pad) if (S.pad[a].includes(i)) p ? down(a) : lastPad[i] && up(a); }
      else if (p) G.events?.emit('padMenu', { button: i });
    });
    lastPad = now;
    const dz = S.padDeadzone, ax = (a, b) => { const x = gp.axes[a] || 0, y = gp.axes[b] || 0, d = Math.hypot(x, y); if (d < dz) return [0, 0, 0]; const k = Math.min(1, (d - dz) / (1 - dz)) / d; return [x * k, y * k, Math.min(1, d)]; };
    const l = ax(0, 1), r = ax(2, 3); if (l[2] || r[2] || any) setDevice('pad');
    return { l, r };
  }

  const DZ = .14;                                              // radiale Totzone der Touch-Sticks, danach weich ansteigend
  const curve = d => d < DZ ? 0 : Math.pow((d - DZ) / (1 - DZ), .75);
  function update() {
    const pad = pollPad();
    I.moveX = I.moveZ = 0; I.aiming = false; I.fire = false; I.aimPoint = null;
    if (mode !== 'game' || !I.enabled) return;
    if (I.device === 'touch') {
      let d = Math.hypot(L.x, L.y), k = curve(d);
      if (k) { I.moveX = L.x / d * Math.min(1, k * 1.05); I.moveZ = L.y / d * Math.min(1, k * 1.05); }
      const run = L.id !== null && L.over > 1.32;              // über den Ring hinaus = sprinten
      if (run !== L.sprint) { L.sprint = run; run ? down('sprint') : up('sprint'); L.el.classList.toggle('run', run); }
      d = Math.hypot(R.x, R.y);
      if (d > .18) { I.aimX = R.x / d; I.aimZ = R.y / d; I.aiming = true; I.fire = S.autoFire && (d > S.fireThreshold || (R.f && d > S.fireThreshold - .12)); }
      if (I.fire !== !!R.f) { R.f = I.fire; R.el.classList.toggle('fire', I.fire); if (I.fire) edge.add('fire'); }
    } else if (I.device === 'pad' && pad) {
      I.moveX = pad.l[0]; I.moveZ = pad.l[1];
      if (pad.r[2]) { const d = Math.hypot(pad.r[0], pad.r[1]) || 1; I.aimX = pad.r[0] / d; I.aimZ = pad.r[1] / d; I.aiming = true; }
      I.fire = I.held('fire'); if (I.fire) I.aiming = true;
    } else {
      let x = (I.held('right') ? 1 : 0) - (I.held('left') ? 1 : 0), z = (I.held('down') ? 1 : 0) - (I.held('up') ? 1 : 0); const d = Math.hypot(x, z) || 1;
      I.moveX = x / d; I.moveZ = z / d; I.fire = I.held('fire'); I.aiming = mouseSeen;
      const p = G.session?.player?.pos, cam = G.gfx?.cam;
      if (p && cam?.screenToGround) { const r = cam.screenToGround(mx, my, v); if (r !== false && r !== null) I.aimPoint = r?.x !== undefined ? r : v; }
      let ax, az; if (I.aimPoint) { ax = I.aimPoint.x - p.x; az = I.aimPoint.z - p.z; } else { ax = mx - VW() / 2; az = (my - VH() / 2) * 1.2; }
      const q = Math.hypot(ax, az); if (q > .05) { I.aimX = ax / q; I.aimZ = az / q; }
    }
    I.gadget = I.held('belt1');
  }
  I.mouse = () => ({ x: mx, y: my });
  function dispose() { L3.forEach(f => f()); layer.remove(); }
  document.documentElement.dataset.device = I.device; relayout();
  G.events?.on('settings', relayout);
  return I;
}
export default createInput;
