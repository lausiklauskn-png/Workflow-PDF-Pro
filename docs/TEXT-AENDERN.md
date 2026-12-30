# „Text ändern“ (für 1.0.33, WPP-B4 für Klaus über HS-WPP, 22.12.2026)

Klaus tippt eine Zeile an, sie wird zu bearbeitbarem Text in möglichst gleicher Schrift, der alte Text verschwindet. Beim Lesen genügt ein Doppeltipp; das Werkzeug **Text ändern** steht in der Leiste direkt unter OCR. Jede Zeile ist zart umrandet; Tipp → schreiben an Ort und Stelle, ✓ oder Enter, × oder Esc. Leer lassen löscht die Zeile. Ein Tipp auf eine andere Zeile übernimmt, was geschrieben ist. Geänderte Zeilen lassen sich jederzeit wieder ändern.

Zwei getrennte Arten: **sichtbaren Text ändern** (ab Werk) und **nur die Textschicht berichtigen** („Nur Suchtext berichtigen“ hinter „Aa“, nur an Scans; solange es an ist, sagt es die Eingabe): dann ändert sich kein Bildpunkt, nur was Suche, Kopieren und Vorlesen lesen (Verleser). Vor einem digital unterschriebenen PDF fragt die App, bevor etwas geschrieben wird.

**Baustein:** gerechnet wird in `native/textkern/` (eigenständig, ohne DOM und App, `SCHNITTSTELLE.md`, Pin `HERKUNFT.json`, nach jeder Änderung `node tools/native/textkern-pins.mjs --schreiben`; `prepare-web` bricht bei Abweichung ab). Quelle ist dieses Repo, andere Apps übernehmen den Ordner byte-gleich. Bedienung und Ablage dieser App: `native/pro-text-aendern.js`. Größe rund 7,4 MB (Schriften).

## Direkt beim Lesen: Zeile doppelt antippen (1.0.33)

- **Doppeltipp (Maus: Doppelklick) auf eine Zeile** öffnet sie sofort zum Schreiben, die Schreibmarke steht an der getippten Stelle. Unten geht kein Fenster auf. ✓, Enter oder ein Tipp daneben übernimmt, × und Esc verwirft; danach „Rückgängig“ im Hinweis. Der einfache Tipp ändert nie etwas.
- **Neben der Schrift** zoomt der Doppeltipp wie bisher; beim Markieren, beim Setzen von Feldern und mit zwei Fingern bleibt alles wie es war.
- **Seite noch nicht gelesen:** die App liest nur diese Seite (auch bei ausgeschaltetem OCR, der Schalter bleibt aus), an der Stelle steht „Seite wird gelesen …“, dann geht die Zeile auf (`WPPOcr.seiteLesen`).
- **Liest die Texterkennung gerade**, hält sie nach der laufenden Seite an, solange eine Zeile offen ist, und liest 4 s danach weiter (`WPPOcr.halten`). Sonst schriebe sie ihren Stand vom Anfang zurück und die Suche fände wieder den alten Text.
- **Kleine Schrift** (unter 13 px): die Ansicht holt die Zeile heran (Ziel 16 px, höchstens 300 %) und steht danach wieder wie vorher; lange Zeilen rollen mit der Schreibmarke. ✓ und × stehen an der nächsten Stelle ohne Schrift, neben der Werkzeugleiste und über der Bildschirmtastatur.
- **Werkzeug „Text ändern“** steht direkt unter OCR: damit sind alle Zeilen umrandet und ein einfacher Tipp genügt; „Original zurück …“ steht dort.
- Nach dem ersten Lesen sagt die App einmal je Gerät: „Text erkannt. Zeile doppelt antippen zum Ändern.“ (`wpp_text_hinweis_v1`).

Ungemessen: ob die Bildschirmtastatur nach dem Lesen einer Seite von selbst aufgeht (sonst einmal in die Zeile tippen).

## Grundsatz: herausnehmen, nicht abdecken

Ein Kasten über dem alten Text ließe ihn darunter liegen – such- und kopierbar, und der Prüfkern meldet dann zu Recht „unsichtbaren Text“. Darum ändert die App die Datei selbst.

| Seite | Weg | Was sonst passiert |
|---|---|---|
| mit echtem Text | `native/textkern/text-kern.js` liest die Textoperatoren (auch in Formularobjekten), nimmt genau die geänderten Zeichen heraus (gleich breiter Vorschub) und setzt den neuen Text direkt hinter denselben Textblock, mit derselben Lage, Neigung und Farbe | Grund, Verlauf, Linien, Bilder und Nachbartext werden nicht berührt |
| Scan mit gelesenem Text | `native/textkern/text-bild.js` ersetzt nur die Schriftpunkte der geänderten Wörter durch das gemessene Papier (Farbe, Verlauf, Körnung). JPEG ohne Neukomprimierung: nur berührte Blöcke werden neu gerechnet. Darüber echter Text; der alte unsichtbare Text der Erkennung fällt weg | Linien, Nachbarn und unveränderte Wörter bleiben der Scan |
| beides nicht sicher möglich | **Notweg**, nur nach Rückfrage: diese eine Seite wird als Bild (200 dpi) neu aufgebaut, der übrige Text liegt unsichtbar darüber | verloren: scharfe Schrift beim Vergrößern, kleinere Datei. Andere Seiten bleiben gleich |

Mit heraus kommen auch Kopien des alten Worts: Fettdruck durch Versatz, unsichtbarer Text an derselben Stelle, Vorlesetext (`ActualText`, `Alt`), alter Seiteninhalt und frühere Fassungen, die als verwaiste Objekte in der Datei lägen.

**Prüfung vor dem Ablegen** (`pruefen`): alter Text weg, neuer lesbar, außerhalb der Stelle kein Bildpunkt anders. Sonst wird nichts abgelegt, sondern der Notweg angeboten (dort entfällt der Bildvergleich, weil die ganze Seite neu ist).

## Schrift

1. Die eingebettete Schrift selbst, wenn alle nötigen Zeichen im Dokument schon vorkommen (Teilschriften enthalten andere nicht).
2. Sonst eine maßgleiche Ersatzschrift aus `native/textkern/schriften/`: Liberation Sans/Serif/Mono (Arial, Times New Roman, Courier New) und Carlito (Calibri), je normal/fett/kursiv, mit Kyrillisch; dazu DejaVu Sans (ähnlich Verdana, Teilmenge, 180 KB) für breite Schriften. Gewählt nach Name und Merkmalen der alten Schrift, in der Breite angeglichen, eingebettet nur mit den benutzten Zeichen (wenige KB).
3. Am Scan wird die Schrift durch Vergleich ermittelt (zwölf Kandidaten über die alten Buchstaben gelegt), dazu Größe, Breite, Grundlinie, Neigung und Farbe. Ob fett, entscheidet die gemessene Strichstärke; Beträge und einzelne Wörter richten sich nach der längsten Zeile der Seite. Schräg oder Schreibmaschine nur, wenn es klar besser passt als gerade.
4. Schief eingelegte Scans (bis 4°): die Zeilen werden entlang ihrer Steigung gebildet, sonst zerfallen lange. Bringt der Scan eine fremde Textschicht mit, zählen Anfang, Ende und Wortgrenzen der gedruckten Schrift, nicht die der Schicht (sie ist oft schmaler; sonst bliebe ein Rest der alten Schrift stehen).

Lage: linksbündig bleibt der unveränderte Anfang stehen; rechtsbündige und mittige Zeilen bleiben es. Reicht der Platz bis zum Nachbartext, zur Linie oder zum Rand nicht, fragt die App: „Enger setzen“ (mit der Prozentzahl; die ganze Zeile gleichmäßig, bis 80 % der Breite, dann bis 75 % der Größe) oder kürzen. Still angeglichen werden höchstens 3 %.

## Rückweg

Jeder Schritt hat „Rückgängig“ (Hinweis, Leiste, Strg+Z; bis 20 Schritte, solange nichts anderes geändert wurde). Die Datei vor der ersten Textänderung bleibt als `‹id›~vorText` liegen: „Original zurück …“. Sie geht beim Löschen mit weg und in die Sicherung (Fassung 5, `docs/SICHERUNG-UND-HINTERGRUND.md`), **nicht** in Teilen oder Ausgabe.

Zusammenspiel mit „PDF ohne Reste“ (`native/native-pdf-rein.js`), damit in dieser zweiten Fassung nichts weiterlebt, was der Nutzer entfernt hat:

- Seite gelöscht, umgeordnet oder gedreht: Original und Vermerk `d.wppText` gehen weg, „Original zurück“ wird nicht mehr angeboten. „Rückgängig“ der Seiten legt beides Byte für Byte zurück. Nur angehängte Seiten: das Original bleibt aufgehoben.
- Notiz oder Markierung entfernt oder geändert: dieselbe Anmerkung geht auch aus dem Original (`kopienNachziehen` in `native/native-dokument.js`), „Rückgängig“ legt sie auch dort zurück. Neue Striche kommen nicht hinein. Die Fassung vor der Texterkennung (`~vorOcr`) gilt nach so einer Änderung ohnehin nicht mehr und wird gelöscht.
- Sicherung: ohne passendes Original geht auch der Vermerk nicht mit.
- Auf dem Gerät bleibt der alte Text für „Original zurück“ also erhalten, bis das Original zurückgeholt oder das Dokument gelöscht ist.

## Zustand der Texterkennung

Unter dem Dokumentnamen steht dauerhaft: „Text schon enthalten“ · „Text erkannt ✓ (alle 5 Seiten)“ · „Noch nicht gelesen – jetzt lesen“ (Knopf, schaltet OCR ein) · „2 von 5 nicht gelesen – jetzt lesen“ · während des Lesens „Text wird gelesen, Seite 2 von 5“. Am Handy (bis 600 px) die Kurzform „T✓“ bzw. der Knopf „Text lesen“. Ein Tipp auf den Zustand sagt kurz, was er heißt („Die PDF bringt ihren Text mit. Du kannst darin suchen, markieren und kopieren.“). DE/EN/RU/AR (`textStand` in `native/native-ocr.js`).

## Grenzen

- Zeile für Zeile, kein Umfließen eines Absatzes; zwei Zeilen zu einer machen geht nur von Hand.
- Verschlüsselte PDFs: nicht möglich, die App sagt es. Digital unterschriebene: Rückfrage, weil die Unterschrift danach ungültig ist.
- Arabisch, Hebräisch, Chinesisch u. Ä. haben keine Ersatzschrift; fehlende Zeichen werden genannt, nichts wird still ersetzt.
- Als Kurven gezeichnete Schrift, CMYK-, Fax- und JPEG-2000-Bilder: nur Notweg.
- Titel, XMP und Lesezeichen ziehen mit, wenn der alte Wortlaut auf keiner Seite mehr steht. Anhänge und Notizen fasst die App nicht an, sie sagt aber, dass er dort noch steht.
- Eine seitengroße Aufnahme mit etwas echtem Text (Eingangsstempel) gilt dem Kern ab 20 Zeichen als „hat Text“ und wird nicht gelesen: dann ist nur der Stempel änderbar (Folgeauftrag Kern, `OCR_LEER`).
- Am Scan gilt als Linie nur, was überall dünn ist oder in einer Wortlücke weiterläuft (`istLinie`); vorher blieb in kleiner Schrift ein feiner Strich an den Füßen der alten Buchstaben stehen (Probe J). Eine Unterstreichung, die ein einzelnes Wort berührt und genau so breit ist wie es, geht beim Ändern mit weg.
- Erkennt der Vergleich Schrift, fett oder kursiv falsch, gibt es noch keine Auswahl von Hand.
- Handschrift am Scan bekommt eine Druckschrift.
- Nicht am Gerät geprüft, nicht an echten fremden Dokumenten.

## Proben

`npm run test:text-aendern` (CI-Job `text-aendern`, an der ausgegebenen Datei, einer davon der Baustein allein in Node; Q, R, S, U suchen alten Text in rohen Bytes, entpackten Strömen und Lesetext, auch der geteilten Datei), Sicherung in `test-sicherung-vorocr.mjs`, Gegenprobe `npm run test:text-aendern-gegenprobe`. Prüfdateien erfunden: `tools/native/muster-text/erzeugen.py`; `scan-schief.pdf` und `scan-schicht.pdf` aus Familienbüro Pro (5c20c04). Fotos: `docs/vorschau/1.0.33/`.

**Schrift am Scan erkennen (CI-Befund, 22.12.2026):** die Kandidaten kommen immer aus den mitgelieferten Dateien. In kleiner Größe rückt das Gerät Buchstaben aber je nach Einstellung ins Pixelraster, dann gewann eine falsche Schrift (fette statt normale). Jetzt werden sie groß gezeichnet und verkleinert (`schriftRaten`); mit drei verschiedenen Einstellungen kommen auf drei Stellen gleiche Werte heraus. Probe AA. Die Tippfläche „T✓“ am Handy hat Reserve, unabhängig von der Schrift des Geräts.

**Schrift von Hand (1.0.33):** neben ✓ × steht „Aa“. Es öffnet fünf Schriftarten (ohne Füßchen, mit Füßchen, Schreibmaschine, wie Calibri, breit wie Verdana) und fett, kursiv; gewählt ist, was erkannt wurde. Die Wahl gilt für die geänderten Wörter, bei gleichem Text für die ganze Zeile; zurückgestellt ist keine Änderung. Am Scan wird die Schrift beim Öffnen der Zeile erkannt (`schriftErkennen`). Kein Umfließen ganzer Absätze. Probe BB, Gegenprobe +5.

## Mit der Maus, eigene Rechnung ändern (30.12.2026, Klaus am Tablet mit Maus)

- **„Nur der Text im Hintergrund ändert sich“:** nachgestellt an durchsuchbaren Scans, deren Text als normale oder weiße Schrift hinter dem Seitenbild liegt. Der Baustein hielt ihn für sichtbar, änderte ihn und meldete Erfolg, ohne dass sich ein Bildpunkt änderte. Jetzt gilt er als Textschicht, geändert wird das Bild (Probe DC, zehn Arten). Zweiter Weg dorthin war der Knopf „Bild bleibt“ neben ✓ (siehe oben).
- **Feld wie die Seite:** Größe, Grundlinie und Breite im Feld kommen aus dem Baustein (`setzen`), nicht aus der Höhe des Rahmens; bis gemessen ist, bleibt die Seite selbst zu sehen. Breite auf 2 %, Grundlinie auf 1 px genau (Probe DA, Zoom 0,6–2).
- **Scan:** Strichstärke und Größe der Nachbarwörter, rechtsbündige Beträge bleiben in ihrer Spalte, ein nicht gelesenes „€“ dahinter bleibt genau einmal stehen (Probe DB).
- **Fehlt der Texterkennung eine Ziffer am Rand** („88,1“ statt „88,10“), wird nicht „Enger setzen“ angeboten, sondern abgelehnt und gesagt, warum: sonst bliebe die gedruckte „0“ neben der neuen Zahl. Geprüft wird bei Zahlen bis eine Schriftgröße neben dem Wort; ausgenommen sind nur „€“ und Tabellenlinien, im Zweifel wird abgelehnt (`zifferFrei`, Proben DG, DH).
- **Weiße Schrift im farbigen Kasten** über einem Seitenbild (Tabellenkopf) bleibt sichtbarer Text; „Nur Suchtext berichtigen“ bricht ab, wenn die Seite danach anders aussähe; „Seite als Bild“ behält den ganzen übrigen Suchtext (Probe DF).
- **Hinweis** „Text geändert · Rückgängig“: läge er auf der geänderten Zeile, steht er oben (Probe DD).
- **Zoom:** Strg + Mausrad (auch Spreizen auf dem Touchpad) auf die Stelle unter dem Zeiger, Strg + / − / 0; vor „− 100 % +“ steht eine Lupe (`native/native-dokument.js`, Probe 8 in `test-dokument-131.mjs`).
- **Vertrag, Police, Bedingungen** (im Namen oder als Überschrift): vor der ersten Änderung einmal je Dokument und Sitzung ein Hinweis, keine Sperre (`istVertrag`, Probe DE).
- **Grenzen:** sehr kleine Schrift in schwachen Scans (9 pt bei 150 dpi) kann noch falsch fett oder in fremder Schriftart erkannt werden, dann hilft „Aa“. Text über zwei Bildstreifen geht nur mit dem Notweg. Nicht am Gerät geprüft, nicht an echten Dokumenten.
