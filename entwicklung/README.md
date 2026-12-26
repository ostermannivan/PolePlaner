# 3D-Figuren von PolePlaner

Die App lädt nur den Ordner `figuren3d/`. Hier liegen die Quellen dazu.

- `posen.mjs`: Endpositionen (Richtungen von Armen und Beinen, Griffhöhen, Kontaktpunkte an der Stange)
- `ablauf.mjs`: Bewegungsabläufe je Figur (Einstieg, Position, Ausstieg) mit den Schritttexten
- `loeser.mjs`: rechnet eine Pose in Knochendrehungen um, `pruefe()` misst, ob die Stange im Körper steckt
- `opt.mjs`: schiebt die Endpositionen so zurecht, dass Kontakt da ist und nichts durchdringt
- `backen.mjs`: berechnet alle Zwischenbilder und schreibt `bewegung.bin`
- `src/`: Darstellung in der App (three.js)
- `modell/koerper.py`, `modell/tex.py`: Körper und Texturen aus MakeHuman (CC0)

Bauen: `npm install && ./alles.sh ../figuren3d` (für die Vorschaubilder wird Playwright gebraucht, Ort über `PLAYWRIGHT_ORT`).
Danach in `sw.js` `CACHE3D` erhöhen, sonst behalten die Handys die alten Bewegungen.

`modell/koerper.py` nur neu laufen lassen, wenn sich der Körper ändert. Nötig sind die MakeHuman-Daten
(Paket `makehuman-data` aus Ubuntu und das Grundmodell aus dem Projekt mpfb2) sowie `pip install bpy`. Die Pfade stehen oben im Skript.
