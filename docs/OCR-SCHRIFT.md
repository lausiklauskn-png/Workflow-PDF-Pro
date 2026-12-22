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

@@MESSUNG@@

**Grenzen:** Nur erfundene, gesetzte Briefe, keine echten Scans, nicht am Gerät. Handschrift, Griechisch und Arabisch werden nicht erkannt. Eine fast leere,
stark verrauschte Seite liest Tesseract in jeder Sprache schlecht und langsam (12–40 s); das war vorher so und liegt im Lesekern. Eine einzelne sehr kurze
kyrillische Zeile (unter sieben Buchstaben) löst keinen Versuch aus.

Proben `npm run test:ocr-schrift` (CI-Job `ocr-schrift`, echte Texterkennung, sechs Teile), Gegenprobe `npm run test:ocr-schrift-gegenprobe`
(12 Sabotagen, jede mit erwartetem Grund, und eine Kontrolle). Scans: `tools/native/ocr-schrift-scans.mjs`.
