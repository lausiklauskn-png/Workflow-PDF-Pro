# Workflow PDF Pro 1.0.43 (Build 44): Inhalt und Grenzen

Kern 1.2.28 (Workflow-PDF main 7ad9ddbb, #176 und #177), byte-gleich. Browser-App 2.0.2.

- **Ankreuzkästchen** heißen nach dem Text, zu dem sie gehören. Bis 1.0.42 hieß „Nebenwohnsitz“ im Beispiel-Formular „Hauptwohnsitz“, beim Ausfüllen wäre das falsche angekreuzt worden. Schon erkannte, noch nicht übernommene Kästchen bekommen den richtigen Namen, wenn „Felder erkennen“ noch einmal läuft; übernommene („✓ Passt“) bleiben, wie sie sind.
- **Feld ziehen:** Das erste Ziehen eines nicht gewählten Felds bewegt es, auch wenn der Cursor gerade im Editor eines anderen stand.
- **Scan mit „Durchsuchbar (OCR)“** meldet die eigene Textschicht nicht mehr als verdächtig. Jedes Wort steht an seiner Stelle. Ältere Scans behalten ihre Textschicht.
- **Video-Handbuch:** Hilfe mit Kapitelliste, kleine Kamera oben, kleines Fenster in der App. Es lädt erst nach einem Tipp; vorher steht da: Internet, Datenmenge, nur deutsch. Gemeinsamer Baustein, `docs/BAUSTEIN-VIDEO-HANDBUCH.md`.
- **Text ändern** (Textkern Fassung 3): Beträge im Scan stehen in der Schrift der Seite statt in einer breiteren. Liegt ein Bild über der Mitte einer Zeile, lässt sich der sichtbare Teil daneben ändern.
- **Zoom mit Strg + Mausrad:** Die Stelle unter dem Zeiger bleibt stehen, auch wenn eine Zeile zum Ändern offen ist.
- **Copilot-Maske:** „Geburtsdaten:“ oder „Geburtstage“ über einer Liste verdeckt Namen und Daten darunter. Bis 1.0.42 gingen sie lesbar hinaus (Copilot und „Mit KI übersetzen“), ebenso Tabellen mit der Spalte „Nummer“ („Kunde Nummer Ort“).
- **Android:** Endet ein altes Fenster erst, nachdem das neue schon da ist, nimmt es der neuen Seite ihre Aufgaben nicht mehr weg (vermutet, nicht nachgestellt).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.42.md` gelten weiter.
- Geprüft nur mit erfundenen PDFs und Scans im Browser, nicht am Gerät, nicht an echten Formularen.
- Das Video-Fenster ist in der Android-App und unter Windows nicht am Gerät geprüft. Meldet sich die Videoseite nicht, steht nach 15 s „Im Browser öffnen“ daneben.
- Gerät drehen, während getippt wird: Android schließt die Tastatur, ein Tipp ins Feld holt sie zurück. Der Text bleibt.
- Beträge in einer anderen Schrift als der Rest der Seite werden im Scan eher in der Schrift der Seite gesetzt; unter „Aa“ lässt sie sich wählen.
- Copilot-Maske: Die Geburtstagsliste endet an der ersten Zeile, die mehr enthält als Namen und Datum (Telefonnummer, „Vater“); was danach kommt, bleibt lesbar wie bisher.
- Bis 320 px Breite zeigt der Scanner keine Kamera, das Kapitel steht in der Hilfe.
- Steht ein geändertes Wort am Ende unter einem Bild, lehnt die App ab, weil es dort nicht zu sehen wäre.
