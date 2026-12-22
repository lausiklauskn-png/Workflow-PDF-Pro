# „Text ändern“ (1.0.31, WPP-B4 für Klaus über HS-WPP, 22.12.2026)

Klaus tippt eine Zeile an, sie wird zu bearbeitbarem Text in möglichst gleicher Schrift, der alte Text verschwindet. Werkzeug: Dokument → **Ausfüllen → Text ändern**. Jede Zeile ist zart umrandet; Tipp → schreiben an Ort und Stelle, ✓ oder Enter, × oder Esc. Leer lassen löscht die Zeile. Ein Tipp auf eine andere Zeile übernimmt, was geschrieben ist. Geänderte Zeilen lassen sich jederzeit wieder ändern.

## Grundsatz: herausnehmen, nicht abdecken

Ein Kasten über dem alten Text ließe ihn darunter liegen – such- und kopierbar, und der Prüfkern meldet dann zu Recht „unsichtbaren Text“. Darum ändert die App die Datei selbst.

| Seite | Weg | Was sonst passiert |
|---|---|---|
| mit echtem Text | `native/pro-text-kern.js` liest die Textoperatoren (auch in Formularobjekten), nimmt genau die geänderten Zeichen heraus (gleich breiter Vorschub) und setzt den neuen Text direkt hinter denselben Textblock, mit derselben Lage, Neigung und Farbe | Grund, Verlauf, Linien, Bilder und Nachbartext werden nicht berührt |
| Scan mit gelesenem Text | `native/pro-text-bild.js` ersetzt nur die Schriftpunkte der geänderten Wörter durch das gemessene Papier (Farbe, Verlauf, Körnung). JPEG ohne Neukomprimierung: nur berührte Blöcke werden neu gerechnet. Darüber echter Text; der alte unsichtbare Text der Erkennung fällt weg | Linien, Nachbarn und unveränderte Wörter bleiben der Scan |
| beides nicht sicher möglich | **Notweg**, nur nach Rückfrage: diese eine Seite wird als Bild (200 dpi) neu aufgebaut, der übrige Text liegt unsichtbar darüber | verloren: scharfe Schrift beim Vergrößern, kleinere Datei. Andere Seiten bleiben gleich |

Mit heraus kommen auch Kopien des alten Worts: Fettdruck durch Versatz, unsichtbarer Text an derselben Stelle, Vorlesetext (`ActualText`, `Alt`), alter Seiteninhalt und frühere Fassungen, die als verwaiste Objekte in der Datei lägen.

**Prüfung vor dem Ablegen** (`pruefen`): alter Text weg, neuer lesbar, außerhalb der Stelle kein Bildpunkt anders. Sonst wird nichts abgelegt, sondern der Notweg angeboten (dort entfällt der Bildvergleich, weil die ganze Seite neu ist).

## Schrift

1. Die eingebettete Schrift selbst, wenn alle nötigen Zeichen im Dokument schon vorkommen (Teilschriften enthalten andere nicht).
2. Sonst eine maßgleiche Ersatzschrift aus `native/schriften/`: Liberation Sans/Serif/Mono (Arial, Times New Roman, Courier New) und Carlito (Calibri), je normal/fett/kursiv, mit Kyrillisch. Gewählt nach Name und Merkmalen der alten Schrift, in der Breite angeglichen, eingebettet nur mit den benutzten Zeichen (wenige KB).
3. Am Scan wird die Schrift durch Vergleich ermittelt (zehn Kandidaten über die alten Buchstaben gelegt), dazu Größe, Grundlinie, Neigung und Farbe.

Lage: linksbündig bleibt der unveränderte Anfang stehen; rechtsbündige und mittige Zeilen bleiben es. Reicht der Platz bis zum Nachbartext, zur Linie oder zum Rand nicht, wird bis 80 % enger, dann bis 75 % kleiner gesetzt, darunter heißt es „zu lang“.

## Rückweg

Jeder Schritt hat „Rückgängig“ (Hinweis, Leiste, Strg+Z; bis 20 Schritte, solange nichts anderes geändert wurde). Die Datei vor der ersten Textänderung bleibt als `‹id›~vorText` liegen: „Original zurück …“ (nicht mehr, wenn sich die Seitenzahl geändert hat). Sie geht beim Löschen mit weg und in die Sicherung (Fassung 5, `docs/SICHERUNG-UND-HINTERGRUND.md`), **nicht** in Teilen oder Ausgabe.

## Zustand der Texterkennung

Unter dem Dokumentnamen steht dauerhaft: „Text schon enthalten“ · „Text erkannt ✓ (alle 5 Seiten)“ · „Noch nicht gelesen – jetzt lesen“ (Knopf, schaltet OCR ein) · „2 von 5 nicht gelesen – jetzt lesen“ · während des Lesens „Text wird gelesen, Seite 2 von 5“. DE/EN/RU/AR (`textStand` in `native/native-ocr.js`).

## Grenzen

- Zeile für Zeile, kein Umfließen eines Absatzes; zwei Zeilen zu einer machen geht nur von Hand.
- Verschlüsselte PDFs: nicht möglich, die App sagt es. Digital unterschriebene: Rückfrage, weil die Unterschrift danach ungültig ist.
- Arabisch, Hebräisch, Chinesisch u. Ä. haben keine Ersatzschrift; fehlende Zeichen werden genannt, nichts wird still ersetzt.
- Als Kurven gezeichnete Schrift, CMYK-, Fax- und JPEG-2000-Bilder: nur Notweg.
- Lesezeichen und Dateiangaben (Titel) mit dem alten Wortlaut bleiben unverändert.
- Handschrift am Scan bekommt eine Druckschrift.
- Nicht am Gerät geprüft, nicht an echten fremden Dokumenten.

## Proben

`npm run test:text-aendern` (CI-Job `text-aendern`, 9 Teile an der ausgegebenen Datei), Gegenprobe `npm run test:text-aendern-gegenprobe`. Prüfdateien erfunden: `tools/native/muster-text/erzeugen.py`. Fotos: `docs/vorschau/1.0.31/`.
