// App-Fassung: Zwischenspeicher (sw.js) anmelden und auf dem iPhone zeigen, wie das Spiel auf den Home-Bildschirm kommt.
// Eine fertig geladene neue Version wird beim nächsten Start übernommen, nie mitten im Einsatz.
const merken = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { return null; } };
const imMenue = () => new Promise(r => { const t = setInterval(() => { if (globalThis.ZS2?.ui?.mode === 'menu') { clearInterval(t); r(globalThis.ZS2); } }, 500); });

const alsApp = navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (!alsApp && apple && !merken('zs2.apphinweis')) imMenue().then(G => {
  const e = document.createElement('div'); e.className = 'apphint'; e.setAttribute('role', 'note');
  e.innerHTML = '<p><b>Als App spielen:</b> In Safari „Teilen“ antippen, dann „Zum Home-Bildschirm“. Danach immer über das Symbol starten, denn App und Safari haben getrennte Spielstände.</p><button type="button" class="btn sm">Verstanden</button>';
  e.querySelector('button').onclick = () => { merken('zs2.apphinweis', '1'); e.remove(); }; document.body.append(e);
  G.events.on('menu', ({ on }) => { e.hidden = !on; });
});

// Welche Fassung läuft gerade, und welche liegt auf dem Server? (config.js wird dafür am Browserspeicher vorbei geholt)
const nummer = t => t.match(/VERSION = '([^']+)'/)?.[1], laufend = import('./data/config.js').then(m => m.VERSION).catch(() => null);
const vomServer = async () => { const r = await fetch('data/config.js?frisch=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return nummer(await r.text()); };
const ohneSpeicher = { async suchen() {   // privates Fenster oder gesperrter Speicher: es gibt nichts zu aktualisieren, nur neu zu laden
  try { return await vomServer() === await laufend ? 'Neueste Version läuft' : 'Bitte Strg+Umschalt+R drücken'; } catch { return 'Kein Netz, später erneut'; }
} };
globalThis.ZS2_APP = ohneSpeicher;

if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let neu = false, reg = null, voll = false, beruehrt = false;
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => { beruehrt = true; }, { once: true, capture: true });
  sw.addEventListener('controllerchange', () => { if (neu) location.reload(); });
  sw.addEventListener('message', e => { if (e.data === 'vollstaendig') { voll = true; document.documentElement.dataset.offline = 'ja'; if (!merken('zs2.offline')) { merken('zs2.offline', '1'); if (globalThis.ZS2?.ui?.mode === 'menu') globalThis.ZS2.ui.toast('Fertig geladen. Das Spiel startet jetzt auch ohne Netz.'); } } });
  // Umschalten und neu laden. Klemmt der alte Zwischenspeicher (er lädt noch), wird er abgemeldet: Der nächste Start kommt dann frisch vom Server. Der Spielstand liegt woanders und bleibt.
  const wechseln = () => { if (neu) return; neu = true; stop(); reg.active?.postMessage('anhalten'); reg.waiting?.postMessage('umschalten'); setTimeout(async () => { await reg.unregister().catch(() => { }); location.reload(); }, 5000); };
  // Geladene neue Version: direkt nach dem Start gleich übernehmen, sonst anbieten (im Einsatz erst zurück im Menü)
  const anbieten = () => {
    if (!reg.waiting || neu) return; if (!beruehrt && globalThis.ZS2?.ui?.mode === 'menu') { wechseln(); return; }
    if (document.querySelector('.apphint.neu')) return;
    const e = document.createElement('div'); e.className = 'apphint neu'; e.setAttribute('role', 'status');
    e.innerHTML = '<p><b>Neue Version ist geladen.</b> Zum Aktivieren einmal neu starten.</p><button type="button" class="btn sm pri">Jetzt starten</button>';
    e.querySelector('button').onclick = wechseln; document.body.append(e);
    const G = globalThis.ZS2; e.hidden = G?.ui?.mode !== 'menu'; G?.events.on('menu', ({ on }) => { e.hidden = !on; });
  };
  const beobachten = w => { if (!w) return; const p = () => { if (w.state === 'installed') imMenue().then(anbieten); }; w.addEventListener('statechange', p); p(); };
  const fertig = async w => { while (w.state === 'installing') await new Promise(r => setTimeout(r, 200)); return w.state !== 'redundant'; };
  // Knopf in den Einstellungen
  const suchen = async melden => {
    for (let i = 0; i < 3; i++) {   // bricht das Laden ab, geht es beim nächsten Versuch dort weiter
      try { if (!reg.waiting) await reg.update(); } catch { return 'Kein Netz, später erneut'; }
      const w = reg.waiting || reg.installing; if (!w) break; melden('Update wird geladen');
      if (await fertig(w)) { if (globalThis.ZS2?.session) { anbieten(); return 'Geladen, startet im Menü'; } wechseln(); return 'Startet neu'; }
    }
    // Nichts zu installieren. Läuft in diesem Fenster trotzdem noch ein alter Stand, hilft neu laden.
    try { const v = await vomServer(); if (v === await laufend) return 'Neueste Version läuft'; if (!globalThis.ZS2?.session && nummer(await (await fetch('data/config.js')).text()) === v) { location.reload(); return 'Startet neu'; } return 'Update kommt in wenigen Minuten'; } catch { return 'Kein Netz, später erneut'; }
  };
  sw.register('sw.js').then(async r => {
    reg = r; globalThis.ZS2_APP = { suchen }; const erste = !r.active; if (r.waiting) { wechseln(); return; }
    r.addEventListener('updatefound', () => { if (r.active) beobachten(r.installing); }); if (!erste) beobachten(r.installing);
    // Auf dem iPhone kommt die App oft nur aus dem Hintergrund zurück, ohne neu zu starten: dann hier nach Updates sehen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); });
    if (!erste) r.update().catch(() => { });
    await sw.ready; const G = await imMenue(), fuellen = () => { if (!voll) { r.active?.postMessage('fuellen'); setTimeout(fuellen, 60000); } }; fuellen();   // wiederholt, weil Browser lange Hintergrundarbeit abbrechen
    const fassung = await laufend, vorher = merken('zs2.version'); if (fassung && fassung !== vorher) { if (vorher || merken('zs2.fassung')) G.ui.toast('Version ' + fassung + ' ist aktiv.'); merken('zs2.version', fassung); }
  }).catch(e => console.warn('[App] kein Zwischenspeicher', e));
  navigator.storage?.persist?.().catch(() => { });
}
