// Farbwähler: Fläche (Sättigung/Helligkeit), Farbton-Leiste, Hex-Eingabe, Farbkarten.
import { h, clamp } from './dom.js';
export const hsv2hex = (H, s, v) => { const f = n => { const k = (n + H / 60) % 6; return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0'); }; return '#' + f(5) + f(3) + f(1); };
export function hex2hsv(x) { const n = parseInt(x.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, m = Math.max(r, g, b), d = m - Math.min(r, g, b); const H = !d ? 0 : m === r ? ((g - b) / d + 6) % 6 : m === g ? (b - r) / d + 2 : (r - g) / d + 4; return [H * 60, m ? d / m : 0, m]; }
export function colorPicker({ value, swatches = [], original = false, on, done }) {
  let [H, s, v] = hex2hsv(value || '#888888'), hex = value, open = false;
  const A = h('canvas', { width: 240, height: 112, 'aria-label': 'Sättigung und Helligkeit' }), B = h('canvas.hue', { width: 240, height: 24, 'aria-label': 'Farbton' }), chip = h('i'), inp = h('input', { type: 'text', maxLength: 7, spellcheck: false, 'aria-label': 'Farbcode', style: 'width:6.2rem;flex:none' });
  const sw = h('div.sw', original && h('button.org', { type: 'button', title: 'Original', 'aria-label': 'Originalfarbe', data: { c: '' }, onclick: () => set(null, true) }), swatches.map(c => h('button', { type: 'button', style: `--c:${c}`, 'aria-label': 'Farbe ' + c, data: { c }, onclick: () => set(c, true) })));
  const adv = h('div', { hidden: true, style: 'display:grid;gap:.45rem' }, A, B); adv.style.display = 'none';
  const more = h('button.btn.sm', { type: 'button', 'aria-expanded': 'false', onclick: () => { open = !open; adv.hidden = !open; adv.style.display = open ? 'grid' : 'none'; more.setAttribute('aria-expanded', String(open)); more.textContent = open ? 'Weniger' : 'Eigene Farbe'; if (open) adv.scrollIntoView({ block: 'nearest' }); } }, 'Eigene Farbe');
  const el = h('div.cp', sw, h('div.hx', chip, inp, h('span', { style: 'flex:1' }), more), adv);
  function paint() {
    const g = A.getContext('2d'), w = A.width, hh = A.height; g.fillStyle = hsv2hex(H, 1, 1); g.fillRect(0, 0, w, hh); let q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, w, hh); q = g.createLinearGradient(0, 0, 0, hh); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, hh);
    g.lineWidth = 2; g.strokeStyle = v > .55 ? '#111' : '#fff'; g.beginPath(); g.arc(clamp(s * w, 6, w - 6), clamp((1 - v) * hh, 6, hh - 6), 6, 0, 7); g.stroke();
    const c = B.getContext('2d'); q = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, hsv2hex(i * 60 % 360, .75, .85)); c.fillStyle = q; c.fillRect(0, 0, w, 24); c.fillStyle = '#0a0c0b'; c.fillRect(H / 360 * w - 3, 0, 6, 24); c.fillStyle = '#fff'; c.fillRect(H / 360 * w - 1.5, 0, 3, 24);
    chip.style.setProperty('--c', hex || '#565c57'); if (document.activeElement !== inp) inp.value = hex || 'Original'; for (const b of sw.children) b.setAttribute('aria-pressed', String(b.dataset.c === (hex || '')));
  }
  function set(c, fin) { hex = c; if (c) [H, s, v] = hex2hsv(c); paint(); on(hex); fin && done && done(hex); }
  const live = () => { hex = hsv2hex(H, s, v); paint(); on(hex); };
  const drag = (cv, f) => { const at = e => { const r = cv.getBoundingClientRect(); f(clamp((e.clientX - r.left) / r.width, 0, 1), clamp((e.clientY - r.top) / r.height, 0, 1)); live(); }; cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* */ } at(e); cv.onpointermove = at; }); const end = () => { if (cv.onpointermove) { cv.onpointermove = null; done && done(hex); } }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); };
  drag(A, (x, y) => { s = x; v = 1 - y; }); drag(B, x => { H = Math.min(359.9, x * 360); });
  inp.addEventListener('focus', () => inp.select()); inp.addEventListener('change', () => { let t = inp.value.trim().toLowerCase(); if (t[0] !== '#') t = '#' + t; if (/^#[0-9a-f]{3}$/.test(t)) t = '#' + [...t.slice(1)].map(c => c + c).join(''); inp.blur(); if (/^#[0-9a-f]{6}$/.test(t)) set(t, true); else paint(); }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  el.set = c => { hex = c; if (c) [H, s, v] = hex2hsv(c); paint(); }; paint(); return el;
}
