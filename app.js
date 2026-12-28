// App-Fassung: Zwischenspeicher (sw.js) anmelden und auf dem iPhone zeigen, wie das Spiel auf den Home-Bildschirm kommt.
// Neue Versionen kommen beim nächsten Start von selbst, nie mitten im Einsatz.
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

// Der Zwischenspeicher (sw.js) holt bei jedem Start die neueste Version. Läuft die Seite schon länger, wird hier nachgesehen, ob es eine neuere gibt.
const laufend = import('./data/config.js').then(m => m.VERSION).catch(() => null);
const neueste = async () => { const r = await fetch('liste.json?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error(r.status); return (await r.json()).nummer; };
const probiert = v => { try { const a = sessionStorage.getItem('zs2.neu'); if (v) sessionStorage.setItem('zs2.neu', v); return a; } catch { return null; } };
// Neu laden. Kam beim letzten Versuch trotzdem der alte Stand, wird der ganze Zwischenspeicher verworfen. Der Spielstand liegt woanders und bleibt.
const neustart = async v => {
  if (probiert(v) === v) { try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const n of await caches.keys()) if (n.startsWith('zs2-')) await caches.delete(n); } catch { } location.replace(location.pathname + '?frisch=' + Date.now()); }
  else location.reload();
};
const anbieten = v => {
  if (document.querySelector('.apphint.neu')) return; const e = document.createElement('div'); e.className = 'apphint neu'; e.setAttribute('role', 'status');
  e.innerHTML = '<p><b>Es gibt eine neue Version.</b> Zum Aktivieren einmal neu starten.</p><button type="button" class="btn sm pri">Jetzt starten</button>';
  e.querySelector('button').onclick = () => neustart(v); document.body.append(e);
  const G = globalThis.ZS2; e.hidden = G?.ui?.mode !== 'menu'; G?.events.on('menu', ({ on }) => { e.hidden = !on; });
};
const nachsehen = async () => { try { const v = await neueste(); if (v !== await laufend) { await imMenue(); anbieten(v); } } catch { } };
// Knopf in den Einstellungen
globalThis.ZS2_APP = { async suchen() {
  let v; try { v = await neueste(); } catch { return 'Kein Netz, später erneut'; }
  if (v === await laufend) return 'Neueste Version läuft'; if (globalThis.ZS2?.session) { anbieten(v); return 'Bereit, startet im Menü'; }
  neustart(v); return 'Startet neu';
} };
document.addEventListener('visibilitychange', () => { if (!document.hidden) nachsehen(); });   // auf dem iPhone kommt die App oft nur aus dem Hintergrund zurück
imMenue().then(async G => { const v = await laufend, a = merken('zs2.version'); if (v && v !== a) { if (a || merken('zs2.fassung')) G.ui.toast('Version ' + v + ' ist aktiv.'); merken('zs2.version', v); } nachsehen(); });

if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let voll = false, da = false;
  sw.addEventListener('message', e => {
    if (e.data === 'zs2-lager') da = true; if (e.data === 'kein Platz') voll = true;
    if (e.data === 'vollstaendig') { voll = true; document.documentElement.dataset.offline = 'ja'; if (!merken('zs2.offline')) { merken('zs2.offline', '1'); if (globalThis.ZS2?.ui?.mode === 'menu') globalThis.ZS2.ui.toast('Fertig geladen. Das Spiel startet jetzt auch ohne Netz.'); } }
  });
  sw.startMessages?.();
  const anmelden = () => sw.register('sw.js', { updateViaCache: 'none' });
  anmelden().then(async r => {
    r.update().catch(() => { });
    // Klemmt noch der Zwischenspeicher einer Fassung bis 1.6.4 (er antwortet nicht), wird er abgemeldet und neu angelegt
    for (let i = 0; i < 6 && !da; i++) { await new Promise(f => setTimeout(f, 1500)); r.active?.postMessage('wer'); }
    if (!da) { await new Promise(f => setTimeout(f, 500)); if (!da) { await r.unregister().catch(() => { }); r = await anmelden(); } }
    await sw.ready; await imMenue(); const fuellen = () => { if (!voll) { r.active?.postMessage('fuellen'); setTimeout(fuellen, 60000); } }; fuellen();   // wiederholt, weil Browser lange Hintergrundarbeit abbrechen
  }).catch(e => console.warn('[App] kein Zwischenspeicher', e));
  navigator.storage?.persist?.().catch(() => { });
}
