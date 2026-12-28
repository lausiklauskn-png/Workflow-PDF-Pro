# Scan-Ansicht (1.0.31)

`native/native-scan-ansicht.js` + `.css`, nach `native-dokument.js`, vor `app.js`. Der Scanner des Kerns (`upstream/…/scanner.js`,
`scan-bild.js`) bleibt byte-gleich; die Hülle legt nur `WFP.Scanner.oeffnen/hinzu` und `WFP.ScanBild.filtern` um.

## Aufbau
- Kopfzeile: × · Seite 1 / 2 · Zustand der Ecken · „Passt“ bzw. − 100 % +. Darunter nur das Bild.
- Dieselbe schwebende Werkzeugleiste wie im Dokument (`WPPDokument.leisteGast`, Lage gemeinsam gemerkt in `wpp_werkzeugleiste_v1`):
  Aufnahme · Seite · Bild · Text · Ausgabe · KI ✦. Tafeln verdecken das Bild nicht, es rückt zur Seite. Ohne Seite ausgegraut.
- Der schwebende ✦ ist im Scanner aus („KI ✦“ in der Leiste).
- Kleine Fenster (22 Größen, `test-geraete-layout.mjs` mit jeder Tafel): Pfeile und „Durchsuchbar“ 28 px, „→ A4 · bei A5 oder A6 bitte wählen“ in eigener Zeile. Bis 460 px Höhe steht die Tafel neben dem Bild und rollt, bis 340 px zeigt die Leiste nur Symbole; das Blatt wird kleiner, nie angeschnitten.
- Die Tafeln des Kerns bleiben unsichtbar im Fenster; die Leiste betätigt seine Knöpfe und Regler, er merkt sich Filter, Format und Sprache wie bisher.

## Auflösung
Der Kern verkleinert jedes Foto auf 2400 Punkte (A4 im erfundenen 12-MP-Foto: 184 dpi) und gab ab Werk 150 dpi aus. Jetzt merkt sich die
Hülle die Originaldatei (nicht das dekodierte Bild) und rechnet beim Ausgeben Seite für Seite daraus: „Scharf“ 300 dpi (ab Werk), 200, 150 –
nie mehr, als das Foto hergibt. JPEG-Stufe 0,80 / 0,85 / 0,85. Die Texterkennung liest wie bisher mit 200 dpi: 300 dpi brachte gemessen kaum
weniger Zeichenfehler, brauchte aber rund 40 % mehr Zeit. Die Dateigröße an den Stufen ist geschätzt (≈).

## Untergrund
Der Filter des Kerns schätzt das Papier am geschärften Bild; neben Schrift und Linien blieben graue Wolken. `ebnen` schätzt es am ungeschärften
Bild (Kacheln wie „Seiten putzen“, dunkle Flächen aus der Nachbarschaft) und macht fast Weißes weiß. Farben bleiben; farbiges Papier behält seinen Ton.
„Original“ ist unberührt.

## Gerade ziehen (1.0.32)
`native/native-scan-gerade.js` misst nach dem Entzerren die Schräglage der Zeilen (gemeinsamer Lesekern, `winkelSchaetzen`, 0,15° bis 4°) und glaubt ihr nur,
wenn die Zeilen deutlich sind und die Hälften der Seite für sich dasselbe sagen (± 0,4°). Leere Seiten, Fotos und Zeichnungen bleiben. Gedreht wird das
Zielviereck, nicht das fertige Bild: Entzerren und Geradeziehen sind ein Rechengang; was von außerhalb des Blatts käme, bekommt den Papierton.
- **Einzugscan ohne Rand:** Das Modell des Kerns hielt dort den Textblock für das Blatt und verzerrte die Seite. Ist der Bildrand auf allen vier Seiten so hell wie das Papier, gilt jetzt das ganze Bild.
- **Unsicher** (Zeilen über 4° oder widersprüchlich): „Schräg?“ im Kopf, gelber Rahmen in der Reihenfolge, „? n ›“ springt zur nächsten unsicheren Seite; „Passt“ nimmt es weg.
- Tafel „Seite“: Haken „Gerade ziehen“ (ab Werk an), Regler „Winkel“ (± 5°, bei steilen Seiten ± 15°), „Für alle Seiten“. Beim Ziehen des Reglers und der Ecken liegt ein feines Hilfsraster über der Seite, nie im PDF.
- **Im Dokument:** Seitenraster → „Gerade ziehen“ (alle) oder der Knopf an der Seite (`native-seiten-gerade.js`). Nur Scan-Seiten; geschrieben mit „Fertig“, mit „Rückgängig“. Nicht neu gerastert: der Seiteninhalt bekommt eine Drehung, das Bild bleibt Bit für Bit. Textebene, Markierungen und Notizen drehen mit, Felder rücken mit; Seiten mit echten Formularfeldern in der Datei bleiben unberührt.
- Dabei gefunden: jede Seitenänderung (auch Drehen, Umordnen, Löschen) ließ die alten Bilder unsichtbar in der Datei, sie wurde jedes Mal doppelt so groß und gelöschte Seiten steckten weiter darin. `pro-pdf-rein.js` räumt sie bei jedem Speichern weg.

## Arbeitsspeicher (1.0.32)
Der Kern hält jedes Foto mit 2400 Punkten offen (~17 MB je Seite) und behielt dazu eine ganze Vorschau je Seite; die Leiste bekommt jetzt kleine Bilder. Originale werden einzeln
entpackt und gleich freigegeben, Maße kommen aus dem Dateikopf, die Schärfe rechnet in Streifen (Punkt für Punkt gleich). Schätzt die Hülle, dass es nicht reicht
(Grenze nach `navigator.deviceMemory`: 2 GB 600, 4 GB 1000, sonst 1600 MB), nimmt sie das verkleinerte Foto (~184 dpi) und sagt es in der Meldung.
Messen: `ANZAHL=20 KANTE=8165 GERAET=4 node tools/native/scan-speicher.mjs`.

## Ausgeben
`PDF erstellen` übergibt erst und schließt dann; scheitert es, bleibt der Scan offen. Mehrseitige Scans gehen danach in „Stapel prüfen“.
× fragt nur, wenn etwas verloren ginge. Androids Zurück: erst die Tafel, dann wie ×. `Creator: Workfloh PDF · Scannen` ist das Kennzeichen für BookLedgerPro.

## Proben
`npm run test:scan-ansicht` (360, 1000, 2000 px), `npm run test:scan-ansicht-gegenprobe`. Nur erfundene Fotos (`tools/native/scan-foto.mjs`).
Nicht gemessen: Tablet, echte Kamerafotos, echte Briefe.

## Dokument unter dem Scanner (für 1.0.39)

Solange der Scanner alles zudeckt, sind Dokument und Bibliothek darunter unsichtbar (`visibility: hidden`, `native-scan-ansicht.css`). Vorher zeichnete die App
beides weiter mit: bei 8 Seiten 39 statt 5 Zeichen-Ebenen. Maße, Rollstelle, Eingaben und Ausgabe bleiben; ein offenes Feld bekommt danach seine Schreibmarke
zurück (`stelleMerken`). Beim Fertigstellen (`.scan[hidden]`) ist das Dokument schon wieder da. Gemessen im Emulator nur als Teil eines Bündels, nicht am Gerät.
Den Abbruch durch Android unter voller Rechenlast behebt das nicht. Probe O, Gegenprobe 4 Fälle.
