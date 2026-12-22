# PDFs ohne Reste (`native/pro-pdf-rein.js`, Fassung 5)

Quelle ist dieses Repo; andere Apps übernehmen die Datei byte-gleich (Prüfsumme `native/pro-pdf-rein-herkunft.json`, nach jeder Änderung
`FASSUNG` erhöhen und `node tools/native/pdf-rein-pins.mjs --schreiben`). Grundsatz: **Im Zweifel nichts wegnehmen und es sagen.**

## Anschluss
Skript laden, vor oder nach pdf-lib, auch doppelt (die neuere Fassung gilt). Ab dann räumt jedes `PDFDocument.save()` und `saveAsBase64()` auf.
Als CommonJS-Modul zusätzlich `speichernUmhuellen(pdfLib)`. Der Baustein braucht nur pdf-lib und bringt keine Texte mit.

**Beim Speichern** meldet er jeden Grund:
`WFPPdfRein.melden = function (grund, info) { … }` mit `info = { seiten, objekte, doc, fehler }`. Gespeichert ist trotzdem alles.
Gründe hier: `rest` (Aufräumen gescheitert, oder eine weggelassene Seite ist noch erreichbar), `gemeinsam`, `verschluesselt`.
`beiFehler = function (fehler) { … }` ist der ältere Name und wird weiter gerufen (`fehler.grund`).

**Schon gespeicherte Dateien** vor dem Weitergeben: `await WFPPdfRein.bytes(bytes, PDFLib, { seiten, geaendert, herausgenommen })`
→ `{ bytes, geaendert, grund, verdacht, bericht }`. Schreibt nie irgendwohin. Ist `verdacht` wahr und `grund` nicht leer, vor dem Weitergeben warnen.

| `grund` | Bedeutung | Datei |
|---|---|---|
| `''` | nichts gefunden oder bereinigt | wie sie war oder bereinigt |
| `unterschrieben` | trägt eine Unterschrift | unberührt |
| `verschluesselt` | nicht lesbar ohne Passwort | unberührt |
| `unlesbar` | pdf-lib kann sie nicht öffnen | unberührt |
| `gegenpruefung` | bereinigt sähe eine Seite anders aus, oder ein fehlerhaftes Objekt hält eine gelöschte Seite fest | unberührt |
| `gemeinsam` | in Ressourcen, die sich Seiten teilen, kann noch ein Bild einer weggelassenen Seite liegen | übriges bereinigt |
| `angehaengt` | ein anderes Programm hat Änderungen angehängt, darin stecken noch frühere Seiten oder Inhalte | unberührt |
| `rest` | nur beim Speichern, siehe oben | gespeichert |

Eigene, gerade bereinigt geschriebene Bytes erkennt `WFPPdfRein.istSauber(bytes)`; sie müssen beim nächsten Lesen nicht noch einmal geprüft werden.
Objekte, die erst NACH `save()` in dasselbe geladene Dokument gehängt werden, dürfen sich nicht auf vorher unbenutzte Objekte stützen: die sind dann weg.

## Die Hülle `native/native-pdf-rein.js`
Bereinigt alte Dateien beim ersten Lesen über `WFP.DB.getFile` und legt sie ab. Einstellungen vorher als `window.WPPPdfRein = { … }` oder später mit
`WPPPdfRein.einstellen({ … })`:
- `zurueckschreiben` (ab Werk an): bereinigte Datei in der Dateifolge des Dokuments ablegen, nur wenn dort noch dieselben Bytes liegen. Mit `false` wird
  `WPPDateiFolge` nie angefasst; fehlt `WPPDateiFolge`, wird auch ohne die Einstellung nur bereinigt gelesen.
- `hinweis` (ab Werk an): eigener Hinweis, einmal je Dokument und Grund, DE/EN/RU/AR.
- `melden(grund, id)`: immer, auch ohne Hinweis; `id` ist `null`, wenn kein Dokument offen ist.

`WPPPdfRein.fuerAusgabe(dokument, bytes)` prüft für die Sicherung, die nicht über `getFile` liest. Eine Sicherung enthält damit weder gelöschte Seiten alter
Dateien noch eine aufgehobene Fassung (`~vorOcr`), die sie noch trägt.

## Was wegfällt
Immer: nicht mehr benutzte Objekte (gelöschte Seiten, Bilder, entfernte Notizen, alte Feldinhalte und Erscheinungsbilder) und Notizfenster zu Notizen, die
auf keiner Seite mehr stehen. Eine Antwort auf so eine Notiz bleibt als eigene Notiz stehen, denn sie ist auf der Seite zu sehen; nur ihr Verweis fällt weg.

Nur wenn Seiten weggefallen sind: Links, Lesezeichen (samt Titel, leere Ordner auch) und benannte Ziele dorthin · Formularfelder, deren Kästchen ALLE auf
weggefallenen Seiten standen, auch aus Rechenfolge und Aktionen, dazu XFA · Seitenbeschriftungen (danach gilt 1, 2, 3 …) ·
**die Vorlese-Struktur (Barrierefreiheit)**, wenn sie eine weggefallene Seite beschreibt, weil sie deren Text wiederholt.

In Workflow PDF Pro dazu: die aufgehobene Fassung vor der Texterkennung (`~vorOcr`) und das **Originalfoto** (`~original`), wenn die Seite gelöscht wird, die
aus dem Foto entstand. `d.originalSeite` merkt sich, wo sie nach dem Umordnen steht; „Rückgängig“ legt beides zurück, das Foto nur, solange nicht geprüft ist.
Markieren (`pro-markieren.js`, ab Fassung 7) nimmt eine entfernte Notiz schon selbst aus der Datei.

## Was bleibt
Ohne weggefallene Seiten alles, auch Ziele, die schon vorher ins Nichts zeigten, und Felder ohne sichtbares Kästchen. Beim Lesen bleiben Dateien, die keine
unserer Apps geschrieben hat, Byte für Byte. Das Originalfoto bleibt bis zur Prüfung, solange seine Seite bleibt.
Objekte mit Syntaxfehlern (etwa „/Descent --210“) halten alles fest, was sie nennen, damit keine Schrift verloren geht. Bereinigte Dateien werden vor der
Übernahme neu geöffnet und je Seite verglichen: Maße, Inhalt, die ganzen Ressourcen, Erscheinungsbilder.

## Grenzen
- `gemeinsam` wird erkannt, wenn Seiten wegfallen. Liegt die Datei danach schon bereinigt vor, weiß nur noch der Vermerk auf diesem Gerät davon.
- War die Fotoseite schon vor dieser Fassung gelöscht oder umgeordnet, ist nicht mehr bekannt, zu welcher Seite das Foto gehört; dann gilt Seite 1.
- Ein Feld, das auch auf einer behaltenen Seite steht, behält seinen Wert (dort ist er zu sehen). Übersetzungen behalten den abgedeckten Originaltext.
- Wer eine unterschriebene Datei in der App ändert, macht die Unterschrift ungültig; das war schon vorher so.
- Schon weitergegebene PDFs und schon erstellte Sicherungen lassen sich nicht zurückholen. Nicht am Gerät geprüft.

## Proben
`npm run test:pdf-rein`: Browser (`test-pdf-rein.mjs`, A–L), ohne Browser (`test-pdf-rein-faelle.mjs`, `test-pdf-rein-laden.mjs`; Bildvergleich auch mit
poppler, von Hand mit PDFium) und Gegenprobe.
