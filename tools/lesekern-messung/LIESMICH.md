# Messstand „Seiten putzen“

Nur zum Messen, nicht Teil der App und nicht in `npm test`. Alle Briefe, Namen, Nummern und Beträge sind erfunden.

Herkunft (Recherche-Sitzung O, Meine-Familienakte, Zweig `claude/o-ocr-vergleich` @ 9683fe1, nur gelesen):

| Datei hier | Quelle | |
|---|---|---|
| `briefe-bauen.mjs` | `tools/ocr-vergleich/briefe-bauen.mjs` | byte-gleich (SHA-256 `59924b07…ab082`) |
| `ocr-kern-o.mjs` | `tools/ocr-vergleich/ocr-kern.mjs` | byte-gleich (SHA-256 `7d0b0e6d…baa1c9`), nur für den Bildvergleich |
| `package.json`, `package-lock.json` | dort | tesseract.js 7.0.0, @napi-rs/canvas, pdf-lib |
| `messen.mjs` | neu | misst den Lesekern `native/lesekern/seite-putzen.js`; Bewertung wie O's `messen.mjs` |

```bash
cd tools/lesekern-messung
npm ci
node briefe-bauen.mjs     # 8 Unterlagen × 2 Stufen → ausgabe/briefe/ (≈ 30 s)
node messen.mjs           # alle Verfahren → ausgabe/ergebnis.md (≈ 2 min auf 4 Kernen)
```

Modell ist das der App (`upstream/workflow-pdf/vendor/tesseract/lang/deu.traineddata`, tessdata_fast), keine Downloads.
Die Spalte „Bild = O's Rechnung“ vergleicht je Seite das geputzte Bild des Lesekerns Pixel für Pixel mit O's `vorbereiten()`.
`modelle/`, `ausgabe/` und `node_modules/` stehen nicht im Repo.
