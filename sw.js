// Zombie Slayer 2: Zwischenspeicher für die App. Diese Datei enthält bewusst keine Dateiliste und kann beim Installieren nicht scheitern.
// Was aktuell ist, steht in liste.json (Pfad -> Prüfsumme). Sie wird bei jedem Start frisch vom Server geholt, deshalb startet immer die neueste Version.
// Jede Datei liegt unter ihrer Prüfsumme im Speicher: Nach einem Update lädt das Gerät nur, was sich geändert hat. Ohne Netz gilt die letzte vollständige Liste.
const LAGER = 'zs2-dateien', url = p => new URL(p, registration.scope).href;
const summe = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join('');
const lager = async f => { try { return await f(await caches.open(LAGER)); } catch { } };   // Speicher voll oder gesperrt: dann geht alles direkt übers Netz
const gemerkt = n => lager(async c => { const r = await c.match(url(n)); return r && r.json(); });
const merke = (n, l) => lager(c => c.put(url(n), new Response(JSON.stringify(l))));
const platz = (p, h) => url(p) + '?h=' + h;

let liste = null;
async function vomServer() { const r = await fetch(url('liste.json') + '?t=' + Date.now(), { cache: 'no-store' }), l = r.ok && await r.json(); if (!l || !l.dateien) throw new Error('keine Liste'); return l; }
async function start() {   // Seite wird geöffnet: neueste Liste, bei schlechtem Netz nach vier Sekunden die gespeicherte
  const netz = vomServer().then(l => { liste = l; merke('_aktuell', l); return l; });
  try { await Promise.race([netz, new Promise((_, n) => setTimeout(n, 4000))]); }
  catch { const l = await gemerkt('_liste') || await gemerkt('_aktuell'); if (l) liste = l; else await netz.catch(() => { }); }
}
const bereit = async () => liste ||= await gemerkt('_aktuell') || await vomServer().catch(() => null);

const zuegig = (u, o) => { const a = new AbortController(), t = setTimeout(() => a.abort(), 12000); return fetch(u, { ...o, signal: a.signal }).finally(() => clearTimeout(t)); };   // antwortet der Server zwölf Sekunden gar nicht, neu versuchen statt ewig warten
async function vomNetz(p, h) {   // geprüft, sonst ungeprüft (Server stellt gerade um) und dann nicht gespeichert
  let r = await zuegig(url(p) + '?v=' + h).catch(() => zuegig(url(p) + '?v=' + h + '&n=1')), letzte = null;
  for (let i = 0; i < 2; i++) {
    if (r.ok) { const b = await r.arrayBuffer(), a = new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } }); if (await summe(b) === h) return [a, true]; letzte = a; }
    if (!i) r = await fetch(url(p), { cache: 'no-store' });
  }
  return [letzte || r, false];
}
async function datei(p, l, e) {
  const h = l.dateien[p], k = platz(p, h), da = await lager(c => c.match(k)); if (da) return da;
  try { const [r, gut] = await vomNetz(p, h); if (gut) { const zwei = r.clone(); e?.waitUntil(lager(c => c.put(k, zwei))); } return r; }
  catch (f) { const a = await gemerkt('_liste'), r = a?.dateien[p] && await lager(c => c.match(platz(p, a.dateien[p]))); if (r) return r; throw f; }
}

// Alles für den Start ohne Netz laden (ohne die 52 MB feiner Waffen und Requisiten, die holt nur der PC bei Bedarf), danach alte Stände löschen
async function fuellen() {
  const l = await bereit(); if (!l) return 'spaeter'; const pfade = Object.keys(l.dateien).filter(p => !p.startsWith('assets/weapons/hd/') && p !== 'assets/maps/scans.glb'), c = await caches.open(LAGER), offen = [];
  for (const p of pfade) if (!await c.match(platz(p, l.dateien[p]))) offen.push(p);
  if (offen.length) { const s = await navigator.storage?.estimate?.().catch(() => null); if (s && s.quota - s.usage < 3e8) return 'kein Platz'; }
  await Promise.all([0, 1, 2, 3].map(async () => { for (let p; (p = offen.shift());) { const [r, gut] = await vomNetz(p, l.dateien[p]); if (!gut) throw new Error(p); await c.put(platz(p, l.dateien[p]), r); } }));
  await merke('_liste', l); const gut = new Set(Object.entries(l.dateien).map(([p, h]) => platz(p, h))); if (liste === l) for (const k of await c.keys()) if (k.url.includes('?h=') && !gut.has(k.url)) await c.delete(k);
  return 'vollstaendig';
}
const alte = async () => (await caches.keys()).filter(n => n.startsWith('zs2-') && n !== LAGER);
const aufraeumen = async () => { try { for (const n of await alte()) await caches.delete(n); } catch { } };

addEventListener('install', () => { skipWaiting(); });
addEventListener('activate', e => e.waitUntil((async () => {
  let a = []; try { a = await alte(); } catch { } await clients.claim();
  if (a.length) for (const f of await clients.matchAll({ type: 'window' })) f.navigate(f.url).catch(() => { });   // Umstieg von einer Fassung bis 1.6.4: offenes Fenster gleich mit der neuen Version laden
})()));
let laeuft = null;
addEventListener('message', e => {
  if (e.data === 'wer') e.source?.postMessage('zs2-lager');
  if (e.data === 'fuellen') e.waitUntil((laeuft ||= fuellen()).then(m => e.source?.postMessage(m)).catch(() => { }).finally(() => { laeuft = null; }));
});
addEventListener('fetch', e => {
  const u = new URL(e.request.url), basis = new URL(registration.scope); if (e.request.method !== 'GET' || u.origin !== basis.origin || !u.pathname.startsWith(basis.pathname)) return;
  const p = decodeURIComponent(u.pathname.slice(basis.pathname.length)) || 'index.html'; if (p === 'liste.json' || p === 'sw.js' || u.searchParams.has('frisch')) return;
  const seite = e.request.mode === 'navigate' && p === 'index.html';
  e.respondWith((async () => { if (seite) { await start(); e.waitUntil(aufraeumen()); } const l = await bereit(); return l && p in l.dateien ? datei(p, l, e) : fetch(e.request); })());
});
