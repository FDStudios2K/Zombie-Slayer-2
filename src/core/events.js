// Kleiner Ereignis-Verteiler. on() liefert eine Abmelde-Funktion.
export function createEvents() {
  const map = new Map();
  const api = {
    on(name, fn) {
      let l = map.get(name);
      if (!l) map.set(name, l = []);
      l.push(fn);
      return () => api.off(name, fn);
    },
    once(name, fn) { const off = api.on(name, d => { off(); fn(d); }); return off; },
    off(name, fn) {
      const l = map.get(name); if (!l) return;
      const i = l.indexOf(fn);
      if (i >= 0) { const c = l.slice(); c.splice(i, 1); map.set(name, c); }   // Kopie: Abmelden während emit ist sicher
    },
    emit(name, data) {
      const l = map.get(name);
      if (l) for (let i = 0; i < l.length; i++) {
        try { l[i](data); } catch (e) { console.error('[events]', name, e); }
      }
      const any = map.get('*');
      if (any) for (let i = 0; i < any.length; i++) any[i]({ name, data });
    },
    clear() { map.clear(); },
  };
  return api;
}
export default createEvents;
