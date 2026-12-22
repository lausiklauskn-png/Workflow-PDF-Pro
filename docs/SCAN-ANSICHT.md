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

## Ausgeben
`PDF erstellen` übergibt erst und schließt dann; scheitert es, bleibt der Scan offen. Mehrseitige Scans gehen danach in „Stapel prüfen“.
× fragt nur, wenn etwas verloren ginge. Androids Zurück: erst die Tafel, dann wie ×. `Creator: Workfloh PDF · Scannen` ist das Kennzeichen für BookLedgerPro.

## Proben
`npm run test:scan-ansicht` (360, 1000, 2000 px), `npm run test:scan-ansicht-gegenprobe`. Nur erfundene Fotos (`tools/native/scan-foto.mjs`).
Nicht gemessen: Tablet, echte Kamerafotos, echte Briefe.
