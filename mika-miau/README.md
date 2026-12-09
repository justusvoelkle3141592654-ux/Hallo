# Mika Miau – Das Wunder-Abenteuer

Ein Jump-and-Run für den Browser mit der Katze Mika. Reines HTML, CSS und
JavaScript (ES-Module) ohne Build-Schritt. Die 3D-Ansicht nutzt three.js, das im
Ordner `vendor/` mitgeliefert wird.

## Starten

Das Spiel muss über einen Webserver geladen werden, weil ES-Module nicht über
`file://` funktionieren. Zum Beispiel:

```
cd mika-miau
python3 -m http.server 8000
```

Danach im Browser `http://localhost:8000` öffnen. Der Spielstand wird im Browser
gespeichert (localStorage).

## Inhalt

- Sechs Level auf der Weltkarte „Katzeninsel“, von 1-1 Sonnenwiese bis 1-6
  Saugomat-Fabrik mit Endgegner
- Power-ups: Fisch (Mika wird groß), Wollknäuel (Knäuel werfen), Pusteblume
  (schweben), Milch (zehn Sekunden unverwundbar)
- Die Zauberminze löst ein Wunder aus: riesige Mika (1-1), Mondschwerkraft
  (1-2 und 1-5), kopfüber (1-3), Disco (1-4)
- Pro Level drei Pfotenmünzen und zwei Mondsteine
- Sieben Abzeichen, zwei davon von Anfang an, die übrigen im Laden
- Darstellung 2D oder 3D, Stil „Verspielt“ oder „Realistisch“, Grafikqualität
  „Niedrig“, „Mittel“, „Hoch“ oder „Ultra“
- Die 3D-Modelle (Katzen, Gegner, Gegenstände, Pflanzen) stammen aus dem
  Internet und sind frei lizenziert, siehe [CREDITS.md](CREDITS.md)
- Steuerung mit Tastatur, Gamepad oder Touch
- Bis zu vier Spieler an einem Computer: Jede Katze bekommt eigene, frei
  wählbare Tasten (Vorlagen WASD, Pfeiltasten, OKLÖ, IJKL, Ziffernblock) oder
  ein eigenes Gamepad. Einstellbar unter „Spieler & Tasten“.

## Steuerung

Standardtasten für eine Person. Im Mehrspieler-Modus gelten die Tasten, die
unter „Spieler & Tasten“ für jede Katze eingestellt sind; die Leertaste ist dort
nicht fest belegt.

| Taste | Aktion |
| --- | --- |
| ← → oder A D | Laufen |
| Leertaste, ↑ oder W | Springen (länger halten = höher) |
| Shift oder J | Rennen, mit Wollknäuel-Kraft: werfen |
| ↓ oder S | Ducken, in der Luft: Stampfer, in Katzentunnel kriechen |
| Esc oder P | Pause |
| Gamepad | Steuerkreuz/Stick, A springen, X/B rennen, Start Pause |

## Ordner

- `index.html`, `style.css`: Seite und Oberfläche
- `src/main.js`: Spielablauf (Menü, Karte, Level, Ergebnis)
- `src/world.js`, `src/player.js`, `src/entities.js`: Spiellogik und Physik
- `src/levels.js`: Level-Karten (Zeichenlegende am Dateianfang)
- `src/render2d.js`, `src/art2d/`: 2D-Grafik
- `src/render3d.js`: 3D-Ansicht
- `src/audio.js`: Musik und Klänge, live im Browser erzeugt
- `src/ui.js`, `src/input.js`, `src/save.js`, `src/config.js`, `src/credits.js`
- `assets/models/`: 3D-Modelle aus dem Internet, siehe [CREDITS.md](CREDITS.md)
- `vendor/`: three.js
- `tools/`: Hilfswerkzeuge

## Werkzeuge

- `node tools/check-levels.mjs [level]`: prüft mit der echten Spielphysik, ob
  jedes Level und jede Pfotenmünze erreichbar ist und ob bewegliche Plattformen
  durch Blöcke fahren
- `node tools/print-levels.mjs [level]`: zeigt die Level-Karten als Text und
  prüft einfache Regeln
- `tools/build-vendor.sh`: baut `vendor/three.bundle.min.js` aus dem npm-Paket
  `three` neu
- `tools/embed_textures.py`: bettet die Textur der Kenney-Modelle in die GLB-Datei ein
- `tools/preview-cat.html`, `tools/preview-level.html`: Vorschauseiten für die
  2D-Katze und die Level
