// Lädt Modelle und andere Binärdaten (.glb, .bin). In der Entwicklung liegen sie roh neben dem Spiel.
// Die Webversion aus tools/webversion.py liefert dieselben Daten als Base64 in <name>.json, weil manche Seiten nur Text, Bilder und Ton ausliefern.
const AS_JSON = globalThis.document?.querySelector('meta[name="zs2-bin"]')?.content === 'json';
function unbase64(s) {
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s).buffer;
  const t = atob(s), n = t.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = t.charCodeAt(i); return u.buffer;
}
export async function fetchBin(url) {
  const u = AS_JSON ? url + '.json' : url, r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status);
  return AS_JSON ? unbase64((await r.json()).base64) : r.arrayBuffer();
}
