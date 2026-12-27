"""Trägt alle Spieldateien mit Prüfsumme neu in sw.js ein. Nach jeder Änderung am Spiel aufrufen: python3 sw.py"""
import hashlib, json, os, re
R = os.path.dirname(os.path.abspath(__file__)); ORDNER = ['assets', 'css', 'data', 'src', 'vendor']; liste = {}
def lege(p): liste[os.path.relpath(p, R).replace(os.sep, '/')] = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]
for o in ORDNER:
    for d, _, files in os.walk(os.path.join(R, o)):
        for f in files:
            if not f.startswith('.'): lege(os.path.join(d, f))
for f in sorted(os.listdir(R)):
    if f in ('index.html', 'app.js', 'manifest.webmanifest') or re.fullmatch(r'icon-\d+\.png', f): lege(os.path.join(R, f))
v = hashlib.sha256(json.dumps(liste, sort_keys=True).encode()).hexdigest()[:12]; p = os.path.join(R, 'sw.js'); s = open(p, encoding='utf8').read()
s = re.sub(r"const VERSION = '[^']*', DATEIEN = \{.*?\};", lambda _: f"const VERSION = '{v}', DATEIEN = {json.dumps(liste, sort_keys=True)};", s, count=1, flags=re.S)
s = s.replace('trägt tools/webversion.py ein', 'trägt sw.py ein'); open(p, 'w', encoding='utf8').write(s); print(len(liste), 'Dateien, Version', v)
