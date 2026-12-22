# PDFs ohne Reste (`native/pro-pdf-rein.js`, Fassung 9)

Quelle ist dieses Repo; andere Apps übernehmen die Datei byte-gleich (Prüfsumme `native/pro-pdf-rein-herkunft.json`, nach jeder Änderung
`FASSUNG` erhöhen und `node tools/native/pdf-rein-pins.mjs --schreiben`). Grundsatz: **Im Zweifel nichts wegnehmen und es sagen.**

## Anschluss
Skript laden, vor oder nach pdf-lib, auch doppelt (die neuere Fassung gilt). Ab dann räumt jedes `PDFDocument.save()` und `saveAsBase64()` auf.
Als CommonJS-Modul zusätzlich `speichernUmhuellen(pdfLib)`. Der Baustein braucht nur pdf-lib und bringt keine Texte mit.

**Beim Speichern** meldet er jeden Grund:
`WFPPdfRein.melden = function (grund, info) { … }` mit `info = { seiten, objekte, doc, fehler }`. Gespeichert ist trotzdem alles.
Gründe hier: `rest` (Aufräumen gescheitert, oder eine weggelassene Seite ist noch erreichbar), `gemeinsam`, `verschluesselt`.
`beiFehler = function (fehler) { … }` ist der ältere Name und wird weiter gerufen (`fehler.grund`).

**Schon gespeicherte Dateien** vor dem Weitergeben: `await WFPPdfRein.bytes(bytes, PDFLib, { seiten, geaendert, herausgenommen, vorher })`
→ `{ bytes, geaendert, grund, verdacht, bericht }`. Schreibt nie irgendwohin. `vorher` = ein früher gemeldeter Grund: dann wird auch danach gesucht
(`gemeinsam` ist einer schon bereinigten Datei sonst nicht mehr anzusehen). Ist `verdacht` wahr und `grund` nicht leer, vor dem Weitergeben warnen.

| `grund` | Bedeutung | Datei |
|---|---|---|
| `''` | nichts gefunden oder bereinigt | wie sie war oder bereinigt |
| `unterschrieben` | trägt eine Unterschrift | unberührt |
| `verschluesselt` | nicht lesbar ohne Passwort | unberührt |
| `unlesbar` | pdf-lib kann sie nicht öffnen | unberührt |
| `gegenpruefung` | bereinigt sähe eine Seite anders aus, oder ein fehlerhaftes Objekt hält eine gelöschte Seite fest | unberührt |
| `gemeinsam` | in Ressourcen, die sich Seiten teilen, liegt noch ein Bild, Formular, Muster, eine Type3-Schrift, weiche Maske oder ein Ebenenname, den keine behaltene Seite benutzt | übriges bereinigt |
| `angehaengt` | ein anderes Programm hat Änderungen angehängt, darin stecken noch frühere Seiten oder Inhalte, auch in gepackten Objektströmen | unberührt |
| `rest` | nur beim Speichern, siehe oben | gespeichert |

`WFPPdfRein.grundVon(bytes)` sagt zu genau den Bytes, die `save()` geliefert hat, was dabei gemeldet wurde (`''` = sauber, `undefined` = nicht hier gespeichert).

Eigene, gerade bereinigt geschriebene Bytes erkennt `WFPPdfRein.istSauber(bytes)`; sie müssen beim nächsten Lesen nicht noch einmal geprüft werden.
Objekte, die erst NACH `save()` in dasselbe geladene Dokument gehängt werden, dürfen sich nicht auf vorher unbenutzte Objekte stützen: die sind dann weg.

## Die Hülle `native/native-pdf-rein.js`
Bereinigt alte Dateien beim ersten Lesen über `WFP.DB.getFile` und legt sie ab. Einstellungen vorher als `window.WPPPdfRein = { … }` oder später mit
`WPPPdfRein.einstellen({ … })`:
- `zurueckschreiben` (ab Werk an): bereinigte Datei in der Dateifolge des Dokuments ablegen, nur wenn dort noch dieselben Bytes liegen. Mit `false` wird
  `WPPDateiFolge` nie angefasst; fehlt `WPPDateiFolge`, wird auch ohne die Einstellung nur bereinigt gelesen.
- `hinweis` (ab Werk an): eigener Hinweis, einmal je Dokument und Grund, DE/EN/RU/AR.
- `melden(grund, id)`: immer, auch ohne Hinweis; `id` ist `null`, wenn kein Dokument offen ist.

### Bleibender Vermerk `d.pdfRest = { grund, zeit }`
Bleibt etwas zurück, steht es am Dokument (nicht nur auf diesem Gerät) und reist mit Sicherung und Zurückholen. Übersetzung, Teil und ausgefüllte Kopie
werden mit dem Grund ihrer Quelle geprüft und erben ihn, Zusammenführen und getrennte Briefe bekommen den Grund ihres Speicherns. Er geht erst, wenn die Datei neu geschrieben
und mit dem alten Grund im Blick geprüft ist, oder mit „Rückgängig“. Führt der Kern den Vermerk selbst (`WFP.pdfRestMerken(id, grund)`, ab 1.2.9), wird
nur dieser gerufen. Vor Teilen, Herunterladen und Sichern fragt die App („Trotzdem weitergeben“ / „Abbrechen“, ein Ja gilt 2 Minuten); fragt der Kern
selbst, fragt sie nicht noch einmal. Beim Löschen einer Seite steht die Warnung in derselben Meldung wie „Rückgängig“.
Schnittstelle: `restVon(id)`, `vermerken(id, grund)`, `fragen(ids, 'sichern'?)`, `frageAusgabe(liste)`, `verdaechtig(liste)`, `satz(grund, id)`, `kernFragt()`.

### Mit dem Kern ab 1.2.9 (in der App seit Kern 1.2.13)
- Im Bündel fehlt nur `assets/pro-pdf-rein.js` (Kopie des Kerns, Fassung 7). `assets/pdf-rein-anschluss.js` bleibt: Der Kern braucht `WFP.PdfRein` schon beim
  Einlesen. `native/pro-pdf-rein.js` steht davor und ist der einzige Baustein.
- Teilen und Herunterladen des Kerns: Er fragt selbst, die Wachen der Hülle schweigen, und beim Lesen erscheint kein Hinweis zusätzlich.
- Was die Hülle selbst ausgibt, fragt über `frageAusgabe([{ id, doc, name, bytes, m, neu }])` → `true`, `false` oder `'bilder'`. Das ist `WFP.pdfRestFrage` mit
  Größe und „Als Bilder ausgeben“. Wege: „Weitergeben“ (ausfüllbar, ohne Textschicht, arabisch) und lesbare Kopien aus „Stapel prüfen“ (nur die betroffenen Briefe
  werden Bild, erkannter Text kommt wieder darunter). `neu: true` = frisch geschrieben: `angehaengt` und `unterschrieben` zählen dann nicht, dafür das, was das Schreiben selbst meldet.
  Eine unterschriebene PDF mit gelöschter Seite fragt darum nur, wenn sie unverändert hinausgeht (Probe V).
- Als Bilder und ausfüllbar: gedrehte Seiten stehen danach aufrecht, die Lage der Unterschriftsfelder wird aus der fertigen Datei neu genommen.
- Sicherung: Nennt der Dialog des Kerns die Betroffenen, wird nicht noch einmal gefragt.
- Scannen baut die Datei neu aus Bildern, dort gibt es nichts zu fragen.
- „Nicht aufgeräumt“ steht auf der Karte (⚠, Tipp erklärt es) und als roter Punkt im Dokumentkopf.

`WPPPdfRein.ausgabe(dokument, bytes)` prüft für die Sicherung, die nicht über `getFile` liest. Eine Sicherung enthält damit weder gelöschte Seiten alter
Dateien noch eine aufgehobene Fassung (`~vorOcr`), die sie noch trägt; `~vorOcr` wird selbst geprüft und
bleibt draußen, wenn die Hauptdatei bereinigt wurde. Eine Originaldatei aus dem Eingang mit mehr Seiten als das Dokument bleibt ebenfalls draußen.

## Was wegfällt
Immer: nicht mehr benutzte Objekte (gelöschte Seiten, Bilder, entfernte Notizen, alte Feldinhalte und Erscheinungsbilder) und Notizfenster zu Notizen, die
auf keiner Seite mehr stehen. Eine Antwort auf so eine Notiz bleibt als eigene Notiz stehen, denn sie ist auf der Seite zu sehen; nur ihr Verweis fällt weg.

Nur wenn Seiten weggefallen sind: Links, Lesezeichen (samt Titel, leere Ordner auch) und benannte Ziele dorthin · Formularfelder, deren Kästchen ALLE auf
weggefallenen Seiten standen (Geschwister unter gemeinsamen Eltern auch beim Einfügen und Verdoppeln), auch aus Rechenfolge und Aktionen, dazu XFA · Seitenbeschriftungen (danach gilt 1, 2, 3 …) ·
**die Vorlese-Struktur (Barrierefreiheit)**, wenn sie eine weggefallene Seite beschreibt, weil sie deren Text wiederholt.

In Workflow PDF Pro dazu: die aufgehobene Fassung vor der Texterkennung (`~vorOcr`) und das **Originalfoto** (`~original`), wenn die Seite gelöscht wird, die
aus dem Foto entstand. Eine Datei aus dem Eingang (`~original` mit allen Seiten) geht, sobald irgendeine Seite gelöscht wird. `d.originalSeite` merkt sich, wo sie nach dem Umordnen steht; „Rückgängig“ legt beides zurück, das Foto nur, solange nicht geprüft ist.
Markieren (`pro-markieren.js`, ab Fassung 7) nimmt eine entfernte Notiz schon selbst aus der Datei.

Bilder in Verzeichnissen, die sich Seiten teilen, werden **nie herausgenommen**, nur gemeldet (`gemeinsam`). Das Kürzen wurde zweimal gebaut und zweimal
verworfen: Seitenströme mit Predictor, über zwei Ströme geteilte Namen und umgeschriebene Umlaute ließen sichtbare Bilder verschwinden.

## Was bleibt
Ohne weggefallene Seiten alles, auch Ziele, die schon vorher ins Nichts zeigten, und Felder ohne sichtbares Kästchen. Beim Lesen bleiben Dateien, die keine
unserer Apps geschrieben hat, Byte für Byte. Auch eigene Dateien werden nur neu geschrieben,
wenn etwas Inhaltliches zurückblieb: lose Seite, Notiz, Bild, Feldwert, größere Zeichnung oder ein loser Strom mit Text, der sonst nirgends steht. Lose
Technik (unbenutzte Schrift, leeres Erscheinungsbild, derselbe Text noch einmal, Zeichentabelle) bleibt liegen, das Original Byte für Byte gleich. Das Originalfoto bleibt bis zur Prüfung, solange seine Seite bleibt.
Objekte mit Syntaxfehlern (etwa „/Descent --210“) halten alles fest, was sie nennen, damit keine Schrift verloren geht. Bereinigte Dateien werden vor der
Übernahme neu geöffnet und je Seite verglichen: Maße, Inhalt, die ganzen Ressourcen, Erscheinungsbilder.

## Grenzen
- Eine kleine lose Zeichnung ohne Text (unter 1000 Zeichen, etwa ein Haken) gilt als Technik und bleibt in einer sonst unveränderten Datei.
- `gemeinsam` wird erkannt, wenn Seiten wegfallen. Liegt die Datei danach bereinigt vor, weiß nur noch der Vermerk am Dokument davon; eine schon
  weitergegebene Datei trägt ihn nicht.
- Ungenutzte gewöhnliche Schriften in gemeinsamen Ressourcen werden nicht gemeldet (sie verraten höchstens, welche Zeichen vorkamen).
- War die Fotoseite schon vor dieser Fassung gelöscht oder umgeordnet, ist nicht mehr bekannt, zu welcher Seite das Foto gehört; dann gilt Seite 1.
- Ein Feld, das auch auf einer behaltenen Seite steht, behält seinen Wert (dort ist er zu sehen). Übersetzungen behalten den abgedeckten Originaltext.
- Wer eine unterschriebene Datei in der App ändert, macht die Unterschrift ungültig; das war schon vorher so.
- Schon weitergegebene PDFs und schon erstellte Sicherungen lassen sich nicht zurückholen. Nicht am Gerät geprüft.

## Proben
`npm run test:pdf-rein`: Browser (`test-pdf-rein.mjs`, A–W), ohne Browser (`test-pdf-rein-faelle.mjs`, `test-pdf-rein-laden.mjs`; Bildvergleich auch mit
poppler, von Hand mit PDFium) und Gegenprobe.
