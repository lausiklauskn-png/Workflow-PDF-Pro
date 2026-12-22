# PDFs ohne Reste (`native/pro-pdf-rein.js`)

Quelle ist dieses Repo; andere Apps übernehmen die Datei byte-gleich (Prüfsumme `native/pro-pdf-rein-herkunft.json`, nach jeder Änderung
`FASSUNG` erhöhen und `node tools/native/pdf-rein-pins.mjs --schreiben`).

## Anschluss
Skript laden, vor oder nach pdf-lib, auch doppelt (die neuere Fassung gilt). Ab dann räumt jedes `PDFDocument.save()` und `saveAsBase64()` auf.
Als CommonJS-Modul zusätzlich `speichernUmhuellen(pdfLib)`. `WFPPdfRein.beiFehler = e => …` setzen: Aufräumen gescheitert, gespeichert ist trotzdem alles.

Schon gespeicherte Dateien vor dem Weitergeben: `await WFPPdfRein.bytes(bytes, PDFLib, { seiten, geaendert })` → `{ bytes, geaendert, grund, verdacht, bericht }`.
`grund` nicht leer = nicht bereinigt: `unterschrieben`, `verschluesselt`, `unlesbar`, `gegenpruefung`. Ist dabei `verdacht` wahr, vor dem Weitergeben warnen.

## Was wegfällt
Nicht mehr benutzte Objekte (gelöschte Seiten, Bilder, entfernte Notizen, alte Feldinhalte) · Links, Lesezeichen samt Titel, benannte Ziele, Startseite,
Artikelketten auf weggelassene Seiten · Formularfelder ohne Feld auf einer Seite · Antworten auf Notizen anderer Seiten · aus gemeinsamen Ressourcen, was der
Inhalt der Seite nicht nennt · fehlen Seiten, auch die Vorlese-Struktur, weil sie deren Text wiederholt.

## Was bleibt
Unterschriebene und verschlüsselte Dateien (beim Lesen), Dateien, die keine unserer Apps geschrieben hat, und Dateien mit angehängten Änderungen: Byte für Byte.
Ist ein Inhaltsstrom nicht lesbar, bleibt auf der Seite alles (`bericht.unklar`). Bereinigte Dateien werden vor der Übernahme neu geöffnet und verglichen
(Seiten, Maße, Inhalt, Bilder, Anmerkungen, Felder).

## Grenzen
Ein Feld, das auch auf einer behaltenen Seite steht, behält seinen Wert (dort ist er zu sehen). Übersetzungen behalten den abgedeckten Originaltext.
Wer eine unterschriebene Datei in der App ändert, macht die Unterschrift ungültig; das war schon vorher so. Nicht am Gerät geprüft.
