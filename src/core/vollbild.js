// Vollbild: Knopf im Menü, Schalter in Einstellungen und Pause, Tasten F11 und Alt+Eingabe.
// Esc bleibt "Pause": Browser mit Tastensperre (Chrome, Edge, Opera) reichen Esc durch, Esc gedrückt halten verlässt das Vollbild.
export function createFullscreen(G) {
  const d = document, r = d.documentElement, S = G.settings;
  const el = () => d.fullscreenElement || d.webkitFullscreenElement || null, req = r.requestFullscreen || r.webkitRequestFullscreen, out = d.exitFullscreen || d.webkitExitFullscreen;
  let own = false;                                            // Verlassen kam von uns, nicht vom Browser
  const F = {
    can: !!req && (d.fullscreenEnabled ?? d.webkitFullscreenEnabled ?? false) && !matchMedia('(display-mode: fullscreen)').matches,
    get on() { return !!el(); },
    async set(v) {
      if (!F.can || v === F.on) return F.on;
      try { if (v) { await req.call(r, { navigationUI: 'hide' }); } else { own = true; await out.call(d); } } catch (e) { own = false; G.events.emit('fullscreen', { on: F.on, error: true }); }
      return F.on;
    },
    toggle: () => F.set(!F.on),
    // Einsatzstart: Vollbild wieder aufnehmen, wenn es zuletzt an war (braucht den Klick auf "Einsatz starten")
    resume() { if (S.fullscreen && !F.on) F.set(true); },
  };
  const change = () => {
    const on = F.on; if (S.fullscreen !== on) S.set('fullscreen', on);
    if (on) navigator.keyboard?.lock?.(['Escape']).catch(() => { }); else navigator.keyboard?.unlock?.();
    if (!on && !own) G.events.emit('appHidden');              // Browser hat das Vollbild beendet (Esc): Spiel anhalten statt weiterlaufen lassen
    own = false; G.events.emit('fullscreen', { on });
  };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(n, change);
  addEventListener('keydown', e => { if (e.code === 'F11' && !e.repeat || e.altKey && e.code === 'Enter' && !e.repeat) { if (!F.can) return; e.preventDefault(); e.stopImmediatePropagation(); F.toggle(); } }, true);
  return F;
}
export default createFullscreen;
