// Versionierter Spielstand. Reine Logik, läuft auch in node (Fallback-Speicher).
import { defaultCfg, sanitizeCfg } from '../../data/characters.js';
import { START_OWNED, START_LOADOUT, START_EURO, START_PARTS, sellPrice, scrapParts } from '../../data/shop.js';
import { DIFFICULTY } from '../../data/config.js';
import { SKILLS, SLOTS, known, defOf, instOf, fits } from '../ui/catalog.js';

const KEY = 'zs2.save', KEY_BAK = 'zs2.save.bak';
export const SAVE_VERSION = 2;
export { SLOTS };

// localStorage kann im Sandbox-iframe werfen -> Arbeitsspeicher
const mem = new Map();
export const storage = {
  persistent: (() => { try { localStorage.setItem('zs2.t', '1'); localStorage.removeItem('zs2.t'); return true; } catch { return false; } })(),
  get(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch { /* */ } return mem.get(k) ?? null; },
  set(k, v) { mem.set(k, v); try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem(k); } catch { /* */ } },
};

export function freshSave() {
  const d = {
    v: SAVE_VERSION, euro: START_EURO, parts: START_PARTS, nextRound: 1,
    character: defaultCfg('p_soldat'), outfits: [null, null, null, null, null, null], unlocked: {},
    owned: Object.fromEntries(START_OWNED.map(id => [id, instOf(id)])), loadout: { ...START_LOADOUT }, fresh: [], diff: 'normal', streak: 0,
    skills: Object.fromEntries(Object.keys(SKILLS).map(s => [s, 0])),
    stats: { runs: 0, extractions: 0, deaths: 0, kills: 0, headshots: 0, bestRound: 0, bosses: 0, euroTotal: 0, playTime: 0, history: [] },
    shopSeed: 1, created: Date.now(),
  };
  return d;
}
// Migrationen: Index n hebt Version n auf n+1.
const MIGRATIONS = {
  // Rasterlager -> dauerhafter Besitz: Ausrüstung bleibt (beste Ausbaustufen), Beute und Doppeltes wird zu Euro und Teilen
  1: d => {
    d.owned = {}; const all = [...Object.values(d.loadout || {}), ...(d.stash?.items || []), ...(d.inbox || [])].filter(i => i && known(i.id));
    for (const i of all) {
      const f = defOf(i.id); if (f.kind === 'loot' || f.kind === 'quest') { d.euro += sellPrice(f, i); d.parts += scrapParts(f, i); continue; }
      const o = d.owned[i.id]; if (!o) { d.owned[i.id] = { ...instOf(i.id), up: { ...i.up } }; continue; } if (f.kind !== 'use') d.euro += sellPrice(f); for (const u in i.up) o.up[u] = Math.max(o.up[u] || 0, i.up[u]);
    }
    for (const s in d.loadout || {}) d.loadout[s] = d.loadout[s]?.id || null; if (d.loadout) d.loadout.melee ||= 'messer';
    delete d.stash; delete d.inbox; delete d.bought;
  },
};
function migrate(d) {
  if (!d || typeof d !== 'object' || !(d.v >= 1)) throw new Error('Unbekanntes Format');
  if (d.v > SAVE_VERSION) throw new Error('Spielstand stammt aus einer neueren Version');
  while (d.v < SAVE_VERSION) { MIGRATIONS[d.v]?.(d); d.v++; }
  // Auffüllen fehlender Felder, defekte Werte abfangen
  const f = freshSave();
  for (const k in f) if (d[k] === undefined || d[k] === null) d[k] = f[k];
  for (const k of ['stats', 'skills', 'loadout']) d[k] = { ...(k === 'loadout' ? Object.fromEntries(SLOTS.map(s => [s, null])) : f[k]), ...d[k] };
  for (const k of ['euro', 'parts', 'nextRound']) if (!Number.isFinite(d[k])) d[k] = f[k];
  d.euro = Math.max(0, Math.floor(d.euro)); d.nextRound = Math.max(1, Math.floor(d.nextRound));
  d.character = sanitizeCfg(d.character);
  d.outfits = Array.from({ length: 6 }, (_, i) => d.outfits[i] ? sanitizeCfg(d.outfits[i]) : null);
  for (const id in d.owned) if (!known(id) || typeof d.owned[id] !== 'object') delete d.owned[id]; else d.owned[id] = { ...instOf(id), up: { ...d.owned[id].up } };
  for (const id of START_OWNED) d.owned[id] ||= instOf(id);
  for (const k of SLOTS) if (d.loadout[k] && (!d.owned[d.loadout[k]] || !fits(k, defOf(d.loadout[k])))) d.loadout[k] = null;
  if (!d.loadout.primary && !d.loadout.secondary) d.loadout.secondary = 'p8';
  if (!DIFFICULTY[d.diff]) d.diff = 'normal'; if (!Array.isArray(d.fresh)) d.fresh = []; d.streak = Math.max(0, d.streak | 0);
  return d;
}
function checksum(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
const enc = s => { const b = new TextEncoder().encode(s); let o = ''; for (const c of b) o += String.fromCharCode(c); return btoa(o); };
const dec = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));

export function createSave(events) {
  let data;
  const load = k => { const raw = storage.get(k); return raw ? migrate(JSON.parse(raw)) : null; };
  let isNew = false;
  try { data = load(KEY); } catch (e) {
    console.warn('[save] Hauptstand defekt, versuche Sicherung', e);
    try { data = load(KEY_BAK); } catch { /* */ }
  }
  if (!data) { data = freshSave(); isNew = true; }
  const api = {
    get data() { return data; },
    isNew, persistent: storage.persistent,
    commit() {
      const prev = storage.get(KEY);
      if (prev) storage.set(KEY_BAK, prev);
      data.savedAt = Date.now(); storage.set(KEY, JSON.stringify(data));
      events && events.emit('saved');
    },
    reset() { data = freshSave(); api.commit(); events && events.emit('saveLoaded'); },
    exportText() { const j = JSON.stringify(data); return 'ZS2-' + checksum(j) + '-' + enc(j); },
    importText(t) {
      try {
        const m = /^ZS2-([0-9a-z]+)-([A-Za-z0-9+/=]+)$/.exec(String(t).replace(/\s+/g, ''));
        if (!m) return { ok: false, error: 'Kein gültiger Spielstand-Text' };
        const j = dec(m[2]);
        if (checksum(j) !== m[1]) return { ok: false, error: 'Text ist unvollständig oder verändert' };
        data = migrate(JSON.parse(j)); api.commit(); events && events.emit('saveLoaded');
        return { ok: true };
      } catch (e) { return { ok: false, error: e.message }; }
    },
    // Einsatz abrechnen. Extrahiert: Geld, Beutewert und Funde bleiben. Gefallen: Beute weg, ein Rest Geld bleibt, eigene Ausrüstung immer.
    applyResult(s) {
      const st = data.stats, won = s.result === 'extracted';
      const sr = s.startRound || data.nextRound;
      const gain = Math.max(0, Math.round(s.kept ?? (won ? s.euro || 0 : (s.euro || 0) * .15)));
      st.runs++; st.kills += s.kills || 0; st.headshots += s.headshots || 0; st.bosses += s.bosses || 0; st.playTime += Math.round(s.time || 0);
      st.bestRound = Math.max(st.bestRound, s.round || 0); st.euroTotal += gain;
      data.euro += gain; data.shopSeed++;
      let items = [], finds = [], parts = 0;
      if (won) {
        st.extractions++; data.streak++;
        data.nextRound = Math.max(1, (s.round || sr) + 1);
        items = (s.bag || []).filter(b => known(b.id)); for (const b of items) parts += scrapParts(defOf(b.id), b); data.parts += parts;
        finds = (s.finds || []).filter(id => known(id) && !data.owned[id]); for (const id of finds) data.owned[id] = instOf(id); data.fresh = [...finds];
      } else {
        st.deaths++; data.streak = 0;
        data.nextRound = Math.max(1, sr - 3);
      }
      st.history.unshift({ t: Date.now(), result: s.result, round: s.round || 0, kills: s.kills || 0, euro: gain, time: Math.round(s.time || 0) });
      st.history.length = Math.min(st.history.length, 10);
      api.commit();
      return { gain, items, finds, parts, streak: data.streak, nextRound: data.nextRound };
    },
  };
  if (isNew) api.commit();
  return api;
}
export default createSave;
