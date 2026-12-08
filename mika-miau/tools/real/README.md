# Realistischer Stil: Werkzeuge

Alle Dateien in `assets/real/` und `assets/models/polyhaven/` stammen von Poly Haven
(https://polyhaven.com, CC0) und wurden mit diesen Skripten aufbereitet. Blender wird nicht
gebraucht.

1. `node tools/real/fetch.mjs` lädt Himmel (HDRI), Texturen und Modelle in einen Arbeitsordner,
   `node tools/real/alpha.mjs <id>...` die Alpha-Masken der Pflanzen.
2. `sh tools/real/props.sh <arbeitsordner> assets/models/polyhaven` verkleinert die Modelle.
3. Pflanzen: `node tools/impostor/make.mjs` rendert jede Pflanze von vorne (Farbe, Normalen,
   Tiefe), `python3 tools/impostor/finish.py` macht daraus Bilder,
   `python3 tools/real/atlas.py <bilder> assets/real/plants` packt sie in drei Texturseiten.
4. `python3 tools/real/sky.py <arbeitsordner>/hdris assets/real/sky` schneidet die Himmelsbilder
   passend zur Spielkamera zu und erzeugt die kleinen Panoramen für das Licht.
5. Texturen: `textures/<id>/<id>_{diff,nor,arm}_1k.jpg` werden als
   `assets/real/tex/<id>/{diff,nor,arm}.jpg` kopiert (`arm` auf 512 px verkleinert).

Im Spiel lädt `src/real/assets.js` die Dateien pro Welt nach, `src/real/scenery.js` baut daraus
Boden, Pflanzen, Landschaft und Himmel.
