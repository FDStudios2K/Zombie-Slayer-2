// Oberfläche: Rahmen, Navigation, Pause, Ergebnis. createUI(G) laut ARCH.md
import { h, raw, num, euro, counter, armed } from './dom.js';
import { icon } from './icons.js';
import { loadFonts } from './fonts.js';
import { createHud } from './hud.js';
import { createMenuScene } from './menuscene.js';
import { gearPage } from './ausruestung.js';
import { characterPage } from './character.js';
import { homePage, workshopPage, statsPage, settingsPage, resultView } from './pages.js';
import { createSandbox } from './sandbox.js';
import { toGameLoadout, kitOf, defOf } from './catalog.js';

const PAGES = [['einsatz', 'Einsatz', homePage], ['ausruestung', 'Ausrüstung', gearPage], ['werkbank', 'Werkbank', workshopPage], ['figur', 'Figur', characterPage], ['statistik', 'Statistik', statsPage], ['einstellungen', '', settingsPage]];
const TIPS = ['Zombies reißen Bretter ab. Reparieren bringt Punkte.', 'Ein Bein weniger heißt nicht ein Zombie weniger.', 'Der Kopflose hört dich. Hör auf zu schießen.', 'Bessere Ausrüstung lockt härtere Gegner an.', 'Der Tunnel braucht Strom und kostet 3000 Punkte.', 'Verlässt du die Landezone, bleibt der Zähler stehen.', 'Wer rechtzeitig extrahiert, behält Geld, Beute und gefundene Waffen.', 'Wer stirbt, verliert die Beute und fast das ganze Geld.', 'Jeder Abschuss heilt ein wenig. Nahkampf heilt mehr.', 'Munitionskisten sind auf der kleinen Karte gelb markiert.', 'Bleimantel zuerst. Danach kannst du über alles andere reden.'];
export const loading = {
  tip() { const e = document.getElementById('ltip'); if (e) e.textContent = TIPS[Math.floor(Math.random() * TIPS.length)]; },
  set(p, text) { const b = document.getElementById('lbar'), t = document.getElementById('ltxt'), c = document.getElementById('lpct'); if (b) b.style.width = Math.round(p * 100) + '%'; if (c) c.textContent = Math.round(p * 100) + ' %'; if (t && text) t.textContent = text; },
  show(text) { const l = document.getElementById('loading'); if (!l) return; l.hidden = false; l.classList.remove('out'); loading.tip(); loading.set(0, text); },
  hide() { const l = document.getElementById('loading'); if (!l) return; l.classList.add('out'); setTimeout(() => { if (l.classList.contains('out')) l.hidden = true; }, 550); },
};

// Bedienton -> Kennung in data/assets/sfx.js
const SOUND = { click: 'ui_klick', equip: 'ui_ausruesten', drop: 'ui_zurueck', pick: 'ui_hover', deny: 'ui_fehler', buy: 'ui_kaufen', coin: 'ui_verkaufen', scrap: 'ui_verkaufen', upgrade: 'ui_werkbank', start: 'ui_start', win: 'extraktion_ok', lose: 'spieler_tot' };
export function createUI(G) {
  const root = document.getElementById('ui') || document.body.appendChild(h('div', { id: 'ui' }));
  let mode = 'none', page = null, pageId = '', modalEl = null, resEl = null;
  const toasts = h('div.toasts', { 'aria-live': 'polite' }), hud = createHud(G);
  const U = {
    G, hud, scene: null, hold: () => hold(),
    snd: id => { try { G.audio?.play?.(SOUND[id] || 'ui_' + id); } catch { /* */ } },
    toast(text, kind = '', undo) { const t = h('div.toast' + (kind === 'bad' ? '.bad' : ''), text, undo && h('button', { type: 'button', style: 'margin-left:.9rem;color:var(--amber2);pointer-events:auto;text-decoration:underline', onclick: () => { t.remove(); undo(); } }, 'Rückgängig')); toasts.append(t); while (toasts.children.length > 3) toasts.firstChild.remove(); if (kind === 'bad') U.snd('deny'); setTimeout(() => t.remove(), undo ? 5000 : 2600); },
    pay(n) { const d = G.save.data; if (d.euro < n) { U.toast(`Es fehlen ${euro(n - d.euro)}`, 'bad'); return false; } d.euro -= n; G.save.commit(); U.purse(); U.snd('buy'); return true; },
    purse() { const d = G.save.data; money.set(d.euro); parts.textContent = num(d.parts); dots(); },
    go(id, arg) { U.snd('click'); openPage(id, arg); }, gear: () => dots(), reload() { G.save.data.character && U.scene?.setCfg(G.save.data.character); U.purse(); openPage(pageId); },
    scale() { document.documentElement.style.setProperty('--hs', G.settings.hudScale); hud.el.style.fontSize = ''; hud.el.style.zoom = G.settings.hudScale === 1 ? '' : G.settings.hudScale; },
    async start(o) {
      G.full.resume();
      const d = G.save.data;
      loading.show('Einsatz wird vorbereitet'); await new Promise(r => setTimeout(r, 60));
      try { await G.startSession?.({ character: d.character, loadout: toGameLoadout(kitOf(d)), owned: Object.keys(d.owned), streak: d.streak, difficulty: d.diff, startRound: o.startRound, mapId: o.mapId || 'akw', sandbox: !!o.sandbox, skills: { ...d.skills } }); api.showHud(); }
      catch (e) { console.error(e); U.toast('Einsatz konnte nicht starten: ' + e.message, 'bad'); api.showMenu(); }
      loading.hide();
    },
  };
  // --- Menürahmen ---
  const money = counter(6), parts = h('b', { style: 'font-weight:500' });
  const nav = h('nav', { 'aria-label': 'Hauptmenü' }, PAGES.slice(0, 5).map(([id, t]) => h('button', { type: 'button', data: { p: id }, onclick: () => U.go(id) }, raw(icon(id)), t, h('i.dot', { hidden: true })))), main = h('main.page');
  const gearB = h('button.btn.sm.sq', { type: 'button', 'aria-label': 'Einstellungen', style: 'align-self:center', onclick: () => U.go(pageId === 'einstellungen' ? 'einsatz' : 'einstellungen') }, raw(icon('einstellungen')));
  const fsT = () => G.full.on ? 'Vollbild beenden' : 'Vollbild', fullB = h('button.btn.sm.sq', { type: 'button', hidden: !G.full.can, 'aria-label': 'Vollbild', title: 'Vollbild (F11)', style: 'align-self:center', onclick: () => { U.snd('click'); G.full.toggle(); } }, raw(icon('vollbild')));
  G.events.on('fullscreen', o => { fullB.replaceChildren(raw(icon(o.on ? 'fenster' : 'vollbild'))); fullB.setAttribute('aria-label', fsT()); if (o.error) U.toast('Der Browser erlaubt hier kein Vollbild', 'bad'); });
  const menu = h('div.menu', { hidden: true }, h('header.top', nav, h('div.purse', h('span', { title: 'Bauteile' }, raw(icon('part')), parts), h('span', { title: 'Euro' }, money, '€')), fullB, gearB), main);
  root.append(hud.el, menu, toasts); const sbx = createSandbox(U); root.append(...sbx.els);
  document.body.append(h('div.rotate', raw(icon('phone')), h('b', 'Bitte quer halten'), h('span', { style: 'color:var(--dim)' }, 'Dreht sich nichts? Dann die Ausrichtungssperre im Kontrollzentrum ausschalten.')));
  function dots() { const d = G.save.data; nav.querySelector('[data-p=ausruestung] .dot').hidden = !d.fresh.length; }

  function openPage(id, arg) {
    const def = PAGES.find(p => p[0] === id) || PAGES[0]; page?.dispose?.(); pageId = def[0]; page = def[2](U, arg); main.replaceChildren(page.el); menu.dataset.page = pageId;
    for (const b of nav.children) b.dataset.p === pageId ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    hold();
    U.scene?.setFrame(page.frame || 0); if (pageId !== 'figur') U.scene?.focus('full'); page.draw(); U.purse();
  }
  // Waffe der Figur im Menü
  function hold() { if (G.weaponMesh && U.scene) { const L = G.save.data.loadout, w = { id: L.primary || L.secondary }, p = G.save.data.character.pose; try { U.scene.hold(w && pageId !== 'figur' || w && /bereit|schulter/.test(p) ? G.weaponMesh(w.id, 0, true) : null, defOf(w?.id).grip); } catch (e) { console.warn(e); } } }
  // --- Dialoge ---
  function modal(content) { closeModal(); modalEl = h('div.modal', content); root.append(modalEl); return modalEl; }
  function closeModal() { modalEl?.remove(); modalEl = null; }
  function pause(v) {
    const s = G.session; if (!s || s.ended) return; if (v === !!modalEl) return; s.paused = v; hud.el.classList.toggle('dim', v); G.events.emit('pause', { on: v });
    if (!v) { closeModal(); G.input.setMode('game'); return; }
    G.input.setMode('menu'); modal(h('div.pause.metal', h('span.plate', { style: 'align-self:center' }, 'Pause'), h('button.btn.pri', { type: 'button', data: { t: 'resume' }, onclick: () => pause(false) }, 'Weiterspielen'), h('button.btn', { type: 'button', onclick: () => { const p = settingsPage(U, true); p.el.style.height = 'min(80vh,34rem)'; modalEl.replaceChildren(h('div', { style: 'width:min(60rem,100%);display:grid;gap:.5rem' }, p.el, h('button.btn', { type: 'button', style: 'justify-self:center;min-width:12rem', onclick: () => { closeModal(); s.paused = false; pause(true); } }, 'Zurück'))); p.draw(); } }, 'Einstellungen'), G.full.can && h('button.btn', { type: 'button', data: { t: 'full' }, onclick: async e => { const b = e.currentTarget; await G.full.toggle(); b.textContent = fsT(); } }, fsT()), s.sandbox && h('button.btn', { type: 'button', onclick: () => { pause(false); if (!sbx.isOpen) sbx.toggle(); } }, 'Sandbox-Tafel'),
      armed(h('button.btn.bad', { type: 'button', data: { t: 'quit' } }, s.sandbox ? 'Sandbox beenden' : 'Einsatz aufgeben'), s.sandbox ? 'Wirklich beenden?' : 'Beute verlieren?', () => { closeModal(); if (s.sandbox) { G.endSession?.(); api.showMenu(); } else s.end('dead'); }), !s.sandbox && h('p', { style: 'color:var(--dim);font-size:.9rem;text-align:center' }, 'Aufgeben zählt als Tod: Beute und Funde sind weg, 15 % des Geldes bleiben. Deine eigene Ausrüstung behältst du.')));
  }
  G.events.on('menuBack', () => { if (mode === 'hud') { if (modalEl) pause(false); } else if (mode === 'menu' && pageId !== 'einsatz') U.go('einsatz'); });
  G.events.on('appHidden', () => { if (mode === 'hud' && !G.session?.ended) pause(true); });
  G.events.on('padMenu', ({ button: b }) => {                      // Gamepad im Menü: Kreuz bewegt den Fokus, A drückt, B zurück, LB/RB Seite
    const box = modalEl || resEl || menu, l = [...box.querySelectorAll('button:not([disabled]),input,[tabindex="0"]')].filter(e => e.offsetParent), c = document.activeElement; if (!l.length) return;
    if (b === 0) { if (l.includes(c)) c.click(); else l[0].focus(); } else if (b === 1) G.events.emit('menuBack'); else if (b === 9 && mode === 'hud') pause(false); else if ((b === 4 || b === 5) && box === menu) { const i = PAGES.findIndex(p => p[0] === pageId); U.go(PAGES[(i + (b === 5 ? 1 : 4)) % 5][0]); }
    else if (b >= 12 && b <= 15) { if (!l.includes(c)) return l[0].focus(); const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, D = [[0, -1], [0, 1], [-1, 0], [1, 0]][b - 12]; let best = null, bs = 1e9; for (const e of l) { if (e === c) continue; const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - x, dy = q.top + q.height / 2 - y, f = dx * D[0] + dy * D[1], s = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (f > 4 && f + s * 2.2 < bs) { bs = f + s * 2.2; best = e; } } best?.focus(); if (best) best.scrollIntoView({ block: 'nearest' }); }
  });
  G.events.on('sessionEnd', ({ summary }) => { if (G.session?.sandbox || summary?.sandbox) { setTimeout(() => { G.endSession?.(); api.showMenu(); }, 1500); return; } setTimeout(() => api.showResult(summary), summary.result === 'dead' ? 2600 : 1200); });

  const api = {
    U, hud, sandbox: sbx, loading, get mode() { return mode; }, get scene() { return U.scene; }, get menuActive() { return mode === 'menu' || mode === 'result'; }, get page() { return pageId; },
    ready: loadFonts(),
    // Vor showMenu einmal aufrufen (nach createGfx/createCrowd). Ohne Aufruf bleibt der Hintergrund schwarz.
    initScene() { if (!U.scene) { U.scene = createMenuScene(G); U.scene.setCfg(G.save.data.character); U.scene.snap(); } return U.scene; },
    showMenu(id = 'einsatz') { mode = 'menu'; closeModal(); resEl?.remove(); resEl = null; hud.show(false); sbx.show(false); menu.hidden = false; document.body.classList.remove('ingame'); G.input?.setMode('menu'); U.scene?.enter(); U.scene?.setCfg(G.save.data.character); openPage(id); G.events.emit('menu', { on: true }); },
    showHud() { mode = 'hud'; closeModal(); resEl?.remove(); resEl = null; page?.dispose?.(); page = null; menu.hidden = true; toasts.replaceChildren(); main.replaceChildren(); U.scene?.leave(); document.body.classList.add('ingame'); G.input?.setMode('game'); G.input?.relayout(); U.scale(); hud.el.classList.remove('dim'); hud.show(true); hud.flashRound(); sbx.show(!!G.session?.sandbox); G.events.emit('menu', { on: false }); },
    showResult(sum) {
      const booked = G.save.applyResult(sum); mode = 'result'; closeModal(); hud.show(false); sbx.show(false); document.body.classList.remove('ingame'); G.input?.setMode('menu'); G.endSession?.(); const c = G.save.data.character; if (U.scene) { U.scene.enter(); U.scene.setCfg(sum.result === 'extracted' ? c : { ...c, pose: 'stand', blood: Math.max(c.blood, .8) }); U.scene.setFrame(-.02); U.scene.focus('full'); }
      resEl = resultView(U, sum, booked, () => api.showMenu(booked.finds.length ? 'ausruestung' : 'einsatz')); root.append(resEl); U.snd(sum.result === 'extracted' ? 'win' : 'lose'); return booked;
    },
    toast: (t, k) => U.toast(t, k), pause,
    update(dt) {
      if (mode === 'hud') { if (G.input?.pressed('pause')) pause(true); hud.update(dt); sbx.update(dt); }
      else if (U.scene?.active) U.scene.update(Math.min(dt, .05));
    },
    // Menübild zeichnen, statt gfx.render, solange ui.menuActive
    renderMenu(renderer) { U.scene?.render(renderer); },
  };
  U.scale(); return api;
}
export default createUI;
