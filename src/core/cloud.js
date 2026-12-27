// Spielstand zusätzlich im Konto sichern, damit iPhone und PC denselben Stand haben. Läuft nur auf der veröffentlichten Seite
// (window.claude vorhanden); überall sonst passiert nichts und es gilt allein der Stand im Browser.
// Regel: der neuere Stand gewinnt. War der Browser beim Start leer, gewinnt immer der Stand aus dem Konto.
export function createCloud(G) {
  const S = G.save, fresh = S.isNew; let doc = null, timer = 0, busy = false, again = false, applying = false, waiting = null;
  const state = { on: false, last: 0 };
  async function init() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]); if (!db || !user) return;
      const id = await user.id(); if (!id) return; const d = db.doc('data/users/' + id + '/stand');
      const snap = await d.get(); if (snap.metadata?.fromCache) return;                       // nur echter Stand zählt, sonst nichts überschreiben
      doc = d; state.on = true; const r = snap.exists ? snap.data() : null;
      if (r?.text && (fresh || (r.t || 0) > (S.data.savedAt || 0))) { waiting = r.text; apply(); } else push();
    } catch (e) { console.warn('[Konto] kein Abgleich', e && e.message || e); }
  }
  function apply() { if (!waiting || G.session) return; const t = waiting; waiting = null; applying = true; const r = S.importText(t); applying = false; if (r.ok) { G.ui?.U?.reload?.(); G.ui?.toast?.('Spielstand aus deinem Konto geladen'); } }
  async function push() {
    if (!doc || waiting) return; if (busy) { again = true; return; } busy = true;
    try { await doc.set({ t: S.data.savedAt || Date.now(), text: S.exportText() }); state.last = Date.now(); } catch (e) { console.warn('[Konto] Sichern fehlgeschlagen', e && e.message || e); }
    busy = false; if (again) { again = false; later(); }
  }
  function later() { clearTimeout(timer); timer = setTimeout(push, 2500); }
  G.events.on('saved', () => { if (!applying) { waiting = null; later(); } }); G.events.on('menu', ({ on }) => { if (on) apply(); });
  addEventListener('pagehide', () => { if (doc && !busy) push(); });
  init(); return state;
}
