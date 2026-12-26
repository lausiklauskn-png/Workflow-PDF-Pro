# Demo-Modus

Klaus, 21.12.2026: „Demo-Modus wie in den anderen Apps – jederzeit ein- und ausschaltbar, ohne dass eigene Dokumente beschädigt werden.“
Vorbild: Familienakte `docs/DEMO-ARBEITSBEREICH.md`.

## Bedienung

- Einstellungen → Kasten **„Demo“** (Erklärung hinter ⓘ): **Demo öffnen**. Der Schalter wirkt sofort (die Seite lädt neu).
- Kachel **„Demo“** im Feld (˄, neuer Kopf aus #118): ein Tipp öffnet die Demo, in der Demo verlässt er sie (Kachel gedrückt). Wie jede Kachel kann sie in die Leiste gezogen werden.
- In der Demo: ein **roter Rahmen** um den Kopf und der Chip **DEMO** (22 px) in der Zeile unter dem Namen, neben „Version“. Ein Tipp auf DEMO öffnet die Einstellungen beim Kasten.
- **Umschalten ist gesperrt, solange etwas schreibt** (Hintergrundaufgabe, Stapel prüfen, Texterkennung/Textschicht, Prüfen, Einordnen). Dann steht im Kasten: „Gerade läuft noch etwas … Umschalten geht, sobald es fertig oder abgebrochen ist.“ Nichts wird neu geladen.
- **Demo verlassen** führt zu den eigenen Dokumenten zurück. Die Demo bleibt gespeichert.
- **Demo zurücksetzen …** fragt einmal nach („Ja, zurücksetzen“ / „Abbrechen“). Danach sind alle Änderungen und Einlesungen in der Demo weg, und die erfundenen Dokumente kommen neu.
- Neuladen behält die Ebene.
- Was in der Demo eingelesen oder geändert wird, bleibt in der Demo.

## Was in der Demo nicht angeschlossen ist

Pro-Tresor und Ablage (kein einziger Aufruf an `WorkflowVault`; die Kachel „Tresor“ fehlt im Feld), Sicherung samt „Wohin sicherst du?“ (Knopf, Kachel und Erinnerung ausgeblendet), „Im Netz antworten“ und Chefcode, Mycel-Blase, „Überall suchen“ (Tresor/Netz), Pro-Verbund, Eingang-WorkflowPDF und die externen Eingänge (Android Teilen, Scanner-Direktstart aus BookLedgerPro).
Diese Dateien fragen `window.WFPDemo.aktiv` und steigen aus.
Geteilte Dateien bleiben im nativen Eingang liegen.
Ein **Scanner-Direktstart** aus BookLedgerPro während der Demo bleibt im Plugin (`ProScanDirektPlugin.offenVon`), denn die Seite holt ihn in der Demo nicht ab. Nach „Demo verlassen“ (Neuladen der Seite, das Plugin bleibt) holt die Hülle ihn ab und der Scanner geht auf. Wird die App dazwischen beendet, ist die Anfrage ruhig weg (das Plugin hält sie nur im Speicher). In die Demo wird nichts geholt. Der Kasten sagt: „Aus anderen Apps geteilte Dateien warten, bis du die Demo verlässt.“ Nach dem Verlassen erscheinen sie wie gewohnt.

## Wie getrennt wird (Kern byte-gleich)

Der Kern öffnet seine Datenbank fest als `indexedDB.open('WorkflohPDF1', 3)`. Der Name darf sich im Kern nie ändern.
`native/native-demo.js` steht deshalb als **erstes Skript im Kopf** (nicht `defer`, `prepare-web` setzt es nach `<meta charset>`). Es läuft vor jedem Skript des Kerns.
Ist die Demo an (`localStorage wpp_demo_v1 = "1"`), lenkt es `indexedDB.open/deleteDatabase/databases` für diese Datenbanken auf `WPP-Demo-v1:<Name>` um:

| Datenbank | Inhalt |
|---|---|
| `WorkflohPDF1` | Ordner, Dokumente, Dateien, Seitentext (Suche), Vektoren (Bedeutungssuche) |
| `WorkflohPDFStapel1` | Stapel-Zwischenspeicher des Kerns |
| `WPPStapel1`, `WPPStapelStuecke1` | Stapel-Zwischenspeicher der App |
| `WorkflowProTransfers1` | Übergaben/Quittungen |

Ebenso diese Schlüssel in localStorage/sessionStorage: Notstand der Felder, zuletzt offenes Dokument, Sicherungs-Erinnerung, Netz-Schalter und die Marke „Demo eingespielt“.
Einstellungen (Sprache, Schrift, Texterkennung, OCR-Knopf …) bleiben gemeinsam. Modell-Vorräte (Cache Storage, OPFS) auch.
In der Demo sieht `indexedDB.databases()` die eigenen Datenbanken nicht.

Umschalten speichert erst (`pagehide` des Kerns, gesammelter Stand der Ablage), dann merkt es die Ebene und lädt neu.
Zurücksetzen merkt sich den Auftrag in sessionStorage und lädt neu. Auf der frischen Seite löscht `native-demo.js` die vier `WPP-Demo-v1:`-Datenbanken, bevor der Kern sie öffnet. IndexedDB lässt ein späteres Öffnen hinter dem Löschen warten.

## Inhalt

`tools/native/demo-erzeugen.mjs` erzeugt mit pdf-lib (gepinnt) zehn PDFs in vier Ordnern, nach `native/demo/`, mit Liste und Prüfsummen in `demo.json`.
Alles ist erfunden: Familie Brennwald, Amselweg 7, 12345 Musterstadt; Absender wie „Hausverwaltung Lindenhof GmbH“, „Bank Erfundenheim eG“.

| Ordner | Dokumente |
|---|---|
| Wohnen | Nebenkostenabrechnung 2025 · Hausratversicherung – Beitrag 2027 · Mietvertrag (6 Seiten, große Seitenzahlen zum Ordnen) |
| Finanzen | Steuerbescheid 2025 (mit Einspruchsfrist) · Kontoauszug mit drei Markierungen (Highlight-Anmerkungen mit Notiz) |
| Gesundheit | Praxis – Terminbestätigung · Krankenkasse – gescannter Brief (Bild ohne Textebene, leicht schief, für OCR) |
| Posteingang | Stapel – drei Briefe ungetrennt (4 Seiten, für „Stapel prüfen“) · Formular leer (7 Textfelder, 2 Kästchen) · Formular ausgefüllt |

Die gescannte Seite rastert das Skript selbst (Glyphen aus `upstream/workflow-pdf/vendor/fonts/NotoSans-Regular.ttf`, nur gelesen).
`node tools/native/demo-erzeugen.mjs --pruefen` vergleicht Byte für Byte; `prepare-web` prüft die Prüfsummen aus `demo.json`.
Eingespielt wird über `__wfpdf.importDateien(…, ordner, { still: true })` beim ersten Öffnen der Demo.
Dabei bleiben die Meldungen des Kerns („n Dokumente eingelesen“, je Ordner) unsichtbar (`html.wpp-demo-fuellt #toast`); danach kommt genau EIN Hinweis „Demo bereit: 10 erfundene Dokumente in 4 Ordnern.“ Beim Neuladen kommt keiner (HS-WPP 21.12.2026).

## Proben

- `npm run test:demo` (CI-Job `demo`): A Bündel und Dateien · B ganzer Ablauf mit Prüfsummen der eigenen Dateien vor und nach der Demo · C Lage 360×740 und 1280×800 (`FOTOS=1` → `docs/vorschau/1.0.30/`) · D ruhig befüllen: genau 1 Hinweis, 0 „eingelesen“, nach dem Neuladen 0.
- B prüft außerdem: in der Demo kein Aufruf an Ablage/Tresor (außerhalb sieht die Probe Aufrufe), Scan-Anfrage wartet und wird nach dem Verlassen ausgeführt, Umschalten bei laufender Hintergrundaufgabe gesperrt, Kachel „Demo“ im Feld (rein und raus), keine Tresor/Sichern/Mycel-Kacheln in der Demo.
- `npm run test:demo-gegenprobe` (im selben CI-Job): 23 Sabotagen + 2 Kontrollen, z. B. gemeinsamer DB-Name, Schalter erst nach dem Kern, Zurücksetzen löscht nicht, Eingang/Netz/Ablage/Scan-Direktstart angeschlossen, Umschalten trotz laufender Aufgabe, keine Feld-Kachel. `NUR_FALL="…"`.

## Grenzen (benannt)

- Nicht am Gerät gemessen (Tablet, Handy, Windows); die Android-Brücken sind in der Probe gestellt.
- Scanner-Direktstart: in der Probe ist das Plugin gestellt (wie im Java-Quelltext: Anfrage bis `offen()`); am Gerät ungemessen.
- Die Bedeutungssuche (Sprachmodell) und die Bildbeschreibung teilen ihren Modell-Vorrat mit dem eigenen Bestand; die Vektoren sind getrennt.
- Windows: gleiche Hülle, nicht eigens gemessen.
