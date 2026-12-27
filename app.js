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
  const sw = navigator.serviceWorker, hatte = !!sw.controller; let neu = false;
  sw.addEventListener('controllerchange', () => { if (neu) location.reload(); });
  sw.addEventListener('message', e => { if (e.data === 'vollstaendig') { document.documentElement.dataset.offline = 'ja'; if (!merken('zs2.offline')) { merken('zs2.offline', '1'); if (globalThis.ZS2?.ui?.mode === 'menu') globalThis.ZS2.ui.toast('Fertig geladen. Das Spiel startet jetzt auch ohne Netz.'); } } });
  sw.register('sw.js').then(async r => {
    if (r.waiting && hatte) { neu = true; r.waiting.postMessage('umschalten'); return; }
    const bereit = await sw.ready; await imMenue(); bereit.active.postMessage('fuellen');
  }).catch(e => console.warn('[App] kein Zwischenspeicher', e));
  navigator.storage?.persist?.().catch(() => { });
}
