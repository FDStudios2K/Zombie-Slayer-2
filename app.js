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

if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker, hatte = !!sw.controller; let neu = false, reg = null;
  sw.addEventListener('controllerchange', () => { if (neu) location.reload(); });
  sw.addEventListener('message', e => { if (e.data === 'vollstaendig') { document.documentElement.dataset.offline = 'ja'; if (!merken('zs2.offline')) { merken('zs2.offline', '1'); if (globalThis.ZS2?.ui?.mode === 'menu') globalThis.ZS2.ui.toast('Fertig geladen. Das Spiel startet jetzt auch ohne Netz.'); } } });
  const wechseln = () => { neu = true; reg.waiting.postMessage('umschalten'); };
  // Fertig geladene neue Version anbieten, im Einsatz erst zurück im Menü
  const anbieten = () => {
    if (!hatte || document.querySelector('.apphint.neu')) return;
    const e = document.createElement('div'); e.className = 'apphint neu'; e.setAttribute('role', 'status');
    e.innerHTML = '<p><b>Neue Version ist geladen.</b> Zum Aktivieren einmal neu starten.</p><button type="button" class="btn sm pri">Jetzt starten</button>';
    e.querySelector('button').onclick = () => { if (reg.waiting) wechseln(); else location.reload(); }; document.body.append(e);
    const G = globalThis.ZS2; e.hidden = G?.ui?.mode !== 'menu'; G?.events.on('menu', ({ on }) => { e.hidden = !on; });
  };
  const beobachten = w => { if (!w) return; const p = () => { if (w.state === 'installed') imMenue().then(anbieten); }; w.addEventListener('statechange', p); p(); };
  // Knopf in den Einstellungen
  globalThis.ZS2_APP = { async suchen(melden) {
    if (!reg) return 'Nicht möglich'; if (reg.waiting && hatte) { wechseln(); return 'Startet neu'; }
    try { await reg.update(); } catch { return 'Kein Netz, später erneut'; }
    const w = reg.installing || reg.waiting; if (!w) return 'Neueste Version läuft';
    melden('Update wird geladen'); while (w.state === 'installing') await new Promise(r => setTimeout(r, 300));
    if (w.state === 'redundant') return 'Abgebrochen, nochmal'; if (reg.waiting && hatte) wechseln(); return 'Startet neu';
  } };
  sw.register('sw.js').then(async r => {
    reg = r; if (r.waiting && hatte) { wechseln(); return; }
    r.addEventListener('updatefound', () => beobachten(r.installing)); beobachten(r.installing);
    // Auf dem iPhone kommt die App oft nur aus dem Hintergrund zurück, ohne neu zu starten: dann hier nach Updates sehen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => { }); });
    const bereit = await sw.ready, G = await imMenue(); bereit.active.postMessage('fuellen'); r.update().catch(() => { });
    const fassung = (await caches.keys()).filter(n => n.startsWith('zs2-')).pop(), vorher = merken('zs2.fassung');
    if (hatte && !r.installing && !r.waiting && fassung !== vorher) G.ui.toast('Neue Version ist aktiv.');
    if (!r.installing && !r.waiting) merken('zs2.fassung', fassung);
  }).catch(e => console.warn('[App] kein Zwischenspeicher', e));
  navigator.storage?.persist?.().catch(() => { });
}
