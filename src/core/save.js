// Versionierter Spielstand. Reine Logik, läuft auch in node (Fallback-Speicher).
import { defaultCfg, sanitizeCfg } from '../../data/characters.js';
import { START_STASH, START_LOADOUT, START_EURO, START_PARTS } from '../../data/shop.js';
import { SKILLS, EMERGENCY, known, defOf } from '../ui/catalog.js';
import { autoPlace } from '../ui/grid.js';

const KEY = 'zs2.save', KEY_BAK = 'zs2.save.bak';
export const SAVE_VERSION = 1;
export const SLOTS = ['primary', 'secondary', 'melee', 'vest', 'helmet', 'backpack', 'belt1', 'belt2', 'talisman'];

// localStorage kann im Sandbox-iframe werfen -> Arbeitsspeicher
const mem = new Map();
export const storage = {
  persistent: (() => { try { localStorage.setItem('zs2.t', '1'); localStorage.removeItem('zs2.t'); return true; } catch { return false; } })(),
  get(k) { try { const v = localStorage.getItem(k); if (v !== null) return v; } catch { /* */ } return mem.get(k) ?? null; },
  set(k, v) { mem.set(k, v); try { localStorage.setItem(k, v); return true; } catch { return false; } },
  del(k) { mem.delete(k); try { localStorage.removeItem(k); } catch { /* */ } },
};

let seq = 0;
export const newUid = () => Date.now().toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.floor(Math.random() * 1296).toString(36).padStart(2, '0');
export const makeInst = (id, extra) => ({ uid: newUid(), id, ...extra });
const clone = o => JSON.parse(JSON.stringify(o));

export function freshSave() {
  const d = {
    v: SAVE_VERSION, euro: START_EURO, parts: START_PARTS, nextRound: 1,
    character: defaultCfg('p_soldat'), outfits: [null, null, null, null, null, null], unlocked: {},
    stash: { cols: 10, rows: 16, items: [] }, inbox: [],
    loadout: Object.fromEntries(SLOTS.map(s => [s, null])),
    skills: Object.fromEntries(Object.keys(SKILLS).map(s => [s, 0])),
    stats: { runs: 0, extractions: 0, deaths: 0, kills: 0, headshots: 0, bestRound: 0, bosses: 0, euroTotal: 0, playTime: 0, history: [] },
    shopSeed: 1, bought: {}, created: Date.now(),
  };
  for (const s in START_LOADOUT) d.loadout[s] = makeInst(START_LOADOUT[s].id, START_LOADOUT[s]);
  for (const it of START_STASH) stow(d, makeInst(it.id, it));
  return d;
}
function stow(d, inst) {
  delete inst.x; delete inst.y; delete inst.r;
  if (!autoPlace(d.stash, inst)) d.inbox.push(inst);
}

// Migrationen: Index n hebt Version n auf n+1.
const MIGRATIONS = {
  // 1: d => { ...; }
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
  if (!Array.isArray(d.stash.items)) d.stash = f.stash;
  d.stash.items = d.stash.items.filter(i => i && known(i.id) && i.uid);
  for (const k of SLOTS) if (d.loadout[k] && !known(d.loadout[k].id)) d.loadout[k] = null;
  if (!Array.isArray(d.inbox)) d.inbox = [];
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
    stow(inst) { stow(data, inst); },
    // Notausrüstung: nie ohne Waffe in den Einsatz
    emergencyKit() {
      const L = data.loadout;
      if (L.primary || L.secondary) return false;
      L.primary = makeInst(EMERGENCY.primary.id, { emergency: true });
      L.backpack ||= makeInst(EMERGENCY.backpack.id);
      L.belt1 ||= makeInst(EMERGENCY.belt[0].id, { n: EMERGENCY.belt[0].n });
      api.commit(); return true;
    },
    applyResult(s) {
      const st = data.stats, won = s.result === 'extracted';
      const sr = s.startRound || data.nextRound;
      const gain = won ? Math.round(s.euro || 0) : Math.round((s.euro || 0) * .15);
      st.runs++; st.kills += s.kills || 0; st.headshots += s.headshots || 0; st.bosses += s.bosses || 0; st.playTime += Math.round(s.time || 0);
      st.bestRound = Math.max(st.bestRound, s.round || 0); st.euroTotal += gain;
      data.euro += gain; data.shopSeed++;
      let items = [];
      if (won) {
        st.extractions++;
        data.nextRound = Math.max(1, (s.round || sr) + 1);
        // Waffen aus dem Einsatz zurück auf die Plätze, Rest ins Lager
        if (s.weapons) {
          data.loadout.primary = data.loadout.secondary = null;
          const free = ['primary', 'secondary'];
          data.loadout.melee = null;
          for (const w of s.weapons) { const i = clone(w); i.uid ||= newUid();
            if (defOf(i.id).cls === 'nahkampf') { if (data.loadout.melee) stow(data, i); else data.loadout.melee = i; continue; } if (i.emergency) { delete i.emergency; if (s.weapons.length > 1) continue; } const k = free.shift(); if (k) data.loadout[k] = i; else stow(data, i); }
        }
        if (s.belt) { data.loadout.belt1 = s.belt[0] ? { uid: newUid(), ...s.belt[0] } : null; data.loadout.belt2 = s.belt[1] ? { uid: newUid(), ...s.belt[1] } : null; }
        items = (s.bag || []).map(b => ({ uid: newUid(), ...clone(b) }));
        for (const i of items) stow(data, i);
      } else {
        st.deaths++;
        data.nextRound = Math.max(1, sr - 3);
        for (const k of SLOTS) data.loadout[k] = null;
      }
      st.history.unshift({ t: Date.now(), result: s.result, round: s.round || 0, kills: s.kills || 0, euro: gain, time: Math.round(s.time || 0) });
      st.history.length = Math.min(st.history.length, 10);
      api.emergencyKit(); api.commit();
      return { gain, items, nextRound: data.nextRound };
    },
  };
  if (isNew) api.commit();
  return api;
}
export default createSave;
