// Winzige DOM-Helfer für die Oberfläche
export function h(spec, props, ...kids) {
  const [tag, ...cls] = spec.split('.'); const e = document.createElement(tag || 'div');
  if (cls.length) e.className = cls.join(' ');
  if (props && (props.nodeType || typeof props !== 'object' || Array.isArray(props))) { kids.unshift(props); props = null; }
  for (const k in props || {}) {
    const v = props[k]; if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'html') e.innerHTML = v; else if (k === 'style') typeof v === 'string' ? e.style.cssText = v : Object.entries(v).forEach(([a, b]) => e.style.setProperty(a, b));
    else if (k === 'data') Object.assign(e.dataset, v); else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v; else e.setAttribute(k === 'cls' ? 'class' : k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
export const raw = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
const NF = new Intl.NumberFormat('de-DE');
export const num = v => NF.format(Math.round(v));
export const euro = v => num(v) + ' €';
export const clock = s => { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Ziffern im Blut-Sprite
export function blood(n, cls = '') { return h('span.blood' + (cls ? '.' + cls : ''), { role: 'img', 'aria-label': String(n) }, [...String(n)].map(d => h('i', { style: `--d:${d}` }))); }
// Mechanisches Zählwerk: Rollen drehen auf den neuen Wert
export function counter(digits = 6, cls = '') {
  const el = h('span.ctr' + (cls ? '.' + cls : ''), { role: 'img' }), rolls = []; let last = null;
  for (let i = 0; i < digits; i++) { const s = h('i', h('s', [...'0123456789'].map(c => h('b', c)))); rolls.push(s); el.append(s); }
  el.set = v => {
    v = Math.max(0, Math.round(v)); if (v === last) return; last = v; const t = String(Math.min(v, 10 ** digits - 1)).padStart(digits, '0');
    el.setAttribute('aria-label', num(v)); let lead = true;
    for (let i = 0; i < digits; i++) { if (t[i] !== '0' || i === digits - 1) lead = false; rolls[i].firstChild.style.transform = `translateY(${-t[i] * 10}%)`; rolls[i].classList.toggle('z', lead); }
  };
  el.set(0); return el;
}
// Schieberegler (Leitstand-Fader), funktioniert mit Maus, Touch, Pfeiltasten
export function slider({ min = 0, max = 1, step = .01, value, label, fmt = v => Math.round(v * 100) + ' %', on, done, mid }) {
  const out = h('output', fmt(value)), knob = h('i'), tr = h('div.sl-t', { tabindex: 0, role: 'slider', 'aria-label': label, 'aria-valuemin': min, 'aria-valuemax': max }, h('s'), knob);
  const el = h('div.sl', label && h('label', label), tr, out); let v = value;
  const show = () => { const p = (v - min) / (max - min); tr.style.setProperty('--p', p); tr.style.setProperty('--m', mid === undefined ? 0 : (mid - min) / (max - min)); out.textContent = fmt(v); tr.setAttribute('aria-valuenow', +v.toFixed(3)); tr.setAttribute('aria-valuetext', fmt(v)); };
  const set = (n, fire = true) => { n = clamp(Math.round((n - min) / step) * step + min, min, max); if (Math.abs(n - v) < 1e-9) return; v = n; show(); fire && on && on(v); };
  const at = e => { const r = tr.getBoundingClientRect(); set(min + clamp((e.clientX - r.left - 9) / (r.width - 18), 0, 1) * (max - min)); };
  // Finger: erst nach waagerechter Bewegung oder beim Antippen stellen, damit senkrechtes Wischen die Seite scrollt, ohne den Wert zu verstellen
  tr.addEventListener('pointerdown', e => { const x0 = e.clientX, touch = e.pointerType === 'touch'; if (!touch) e.preventDefault(); try { tr.setPointerCapture(e.pointerId); } catch { /* */ } let go = !touch; if (go) at(e); tr.onpointermove = m => { if (go || (go = Math.abs(m.clientX - x0) > 5)) at(m); }; tr.onpointerup = u => { if (!go) at(u); }; });
  const end = () => { if (tr.onpointermove) { tr.onpointermove = null; done && done(v); } };
  tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end);
  tr.addEventListener('keydown', e => { const k = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (k) { e.preventDefault(); set(v + k * Math.max(step, (max - min) / 20)); done && done(v); } });
  el.set = n => { v = n; show(); }; show(); return el;
}
export function toggle(label, value, on, hint) {
  const b = h('button.tg', { type: 'button', role: 'switch', 'aria-checked': String(!!value), onclick: () => { value = !value; b.setAttribute('aria-checked', String(value)); on(value); } }, h('span', label, hint && h('small', hint)), h('i'));
  return b;
}
export function segmented(opts, value, on, label) {
  const el = h('div.seg', { role: 'radiogroup', 'aria-label': label });
  el.set = v => { for (const b of el.children) b.setAttribute('aria-checked', String(b.dataset.v === String(v))); };
  for (const [v, t] of opts) el.append(h('button', { type: 'button', role: 'radio', data: { v }, onclick: () => { el.set(v); on(v); } }, t));
  el.set(value); return el;
}
// Bestätigung statt confirm(): Knopf wird scharf und muss ein zweites Mal gedrückt werden
export function armed(btn, text, fn) {
  let t = 0; const old = btn.innerHTML;
  btn.addEventListener('click', () => { if (t) { clearTimeout(t); t = 0; btn.innerHTML = old; btn.classList.remove('armed'); fn(); } else { btn.textContent = text; btn.classList.add('armed'); t = setTimeout(() => { t = 0; btn.innerHTML = old; btn.classList.remove('armed'); }, 2600); } });
  return btn;
}
