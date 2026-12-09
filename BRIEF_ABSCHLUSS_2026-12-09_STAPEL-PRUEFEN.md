# Abschlussbrief: „Stapel prüfen“ in Workflow PDF Pro (09.12.2026)

Auftrag: Leitsitzung M (im Auftrag der Hauptsitzung Familienakte, Klaus: „los“) – Teil B (Stapel prüfen), Teil C (Masse),
Wortebene-Ansicht. Zeit: 09.12.2026, etwa 20:55–21:58 UTC (eine Sitzung, Claude Code).
**Fassung 1.0.27 / Build 28 gesetzt, nicht veröffentlicht.** Beschreibung: `docs/STAPEL-PRUEFEN.md`.

## Was gebaut ist

- Bibliothek → **„Stapel prüfen“**: PDF oder Ordner wählen (oder ein mehrseitiges Dokument der Bibliothek), „Trennblatt drucken“.
  **Von selbst** nach „Übernehmen“ aus dem Eingang-WorkflowPDF und nach dem Pro-Scanner. Keine Aufsicht über Ordner.
- Im Hintergrund, Seite für Seite: Seiten putzen → Texterkennung (Lesekern, nur benutzt) → trennen → Vorschläge (Ordner, Titel,
  Datum, Absender, Termine). Leiste „Seite 37 von 120, Datei 4 von 31“ mit „Abbrechen“; „Fortsetzen“ macht an derselben Seite
  weiter (auch nach Neustart). Android: Hintergrunddienst mit Mitteilung. Am Ende „n Briefe bereit zum Prüfen“ → „Prüfen“.
- Prüfen: Scrollband mit Trennlinien (durchgezogen = sicher, gestrichelt = Vorschlag), Tipp in den Spalt, „nächste unsichere“,
  Seiten weglassen mit „Rückgängig“; unsichere Wörter gelb (Ändern / Stimmt / ×, Zähler, „nächstes“). Einordnen je Brief,
  „Stimmt“, „Alle bestätigen“, „nur unsichere“. **Abgelegt wird erst, wenn alle Briefe bestätigt sind.**
- Ablegen in die Ordner der Bibliothek, mit gelesenem (und korrigiertem) Text für die Suche; Termine am Dokument (WPP hat keinen
  Kalender – benannt). Original unverändert; „Zurückholen“. Lesbare Kopie (ab Werk aus, „nicht verschlüsselt“).
- Kern der Regeln aus der Familienakte, nur Typen entfernt (`node:module stripTypeScriptTypes`), Pin mit Quell- und Ergebnis-SHA:
  `erkennung.ts` 98e7a396… → `erkennung.mjs` 6aa6586e…, `lesbar.ts` 096230aa… → `lesbar.mjs` f870920a…
  (Familienakte main @ 880a9dd8b6f328d18f922ad489e216815db91221 = #345, endgültiger Pin; zuvor vom Zweig vorbereitet, Bytes gleich).
  `index.ts` (3a03db78…) hängt an Akte-Bausteinen und ist nur Vorlage für `native/native-stapel.mjs`.

## Nachweise (Browser, gebündelter App-Stand mit gestellter Android-Hülle – nicht Gerät, nicht Emulator)

- `npm run test:stapel`: 9 Proben grün. Echte Texterkennung (Tesseract, Seiten geputzt): 3-Brief-Stapel (4 Seiten) richtig in
  1 | 2–3 | 4 getrennt, Datum 12.11.2026, Absender „Stadtwerke …“, Termine 15.12.2026 und 10.01.2027; 4 Seiten in ~5 s.
- Masse: 31 PDFs mit 120 Seiten (digitale Briefe mit Textebene), Abbruch bei Seite ~40, Fortsetzen: jede Seite genau einmal
  gelesen, 68 Briefe getrennt und abgelegt, JS-Speicher danach 26–84 MB.
- Gegenprobe `tools/native/gegenprobe-stapel.mjs`: 26/26 (2 neu für den Kern-Nachzug; vorher 23/23) gefangen (Kontrolle grün; „Eingang startet nichts“ prüft `test-tresorordner`).
- Bestehende Kette `npm run test:native-web`: 131/131 grün (lokal, nach dem Rebase; `test-tresorordner` prüft jetzt auch die Meldung nach „Übernehmen“).

## Vorher veröffentlicht (Hauptsitzung, nicht von dieser Sitzung)

WPP 1.0.26 draußen: android-release Lauf 48421691184 und windows-release Lauf 48426617746 (beide success);
APK sha256 8a6305a1e8df18f342f583430e6dade7ca8736f0c7425e42f780b80cfe63885d, Setup sha256 b356e01be4819b69d10500250b8b09f1dbcb99cd8b45c861122b56ec36099243.
Dieser Stand (1.0.27) wurde danach auf main gebracht und ist **nicht** veröffentlicht.

## Grenzen

Nicht am Gerät. Masse-Probe ohne echte Texterkennung (die prüft B2 mit 4 Seiten). Seiten drehen und Wortsuche im Scrollband nicht
übernommen. Lesbare Kopie unter Android nur als ZIP. Kern 1.2.0 (Workflow PDF Basic main ad056ce, #146) und danach 1.2.1 (65c815d, Scan-Suche beim Öffnen; Stapel-Briefe werden nicht erneut erkannt, Probe B6) byte-gleich in `upstream/`; er bringt eigenes „Stapel prüfen“ und einen Lesekern-Anschluss mit – in der App bleiben deren Skript-Tags weg, es laufen die Pro-Anschlüsse (sonst doppelt umhüllte Texterkennung, zwei Werkzeuge, abbrechende Einstellungen). Folge: die PaddleOCR-Modelle liegen zweimal im Paket (~+27 MB). Später zu entscheiden: ein gemeinsames Werkzeug (Kern) mit dünnem Pro-Anschluss.
Kimhub-Eintrag nicht geschrieben (Sitzung nur auf dieses Repo begrenzt) – bitte durch M.

## Was Klaus am Gerät testet

1. Bibliothek → „Stapel prüfen“ → „Trennblatt drucken“ (einseitig).
2. 3–4 Briefe mit Trennblatt dazwischen scannen, PDF in „Stapel prüfen“ wählen. Weiterarbeiten, bis „Briefe bereit zum Prüfen“ erscheint.
3. „Prüfen“: stimmen die roten (sicheren) Schnitte? Denselben Stapel ohne Trennblatt: stimmen die gelb gestrichelten Vorschläge?
4. Einordnen: Titel, Ordner, Datum, Absender, Termine prüfen → „Stimmt“ → Ablegen. Liegen die Briefe im richtigen Ordner?
5. Einen langen Stapel starten, Bildschirm aus, nach ein paar Minuten nachsehen – läuft der Stand weiter? „Abbrechen“ und „Fortsetzen“ probieren.

## Startauftrag (nächste Sitzung)

```
Lies CLAUDE.md (Absatz „Stapel prüfen“) und docs/STAPEL-PRUEFEN.md. Ändert L den Kern (nur mit Ansage über M), neu ziehen:
node tools/native/stapel-kern-nachziehen.mjs --quelle ../Meine-Familienakte --commit <sha> --zweig main, dann npm run test:stapel
und WFP_CHROMIUM=… node tools/native/gegenprobe-stapel.mjs. Klaus' Gerätebefunde aufnehmen.
```
