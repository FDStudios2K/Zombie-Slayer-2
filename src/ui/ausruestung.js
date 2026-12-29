// Ausrüstung: je Platz ein Teil aus dem eigenen Besitz wählen oder dauerhaft kaufen. Dazu Bausteine, die auch Werkbank und Ergebnis nutzen.
import { h, raw, euro, clamp } from './dom.js';
import { icon, itemPic } from './icons.js';
import { defOf, allDefs, effective, itemName, rarityOf, fits, kitOf, instOf, isOwned, equip, SLOTS, SLOT_NAME, STATS, statVal, KIND, W_CLASS, upgradesOf } from './catalog.js';
import { offer } from '../../data/shop.js';

export function itemEl(inst, cls = '') {
  const d = defOf(inst.id);
  return h('div.it' + (cls ? '.' + cls : ''), { style: `--w:${d.w};--h:${d.h};--rc:${rarityOf(d).color}`, title: itemName(inst) }, h('div', raw(itemPic(d)), (inst.n || 1) > 1 && h('span.n', inst.n)));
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

export function gearPage(U, arg) {
  const { G } = U, D = () => G.save.data; let slot = SLOTS.includes(arg) ? arg : 'primary', sel = null;
  const list = h('div.list.scroll'), shelf = h('div.shopg.scroll'), det = h('div.det.metal'), el = h('div.shop3', list, shelf, det);
  const neu = new Set(D().fresh); if (D().fresh.length) { D().fresh = []; G.save.commit(); }
  const put = id => { equip(D(), slot, id); G.save.commit(); U.snd(id ? 'equip' : 'drop'); U.hold(); draw(); };
  function buy(o) { const d = defOf(o.id); if (o.lock || !U.pay(o.price)) return; D().owned[o.id] = instOf(o.id); put(o.id); U.toast(d.name + ' gehört jetzt dir'); }
  function draw() {
    const d0 = D(), kit = kitOf(d0), best = Math.max(d0.stats.bestRound, d0.nextRound - 1);
    list.replaceChildren(...SLOTS.map(s => { const i = kit[s], d = i && defOf(i.id); return h('button.row', { type: 'button', data: { s }, style: d ? `--rc:${rarityOf(d).color}` : '', 'aria-pressed': String(s === slot), onclick: () => { slot = s; sel = null; U.snd('click'); draw(); } }, h('span.pc', d && raw(itemPic(d))), h('span', { style: 'min-width:0' }, h('b', d ? itemName(i) : 'Leer'), h('small', SLOT_NAME[s]))); }));
    const defs = allDefs().filter(d => fits(slot, d) && !d.temp && (d.value > 0 || isOwned(d0, d.id))), stock = defs.map(d => ({ d, id: d.id, own: isOwned(d0, d.id), ...offer(d, best, d0.shopSeed, defs) }));
    const rank = o => o.own ? 0 : o.lock ? 2 : 1; stock.sort((a, b) => rank(a) - rank(b) || a.lock - b.lock || (a.d.rarity - b.d.rarity) || a.d.value - b.d.value);
    const now = kit[slot]; if (!stock.some(o => o.id === sel)) sel = now?.id || stock[0]?.id;
    shelf.replaceChildren(...stock.map(o => h('button.card' + (!o.own && o.lock ? '.lock' : ''), { type: 'button', style: `--rc:${rarityOf(o.d).color}`, 'aria-pressed': String(o.id === sel), data: { id: o.id }, onclick: () => { sel = o.id; U.snd('click'); draw(); }, ondblclick: () => { if (o.own) put(o.id); } }, h('b', o.d.name), h('span.pc', raw(itemPic(o.d))),
      h('span.pr', o.own ? h('span.own', SLOTS.some(s => d0.loadout[s] === o.id) ? 'Angelegt' : 'Gehört dir') : o.lock === 999 ? h('span.no', 'Nur im Einsatz') : o.lock ? h('span.no', 'Ab Runde ' + o.lock) : h('span' + (d0.euro < o.price ? '.no' : ''), euro(o.price))), neu.has(o.id) ? h('span.deal', 'Neu') : !o.own && o.deal && h('span.deal', 'Angebot'))));
    const o = stock.find(x => x.id === sel); if (!o) { det.replaceChildren(); return; }
    const d = o.d, worn = now?.id === o.id, inst = o.own ? d0.owned[o.id] : { id: o.id }, poor = d0.euro < o.price, gun = (slot === 'primary' && !kit.secondary) || (slot === 'secondary' && !kit.primary);
    det.replaceChildren(h('div', h('h2', d.name), subLine(d)), h('div.pic', { style: 'color:#cfcab8' }, raw(itemPic(d))),
      h('div.body.scroll', d.kind !== 'weapon' && h('p.sub', d.desc), d.kind === 'use' && h('p.sub', `Zu jedem Einsatz ${d.stack > 1 ? d.stack + ' Stück' : 'ein Stück'}.`), statTable(inst, worn ? null : now), !worn && now && h('p.sub', { style: 'font-size:.82rem' }, 'Vergleich mit ' + itemName(now)), !o.own && h('p.sub', { style: 'font-size:.82rem' }, o.lock === 999 ? 'Nicht zu kaufen. Finde es im Einsatz und extrahiere damit.' : 'Gehört dir nach dem Kauf für immer. Oder du findest es im Einsatz und extrahierst damit.')),
      o.own ? h('div.acts', worn ? slot === 'melee' ? null : h('button.btn.wide', { type: 'button', data: { t: 'off' }, disabled: gun, onclick: () => put(null) }, gun ? 'Eine Waffe muss mit' : 'Ablegen') : h('button.btn.pri.wide', { type: 'button', data: { t: 'on' }, onclick: () => put(o.id) }, 'Anlegen'), Object.keys(upgradesOf(d)).length > 0 && h('button.btn.sm.wide', { type: 'button', onclick: () => U.go('werkbank', o.id) }, raw(icon('werkbank')), 'Ausbauen'))
        : h('button.btn.pri', { type: 'button', data: { t: 'buy' }, disabled: !!o.lock || poor, onclick: () => buy(o) }, o.lock === 999 ? 'Nur im Einsatz' : o.lock ? 'Ab Runde ' + o.lock : poor ? `Es fehlen ${euro(o.price - d0.euro)}` : 'Kaufen · ' + euro(o.price)));
  }
  return { el, draw, frame: 0 };
}
