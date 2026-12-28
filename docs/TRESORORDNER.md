# Gemeinsamer Tresorordner (`de.familyprojekt.tresor`) — Schritt B

Klaus (2026-10-26/27): ein Ordner für alle Pro-Apps (Private Brain Pro, Workflow PDF Pro, BookLedgerPro), **ein Passwort,
ein Ersatzschlüssel**; vorhandene Tresore ziehen ein, ohne neu verschlüsselt zu werden. **Gepflegt wird das Paket hier**
(Klaus' Wahl 2026-10-27); BookLedgerPro und Private Brain Pro kopieren es byte-gleich und pinnen es.

## Was es ist

Reines Java ohne Fremdbibliothek (eigenes kleines JSON, Hex statt Base64): läuft auf Android, auf der JVM (Proben) und in der
Windows-Java-Engine von Private Brain Pro. Einzige Android-Datei ist `SafAblage.java` (Speicherzugriff über die Ordnerwahl).

| Datei | Aufgabe |
|---|---|
| `VaultCrypto.java` | das Schloss PBV1 — **bis auf die `package`-Zeile byte-gleich** mit Workflow PDF Pro und Private Brain Pro (Rumpf-SHA-256 `a12fb6d5…`, von `tools/tresor/pins.mjs` geprüft) |
| `TresorOrdner.java` | Kopf, Hauptschlüssel, Passwort- und Ersatzplätze, Fach-Schlüssel, Dateien, Inhaltsverzeichnis, Marken |
| `Fach.java` | die zehn Fächer und wer schreiben darf (seit 2026-11-14 mit dem gemeinsamen Fach `profile`) |
| `Profile.java` | Profile für die Maske im gemeinsamen Fach `profile`: je App eine eigene Datei, alle lesen alle, neueste gilt |
| `Eintrag.java` | eine Zeile im Inhaltsverzeichnis (gleiches Format für alle Apps) |
| `Ersatzschluessel.java` | Shamir 5/3, gleiche Rechnung wie `VaultRecovery`, Vorsilbe `FPT1-` |
| `Ablage.java`, `DateiAblage.java`, `SafAblage.java` | der gewählte Ordner: Schnittstelle, java.io.File, Android-SAF |
| `StandBefund.java` | nur für die Meldung: ist ein unlesbarer Verzeichnis-Stand abgeschnitten oder verändert? |
| `DokumentAblage.java` | reines Java hinter `SafAblage`: suchen, gemerkte Ordnerlisten, anlegen ohne zu überschreiben |
| `Json.java` | kleines JSON (Objekte, Listen, Texte, ganze Zahlen) |

## Format `familyprojekt-tresorordner`, Version 1

```
<gewählter Ordner>/
  tresorordner.json                              Kopf: Kennung, Prüfwert (HMAC) des Hauptschlüssels — kein Schlüssel
  Tresorordner/kennwort-<uuid>.json              Hauptschlüssel, verpackt mit dem Passwort (PBKDF2-HMAC-SHA256 600 000, AES-256-GCM)
  Tresorordner/ersatz-<satz>.json                Hauptschlüssel, verpackt mit dem Ersatzschlüssel (5 Teile, 3 genügen)
  Tresorordner/fach-<fach>.json                  Fach-Schlüssel, verpackt mit dem Hauptschlüssel
  Tresorordner/verzeichnis/<fach>/<app>/v-<nummer>-<uuid>.fpt   Inhaltsverzeichnis (PBV1, Fach-Schlüssel), je Schreiber
  Tresorordner/marken/<app>/<fach>--<eintrag>.json             „übernommen“-Marken
  Private Brain/  Workflow PDF Pro/  BookLedgerPro/  Eingang-BookLedgerPro/  Eingang-WorkflowPDF/
  Private Brain V3/  Familienakte/  Eingang-Familienakte/      (seit 2026-10-31)
  Eingang-Private-Brain/                                      (seit 2026-11-01)
  Maske-Profile/<app>/<uuid>.fpt                              (seit 2026-11-14, Fach `profile`, gemeinsam)
```

- Jede Verpackung ist an Kennung, Art und Teil gebunden (`familyprojekt-tresorordner|<id>|kennwort|<platz>|<runden>`,
  `…|ersatz|<satz>`, `…|fach|<fach>`, `…|verzeichnis|<fach>|<app>|<nummer>`, `…|datei|<fach>|<uuid>`): eine Datei lässt sich
  nicht unter anderem Namen, in einem anderen Fach oder als älterer Stand unterschieben.
- **Einziehen** eines vorhandenen App-Tresors (`fachEinziehen`): nur dessen Datenschlüssel wird zusätzlich mit dem
  Hauptschlüssel verpackt. Keine Datei im Fach wird gelesen, geschrieben oder gelöscht.
- **Passwort ändern**: neuer Platz, zur Probe geöffnet, dann verschwinden die alten Plätze. Billig, weil nur der Hauptschlüssel
  neu verpackt wird. ⚠ Wer den entsperrten Schlüssel schon hatte (oder eine Kopie eines alten Platzes), bleibt drin; echtes
  Aussperren hieße neue Fach-Schlüssel und alles neu verschlüsseln.
- **Ersatzschlüssel** gilt für den Hauptschlüssel, also für alle Apps zugleich. Ein neuer Satz ersetzt den alten erst, wenn er
  geprüft geschrieben ist. Wiederherstellen setzt ein neues Passwort; die alten Passwort-Plätze gehen.
- **Rechte**: lesen darf jede App jedes Fach. Schreiben nur ins eigene Fach und in die Übergabefächer. Gelöscht werden nur eigene
  Verwaltungsdateien unter `Tresorordner/` (alte Plätze, ältere eigene Verzeichnis-Stände über drei) und eine in derselben
  Sitzung selbst angelegte, beim Prüfen durchgefallene Datei — **nie etwas in einem Fach**. „Übernommen“ ist eine Marke-Datei.
- **Inhaltsverzeichnis** je Fach und Schreiber (`id, name, art, datum, groesse, auszug ≤ 1000 Zeichen, verweis, schreiber,
  verschluesselung, sha256`). `fpt1` = Datei im gemeinsamen Format, jede App kann sie öffnen; `app` = Datei im App-eigenen Format
  (z. B. Private Brains HMAC-Namen) — andere Apps zeigen nur die Zeile. Übergabefächer sammeln die Stände aller Schreiber.
- Ein beschädigter neuester Stand wird gemeldet (`TRESOR_BESCHAEDIGT`), nicht still durch einen älteren ersetzt.

## Proben

```bash
node tools/tresor/pins.mjs                                  # Pins + VaultCrypto-Rumpf (CI: native-foundation, web-core)
cd android && ./gradlew testReleaseUnitTest                 # TresorOrdnerTest (CI: android-foundation)
TRESOR_JARS=<junit+hamcrest> node tools/tresor/gegenprobe.mjs   # baut Fehler ein, jede Probe muss rot werden
```

`TresorOrdnerTest` (9 Fälle, gestellter Ordner): falsches Passwort ändert nichts (Fingerabdruck aller Dateien gleich) ·
Passwortwechsel nimmt dem alten die Macht · Ersatzschlüssel öffnet mit Dreierkombinationen, zwei Teile nicht, Tippfehler und
fremde Teile nicht · Umzug eines nachgestellten Private-Brain-Tresors lässt jede Datei byte-gleich, eine andere App liest danach
dessen Dateien · fremdes Fach lesbar, nie beschrieben, nie gelöscht (Mitschrift jedes Löschens) · Übergabefach sammelt zwei
Schreiber · Bitkipper, umgebogener Eintrag, zurückgespielter Stand und fremder Prüfwert im Kopf werden erkannt · JSON.

Gemessen 2026-10-27 im Behälter (JDK 21, JUnit 4.13.2 ohne Gradle): **9 grün**; Gegenprobe **9 gefangen · 0 durchgerutscht**
(ein Fall war zuerst blind: das Zurückspielen ist doppelt gesichert — Nummer in der Verschlüsselung gebunden und im Inhalt;
die Gegenprobe nimmt jetzt beide weg).

## Grenzen (benannt)

- `SafAblage` ist im Behälter nicht übersetzt (kein Android-SDK); sie wird im Android-Lauf gebaut und gelintet, aber erst mit
  dem Plugin in Schritt C/D im Emulator gefahren. Nicht am Tablet, nicht an Klaus' SD-Karte.
- Workflow PDF Pro selbst nutzt das Paket noch nicht (Schritt D: Plugin, Einzug des eigenen Tresors, Gleichstand).
- **Windows**: kein Rust-Zwilling in `windows/core` bisher — Lücke für die Windows-Sitzung (Gleichstandsregel). Private Brain Pros
  Windows-Engine ist Java und kann das Paket direkt nehmen (`DateiAblage`).
- Zwei Apps, die gleichzeitig dasselbe Fach zum ersten Mal anlegen: die zweite nimmt den Schlüssel der ersten (Datei schon da).
  Echte Gleichzeitigkeit auf einer SD-Karte ist nicht gemessen.

## Schritt D1: Workflow PDF Pro zieht ein (27.10.2026)

Klaus' Wahl: der Knopf steht im **Tresor-Kasten der Einstellungen** („Speicher und Dokumenttresor“), sichtbar nur bei entsperrtem
Dokumenttresor. Probe zuerst an einer **Kopie** der SD-Karte (Dateien-App), erst dann der echte Ordner.

| Zustand | Anzeige | Knopf |
|---|---|---|
| noch nicht eingezogen | Erklärung (ein Passwort für alle Pro-Apps, Probe an einer Kopie, nur zwei neue Einträge) | **In den Tresorordner einziehen …** |
| eingezogen, offen | „Mit dem Tresorordner verbunden: <Ordner> · Einträge im Inhaltsverzeichnis: N“ | Inhaltsverzeichnis jetzt schreiben · Tresorordner sperren · Anderen Tresorordner wählen … |
| eingezogen, gesperrt | „Tresorordner gesperrt: <Ordner>“ | Tresorordner entsperren … · Anderen … |
| nicht erreichbar | „… nicht erreichbar (SD-Karte eingelegt?)“ | Anderen … |

**Ablauf:** Androids Ordnerwahl → gewählt wird die Ebene **über** „Workflow PDF Pro“. Sie passt nur, wenn darin genau der entsperrte
Tresor liegt (gleiche Kennung im Kopf `workflow-pdf-pro.tresor.json`) — eine byte-gleiche Kopie passt also auch; das macht die Probe
möglich, ohne die App auf die Kopie umzustellen. Sonst klare Meldung und nichts geschrieben: kein „Workflow PDF Pro“ darin · der
Ordner „Workflow PDF Pro“ selbst gewählt (Ebene darüber freigeben) · anderer Tresor · schon ein anderer Workflow-Tresor eingezogen.
Dann das Passwort **im Android-Fenster** (anlegen: zweimal + Hinweis; öffnen: einmal; „Auf diesem Gerät entsperrt halten“ merkt den
Hauptschlüssel im Android-Schlüsselspeicher, eigener Alias). `fachEinziehen("workflow-pdf-pro", Datenschlüssel)` + Eingangsfach
`Eingang-WorkflowPDF` anlegen. Rückweg: `tresorordner.json`, `Tresorordner/` und den leeren `Eingang-WorkflowPDF/` löschen.

**Inhaltsverzeichnis:** aus der Bibliothek (`docs` + `texte`): je Dokument Name (`.pdf`), Datum, Größe und SHA-256 der Datei
(aus dem Satz-Index, ohne die Datei zu lesen), Seitentext-Auszug ≤ 1000 Zeichen, `verweis: docs/<id>`, `verschluesselung: "app"`
(andere Apps zeigen nur die Zeile). Geschrieben nach dem Einzug, auf Knopfdruck und beim Verlassen der App (höchstens alle 2 Minuten),
**nur bei einer Änderung** (Java vergleicht mit dem eigenen Stand). Nur bei passendem Ordner (Kennung).

Teile: `TresorEinzug.java` (rein, JVM-Probe), `ProTresorordner.java` (Freigabe, Schlüsselspeicher), `ProVaultPlugin` (`tresorZustand`,
`tresorEinziehen`, `tresorVerzeichnis`, `tresorSperren`, Passwort-Dialog), `DocumentVault.tresorSchluessel()` (Kopie, nur nativ),
`native/native-tresorordner.js` (Abschnitt, Zeilen), Haken in `native/native-vault.js`.

Proben (gemessen 27.10.2026 im Behälter):

```bash
# JVM ohne Gradle (CI: testReleaseUnitTest): TresorEinzugTest 3 grün
WFP_CHROMIUM=… node --test tools/native/test-tresorordner.mjs        # 8 grün (echter Kern, echte Bibliothek, Brücke gestellt)
TRESOR_JARS=… WFP_CHROMIUM=… node tools/native/gegenprobe-tresorordner.mjs   # 9 gefangen · 0 durchgerutscht · 2 Kontrollen grün
```

`TresorEinzugTest`: Ordnerprüfung (passt · Fach selbst · ohne · fremder Kopf) · **Probe an einer Kopie**: Original unberührt, im Fach jede
Datei byte-gleich, neu nur die drei Einträge, BookLedgerPro bekommt mit demselben Passwort genau den Datenschlüssel, Rückweg ergibt den
Ausgangszustand · Inhaltsverzeichnis nur bei Änderung, Schreiber/Format fest, ungültige Kennung abgelehnt, Private Brain liest es.

⚠ Grenzen: das Android-Plugin ist hier nicht übersetzt (kein SDK im Behälter) — gebaut und gelintet in GitHub, **nicht im Emulator und
nicht am Gerät gefahren**; keine echte SD-Karte. Nur der aktive Speicherort zieht ein. Ohne Dokumenttresor (nur Gerätespeicher) gibt es
keinen Einzug. Windows: Lücke (kein Rust-Zwilling, `docs/PRODUKTSTAND.md`); die Datei tut dort nichts (keine Brücke).

## Einstellungen nach dem Leitfaden: „Tresor & Ablage“ (Klaus 2026-10-28, Umbau 2)

Wie Private Brain Pro #107 (Leitfaden `BookLedgerPro/docs/design/LEITFADEN-PRO-APPS-BEDIENUNG.md`):
- Knopf in den Einstellungen und Fenster heißen **„Tresor & Ablage“**. Darin untereinander **„Ablage von Workflow PDF Pro“**
  (der eigene verschlüsselte Ordner) und **„Tresor (alle Pro-Apps)“** (der Tresorordner), je mit **● Entsperrt / ● Gesperrt**,
  ganzem Pfad (`SD-Karte/…`, `Gerät/…`) und **„In Dateien öffnen“** (`WorkflowVault.ordnerOeffnen`, ACTION_VIEW auf den Ordner;
  ohne passende Dateien-App nennt die App den Pfad). Erklärungen hinter ⓘ, zugeklappt.
- **Ein farbiger Knopf** = nächster Schritt: ohne Ordner „Ordner wählen“, sonst im Tresor „einziehen“ bzw. „entsperren“; verbunden
  braucht keinen. „Ablage sperren“ nur bei offener Ablage, „Tresorordner sperren“ nur bei offenem Tresor.
  Ersatzschlüssel-Knopf: „Ersatzschlüssel für die Ablage erzeugen (3 von 5) …“. Die Übernahme zeigt einen Balken.
- **Keine Web-Reste** (`native/native-ohne-web.js`, nur in der App): „Browser“-Sätze des Kerns → App/Gerät (DE/EN/RU/AR),
  „Als App installieren“ und „Dauerhaft speichern lassen“ weg; „Speicher“ in den Einstellungen nennt die Ablage. Der Kern
  (`upstream/`) bleibt byte-1:1. Ausgenommen, wo es wirklich ein Browser ist (HTML-Ausgabe, Links im Feld, Chrome-Fläche, Diagnose).
- **„Auf Updates prüfen“** (Android, `WorkflowUpdates`, nur auf Tipp, öffentliche GitHub-Veröffentlichungen `vX.Y.Z` mit APK):
  „Du verwendest die aktuelle Version 1.0.6.“ / „Neu: 1.0.7 (du hast 1.0.6)“; „Neue Version herunterladen“ öffnet die feste Seite
  der Veröffentlichung, installiert nichts. Windows nennt die Version ebenso (`windows/bridge/updates.js`).
- Proben: `tools/native/test-ohne-web.mjs` (Rundgang durch Bibliothek, Einstellungen, Sicherung, Hilfe, Löschen, Ausgabe, Speichern,
  Übersetzen in DE und EN; kein Hin und Her mit der Sprachschicht; Kasten, Pfad, Knopf; Updates) · JVM `UpdateRegelTest` (5).
  Gegenprobe: Schicht leer → DE und EN rot; als PWA stehen die Browser-Sätze da (dort richtig).
- ⚠ Nicht am Gerät gemessen; ob Androids Dateien-App einen Ordner per ACTION_VIEW zeigt, ist offen. Sicherung gestreamt (~50 MB) ist
  noch nicht gebaut (eigener PR).

## Eingang-WorkflowPDF anzeigen und übernehmen (Pro-Umbau 5, 2026-10-28)

Andere Pro-Apps legen Dateien für Workflow PDF Pro in das Übergabefach **„Eingang-WorkflowPDF“** (BookLedgerPro: „An Pro-App geben …“).
Bisher zeigte Workflow PDF Pro es nicht an. Jetzt:
- **Einstellungen → Tresor & Ablage → Tresor (alle Pro-Apps)**, verbunden: Block „Eingang-WorkflowPDF“ mit „Neu im Eingang: N“, je Datei Name ·
  Datum · Größe, Erklärung hinter ⓘ, ein farbiger Knopf **„Übernehmen (N)“**. Ohne Neues: „Im Eingang liegt nichts Neues.“
- **Über den Karten** eine flache Zeile „Neu im Eingang: N“ mit „Übernehmen (N)“, solange der Tresorordner offen ist und etwas Neues liegt
  (4 s nach dem Start und beim Zurückkehren in die App).
- „Übernehmen“ liest **alle** neuen Dateien in Stücken zu 192 KB (`tresorEingangOeffnen`/`tresorEingangTeil`), gibt sie wie „Datei einlesen“ an
  den Kern (`importDateien`: ungeprüft, Prüfen auf Knopfdruck) und markiert sie **erst danach** als übernommen (`tresorEingangMarkieren` →
  `TresorOrdner.markeSetzen`). Im Fach wird nichts gelöscht. Schon markierte Einträge stehen nicht mehr da.
- Java: `ProTresorordner.eingang/eingangOeffnen/eingangTeil/eingangMarkieren` über `offenOderGemerkt()` (dieselbe Regel wie das
  Inhaltsverzeichnis: nach „Sperren“ von Hand öffnet der gemerkte Schlüssel nicht wieder), Plugin `WorkflowVault.tresorEingang*`.
  Das Paket `de.familyprojekt.tresor` ist **unverändert** (Pins bleiben).
- Probe: `tools/native/test-tresorordner.mjs` (Brücke gestellt: ein neuer und ein schon übernommener Eintrag, Hinweiszeile, Block, Übernehmen in
  mehreren Stücken, erst gelesen dann markiert, Dokument mit 3 Seiten ungeprüft in der Bibliothek, Hinweis danach weg).
- ⚠ Nicht am Gerät; die Java-Seite ist nur in der CI gebaut (JVM-Proben, `assembleRelease`), nicht mit einem echten SAF-Ordner gefahren.

## Neue Fächer: Private Brain V3, Familienakte, Eingang-Familienakte (Pro-Umbau 14 A3, Klaus 2026-10-31)

Klaus' Antworten 1 und 2: V3 bekommt ein **eigenes** Fach („Private Brain V3“, App-Kennung `private-brain-v3`), die Familienakte ein eigenes
(„Familienakte“, `familienakte`) und ein Übergabefach („Eingang-Familienakte“, jede App legt ab, die Familienakte liest). `Fach.java` hat damit
acht Fächer und fünf Apps (seit 1.11.2026 neun: dazu „Eingang-Private-Brain“, siehe unten). Ein Fach entsteht erst beim ersten Ablegen; ein älterer Tresor bleibt ohne Umbau gültig, alte Apps lesen die neuen
Fächer nur dann nicht, wenn sie sie nicht kennen (ihr `Fach.nachSlug` meldet `TRESOR_FACH_UNBEKANNT`, nichts wird verändert).
Probe: `TresorOrdnerTest.neueFaecherV3UndFamilienakteOhneUmbauAlterTresore` (V3 schreibt nur ins eigene Fach und in den Eingang, die Familienakte
liest beides, Private Brain Pro darf nicht in das V3-Fach). Gegenprobe ohne die Fächer: genau diese Probe rot.
⚠ V3 und die Familienakte ziehen das Paket noch ein (eigene Schritte), bis dahin bleiben die Ordner leer.

## Was im Tresor liegt und was nicht (Klaus' Antwort 6, 2026-10-31)

Im Tresorordner liegen nur verschlüsselte Dateien, je Fach ein verschlüsseltes Inhaltsverzeichnis (Name, Art, Datum, Kurzfassung ≤ 1000 Zeichen)
und die Marken „übernommen“. **Nie im Tresor:** Bedeutungs-Vektoren (Einordnung für die Suche nach Bedeutung), KI-Schlüssel, Mail-Zugänge,
Chef-PIN und Chefcode, der gemerkte Hauptschlüssel (Android-Schlüsselspeicher bzw. Windows-DPAPI). Diese bleiben in der jeweiligen App; eine
andere App rechnet ihre Vektoren selbst.

| App | legt in den Tresor | bleibt in der App |
|---|---|---|
| Workflow PDF Pro | Bibliothek (Arbeitsstand gesammelt), Inhaltsverzeichnis mit Seitentext-Auszug | Vektoren, Bildbeschreibung-Modell, KI-Schlüssel, Chefcode |
| BookLedgerPro | Sicherung des Bestands (`Sicherung/`), Beleg-Originale (`Belege/`) | Vektoren der Belege, Mistral-/Vision-Schlüssel, Chefcode |
| Private Brain Pro | Katalog-Inhaltsverzeichnis, Rechnungsmails in den Eingang von BookLedgerPro | Katalog-Vektoren, Mail-Konten, KI-Schlüssel, Chefcode |
| Private Brain V3 | (noch nicht eingezogen) | wie Private Brain Pro |
| Familienakte | (noch nicht eingezogen) | eigene Daten der Akte |

## Ort ändern: der Kern (Klaus' Antwort 3, 2026-10-31)

`de.familyprojekt.tresor.Umzug` (Quelle hier, reines Java, gleich für Android `SafAblage` und Windows `DateiAblage`):
1. **Kopieren:** jede Datei des alten Orts an denselben Pfad am neuen Ort, der Kopf `tresorordner.json` zuletzt (ein halber Umzug ist kein
   gültiger Tresorordner). Am neuen Ort wird **nie überschrieben**: eine Datei mit gleichem Pfad muss byte-gleich sein (dann gilt sie als schon
   kopiert, so geht ein abgebrochener Umzug weiter), sonst Abbruch `TRESOR_UMZUG_KONFLIKT`. Ein fremder Tresorordner am neuen Ort:
   `TRESOR_UMZUG_FREMDER_TRESOR`, nichts wird geschrieben.
2. **Prüfen:** jede kopierte Datei wird am neuen Ort neu gelesen und per SHA-256 mit dem Original verglichen; am Ende muss der Kopf dieselbe Kennung tragen.
3. **Umschalten** (Aufgabe der App, erst nach Erfolg): die App merkt sich den neuen Ort und legt am alten Ort die kleine Datei
   `Tresorordner/umgezogen.json` an (Kennung, Anzeigename des neuen Orts, Zeit). Sonst ändert sich am alten Ort nichts; er bleibt, bis der Nutzer
   ihn selbst löscht. Von einem Ort mit diesem Vermerk wird nicht noch einmal umgezogen (`TRESOR_UMZUG_SCHON_UMGEZOGEN`); die anderen Pro-Apps
   lesen den Vermerk (`Umzug.vermerk`) und bitten, den neuen Ort zu wählen, statt still am alten weiterzuschreiben.

Proben: `TresorOrdnerTest.ortAendernKopiertPruefendUndLaesstDenAltenOrt`, `…UeberschreibtNieUndNimmtKeinenFremdenTresor` (JUnit 12 grün);
Gegenprobe `tools/tresor/gegenprobe.mjs` vier neue Fälle (überschreiben, fremder Tresor, Kopf zuerst, Vermerk übergangen) je gefangen.
⚠ **Noch nicht gebaut:** der Knopf „Ort ändern …“ in den Apps (Android: Ordnerwahl, Umzug im Hintergrund, Umschalten; bei Workflow PDF Pro
zusätzlich den Dokumenttresor auf „Workflow PDF Pro/“ am neuen Ort umstellen) und Windows. Nicht am Gerät gemessen.


## Ergänzung für Familienakte-Verbund (1. November 2026)

`eingang-private-brain` ist der fehlende Rückweg zu **Private Brain Pro**, nicht zu V3.
Der neue neunte Fachname wird erst bei der ersten Ablage angelegt. Format, Hauptschlüssel,
bestehende Dateien und App-Kennungen bleiben unverändert; kein Umbau alter Tresore beim Öffnen.

`marken(slug, app)` liest die bestehenden Marken einer ausdrücklich benannten App. Damit kann
auch der Sender die Marke des tatsächlichen Empfängers lesen. `marken(slug)` behält sein Verhalten;
Schreiben erfolgt weiterhin ausschließlich unter der eigenen App-Kennung. Eine eigene Sendermarke
ist keine Empfängerquittung. Der aufnehmende App-Adapter muss zuerst Datei und Eingangsdatensatz
dauerhaft bestätigen und darf erst danach die bestehende Marke setzen. Das Paket allein erledigt
noch keinen App-Eingang. Empfänger/Größe/Prüfsumme sind beim Adapter zusätzlich zu prüfen.

Lokal: vollständige kanonische JVM-Probe 13 Fälle grün; Private-Brain-Eingang, unverändertes
Altformat, mehrere App-Kennungen und Originale sowie getrennte Sender-/Empfängermarken enthalten.
Drei gezielte Gegenproben (falscher Empfänger, Sender- statt Empfängermarke, ungeprüfte App-Kennung) wurden gefangen. Android-SAF und reale Datenträger sind dadurch nicht als am Gerät geprüft ausgewiesen.

### Gemeinsamer Baustein `Uebergaben`

Die Auswahlwege verwenden denselben kleinen Java-Baustein: Originale bleiben FPT1-Dateien im
bekannten Übergabefach. Ein JSON-Kopf im bestehenden verschlüsselten Auszug nennt Vertrag,
stabile Übergabe-/Quelldokumentkennung, Quell-/Ziel-App und optionalen Bezug zur vorherigen
Fassung. Dateiname, Typ, Größe und SHA-256 bleiben im vorhandenen Eintrag. Keine neue
Verschlüsselung und kein Wechsel der Formatversion.

Wiederholung derselben Kennung/Fassung liefert denselben geprüften Eintrag. Anderer Inhalt mit
identischer Kennung ist ein Konflikt. Eingangslisten lesen keine Sammlung aller Originalbytes.
Lesen und Quittieren prüfen Ziel, Herkunft, Grenze von 20 MiB und tatsächliche Originalbytes.
`quittieren` darf der Geräteadapter erst nach seiner bestätigten dauerhaften Eingangs-Transaktion
aufrufen. `bestaetigt` liest die Marke der Ziel-App; Ablage im gemeinsamen Fach alleine ist noch
kein erfolgreicher Ziel-Eingang. Die Originale im Übergabefach werden nicht gelöscht.

JVM-Suite jetzt **15/15**: Familienakte ↔ alle drei Ziel-Apps (sechs Wege), Rückbezug,
Wiederholung, Konflikt, falsche Prüfsumme, Überschreitung der Größe und Originalerhalt.
Drei weitere Gegenproben gefangen (Konfliktprüfung, früher Erfolg, Original-Prüfsumme).
Dies ist der gemeinsame Baustein, noch kein Nachweis seiner vollständigen Verdrahtung in
Android, Windows oder den eigenständigen Oberflächen. V3 bleibt eine getrennte Variante.

## Ordnerwahl und keine offenen Dateien im Tresor (Klaus 2026-11-03, „Ja zum Plan“)

Befund von Klaus' SD-Karte: in `Privat Brain Pro Hauptablageordner/Workflow PDF Pro/` (die Ablage = das Fach, verschlüsselte
`.wpv` und eine verschlüsselte `.wfps`-Sicherung) lagen zusätzlich **offene** Dateien (zwei „Eröffnungsmail …pdf“, zwei
„….workfloh.json“), zwei weitere `.workfloh.json` direkt im Hauptablageordner — vermutlich über „Speichern unter“ oder Teilen.
Gelöscht wurde dort nichts.

**1 Ordnerwahl (Android).** Reine Regeln in `OrdnerWahl.java` (JVM-Probe `OrdnerWahlTest`), benutzt von `ProVaultPlugin`:
- Ablage („Ordner wählen / vorhandenen Tresor öffnen …“): der Hauptablageordner **oder** der Ordner „Workflow PDF Pro“ darin
  öffnen dieselbe Ablage (das tat `DocumentVault.inspect` schon, wenn der Kopf `workflow-pdf-pro.tresor.json` da ist).
  **Nie verschachteln:** ein Ordner „Workflow PDF Pro“ wird nur leer genommen (`OrdnerWahl.unterordnerAnlegen`); mit Inhalt, aber
  ohne Kopf → `VAULT_ORDNER_FACH_OHNE_KOPF`, nichts angelegt. Vorher entstand dort „Workflow PDF Pro/Workflow PDF Pro“.
- Abgelehnt mit Klartext, nichts angelegt: „Tresorordner/“ (auch umbenannt, erkannt an Passwort-Plätzen + `verzeichnis/`) und
  Ordner anderer Apps oder Eingang-Fächer.
- **Rückfrage** vor einer neuen Ablage, wenn kein Tresor zu erkennen ist (kein `tresorordner.json`) oder ein leerer
  „Workflow PDF Pro“ gewählt wurde: „Wähle den Ordner, in dem tresorordner.json liegt“ · Abbrechen · Anderen Ordner wählen ·
  Neue Ablage hier anlegen. Ist `tresorordner.json` da und fehlt nur das eigene Fach, legt die App „Workflow PDF Pro“ ohne Frage an.
- Gemeinsamer Tresor (Einziehen und „Tresorordner verbinden“): App-Ordner oder „Tresorordner/“ gewählt → klare Meldung
  (`TRESOR_ORDNER_APP_ORDNER`, `TRESOR_ORDNER_VERWALTUNG`), ohne `tresorordner.json` → `TRESOR_NICHT_VORHANDEN` mit „Es wurde kein
  neuer Tresor angelegt“. **Hochgehen** geht mit Androids Ordnerwahl nicht; nur wenn diese App für die eigene Ablage schon die
  Freigabe genau der Ebene darüber hält und dort der Tresor liegt, nimmt sie diese und sagt es („Verbunden ist jetzt der Ordner
  darüber …“). Sonst nie still ein neuer Tresor.

**2 Keine offenen Dateien in den Tresor.** `TresorSchutz.java`: liegt das Ziel aus „Speichern unter“ (`ACTION_CREATE_DOCUMENT`,
also PDF, `.workfloh.json`, ZIP aus `ProFilesPlugin.save`, und die Ersatzschlüssel-Datei) in einem Ordner, für den die App eine
dauerhafte Schreibfreigabe hält (nur Ablage und Tresorordner), fragt Android: „Dieser Ordner ist der Tresor – dort liegen nur
verschlüsselte Dateien … Lieber z. B. Downloads wählen.“ · Abbrechen · Trotzdem speichern. Abbrechen entfernt nur das eben
angelegte, nachweislich leere (0 Byte) Ziel. **Erkannt** wird über die Dokumentkennungen von Androids Speicher-Anbieter
(Gerät, SD-Karte: `<Speicher>:<Pfad>`). **Nicht erkannt:** Ziele über andere Anbieter (Downloads-Ansicht, Drive …), „Teilen“ an
eine Dateien-App, die selbst in den Tresor speichert, und Windows (eigener Weg, Lücke in `docs/PRODUKTSTAND.md`).

**3 Hilfe „Wo liegt was?“** (`native/native-wo-liegt-was.js`, app-eigen; gemeinsame Bausteine unverändert): Knopf im Kasten
„Tresor & Ablage“ (auch im Sperrzustand) und im Fenster „Zusammenarbeit mit Pro-Apps“. Text aus dem gemeinsamen Plan, darunter
„Diese App: Ordner „Workflow PDF Pro“ · Eingang: „Eingang-WorkflowPDF““, der Menüweg und „mit echtem Namen speichern“.
DE und EN; RU/AR zeigen Deutsch.

**4 Original speichern / echte Namen:** gibt es schon im Kern (Bibliothek: 📤 beim Dokument; „📤 Ordner ausgeben“ → „Original,
unverändert“ → ZIP); die Hilfe verweist darauf. Nichts neu gebaut.

**5 Fächer:** neun (siehe `Fach.java`), die frühere Zeile „acht Fächer“ ist als damaliger Stand gekennzeichnet.

Proben (3.11.2026, Behälter, kein Gerät): JVM `OrdnerWahlTest` 7 grün (+ `TresorEinzugTest` 3) · `test-tresorordner.mjs` 15 grün (5 neue Teilproben + Quelltext-Verdrahtung) · `test-pro-verbund.mjs` 18 grün (1 neu) · Gegenprobe `TRESOR_JARS=… WFP_CHROMIUM=… node tools/native/gegenprobe-ordnerwahl.mjs` **20 gefangen · 0 durchgerutscht**, 2 Kontrollen grün. Android-Klassen nur gegen das Android-14-Framework (Robolectric android-all) mit selbst geschriebenen Capacitor/AndroidX-Hüllen übersetzt, nicht im Emulator und nicht am Tablet.

Das Paket `de.familyprojekt.tresor` ist **unverändert** (Pins bleiben, nichts nachzuziehen).

## Nur den Speicher wählen – den Hauptordner findet oder legt die App an (Klaus 2026-11-04)

Klaus: „Er soll nur die SD-Karte oder den Hauptspeicher zuweisen … die Apps sollen die Ordner selbst anlegen, benennen und den
Pfad suchen. Es soll nie wieder passieren, dass ich eine Datei in einen falschen Ordner ablege.“ · „Kann jeder den Namen selber
wählen? … Familienprojekt oder Family-Projekt.“

**Schritt 1 (dieser Stand): die gemeinsame Regel im Paket** `de.familyprojekt.tresor` (byte-gleich in alle Pro-Apps):
- `Hauptordner.suchen(gewählter Ordner, Name)`: Tresor erkannt am **Inhalt** (`tresorordner.json`), nie am Namen —
  `GEFUNDEN` (der Ordner selbst oder genau ein Ordner darin, auch ein alter wie „Privat Brain Pro Hauptablageordner“) ·
  `ANLEGEN_HIER` (leerer Ordner) · `ANLEGEN_DARIN` (Speicher mit Inhalt: neuer Hauptordner darin) · `UNTERORDNER` (Fach,
  Eingang oder Verwaltung gewählt, auch umbenannt am Inhalt erkannt: nichts tun) · `MEHRERE` (nie raten).
- `Hauptordner.name(…)`: Name frei wählbar, Vorschlag **„Family-Projekt“**; abgelehnt: verbotene Zeichen (Windows/FAT),
  „.“/„..“, > 80 Zeichen, Namen von Fächern und Verwaltung.
- `Hauptordner.ablage(…)` + `UnterAblage`: die App arbeitet im Hauptordner, auch wenn nur der Speicher freigegeben ist;
  nie in einen vorhandenen Ordner mit Inhalt hinein (`TRESOR_NAME_BELEGT`).
- Proben: JVM `HauptordnerTest` 9 grün, `TresorOrdnerTest` 15 grün (javac + JUnit 4.13.2 im Behälter); Gegenprobe von Hand
  6 eingebaute Fehler → je rot.

**Schritt 2 (verdrahtet in Workflow PDF Pro, Android):** Einstellungen › „Tresor & Ablage“ › **„Tresor einrichten – nur Speicher
wählen …“** (`WorkflowVault.tresorEinrichten`, `ProVaultPlugin`):
1. Speicher wählen (SD-Karte, Gerätespeicher oder einen Ordner darauf). `Hauptordner.suchen` sagt, was dort ist; ein Fach, ein Eingang,
   die Verwaltung oder mehrere Tresore werden abgewiesen (`TRESOR_ORDNER_UNTERORDNER` / `…_MEHRERE`), **bevor** etwas angelegt wird.
2. Liegt im Speicher schon anderes: Name des neuen Hauptordners (Vorschlag „Family-Projekt“, frei wählbar, geprüft mit `Hauptordner.name`).
3. **Ein** Passwort-Fenster für Tresor **und** eigene Ablage „Workflow PDF Pro“ darin. Vorhandener Tresor: erst das Passwort prüfen
   (falsch → neu versuchen, nichts geschrieben), dann den Hauptordner anlegen, die Ablage öffnen oder anlegen, einziehen. Hat eine alte
   Ablage ein anderes Passwort: `TRESOR_ABLAGE_PASSWORT_ANDERS`, nichts verändert (alter Weg „Ordner wählen …“ bleibt).
4. **Lies-mich** `LIES-MICH.txt` im Hauptordner (`Hauptordner.liesMichAnlegen`, nur wenn sie fehlt oder noch genau der alte Text des Pakets ist; eine bearbeitete bleibt).
- Die Freigabe bleibt der gewählte Speicher; gearbeitet wird im Hauptordner darunter (`SafAblage` mit Wurzelkennung,
  `DocumentVault.inspectIn`, `ProTresorordner.baumSetzen(baum, wurzel)`). Android gibt für einen Unterordner keine eigene Baum-Freigabe her.
- **„Speichern unter“ in den Tresor ist gesperrt, nicht mehr gefragt** (auch die Ersatzschlüssel-Datei): leeres Ziel wird entfernt,
  ein Hinweis erscheint, nichts wird geschrieben. Erkannt am **Inhalt** der Ordner über dem Ziel (`tresorordner.json` oder
  `….tresor.json`, `OrdnerWahl.oberordner`, `TresorSchutz.geschuetzt`) – der Rest der SD-Karte bleibt frei, auch wenn der ganze Speicher
  freigegeben ist. Nur Androids Speicher-Anbieter (Gerät, SD); andere Anbieter werden nicht erkannt (benannte Grenze).
- Windows: noch nicht (Knopf erscheint nur, wo die Brücke `tresorEinrichten` hat).
- Proben (Behälter, kein Gerät, kein Android-SDK): JVM `HauptordnerTest` 10, `TresorOrdnerTest` 15, `OrdnerWahlTest` 8 grün ·
  `test-tresorordner.mjs` 15 grün (Quelltext: Reihenfolge prüfen → anlegen → Ablage → Einzug → Lies-mich; Sperre) · Gegenprobe
  `gegenprobe-ordnerwahl.mjs` 4 neue Fälle gefangen. Die Android-Klassen übersetzt erst die CI; am Gerät nicht geprüft.

Paket geändert (`Hauptordner`, `SafAblage.kennung`): Pins neu (`node tools/tresor/pins.mjs --schreiben`), nach Familienakte,
BookLedgerPro und Private Brain Pro nachziehen.

## Fach `profile` – Profile für die Maske (2026-11-14)

Klaus (14.11.2026, Plan Pseudonymisieren in der Familienakte `docs/PLAN_PSEUDONYMISIEREN.md`, Stufe C): die Profile für das
Pseudonymisieren (Personen, Schreibweisen, Nummern nur als HMAC-Fingerabdruck, „immer verdecken“/„darf bleiben“) liegen im Tresor und
gelten für alle Pro-Apps. Dafür gibt es ein **gemeinsames Fach** – ohne Besitzer und ohne Empfänger (`Fach.istGemeinsam()`):

- Slug `profile`, Ordner **„Maske-Profile“** (ein Ordner „Profile“ wäre mit eigenen Ordnern leicht zu verwechseln). Entsteht beim ersten Ablegen;
  ältere Tresore bleiben unverändert gültig.
- `Profile.schreiben(bytes, datum)`: jede App legt ihre eigene Datei ab (`Maske-Profile/<app>/<uuid>.fpt`, Name `maske-profil.json`,
  Auszug = Vertrag `familyprojekt-maske-profil/1`, höchstens 1 MiB). Gleicher Inhalt wie die eigene neueste → nichts Neues. Das eigene
  Verzeichnis nennt danach nur die neue Fassung; die alte Datei **bleibt liegen** (in keinem Fach wird gelöscht).
- `Profile.lesen()`: je App die neueste Fassung (eigene zuerst), mit Längen- und SHA-256-Prüfung; eine beschädigte Datei einer App wird mit
  `fehler` gemeldet und hält die anderen nicht auf.
- Der Inhalt ist für das Paket undurchsichtig. Das Format bestimmt die Maske (Familienakte `lib/maske-profil.ts`, später Sage Modul 25 Gen. 3).
- „Überall suchen“ (`native/pro-ueberall.js`) kennt das Fach nicht und durchsucht es nie.
- Probe `profileGemeinsamJeAppNeuesteGiltNichtsGeloescht` (zwei Apps, neueste gilt, alte Datei bleibt, kein Klartext im Ordner,
  beschädigte Datei), Gegenprobe vier Fälle (`NUR_FALL=Profil`).

## Ein Arbeitsplatz, zwei Fragen (Klaus 2026-12-03)

Plan: Privat-Brain-Pro `docs/PLAN_2026-12-03_EIN-ARBEITSPLATZ-ZWEI-FRAGEN.md`. **Ein Gerät, ein Arbeitsplatz. Jede Kopie auf einem anderen
Datenträger. Von Gerät zu Gerät über das Backup.** Der Nutzer wählt nur den **Speicher**, nie einen Ordner.

- **„Wo arbeitest du?“** – „Tresor einrichten – nur Speicher wählen …“ legt den Pro-Tresor jetzt mit dem **festen Namen
  `Family_Projekt_de`** an (`ProVaultPlugin.HAUPTORDNER`), ohne Namensfrage. Nur wenn ein Ordner dieses Namens schon mit fremdem
  Inhalt dort liegt, fragt die App nach einem anderen Namen. Erkannt wird ein Tresor weiter **am Inhalt** (`tresorordner.json`), also
  auch ältere unter anderem Namen. Darin der eigene Unterordner „Workflow PDF Pro“ (unverändert). Das Paket `de.familyprojekt.tresor`
  ist **unverändert** (sein `Hauptordner.VORSCHLAG` heißt weiter „Family-Projekt“; siehe Abschlussbrief).
- **Ablage außerhalb des Tresors:** im Abschnitt „Tresor (alle Pro-Apps)“ ein ruhiger Hinweis („Deine Ablage liegt noch außerhalb des
  Pro-Tresors.“, Zustand `aussen`, keine rote Leiste) mit **„In den Tresor umziehen …“** (`WorkflowVault.tresorUmziehen`): ohne neue
  Ordnerwahl legt die App im gemerkten Tresor ihren Unterordner an (ein Passwort-Fenster, erst prüfen, dann schreiben), danach die
  vorhandene Übernahme (`confirmMove` → `WFPVaultMigration.transfer`: schreiben, nachlesen, Prüfsumme vergleichen, **erst dann
  umstellen**). Die alte Ablage bleibt unverändert und gemerkt, bis der Nutzer sie löscht. Ohne gemerkten Tresor: „In den Tresor
  umziehen – nur Speicher wählen …“ (über `tresorEinrichten`); der alte Weg „In den Tresorordner einziehen …“ bleibt daneben.
- **„Wohin sicherst du?“** – Bibliothek sichern (Kern-Dialog, Adapter `native/native-sicherung.js`): Zeile „Wohin sicherst du?“ mit
  einem Knopf je eingestecktem Speicher (Gerät, SD-Karte, USB-SSD …; `WorkflowVault.volumes`), Erklärung hinter ⓘ. Die App legt im
  gewählten Speicher den festen Ordner **„Workflow PDF Pro Backup“** an (`SicherungsOrt`, `WorkflowFiles.sicherungsOrtWaehlen`) und
  legt jede Sicherung dort ab (`sicherungSpeichern`): nie überschrieben („… (2).wfps“), nach dem Schreiben nachgelesen und per SHA-256
  verglichen. Der Pro-Tresor selbst wird als Sicherungsort abgewiesen (`SICHERUNG_IM_TRESOR`); liegt die Sicherung auf demselben
  Datenträger wie Tresor oder Ablage, steht ein ruhiger Hinweis da. Ohne gewählten Speicher fragt „Sicherung erstellen“ zuerst danach.
  „Speichern unter“ bleibt nur dort, wo die Brücke den Sicherungsort nicht kennt (Windows).
- **Einlesen ohne Doppelungen:** das Zurückholen ergänzt nur; gleiche Kennung = derselbe Eintrag (Dokumente und Ordner tragen die
  beim Anlegen vergebene Kennung, `WFP.Sicherung.zusammenfuehren` des Kerns; Probe `test-sicherung.mjs` „Zweites Mal: nichts doppelt“).
- **Freigaben (Befund Private Brain Pro 1.0.67):** eine Android-Ordnerfreigabe gilt für den Ordner, nicht für den Teil der App. Hier
  gibt nur noch `Freigaben.zurueckgeben` eine Freigabe zurück, und nur, wenn weder eine Ablage (auch ältere Orte), der Pro-Tresor, der
  Sicherungsort noch die Modellablage dieselbe Adresse benutzt. Gefährlich war das hier vorher nicht (es gab keinen eigenen Rückgabeweg),
  aber mit „nur den Speicher wählen“ halten Tresor und Sicherung leicht dieselbe SD-Wurzel. **Gefunden:** das byte-gleich gepinnte
  `ModellAblagePlugin` (Vorlage Mein Mixarium) gibt bei neuer Wahl die alte Freigabe ohne Prüfung zurück. Nicht geändert (Pin); statt
  dessen legt `WorkflowVault.modellwahlVorher` deren Adresse vor der Wahl beiseite, wenn ein anderer Teil sie braucht, und
  `modellwahlNachher` stellt sie nach Abbruch wieder her (auch beim nächsten Start). Das Paket `de.familyprojekt.tresor` gibt keine
  Freigabe zurück – nichts nachzuziehen.

Proben (Behälter, kein Gerät): `tools/native/test-arbeitsplatz.mjs` 7 grün (A Quelltext, B JVM `SicherungsOrtTest` 6 – lokal mit
`TRESOR_JARS`/`ANDROID_ALL_JAR`, in der CI über Gradle –, C App mit gestellter Brücke in 390 px) · Gegenprobe
`tools/native/gegenprobe-arbeitsplatz.mjs`. Die Android-Klassen wurden lokal gegen Android 14 (Robolectric android-all) mit kleinen
Capacitor-/AndroidX-Hüllen übersetzt; Gradle nur in der CI. ⚠ Nicht am Gerät, kein echter USB-Speicher, Windows ohne Sicherungsort
und ohne Umzug (benannte Lücke).

## Schneller speichern: verschlüsselter Zwischenplatz (1.0.33, Klaus/HS-WPP 22.12.2026)
Ein Strich im Tresor las die ganze PDF einmal und schrieb sie zweimal, bevor er „gespeichert“ war. Jetzt:
- **Prüfwert statt Vorab-Lesen:** Ob die Datei noch die ist, auf der gerechnet wurde, sagt der Prüfwert ihres Tresor-Datensatzes (`istStand`,
  `vault-gate.js`). Unbekannt → wie bisher ganz lesen und vergleichen.
- **Zwischenplatz** (`native/vault-zwischen.js`, Browser-Datenbank `WPPTresorZwischen1`): Die geänderte PDF mit ihrem Seitentext liegt sofort
  AES-GCM-verschlüsselt da und geht nach 10 s Ruhe, spätestens nach 60 s, in EINEM Journal-Eintrag mit den Datensätzen in den Tresor; außerdem sofort
  bei Speichern, Schließen, Hintergrund, Sperren, Ablagewechsel und vor jedem anderen Schreiben. Ein Eintrag je Dokument, der neueste ersetzt den
  vorigen – gelöschte Seiten überleben hier nicht. Der Journal-Code ist unverändert.
- **Schlüssel:** 32 zufällige Byte, in der Hülle doppelt verpackt (innen Ablage-Schlüssel, außen Androids Schlüsselspeicher bzw. DPAPI;
  `DocumentVault.zwischenSchluessel`, Rust `zwischen_schluessel`). Herausgegeben nur bei entsperrter Ablage, im WebView nicht auslesbar eingelesen.
  Ist der Zwischenplatz leer (Sperren, Hintergrund, Wechsel), wird er weggeworfen. Grenze: solange die Ablage offen ist, liegt er im
  Arbeitsspeicher der App, wie das offene Dokument auch.
- **Während der Tresor schreibt**, liest die App den gesammelten Stand ohne Warten (`vault-db.js`, `fremd`): der nächste Strich wartet nicht auf den
  vorigen. Steht ein anderes Schreiben an (Einlesen, Löschen), liest alles wie bisher erst danach.
- **Eine nicht lesbare Datei** im Zwischenplatz hält die Ablage nie zu; ihr Stand wird als Kopie abgelegt.
- **Dieselbe Ablage erneut freigegeben** („Ordner erneut freigeben …“, „Ordner wählen“) behält den Schlüssel; ist sie unter zwei Orten bekannt, gibt es
  trotzdem nur einen, und „weggeworfen“ gilt für beide (`VaultLocations`).
- **Tresor zu** (gesperrt, Entsperren gescheitert): nichts wird lesbar abgelegt. Ein Strich bleibt dann im Arbeitsspeicher, der Dialog sagt es
  (`#nativeNurImSpeicher`), und nach dem Entsperren derselben Ablage wird er versiegelt.
- **Zwei Fenster:** wer den Schlüssel im Speicher hat, hält eine gemeinsame Sperre (`navigator.locks`); weggeworfen wird er nur, wenn kein anderes
  Fenster ihn hält. Eingespielt wird beim Start nacheinander, nie zugleich. Den Eintrag eines anderen Fensters ersetzt keines, der eigene liegt daneben.
- **Reihenfolge:** Es zählt der Aufruf, nicht, wessen Prüfwert zuerst gerechnet ist. Löschen räumt nach einem noch laufenden Schreiben desselben
  Dokuments noch einmal nach.
- **Direkt wie bisher** gehen: Dateien über 50 MB, bei weniger als 2 GB freiem Gerätespeicher, wenn der Zwischenplatz nicht schreiben kann, und in
  Hüllen ohne `zwischenSchluessel`.

| Es passiert | Folge |
|---|---|
| Absturz vor dem Zwischenplatz | der letzte Schritt fehlt, die Datei ist heil (angenommene Striche hält ihr eigener, jetzt versiegelter Notstand) |
| Absturz danach oder mitten im Schreiben | nach dem Entsperren eingespielt; schon Geschriebenes wird am Prüfwert erkannt |
| Tresor inzwischen anderswo geändert | nichts überschrieben, der eigene Stand wird eine Kopie mit Hinweis |
| Sperren, Schreiben scheitert | trotzdem gesperrt; der Dialog nennt Dokument und Uhrzeit, nach dem Entsperren nachgetragen |
| Ablagewechsel, Schreiben scheitert | kein Wechsel, mit Grund |
| Schlüssel verloren | der Tresor gilt; Dokument und Uhrzeit werden genannt, gelöscht erst auf Tipp |

### Für die Abnahme: Format und Reihenfolge

**Im Tresorordner ist nichts neu.** Dateien, Journal, Kopfdaten und Schlüssel des Tresors haben dasselbe Format wie in 1.0.32; alte Tresore werden nicht
umgestellt. Neu ist nur, was außerhalb liegt, im App-Speicher:

| Wo | Inhalt |
|---|---|
| IndexedDB `WPPTresorZwischen1`, Fach `dateien` | `key` = Ablage-Kennung + „\|“ + Dokument-Kennung (ein Eintrag je Dokument; liegt dort der eines anderen Fensters, mit angehängter Sitzung daneben), `sitzung`, `vaultId`, `id`, `stempel`, `basis` (Prüfwerte der Tresor-Datei, auf denen der Stand beruhen darf; `null` = es gab noch keine), `zeit`, `iv` (12 Byte), `daten` = AES-256-GCM über den Datensatz `{bytes, texte}` (WFPKV1); mitgeprüft: Ablage, Dokument, Stempel, Basis |
| IndexedDB `WPPStricheNotstand1`, Fach `schritte` | `ablage`, `sitzung`, `k` (Dokument) offen; der Schritt in `geheim`, der Abdruck seiner Seiten (erkennt vertauschte Seiten) in `geheimDruck`, gleiches Verfahren, gleicher Schlüssel |
| Einstellungen der Hülle, Eintrag `zwischen` | der Schlüssel: 32 zufällige Byte, AES-GCM mit dem Ablage-Schlüssel, darüber Android Keystore bzw. DPAPI; an die Ablage gebunden |

**Ein Strich:** (1) Schritt versiegelt in den Striche-Notstand · (2) neue PDF rechnen · (3) Stand prüfen (Prüfwert) · (4) PDF und Text versiegelt in den
Zwischenplatz (`durability: strict`), erst danach gilt der Strich als gesichert · (5) Schritt aus dem Notstand.

**In den Tresor** (10 s Ruhe, spätestens 60 s, oder ein Anlass): (1) Journal „pending“ mit dem ganzen Inhalt · (2) PDF, Text, Datensätze einzeln, jeweils von der
Hülle bestätigt · (3) Verweis im Arbeitsindex · (4) Journal „done“ · (5) erst jetzt Eintrag im Zwischenplatz weg, und nur, wenn sein Stempel noch der geschriebene
ist · (6) Schlüssel weg, wenn nichts mehr wartet (Hintergrund, Sperren, Wechsel).

**Öffnen:** Passwort bzw. gemerktes Entsperren (unverändert) · offenes Journal zu Ende schreiben · Arbeitsindex abgleichen · Zwischenplatz einspielen · Notstand der
Angaben · Bibliothek frei · Striche nachtragen. Mit falschem Passwort gibt die Hülle keinen Schlüssel heraus und das Einspielen beginnt nicht; der
Zwischenplatz bleibt, wie er ist. Ein neues Passwort ändert den Ablage-Schlüssel nicht, Wartendes bleibt lesbar.

**Zurück auf 1.0.32: vorher die App einmal in den Hintergrund legen**, dann steht alles im Tresor. Sonst fehlen dort die wartenden Striche, ohne Hinweis.
Wartendes bleibt dann liegen und wird in 1.0.32 nicht gesehen. Die nächste neuere Fassung spielt es ein oder legt, wenn sich der Tresor inzwischen
geändert hat, eine Kopie daneben. Versiegelte Striche kann 1.0.32 nicht lesen. Feste Probe
`tools/native/test-tresor-fassungen.mjs` mit dem echten Bündel 1.0.32 (alter Tresor, Abbruch dort, zurück mit wartender Datei und mit versiegeltem Strich): nichts
verloren, 1.0.32 rührt Wartendes nicht an.

**Nur ein Fenster je Ablage (1.0.34):** Wer eine Ablage öffnet, hält eine Sperre (`navigator.locks`, `WPPAblageOffen1|<Kennung>`), bis er sie sperrt, wechselt
oder zugeht. Ein zweites Fenster zeigt nach 1,5 s „Diese Ablage ist schon in einem anderen Fenster offen …“ und macht von selbst weiter, sobald das erste zu ist.
„Trotzdem öffnen“ gibt es nicht. Android (`singleTask`) und Windows (Einzelstart, `tauri_plugin_single_instance`) starten ohnehin nur ein Fenster; die Sperre zählt,
wenn das System nach einem Absturz ein altes noch festhält. Die Sicherungen für zwei Fenster darunter (Schlüssel, Einspielen nacheinander, eigener Eintrag
daneben) bleiben. Ohne gewählte Ablage gilt die Sperre nicht.

**Einspielen (1.0.34):** Der wartende Eintrag bleibt, wie er ist, bis er bestätigt im Tresor steht, und wird nicht noch einmal abgelegt: auch nach mehreren Abbrüchen
liegt je Dokument eine PDF da. Dauert das Öffnen länger als 15 s, sagt es ein Hinweis; die Bibliothek bleibt zu. Ohne Einspielen wird nie geöffnet.

**Grenze beim Löschen:** Stürzt die App ab, bevor ein Löschen im Tresor bestätigt ist, ist das Dokument danach wieder da, unter Umständen mit einem älteren
Stand. Verloren geht dabei nichts.

**Nicht neu und weiter so:** Der Arbeitsindex der App (Dokument-Datensätze mit Feldwerten, Seitentext, Vektoren) liegt auch bei gesperrter Ablage
unverschlüsselt im App-Speicher (`WorkflohPDF1`). Der Zwischenplatz fügt dem nichts Lesbares hinzu.

**Notstand und Schnappschuss (1.0.37):** Der Notstand der Datensätze (`WPPTresorNotstand1`) ist mit dem Schlüssel des Zwischenplatzes versiegelt und liegt in `WPPTresorNotstand1v`, damit eine ältere Fassung weiter aufgeht; lesbare Einträge
älterer Fassungen werden noch eingespielt. Lässt sich nicht versiegeln, geht der Datensatz gleich in den Tresor. Geht jemand auf eine ältere Fassung zurück, öffnet sie die Ablage wie gewohnt; das Wartende kommt mit der neuen wieder (geprüft mit dem echten Bündel 1.0.32). Geht der Schlüssel verloren und stürzt die App
im selben Augenblick ab, fehlen höchstens die letzten Sekunden; der Dialog nennt das Dokument.
Der Kern schreibt beim Verlassen der Seite Name und Feldwerte des offenen Dokuments lesbar in den `localStorage` (`wfpdf_notstand_v1`). Die Hülle lässt das nur
noch zu, solange dieser Stand nirgends sicher liegt (weder versiegelt im Notstand noch bestätigt im Tresor). Vor dem Sperren wird erst gespeichert. Scheitert
das, bleibt der Schnappschuss liegen und der Dialog sagt es. Rest: endet die App genau zwischen der letzten Eingabe und dem Speichern, liegt er bis zum nächsten Öffnen da.

Proben `tools/native/test-tresor-schneller.mjs` (der Browser wird mit SIGKILL beendet und mit demselben Profil neu gestartet; gestellte Ablage),
Gegenprobe `gegenprobe-tresor-schneller.mjs`, CI-Job `tresor-schneller`; Rust `windows/core/tests/vault.rs`; Android `NativeDocumentVaultTest`
(Emulator, nur CI). Nicht am Gerät gemessen.

## Ordnerlisten merken statt je Datei neu auflisten (25./26.12.2026)

Android findet einen Namen nur, indem es den ganzen Ordner auflistet. `SafAblage` tat das für jede Datei, beim Abhaken eines Briefs viermal für den Ordner der
Marken und einmal für den der Übergaben. Jetzt klammert `Ablage.vorgang()` zusammen, was zusammengehört (Brief lesen, abhaken, senden, Umzug); darin gilt:
- Ein gemerkter Treffer zählt nur, wenn die Abfrage nach genau diesem Dokument Name, Art und Ordner bestätigt, sonst wird einmal frisch aufgelistet.
- Ein Fehltreffer wird immer frisch nachgesehen. Nach dem Anlegen wird nur das neue Dokument gefragt; „ (1)“ und „nie überschreiben“ wie bisher.
- Dateilisten sind nach dem Vorgang vergessen. Kennungen von Ordnern bleiben gemerkt (auch alle gelisteten Unterordner). Je Vorgang wird der ganze Weg von der Wurzel an
  einmal bestätigt (`findDocumentPath`): ein verschobener Ordner oder einer mit umbenannten Eltern zählt nicht mehr. Kann ein Speicher den Ort nicht
  nennen, gilt nichts Gemerktes (langsamer, nie falsch). Übrig: wird ein Ordner mitten in einem Vorgang verschoben, nachdem er bestätigt ist, gilt er bis
  zu dessen Ende. Der Umzug ist darum je Datei ein eigener Vorgang.

Gemessen im Emulator (API 35, Androids eigener Gerätespeicher, Brief 200 kB, Median aus 9; vorher → nachher in ms):

| Dateien im Ordner | 100 | 600 | 1.200 | Listen (1.200) | gelesene Zeilen (1.200) |
|---|---|---|---|---|---|
| Brief lesen | 172 → 57 | 149 → 110 | 283 → 161 | 12,2 → 9,3 | 1.227 → 148 |
| Brief abhaken | 167 → 96 | 382 → 196 | 695 → 315 | 21 → 10 | 4.854 → 1.218 |
| Brief senden | 244 → 182 | 559 → 442 | 989 → 722 | 34 → 8 | 3.730 → 1.233 |
| einzelne Datei anlegen | 76 → 23 | 128 → 76 | 249 → 134 | 3 → 1 | 2.413 → 1.204 |
| einzelne Datei lesen | 35 → 18 | 62 → 59 | 125 → 125 | 1,1 → 1,1 | 1.200 → 1.200 |
| Eingang ansehen | 125 → 62 | 175 → 194 | 326 → 331 | 11 → 9 | 1.217 → 1.213 |

Dazu kommen je Vorgang kleine Abfragen nach einzelnen Dokumenten und ihrem Ort (Brief senden bei 1.200: 19 und 16). Lesen einer einzelnen Datei und „Eingang
ansehen“ brauchen weiter eine Liste. Vom Rest sind bei 1.200 Einträgen rund 140 ms das Inhaltsverzeichnis, das jeder Vorgang neu entschlüsselt und liest; das
ist hier nicht geändert. „Vorher“ lief immer zuerst, und die Rechner der CI sind verschieden schnell: nur innerhalb eines Laufs vergleichen. Nicht am Gerät
gemessen: wie viel von den etwa 3 s je Brief am Tab S6 wegfällt, ist offen, ebenso SD-Karte, USB und Cloud-Speicher.

**Hart beendet mitten im Schreiben** (JVM, an jeder schreibenden Stelle von Senden und Abhaken, danach neu geöffnet): Vorhandenes bleibt lesbar, derselbe Schritt
gelingt noch einmal, kein Brief doppelt im Eingang. Bis 1.0.36 machte ein Ende beim Schreiben des
Inhaltsverzeichnisses das Fach dauerhaft unlesbar; das behebt der nächste Abschnitt.

Proben `DokumentAblageTest` (JVM, andere App legt an, ersetzt, benennt um, verschiebt, löscht mittendrin; hartes Ende), `NativeTresorVerzeichnisTest` (Emulator, gezählte Abfragen),
Gegenprobe in `tools/tresor/gegenprobe.mjs` („Verzeichnis: …“ 18 Fälle, „Abbruch: …“ 1; ganz 44/44 gefangen), Messung auf Zuruf `tools/native/run-tresor-messung.sh`.
Die anderen Pro-Apps ziehen das ganze Paket byte-gleich nach (neue Datei `DokumentAblage.java`).

## Halber Stand des Inhaltsverzeichnisses (26.12.2026)

**Fehler (bis 1.0.36, alle Pro-Apps):** Endete eine App hart, während sie den neuen Stand `v-….fpt` schrieb, blieb eine halbe Datei als neuester Stand liegen. Sender
und Leser meldeten für dieses Fach danach dauerhaft `TRESOR_BESCHAEDIGT`. Die Briefe und die älteren Stände waren noch da.

**1 Vermeiden:** Der neue Stand entsteht als `neu-<nr>-<uuid>.fpt`, wird auf den Datenträger geschrieben (`fsync`), nachgelesen und erst dann in `v-…` umbenannt
(`Ablage.umbenennen`, nie über eine vorhandene Datei). Jeder Leser, auch der bis 1.0.36 und `tresor-leser.html`, beachtet nur Namen nach `v-[0-9]{20}-<uuid>.fpt`.
Kennwort- und Ersatzschlüssel-Plätze gehen denselben Weg (`neu-kennwort-…`): ein halber Platz hätte jedes Entsperren verhindert. Liegen gebliebene eigene `neu-`-Stände
mit kleinerer Nummer räumt der Schreiber beim nächsten Schreiben weg, fremde nie. Kann ein Speicher nicht umbenennen, wird wie früher direkt geschrieben; dann hilft 2.

Meldet das Umbenennen einen Fehler, wird frisch nachgesehen, welcher Name da ist; der neue Stand wird unter seinem Namen noch einmal gelesen. Scheitert danach nur das
Aufräumen, gilt das Schreiben als gelungen. Einen abgelegten Brief nimmt `ablegen` nach einem Fehler nur zurück, wenn er nachweislich in keinem Stand steht.
Geschrieben wird nur auf genau den gelesenen Stand: Ist inzwischen ein anderer der neueste oder ein unlesbarer doch lesbar, wird neu gelesen (`verzeichnisAendern`).

**2 Heilen, eng und nie still:** Nur wenn die App `heilenErlauben()` ruft (sie muss `alleHinweise()` nach jedem Vorgang anzeigen; sonst bleibt es bei
`TRESOR_BESCHAEDIGT`), nur wenn genau der neueste Stand unlesbar und der direkt davor vollständig und echt ist. Zwei unlesbare Stände bleiben ein Fehler. Vorher wird
nach 0,4 s noch einmal nachgesehen, weil eine ältere App den Stand gerade schreiben kann. Ist der Kopf nicht mehr zu finden, heißt es „nicht erreichbar“, nie
„beschädigt“. Leser ändern nichts. Der Schreiber schreibt zuerst den neuen, geprüften Stand und legt erst dann die unlesbare Datei byte-gleich beiseite
(`beiseite-abgeschnitten-v-…` oder `beiseite-veraendert-v-…`): Bis dahin melden auch ältere Apps den Fehler, statt still den alten Stand zu nehmen. Kann der Speicher
nicht umbenennen, liegt vor dem Schreiben eine Kopie daneben (bei vollem Speicher wird die halbe Kopie wieder entfernt, das Original nie); endet die App dann, zählt der schon kopierte Stand nicht als zweiter unlesbarer. „abgeschnitten“ und
„verändert“ unterscheidet `StandBefund`; nur die letzten Zeichen oder der Anfang des letzten Stücks verändert sieht wie abgeschnitten aus.

**3 Dateien ohne Eintrag:** Im Stand davor kann die letzte Änderung fehlen. `ohneEintrag(fach)` nennt Dateien in Übergabefächern, die in keinem Verzeichnis stehen, mit
„schon quittiert“. Eingetragen werden sie nur durch erneutes Senden: `Uebergaben.senden` nimmt für denselben Brief die vorhandene Datei mit gleichem Inhalt, unter ihrer
alten Kennung und mit richtigem Bezug, Dokument und Namen. Eine Quittung gilt weiter, der Empfänger übernimmt nichts doppelt. Von wem eine andere Datei stammt, ist ihr
nicht anzusehen, darum trägt sie niemand sonst ein. Gelöscht wird nichts.

**4 Entsperren:** Ein halber Kennwort-Platz (ältere App) wird übersprungen. Passt das Passwort zu keinem anderen, bleibt es `TRESOR_PASSWORT_FALSCH` mit neuem Versuch;
`PasswortFalsch.halberPlatz` sagt dem Dialog, dass zusätzlich ein Platz unlesbar ist.

**5 Neues Fach, neuer Tresor:** `fach-….json` und `tresorordner.json` entstehen fertig unter `neu-<uuid>-…` und werden nur umbenannt, wenn der Name frei ist
(`einmaligSchreiben`; auf der Platte über einen zweiten Namen, der nie ersetzt). War eine andere App schneller, gilt ihre Datei und die eigene kommt weg. Danach wird
gewartet, bis zwei Blicke dasselbe zeigen (0,4 s, nur beim Anlegen). **Benutzt wird immer nur der Schlüssel, der auf dem Speicher steht**, nie der eben erzeugte; vorher
wird nichts in das Fach geschrieben. Gelöscht wird dabei nie eine fremde Datei. Beim Kopf heißt es dann `TRESOR_DA`.
Eine schon vorhandene, abgeschnittene `fach-….json` (ältere App) wird **nie** von selbst ersetzt: Die ältere App kann nur stillstehen, aufwachen und dann die gültige
Datei der anderen löschen (mit 1.0.36 nachgestellt). Es bleibt beim Fehler, Handgriff unter „Grenzen“. **Fehlt** die Datei, entsteht eine neue nur, wenn das Fach
nachweislich leer ist (keine Datei des Tresors in irgendeinem Unterordner, kein Stand, auch kein `neu-`/`beiseite-`, keine Quittung irgendeiner App; leere Unterordner zählen nicht, ein unlesbarer ist nie
leer), sonst `TRESOR_FACH_SCHLUESSEL_FEHLT`. Vor **jedem** Schreiben ins Fach wird der gemerkte Schlüssel mit der Datei verglichen; ist er ausgetauscht,
`TRESOR_FACH_SCHLUESSEL_ANDERS`, und nichts wird geschrieben. Scheitert das Anlegen eines Tresors, geht der Passwort-Platz nur weg, wenn nachweislich kein eigener Kopf dasteht.
Quittungen (`marken/…`) brauchen nichts davon: Es zählt nur der Name, und geschrieben werden sie erst nach der Übernahme.

**In Workflow PDF Pro** (`native/native-tresor-befund.js`, Android und Windows): Jede Antwort der Brücke trägt die Hinweise als `tresorHinweise`
(`alleHinweise`: auch eigene, schon überdeckte Stände, falls die App vor dem Zeigen endete); das Fenster zeigt jeden Stand je Gerät einmal, ein neuer unlesbarer zeigt es wieder. Solange der einer anderen App gilt, steht
im Kasten „Tresor (alle Pro-Apps)“ und unter „Zusammenarbeit mit Pro-Apps“ eine ruhige Zeile, welche App zu aktualisieren ist und dort etwas weitergeben muss. Gezeigt wird zentral: Unter Android
umhüllt das Modul die Tresor-Methoden, unter Windows tut es die Brücke; kein Aufrufer kann einen Hinweis verwerfen. Von selbst fragt das Modul nie nach, weil Windows
nur eine Anfrage zugleich bearbeitet (`TRESOR_BELEGT`). Dort und unter
„Zusammenarbeit mit Pro-Apps“ steht „Dateien ohne Eintrag suchen“, für Fächer, in denen ein eigener Stand unlesbar war oder ist; „Noch einmal senden“ gibt es nur für
Briefe aus dem eigenen Ausgang. Andere Apps: Ohne Umbau gelten 1 und 4 sofort, für 2 rufen sie `heilenErlauben()` und zeigen die Hinweise.

**Grenzen**
- Der allererste Stand eines Fachs hat keinen davor (betrifft nur Speicher ohne Umbenennen).
- Das Nachlesen nach `fsync` kann aus dem Zwischenspeicher von Android oder Windows kommen. Dass ein Datenträger nach einem Stromausfall wirklich alles hat, beweist es
  nicht; dafür ist das Heilen da.
- Fach-Schlüssel und Kopf: Androids Speicher prüft den Namen und benennt dann um, das ist nicht ein einziger Schritt. Darum wird danach noch einmal gewartet und
  nachgelesen, bevor der Schlüssel benutzt wird. Speicher ohne Umbenennen schreiben weiter direkt; endet die App dort beim Anlegen, bleibt die halbe Datei liegen.
- Ein abgeschnittener Kopf (`tresorordner.json`, nur ältere Apps oder Speicher ohne Umbenennen) wird nie von selbst angefasst: Der Fehler bleibt.
- Eine abgeschnittene `fach-….json` macht ein **neues Fach** für alle Apps unbenutzbar. Handgriff: alle Pro-Apps schließen, in `Family_Projekt_de/Tresorordner/` die Datei
  `fach-<fach>.json` (dieses eine Fach, wenige Zeichen, endet mitten im Text) in `fach-<fach>.json.kaputt` umbenennen und den Brief noch einmal senden. Liegt in dem Fach
  schon etwas, legt die App keinen neuen Schlüssel an und sagt es: Mit dem Schlüssel wäre der Zugang zu den Dateien darin verloren.
- Fremde Dateien im neuen Fach (`desktop.ini`, eine von Hand abgelegte `Rechnung.pdf`) stören nicht und bleiben liegen. Als Inhalt gilt, was `.fpt` im Namen hat, mit
  `v-`, `neu-` oder `beiseite-` beginnt oder eine Schlüsseldatei ist. Reste neben der Schlüsseldatei in `Tresorordner/` (`neu-…`, `….kaputt`) sperren nicht, sonst griffe
  der Handgriff oben nicht.
- Aufräumen nach einem Fehler: Zwischen dem Nachsehen und dem Löschen **einer** Datei liegen ein Lesen der eigenen Stände (höchstens drei) und ein Aufruf an den Speicher.
  Trägt ein zweites Fenster derselben App genau diese Datei in diesem Augenblick ein, hat der Eintrag keine Datei. Der Empfänger bekommt dann einen Fehler statt des
  Briefs, nie einen falschen Inhalt. Ohne gemeinsame Sperre lässt sich das nicht schließen.
- Schreibt dieselbe App auf zwei Geräten im selben Augenblick in denselben Tresor, gewinnt wie bisher der spätere Stand.
- Gleiche Kennung und gleicher Inhalt, aber anderer Name oder Bezug bleibt `TRESOR_UEBERGABE_KONFLIKT` (Regel des Vertrags, `ProVerbundProbe`).

Proben: `DokumentAblageTest` (Ende an jeder schreibenden Stelle beim Senden, Abhaken, Heilen, Passwort ändern, mit und ohne Umbenennen; Umbenennen meldet Fehler;
Stand ändert sich zwischen Lesen und Schreiben), `tools/tresor/test-alte-leser.mjs` (das veröffentlichte Paket 1.0.36 liest nach jedem Abbruch, auch beim Anlegen eines Fachs; 80-mal legen alte und neue Fassung dasselbe Fach zugleich an; mit Gegenprobe; Kopie
unter `tools/tresor/leser-1.0.36/`), `test-pro-verbund` (Meldung, auch Windows-Brücke), `NativeTresorVerzeichnisTest` und `NativeTresorMessungTest` (Umbenennen im
Emulator). Gegenprobe `tools/tresor/gegenprobe.mjs` („Stand: …“ 20, „Umbenennen: …“ 3, „Ohne Eintrag: …“ 3, „Kennwort: …“ 3, „Fach-Schlüssel: …“ 6, „Fach leer: …“ 10, „Kopf: …“ 3), `gegenprobe-pro-verbund` +7. Brief senden bei
1.200 Dateien im Emulator, vor den letzten Prüfschritten gemessen: 1.157 ms (1.0.36) → 803 ms. Nicht am Gerät, SD-Karte und Cloud-Speicher ungemessen.

**6 Viele Briefe auf einmal (Paketstand 2, ab 1.0.38):** `Uebergaben.sendenAlle(ziel, briefe, fortschritt)` schreibt in Päckchen (50 Briefe oder rund 100 MB), je Päckchen **ein**
Verzeichnis-Stand. Antwort je Brief: `gesendet`, `schon-da` (früher gesendet), `fehler` mit `grund`, `offen` (nicht mehr drangekommen). Ein ungültiger Brief hält die anderen nicht
auf, auch keiner, dessen Platz im Tresor gestört ist. Geht der Tresor selbst nicht mehr (gesperrt, abgezogen, Schlüssel weg), ist Schluss: Schon Geschriebenes wird wenn
möglich noch eingetragen, nicht Versuchtes bleibt `offen` (kam gar keiner dran, steht der `grund` beim ersten). Ist der Speicher voll (`TRESOR_SPEICHER_VOLL`), bleibt, was
fertig ist; braucht der neue Stand selbst Platz, macht ihn die hintere Hälfte des Päckchens. Senden zwei Fenster derselben App dasselbe, gilt der Eintrag, der zuerst dastand
(verglichen am frischen Stand über die Übergabe-Kennung, anderer Inhalt = `TRESOR_UEBERGABE_KONFLIKT`); gelöscht wird nur, was in keinem Stand steht, nachgesehen unmittelbar vor jeder einzelnen Datei. „Voll“ erkennt das Paket an ENOSPC oder am freien Platz der Ablage
(`Ablage.freierPlatz`, unter Windows, weil die Meldung dort in der Sprache des Systems kommt; unter 1 MB Rest gilt ein Schreibfehler als „voll“). Hartes Ende: Das Päckchen ist ganz oder gar nicht eingetragen, die Dateien findet
„Dateien ohne Eintrag“, erneutes Senden nimmt sie wieder. `quittierenAlle` liest das Verzeichnis einmal; jede Quittung ist eine eigene Datei, ein Abbruch lässt den Rest offen.
`fortschritt.weiter(fertig, gesamt)` kommt vor jedem Brief (Anzeige, Standby-Schutz); `false` hört auf, Fertiges wird noch eingetragen.
**Quittung „war schon da“:** `quittieren(…, schonDa)` schreibt das Feld `schonDa` in dieselbe Datei (`true` = der Empfänger hatte denselben Inhalt schon und hat nichts Neues
angelegt). Ältere Apps lesen nur den Dateinamen. `quittung(ziel, id)` liefert `am` und `schonDa`; beide fehlen bei einer älteren App oder einer halben Datei, übernommen ist der
Brief trotzdem. Die erste Quittung gilt. **Empfehlung für den Absender:** Ohne Quittung (`quittung` = null) nie löschen. Eine Quittung ohne `schonDa` gilt wie „übernommen“,
denn die Quittung selbst belegt die Übernahme; `schonDa` ist nur ein Zusatz für den Text. Gemessen mit 557 Briefen zu 80 KB (JVM, Platte): senden 8,4 → 1,2 s, quittieren 2,7 → 0,4 s; Ordnerlisten bei gestelltem
Android-Speicher 6.139 → 1.779 und 5.575 → 1.127. Nicht am Gerät.

**Übernahme in die anderen Pro-Apps**
1. Den Ordner `de/familyprojekt/tresor/` ganz und byte-gleich übernehmen (neu: `DokumentAblage`, `StandBefund`), dazu die Paket-Proben (neu: `DokumentAblageTest`), Pins neu.
2. Ohne weiteren Umbau wirkt sofort: neue Stände erst fertig unter ihrem Namen, halbe Kennwort-Plätze sperren nicht aus, schnellere Ordner.
3. Zum Heilen nach **jedem** Öffnen (Passwort und gemerkt) `tresor.heilenErlauben()` rufen, aber nur zusammen mit 4.
4. An **jede** Antwort an die Oberfläche `alleHinweise()` als `tresorHinweise` hängen. Fenster und ruhige Zeile: `native/native-tresor-befund.js` als Vorlage (darin
   `APPS`, der eigene App-Name im Filter von `offen`, der Merker `wpp_tresor_befund_v1`). Keine eigene Anfrage stellen.
5. **Pflicht** im Passwort-Dialog: `TRESOR_PASSWORT_FALSCH` = neuer Versuch, und bei `PasswortFalsch.mitHalbemPlatz(e)` den Zusatz zeigen. Fehlt er, sieht ein
   beschädigter Tresor nur wie „falsches Passwort“ aus.
   Das Paket läuft ab Android 7 (minSdk 24; dort merkt es sich keine Ordner und ist so schnell wie bis 1.0.36). `DateiAblage` ist nur für JVM-Proben und Windows; ihr Umbenennen (java.nio.file, erst ab API 26) steckt in der Klasse
   `Platte`, die Android nie lädt.
6. Tresor-Aufrufe nur aus **einem** Arbeits-Thread (die Ablage ist nicht für mehrere gebaut).
7. Pflicht-Probe je App: halber neuester Stand → Fenster erscheint, Brief davor lesbar, erneutes Senden ohne Doppel; mit Gegenprobe ohne `alleHinweise`. Dazu ein
   Emulator-Lauf mit dem eigenen Tresor-Anschluss.
