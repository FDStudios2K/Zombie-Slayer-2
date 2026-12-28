"""Trägt alle Spieldateien mit Prüfsumme neu in liste.json ein. Nach jeder Änderung am Spiel aufrufen: python3 sw.py"""
import hashlib, json, os, re
R = os.path.dirname(os.path.abspath(__file__)); ORDNER = ['assets', 'css', 'data', 'src', 'vendor']; liste = {}
def lege(p): liste[os.path.relpath(p, R).replace(os.sep, '/')] = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]
for o in ORDNER:
    for d, _, files in os.walk(os.path.join(R, o)):
        for f in files:
            if not f.startswith('.'): lege(os.path.join(d, f))
for f in sorted(os.listdir(R)):
    if f in ('index.html', 'app.js', 'manifest.webmanifest') or re.fullmatch(r'icon-\d+\.png', f): lege(os.path.join(R, f))
v = hashlib.sha256(json.dumps(liste, sort_keys=True).encode()).hexdigest()[:12]; nr = re.search(r"VERSION = '([^']+)'", open(os.path.join(R, 'data', 'config.js'), encoding='utf8').read()).group(1)
open(os.path.join(R, 'liste.json'), 'w', encoding='utf8').write(json.dumps({'nummer': nr, 'fassung': v, 'dateien': liste}, sort_keys=True)); print(len(liste), 'Dateien, Version', nr, v)
