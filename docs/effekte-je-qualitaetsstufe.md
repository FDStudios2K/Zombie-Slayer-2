# Zombie Slayer 2 – Grafik: Welche Effekte auf welcher Stufe aktiv sind

Alle Werte stehen als Daten in `data/quality.js` und lassen sich dort ändern.

| Effekt | Niedrig | Mittel (iPhone 15 Pro, iPad) | Hoch (PC) |
|---|---|---|---|
| Auflösung (Obergrenze) | 0,6 Mio. Pixel | 1,15 Mio. Pixel | 3,7 Mio. Pixel |
| Dynamische Auflösung | ja, bis 60 % | ja, bis 60 % | ja, bis 55 % |
| Kantenglättung | FXAA | FXAA + leichte Schärfung | MSAA 4x |
| Taschenlampe mit Lampenmuster und weichen Schatten | 512er Schattenkarte | 1024er | 2048er |
| Weitere schattenwerfende Lampen | – | – | 1–2 (je nach Grafikkarte) |
| Gleichzeitige echte Lichter (Lampen, Feuer, Scheinwerfer) | 3 | 5 | 8 |
| Lichtblitze (Mündungsfeuer, Explosion) | 1 | 2 | 3 |
| Aufhelllicht am Spieler | ja | ja | ja |
| Abdunklung außerhalb der Sichtlinie | ja | ja | ja |
| Umgebungsverdeckung (SSAO) | – | halbe Auflösung, 6 Proben | halbe Auflösung, 14 Proben |
| Kontaktschatten unter Figuren | 48 | 72 | 140 |
| Pfützen und nasser Boden | Glanzlichter | gespiegelte Leuchtquellen | echte Spiegelung der Szene + Leuchtquellen |
| Regenringe in Pfützen¹ | – | ja | ja |
| Lichtkegel, Bodennebel, Lampenschein | 5 Schritte, ohne Schatten | 10 Schritte, mit Schatten im Kegel | 22 Schritte, mit Schatten, feiner |
| Staub im Lichtkegel | 60 | 140 | 360 Teilchen |
| Regen / Aufprallspritzer (nur im Freien) | 700 / 120 | 1700 / 320 | 4200 / 900 |
| Mündungsfeuer, Leuchtspur, Hülsen | ja (40 Hülsen bleiben) | ja (80) | ja (200) |
| Blut: Schlieren, Tropfen, Nebel, Boden- und Wandspuren | ja, 45 % Teilchen | ja, 75 % | ja, 100 % |
| Bleibende Spuren (Blut, Einschüsse, Brand) – älteste blenden aus | 140 | 320 | 700 |
| Fleischstücke | 24 | 48 | 110, mit Schatten |
| Leichen gleichzeitig | 10 | 18 | 36 |
| Partikelebene | halbe Auflösung | 60 % | volle Auflösung |
| Feuer, Rauch, Explosion, Säure, Dampf | ja, weniger Teilchen | ja | ja |
| Strahlen, Blitze, Laser, Bodenmarkierungen | ja | ja | ja |
| HDR, ACES, Bloom, kühles Grading, Vignette, Filmkorn | ja (4 Bloom-Stufen) | ja (5) | ja (6) |
| Blut am Bildrand, Strahlungsrauschen, kurze Farbsäume bei Treffern | ja | ja | ja |
| Dezenter Tilt-Shift | – | – | ja |
| Figuren-Detailstufen, Normalmaps² | nah 7 m, ohne Normalmap | nah 9 m | nah 14 m |

### Ultra (nur PC, Version 1.5)
Wie „Hoch“, dazu:

| Effekt | Hoch | Ultra |
|---|---|---|
| Auflösung (Obergrenze) | 3,7 Mio. Pixel | 8,3 Mio. Pixel (4K) |
| Schattenkarte der Taschenlampe | 2048er | 4096er, weicherer Rand |
| Schattenkarte der Raumlampen | 1024er | 2048er |
| Echte Lichter / Lichtblitze | 8 / 3 | 9 / 4 |
| Lichtkegel und Nebel | 24 Schritte | 28 Schritte |
| Spiegelung in Pfützen | halbe Auflösung | 60 % |
| Regen / Spritzer / Staub | 4200 / 900 / 360 | 6000 / 1300 / 600 |
| Bleibende Spuren, Hülsen, Fleischstücke, Leichen | 700 / 200 / 110 / 36 | 1200 / 320 / 160 / 60 |

Auf „Hoch“ und „Ultra“ haben Böden und Wände echte Tiefe in Rissen und Fugen und eine zweite, feine Struktur aus der Nähe. Die detaillierten Waffen (bis 50 000 Dreiecke im Menü, 12 000 bis 20 000 im Spiel) lädt jeder PC, die Handyfassung behält die einfachen.

¹ In der Karte rechnet das Kartenmaterial die Ringe auf allen Stufen selbst. ² Werte für crowd.js.

## Automatische Erkennung
1. Gerät: Touch-Geräte starten auf Mittel, schwache auf Niedrig. PC: Regeln nach GPU-Name (`GPU_RULES`).
2. Nur PC: kurzer Messlauf beim Laden (8 Bilder). Zu langsam = eine Stufe tiefer, sehr schnell = eine Stufe höher.
3. Im Spiel: erst sinkt die Auflösung. Reicht das im Automatik-Modus nach einigen Sekunden nicht, wechselt das Spiel eine Stufe tiefer.
4. Umschalten von Hand jederzeit: `G.gfx.setQuality('low'|'mid'|'high'|'auto')`.

## Aufwand je Bild (Testkarte, 36 Zombies, Dauerfeuer und Explosion)
| Stufe | Zeichenaufrufe | Dreiecke |
|---|---|---|
| Niedrig | 76 | 92 000 |
| Mittel | 89 | 151 000 |
| Hoch | 144 | 638 000 |

Gemessen in einer Testumgebung ohne Grafikkarte: Die Zahl der Aufrufe ist verlässlich, **Bildraten auf echten Geräten sind noch nicht gemessen**. Während des Spiels kamen im Test keine neuen Shader-Übersetzungen (Ruckler) hinzu.

## Große Horde im fertigen Spiel (Zombies und Mutanten gemischt, Dauerfeuer)
Rechenzeit = Spiellogik, KI und Animation je Bild auf dem Testrechner. Bei 60 fps stehen je Bild 16,7 ms zur Verfügung.

| Stufe | Gegner | Rechenzeit im Mittel | langsamstes 1 % | Zeichenaufrufe | Dreiecke |
|---|---|---|---|---|---|
| Niedrig | 30 / 60 / 100 | 0,9 / 0,8 / 0,9 ms | 2,0 / 1,8 / 2,5 ms | 89 / 95 / 107 | 0,29 / 0,46 / 0,66 Mio. |
| Mittel | 30 / 60 / 100 | 1,0 / 1,0 / 0,9 ms | 5,5 / 2,3 / 1,7 ms | 86 / 94 / 100 | 0,35 / 0,58 / 0,84 Mio. |
| Hoch | 30 / 60 / 100 | 1,3 / 0,8 / 1,2 ms | 6,7 / 1,9 / 4,9 ms | 208 / 210 / 277 | 1,3 / 2,1 / 3,3 Mio. |

Die Grafikkarten-Seite lässt sich hier nicht messen. Echte Bildraten zeigt der Benchmark in der Sandbox (30, 60 und 100 Zombies, je 6 Sekunden) auf dem jeweiligen Gerät.

### Neu in 1.5
| Effekt | Niedrig, Mittel | Hoch, Ultra am PC |
|---|---|---|
| Fotorealistische Requisiten (Fässer, Kisten, Regale, Laborgeräte) | einfache Fassung | ja |
| Tiefenzeichnung, mehr Kontrast und Farbe in der Endbearbeitung | nein | ja |
| Texturen der Gegner | 1024 | 2048, Bosse 4096 |
| Gegner nah detailliert bis | 7 m / 15 m | 14 m / 20 m |
| Figuren brennen dicht an Lampen nicht mehr aus | ja | ja |

### Neu in 1.6
| Effekt | Niedrig, Mittel | Hoch, Ultra am PC |
|---|---|---|
| Bewegliche Finger, Waffe an der Schulter, eigener Griff je Waffe | ja | ja |
| Neue Köpfe von Viktor und Lena | ja | ja |
| Haare und Bart aus einzelnen Strähnen | nur im Menü | nur im Menü |
