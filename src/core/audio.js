// Tonmaschine: WebAudio, Busse, Position aus der Vogelperspektive, Hallzonen, Stimmenbegrenzung, Ducking.
// attachAudioEvents(G) verbindet die Spielereignisse mit Klaengen. Alles ist ohne Ton (kein AudioContext, node) gefahrlos aufrufbar.
import { SFX_ASSETS } from '../../data/assets/sfx.js';
import * as D from '../../data/sounds.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const NOP = Object.freeze({ stop() {}, set() {}, rate() {}, playing: false, id: '' });
const RAMP = .012;

export function createAudio(G = {}) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext, OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  const phone = typeof navigator !== 'undefined' && /iPhone|iPad|Android/i.test(navigator.userAgent || '') || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  const MAXV = phone ? 30 : 48;
  let ctx = null, unlocked = false, t0 = 0;
  const defs = new Map();                       // id -> Einstellungen + Clips
  const bufs = new Map(), loading = new Map();  // Gruppe -> {buffer, shift}
  for (const [g, a] of Object.entries(SFX_ASSETS)) for (const [id, c] of Object.entries(a.clips))
    defs.set(id, { ...D.GROUP_DEFAULTS[g], ...D.SOUNDS[id], id, group: g, clips: c.c, loop: !!c.loop, n: 0, last: -1, live: 0, t: -9 });
  const bus = {}, busVol = { master: .9, sfx: 1, amb: .8, music: .55, ui: .7 };
  const L = { x: 0, z: 0, vx: 0 };
  let occl = null, duckG = null, muffle = null, conv = null, wetIn = null, revName = '', irs = new Map();
  const chains = [], voices = [];               // freie Ketten, laufende Stimmen
  const wanted = [];                            // Schleifen, die auf das Laden/Entsperren warten

  function graph() {
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 9; lim.attack.value = .002; lim.release.value = .16; lim.connect(ctx.destination);
    const mk = (n, to) => { const g = ctx.createGain(); g.gain.value = busVol[n]; g.connect(to); bus[n] = g; return g; };
    mk('master', lim); mk('ui', bus.master);
    muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; muffle.Q.value = .3; muffle.connect(bus.master);
    duckG = ctx.createGain(); duckG.connect(bus.master);
    mk('sfx', muffle); mk('amb', duckG); mk('music', duckG);
    wetIn = ctx.createGain(); setReverb(revName || 'flur', true);
    t0 = ctx.currentTime;
  }
  // ---- Hall: Raumantwort wird berechnet (abklingendes Rauschen mit frequenzabhaengigem Nachhall + Erstreflexionen)
  function makeIR(p) {
    const sr = ctx.sampleRate, n = Math.floor(sr * (p.t * 1.05 + p.pre)), b = ctx.createBuffer(2, n, sr), pre = Math.floor(p.pre * sr);
    let e = 0;
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let l1 = 0, l2 = 0, h = 0, seed = 1337 + c * 77;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
      for (let i = pre; i < n; i++) {
        const t = (i - pre) / sr, k = t / p.t, fc = p.hell * Math.pow(.22, k), a = 1 - Math.exp(-6.2832 * fc / sr), x = rnd() * Math.exp(-6.9 * k) * (1 - Math.exp(-t / (p.size + .001)));
        l1 += a * (x - l1); l2 += a * (l1 - l2); h += .012 * (l2 - h); d[i] = l2 - h;
      }
      for (let i = 0; i < p.early; i++) { const q = Math.floor(sr * p.size * (.35 + 2.6 * (rnd() * .5 + .5))); if (q < n) d[q] += (rnd() > 0 ? 1 : -1) * .16 / (1 + i * .35); }
      for (let i = 0; i < n; i++) e += d[i] * d[i];
    }
    const s = 1 / Math.sqrt(e / 2 + 1e-9);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= s; }
    return b;
  }
  function setReverb(name, now) {
    if (!D.REVERBS[name]) name = 'flur';
    if (!ctx) { revName = name; return; }
    if (revName === name && conv) return;
    revName = name; let b = irs.get(name); if (!b) irs.set(name, b = makeIR(D.REVERBS[name]));
    const t = ctx.currentTime, c = ctx.createConvolver(), g = ctx.createGain(); c.normalize = false; c.buffer = b;
    g.gain.setValueAtTime(now ? D.REVERBS[name].wet * .5 : 0, t); g.gain.linearRampToValueAtTime(D.REVERBS[name].wet * .5, t + .5);
    wetIn.connect(c); c.connect(g); g.connect(muffle);
    const o = conv; conv = { c, g };
    if (o) { o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + .7); setTimeout(() => { try { wetIn.disconnect(o.c); o.c.disconnect(); o.g.disconnect(); } catch { /* */ } }, 1500); }
  }
  // ---- Laden
  async function loadGroup(g) {
    if (bufs.has(g)) return; if (loading.has(g)) return loading.get(g);
    const a = SFX_ASSETS[g]; if (!a || !(ctx || OAC)) return;
    const p = (async () => {
      const r = await fetch(a.file); if (!r.ok) throw new Error('Ton fehlt: ' + a.file);
      const data = await r.arrayBuffer(), rate = Math.min(a.rate, phone ? 32000 : 48000); let b = null;
      const dec = (c, d) => new Promise((ok, no) => { const q = c.decodeAudioData(d, ok, no); if (q && q.then) q.then(ok, no); });
      try { b = await dec(new OAC(1, 1, rate), data.slice(0)); } catch { if (!ctx) make(); b = ctx ? await dec(ctx, data) : null; }
      if (!b) return;
      // Marke suchen: gleicht die je Browser verschiedene mp3-Vorlaufluecke aus
      const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * .24)); let m = 0, at = 0;
      for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > m) { m = v; at = i; } }
      bufs.set(g, { buffer: b, shift: m > .2 ? at / b.sampleRate : a.mark });
      for (let i = wanted.length - 1; i >= 0; i--) if (!wanted[i].dead && defs.get(wanted[i].id).group === g && startLoop(wanted[i])) wanted.splice(i, 1);
    })().catch(e => { console.warn('[audio]', g, e && e.message || e); }).finally(() => loading.delete(g));
    loading.set(g, p); return p;
  }
  async function load(what = 'core', onProgress) {
    const l = [].concat(D.LOAD_SETS[what] || what); let i = 0;
    for (const g of l) { await loadGroup(g); onProgress && onProgress(++i / l.length); }   // nacheinander: weniger Speicherspitze
  }
  // ---- Kontext und iOS
  function make() { if (!ctx && AC) { try { ctx = new AC({ latencyHint: 'interactive' }); graph(); ctx.onstatechange = flush; } catch { ctx = null; } } return ctx; }
  function flush() { if (ctx && ctx.state === 'running') for (let i = wanted.length - 1; i >= 0; i--) if (wanted[i].dead || startLoop(wanted[i])) wanted.splice(i, 1); }
  function unlock() {
    if (!make()) return false;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* */ }   // klingt auch bei Stummschalter
    if (ctx.state !== 'running') ctx.resume().then(flush, () => {});
    if (!unlocked) { unlocked = true; const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); flush(); }
    return true;
  }
  let hidden = false;
  if (typeof document !== 'undefined') {
    const g = () => { if (!ctx || ctx.state !== 'running' || !unlocked) unlock(); };
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) document.addEventListener(e, g, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!ctx) return; if (hidden) ctx.suspend().catch(() => {}); else if (unlocked) ctx.resume().then(flush, () => {}); });
    addEventListener('pageshow', () => { if (ctx && unlocked && ctx.state !== 'running') ctx.resume().catch(() => {}); });
  }
  // ---- Stimmen
  function chain() {
    let c = chains.pop(); if (c) return c;
    const f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner ? ctx.createStereoPanner() : null, w = ctx.createGain(); f.type = 'lowpass'; f.Q.value = .4;
    f.connect(g); if (p) g.connect(p); (p || g).connect(w); w.connect(wetIn); c = { f, g, p, w, out: null }; return c;
  }
  const out = { g: 0, pan: 0, lp: 20000, wet: 1 };
  function place(d, pos, vol) {   // Lautstaerke, Richtung, Klangfarbe aus Entfernung und Verdeckung
    out.g = vol * d.vol; out.pan = 0; out.lp = 20000; out.wet = 1;
    if (!pos || d.bus === 'ui' || d.bus === 'music') return out;
    const dx = pos.x - L.x, dz = pos.z - L.z, r = Math.hypot(dx, dz);
    if (r > d.range) { out.g = 0; return out; }
    const k = r <= d.ref ? 1 : d.ref / (d.ref + 1.15 * (r - d.ref)), edge = clamp((d.range - r) / (d.range * .25), 0, 1);
    out.g *= k * edge; out.pan = clamp(dx / (7 + Math.abs(dz) * .5 + Math.abs(dx) * .45), -.85, .85);
    out.lp = 20000 / (1 + Math.max(0, r - d.ref) * .11); out.wet = 1 + clamp(r / 22, 0, 1.4);
    if (occl && r > 1.5) { let o = 0; try { o = +occl(pos.x, pos.z, L.x, L.z) || 0; } catch { o = 0; } if (o > 0) { out.g *= 1 - .5 * o; out.lp = Math.min(out.lp, 20000 - o * 18900); out.wet *= 1.25; } }
    return out;
  }
  function release(v) {
    const i = voices.indexOf(v); if (i >= 0) { voices[i] = voices[voices.length - 1]; voices.pop(); }
    if (!v.c) return; v.d.live--; const c = v.c; v.c = null; v.playing = false;
    try { v.s.disconnect(); (c.p || c.g).disconnect(c.out); } catch { /* */ } if (chains.length < 24) chains.push(c); else { try { c.w.disconnect(); } catch { /* */ } }
  }
  function kill(v, fade = .02) {
    if (!v.c || v.ending) return; v.ending = true; const t = ctx.currentTime, g = v.c.g.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); try { v.s.stop(t + fade + .01); } catch { release(v); }
  }
  class Voice {
    constructor(id) { this.id = id; this.playing = false; this.d = this.c = this.s = null; this.ending = false; this.vol = 1; this.pos = null; this.score = 0; this.dead = false; this.r = 1; this.looped = false; }
    stop(fade = .06) { this.dead = true; if (this.c) kill(this, fade); }
    set(pos, vol) {   // Position/Lautstaerke nachfuehren
      if (vol != null) this.vol = vol; if (pos) { if (!this.pos) this.pos = { x: 0, z: 0 }; this.pos.x = pos.x; this.pos.z = pos.z; }
      if (!this.c || this.ending) return; const o = place(this.d, this.pos, this.vol), t = ctx.currentTime;
      this.c.g.gain.setTargetAtTime(o.g, t, .06); if (this.c.p) this.c.p.pan.setTargetAtTime(o.pan, t, .06); this.c.f.frequency.setTargetAtTime(Math.min(o.lp, ctx.sampleRate * .45), t, .08); this.c.w.gain.setTargetAtTime(this.d.wet * o.wet, t, .1);
    }
    rate(r) { this.r = r; if (this.s) this.s.playbackRate.setTargetAtTime(r, ctx.currentTime, .05); }
  }
  function launch(v, d, clip, when, loop) {
    const b = bufs.get(d.group), o = place(d, v.pos, v.vol);
    if (!loop && o.g < .004) return false;
    const score = d.prio + Math.min(1.5, o.g);
    if (d.live >= d.max || voices.length >= MAXV) {   // Stimmenklau: schwaechste zuerst
      let w = null; const same = d.live >= d.max;
      for (const x of voices) if (!x.ending && !x.looped && (!same || x.d === d) && (!w || x.score < w.score || x.score === w.score && x.at < w.at)) w = x;
      if (!w || w.score > score + .8) return false; kill(w, .015);
    }
    const c = chain(), s = ctx.createBufferSource(), t = when; s.buffer = b.buffer; s.playbackRate.value = v.r; s.connect(c.f);
    c.f.frequency.cancelScheduledValues(0); c.f.frequency.value = Math.min(o.lp, ctx.sampleRate * .45); c.w.gain.cancelScheduledValues(0); c.w.gain.value = d.wet * o.wet; if (c.p) { c.p.pan.cancelScheduledValues(0); c.p.pan.value = o.pan; }
    c.g.gain.cancelScheduledValues(0); c.out = bus[d.bus || 'sfx'] || bus.sfx; (c.p || c.g).connect(c.out);
    const st = clip[0] + b.shift;
    if (loop) { c.g.gain.setValueAtTime(0, t); c.g.gain.linearRampToValueAtTime(o.g, t + (v.fadeIn ?? .15)); s.loop = true; s.loopStart = st; s.loopEnd = st + clip[1]; s.start(t, st + (v.offset || 0) * clip[1]); }
    else { c.g.gain.setValueAtTime(o.g, t); s.start(t, Math.max(0, st - .002), clip[1] + .02); }
    v.c = c; v.s = s; v.d = d; v.playing = true; v.at = t; v.score = score; v.looped = loop; d.live++; voices.push(v); s.onended = () => release(v);
    return true;
  }
  const find = id => defs.get(id) || defs.get(D.ALIAS[id]); const warned = new Set();
  function play(id, o) {
    const d = find(id); if (!d) { if (!warned.has(id)) { warned.add(id); console.info('[audio] unbekannt:', id); } return NOP; }
    if (!ctx || ctx.state !== 'running' || !bufs.has(d.group)) return NOP;
    if (d.loop) return loop(id, o);
    const now = ctx.currentTime, delay = o && o.delay || 0; if (d.gap && now + delay - d.t < d.gap) return NOP;
    let k = d.clips.length > 1 ? Math.floor(Math.random() * d.clips.length) : 0; if (k === d.last && d.clips.length > 1) k = (k + 1) % d.clips.length;
    const v = new Voice(d.id); v.vol = o && o.vol != null ? o.vol : 1; v.pos = o && o.pos ? { x: o.pos.x, z: o.pos.z } : null; v.r = (o && o.rate || 1) * (1 + (Math.random() * 2 - 1) * d.pitch);
    if (!launch(v, d, d.clips[k], now + delay, false)) return NOP;
    d.last = k; d.t = now + delay; if (d.duck) duck(d.duck); return v;
  }
  function startLoop(v) {
    if (v.dead) return true; const d = find(v.id); if (!ctx || ctx.state !== 'running' || !bufs.has(d.group)) return false;
    return launch(v, d, d.clips[0], ctx.currentTime, true) || false;
  }
  function loop(id, o) {
    const d = find(id); if (!d) return NOP; const v = new Voice(d.id); v.vol = o && o.vol != null ? o.vol : 1; v.pos = o && o.pos ? { x: o.pos.x, z: o.pos.z } : null; v.r = o && o.rate || 1; v.fadeIn = o && o.fade; v.offset = o && o.offset || 0; v.d = d;
    if (!startLoop(v)) wanted.push(v); if (!v.c) loadGroup(d.group); return v;
  }
  function setListener(p) { if (p) { L.x = p.x; L.z = p.z; } tick(); }
  function setBus(n, vol) { busVol[n] = clamp(+vol || 0, 0, 1.5); if (bus[n]) bus[n].gain.setTargetAtTime(busVol[n], ctx.currentTime, .04); }
  function duck(t = .5, depth = .45) {
    if (!duckG) return; const n = ctx.currentTime, g = duckG.gain; g.cancelScheduledValues(n); g.setTargetAtTime(depth, n, .04); g.setTargetAtTime(1, n + t, .45);
  }
  // ---- Herzschlag + Daempfung bei wenig Leben
  let hb = 0, hbT = 0;
  function heartbeat(x) { hb = clamp(x || 0, 0, 1); }
  let tl = 0;
  function tick() {
    if (!ctx || ctx.state !== 'running') return; const t = ctx.currentTime; if (t - tl < .05) return; tl = t;
    if (hb > .05 && t > hbT) { hbT = t + 1.12 - .55 * hb; play('herzschlag', { vol: .25 + .9 * hb }); }
    const fc = hb > .5 ? 20000 * Math.pow(.075, (hb - .5) * 2) : 20000; if (Math.abs(muffle.frequency.value - fc) > 60) muffle.frequency.setTargetAtTime(fc, t, .2);
  }
  // ---- Musik
  let mus = null, musId = null;
  function music(id, fade = 2) { id = D.MUSIC[id] || id || null; if (musId === id) return; if (mus) mus.stop(fade); musId = id; mus = id ? loop(id, { fade }) : null; }
  function stopAll(fade = .2, keepMusic = true) { for (const v of voices.slice()) if (!(keepMusic && v === mus)) kill(v, fade); for (const w of wanted) if (w !== mus) w.dead = true; }

  const A = { unlock, load, play, loop, setListener, setBus, occlusion(fn) { occl = fn; }, duck, heartbeat, music, setReverb, stopAll, tick,
    has: id => !!find(id), ids: () => [...defs.keys()], def: id => find(id), get voices() { return voices.length; }, get ctx() { return ctx; }, get ready() { return !!ctx && ctx.state === 'running'; }, get loaded() { return [...bufs.keys()]; }, get reverb() { return revName; }, buffer: g => bufs.get(g), _make: make };
  const S = G.settings; if (S) { const m = { master: 'volMaster', sfx: 'volSfx', amb: 'volAmb', music: 'volMusic', ui: 'volUi' }; for (const k in m) { const v = S[m[k]] ?? (S.get && S.get(m[k])); if (typeof v === 'number') busVol[k] = v; } }
  return A;
}

// ==================================================== Ereignisse -> Klaenge
export function attachAudioEvents(G) {
  const A = G.audio, E = G.events; if (!A || !E) return () => {};
  const offs = [], on = (n, f) => offs.push(E.on(n, f)), P = (id, pos, o) => id ? A.play(id, pos ? Object.assign(o || {}, { pos }) : o) : NOP;
  const woman = () => { const c = G.session && G.session.player && (G.session.player.charId || G.session.player.character) || G.save && G.save.data && G.save.data.character; return /einsatz|_w|frau/.test(typeof c === 'string' ? c : c && (c.id || c.char && (c.char.id || c.char.base) || c.base) || ''); };
  const matAt = p => { const l = G.level; return l && l.materialAt && p ? l.materialAt(p.x, p.z) : 'concrete'; };
  const pl = () => G.session && G.session.player; const later = (f, s) => { const id = setTimeout(() => { timers.delete(id); f(); }, s * 1000); timers.add(id); return id; }, timers = new Set();
  A.occlusion((x1, z1, x2, z2) => G.col && G.col.los ? (G.col.los(x1, z1, x2, z2) ? 0 : 1) : 0);

  // --- Waffen
  const W = D.WEAPON_SOUNDS, held = { id: null, h: null, idle: null, spin: null, t: 0, w: null }; let reloadT = [], hitFlesh = 0;
  const now = () => A.ctx ? A.ctx.currentTime : 0;
  function endHold(w) { if (!held.h) return; held.h.stop(.09); held.h = null; const s = W[held.w]; if (s && s.stop) P(s.stop, pl() && pl().pos); held.w = null; }
  function hold(id, w, pos) { if (held.w !== id || !held.h) { endHold(); held.w = id; if (w.start) P(w.start, pos); held.h = A.loop(w.loop, { pos, fade: .08 }); held.cut = false; } held.t = now(); }
  on('shot', e => {
    const w = W[e.weapon]; if (!w) return;
    if (w.loop && e.weapon !== 'tscherenkow') hold(e.weapon, w, e.pos);
    else if (w.shot) {
      P(w.shot, e.pos); if (w.after) P(w.after[0], e.pos, { delay: w.after[1] });
      if (w.spin) { if (!held.spin) held.spin = A.loop(w.spin, { pos: e.pos, fade: .2 }); held.spinT = now(); }
      if (w.shell && Math.random() < .7) { const m = matAt(e.pos), hard = m === 'metal' || m === 'grate'; if (m !== 'dirt' && m !== 'water') P(w.shell === 2 ? 'huelse_schrot' : hard ? 'huelse_metall' : 'huelse_beton', e.pos, { delay: .38 + Math.random() * .2 }); }
    }
    if (e.pap > 0) P('pap_lage' + Math.min(3, e.pap), e.pos);
  });
  on('beam', e => { const w = W[e.weapon] || W.tscherenkow; if (e.on) hold(e.weapon || 'tscherenkow', w, e.pos), held.t = 1e9; else endHold(); });
  on('dryFire', e => P('leerschuss', e.pos)); on('meleeSwing', e => { const w = W[e.weapon]; P(w && w.swing || 'machete_schwung', e.pos); });
  const stopReload = () => { for (const t of reloadT) { clearTimeout(t); timers.delete(t); } reloadT = []; };
  on('reload', e => {
    const w = W[e.weapon]; if (!w) return; const p = pl() && pl().pos, ph = e.phase || 'start';
    if (w.each) { if (ph === 'shell') P(w.each, p); else if (ph === 'end') P(w.end, p); return; }
    if (ph === 'start') { stopReload(); for (const [id, k] of w.reload || []) reloadT.push(later(() => { const q = pl(); P(id, q && q.pos); }, (e.time || 2) * k)); } else if (ph === 'cancel') stopReload();
  });
  on('weaponSwitch', e => { stopReload(); endHold(); P('waffe_ziehen'); if (held.idle) { held.idle.stop(.2); held.idle = null; } if (W[e.weapon] && W[e.weapon].idle) { P('saege_start'); held.idle = A.loop(W[e.weapon].idle, { fade: .8 }); } });
  on('throw', e => { P('granate_stift', e.pos); P('werfen', e.pos, { delay: .12 }); });
  on('hit', e => {
    const p = e.pos; if (!p) return;
    if (held.h && held.w === 'saege') { hitFlesh = now(); if (!held.cut) { held.h.stop(.05); held.h = A.loop('saege_fleisch', { pos: p, fade: .04 }); held.cut = true; } return; }
    if (e.metal) { P('ruestung_treffer', p); if (Math.random() < .15) P('querschlaeger', p); return; }
    if (e.crit) P('kopfschuss', p); else { const w = W[e.weapon && e.weapon.id || e.weapon]; P(w && w.hit || 'treffer_fleisch', p); }
    if (e.limb && e.limb !== 'head') P('glied_ab', p);
  });
  on('kill', e => { const p = e.pos; if (e.limb === 'head' || e.limb === 'gib') P('zerreissen', p); else if (e.limb) P('glied_ab', p); P('treffer_blut', p, { delay: .12 }); if (Math.random() < .4) P('brocken', p, { delay: .45 + Math.random() * .2 }); });
  on('armorBreak', e => P('ruestung_bricht', e.pos)); on('weakBreak', e => { P('ruestung_bricht', e.pos); P('zerreissen', e.pos, { delay: .05 }); });
  on('impact', e => P(D.IMPACT_SOUND[e.mat] || 'einschlag_beton', e.pos));
  on('explosion', e => { const k = e.kind || 'frag'; P(k === 'frag' && e.radius > 7 ? 'explosion_gross' : D.EXPLOSION_SOUNDS[k] || 'explosion', k === 'nuke' ? null : e.pos); if (k === 'rad') P('explosion', e.pos, { vol: .5 }); });

  // --- Gegner
  const voice = e => e && e.boss && (D.BOSS_SOUNDS[e.boss.id] || D.BOSS_SOUNDS[e.boss.type] || D.BOSS_SOUNDS[e.bossId]) || e && D.ENEMY_SOUNDS[e.type || e.def && e.def.id] || D.ENEMY_SOUNDS.z_arbeiter;
  on('enemySound', e => { const v = voice(e.enemy); if (e.kind === 'scream') return void P(v.idle === 'm_kopflos_ruhe' ? 'm_kopflos_angriff' : v.special, e.pos); P(v[e.kind] || v.idle, e.pos, { rate: v.rate || 1 }); if (e.kind === 'attack') P('z_schlag_luft', e.pos, { delay: .15 }); });
  on('telegraph', e => { const id = D.TELEGRAPH_SOUNDS[e.kind]; if (id) P(id, e.pos); else if (e.enemy && (e.kind === 'slam' || e.kind === 'scream' || e.kind === 'wave')) P(voice(e.enemy).attack, e.pos); });
  let boss = null; on('bossSpawn', e => { boss = e.boss; P('boss_auftritt'); const v = voice({ boss: e.boss, type: e.boss && e.boss.id }); later(() => P(v.special, e.pos || e.boss && e.boss.pos), 1.1); A.music('boss', 1.5); });
  on('bossPhase', e => { const v = voice({ boss: e.boss }); P(v.special, e.pos || e.boss && e.boss.pos); }); on('bossDead', e => { P('boss_tot'); const S = G.session; if (!S || !S.bosses || S.bosses.length <= 1) { boss = null; A.music(null, 3); } });
  on('plank', e => P(e.by === 'player' ? 'brett_annageln' : 'brett_abreissen', e.pos));

  // --- Spieler
  on('playerHurt', e => { P(woman() ? 's_schmerz_w' : 's_schmerz_m'); if (e.kind === 'melee' || !e.kind) P('treffer_fleisch', null, { vol: .6 }); if (e.kind === 'acid') P('saeure_aufprall', null, { vol: .5 }); });
  on('playerDown', () => { P('spieler_am_boden'); A.duck(2, .3); }); on('playerDead', () => { stopReload(); endHold(); P(woman() ? 's_tod_w' : 's_tod_m'); P('spieler_tot', null, { delay: .3 }); A.music(null, 1); }); on('revive', () => P('perk_trinken', null, { vol: .7 }));
  on('step', e => { const w = e.who; if (w === 'player' || !w) P(D.STEP_SOUND[e.mat] || 'schritt_beton', e.pos, { vol: (e.speed || 3) > 4.6 ? 1.35 : 1 }); else P(w === 'boss' ? 'b_schritt' : w === 'mutant' ? 'm_schritt' : 'schritt_zombie', e.pos); });
  on('dodge', e => { P('werfen', e.pos, { vol: .8 }); P('schritt_erde', e.pos, { delay: .22 }); }); on('heal', () => P('heilen'));

  // --- Welt und Stationen
  on('roundStart', () => P('runde_start')); on('roundEnd', () => P('runde_ende'));
  on('powerOn', () => { const s = find('power'); P('strom_an', s && s.pos || s); power = true; genAt = s; for (let i = 0; i < 6; i++) { const p = pl() && pl().pos; if (p) P('lampe_an', { x: p.x + (Math.random() - .5) * 26, z: p.z + (Math.random() - .5) * 18 }, { delay: 3.4 + i * .28 + Math.random() * .2 }); } });
  on('doorOpen', e => P(/schutt|debris/i.test(e.id || '') ? 'schutt_raeumen' : e.big ? 'tuer_schwer' : 'tuer_metall', e.pos)); on('purchase', e => P('kauf', null, { vol: .9 }));
  on('denied', () => P('abgelehnt')); on('perk', e => { if (e.on !== false) { P('automat_perk'); P('perk_trinken', null, { delay: 1.1 }); } else P('powerup_ende'); });
  on('stationUse', e => { if (e.type === 'pap') P('verstaerker', e.pos); else if (e.type === 'install') P('einbauen', e.pos); else if (e.type === 'ammo') P('munition', e.pos); });
  on('pap', () => P('kiste_treffer')); let boxH = null;
  on('box', e => { const s = e.state; if (s === 'open') { P('kiste_auf', e.pos); P('kiste_rollt', e.pos, { delay: .5 }); } else if (s === 'offer') P('kiste_treffer', e.pos); else if (s === 'warning') P('kiste_warnung', e.pos); else if (s === 'arrive') P('m_landung', e.pos); });
  on('trap', e => { const k = e.id + '', o = traps.get(k); if (e.state === 'active') { P(e.kind === 'fence' ? 'elektrozaun' : 'dampf', e.pos); if (!o) traps.set(k, A.loop(e.kind === 'fence' ? 'strom_summen' : 'dampf_loop', { pos: e.pos, vol: 1.6 })); } else { if (o) { o.stop(.4); traps.delete(k); } if (e.state === 'ready') P('schalter_gross', e.pos, { vol: .5 }); } }); const traps = new Map();
  on('powerup', e => { if (e.state === 'spawn') P('teil_gefunden', e.pos, { vol: .4 }); else if (e.state === 'end') P('powerup_ende'); else { P(e.id === 'doppelpunkte' || e.id === 'blutgeld' ? 'doppelpunkte' : 'powerup'); if (e.id === 'munition') P('munition', null, { delay: .15 }); if (e.id === 'zimmermann') for (let i = 0; i < 4; i++) P('brett_annageln', null, { delay: .3 + i * .26, vol: .7 }); } });
  on('partFound', () => P('teil_gefunden')); on('questStep', e => { if (e.failed) return void P('abgelehnt'); if (/reaktor|belohn|reward|done|laeuft/.test(e.step || '')) P('reaktor_start'); else if (e.step && e.index) P('mission_ok'); }); on('valve', e => { P('ventil'); if (e.ok === false) P('abgelehnt', null, { delay: .6 }); });
  on('pickup', e => { const i = e.item && G.items && G.items[e.item.id], r = e.item && (e.item.rarity || i && i.rarity); P(e.used ? 'ausruesten' : r === 'rare' || r === 'epic' || r === 'irradiated' ? 'aufheben_selten' : 'aufheben'); });
  on('emp', e => { if (e.on) P('emp'); else P('lampe_an'); }); on('thunder', () => P('donner')); on('lightning', () => P('donner', null, { delay: .6 + Math.random() * 1.6 }));

  // --- Extraktion
  let heli = null, siren = null; const helP = { x: 0, z: 0 }; let helT = 0, helS = '';
  on('extractAvailable', () => P('funk')); on('extractCall', e => { P('funk_ruf'); P('alarm_extraktion', null, { delay: 1.2 }); if (!siren) siren = A.loop('sirene', { vol: 1, fade: 3 }); });
  on('heli', e => { helS = e.state; if (e.pos) { helP.x = e.pos.x; helP.z = e.pos.z; } if ((e.state === 'near' || e.state === 'land' || e.state === 'landed') && !heli) { heli = A.loop('hubschrauber', { pos: { x: helP.x - 70, z: helP.z }, fade: 2 }); helT = 0; } if (e.state === 'leave') { helT = 0; if (siren) { siren.stop(4); siren = null; } } });
  on('extractSuccess', () => { P('extraktion_ok'); if (siren) { siren.stop(3); siren = null; } A.music(null, 2); });

  // --- Menue
  on('menu', e => { if (e.on) { quiet(); A.music('menu', 3); } else A.music(null, 2); });
  on('settings', e => { const S = G.settings; if (!S) return; for (const [k, b] of [['volMaster', 'master'], ['volSfx', 'sfx'], ['volAmb', 'amb'], ['volMusic', 'music'], ['volUi', 'ui']]) if (e.key === '*' || e.key === k) { const v = S[k]; if (typeof v === 'number') A.setBus(b, v); } });
  on('sessionEnd', () => { quiet(); });

  // --- Umgebung, Horde, Geigerzaehler: 5x je Sekunde nachgefuehrt
  const amb = new Map(), em = new Map(); let power = false, genAt = null, gen = null, horde = {}, gei = null, geiK = 0, lastRad = 0, idleT = 4, zone = '', rf = 0;
  const find = t => { const l = G.level && G.level.stations; if (!l) return null; const a = Array.isArray(l) ? l : Object.values(l); return a.find(s => s.type === t) || null; };
  function setLoop(map, id, vol, o) { let h = map.get(id); if (vol > .01) { if (!h) map.set(id, h = A.loop(id, { vol, fade: 1.8, offset: Math.random() * .8, ...o })); else if (Math.abs(h.vol - vol) > .01) h.set(o && o.pos, vol); } else if (h) { h.stop(1.8); map.delete(id); } }
  function quiet() { for (const m of [amb, em, traps]) { for (const h of m.values()) h.stop(1); m.clear(); } for (const h of [gei, heli, siren, gen, held.idle, held.spin]) if (h) h.stop(.6); gei = heli = siren = gen = held.idle = held.spin = null; endHold(); geiK = 0; power = false; stopReload(); for (const t of timers) clearTimeout(t); timers.clear(); lastRad = 0; }
  function slow() {
    A.tick(); const S = G.session, p = S && S.player; if (!p || !p.pos || S.ended) { if (amb.size) { for (const h of amb.values()) h.stop(2); amb.clear(); } return; } if (!A.ready) return;
    if (S.paused) { return; }
    const t = now(), z = (G.level && G.level.zoneAt ? G.level.zoneAt(p.pos.x, p.pos.z) : S.zone) || 'default', Zc = D.ZONE_AUDIO[z] || D.ZONE_AUDIO.default; power = !!S.power;
    if (z !== zone) { zone = z; A.setReverb(Zc.reverb); }
    for (const id of ['amb_halle', 'amb_regen', 'amb_reaktor', 'amb_maschinen']) { let v = 0; for (const [i, k, pw] of Zc.amb) if (i === id && (!pw || power)) v = k; setLoop(amb, id, v); }
    // Horde: Kulisse nach Zahl und Naehe
    let near = 0, far = 0, bestI = null, bn = 0; const list = S.enemies || [];
    for (let i = 0; i < list.length; i++) { const e = list[i]; if (!e.alive && e.alive !== undefined || e.hidden) continue; const d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d < 12) near++; if (d < 30) far++; if (d < 24 && Math.random() * ++bn < 1) bestI = e; }
    setLoop(amb, 'horde_fern', clamp((far - 3) / 18, 0, 1) * .75); setLoop(amb, 'horde_nah', clamp((near - 5) / 14, 0, 1) * .8);
    if (bestI && t > idleT) { idleT = t + clamp(3.2 - bn * .12, .55, 3.2) * (.6 + Math.random() * .8); const v = voice(bestI), run = bestI.speed > 2.4 || bestI.running; P(run ? v.alert && v.alert.startsWith('z_') ? v.alert : v.idle : v.idle, bestI.pos, { rate: v.rate || 1 }); }
    // Geigerzaehler nach Strahlungszunahme
    const r = p.rad || 0; rf += (Math.max(0, r - lastRad) * 5 - rf) * .3; lastRad = r; const gk = rf > 7 ? 3 : rf > 2.2 ? 2 : rf > .2 || (z === 'reaktor' || z === 'lager') ? 1 : 0;
    if (gk !== geiK) { geiK = gk; if (gei) gei.stop(.3); gei = gk ? A.loop('geiger_' + gk, { fade: .2, offset: Math.random() }) : null; }
    // Dauergeraete
    if (power && !gen) { genAt = genAt || find('power'); const q = genAt && (genAt.pos || genAt); if (q) gen = A.loop('generator', { pos: q, fade: 3 }); } else if (!power && gen) { gen.stop(2); gen = null; } if (gen) gen.set();
    const li = G.level && G.level.lights; if (li) { let a = null, ad = 15; for (const l of li) if (l.type === 'fire') { const q = l.pos || l, d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d < ad) { ad = d; a = q; } } const h = em.get('feuer'); if (a && h) h.set(a, 1); else setLoop(em, 'feuer', a ? 1 : 0, { pos: a }); }
    for (const h of traps.values()) h.set();
    if (heli) { helT += .2; if (helS === 'leave') { helP.x += 5; heli.set(helP, Math.max(0, 1 - helT / 9)); if (helT > 9) { heli.stop(1); heli = null; } } else { const k = clamp(helT / 9, 0, 1); heli.set({ x: helP.x - 70 * (1 - k), z: helP.z }, 1); } }
    if (held.idle) held.idle.set(null, held.h ? .2 : 1);
    if (p.stamina < 12 && Math.random() < .12) P(woman() ? 'atem_w' : 'atem_m');
    if (Math.random() < .006) P(Math.random() < .5 ? 'metall_knarren' : 'tropfen', { x: p.pos.x + (Math.random() - .5) * 30, z: p.pos.z + (Math.random() - .5) * 20 });
    if (Zc.outdoor && Math.random() < .002) P('donner');
  }
  const iv = setInterval(slow, 200), iv2 = setInterval(() => {   // Dauerfeuer endet, wenn kein shot mehr kommt
    const p = pl(), t = now(); if (held.h) { if (p && p.pos) held.h.set(p.pos); const w = W[held.w]; if (held.t < 1e8 && t - held.t > (w && w.hold || .45)) endHold(); else if (held.cut && t - hitFlesh > .3 && w) { held.h.stop(.06); held.h = A.loop(w.loop, { pos: p && p.pos, fade: .05 }); held.cut = false; } }
    if (held.spin && t - held.spinT > .35) { held.spin.stop(.35); held.spin = null; }
  }, 60);
  return () => { offs.forEach(f => f && f()); clearInterval(iv); clearInterval(iv2); quiet(); };
}
export default createAudio;
