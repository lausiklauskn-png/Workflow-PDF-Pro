# Sicherung gestreamt · Prüfen und Einordnen nur auf Knopfdruck (Pro-Umbau 3, 2026-10-28)

Leitfaden § 3 (`BookLedgerPro/docs/design/LEITFADEN-PRO-APPS-BEDIENUNG.md`), Befunde 7–9 aus der Probe am Tablet (Schritt E).
Nur in der App (Android und Windows). Kern `upstream/workflow-pdf` unverändert (`verify-upstream` 200/0).

## Sicherung gestreamt (`native/native-sicherung.js`)
- Einstellungen → „Bibliothek sichern und zurückholen“: derselbe Dialog des Kerns; „Sicherung erstellen“ und „Zurückholen“ gehen in der App
  durch diese Datei. Die Bibliothek wird **Dokument für Dokument** in Stücken zu 192 KB verschlüsselt und **sofort** in die Datei geschrieben
  (WorkflowFiles begin/append/finish, danach „Speichern unter“). Im Speicher liegt höchstens ein Dokument.
- Datei: `Workflow-PDF-Pro-Sicherung-JJJJ-MM-TT-HHMM.wfps` (Fassung 2). Schloss wie im Kern: PBKDF2-SHA256 600 000 → AES-256-GCM, Passwort nur
  im Arbeitsspeicher. Jedes Stück trägt Nummer + Kopf als Zusatzdaten; ein Schluss-Stück mit den Zahlen. Vertauschen, Weglassen,
  Abschneiden und verändertes Byte werden erkannt (eigene Meldungen).
- Inhalt wie im Kern: Ordner, Dokumente (Felder, Einträge), PDF, Originalfoto ungeprüfter Dokumente („Original, ungeprüft“).
- Zurückholen fügt hinzu, überschreibt nie (Rechnung des Kerns `WFP.Sicherung.zusammenfuehren`, je Dokument). Alte Sicherungen (`.json`,
  Fassung 1) holt weiter der Kern zurück. Fortschritt mit Balken, „bitte nicht schließen“, Abbrechen.
- **Gemessen** (Chromium im Behälter, `tools/native/test-sicherung.mjs`): 60-MB-Dokument — neuer Weg ohne messbaren Zuwachs am JS-Speicher
  (Stand vorher 190 MB, darin das Probedokument), der Weg des Kerns **+≈ 900 MB**. Datei 60 MB (kein base64-Aufblähen), jeder Schreibaufruf
  ≤ 256 KB, Zurückholen Byte für Byte gleich, zweites Mal nichts doppelt.
- ⚠ Nicht am Gerät gemessen. Ob die WebView am Tablet mit 60 MB in einem Dokument zurechtkommt (ein Dokument liegt beim Sichern einmal
  ganz im Speicher), ist offen. ✅ Seit Pro-Umbau 4 läuft die Sicherung als Hintergrundaufgabe weiter (Abschnitt unten). Hier stand:
  *„Keine native Hintergrundaufgabe: die App muss offen bleiben.“*

## Einordnen erst auf Knopfdruck, „Alle prüfen“ fragt (`native/native-hintergrund.js`)
- Ist die Bedeutungssuche an, lädt der Kern beim Start das Modell — das **Einordnen wartet** aber, bis „Einordnen“ getippt ist
  (Zeile unter der Suche: „Bedeutung: N Dokument(e) noch nicht eingeordnet. Suchen geht schon.“). Eine Frage nennt die Zahl und, wenn
  schon gemessen, die Zeit. Freigabe gilt bis zum Schließen der App; neue Dokumente kommen danach wie bisher dazu. Suchen (Frage) läuft frei.
- „▶ Alle prüfen“ fragt „Alle N noch nicht geprüften Dokumente prüfen?“. In der Auswahl-Leiste (langer Druck) steht „N gewählte prüfen“
  — prüft nur die gewählten, eins nach dem anderen.
- **Durchgereichter Tipp:** Start-Knöpfe (Alle prüfen, Einordnen, Auswahl prüfen, Bedeutung einschalten, Sicherung erstellen) reagieren
  nur auf einen Tipp, der **auf ihnen begonnen** hat. Nachgestellt: ein Fenster über dem Knopf, das sich beim Antippen schließt — als PWA
  (Kern ohne Schutz) startet derselbe Tipp „Alle prüfen“ von selbst, in der App wird er verworfen (`data-wpp-tipp-verworfen`).
  Tastatur (Enter) bleibt erlaubt. ⚠ Ob genau das am Tablet passiert ist, ist nicht bewiesen — nachgestellt ist der Mechanismus.
- ⚠ Grenzen: Einordnen wirkt auf alle Dokumente, nicht auf eine Auswahl (der Kern rechnet seinen Plan selbst). ✅ Seit Pro-Umbau 4 wartet
  auch die Bildbeschreibung auf einen Tipp, und alles läuft als Hintergrundaufgabe weiter (unten). Hier stand: *„Die Bildbeschreibung
  startet weiter von selbst, wenn sie eingeschaltet ist. Keine native Hintergrundaufgabe (WebView, App offen lassen).“*

## Proben
`npm run test:native-web` (53 grün, darin `test-sicherung.mjs` 2 und `test-hintergrund.mjs` 1, je mit Gegenprobe als PWA).
Gegenprobe von Hand (Wegwerf-Änderung, wiederhergestellt): Tipp-Schutz weg · Einordnen nicht angehalten · keine Frage vor „Alle prüfen“ ·
Auswahl prüft alle → je rot.

## Pro-Umbau 4 (2026-10-28): Bildbeschreibung auf Knopfdruck, Hintergrundaufgabe

- **Bildbeschreibung wartet** (`native/native-hintergrund.js`, Teil 4): der Kern ruft nach dem Laden `WFP.Bild.start()`, wenn die Wahl gemerkt
  ist — das lud das Bildmodell (256 MB, 1,2 GB Spitze) und beschrieb alle Fotos. In der App steht stattdessen in der Bildzeile „Bildbeschreibung:
  N Foto(s) noch nicht beschrieben.“ und **„Beschreiben“**; eine Frage nennt Zahl und Größe. Danach (je Sitzung) kommen neue Fotos wie bisher
  dazu. Kern unverändert (`start` wird in der App-Schicht umhüllt; `bildbeschreibung.js` lädt vor den App-Dateien).
- **Hintergrundaufgabe** (gemeinsamer Baustein aus Private Brain Pro, `native/pro-hintergrund.js` + `de.familyprojekt.hintergrund`, siehe dort
  `docs/HINTERGRUNDAUFGABE.md`): Sicherung erstellen/zurückholen meldet sich direkt an; „Alle prüfen“, „N gewählte prüfen“, Einordnen und
  Bildbeschreibung erkennt ein Blick je Sekunde auf den Kern (`ALLE.an`, Rechenaufrufe des Einordnens, `WFP.Bild.zustand()`) und meldet sie
  an/ab. Mitteilung „Sicherung läuft“ / „Prüfen läuft“ / „Einordnen läuft“ / „Bildbeschreibung läuft“ mit Stand und „Abbrechen“:
  Sicherung bricht ab wie der Knopf, Prüfen hält nach dem laufenden Dokument, Einordnen wartet wieder auf „Einordnen“, Bildbeschreibung schaltet
  aus (wie „Abbrechen“ des Kerns).
- Befund beim Bau: nachgeholte Dokumente ordnet der Kern im Zustand **„bereit“** ein, nicht „ordnet“ — erkannt wird das Einordnen deshalb an
  laufenden Rechenaufrufen (bis 2,5 s danach). Gefunden von der Probe.
- Proben: `tools/native/test-hintergrund-dienst.mjs` (Gegenprobe als PWA: der Kern lädt das Bildmodell beim Öffnen; Bildmodell als kleines
  Modul gestellt). Gegenprobe von Hand: Bild-Schutz weg · Meldung weg · Abbruch wirkungslos → je rot. `npm run test:native-web` 54 grün (vorher 53).
- ⚠ Nicht am Gerät gemessen (Mitteilung, Energiesparen des Herstellers, Timer in verborgener WebView).

## Pro-Umbau 5 (2026-10-28): der Kern kann es selbst — Umwege entfernt

Workflow-PDF 1.1.4 (Kern, `upstream/workflow-pdf`) startet beim Öffnen nichts mehr von selbst: die Bedeutung lädt nur das Modell, ordnet erst
auf „Einordnen“ ein; die Bildbeschreibung wartet auf „Beschreiben“; „Prüfen“ und „Einordnen“ stehen nebeneinander über den Karten, wirken auf
die Auswahl oder fragen „Alle N …?“, und alle drei melden sich selbst bei `window.ProHintergrund` an. Deshalb sind aus
`native/native-hintergrund.js` entfernt, ohne Funktion zu verlieren:
- das Anhalten von `SbkimEmbedding.embedPassageBatch` und der eigene Knopf „Einordnen“ in der Bedeutungszeile,
- das Abfangen von „Alle prüfen“ mit eigener Frage und der Knopf „N gewählte prüfen“ in der Auswahl-Leiste,
- das Umhüllen von `WFP.Bild.start` und der eigene Knopf „Beschreiben“,
- der Blick je Sekunde auf den Kern für die Hintergrundaufgabe.
Geblieben ist nur der **Tipp-Schutz** (Start-Knöpfe reagieren nur auf einen Tipp, der auf ihnen begann) — den hat der Kern nicht; Liste jetzt
`[data-pruef-alle-los], [data-einordnen], [data-bild-beschreiben], [data-bed-an], #siErstellen`.
- Proben: `tools/native/test-hintergrund.mjs` (keine Umwege mehr, Einordnen wartet, Frage, Auswahl, Tipp-Schutz mit Gegenprobe als PWA) und
  `tools/native/test-hintergrund-dienst.mjs` (Bildbeschreibung wartet; Prüfen/Einordnen/Beschreiben melden sich mit Stand beim gestellten
  Android-Dienst an und ab; „Abbrechen“ aus der Mitteilung hält das Einordnen an).
- Nebenbefund: `native-ohne-web.js` ersetzte einen Hilfe-Satz, in dem „🌐“ steht. Seit den Strichgrafiken des Kerns steht er in zwei Textknoten
  (getrennt am Symbol) und wurde nicht mehr ersetzt (`test-ohne-web` war rot: „installiert“ sichtbar). Jetzt zwei Teile; fällt der zweite weg,
  geht das Symbol davor mit.
- ⚠ Nicht am Gerät gemessen.

## Fassung 4: Fassung vor der Textschicht (Dokumentansicht 1.0.30, 21.12.2026)
- Hat ein Dokument eine Textschicht der Texterkennung mit aufgehobener Fassung davor (`‹id›~vorOcr`, `native-ocr.js`, für „Text
  durchsuchbar: nein“ beim Weitergeben), schreibt die Sicherung je Dokument ein zusätzliches Datei-Stück `art: "vorOcr"` und trägt
  **Fassung 4** (`WFPDF-SICHERUNG-4`). Ohne solche Dokumente bleibt es bei Fassung 2 bzw. 3 – ältere Apps lesen diese weiter.
- Ältere Apps lehnen Fassung 4 sauber ab („andere Fassung“), statt das neue Stück als PDF einzulesen. Fassung 2 und 3 liest die App weiter.
- Zurückholen legt die Fassung nur zu einem neu dazugekommenen Dokument ab (gleiche Kennung = derselbe Eintrag, nichts überschrieben).
- Probe `tools/native/test-sicherung-vorocr.mjs` (Format ohne Browser; App: erfundener Scan → Textschicht → sichern → frische App →
  zurückholen → Fassung Byte für Byte gleich, „ohne Textschicht“ geht), Gegenprobe in `gegenprobe-dokument-neu.mjs`. Nicht am Gerät.

**Fassung 5 (1.0.31, „Text ändern“):** enthält zusätzlich die Fassung vor der ersten Textänderung (`‹id›~vorText`, Datei-Art `vorText`), nur wenn es eine gibt (`d.wppText`). Eigene Marke `WFPDF-SICHERUNG-5`: 1.0.30 kennt die Art nicht und hielte sie für das PDF selbst; so lehnt es die Datei sauber ab. Ohne Textänderung entstehen weiter Fassung 2, 3 oder 4.

## App-Speicher auf Android: kann er geräumt werden? (Klaus' Frage, 22.12.2026)
Anlass: „Belegt: 13,9 MB … der Browser darf bei Platzmangel löschen“ klang für Klaus wie ein Limit. Was gilt, wenn **kein** Ordner gewählt ist:

| Aussage | Quelle | Wie sicher |
|---|---|---|
| Android löscht von selbst nur Zwischenspeicher, nicht die Daten einer App. Weg sind sie beim Deinstallieren oder „Daten löschen“. | Android-Verhalten, allgemein bekannt | sicher |
| `navigator.storage.persist()` wird in der Android-WebView immer abgelehnt. | Chromium `android_webview/browser/aw_permission_manager.cc`: `PERSISTENT_STORAGE` → `DENIED` | im Quelltext gelesen (main, 22.12.2026) |
| Die WebView hat keinen Schutz für einzelne Seiten. | `aw_browser_context.cc`: `GetSpecialStoragePolicy()` gibt `NULL` zurück | im Quelltext gelesen |
| Die WebView räumt den Speicher einer Seite ganz (Datenbank **und** Modelle), wenn weniger als min(2 GB, 10 % des Geräts) frei sind und die Seite mindestens halb so viel belegt, wie bis dahin fehlt. | `storage/browser/quota/quota_temporary_storage_evictor.cc` (`OnGotEvictionRoundInfo`, `kDiskSpaceShortageAllowanceRatio = 0.5`), `quota_settings.cc`, `quota_features.cc` | Regel im Quelltext gelesen; **am Gerät nicht nachgestellt**, die WebView auf Klaus' Tablet kann älter sein |

Folgen: 14 MB trifft es fast nie; mit großen Whisper-Modellen im App-Speicher (bis 1,1 GB) wird es möglich. Darum
- fragt „Herunterladen“ bei Mittel und Groß ohne gewählte Ablage zuerst nach dem Ordner „KI-Modelle“ (`T.frage` in `native-sprache.mjs`),
- steht über der Bibliothek höchstens einmal je Woche ein ruhiger Hinweis, wenn Dokumente nur im App-Speicher liegen und weniger als 3 GB frei
  sind (`speicherHinweis` in `native-einstellungen.js`, `wpp_speicher_hinweis_v1`),
- nennt „Tresor & Ablage“ hinter ⓘ, was gilt (`speicherSatz`). Den freien Platz nennt `WorkflowFiles.speicher`; `navigator.storage.estimate().quota`
  ist kein Maß dafür (fester Wert).
Im Tresorordner liegen die Dokumente außerhalb der WebView und sind davon nicht betroffen.
Proben: `test-einstellungen-neu` O und P, `test-sprache`; Gegenproben dazu.

## Beschädigte Dokumente (Kern ab 1.2.19, App 1.0.37, 26.12.2026)

Bis Kern 1.2.18 konnte ein fremder Arbeitsstand Angaben in falscher Form in die Bibliothek bringen; ein einziges solches Dokument ließ sie leer. Der Kern legt
sie jetzt beiseite: `WFP.Stand.schaden(d)` entscheidet, sie stehen in `S.kaputt` statt in `S.docs` und mit Namen über den Karten (`#dokKaputt`).

Regeln für die Hülle:

- **`S.docs` ist nicht die ganze Bibliothek.** Wer sichert, spiegelt, umzieht, aufräumt oder zählt, liest die Datenbank (`WFP.DB.all/keys('docs')`) oder nimmt `S.kaputt` dazu. Ein beschädigtes Dokument ist nie „gelöscht“.
- **Die Liste lädt nur der Kern** (`__wfpdf.ladeBibliothek()`), nie eine eigene Fassung davon. „Stapel prüfen“ hatte eine; mit einem beschädigten Dokument brach sie nach dem Ablegen ab.
- **Namen für Anzeige und Verzeichnis** über `WFP.Stand.alsText(d.name)`, sonst steht dort „[object Object]“.
- **Neue Dokumente** immer über `importDateien`. Eine Kopie, die die Hülle selbst schreibt (`native-vault.js`, „nicht gesicherter Stand“), trägt immer `pages` und `fields`; beides kann dort in falscher Form ankommen und darf die Ablage nie zuhalten.
- **Ohne `fields` oder `pages` ist seit Kern 1.2.20 kein Schaden.** Fehlende Seiten trägt der Kern nach dem Laden der Bibliothek nach, ein Dokument nach dem anderen (`seitenNachtragen`); die Hülle macht das nicht noch einmal. Bis dahin kann ein Datensatz ohne sie dastehen. Wer einen Datensatz selbst aus der Datenbank liest und Seiten zählt oder umbaut, ruft vorher `await WPPLuecken(id)` (`native-ocr.js`): die Seiten kommen einmal aus der PDF in den Datensatz, sonst ändert sich nichts. Ohne das fielen beim Anhängen die alten Seiten weg, und beim Teilen als „Ausfüllbar“ aus der Bibliothek fehlten alle Einträge (`mitSeiten` in `native-dokument.js`; `WFP.Export.exportieren` holt die Seiten nicht selbst).
- **`d.beiseite`** trägt Angaben (Briefkopf, Termine, Übersetzung), deren Form der Kern nicht kennt. Kopien, Sicherung und Umzug nehmen sie mit; nie wegwerfen.
- `assets/stand.js` steht vor `app.js`, sonst bricht `prepare-web` ab.

Probe `npm run test:kaputt` (A–J: alles, was die Hülle anlegt, Bestand aus dem echten Bündel 1.0.27, Stapel, Sicherung hin und zurück, Verzeichnis, Reste, Umzug,
Absturz, Reparieren), Gegenprobe `npm run test:kaputt-gegenprobe`. Von Hand zusätzlich mit Bestand aus 1.0.28 bis 1.0.36 (`ALT=<commit> ALT_FASSUNG=<x> TEIL=C`): nichts gilt als beschädigt.

## Diskette statt Hinweiszeile, Datum der letzten Sicherung (1.0.40, Klaus 28.12.2026)

- **Diskette:** Die gelbe Zeile „Die letzte Sicherung ist …“ (`#sicherungErinnerung` des Kerns) bleibt unsichtbar. „Sichern“ steht im Aufklappfeld ganz vorn, als Diskette. Empfiehlt der Kern eine Sicherung, ist sie rot,
  und der Aufklapp-Knopf hat einen roten Punkt. Liegt die Kachel in der Kopfleiste, ist sie dort rot, und der Punkt entfällt. Ein Tipp öffnet den Dialog mit „Wohin sicherst du?“. Kein „Später“, keine Belehrung.
- **Das Datum ging verloren:** Klaus hatte gerade gesichert, danach stand wieder „19 Tage alt“ da. Das Datum lag nur im `localStorage`, und den schreibt der Browser verzögert auf die Platte. Gemessen mit Chromium, hart beendet:
  1 s nach dem Schreiben weg; nach 8 früheren Schreibvorgängen noch nach 8 s weg, nach 30 s da. In einer Datenbank mit `durability: 'strict'` war es jedes Mal da. Darum schreibt `ProZeichen.gesichert(…).merken` beides
  (`WPPSicherungStand1`, nur das Datum), erst nachdem die Sicherung geschrieben und nachgelesen ist, und beim Start gilt das jüngere. Ob es an Klaus' Tablet genau so war, ist nicht belegt; die App wurde dort im selben Zug aktualisiert, das beendet sie hart.
  **Regel:** Was nach einem Absturz oder einer Aktualisierung noch stimmen muss, nie allein in den `localStorage` legen.
- Proben `test-bibliothek-neu` S, `test-pro-zeichen`, `test-arbeitsplatz` (von der älteren Fassung aktualisiert, gesichert, hart beendet; einmal mit dem echten Bündel 1.0.34 gefahren, `ALT_WWW`); Gegenproben dazu.

## Hintergrundaufgabe Fassung 11 (1.0.41, 29.12.2026, aus Private Brain Pro 31219f64)

- **Absturz beim Schließen behoben:** Stand „beginnen“ noch in der Warteschlange, während die App zuging, griff `ProHintergrundPlugin.vorrang` auf die zerstörte WebView zu. Probe `HintergrundNachSchliessenTest` (Emulator, normale Suite).
- **Lange Aufgaben laufen bei dunklem Bildschirm weiter** (Wake Lock, Recht `WAKE_LOCK` ohne Rückfrage). Zeitgrenze 30 Minuten ohne neuen Stand. Frei nach dem letzten „ende“, nach „Anhalten“ und bei der 6-Stunden-Grenze von Android.
- **App-eigen dazu:** `HintergrundSchluss.fensterWeg()`, gerufen in `MainActivity.onDestroy`. Der gemeinsame Baustein räumt nur auf, wenn die App aus der Liste gewischt wird oder eine Seite neu lädt; baut Android das Fenster sonst ab, blieben Mitteilung und Wachhalter bis zu 30 Minuten stehen, und „Anhalten“ erreichte niemanden. Gehört in die Quelle (Private Brain Pro), gemeldet. Probe `HintergrundWachTest`.
- **„Anhalten“ in der Mitteilung** (hieß „Abbrechen“): Beschreiben, Prüfen, Einordnen (= Bedeutungsindex), „Stapel prüfen“ und Sichern halten an, melden sich ab und lassen sich neu starten oder fortsetzen (`test-hintergrund-dienst`).
- **Grenze:** Der Knopf und der Name des Kanals sind Teil des Bausteins und nur Deutsch und Englisch; auf Russisch und Arabisch steht dort „Stop“. Titel und Stand der Aufgabe kommen aus der App in ihrer Sprache.
