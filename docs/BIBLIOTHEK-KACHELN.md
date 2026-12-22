# Bibliothek: Kacheln, große Kachel, Sortier-Menü, Auswahl-Leiste

Seit 1.0.31, nach Klaus' Gerätetest am 22.12.2026. Diese Seite sagt, was eine andere Pro-App übernehmen kann und was sie dafür liefern muss.

## Dateien

| Datei | Inhalt |
|---|---|
| `native/native-karten.js` | Kachelzeile, „⋯“-Blatt, große Kachel, Auswahl-Leiste, Foto-Filter |
| `native/native-karten.css` | alles zum Aussehen davon |
| `native/native-bibliothek.js` | Sortier-Menü: `SORT_WORT`, `MT`, `sortAuf`, `menueZeichnen`, `sortLage`, `sortBeschriften`; ruft `WPPKarten.anpassen()` nach jedem Zeichnen |
| `native/native-bibliothek.css` | Sortier-Menü: `.wpp-sort…`, `.wpp-sm-…` |
| `native/pro-copilot.js`, `.css` | ✦: Kacheln sind kein Hindernis, Rechnen erst 120 ms nach dem Rollen, Klassen `wpp-karte-offen` und `wpp-menue-offen` |
| `tools/native/test-karten.mjs`, `gegenprobe-karten.mjs`, `bibliothek-umgebung.mjs` (`fuenfzig`) | Proben mit 50 erfundenen Dokumenten |

## Was wiederverwendbar ist

Nichts davon ist heute ein byte-gleich übernehmbarer Baustein. Die Teile hängen an der Kartenstruktur des Workflow-Kerns.

**Große Kachel – gut übertragbar.** Übernehmen: `gross()`, `klein()`, `inKarte()` und die Zuhörer darunter, dazu der CSS-Block „Große Kachel“. Die App liefert:

- ein Raster (hier `#dokGitter`) mit Karten als direkten Kindern (`.dok[data-id]`), Karte `position: relative`, Raster `align-items: start`;
- in der Karte: Bildfläche (`.dok-bild`, Klick öffnet), Textteil (`.dok-info`, `.dok-name`), Auswahlkreis (`.dok-haken`), Knopfzeile (`.dok-akt`), „⋯“ (`.wpp-dok-mehr`);
- die erste Seite als Bild: `seiteEins(d, gefragt)` → `{ url }` (hier pdf.js über `WFP.DB.getFile`) und das Seitenverhältnis;
- Zustände: „es wird gezogen“ (`body.zieht`), „Auswahl läuft“ (`.wahl-an` am Raster), „Bibliothek sichtbar“ (`#sc-bib.on`), „Dialog offen“;
- einen Aufruf von `anpassen()` nach jedem Neuzeichnen, damit die große Karte stehen bleibt.

Das Raster bleibt stehen, weil der Zuwachs als negativer Rand wieder abgezogen wird. Erst messen, dann die Wachs-Bewegung einschalten (`wpp-still`), sonst stimmt die Lage nicht.

**Sortier-Menü – gut übertragbar.** Die App liefert: aktuelle Sortierung lesen und setzen (hier `EINST.sortierung`, `einstSpeichern()`), Zeitraum und Thema (hier `S.von`, `S.bis`, `S.thema`), „neu zeichnen“ und die Liste der Arten mit je einem Wort.

**Auswahl-Leiste – nur Aussehen und Regeln.** Sie formt die Leiste des Kerns um (`#wahlLeiste`, Knöpfe `data-wahl-…`, `#pruefAlle`). Übernehmen: eine Zeile, steht unter dem Kopf (`position: sticky`, Kopfhöhe als `--wpp-kopf-h`), am Handy nur Zeichen mit `aria-label`, Erklärsatz hinter ⓘ, Zähler-Knöpfe nur bei mehr als 0. Vorher prüfen, ob `body` eine feste Höhe hat: Dann bleibt nichts länger als eine Bildschirmhöhe stehen.

**Nur für Workflow PDF Pro:** Kachelzeile, ⚠ und Foto-Filter.

## Nicht gemessen

Tablet und Handy selbst, DeX mit Maus, Vorleser.
