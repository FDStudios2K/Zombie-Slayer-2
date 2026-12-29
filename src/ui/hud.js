// Anzeige im Einsatz. Liest G.session je Frame und schreibt nur geänderte Werte ins DOM.
import { h, raw, num, clock, clamp, blood, counter } from './dom.js';
import { icon, hasIcon } from './icons.js';
import { defOf, rarityOf, weaponName } from './catalog.js';
import { PERKS } from '../../data/perks.js';
import { POWERUPS } from '../../data/powerups.js';
import { QUEST } from '../../data/quest.js';
import { CONFIG } from '../../data/config.js';
import { keyName, padName } from '../core/settings.js';

export function createHud(G) {
  const set = (el, k, v) => { const c = el['_' + k]; if (c === v) return false; el['_' + k] = v; if (k === 'text') el.textContent = v; else if (k === 'sx') el.style.transform = `scaleX(${v})`; else if (k === 'hide') el.hidden = v; else if (k === 'cls') el.className = v; return true; };
  const el = h('div.hud.off'), S = () => G.session;
  // --- links oben: Runde, Punkte, Auftrag ---
  const rnd = h('div.h-rnd'), pts = counter(6), ptsBox = h('div.h-pts', pts, h('small', 'Punkte')), rndNum = h('div'); rnd.append(rndNum, ptsBox);
  const gains = Array.from({ length: 8 }, () => ptsBox.appendChild(h('span.gain'))); let gi = 0, gAcc = 0, gT = 0;
  const objT = h('span'), objS = h('small'), objP = h('div.parts'), objV = h('ol'), obj = h('div.h-obj', objT, objS, objP, objV);
  const tl = h('div.h-tl', rnd, obj);
  // --- Mitte oben: Boss, Extraktion, Powerups ---
  const bossBox = h('div', { style: 'width:100%;display:grid;gap:.4rem' }), bossEls = [];
  const exT = h('b'), exA = h('span'), exB = h('i'), exBar = h('div.hb', exB), ext = h('div.ext', { hidden: true }, exT, h('div', exA, exBar));
  const pws = h('div.pws'), pwEls = new Map(), msgs = h('div.msgs', { 'aria-live': 'polite' }), tc = h('div.h-tc', bossBox, ext, pws, msgs);
  // --- rechts oben: Karte, Beute ---
  const mini = h('canvas', { width: 192, height: 192 }), bagN = h('span'), bag = h('div.h-bag', raw(icon('pack')), bagN), tr = h('div.h-tr', bag, mini);
  // --- unten: Leben, Waffe ---
  const perks = h('div.perks'), hpI = h('i'), hpU = h('u'), hpC = h('em'), hpN = h('b'), hp = h('div.hp', hpU, hpI, hpC, hpN);
  const ar = h('div.ar', Array.from({ length: 5 }, () => h('i'))), sta = h('i'), doseI = h('i'), dose = h('div.dose', { hidden: true }, doseI, h('b', 'mSv'));
  const vit = h('div.vit', perks, dose, ar, hp, h('div.sta', sta));
  const wn = h('span'), pips = h('div.pips', h('i'), h('i'), h('i')), rlI = h('i'), rl = h('div.rl', rlI), mag = h('b'), res = h('span'), amo = h('div.amo', mag, res);
  const grN = h('span'), gr = h('span', raw(icon('grenade')), grN), b1 = h('span'), b2 = h('span'), blt = h('div.blt', gr, b1, b2);
  const bc = h('div.h-bc', vit, h('div.wpn', amo, h('div.wnm', wn, pips, rl, blt)));
  // --- Hinweise ---
  const pK = h('span.k'), pT = h('span'), pC = h('span.c'), pF = h('span.fl'), prm = h('div.prm', { hidden: true, data: { act: 'interact' } }, pF, pK, pT, pC);
  const feed = h('div.feed');
  const xh = h('div.xh', h('i'), h('i'), h('i'), h('i'), h('i')), hm = h('div.hm', raw('<svg viewBox="0 0 28 28"><path d="M4 4l6 6M24 4l-6 6M4 24l6-6M24 24l-6-6"/></svg>'));
  const dds = Array.from({ length: 4 }, () => h('div.dd', raw('<svg viewBox="-100 -100 200 200"><path d="M-30 -84A90 90 0 0 1 30 -84L22 -72A76 76 0 0 0 -22 -72Z" fill="#c4301c"/><path d="M-13 -91L0 -99L13 -91Z" fill="#c4301c"/></svg>'))); let di = 0;
  const ptrs = Array.from({ length: 3 }, () => { const i = h('div'), s = h('span'); i.innerHTML = icon('arrow'); return Object.assign(h('div.ptr', { hidden: true }, i, s), { ar: i, tx: s }); });
  const dnT = h('span'), down = h('div.down', { hidden: true }, h('b', 'Am Boden'), dnT), fps = h('div.fps', { hidden: true });
  const bigC = h('canvas', { width: 1350, height: 1050 }), big = h('div.bigmap', { hidden: true }, bigC);
  el.append(big, tl, tc, tr, bc, prm, feed, ...dds, ...ptrs, hm, xh, down, fps);

  let on = false, lastRound = null, device = '', t10 = 0, mapBase = null, mapFor = null, perkKey = '', offs = [], bossKey = '', valveKey = '', partKey = '';
  const pr = { x: 0, y: 0, vis: false };
  function project(x, y, z) {                                   // Welt -> Bildschirm ohne Allokation
    const c = G.camera; if (!c?.matrixWorldInverse) return null; const v = c.matrixWorldInverse.elements, p = c.projectionMatrix.elements;
    const vx = v[0] * x + v[4] * y + v[8] * z + v[12], vy = v[1] * x + v[5] * y + v[9] * z + v[13], vz = v[2] * x + v[6] * y + v[10] * z + v[14], w = -vz;
    pr.x = (p[0] * vx / Math.abs(w) * .5 + .5) * G.view.w; pr.y = (.5 - p[5] * vy / Math.abs(w) * .5) * G.view.h; pr.vis = w > 0; return pr;
  }
  const anim = (e, kf, o) => { try { return e.animate(kf, o); } catch { return null; } };
  const keyOf = a => device === 'pad' ? padName(G.settings.pad[a]?.[0]) : keyName(G.settings.keys[a]?.[0]);

  function gain(n) {
    const e = gains[gi++ % gains.length]; e.textContent = (n > 0 ? '+' : '−') + num(Math.abs(n)); e.classList.toggle('neg', n < 0);
    anim(e, [{ opacity: 0, transform: 'translate(-6px,0)' }, { opacity: 1, transform: 'none', offset: .15 }, { opacity: 1, transform: `translate(4px,${10 + (gi % 3) * 14}px)`, offset: .6 }, { opacity: 0, transform: `translate(8px,${22 + (gi % 3) * 16}px)` }], { duration: 1100, easing: 'ease-out' });
  }
  function message(text, sub, kind = 'info', time = 2600) {
    if (!text) return; while (msgs.children.length > 1) msgs.firstChild.remove();
    const m = h('div.msg.' + String(kind).replace(/[^\w-]/g, ''), h('b', text), sub && h('span', sub)); msgs.append(m);
    setTimeout(() => m.classList.add('out'), time); setTimeout(() => m.remove(), time + 520);
  }
  function pick(text, sub, col) { const d = h('div', { style: `--rc:${col || '#8d9388'}` }, text, sub && h('small', { style: 'color:#b9b7a6' }, ' ' + sub)); feed.append(d); while (feed.children.length > 5) feed.firstChild.remove(); setTimeout(() => d.remove(), 3600); }
  function hitmark(d, kill) {
    if (!G.settings.hitmarker) return; const e = d.enemy, p = device === 'mouse' ? G.input.mouse() : e?.pos ? project(e.pos.x, 1.3 * (e.scale || 1), e.pos.z) : null; if (!p) return;
    hm.className = 'hm' + (kill ? ' kill' : d.crit ? ' crit' : ''); hm.style.left = p.x + 'px'; hm.style.top = p.y + 'px';
    anim(hm, [{ opacity: 1, transform: 'scale(1.35)' }, { opacity: 1, transform: 'scale(1)', offset: .35 }, { opacity: 0, transform: 'scale(1)' }], { duration: kill ? 300 : 170 });
  }
  const EV = {
    points: d => { if (d.delta < 0) gain(d.delta); else { gAcc += d.delta; } },
    hit: d => hitmark(d, false), kill: d => hitmark(d, true),
    playerHurt: d => {
      if (d.dir === null || d.dir === undefined) return; const a = typeof d.dir === 'number' ? Math.atan2(Math.sin(d.dir), -Math.cos(d.dir)) : Math.atan2(d.dir.x, -d.dir.z);
      const e = dds[di++ % dds.length]; e.style.transform = `rotate(${a}rad)`; anim(e, [{ opacity: .95 }, { opacity: .8, offset: .4 }, { opacity: 0 }], { duration: 950 });
    },
    message: d => message(d.text, d.sub, d.kind),
    pickup: d => { if (d.used || !d.item) return; const f = defOf(d.item.id); pick(d.item.pap ? weaponName(d.item.id, d.item.pap) : d.item.id === 'ammo' ? 'Munition' : f.name, d.item.fresh ? 'neu, extrahiere damit' : d.item.n > 1 ? '×' + d.item.n : f.value && f.kind === 'loot' && d.item.id !== 'ammo' ? num(f.value) + ' €' : '', rarityOf(f)?.color); },
    partFound: d => pick(QUEST.parts[d.id]?.name || d.id, 'gefunden', '#dd9a2e'),
    denied: d => { prm.classList.add('no'); anim(prm, [{ transform: 'translateX(calc(-50% - 5px))' }, { transform: 'translateX(calc(-50% + 5px))' }, { transform: 'translateX(calc(-50% - 3px))' }, { transform: 'translateX(-50%)' }], { duration: 220 }); if (d?.reason === 'points') anim(pts, [{ filter: 'sepia(1) saturate(6) hue-rotate(-50deg)' }, { filter: 'none' }], { duration: 500 }); },
    armorBreak: d => { if (d.what === 'player') anim(ar, [{ filter: 'brightness(4)' }, { filter: 'none' }], { duration: 500 }); },
    device: () => { device = ''; },
    settings: () => { mapFor = null; device = ''; },
  };

  function setRound(n, animate) { rndNum.replaceChildren(blood(n)); if (animate) { rnd.classList.remove('chg'); void rnd.offsetWidth; rnd.classList.add('chg'); } }

  function bosses(s) {
    const l = s.bosses?.length ? s.bosses.filter(b => b.hp > 0) : s.boss ? [s.boss] : [], k = l.map(b => b.name + (b.weak?.length || 0)).join('|');
    if (k !== bossKey) {
      bossKey = k; bossEls.length = 0; bossBox.replaceChildren();
      for (const b of l) {
        const i = h('i'), u = h('u'), wk = h('div.wk'), ws = (b.weak || []).map(w => { const f = h('i'); wk.append(h('span', w.name, h('em', f))); return f; }), ph = b.phases || 3;
        bossBox.append(h('div.boss', h('b', b.name), h('div.bb', u, i, Array.from({ length: ph - 1 }, (_, j) => h('s', { style: `left:${(j + 1) / ph * 100}%` }))), ws.length && wk)); bossEls.push({ i, u, ws });
      }
    }
    for (let n = 0; n < l.length; n++) { const f = Math.round(clamp(l[n].hp / l[n].maxHp, 0, 1) * 500) / 500, e = bossEls[n]; set(e.i, 'sx', f); set(e.u, 'sx', f); e.ws.forEach((w, j) => set(w, 'sx', Math.round(clamp(l[n].weak[j].hp / l[n].weak[j].maxHp || 0, 0, 1) * 100) / 100)); }
  }
  function powerups(s) {
    const seen = new Set();
    for (const a of s.activePowerups || []) {
      seen.add(a.id); let e = pwEls.get(a.id); const left = a.left ?? a.t ?? 0, dur = a.dur || POWERUPS[a.id]?.time || 30;
      if (!e) { const c = POWERUPS[a.id]?.color || '#dd9a2e'; e = h('div.pw', { style: `--c:${c}`, title: POWERUPS[a.id]?.name }, raw(`<svg class="ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.915"/><circle cx="18" cy="18" r="15.915"/></svg>` + icon(hasIcon(a.id) ? a.id : 'munition'))); e.c = e.querySelectorAll('circle')[1]; pwEls.set(a.id, e); pws.append(e); }
      const p = Math.round(clamp(left / dur, 0, 1) * 100); if (e.p !== p) { e.p = p; e.c.style.strokeDashoffset = 100 - p; e.classList.toggle('end', left < 5); }
    }
    for (const [id, e] of pwEls) if (!seen.has(id)) { e.remove(); pwEls.delete(id); }
  }
  function vitals(p) {
    const mx = p.maxHp || 100, f = Math.round(clamp(p.hp / mx, 0, 1) * 200) / 200; set(hpI, 'sx', f); set(hpU, 'sx', f); set(hpN, 'text', Math.max(0, Math.ceil(p.hp)) + ''); set(hp, 'cls', 'hp' + (f < .35 ? ' low' : ''));
    const cap = Math.round((1 - clamp((p.hpCap ?? mx) / mx, 0, 1)) * 100); if (hpC._w !== cap) { hpC._w = cap; hpC.style.width = cap + '%'; }
    const am = p.maxArmor || 100, a = clamp((p.armor || 0) / am, 0, 1), ak = Math.round(a * 50); set(ar, 'hide', !p.armor && !p.maxArmor); if (ar._k !== ak) { ar._k = ak; for (let i = 0; i < 5; i++) ar.children[i].style.setProperty('--v', clamp(a * 5 - i, 0, 1)); }
    set(sta, 'sx', Math.round(clamp((p.stamina ?? 1) / (p.maxStamina || 1), 0, 1) * 60) / 60);
    const d = p.dose || 0; set(dose, 'hide', d < .02); const dk = Math.round(d * 200); if (doseI._k !== dk) { doseI._k = dk; doseI.style.left = `calc(${dk / 2}% - 1px)`; }
    const pk = (p.perks || []).join(); if (pk !== perkKey) { perkKey = pk; perks.replaceChildren(...(p.perks || []).map(id => h('span', { style: `--c:${PERKS[id]?.color || '#ccc'}`, title: PERKS[id]?.name, html: icon(PERKS[id]?.icon || 'heart') }))); }
    set(down, 'hide', !p.down); if (p.down) set(dnT, 'text', p.downT > 0 ? 'Zweites Herz schlägt in ' + Math.ceil(p.downT) + ' s' : '');
  }
  function weapon(p) {
    const w = p.weapon || p.weapons?.[p.cur]; if (!w) return; const inf = w.mag > 999;
    set(mag, 'text', inf ? '∞' : String(w.mag ?? '')); set(res, 'text', inf ? '' : String(w.reserve ?? '')); set(amo, 'cls', 'amo' + (!inf && w.mag <= (w.magSize || w.mag) * .25 ? ' low' : ''));
    set(wn, 'text', w.name && w.name !== w.id ? w.name : weaponName(w.id, w.pap)); const pp = w.pap || 0; if (pips._p !== pp) { pips._p = pp; [...pips.children].forEach((c, i) => c.classList.toggle('on', i < pp)); pips.style.visibility = pp ? '' : 'hidden'; }
    const r = w.reloading || p.reloading || 0; set(rlI, 'sx', Math.round(r * 50) / 50); rl.style.visibility = r ? '' : 'hidden';
    const g = p.grenades || 0; set(grN, 'text', String(g)); set(gr, 'cls', g ? '' : 'no');
    [b1, b2].forEach((e, i) => { const b = p.belt?.[i], nade = b && defOf(b.id).grenade, k = b && !nade && b.n > 0 ? b.id + b.n : ''; if (e._k !== k || e._d !== device) { e._k = k; e._d = device; e.hidden = !k; if (k) e.replaceChildren(h('small', defOf(b.id).name + ' ' + (b.n > 1 ? '×' + b.n : '')), device === 'touch' ? '' : h('kbd', keyOf('belt' + (i + 1)))); } });
    const tb = G.input?.layer; if (tb && t10 === 0) {
      const q = a => tb.querySelector('.tb-' + a), badge = (e, n) => { if (e._n === n) return; e._n = n; let b = e.querySelector('.n'); if (!b) e.append(b = h('span.n')); b.textContent = n; };
      badge(q('grenade'), g); q('grenade').classList.toggle('off', !g);
      [0, 1].forEach(i => { const b = p.belt?.[i], ok = b && b.n > 0 && !defOf(b.id).grenade, e = q('belt' + (i + 1)); set(e, 'hide', !ok); if (ok) { badge(e, b.n); if (e._i !== b.id) { e._i = b.id; const o = e.querySelector('.ic'); o.outerHTML = icon({ verband: 'heart', jod: 'kernschmelze', platten: 'shield', spritze: 'revive', signal: 'heli' }[b.id] || 'gadget'); } } });
      q('swap').classList.toggle('off', (p.weapons?.length || 0) < 2);
    }
  }
  function prompt(s) {
    const q = s.prompt; if (set(prm, 'hide', !q)) prm.classList.remove('dn'); if (!q) return;
    set(pT, 'text', q.text); set(pC, 'text', q.cost ? num(q.cost) : ''); const no = q.ok === false || (q.cost && q.ok === undefined && s.points < q.cost); if (prm._no !== no) { prm._no = no; prm.classList.toggle('no', no); }
    const k = device === 'touch' ? '' : keyOf('interact'); if (pK._k !== device + k) { pK._k = device + k; pK.innerHTML = k || icon('hand'); }
    set(pF, 'sx', Math.round((q.hold || 0) * 50) / 50);
  }
  function objective(s) {
    const q = s.quest, step = q && QUEST.steps[typeof q.step === 'number' ? q.step : QUEST.steps.findIndex(x => x.id === q.step)], id = step?.id;
    set(objT, 'text', q?.text || step?.text || ''); set(obj, 'hide', !objT._text);
    const df = q?.defend, sub = df && id === 'defend' ? `Noch ${clock(df.timer)} · Reaktor ${Math.round(df.hp / df.max * 100)} %` : s.state === 'pause' ? 'Nächste Runde gleich' : s.left > 0 ? `Noch ${s.left} Gegner` : ''; set(objS, 'text', sub);
    const ps = id === 'parts' || id === 'install' ? q.parts : null, pk = ps ? Object.values(ps).join() : ''; if (pk !== partKey) { partKey = pk; objP.replaceChildren(...Object.entries(ps || {}).map(([i, st]) => h('i' + (st === 'found' ? '.f' : st === 'installed' ? '.i' : ''), { title: QUEST.parts[i]?.name }))); }
    const vs = id === 'valves' ? q.valves : null, vk = vs ? vs.map(v => v.label + v.done + v.next).join() : ''; if (vk !== valveKey) { valveKey = vk; objV.replaceChildren(...(vs || []).map(v => h('li' + (v.done ? '.ok' : v.next ? '.nx' : ''), v.label))); }
  }
  function extraction(s) {
    const x = s.extraction, st = x?.state, show = st && !['locked', 'ready', 'gone', 'idle'].includes(st); set(ext, 'hide', !show);
    if (show) {
      const hold = st === 'holding' || x.hold > 0, heli = x.pointId === 'heli';
      set(exT, 'text', clock(x.timer || 0)); set(exA, 'text', st === 'called' ? (heli ? 'Hubschrauber im Anflug' : 'Tunneltor öffnet') : hold ? 'In der Zone bleiben' : x.timer > 0 ? 'Zur Landezone' : 'Ausgang offen'); set(ext, 'cls', 'ext' + (st !== 'called' && x.timer < 8 && x.timer > 0 ? ' hot' : '')); set(exBar, 'hide', !hold); set(exB, 'sx', Math.round((x.hold || 0) * 50) / 50);
    }
  }
  const M = { x: 0, z: 0 };
  function pointer(i, pos, label, col) {
    const e = ptrs[i], p = S().player.pos; if (!pos) { set(e, 'hide', true); return; }
    const px = pos.x, pz = pos.z, dist = Math.hypot(px - p.x, pz - p.z); if (dist < 3.5) { set(e, 'hide', true); return; } set(e, 'hide', false);
    const q = project(px, 1, pz); if (!q) return; const tch = device === 'touch', y0 = G.view.h < 560 ? 100 : 130, y1 = G.view.h - (G.view.h < 560 ? 178 : tch ? 260 : 230), cx = G.view.w / 2, cy = (y0 + y1) / 2; let x = q.x, y = q.y, dx = px - p.x, dz = pz - p.z;
    const inside = q.vis && x > G.view.w * (tch ? .31 : .1) && x < G.view.w * (tch ? .69 : .9) && y > y0 && y < y1;
    if (!inside) { const a = Math.atan2(dz, dx), rx = G.view.w * (tch ? .19 : .33), ry = (y1 - y0) / 2; x = cx + Math.cos(a) * rx; y = cy + Math.sin(a) * ry; }
    e.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`; e.ar.style.transform = inside ? 'rotate(180deg)' : `rotate(${(Math.atan2(dx, -dz) * 57.3).toFixed(0)}deg)`;
    if (e._c !== col) { e._c = col; e.style.setProperty('--c', col); } set(e.tx, 'text', `${label} ${Math.round(dist)} m`);
  }
  function pointers(s) {
    const x = s.extraction, act = x && !['locked', 'gone', undefined].includes(x.state); let pos = null, nm = '';
    if (act) { const l = x.points || []; let q = x.pointId && x.state !== 'ready' ? l.find(o => o.id === x.pointId) : null; if (!q) { let b = 1e9; for (const o of l) { const d = o.pos ? Math.hypot(o.pos.x - s.player.pos.x, o.pos.z - s.player.pos.z) : 1e9; if (d < b) { b = d; q = o; } } } if (q || x.pos) { pos = (q || x).pos; nm = q?.id === 'tunnel' ? 'Tunnel' : 'Landeplatz'; } }
    pointer(0, pos, nm, '#8fa76a'); const m = s.quest?.marker; pointer(1, m?.pos || (m?.x !== undefined ? m : null), m?.label || 'Auftrag', '#f3c36b');
    const b = s.boss; pointer(2, b?.pos && b.hp > 0 && !onScreen(b.pos) ? b.pos : null, 'Boss', '#e2482f');
  }
  const onScreen = p => { const q = project(p.x, 1, p.z); return q && q.vis && q.x > 0 && q.x < G.view.w && q.y > 0 && q.y < G.view.h; };

  // --- Karten ---
  const B = () => G.level?.bounds || G.level?.data?.bounds || { x0: -45, z0: -35, x1: 41, z1: 35 };
  function base(k) {                                            // Wände einmalig auf eine eigene Leinwand
    const b = B(), c = document.createElement('canvas'); c.width = (b.x1 - b.x0 + 8) * k; c.height = (b.z1 - b.z0 + 8) * k; const g = c.getContext('2d'); g.scale(k, k); g.translate(4 - b.x0, 4 - b.z0);
    const zones = G.level?.data?.zones || (Array.isArray(G.level?.zones) ? G.level.zones : []);
    for (const z of zones) for (const r of z.rects || []) { g.fillStyle = z.blocked ? '#0a0c0b' : z.indoor === false ? '#1c211d' : '#262c29'; g.fillRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }
    g.lineCap = 'round'; for (const s of G.level?.segments || []) { const door = s.length > 5 && s[5]; g.strokeStyle = door ? '#dd9a2e' : '#b3ac96'; g.lineWidth = door ? .9 : .45; g.beginPath(); g.moveTo(s[0], s[1]); g.lineTo(s[2], s[3]); g.stroke(); }
    return { c, k, b };
  }
  function drawMini(s) {
    if (!G.settings.minimap) { set(mini, 'hide', true); return; } set(mini, 'hide', false);
    if (mapFor !== G.level) { mapFor = G.level; mapBase = base(6); } const g = mini.getContext('2d'), p = s.player.pos, R = 17, k = 96 / R, m = mapBase;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 192, 192); g.save(); g.beginPath(); g.arc(96, 96, 95, 0, 7); g.clip();
    const X = x => 96 + (x - p.x) * k, Z = z => 96 + (z - p.z) * k, q = k / m.k; g.globalAlpha = .9; g.drawImage(m.c, X(m.b.x0 - 4), Z(m.b.z0 - 4), m.c.width * q, m.c.height * q); g.globalAlpha = 1;
    g.fillStyle = '#d2432c'; for (const e of s.enemies || []) if (e && !e.dead && e.pos && e.hp !== 0) { const x = X(e.pos.x), y = Z(e.pos.z); if (Math.hypot(x - 96, y - 96) < 92) { g.beginPath(); g.arc(x, y, e.boss ? 7 : 3.4, 0, 7); g.fill(); } }
    for (const o of s.loot?.items || []) if (o.kind === 'ammo') { const x = X(o.pos.x), y = Z(o.pos.z); if (Math.hypot(x - 96, y - 96) < 92) { g.fillStyle = '#f3c36b'; g.fillRect(x - 4, y - 3, 8, 6); } }
    for (const o of s.extraction?.points || []) if (o.pos) { g.fillStyle = '#8fa76a'; g.fillRect(X(o.pos.x) - 5, Z(o.pos.z) - 5, 10, 10); }
    g.translate(96, 96); g.rotate(Math.PI - (s.player.aimYaw ?? s.player.yaw ?? 0)); g.fillStyle = '#f4ecd4'; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.fill(); g.restore();
  }
  function drawBig(s) {
    const m = base(12), g = bigC.getContext('2d'), k = Math.min(bigC.width / m.c.width, bigC.height / m.c.height), ox = (bigC.width - m.c.width * k) / 2, oy = (bigC.height - m.c.height * k) / 2, K = 12 * k, X = x => ox + (x - m.b.x0 + 4) * K, Z = z => oy + (z - m.b.z0 + 4) * K;
    g.clearRect(0, 0, bigC.width, bigC.height); g.drawImage(m.c, ox, oy, m.c.width * k, m.c.height * k); g.font = '500 24px "Barlow Condensed"'; g.textAlign = 'center'; g.fillStyle = '#ddd5bf';
    for (const z of G.level?.data?.zones || (Array.isArray(G.level?.zones) ? G.level.zones : [])) if (!z.blocked && z.rects) { const r = z.rects[0]; g.fillText(z.name, X((r[0] + r[2]) / 2), Z((r[1] + r[3]) / 2)); }
    const dot = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); };
    for (const t of G.level?.stations || []) if (t.pos) dot(t.pos.x, t.pos.z, { perk: '#5aa7d6', pap: '#58c3d6', box: '#dd9a2e', power: '#f3c36b', wall: '#8d9388' }[t.type] || '#666d65', 7);
    for (const o of s.extraction?.points || []) if (o.pos) dot(o.pos.x, o.pos.z, '#8fa76a', 11); dot(s.player.pos.x, s.player.pos.z, '#fff', 10); const mk = s.quest?.marker, mp = mk?.pos || mk; if (mp?.x !== undefined) dot(mp.x, mp.z, '#f3c36b', 12);
  }

  const api = {
    el, message, project, on: () => on,
    show(v) {
      if (v === on) return; on = v; el.classList.toggle('off', !v); offs.forEach(f => f()); offs = [];
      if (v) { lastRound = null; bossKey = perkKey = valveKey = partKey = '\0'; mapFor = null; for (const k in EV) offs.push(G.events.on(k, EV[k])); set(big, 'hide', true); msgs.replaceChildren(); feed.replaceChildren(); }
    },
    flashRound: () => setRound(S()?.round ?? 0, true),
    update(dt) {
      const s = S(); if (!on || !s) return; const p = s.player; t10 = (t10 + 1) % 6;
      const d = G.input?.device || 'mouse'; if (d !== device) { device = d; pK._k = null; }
      if (s.round !== lastRound) { setRound(s.round, lastRound !== null); lastRound = s.round; }
      pts.set(s.points); if (gAcc && (gT -= dt) <= 0) { gain(gAcc); gAcc = 0; gT = .12; }
      vitals(p); weapon(p); prompt(s); bosses(s); powerups(s); extraction(s); pointers(s);
      if (t10 === 1) objective(s); if (t10 % 3 === 2) drawMini(s);
      if (t10 === 3) { const n = s.finds?.size || 0; set(bagN, 'text', 'Beute ' + num(s.loot?.value?.() || 0) + ' €' + (n ? ' · ' + n + ' neu' : '')); }
      if (device === 'mouse') { const m = G.input.mouse(); xh.style.transform = `translate(${m.x}px,${m.y}px)`; const g = Math.round(5 + (p.spread || 1) * 3.2); if (xh._g !== g) { xh._g = g; xh.style.setProperty('--g', g + 'px'); } }
      if (G.input?.pressed('map')) { set(big, 'hide', !big.hidden); if (!big.hidden) drawBig(s); }
      const sf = G.settings.showFps || s.sandbox; set(fps, 'hide', !sf); if (sf && t10 === 4) { const g = G.gfx?.stats || {}; set(fps, 'text', `${Math.round(g.fps || 0)} fps  ${(g.frameMs || 0).toFixed(1)} ms  ${g.drawCalls || 0} dc  ${Math.round((g.tris || 0) / 1000)}k  ×${(g.scale || 1).toFixed(2)}`); }
    },
  };
  return api;
}
