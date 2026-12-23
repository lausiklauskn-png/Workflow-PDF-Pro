# Schrift der Seite: lateinisch oder kyrillisch (22.12.2026, für 1.0.33)

**Befund:** Der Kern liest gescannte Seiten immer mit Deutsch (`createWorker('deu')`), ebenso „Stapel prüfen“ und der Copilot. Ein russischer Brief wurde
Buchstabensalat; der Hybrid hielt ihn für „schlecht gelesen“ und las „Genau“ nach, das nur lateinisch kann und kyrillische Wörter still weglässt. In der
Textschicht der PDF hätten statt kyrillischer Buchstaben ohnehin Fragezeichen gestanden (Helvetica).

**Jetzt** (`native/native-ocr-schrift.js`, angeschlossen in `native/native-ocr.js`; Kern und Lesekern byte-gleich), je Seite:

1. **Anzeichen.** Nach „Schnell“: Zeilen, denen Tesseract selbst nicht traut (Sicherheit < 0,75; gemessen richtige Schrift ~0,95, falsche ~0,5) und deren
   Wörter nicht wie lateinische gebaut sind. Nach „Genau“: zeilenhohe Schrift auf der Seite, zu der kein gelesenes Wort gehört.
2. **Versuch** mit `rus+deu` nur an einem Streifen mit bis zu vier dieser Zeilen. Kommt sicheres Kyrillisch heraus, liest `rus+deu` die ganze Seite; es liest
   gemischte Seiten richtig. Sonst bleibt alles wie bisher, auch „Schnell → Genau“.
3. **Danach** beginnt die nächste Seite gleich mit `rus+deu`; steht darauf nichts Kyrillisches, liest Deutsch sie wie immer.
4. Bei gewähltem **„Genau“** mit wenigen kyrillischen Zeilen bleibt „Genau“, genau diese Zeilen kommen an ihrer Stelle dazu.

Gilt beim Öffnen, für „Text ändern“ (eine Seite), „Stapel prüfen“, Copilot und für den Scanner, wenn dort Deutsch gewählt ist. Der Prüfkern (versteckte
Anweisungen) liest ohnehin Deutsch, Englisch und Russisch und bleibt unberührt. Die Textschicht bekommt für kyrillische Wörter Noto Sans des Kerns.
Lädt das russische Modell nicht oder dauert es zu lange (20 s Laden, 120 s Lesen), bleibt die erste Lesung.

**Englisch** braucht nichts Eigenes: „Schnell“ mit `deu` 0,4 % Zeichenfehler, mit `deu+eng` 0,3 %, gleiche Zeit.

## Gemessen (22.12.2026)

Chromium auf vier Kernen, sonst nichts am Laufen, ein Durchgang je Zeile; erfundene Briefe 1800 px breit, verrauscht, leicht unscharf, 0,6° schief.
Zeichenfehler · Sekunden für die erste Seite · Folgeseite.

| Seite | „Schnell“ vorher | „Schnell“ jetzt | „Genau“ gewählt, vorher | „Genau“ gewählt, jetzt |
|---|---|---|---|---|
| deutsch | 0,3 % · 2,4 · 1,7 | 0,3 % · 2,1 · 1,7 | 0,3 % · 6,2 · 6,0 | 0,3 % · 6,7 · 7,3 |
| englisch | 0,4 % · 2,2 · 2,3 | 0,4 % · 2,3 · 2,5 | – | – |
| russisch | 90,9 % · 9,4 · 9,2 | 0,3 % · 5,3 · 2,5 | 90,9 % · 5,4 · 5,6 | 0,3 % · 7,9 · 1,7 |
| gemischt | 58,3 % · 8,9 · 8,4 | 0,2 % · 5,1 · 2,0 | 58,3 % · 6,6 · 7,4 | 0,2 % · 9,9 · 2,1 |
| deutsch, eine russische Zeile | 5,0 % · 2,5 · 1,9 | 0,2 % · 5,0 · 2,4 | 6,9 % · 7,3 · 6,1 | 0,2 % · 8,3 · 7,8 |

Einzelmessungen schwanken um einige Zehntelsekunden. Dass deutsche und englische Seiten keine zusätzliche Arbeit bekommen, prüft Probe C ohne Uhr: kein
Versuch, keine zweite Arbeitskraft, Wort für Wort dasselbe Ergebnis. Eine blasse russische Seite (nur „Schnell“): 90,0 % → 0,4 %.

## Grenzen

Nur erfundene, gesetzte Briefe, keine echten Scans, nicht am Gerät. Handschrift, Griechisch und Arabisch werden nicht erkannt. Eine fast leere,
stark verrauschte Seite liest Tesseract in jeder Sprache schlecht und langsam (12–40 s); das war vorher so und liegt im Lesekern. Eine einzelne sehr kurze
kyrillische Zeile (unter sieben Buchstaben) löst keinen Versuch aus.

## Fristen beim Lesen (geprüft 23.12.2026)

„Genau“ gibt eine Seite nach 120 s selbst auf, dann liest „Schnell“ dieselbe Seite, und die Sitzung bleibt bei „Schnell“. Das greift nur, wenn kein Aufrufer
vorher aufgibt (Fund im Datei-Organizer). Hier hat keiner, der „Genau“ bekommen kann, eine Frist: Öffnen, Stapel, „Text ändern“, Scanner, Übersetzung,
Copilot. Eigene Uhren haben nur zwei, die nie „Genau“ bekommen: der Prüfkern (90 s je Bild, ohne Lesekern) und der Schrift-Versuch (20 s Laden, 120 s
Lesen mit `rus+deu`; scheitert er, bleibt die erste Lesung). `halten()` („Text ändern“ wartet höchstens 120 s auf den Kern) bricht nichts ab, es liest dann
selbst. Belegt mit einem „Genau“, dessen Modelldateien nie ankommen: `tools/native/test-ocr-haenger.mjs` (`ECHT=1` mit den echten 120 s).

Proben `npm run test:ocr-schrift` (CI-Job `ocr-schrift`, echte Texterkennung, sechs Teile), Gegenprobe `npm run test:ocr-schrift-gegenprobe`
(14 Sabotagen, jede mit erwartetem Grund, und eine Kontrolle). Scans: `tools/native/ocr-schrift-scans.mjs`.
