# Spielinhalte ändern

Alle Inhalte und Zahlen stehen in `data/`. Du änderst dort Einträge, der Code bleibt unberührt. Jede Datei erklärt oben ihre Felder.

| Datei | Inhalt |
|---|---|
| `config.js` | Spieler, Zielhilfe, Punkte, Drops, Geld, Trefferwucht, Obergrenzen |
| `weapons.js` | Waffen, Granaten, Verstärker, Elemente |
| `enemies.js` | 8 Zombies, Kriecher, 8 Mutanten |
| `bosses.js` | 5 Bosse mit Phasen und Schwachstellen |
| `rounds.js` | Zahl, Leben und Tempo je Runde, Mischung |
| `items.js` | Ausrüstung, Gürtel, Beute |
| `perks.js`, `powerups.js`, `quest.js` | Automaten, Powerups, Mission und Extraktion |

## Neue Waffe
1. In `weapons.js` einen ähnlichen Eintrag kopieren und die id ändern (nur Kleinbuchstaben, Ziffern, Unterstrich).
2. Werte anpassen. `cost` ist der Preis an der Wand, `box` die Häufigkeit in der Kiste.
3. Modell unter derselben id in `data/assets/` eintragen, Ton in `data/sounds.js`.

`unique` wählt die Sonderwirkung der dritten Stufe. Zur Wahl stehen: `nthCrit, ricochet, killReload, frenzy, shockwave, dragon, boomPellets, chainKill, deathBurst, execute, lifesteal, rampUp, pierceGrow, cluster, scorched, spin, storm, meltdown`.

## Neuer Gegner
Eintrag in `enemies.js` kopieren, id ändern, Bausteine unter `parts` mischen. Beispiel: ein Springer, der beim Tod platzt.
```js
z_springer: { name: 'Springer', model: 'z_arbeiter', family: 'zombie', hp: 0.8, dmg: 30, speed: 1.1, r: 0.36, h: 1.8,
  scale: 1, mass: 1, stagger: 0.1, points: 1.5, money: 'special',
  spawn: { from: 6, weight: 6, grow: 0.5, max: 3 },
  clips: { idle: 'idle_z', walk: ['walk_z1'], run: ['run_z1'], sprint: ['sprint_z'] },
  parts: [
    { t: 'leap', min: 4, max: 9, wind: 0.7, dur: 0.5, dmg: 35, r: 1.5, cd: 6 },
    { t: 'melee', range: 1.3, dmg: 1, wind: 0.4, cd: 1, arc: 95, clips: ['atk_z1'] },
    { t: 'burst', r: 2, dmg: 30, kind: 'acid', delay: 0.4 }] },
```
- `wind` ist die Ankündigung in Sekunden. Unter 0,35 wirkt ein Angriff unfair.
- Austauschen: im alten Eintrag nur `model` ändern oder `spawn.weight` auf 0 setzen.

## Neuer Boss
Wie ein Gegner, aber in `bosses.js` mit `phases`. Danach die id in `BOSS_ORDER` eintragen; das ist die Reihenfolge der Bossrunden.

## Neuer Gegenstand
Eintrag in `items.js` kopieren. `kind` bestimmt den Platz, `weight` die Häufigkeit, `value` den Verkaufswert, `score` macht die Gegner härter.

## Schwierigkeit
- Leben und Tempo der Gegner: `rounds.js`
- Gleichzeitige Gegner am Anfang: `limits.aliveByRound` in `config.js`
- Heilung und Schonzeit nach Treffern: `player.regenDelay`, `player.hitGrace`
- Wie stark gute Ausrüstung die Gegner härter macht: `THREAT` in `config.js`

## Prüfen
```
node dev/game-test.mjs                         alle Waffen, Gegner, Bosse, Stationen, Mission
node dev/game-sim.mjs 12 25 1 1 mittel start   12 Läufe mit Testspieler, Balance je Runde
```
Neue Waffen, Gegner und Bosse testet der erste Befehl von selbst mit. Ausprobieren geht auch im Spiel im Sandbox-Modus.

Ein ganz neuer Baustein kommt als Funktion in `PARTS` (`src/game/enemies.js`), eine neue Waffenwirkung in `UNIQUES` (`src/game/weapons.js`).
