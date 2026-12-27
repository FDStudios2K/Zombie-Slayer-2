// Charakter-Anpassung. Bearbeitet G.save.data.character (cfg), Vorschau sofort in der 3D-Szene.
import { h, raw, euro, slider, segmented, toggle, armed } from './dom.js';
import { icon, badgeSvg } from './icons.js';
import { colorPicker } from './colorpicker.js';
import { patternTex } from '../render/charmat.js';
import CHAR_ASSETS from '../../data/assets/chars.js';
import { CHARACTERS, PLAYER_IDS, ZONES, SWATCHES, CAMOS, GEAR, GEAR_SLOTS, BADGES, POSES, CALLSIGNS, defaultCfg, sanitizeCfg, randomCfg } from '../../data/characters.js';

// Tarnmuster-Kachel für die Auswahl, aus derselben Mustertextur wie an der Figur
function camoCanvas(id, base, c2, c3, strength = 1) {
  const c = h('canvas', { width: 96, height: 48 }), g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 96, 48); if (id === 'none') return c;
  const src = patternTex(id).image.data, im = g.getImageData(0, 0, 96, 48), P = x => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)], A = P(c2), B = P(c3);
  for (let y = 0; y < 48; y++) for (let x = 0; x < 96; x++) { const s = (y * 2 * 256 + x * 2) * 4, o = (y * 96 + x) * 4, r = src[s] / 255 * strength, q = src[s + 1] / 255 * strength; for (let k = 0; k < 3; k++) { let v = im.data[o + k]; v += (A[k] - v) * r; v += (B[k] - v) * q; im.data[o + k] = v; } }
  g.putImageData(im, 0, 0); return c;
}
const CATS = [['person', 'Person', 'full'], ['farben', 'Farben', 'torso'], ['tarnung', 'Tarnung', 'full'], ['zustand', 'Zustand', 'full'], ['ausruestung', 'Anbauteile', 'full'], ['licht', 'Licht', 'full'], ['abzeichen', 'Abzeichen', 'arm'], ['pose', 'Pose', 'full'], ['outfits', 'Outfits', 'full']];

export function characterPage(U) {
  const { G } = U, D = () => G.save.data, S3 = U.scene; let cfg = D().character, cat = 'person', zoneId = 'top', slotId = 'head', trial = null;
  const isFree = (kind, o) => !o.price || !!D().unlocked[kind + ':' + o.id];
  const rail = h('div.rail', CATS.map(([id, t]) => h('button', { type: 'button', data: { c: id }, onclick: () => { cat = id; U.snd('click'); S3?.showLamp(id === 'licht'); body(); } }, t)));
  const nm = h('span.plate'), view = h('div.view', { 'aria-label': 'Figur, wischen zum Drehen' }, h('div.nmp', nm)), pbody = h('div.body.scroll'), foot = h('div.foot');
  const pan = h('div.pan.metal', pbody, foot), el = h('div.char', rail, view, pan); S3?.bindDrag(view);
  const focus = z => S3?.focus(z), show = () => { S3?.setCfg(trial || cfg); nm.textContent = cfg.callsign; };
  let saveT = 0; const save = () => { clearTimeout(saveT); saveT = setTimeout(() => G.save.commit(), 300); };
  const ch = () => { trial = null; show(); save(); };
  const grp = (t, sub, ...k) => h('div.grp', h('div.t', t, sub && h('small', sub)), ...k);

  // Auswahl-Kachel: frei -> setzen, gesperrt -> Vorschau und Kaufknopf
  function chip(kind, o, pic, selected, apply, preview) {
    // Anbauteil ohne 3D-Modell: nicht verkaufen, was man an der Figur nicht sieht
    if (kind === 'gear' && G.crowd && !CHAR_ASSETS.gear?.[o.id]) return h('button.chip', { type: 'button', disabled: true, title: o.name, style: 'opacity:.45' }, pic, h('span', o.name), h('span.pr', 'folgt'));
    const free = isFree(kind, o); return h('button.chip', { type: 'button', 'aria-pressed': String(selected), title: o.name, onclick: () => { if (free) { apply(); U.snd('equip'); ch(); body(true); } else { trial = preview(JSON.parse(JSON.stringify(cfg))); show(); U.snd('click'); offer(kind, o, apply); for (const c of pbody.querySelectorAll('.chip')) c.setAttribute('aria-pressed', 'false'); } } }, pic, h('span', o.name), !free && h('span.pr', euro(o.price)), !free && raw(icon('lock', 'lock')));
  }
  function offer(kind, o, apply) {
    foot.replaceChildren(h('button.btn', { type: 'button', onclick: () => { trial = null; show(); footer(); body(true); } }, 'Zurück'), h('button.btn.pri', { type: 'button', style: 'flex:1', disabled: D().euro < o.price, onclick: () => { if (!U.pay(o.price)) return; D().unlocked[kind + ':' + o.id] = true; apply(); ch(); U.toast(o.name + ' freigeschaltet'); footer(); body(true); } }, `${o.name} kaufen · ${euro(o.price)}`));
  }
  function footer() {
    foot.replaceChildren(h('button.btn.sm', { type: 'button', style: 'flex:1', onclick: () => { const c = cfg.char; Object.assign(cfg, randomCfg(c, isFree), { callsign: cfg.callsign }); U.snd('click'); ch(); body(true); } }, raw(icon('dice')), 'Zufall'), armed(h('button.btn.sm', { type: 'button', style: 'flex:1' }, 'Zurücksetzen'), 'Wirklich?', () => { Object.assign(cfg, defaultCfg(cfg.char), { callsign: cfg.callsign }); ch(); body(true); }));
  }
  const V = {
    person() {
      focus('full'); const inp = h('input', { type: 'text', maxLength: 14, value: cfg.callsign, 'aria-label': 'Rufname', autocomplete: 'off', spellcheck: false, onchange: () => { cfg.callsign = sanitizeCfg({ ...cfg, callsign: inp.value }).callsign.toUpperCase(); inp.value = cfg.callsign; ch(); }, onkeydown: e => { if (e.key === 'Enter') inp.blur(); } });
      return [grp('Figur', '', segmented(PLAYER_IDS.map(i => [i, `${CHARACTERS[i].name} (${CHARACTERS[i].sex})`]), cfg.char, v => { const old = CHARACTERS[cfg.char].name.toUpperCase(); cfg.char = v; if (cfg.callsign === old) cfg.callsign = CHARACTERS[v].name.toUpperCase(); U.snd('equip'); ch(); body(true); }, 'Figur'), h('p.sub', { style: 'color:var(--dim);font-size:.92rem' }, CHARACTERS[cfg.char].role + '. ' + CHARACTERS[cfg.char].bio)),
        grp('Rufname', '', h('div.foot', inp, h('button.btn.sm.sq', { type: 'button', style: 'min-height:2.3rem;width:2.4rem', 'aria-label': 'Zufälliger Rufname', onclick: () => { cfg.callsign = inp.value = CALLSIGNS[Math.floor(Math.random() * CALLSIGNS.length)]; ch(); } }, raw(icon('dice'))))),
        grp('Körperbau', '', slider({ label: 'Größe', min: .94, max: 1.06, step: .005, mid: 1, value: cfg.body.height, fmt: v => (CHARACTERS[cfg.char].height * v).toFixed(2).replace('.', ',') + ' m', on: v => { cfg.body.height = v; ch(); } }), slider({ label: 'Statur', min: -1, max: 1, step: .05, mid: 0, value: cfg.body.build, fmt: v => Math.abs(v) < .03 ? 'Normal' : v < 0 ? 'Schmal ' + Math.round(-v * 100) : 'Kräftig ' + Math.round(v * 100), on: v => { cfg.body.build = v; ch(); } }))];
    },
    farben() {
      const z = ZONES.find(x => x.id === zoneId); focus(z.focus);
      return [grp('Zone', '', h('div.chips', ZONES.map(x => h('button.chip', { type: 'button', style: 'min-height:2.4rem', 'aria-pressed': String(x.id === zoneId), onclick: () => { zoneId = x.id; U.snd('click'); body(true); } }, x.name, h('i', { style: `display:block;width:80%;height:.35rem;background:${cfg.zones[x.id] || CHARACTERS[cfg.char].zones[x.id]};box-shadow:0 0 0 1px #000` }))))),
        grp(z.name, '', colorPicker({ value: cfg.zones[zoneId], original: true, swatches: SWATCHES[zoneId === 'hair' ? 'hair' : zoneId === 'skin' ? 'skin' : 'cloth'], on: c => { cfg.zones[zoneId] = c; ch(); }, done: () => { } })),
        z.camo && h('button.btn.sm', { type: 'button', onclick: () => { for (const x of ZONES) if (x.camo) cfg.zones[x.id] = cfg.zones[zoneId]; ch(); body(true); U.toast('Farbe auf die ganze Kleidung übertragen'); } }, 'Auf ganze Kleidung übertragen')];
    },
    tarnung() {
      focus('full'); const m = cfg.camo, base = cfg.zones.top || CHARACTERS[cfg.char].zones.top; let which = 'c2'; const pk = colorPicker({ value: m.c2, swatches: SWATCHES.cloth, on: c => { m[which] = c || m[which]; ch(); }, done: () => { } });
      return [grp('Muster', '', h('div.chips', CAMOS.map(c => chip('camo', c, camoCanvas(c.id, base, m.pattern === c.id ? m.c2 : c.cols[0], m.pattern === c.id ? m.c3 : c.cols[1], .9), m.pattern === c.id, () => { m.pattern = c.id; [m.c2, m.c3] = c.cols; }, q => { q.camo.pattern = c.id; [q.camo.c2, q.camo.c3] = c.cols; return q; })))),
        m.pattern !== 'none' && grp('Auf', '', h('div.chips', ZONES.filter(z => z.camo).map(z => h('button.chip', { type: 'button', style: 'min-height:2.1rem', 'aria-pressed': String(m.on[z.id]), onclick: e => { m.on[z.id] = !m.on[z.id]; e.currentTarget.setAttribute('aria-pressed', String(m.on[z.id])); ch(); } }, z.name)))),
        m.pattern !== 'none' && grp('Einstellung', '', slider({ label: 'Deckkraft', value: m.strength, on: v => { m.strength = v; ch(); } }), slider({ label: 'Mustergröße', min: .5, max: 2, step: .05, mid: 1, value: m.scale, on: v => { m.scale = v; ch(); } })),
        m.pattern !== 'none' && grp('Musterfarben', '', segmented([['c2', 'Flecken'], ['c3', 'Schatten']], which, v => { which = v; pk.set(m[v]); }, 'Musterfarbe'), pk)];
    },
    zustand() { focus('full'); const s = (k, t, sub) => slider({ label: t, value: cfg[k], on: v => { cfg[k] = v; ch(); } }); return [grp('Spuren des Einsatzes', '', s('dirt', 'Verschmutzung'), s('wear', 'Abnutzung'), s('blood', 'Blut')), h('div.chips', [['Frisch', 0, 0, 0], ['Dienst', .3, .3, 0], ['Front', .6, .55, .3], ['Überlebt', .9, .9, .85]].map(([t, a, b, c]) => h('button.chip', { type: 'button', style: 'min-height:2.4rem', onclick: () => { cfg.dirt = a; cfg.wear = b; cfg.blood = c; ch(); body(true); } }, t)))]; },
    ausruestung() {
      const s = GEAR_SLOTS.find(x => x.id === slotId); focus(s.focus); const l = GEAR.filter(g => g.slot === slotId);
      return [grp('Platz', '', h('div.chips', { style: 'grid-template-columns:repeat(4,1fr)' }, GEAR_SLOTS.map(x => h('button.chip', { type: 'button', style: 'min-height:2.2rem', 'aria-pressed': String(x.id === slotId), onclick: () => { slotId = x.id; trial = null; show(); footer(); U.snd('click'); body(true); } }, x.name, cfg.gear[x.id] && h('span.lamp.on'))))),
        grp(s.name, 'nur Aussehen', h('div.chips', h('button.chip', { type: 'button', 'aria-pressed': String(!cfg.gear[slotId]), onclick: () => { cfg.gear[slotId] = null; ch(); footer(); body(true); } }, raw(icon('close')), 'Nichts'), l.map(g => chip('gear', g, raw(gearIcon(g)), cfg.gear[slotId] === g.id, () => { cfg.gear[slotId] = g.id; }, q => { q.gear[slotId] = g.id; return q; }))))];
    },
    licht() { focus('full'); S3?.focus('lamp'); return [grp('Taschenlampe', '', colorPicker({ value: cfg.lamp, swatches: SWATCHES.light, on: c => { cfg.lamp = c || cfg.lamp; ch(); }, done: () => { } })), grp('Laser', '', colorPicker({ value: cfg.laser, swatches: SWATCHES.laser, on: c => { cfg.laser = c || cfg.laser; ch(); }, done: () => { } }))]; },
    abzeichen() { focus('arm'); return [grp('Ärmelabzeichen', '', h('div.chips', BADGES.map(b => chip('badge', b, raw(b.id === 'keins' ? icon('close') : badgeSvg({ id: b.id, color: cfg.badge.color })), cfg.badge.id === b.id, () => { cfg.badge.id = b.id; }, q => { q.badge.id = b.id; return q; })))), grp('Garnfarbe', '', colorPicker({ value: cfg.badge.color, swatches: ['#c9b98a', '#d0cdc4', '#8f2f26', '#b98a2e', '#6f7f66', '#5f91b4', '#1b1d1e'], on: c => { cfg.badge.color = c || cfg.badge.color; ch(); for (const p of pbody.querySelectorAll('.bdg path')) p.setAttribute('fill', cfg.badge.color); }, done: () => { } }))]; },
    pose() { focus('full'); return [grp('Haltung im Menü und nach der Extraktion', '', h('div.chips', { style: 'grid-template-columns:1fr 1fr' }, POSES.filter(p => cfg.pose === p.id || (U.scene?.hasPose?.(p.id) ?? true)).map(p => chip('pose', p, null, cfg.pose === p.id, () => { cfg.pose = p.id; }, q => { q.pose = p.id; return q; }))))]; },
    outfits() {
      focus('full'); const O = D().outfits;
      return [grp('Gespeicherte Outfits', '6 Plätze', ...O.map((o, i) => h('div.row', { style: `--rc:${o ? o.zones.top || CHARACTERS[o.char].zones.top : '#29312d'}` }, h('div', { style: 'flex:1;min-width:0' }, h('b', o ? `${i + 1}. ${o.callsign}` : `${i + 1}. Leer`), h('small', o ? CHARACTERS[o.char].name + (o.camo.pattern !== 'none' ? ' · ' + CAMOS.find(c => c.id === o.camo.pattern).name : '') : 'Aktuelles Aussehen sichern')),
        o && h('button.btn.sm', { type: 'button', onclick: () => { D().character = cfg = sanitizeCfg(JSON.parse(JSON.stringify(o))); U.snd('equip'); ch(); body(true); } }, 'Anziehen'), o ? armed(h('button.btn.sm', { type: 'button' }, 'Ersetzen'), 'Sicher?', () => { O[i] = JSON.parse(JSON.stringify(cfg)); save(); body(true); }) : h('button.btn.sm.pri', { type: 'button', onclick: () => { O[i] = JSON.parse(JSON.stringify(cfg)); save(); U.toast('Outfit gesichert'); body(true); } }, 'Sichern'))))];
    },
  };
  function body(keep) {
    const st = pbody.scrollTop; if (!keep) { trial = null; show(); footer(); } for (const b of rail.children) b.setAttribute('aria-current', String(b.dataset.c === cat)); pbody.replaceChildren(...V[cat]().filter(Boolean)); pbody.scrollTop = keep ? st : 0;
  }
  return { el, draw() { cfg = D().character; body(); }, frame: -.06, set(c, sub) { cat = c; if (sub) c === 'farben' ? zoneId = sub : slotId = sub; body(); }, dispose() { trial = null; S3?.showLamp(false); S3?.setCfg(cfg); G.save.commit(); S3?.focus('full'); } };
}

// Kleine Zeichnungen der Ansteckteile
const P = {
  muetze: 'M8 30c0-14 6-20 16-20s16 6 16 20zM6 30h36v7H6z', barett: 'M6 28c0-10 8-16 20-14 12 1 18 6 15 12-3 5-9 2-14 2zM10 28h26v5H10z', kapuze: 'M24 6c12 0 17 10 16 24l-6 12H14L8 30C7 16 12 6 24 6zM24 14c-7 0-9 7-8 16l4 8h8l4-8c1-9-1-16-8-16z',
  helm_schutz: 'M8 29c0-12 6-18 16-18s16 6 16 18zM4 29h40v4H4zM21 11h6v18', helm_stahl: 'M8 28C8 14 15 9 24 9s16 5 16 19l5 6H3z', helm_kevlar: 'M7 27C6 13 14 7 25 7s17 8 16 18l-6 3v9h-6l-2-8H15zM21 11h8v5h-8z',
  tuch: 'M9 14h30l-3 14-12 12-12-12zM9 14l15 8 15-8', atemmaske: 'M14 14h20l4 10-6 14H16l-6-14zM19 24h10v8H19zM10 18l-6-3M38 18l6-3', gasmaske: 'M10 20C10 10 16 5 24 5s14 5 14 15c0 9-4 14-8 17H18c-4-3-8-8-8-17zM17.500 14a5 5 0 1 0 .1 0zM30.500 14a5 5 0 1 0 .1 0zM19 30h10v12H19z',
  brille: 'M5 18h38v6c0 5-4 8-9 8s-8-3-10-7c-2 4-5 7-10 7s-9-3-9-8z', schutzbrille: 'M6 15h36v17H29l-5-5-5 5H6zM2 20h4v6H2zM42 20h4v6h-4z', nachtsicht: 'M12 10h24v8H12zM13 18h9v18h-9zM26 18h9v18h-9zM15 36h5v4h-5zM28 36h5v4h-5z',
  ruck_klein: 'M12 16c0-7 5-9 12-9s12 2 12 9v25H12zM16 28h16v13H16zM12 20h24', ruck_sturm: 'M10 15c0-7 6-10 14-10s14 3 14 10v28H10zM15 27h18v16H15zM10 20h28M5 25h5v14H5zM38 25h5v14h-5z', flaschen: 'M13 13c0-5 9-5 9 0v29h-9zM26 13c0-5 9-5 9 0v29h-9zM17 5h14M11 22h26M11 32h26', ruck_funk: 'M12 16h24v27H12zM16 21h16v9H16zM32 16V3M18 36h4M26 36h4',
  schulter_kevlar: 'M8 30c0-14 8-20 18-20 8 0 14 5 14 12-8 1-13 5-16 14-6 1-12-1-16-6z', schulter_stahl: 'M7 26c2-11 9-16 18-16 9 0 15 4 16 11l-14 4-5 11H9zM10 31l13-2M14 15l24 3', knie_schoner: 'M13 8h22l3 14-4 18H14l-4-18zM18 15h12v14H18z', knie_stahl: 'M15 4h18l2 20-3 20H16l-3-20zM17 20h14v9H17zM18 9h12M19 39h10',
  dosimeter: 'M20 6h8v34h-8zM28 10h5v14M22 12h4v14h-4z', guertel_patronen: 'M3 20h42v8H3zM8 15h4v18H8zM16 15h4v18h-4zM24 15h4v18h-4zM32 15h4v18h-4zM40 15h3v18h-3z', funk: 'M15 14h18v29H15zM19 19h10v7H19zM18 14V3M19 31h3M26 31h3M19 36h3M26 36h3',
};
export const gearIcon = g => `<svg class="ic" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path class="f" fill-rule="evenodd" d="${P[g.id] || P.muetze}"/><path d="${P[g.id] || P.muetze}"/></svg>`;
