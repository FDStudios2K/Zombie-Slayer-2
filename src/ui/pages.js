// Menüseiten: Einsatz, Werkbank, Händler, Statistik, Einstellungen
import { VERSION } from '../../data/config.js';
import { h, raw, num, euro, clock, clamp, blood, slider, toggle, segmented, armed } from './dom.js';
import { icon, itemPic } from './icons.js';
import { itemEl, statTable, subLine } from './stash.js';
import { defOf, allDefs, effective, itemName, rarityOf, upgradesOf, gearScore, threatOf, SLOT_NAME, SKILLS, KIND, slotsFor } from './catalog.js';
import { upgradeCost, SKILL_SHOP, skillCost, TRADERS, stockFor } from '../../data/shop.js';
import { ROUNDS } from '../../data/rounds.js';
import { ENEMIES } from '../../data/enemies.js';
import { BOSSES, BOSS_ORDER, BOSS_RULES } from '../../data/bosses.js';
import { ACTIONS, keyName, padName } from '../core/settings.js';
import { makeInst, SLOTS } from '../core/save.js';
import * as grid from './grid.js';

const pips = (n, max) => h('div.pips', Array.from({ length: max }, (_, i) => h('i' + (i < n ? '.on' : ''))));
const f2 = v => v.toFixed(2).replace('.', ',');

// ---------- Rundinstrument ----------
function gauge() {
  const P = (a, r) => [60 + Math.sin(a) * r, 62 - Math.cos(a) * r].map(v => v.toFixed(1)).join(' '), A = 1.95; let tk = '', lab = '';
  for (let i = 0; i <= 20; i++) { const a = -A + i / 20 * 2 * A, big = i % 5 === 0; tk += `<path d="M${P(a, 47)}L${P(a, big ? 38 : 42)}" stroke-width="${big ? 1.8 : .9}"/>`; if (big) lab += `<text x="${(60 + Math.sin(a) * 30).toFixed(1)}" y="${(65 - Math.cos(a) * 30).toFixed(1)}">${['1', '1,5', '2', '2,5', '3'][i / 5]}</text>`; }
  const e = h('div', raw(`<svg viewBox="0 0 120 112" role="img" aria-label="Bedrohung"><defs><radialGradient id="gg" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#e9e1c8"/><stop offset=".8" stop-color="#c4ba98"/><stop offset="1" stop-color="#8f8769"/></radialGradient><linearGradient id="gb" x2="0" y2="1"><stop stop-color="#565f59"/><stop offset="1" stop-color="#121514"/></linearGradient></defs><circle cx="60" cy="58" r="55" fill="url(#gb)"/><circle cx="60" cy="58" r="50" fill="#070808"/><circle cx="60" cy="58" r="48.500" fill="url(#gg)"/><path d="M${P(.98, 44.5)}A44.500 44.500 0 0 1 ${P(A, 44.5)}" fill="none" stroke="#a8301f" stroke-width="5"/><g stroke="#23211a" fill="none">${tk}</g><g font-family="Barlow Condensed" font-weight="600" font-size="9.500" text-anchor="middle" fill="#23211a">${lab}<text x="60" y="88" font-size="8">Bedrohung</text></g><g class="nd"><path d="M58.600 66 60 20l1.400 46z" fill="#8c1a12"/></g><circle cx="60" cy="62" r="5" fill="#1a1c1a"/><circle cx="58.500" cy="60.500" r="1.400" fill="#8d9388"/><path d="M20 38A46 46 0 0 1 82 17C60 22 36 32 24 56Z" fill="#fff" opacity=".10"/></svg>`));
  e.set = v => { e.querySelector('.nd').style.transform = `rotate(${(-A + clamp((v - 1) / 2, 0, 1.02) * 2 * A) * 57.296}deg)`; }; return e;
}

export function homePage(U) {
  const { G } = U, D = () => G.save.data; let round = D().nextRound;
  const g = gauge(), rb = h('div'), rt = h('b'), rs = h('span'), gt = h('b'), gp = h('p'), foe = h('div.foe'), kit = h('div.kit'); let busy = false;
  const minus = h('button.btn.sm.sq', { type: 'button', 'aria-label': 'Frühere Startrunde', onclick: () => { round = Math.max(1, round - 1); U.snd('click'); draw(); } }, raw(icon('minus'))), plus = h('button.btn.sm.sq', { type: 'button', 'aria-label': 'Spätere Startrunde', onclick: () => { round = Math.min(D().nextRound, round + 1); U.snd('click'); draw(); } }, raw(icon('plus')));
  const go = h('button.btn.pri', { type: 'button', data: { t: 'start' }, onclick: async () => { if (busy) return; busy = true; go.disabled = true; U.snd('start'); await U.start({ startRound: round }); busy = false; go.disabled = false; } }, 'Einsatz starten');
  const el = h('div.home', h('div.l', h('div.logo-w', h('div.logo', 'Zombie', h('br'), 'Slayer'), blood(2)), h('div.start', h('div.rnd', rb, h('div.tx', rt, rs), h('div', { style: 'display:flex;gap:.3rem' }, minus, plus)), go, h('div', { style: 'display:flex;gap:.4rem' }, h('button.btn.sm', { type: 'button', style: 'flex:1', onclick: () => U.start({ startRound: round, sandbox: true }) }, raw(icon('sandbox')), 'Sandbox'), h('button.btn.sm', { type: 'button', style: 'flex:1', onclick: () => U.go('figur') }, raw(icon('figur')), 'Anpassen')), h('small.ver', 'Version ' + VERSION))),
    h('div', { style: 'touch-action:none;cursor:grab' }), h('div.r', foe, kit, h('div.gauge.metal', g, h('div', gt, gp))));
  U.scene?.bindDrag(el.children[1]);
  function draw() {
    const d = D(), L = d.loadout, s = gearScore(L), th = threatOf(s); round = Math.min(round, d.nextRound); rb.replaceChildren(blood(round)); rt.textContent = 'Startrunde'; rs.textContent = round < d.nextRound ? `Freigespielt bis ${d.nextRound}` : round === 1 ? 'Erster Einsatz' : 'Höchste freie Runde'; minus.disabled = round <= 1; plus.disabled = round >= d.nextRound;
    g.set(th); gt.textContent = '×' + f2(th); const hp = Math.round((round <= 9 ? 150 + 100 * (round - 1) : 950 * Math.pow(1.1, round - 9)) * th); gp.textContent = `Zombies haben rund ${num(hp)} Leben. Bessere Ausrüstung macht sie zäher.`;
    const boss = Math.ceil(round / BOSS_RULES.every) * BOSS_RULES.every, bd = BOSSES[BOSS_ORDER[(boss / BOSS_RULES.every - 1) % BOSS_ORDER.length]], mu = round + 3 >= ROUNDS.mutants.from;
    const sp = Object.values(ENEMIES).filter(e => e.family === 'zombie' && e.spawn?.from <= round + 3 && e.spawn.from > 1).sort((a, b) => b.spawn.from - a.spawn.from).slice(0, 1).map(e => h('span', e.name));
    foe.replaceChildren(h('span.hot', `Runde ${boss}: ${bd?.name || 'Boss'}`), ...(mu ? [h('span.hot', 'Mutanten')] : sp));
    const cell = (k, w) => { const i = L[k]; return h('button' + (w ? '.w' : ''), { type: 'button', title: i ? itemName(i) : SLOT_NAME[k], style: i ? `--rc:${rarityOf(defOf(i.id)).color}` : '', onclick: () => U.go('lager', i?.uid) }, w && h('span.nm', i ? itemName(i) : 'Leer', h('small', SLOT_NAME[k])), i ? raw(itemPic(defOf(i.id))) : !w && h('small', { style: 'color:var(--faint);font-size:.75rem' }, SLOT_NAME[k]), i && i.n > 1 && h('span.n', i.n)); };
    kit.replaceChildren(cell('primary', 1), cell('secondary', 1), cell('vest'), cell('helmet'), cell('backpack'), cell('belt1'), cell('belt2'), cell('talisman'));
  }
  return { el, draw, frame: .005 };
}

export function workshopPage(U, arg) {
  const { G } = U, D = () => G.save.data; let tab = 'waffen', sel = arg || null; const list = h('div.list.scroll'), main = h('div.scroll'), seg = segmented([['waffen', 'Ausrüstung'], ['skills', 'Fähigkeiten']], tab, v => { tab = v; U.snd('click'); draw(); }, 'Bereich');
  const el = h('div.cols', h('div', { style: 'display:flex;flex-direction:column;gap:.45rem' }, seg, list), main); list.style.flex = '1';
  const all = () => [...SLOTS.map(s => D().loadout[s]).filter(Boolean), ...D().stash.items].filter(i => Object.keys(upgradesOf(defOf(i.id))).length);
  function draw() {
    if (tab === 'skills') {
      list.replaceChildren(h('p', { style: 'color:var(--dim);padding:.4rem' }, 'Fähigkeiten gelten dauerhaft, auch nach dem Tod. Sie machen die Gegner nicht härter.'));
      main.replaceChildren(h('div.skills', Object.entries(SKILLS).map(([id, s]) => { const l = D().skills[id] || 0, sh = SKILL_SHOP[id], full = l >= s.max, c = skillCost(id, l); return h('div.upc.metal', h('h3', h('span', { style: 'display:flex;gap:.4rem;align-items:center' }, raw(icon(sh.icon)), s.name), pips(l, s.max)), h('p', sh.text + ' ' + sh.unit + ' je Stufe.'), h('button.btn.sm' + (full ? '' : '.amb'), { type: 'button', disabled: full || D().euro < c, data: { skill: id }, onclick: () => { if (!U.pay(c)) return; D().skills[id] = l + 1; G.save.commit(); U.snd('upgrade'); draw(); } }, full ? 'Ausgebaut' : `Stufe ${l + 1} · ${euro(c)}`)); }))); return;
    }
    const l = all(); let cur = l.find(i => i.uid === sel) || l[0]; sel = cur?.uid;
    list.replaceChildren(...l.map(i => { const d = defOf(i.id), worn = SLOTS.find(s => D().loadout[s] === i); return h('button.row', { type: 'button', style: `--rc:${rarityOf(d).color}`, 'aria-pressed': String(i === cur), onclick: () => { sel = i.uid; U.snd('click'); draw(); } }, h('span.pc', raw(itemPic(d))), h('span', { style: 'min-width:0' }, h('b', itemName(i)), h('small', worn ? SLOT_NAME[worn] : 'Lager'))); }));
    if (!cur) { main.replaceChildren(h('p', { style: 'color:var(--dim);padding:1rem' }, 'Nichts zum Ausbauen vorhanden. Kaufe zuerst eine Waffe oder Weste beim Händler.')); return; }
    const d = defOf(cur.id), up = upgradesOf(d);
    const cards = Object.entries(up).map(([id, u]) => {
      const lv = cur.up?.[id] || 0, full = lv >= u.max, c = upgradeCost(id, lv, d), next = { ...cur, up: { ...cur.up, [id]: lv + 1 } }; const eff = [];
      const a = effective(cur), b = effective(next), T = [['dmg', 'Schaden', 0], ['range', 'Reichweite', 1, ' m'], ['mag', 'Magazin', 0], ['reserve', 'Reserve', 0], ['spread', 'Streuung', 1, '°'], ['head', 'Kopftreffer ×', 2], ['recoil', 'Rückstoß', 2], ['reload', 'Nachladen', 2, ' s'], ['armor', 'Rüstung', 0], ['move', 'Tempo ×', 2], ['hazard', 'Strahlung ×', 2], ['slots', 'Plätze', 0]];
      for (const [k, n, p, s = ''] of T) if (a[k] !== undefined || b[k] !== undefined) { const x = a[k] ?? 1, y = b[k] ?? 1; if (Math.abs(x - y) > 1e-4) eff.push(`${n} ${x.toFixed(p).replace('.', ',')} → ${y.toFixed(p).replace('.', ',')}${s}`); }
      const poor = D().euro < c.euro || D().parts < c.parts;
      return h('div.upc.metal', h('h3', u.name, pips(lv, u.max)), h('p', full ? 'Höchste Stufe erreicht.' : eff.join(', ') || 'Verbessert das Bauteil.'), h('button.btn.sm' + (full || poor ? '' : '.amb'), { type: 'button', disabled: full || poor, data: { up: id }, onclick: () => { if (D().parts < c.parts || !U.pay(c.euro)) return; D().parts -= c.parts; (cur.up ||= {})[id] = lv + 1; G.save.commit(); U.purse(); U.snd('upgrade'); draw(); } }, full ? 'Ausgebaut' : h('span', `${euro(c.euro)} · ${c.parts} Teile`)));
    });
    main.replaceChildren(h('div', { style: 'display:grid;gap:.5rem;grid-template-columns:minmax(13rem,1fr) 1.6fr;align-items:start' }, h('div.det.metal', h('div', h('h2', itemName(cur)), subLine(d)), h('div.pic', { style: 'color:#cfcab8' }, raw(itemPic(d))), statTable(cur)), h('div.up-g', { style: 'grid-template-columns:repeat(auto-fit,minmax(11rem,1fr))' }, cards)));
  }
  return { el, draw, frame: 0 };
}

export function traderPage(U) {
  const { G } = U, D = () => G.save.data; let tr = TRADERS[0], sel = null; const list = h('div.list'), shelf = h('div.shopg.scroll'), det = h('div.det.metal'), el = h('div.shop3', list, shelf, det);
  const buy = o => { const d = defOf(o.id); if (o.lock) return; const inst = makeInst(o.id); if (d.kind === 'backpack' || d.stack > 1) inst.n = 1; const st = D().stash; if (D().euro < o.price) return U.pay(o.price); const spot = grid.autoPlace(st, inst); if (!spot) return U.toast('Kein Platz im Lager', 'bad'); U.pay(o.price); U.toast(d.name + ' gekauft, liegt im Lager'); draw(); };
  function draw() {
    const best = Math.max(D().stats.bestRound, D().nextRound - 1), stock = stockFor(tr, allDefs(), best, D().shopSeed), own = id => [...D().stash.items, ...SLOTS.map(s => D().loadout[s]).filter(Boolean)].filter(i => i.id === id).reduce((a, i) => a + (i.n || 1), 0);
    list.replaceChildren(...TRADERS.map(t => h('button.row', { type: 'button', 'aria-pressed': String(t === tr), onclick: () => { tr = t; sel = null; U.snd('click'); draw(); } }, h('span', h('b', t.name), h('small', t.who)))), h('p', { style: 'color:var(--dim);font-size:.92rem;padding:.4rem .2rem' }, `„${tr.line}“`));
    if (!sel || !stock.some(o => o.id === sel)) sel = stock.find(o => !o.lock)?.id;
    shelf.replaceChildren(...stock.map(o => { const d = defOf(o.id), n = own(o.id); return h('button.card' + (o.lock ? '.lock' : ''), { type: 'button', style: `--rc:${rarityOf(d).color}`, 'aria-pressed': String(o.id === sel), data: { id: o.id }, onclick: () => { sel = o.id; U.snd('click'); draw(); } }, h('b', d.name), h('span.pc', raw(itemPic(d))), h('span.pr', o.lock ? h('span.no', 'Ab Runde ' + o.lock) : h('span' + (D().euro < o.price ? '.no' : ''), euro(o.price)), n > 0 && h('span.own', 'Besitz ' + n)), o.deal && h('span.deal', 'Angebot')); }));
    const o = stock.find(x => x.id === sel); if (!o) { det.replaceChildren(); return; } const d = defOf(o.id), cmp = slotsFor(d).map(s => D().loadout[s]).find(Boolean), poor = D().euro < o.price;
    det.replaceChildren(h('div', h('h2', d.name), subLine(d)), h('div.pic', { style: 'color:#cfcab8' }, raw(itemPic(d))), h('div.body.scroll', d.kind !== 'weapon' && h('p.sub', d.desc), statTable({ id: d.id }, cmp), cmp && h('p.sub', { style: 'font-size:.82rem' }, 'Vergleich mit ' + itemName(cmp))), h('button.btn.pri', { type: 'button', data: { t: 'buy' }, disabled: !!o.lock || poor, onclick: () => buy(o) }, o.lock ? 'Ab Runde ' + o.lock : poor ? `Es fehlen ${euro(o.price - D().euro)}` : 'Kaufen · ' + euro(o.price)));
  }
  return { el, draw, frame: 0 };
}

export function statsPage(U) {
  const el = h('div.scroll', { style: 'height:100%' }), D = () => U.G.save.data;
  return { el, frame: 0, draw() {
    const s = D().stats, t = s.playTime, f = (v, n) => h('div.fact.metal', h('b', v), h('span', n));
    el.replaceChildren(h('div', { style: 'display:grid;gap:.8rem;max-width:66rem;margin:0 auto' }, h('div', { style: 'display:flex;gap:1rem;align-items:flex-end' }, blood(s.bestRound), h('div', { style: 'padding-bottom:.5rem' }, h('b', { style: 'font:600 1.3rem/1.1 var(--fc)' }, 'Beste Runde'), h('div', { style: 'color:var(--dim)' }, s.runs ? `${s.extractions} von ${s.runs} Einsätzen überlebt` : 'Noch kein Einsatz'))),
      h('div.facts', f(num(s.kills), 'Getötete Gegner'), f(num(s.headshots), 'Kopftreffer'), f(num(s.bosses), 'Bosse besiegt'), f(num(s.deaths), 'Gefallen'), f(euro(s.euroTotal), 'Verdient'), f(t >= 3600 ? Math.floor(t / 3600) + ' h ' + Math.floor(t % 3600 / 60) + ' min' : Math.round(t / 60) + ' min', 'Im Einsatz')),
      h('table.tbl', h('thead', h('tr', ['Letzte Einsätze', 'Runde', 'Gegner', 'Zeit', 'Euro'].map(x => h('th', x)))), h('tbody', s.history.length ? s.history.map(r => h('tr', h('td', { style: `color:${r.result === 'extracted' ? 'var(--green)' : 'var(--red2)'}` }, r.result === 'extracted' ? 'Extrahiert' : 'Gefallen'), h('td', r.round), h('td', num(r.kills)), h('td', clock(r.time)), h('td', num(r.euro)))) : h('tr', h('td', { colSpan: 5, style: 'color:var(--dim)' }, 'Hier erscheinen deine letzten zehn Einsätze.'))))));
  } };
}

export function settingsPage(U, inGame) {
  const { G } = U, S = G.settings; let cat = 'grafik'; const body = h('div.body.metal.scroll'), cats = [['grafik', 'Grafik'], ['ton', 'Ton'], ['steuerung', 'Steuerung'], ['tasten', 'Tasten'], ['spiel', 'Spiel'], !inGame && ['daten', 'Spielstand'], !inGame && ['credits', 'Mitwirkende']].filter(Boolean);
  const nav = h('div.cat', cats.map(([k, t]) => h('button', { type: 'button', data: { c: k }, onclick: () => { cat = k; U.snd('click'); draw(); } }, t))), el = h('div.sett', nav, body);
  const fld = (t, c, sub) => h('div.fld', h('span', t), c, sub && h('small', sub)), sl = (k, label, o = {}) => slider({ label, value: S[k], on: v => S.set(k, v), ...o }), tg = (k, t, hint) => toggle(t, S[k], v => S.set(k, v), hint);
  const V = {
    grafik: () => [fld('Qualität', segmented([['low', 'Niedrig'], ['mid', 'Mittel'], ['high', 'Hoch'], ['ultra', 'Ultra'], ['auto', 'Automatisch']], S.quality, v => { S.set('quality', v); G.gfx?.setQuality?.(v); draw(); }, 'Qualität'), { low: 'Nur die Taschenlampe wirft Schatten, einfache Pfützen, wenig Partikel. Für ältere Handys.', mid: 'Weiche Schatten, Lichtspiegel in Pfützen, Umgebungsverdeckung. Für neuere Handys und Tablets.', high: 'Echte Spiegelungen, dichter Nebel, viele Partikel. Für PC.', ultra: 'Alles an: volle Texturschärfe, Bodenrelief, höchste Schatten, Spiegelungen und Nebel. Für PC mit eigener Grafikkarte.', auto: 'Misst das Gerät und wählt die passende Stufe.' + (G.quality?.name ? ' Zurzeit: ' + G.quality.name + '.' : '') }[S.quality]), G.full?.can && toggle('Vollbild', G.full.on, v => G.full.set(v), 'Taste F11 oder Alt + Eingabe'), tg('dynamicRes', 'Dynamische Auflösung', 'Hält die Bildrate, indem die Auflösung kurz sinkt'), sl('brightness', 'Helligkeit', { min: .6, max: 1.6, mid: 1, on: v => { S.set('brightness', v); G.gfx?.setBrightness?.(v); } }), sl('blood', 'Blutmenge', { max: 2, step: .1, mid: 1, fmt: v => v < .05 ? 'Aus' : Math.round(v * 100) + ' %' }), tg('gore', 'Zerstückelung'), sl('shake', 'Kamerawackeln', { max: 1.5, step: .05 }), tg('showFps', 'Bildrate anzeigen')],
    ton: () => [['volMaster', 'Gesamt', 'master'], ['volSfx', 'Effekte', 'sfx'], ['volAmb', 'Umgebung', 'amb'], ['volMusic', 'Musik', 'music'], ['volUi', 'Bedienung', 'ui']].map(([k, t, b]) => slider({ label: t, value: S[k], on: v => { S.set(k, v); G.audio?.setBus?.(b, v); }, done: () => U.snd('click') })),
    steuerung: () => [sl('aimAssist', 'Zielhilfe (Touch und Gamepad)'), tg('autoFire', 'Automatisch schießen beim Zielen', 'Rechter Stick schießt ab einer gewissen Auslenkung'), sl('fireThreshold', 'Auslenkung bis zum Schuss', { min: .3, max: .95 }), tg('autoReload', 'Automatisch nachladen'), tg('stickFloat', 'Schwebende Sticks', 'Der Stick erscheint dort, wo der Daumen aufsetzt'), tg('leftHanded', 'Linkshänder', 'Sticks und Knöpfe tauschen die Seite'), sl('stickSize', 'Größe der Sticks', { min: .7, max: 1.4, mid: 1 }), sl('buttonScale', 'Größe der Knöpfe', { min: .8, max: 1.35, mid: 1 }), sl('uiOpacity', 'Deckkraft der Knöpfe', { min: .3, max: 1 }), sl('padDeadzone', 'Totzone Gamepad', { min: .05, max: .4 })],
    tasten: () => { const wait = (b, fn) => { const t = b.textContent; b.textContent = 'Taste drücken'; b.classList.add('armed'); G.input.capture(c => { b.classList.remove('armed'); if (c) fn(c); else b.textContent = t; draw(); }); }; return [h('div.keys', h('small', { style: 'color:var(--dim)' }, 'Aktion'), h('small', { style: 'color:var(--dim)' }, 'Taste'), h('small', { style: 'color:var(--dim)' }, 'Gamepad'), ACTIONS.map(([a, t]) => [h('span', t), h('button.btn.sm', { type: 'button', onclick: e => { const b = e.currentTarget; setTimeout(() => wait(b, c => { for (const k in S.keys) S.keys[k] = S.keys[k].filter(x => x !== c); S.keys[a] = [c]; S.set('keys', S.keys); }), 30); } }, S.keys[a]?.map(keyName).join(' / ') || '–'), h('span', { style: 'color:var(--dim);min-width:4rem' }, S.pad[a]?.map(padName).join(' / ') || '')])), h('button.btn.sm', { type: 'button', style: 'align-self:start', onclick: () => { S.resetKeys(); draw(); } }, 'Standardbelegung')]; },
    spiel: () => [fld('Sprache', segmented([['de', 'Deutsch']], 'de', () => { }, 'Sprache')), tg('minimap', 'Kleine Karte'), tg('hitmarker', 'Treffermarker'), sl('hudScale', 'Größe der Anzeigen', { min: .8, max: 1.25, mid: 1, on: v => { S.set('hudScale', v); U.scale(); } }), fld('Version ' + VERSION, globalThis.ZS2_APP ? h('button.btn.sm', { type: 'button', onclick: async e => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Suche läuft'; b.textContent = await globalThis.ZS2_APP.suchen(t => { b.textContent = t; }); b.disabled = false; } }, 'Nach Update suchen') : h('span', 'Immer aktuell'))],
    daten: () => {
      const ta = h('textarea', { rows: 4, spellcheck: false, 'aria-label': 'Spielstand als Text', placeholder: 'Spielstand-Text hier einfügen' });
      return [!G.save.persistent && h('p', { style: 'color:var(--amber2)' }, 'Dieser Browser erlaubt kein dauerhaftes Speichern. Sichere den Spielstand als Text.'), h('p', { style: 'color:var(--dim)' }, 'Spielstand als Text sichern oder auf ein anderes Gerät übertragen.'), ta, h('div.bar', h('button.btn.sm', { type: 'button', onclick: async () => { ta.value = G.save.exportText(); ta.focus(); ta.select(); let ok = false; try { await navigator.clipboard.writeText(ta.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* */ } } U.toast(ok ? 'Text in die Zwischenablage kopiert' : 'Text markiert, jetzt kopieren'); } }, 'Exportieren'), armed(h('button.btn.sm', { type: 'button' }, 'Importieren'), 'Stand ersetzen?', () => { const r = G.save.importText(ta.value); U.toast(r.ok ? 'Spielstand geladen' : r.error, r.ok ? '' : 'bad'); if (r.ok) U.reload(); }), h('span.sp'), armed(h('button.btn.sm.bad', { type: 'button' }, 'Alles löschen'), 'Endgültig löschen?', () => { G.save.reset(); U.reload(); U.toast('Neuer Spielstand angelegt'); }))];
    },
    credits: () => {
      const box = h('div', { style: 'display:grid;gap:.7rem;font-size:.92rem;line-height:1.45;overflow-wrap:anywhere' }, 'Wird geladen'), P = (t, ...c) => h('div', h('b', { style: 'display:block' }, t), ...c);
      import('../../data/assets/sfx_credits.js').then(({ SFX_CREDITS: C }) => box.replaceChildren(
        P('Bewegungen', 'Aufnahmen der CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu), entstanden mit Förderung der NSF, EIA-0196217. Bearbeitet.'), P('3D-Darstellung', 'three.js, MIT-Lizenz'), P('Figuren (Viktor, Lena und Zombies)', 'Microsoft Rocketbox Avatar Library, © 2020 Microsoft, MIT-Lizenz. Bearbeitet.'), P('Requisiten im Kraftwerk', 'Poly Haven (polyhaven.com), CC0'), P('Waffen, Kampfhelm und Gasmaske, bearbeitet (CC BY 4.0)', 'Sint 3D von Sint.fyi (github.com/inhabitants/sint-3d); AAA Weapon Pack von Jaineil Rana, Jaking Company (github.com/jaineil32624/AAA-Weapon-Pack)'), P('Köpfe von Viktor und Lena', 'Gesichtsform: ICT Face Model Light, © 2020 USC Institute for Creative Technologies, MIT-Lizenz. Haut: "Infinite, 3D Head Scan" von Lee Perry-Smith (triplegangers.com), CC BY 3.0. Beides bearbeitet.'), P('Texturen, Pistole und Machete', 'Poly Haven und ambientCG, CC0'),
        P('Töne, bearbeitet (CC BY)', h('ul', { style: 'margin:.2rem 0 0;padding-left:1.1rem' }, C.ccby.map(e => h('li', `${e.titel}, ${e.von}, ${e.lizenz}`, /^https?:/.test(e.url) && [', ', h('a', { href: e.url, target: '_blank', rel: 'noopener', style: 'color:var(--amber2)' }, e.url)])))), P('Töne (CC0)', C.cc0.map(e => typeof e === 'string' ? e : e.von).join(', '))));
      return [box];
    },
  };
  function draw() { for (const b of nav.children) b.setAttribute('aria-current', String(b.dataset.c === cat)); const st = body.scrollTop; body.replaceChildren(...V[cat]().filter(Boolean)); body.scrollTop = st; }
  return { el, draw, frame: 0 };
}

// ---------- Ergebnis nach dem Einsatz ----------
export function resultView(U, sum, booked, onClose) {
  const won = sum.result === 'extracted', bag = won ? booked.items : sum.lost || [], worth = bag.reduce((a, i) => a + (defOf(i.id).value || 0) * (i.n || 1), 0), ln = (a, b, c) => h('div.ln' + (c ? '.' + c : ''), h('span', a), h('b', b));
  const kn = sum.killer && (ENEMIES[sum.killer]?.name || BOSSES[sum.killer]?.name);
  const n = h('b', '0 €'); let t0 = 0; const tick = t => { t0 ||= t; const k = Math.min(1, (t - t0) / 900); n.textContent = euro(booked.gain * (1 - (1 - k) ** 3)); if (k < 1 && n.isConnected) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  return h('div.res' + (won ? '' : '.dead'), h('div.hd', h('div', h('h1', won ? 'Entkommen' : 'Gefallen'), h('p.sub', won ? 'Alles im Rucksack gehört dir. Der nächste Einsatz beginnt eine Runde später.' : `${kn ? kn + ' hat dich erwischt. ' : ''}Die mitgeführte Ausrüstung ist verloren, 15 % des Geldes bleiben.`)), h('div.rr', blood(sum.round), h('span', 'Runde', h('br'), 'erreicht')), h('div', { style: 'display:flex;gap:.6rem;align-items:center' }, h('button.btn.pri', { type: 'button', style: 'min-height:2.9rem;min-width:11rem', data: { t: 'weiter' }, onclick: onClose }, 'Zum Menü'), h('span', { style: 'color:var(--dim)' }, `Nächster Start: Runde ${booked.nextRound}`))),
    h('div.pn.metal.scroll', h('div', ln('Getötet', `${num(sum.kills || 0)} (${num(sum.headshots || 0)} Kopftreffer)`), sum.bosses > 0 && ln('Bosse', num(sum.bosses)), ln('Dauer', clock(sum.time || 0)), ln('Punkte gesammelt', num(sum.points || 0)), sum.quest && ln('Reaktor', 'angefahren'), h('div.ln.sum', h('span', won ? 'Verdient' : 'Gerettet'), n)), h('div.grp', h('div.t', won ? 'Beute' : 'Verloren', h('small', bag.length ? `Wert ${euro(worth)}` : '')), bag.length ? h('div.loot' + (won ? '' : '.lost'), bag.map((i, k) => { const e = itemEl({ ...i, r: 0 }); e.style.animationDelay = Math.min(k * 60, 1200) + 'ms'; return e; })) : h('p', { style: 'color:var(--dim)' }, 'Nichts im Rucksack.'))));
}
