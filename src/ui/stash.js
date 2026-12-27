// Lager + Ausrüstung: Raster mit Drag & Drop (Maus und Touch), Details, Vergleich, Verkauf.
import { h, raw, num, euro, clamp, armed } from './dom.js';
import { icon, itemPic } from './icons.js';
import { defOf, effective, itemName, rarityOf, slotsFor, fits, SLOT_NAME, STATS, statVal, KIND, W_CLASS, gearScore, threatOf } from './catalog.js';
import * as grid from './grid.js';
import { sellPrice, scrapParts } from '../../data/shop.js';
import { SLOTS } from '../core/save.js';

export function itemEl(inst, { cell, cls = '' } = {}) {
  const d = defOf(inst.id), [w, hh] = grid.size(inst), up = Object.values(inst.up || {}).reduce((a, b) => a + b, 0) + (inst.pap || 0);
  return h('div.it' + (inst.r ? '.rot' : '') + (cls ? '.' + cls : ''), { style: `--x:${inst.x || 0};--y:${inst.y || 0};--w:${w};--h:${hh};--rc:${rarityOf(d).color}` + (cell ? `;--cell:${cell}` : ''), data: { uid: inst.uid || '' }, title: itemName(inst) },
    h('div', raw(itemPic(d)), (inst.n || 1) > 1 && h('span.n', inst.n), up > 0 && h('span.up', '+' + up)));
}
// Wertetabelle, optional gegen einen anderen Gegenstand
export function statTable(inst, other) {
  const a = effective(inst), b = other ? effective(other) : null, box = h('div.st');
  for (const [k, label, max, more, fmt] of STATS[a.kind] || []) {
    const v = statVal(a, k); if (v === undefined || v === null || (a.kind === 'weapon' && a.cls === 'nahkampf' && ['mag', 'reload', 'spread'].includes(k))) continue; const o = b ? statVal(b, k) : undefined, diff = o === undefined ? 0 : v - o, good = more ? diff > 0 : diff < 0;
    box.append(h('span', label), h('i', { style: `--a:${clamp(v / max, 0, 1)};--b:${clamp((o ?? v) / max, 0, 1)}` + (Math.abs(diff) > 1e-3 ? `;--dc:${good ? '#8fa76a' : '#c9513a'}` : '') }), h('b' + (Math.abs(diff) > 1e-3 ? good ? '.up' : '.dn' : ''), fmt(v)));
  }
  return box;
}
export const subLine = d => h('div.sub', h('b', { style: `--rc:${rarityOf(d).color}` }, rarityOf(d).name), ' · ' + (d.kind === 'weapon' ? W_CLASS[d.cls] : KIND[d.kind] || ''));

const FILTERS = [['all', 'Alles'], ['weapon', 'Waffen'], ['gear', 'Schutz'], ['use', 'Gürtel'], ['loot', 'Beute']];
const inFilter = (d, f) => f === 'all' || (f === 'gear' ? ['vest', 'helmet', 'backpack', 'talisman'].includes(d.kind) : d.kind === f);

export function stashPage(U) {
  const { G } = U, D = () => G.save.data; let sel = null, filter = 'all', cell = 32, drag = null, lastTap = 0, lastUid = '';
  const slots = h('div.slots'), gridEl = h('div.grid'), wrap = h('div.gridwrap.scroll', gridEl), tray = h('div.tray'), trayBox = h('div', { hidden: true }), det = h('div.det.metal'), info = h('small');
  const fil = h('div.filters', FILTERS.map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(k === filter), data: { f: k }, onclick: () => { filter = k; for (const b of fil.children) b.setAttribute('aria-pressed', String(b.dataset.f === k)); U.snd('click'); draw(); } }, t)));
  const sortB = h('button.btn.sm', { type: 'button', onclick: () => { U.snd('click'); snap(); grid.autoSort(D().stash) ? U.toast('Lager sortiert', '', undo) : U.toast('Sortieren nicht möglich', 'bad'); G.save.commit(); draw(); } }, raw(icon('sort')), 'Sortieren');
  trayBox.append(h('div.bar', h('small', 'Übergabe'), h('span.sp'), h('button.btn.sm', { type: 'button', onclick: () => { snap(); D().inbox = D().inbox.filter(i => !grid.autoPlace(D().stash, i)); G.save.commit(); draw(); } }, 'Einräumen'), h('button.btn.sm', { type: 'button', onclick: () => { snap(); let s = 0; for (const i of D().inbox) s += sellPrice(defOf(i.id), i); D().inbox = []; pay(s); U.toast('Verkauft für ' + euro(s), '', undo); draw(); } }, 'Alles verkaufen')), tray);
  const el = h('div.stash', h('div', { style: 'display:flex;flex-direction:column;gap:.5rem' }, slots), h('div.mid', h('div.bar', fil, h('span.sp'), info, sortB), trayBox, wrap), det);

  // --- Zustand ändern ---
  let snapS = ''; const KEYS = ['stash', 'inbox', 'loadout', 'euro', 'parts'];
  function snap() { snapS = JSON.stringify(KEYS.map(k => D()[k])); }
  function undo() { if (!snapS) return; JSON.parse(snapS).forEach((v, i) => { D()[KEYS[i]] = v; }); snapS = ''; sel = null; G.save.commit(); U.purse(); draw(); }
  const pay = n => { D().euro += n; G.save.commit(); U.purse(); U.snd('coin'); };
  const find = uid => D().stash.items.find(i => i.uid === uid) || D().inbox.find(i => i.uid === uid) || SLOTS.map(s => D().loadout[s]).find(i => i?.uid === uid);
  const slotOf = i => SLOTS.find(s => D().loadout[s] === i);
  function detach(i) { const s = slotOf(i); if (s) { D().loadout[s] = null; return; } if (grid.removeItem(D().stash, i)) return; const k = D().inbox.indexOf(i); if (k >= 0) D().inbox.splice(k, 1); }
  const strip = i => { delete i.x; delete i.y; delete i.r; return i; };
  function equip(i, slot) {
    const L = D().loadout, d = defOf(i.id), from = slotOf(i); slot ||= slotsFor(d).find(s => !L[s]) || slotsFor(d)[0]; if (!slot || !fits(slot, d) || from === slot) return false;
    const old = L[slot]; if (from && old && !fits(from, defOf(old.id))) return false;
    const st = D().stash, before = JSON.stringify(st), at = { x: i.x, y: i.y, r: i.r }; detach(i); if (from) L[from] = old; else if (old) {
      strip(old); if (at.x !== undefined && grid.canPlace(st, old, at.x, at.y, at.r)) { Object.assign(old, at); st.items.push(old); } else if (!grid.autoPlace(st, old)) { D().stash = JSON.parse(before); U.toast('Kein Platz im Lager für ' + itemName(old), 'bad'); return false; }
    }
    L[slot] = strip(i); U.snd('equip'); G.save.commit(); return true;
  }
  function unequip(i) { const s = slotOf(i); if (!s) return false; D().loadout[s] = null; strip(i); if (!grid.autoPlace(D().stash, i)) { D().loadout[s] = i; U.toast('Kein Platz im Lager', 'bad'); return false; } U.snd('drop'); G.save.commit(); return true; }
  function sell(i) { snap(); const p = sellPrice(defOf(i.id), i); detach(i); if (sel === i) sel = null; pay(p); U.toast(`${itemName(i)} verkauft: ${euro(p)}`, '', undo); draw(); }
  function scrap(i) { snap(); const p = scrapParts(defOf(i.id), i); detach(i); if (sel === i) sel = null; D().parts += p; G.save.commit(); U.purse(); U.snd('scrap'); U.toast(`${itemName(i)} zerlegt: ${p} Teile`, '', undo); draw(); }
  function rotate(i) { const s = D().stash; if (!s.items.includes(i)) return; const r = i.r ? 0 : 1; if (grid.canPlace(s, i, i.x, i.y, r)) i.r = r; else { const t = { ...i, r }, d = defOf(i.id), w = r ? d.h : d.w, hh = r ? d.w : d.h; let ok = false; for (let y = 0; y < s.rows && !ok; y++) for (let x = 0; x < s.cols && !ok; x++) if (!grid.hits(s, x, y, w, hh, i).length && x + w <= s.cols && y + hh <= s.rows) { i.x = x; i.y = y; i.r = r; ok = true; } if (!ok) return U.toast('Kein Platz zum Drehen', 'bad'); } U.snd('click'); G.save.commit(); draw(); }

  // --- Zeichnen ---
  function draw() {
    const d = D(), st = d.stash; cell = clamp(Math.floor((wrap.clientWidth - 12) / st.cols), 22, 62); gridEl.style.cssText = `--c:${st.cols};--rows:${st.rows};--cell:${cell}px`;
    gridEl.replaceChildren(...st.items.map(i => { const e = itemEl(i); if (sel === i) e.classList.add('sel'); if (!inFilter(defOf(i.id), filter)) e.classList.add('dim'); return e; }));
    slots.replaceChildren(...SLOTS.map(s => { const i = d.loadout[s], e = h('div.slot' + (i ? '.full' : '') + (['vest', 'helmet', 'backpack', 'melee'].includes(s) ? '.big' : ''), { data: { s, l: SLOT_NAME[s] } }); if (i) { const c = itemEl(i, { cls: sel === i ? 'sel' : '' }); c.classList.remove('rot'); c.style.cssText += ';position:absolute;inset:0;width:100%;height:100%;touch-action:none'; e.append(c); } else e.append(raw(itemPic({ kind: s.startsWith('belt') ? 'use' : ['primary', 'secondary', 'melee'].includes(s) ? 'weapon' : s, cls: { primary: 'sturm', secondary: 'pistole', melee: 'nahkampf' }[s], id: '' }).replace(/<img[^>]*>/, ''))); return e; }));
    trayBox.hidden = !d.inbox.length; tray.replaceChildren(...d.inbox.map(i => itemEl(i, { cell: Math.min(cell, 34) + 'px', cls: sel === i ? 'sel' : '' })));
    info.textContent = grid.usedCells(st) + '/' + st.cols * st.rows; details(); U.gear?.();
  }
  function details() {
    if (!sel || !find(sel.uid)) { sel = null; const d = D(), s = gearScore(d.loadout), worth = [...d.stash.items, ...d.inbox].reduce((a, i) => a + sellPrice(defOf(i.id), i), 0);
      det.replaceChildren(h('h2', 'Bestand'), h('div.body.scroll', h('div.res', { style: 'position:static;display:block;padding:0;background:none' }, [['Lagerwert', euro(worth)], ['Ausrüstungswert', s.toFixed(1).replace('.', ',')], ['Bedrohung', '×' + threatOf(s).toFixed(2).replace('.', ',')], ['Rucksack', (effective(d.loadout.backpack || { id: 'ruck1' }).slots || 8) + ' Plätze']].map(([a, b]) => h('div.ln', h('span', a), h('b', b)))), h('p.sub', { style: 'margin-top:.4rem' }, 'Bessere Ausrüstung lockt härtere Gegner an. Antippen für Details, doppelt antippen zum Anlegen, halten und ziehen zum Verschieben.'))); return; }
    const i = sel, d = defOf(i.id), worn = slotOf(i), ss = slotsFor(d), cmp = !worn && ss.map(s => D().loadout[s]).find(Boolean);
    det.replaceChildren(h('div', h('h2', itemName(i) + (i.n > 1 ? ' ×' + i.n : '')), subLine(d)), h('div.pic', { style: 'color:#cfcab8' }, raw(itemPic(d))), h('div.body.scroll', d.desc && d.kind !== 'weapon' && h('p.sub', d.desc), statTable(i, cmp), cmp && h('p.sub', { style: 'font-size:.82rem' }, 'Vergleich mit ' + itemName(cmp))),
      h('div.acts', ss.length > 0 && (worn ? h('button.btn.wide', { type: 'button', onclick: () => { unequip(i); draw(); } }, 'Ablegen') : h('button.btn.pri.wide', { type: 'button', onclick: () => { equip(i); draw(); } }, 'Anlegen')),
        !worn && d.w !== d.h && h('button.btn.sm', { type: 'button', onclick: () => rotate(i) }, raw(icon('rotate')), 'Drehen'), Object.keys(U.upgradesOf(d)).length > 0 && h('button.btn.sm', { type: 'button', onclick: () => U.go('werkbank', i.uid) }, raw(icon('werkbank')), 'Ausbauen'),
        h('button.btn.sm' + (worn || (d.w === d.h && !Object.keys(U.upgradesOf(d)).length) ? '' : ''), { type: 'button', onclick: () => sell(i) }, 'Verkaufen ' + euro(sellPrice(d, i))), h('button.btn.sm', { type: 'button', onclick: () => scrap(i) }, `Zerlegen +${scrapParts(d, i)}`, raw(icon('part')))));
  }

  // --- Ziehen ---
  const zones = h('div', { hidden: true, style: 'position:absolute;inset:0;display:grid;grid-template-rows:1fr 1fr;gap:.4rem;padding:.4rem;background:#0b0e0de8;z-index:3' }, h('div.slot', { data: { z: 'sell' } }, 'Verkaufen'), h('div.slot', { data: { z: 'scrap' } }, 'Zerlegen')); zones.style.display = '';
  det.style.position = 'relative'; const dropEl = h('div.drop', { hidden: true });
  function begin(e) {
    const { inst, el: src } = drag; drag.on = true; clearTimeout(drag.timer); sel = inst; src.classList.add('drag'); const g = drag.ghost = itemEl({ ...inst, r: drag.r }); g.classList.add('ghost'); g.style.setProperty('--cell', cell + 'px'); document.body.append(g);
    if (drag.gx === undefined) { const r = src.getBoundingClientRect(), [w, hh] = grid.size({ ...inst, r: drag.r }); drag.gx = clamp((drag.sx - r.left) / r.width, 0, 1) * w * cell; drag.gy = clamp((drag.sy - r.top) / r.height, 0, 1) * hh * cell; }
    if (e?.pointerType === 'touch') drag.lift = 22; gridEl.append(dropEl); det.append(zones); zones.hidden = false; zones.style.display = 'grid'; const dd = defOf(inst.id); for (const s of slots.children) if (fits(s.dataset.s, dd)) s.classList.add('ok'); U.snd('pick'); navigator.vibrate?.(8); move(e);
  }
  function target() {
    const { x, y } = drag, gx = x - drag.gx, gy = y - drag.gy - (drag.lift || 0), wr = wrap.getBoundingClientRect(), probe = document.elementsFromPoint(x, y - (drag.lift || 0) * .5), hit = q => probe.map(n => n.closest?.(q)).find(Boolean);
    const z = hit('[data-z]'); if (z) return { z }; const s = hit('.slot[data-s]'); if (s) return { s };
    if (x > wr.left - 10 && x < wr.right + 10 && y > wr.top - 20 && y < wr.bottom + 20) { const r = gridEl.getBoundingClientRect(), st = D().stash, i = { ...drag.inst, r: drag.r }, [w, hh] = grid.size(i); return { cx: clamp(Math.round((gx - r.left) / cell), 0, st.cols - w), cy: clamp(Math.round((gy - r.top) / cell), 0, st.rows - hh), w, h: hh }; }
    return null;
  }
  function plan(t) {                                             // was passiert beim Loslassen im Raster?
    const st = D().stash, i = drag.inst, l = grid.hits(st, t.cx, t.cy, t.w, t.h, i); if (!l.length) return { ok: true }; if (l.length > 1) return { ok: false }; const o = l[0], d = defOf(i.id);
    if (o.id === i.id && d.stack > 1 && (o.n || 1) < d.stack) return { ok: true, stack: o };
    if (drag.from === 'grid') { for (const r of [o.r || 0, o.r ? 0 : 1]) { const s2 = { ...st, items: st.items.filter(q => q !== i && q !== o).concat({ ...i, x: t.cx, y: t.cy, r: drag.r }) }; if (grid.canPlace(s2, o, i.x, i.y, r)) return { ok: true, swap: o, r }; } } return { ok: false };
  }
  function move(e) {
    if (e) { drag.x = e.clientX; drag.y = e.clientY; } const g = drag.ghost; g.style.transform = `translate(${drag.x - drag.gx}px,${drag.y - drag.gy - (drag.lift || 0)}px)`;
    const t = target(); for (const q of [...slots.children, ...zones.children]) q.classList.toggle('hov', !!t && (t.s === q || t.z === q)); dropEl.hidden = !t || t.cx === undefined; if (t && t.cx !== undefined) { dropEl.style.cssText = `--x:${t.cx};--y:${t.cy};--w:${t.w};--h:${t.h}`; dropEl.classList.toggle('no', !plan(t).ok); }
    const wr = wrap.getBoundingClientRect(); drag.scroll = drag.x > wr.left && drag.x < wr.right ? (drag.y < wr.top + 34 ? -1 : drag.y > wr.bottom - 34 ? 1 : 0) : 0; if (drag.scroll && !drag.raf) { const f = () => { if (!drag?.on || !drag.scroll) { if (drag) drag.raf = 0; return; } wrap.scrollTop += drag.scroll * 6; drag.raf = requestAnimationFrame(f); }; drag.raf = requestAnimationFrame(f); }
  }
  function turn() { if (!drag?.on) return; const d = defOf(drag.inst.id); if (d.w === d.h) return; drag.r = drag.r ? 0 : 1; const o = drag.gx; drag.gx = Math.min(drag.gy, (drag.r ? d.h : d.w) * cell); drag.gy = Math.min(o, (drag.r ? d.w : d.h) * cell); drag.ghost.remove(); const g = drag.ghost = itemEl({ ...drag.inst, r: drag.r }); g.classList.add('ghost'); g.style.setProperty('--cell', cell + 'px'); document.body.append(g); move(); }
  function finish(cancel) {
    const q = drag; drag = null; if (!q) return; clearTimeout(q.timer); if (!q.on) return; const i = q.inst; drag = q; const t = cancel ? null : target(), p = t && t.cx !== undefined ? plan(t) : null; drag = null; q.on = false; q.ghost.remove(); zones.hidden = true; zones.style.display = 'none'; zones.remove(); const st = D().stash;
    if (t?.z) return t.z.dataset.z === 'sell' ? sell(i) : scrap(i);
    if (t?.s) { if (!fits(t.s.dataset.s, defOf(i.id))) U.toast('Passt nicht: ' + SLOT_NAME[t.s.dataset.s], 'bad'); else equip(i, t.s.dataset.s); }
    else if (p?.ok) {
      if (p.stack) { const o = p.stack, n = Math.min(defOf(i.id).stack - (o.n || 1), i.n || 1); o.n = (o.n || 1) + n; i.n = (i.n || 1) - n; if (i.n <= 0) { detach(i); sel = o; } }
      else { if (p.swap) Object.assign(p.swap, { x: i.x, y: i.y, r: p.r }); if (q.from !== 'grid') { detach(i); st.items.push(i); } Object.assign(i, { x: t.cx, y: t.cy, r: q.r }); }
      U.snd('drop'); G.save.commit();
    } else if (t) U.snd('deny'); draw();
  }
  el.addEventListener('pointerdown', e => {
    if (drag?.on) { turn(); return; }                             // zweiter Finger oder zweite Maustaste dreht
    const n = e.target.closest('.it'); if (!n || !n.dataset.uid || e.button > 0) return; const inst = find(n.dataset.uid); if (!inst) return; const s = slotOf(inst);
    drag = { inst, el: n, from: s ? 'slot' : n.closest('.tray') ? 'inbox' : 'grid', r: s ? 0 : inst.r || 0, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId, touch: e.pointerType === 'touch', on: false };
    if (drag.touch && drag.from === 'grid') drag.timer = setTimeout(() => { if (drag && !drag.on) begin({ pointerType: 'touch', clientX: drag.x, clientY: drag.y }); }, 190);
  });
  const pm = e => { if (!drag || e.pointerId !== drag.id) return; drag.x = e.clientX; drag.y = e.clientY; if (drag.on) return move(e); const dx = Math.abs(e.clientX - drag.sx), dy = Math.abs(e.clientY - drag.sy); if (drag.touch && drag.from === 'grid') { if (dy > 9 && dy > dx) { clearTimeout(drag.timer); drag = null; } else if (dx > 9) begin(e); } else if (dx + dy > 6) begin(e); };
  const pu = e => { if (!drag || e.pointerId !== drag.id) return; if (drag.on) return finish(false); clearTimeout(drag.timer); const i = drag.inst; drag = null; const now = performance.now(); if (lastUid === i.uid && now - lastTap < 340) { lastTap = 0; if (slotOf(i)) unequip(i); else if (slotsFor(defOf(i.id)).length) equip(i); } else { lastTap = now; lastUid = i.uid; U.snd('click'); } sel = i; draw(); };
  const pc = e => { if (drag && e.pointerId === drag.id) { drag.on ? finish(true) : (clearTimeout(drag.timer), drag = null); } };
  const tm = e => { if (drag?.on && e.cancelable) e.preventDefault(); };
  const kd = e => { if (e.code === 'KeyR') { if (drag?.on) turn(); else if (sel && !/INPUT|TEXTAREA/.test(e.target.tagName)) rotate(sel); } else if (e.key === 'Delete' && sel) sell(sel); };
  const cm = e => { if (drag?.on && e.button === 2) turn(); };
  addEventListener('pointermove', pm); addEventListener('pointerup', pu); addEventListener('pointercancel', pc); addEventListener('mousedown', cm); addEventListener('keydown', kd); el.addEventListener('touchmove', tm, { passive: false });
  const ro = new ResizeObserver(() => { const c = clamp(Math.floor((wrap.clientWidth - 12) / D().stash.cols), 22, 62); if (c !== cell && !drag) draw(); }); ro.observe(wrap);
  return { el, draw, frame: 0, equip, dispose() { if (drag) finish(true); removeEventListener('pointermove', pm); removeEventListener('pointerup', pu); removeEventListener('pointercancel', pc); removeEventListener('mousedown', cm); removeEventListener('keydown', kd); ro.disconnect(); } };
}
