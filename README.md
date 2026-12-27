# Zombie Slayer 2

Rundenbasierter 3D-Zombie-Shooter von schräg oben in einem verlassenen Atomkraftwerk, für iPhone, iPad und PC.

**Spielen:** https://fdstudios2k.github.io/Zombie-Slayer-2/

## Auf den Home-Bildschirm
- **iPhone und iPad:** Seite in Safari öffnen, „Teilen“ antippen, dann „Zum Home-Bildschirm“. Über das Symbol startet das Spiel im Vollbild.
- **PC (Chrome, Edge):** in der Adressleiste auf das Installieren-Symbol klicken.

Beim ersten Start lädt das Spiel rund 53 MB. Danach startet es auch ohne Netz, und bei Updates werden nur geänderte Dateien geladen. Eine neue Version wird nach dem Öffnen im Hintergrund geladen und ist beim nächsten Start aktiv (Hinweis „Neue Version ist aktiv“).

## Spielstand
Der Spielstand liegt im jeweiligen Gerät. Die App auf dem Home-Bildschirm und Safari haben getrennte Stände. Übertragen: Einstellungen, „Spielstand“, „Exportieren“, den Text auf dem anderen Gerät einfügen und „Importieren“ antippen.

## Steuerung
- **Touch:** linker Stick laufen, rechter Stick zielen und schießen, Tasten rechts für Waffe, Nachladen, Granate, Nahkampf und Rolle.
- **PC:** WASD und Maus. Alle Tasten stehen in den Einstellungen.

## Etwas ändern
| Was | Wo |
|---|---|
| Waffen, Gegner, Bosse, Gegenstände, Runden | `data/`, Anleitung in `docs/inhalte-aendern.md` |
| Texturen | gleichnamige Bilder in `assets/tex/` ersetzen (`_c` Farbe, `_n` Relief und Rauheit) |
| Figuren und ihre Dateien | `data/assets/chars.js`, `assets/chars/` |
| Qualitätsstufen | `data/quality.js`, Übersicht in `docs/effekte-je-qualitaetsstufe.md` |

**Nach jeder Änderung `python3 sw.py` ausführen und das Ergebnis mit hochladen.** Sonst bemerken bereits installierte Apps die Änderung nicht.

Lokal ansehen: `python3 -m http.server 8000`, dann http://localhost:8000 öffnen. Tests: `node dev/game-test.mjs`.

## Lizenzen
Fremde Bestandteile und ihre Quellen stehen in [LIZENZEN.md](LIZENZEN.md).
