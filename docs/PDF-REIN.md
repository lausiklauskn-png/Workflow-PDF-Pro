# PDFs ohne Reste (`native/pro-pdf-rein.js`)

Quelle ist dieses Repo; andere Apps übernehmen die Datei byte-gleich (Prüfsumme `native/pro-pdf-rein-herkunft.json`, nach jeder Änderung
`FASSUNG` erhöhen und `node tools/native/pdf-rein-pins.mjs --schreiben`).

## Anschluss
Skript laden, vor oder nach pdf-lib, auch doppelt (die neuere Fassung gilt). Ab dann räumt jedes `PDFDocument.save()` und `saveAsBase64()` auf.
Als CommonJS-Modul zusätzlich `speichernUmhuellen(pdfLib)`. `WFPPdfRein.beiFehler = e => …` setzen: Aufräumen gescheitert, gespeichert ist trotzdem alles.

Schon gespeicherte Dateien vor dem Weitergeben: `await WFPPdfRein.bytes(bytes, PDFLib, { seiten, geaendert })` → `{ bytes, geaendert, grund, verdacht, bericht }`.
`grund` nicht leer = nicht bereinigt: `unterschrieben`, `verschluesselt`, `unlesbar`, `gegenpruefung`. Ist dabei `verdacht` wahr, vor dem Weitergeben warnen.

Eigene, gerade bereinigt geschriebene Bytes erkennt `WFPPdfRein.istSauber(bytes)`; sie müssen beim nächsten Lesen nicht noch einmal geprüft werden.
Objekte, die erst NACH `save()` in dasselbe geladene Dokument gehängt werden, dürfen sich nicht auf vorher unbenutzte Objekte stützen: die sind dann weg.

## Was wegfällt
Immer: nicht mehr benutzte Objekte (gelöschte Seiten, Bilder, entfernte Notizen, alte Feldinhalte und Erscheinungsbilder), Notizfenster und Antworten
zu Notizen, die auf keiner Seite mehr stehen.

Nur wenn Seiten weggefallen sind: Links, Lesezeichen (samt Titel, leere Ordner auch) und benannte Ziele dorthin · Formularfelder, deren Kästchen ALLE auf
weggefallenen Seiten standen, auch aus Rechenfolge und Aktionen, dazu XFA · Seitenbeschriftungen (danach gilt 1, 2, 3 …) · aus gemeinsamen Ressourcen, was
der Inhalt der Seite nicht nennt · **die Vorlese-Struktur (Barrierefreiheit)**, wenn sie eine weggefallene Seite beschreibt, weil sie deren Text wiederholt.

## Was bleibt
Ohne weggefallene Seiten alles, auch Ziele, die schon vorher ins Nichts zeigten, und Felder ohne sichtbares Kästchen. Beim Lesen bleiben unterschriebene und
verschlüsselte Dateien, Dateien, die keine unserer Apps geschrieben hat, und Dateien mit angehängten Änderungen Byte für Byte.
Ist ein Inhaltsstrom nicht lesbar, bleibt auf der Seite alles (`bericht.unklar`). Objekte mit Syntaxfehlern halten alles fest, was sie nennen; hängt daran
eine weggefallene Seite, kommt `beiFehler` bzw. `grund: 'gegenpruefung'` (`bericht.rest`). Bereinigte Dateien werden vor der Übernahme neu geöffnet und
verglichen (Seiten, Maße, Inhalt, Bilder, Anmerkungen, Felder).

## Grenzen
Ein Feld, das auch auf einer behaltenen Seite steht, behält seinen Wert (dort ist er zu sehen). Übersetzungen behalten den abgedeckten Originaltext.
Wer eine unterschriebene Datei in der App ändert, macht die Unterschrift ungültig; das war schon vorher so. Nicht am Gerät geprüft.
