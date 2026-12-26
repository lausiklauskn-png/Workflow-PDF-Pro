# Stapel prüfen (Workflow PDF Pro 1.0.27)

Ein gescannter Stapel (ein PDF, mehrere Briefe) wird in Briefe geteilt, eingeordnet und erst nach Bestätigung abgelegt.
Vorbild und Quelle der Regeln: Familienakte, Werkzeug „Stapel prüfen“ (Bausitzung L, `lib/stapel-kern/`).
Auftrag: Leitsitzung M im Auftrag der Hauptsitzung, 09.12.2026.

## Ablauf (Reihenfolge verbindlich, Klaus)

1. **PDF herein** – Knopf „Stapel prüfen“ in der Bibliothek (PDF wählen, Ordner wählen, mehrseitiges Dokument der Bibliothek),
   **von selbst** nach „Übernehmen“ aus dem Eingang-WorkflowPDF und nach dem Pro-Scanner (nur mehrseitige PDFs).
   Keine Aufsicht über Ordner.
2. **Seiten putzen → Texterkennung** – über den Lesekern (`native/lesekern/`, hier nur benutzt): „Genau“ (PaddleOCR) oder
   „Schnell“ (Tesseract) nach der Wahl in den Einstellungen. Seiten mit Textebene werden nicht erkannt, nur gelesen.
3. **Stapel trennen** – Trennblatt (QR „FA-TRENNBLATT-1“) = sicherer Schnitt; ohne Blatt Vorschlag aus dem Briefanfang
   (Kern der Familienakte). Weglass-Vorschläge: Trennblatt, leer, fast leer, doppelt eingezogen; Beilage/Werbung nur Hinweis.
4. **Vorschläge je Brief** – Titel (Betreff), Ordner der Bibliothek (Absender/Thema passt zu einem Ordner, sonst Thema als neuer
   Ordner), Briefdatum und Absender (Briefkopf-Leser des Kerns, `WFP.Briefkopf`), Termine (Datum in einer Zeile mit „bis zum“,
   „spätestens“, „Frist“, „Einspruch“ …).
5. Schritte 2–4 laufen **im Hintergrund**, Seite für Seite, mit Leiste über den Karten („Seite 37 von 120, Datei 4 von 31“,
   „Abbrechen“). Android: Hintergrunddienst mit Mitteilung (`ProHintergrund`), läuft bei Bildschirm aus weiter.
   Am Ende: „n Briefe bereit zum Prüfen“ mit Knopf „Prüfen“. Ein automatisch gelesener Einzelbrief wird still verworfen.
6. **Prüfen** (der Mensch) – 1 Trennen: Scrollband mit Trennlinien (durchgezogen = sicher oder von Hand, gestrichelt = Vorschlag,
   Grund hinter dem Titel), Tipp in den Spalt setzt/entfernt den Schnitt, „nächste unsichere“, Mülleimer je Seite mit „Rückgängig“;
   unsichere Wörter gelb, Tipp → „Ändern“ / „Stimmt“ / „×“, Zähler mit „nächstes“ und „Alle als richtig“.
   2 Einordnen: je Brief Titel, Ordner, Datum, Absender, Termine; „Stimmt“, „Alle bestätigen“, „nur unsichere“.
   3 Ablegen: erst wenn **alle** Briefe bestätigt sind (Knopf vorher gesperrt, die Schnittstelle weigert sich ebenso).
7. **Ablegen** – je Brief ein PDF aus den Originalseiten (Original unverändert) in den gewählten Ordner der Bibliothek, mit
   Briefkopf (von Hand bestätigt), Terminen am Dokument (`d.termine`, Workflow PDF Pro hat keinen Kalender) und dem gelesenen Text
   (auch Korrekturen) als Seitentext für die Suche. War der Stapel ein Dokument der Bibliothek, bleibt es unverändert und wandert in
   den Ordner „Stapel – Originale“. **„Zurückholen“** entfernt die Briefe wieder und holt das Original an seinen Platz.
8. **Lesbare Kopie** (ab Werk aus, „nicht verschlüsselt“ hinter ⓘ): je Brief `JJJJ-MM-TT_Absender_Titel.pdf` mit Titel, Verfasser,
   Betreff, Stichwörtern und unsichtbarer Textschicht (durchsuchbar). Mit Ordnerwahl (Windows, Chromium) in den gewählten Ordner,
   gleicher Name → `_2`; ohne Ordnerwahl (Android-WebView kennt sie nicht) als **eine ZIP-Datei** über den normalen Speichern-Dialog.

9. **Verwerfen** (22.12.2026) – ein Stapel, der bereit, angehalten oder nicht lesbar ist, hat „Verwerfen“: in der Leiste über den Karten, in der
   Liste und beim Trennen. **Eine** Rückfrage; weg sind danach Auftrag, PDF-Kopie, Seiten und Text im Zwischenspeicher – in einem Zug. Dokumente der
   Bibliothek und gewählte Dateien bleiben; steht das Dokument nicht mehr in der Bibliothek, sagt die Rückfrage, dass es die letzte Kopie in der App
   ist. Ein laufender Stapel wird erst abgebrochen, dann verworfen. Abgelegtes ist nicht verwerfbar (dafür gibt es „Zurückholen“).

## Aussehen (22.12.2026)

Maße wie die Einstellungen: Knopf 28 px, Hauptknopf 32 px, rundes Zeichen 28 px, Schritt-Chips 24 px, nie eine Tippfläche unter 24 px. Der Spalt
zwischen zwei Seiten ist kein Knopf, sondern die Fläche zum Trennen, und bleibt 44 px hoch. Keine farbigen Kästen; je Brief ein Kasten, sonst Linien;
Erklärungen hinter ⓘ. Bis 600 px stehen kurze Wörter in den Knöpfen („PDF …“, „Trennung stimmt“, „Container“), der volle Name bleibt in `title` und
Vorlese-Name; so stehen die Knöpfe bei 280 und 360 px in einer Reihe. Ist die Schrift des Geräts dafür zu breit, rutscht ein Knopf in die
nächste Reihe, hinaus ragt nichts (Befund der CI, deren Schrift breiter ist); die Probe misst darum mit Noto Sans aus dem Bündel, mit der Schrift des
Rechners und mit 0,05 und 0,1 em mehr Laufweite. „Verwerfen“ ist der Mülleimer (breit mit Wort). „1 Trennen“ in den Schritten führt
beim Einordnen zurück. Die Seite füllt im Scrollband wieder die Breite (der gleichnamige Stil des Seitenrasters machte sie daumengroß).
Alle Texte DE/EN/RU/AR (`native-texte.js`); Gründe des gepinnten Kerns werden nur in der Anzeige übersetzt. Ordner-Vorschläge („Steuern & Behörden“)
bleiben deutsch, sie sind Ordnernamen. Die Leiste gibt es genau einmal, auch bei gleichzeitigen Aufrufen. Fotos: `docs/vorschau/1.0.33/stapel-*`.

## Was wo liegt (Zwischenspeicher)

**Ohne gewählte Ablage und in der Web-Version** liegt `WPPStapel1` lesbar im App-Speicher: bis zum Ablegen oder Verwerfen die ganze PDF und der gelesene Text.

**Mit Ablage (Tresor) liegt dort seit 1.0.37 nichts Lesbares.** PDF, Seiten und alles Gelesene oder Entschiedene (Name, Titel, Einteilung) sind mit AES-GCM
versiegelt, mit dem Schlüssel des Zwischenplatzes (`vault-zwischen.js`), den die Hülle nur bei offener Ablage herausgibt. Offen bleiben Kennungen, Zustand,
Zeiten und Seitenzahlen. Gesperrt liest und schreibt niemand; vor dem Sperren hält das Lesen an, „Fortsetzen“ macht an derselben Seite weiter.

- **Alte lesbare Stapel** werden nach dem Öffnen der Ablage umgestellt: Original absichern, versiegeln, zur Probe öffnen, dann in einer Transaktion ersetzen.
  Bricht es ab, steht der alte Stand unverändert da und der nächste Start versucht es wieder. Ob umgestellt wird, entscheiden Datei und Seiten, nicht der
  Auftrag: „Fortsetzen“ versiegelt den schon beim nächsten Schreiben. Gelingt es nicht (Tresor voll, Karte weg), steht es in der Leiste und hinter dem ⓘ, mit
  „Noch einmal versuchen“.
- **Fehlt ein Stück der versiegelten Datei,** kommt sie aus dem Original im Tresor zurück; Seiten und Einteilung bleiben. Gibt es kein Original, steht der Stapel
  als nicht mehr zu öffnen da, die anderen laufen weiter.
- **Nie die einzige Kopie:** Steht genau diese Datei bestätigt in der Bibliothek des Tresors, genügt das (Prüfwert `quelle`). Sonst legt die App sie zuerst
  verschlüsselt in den Tresor (Fach `settings`, `stapel~<Kennung>`), liest sie zurück und versiegelt erst dann. Löscht oder ändert jemand das Dokument, kommt
  die Kopie vorher. Nach dem Ablegen, Verwerfen und Zurückholen geht sie wieder weg.
- **Wann der Schlüssel verloren gehen kann:** Er liegt doppelt verpackt in der Hülle, innen mit dem Schlüssel der Ablage, außen mit Androids Schlüsselspeicher
  bzw. dem Windows-Benutzerkonto (DPAPI). Weg ist er, wenn der Schlüsselspeicher geleert oder beschädigt ist, die Daten der App auf ein anderes Gerät kopiert
  wurden oder das Windows-Konto neu angelegt wurde. Sperren, Neustart und ein Update schaden ihm nicht. Werden die App-Daten gelöscht, ist auch der Stapel weg.
- **Gerade nicht zu holen ist nicht verloren** (`VAULT_ZWISCHEN_SPAETER`): Androids Schlüsselspeicher und Windows melden auch vorübergehend Fehler. Als verloren gilt
  der Schlüssel nur bei eindeutigem Befund (`SchluesselBefund.java`, `win.rs`: falsche Prüfsumme, für ungültig erklärt, Eintrag fehlt, obwohl der Speicher sonst
  arbeitet, anderes Benutzerkonto). Sonst wird nichts verworfen; die Leiste sagt es und die App versucht es von selbst wieder. Warten beim Start noch Eingaben oder
  Dateien, hält die Ablage an (`#nativeSpaeter`); „Ohne diese Eingaben öffnen“ lässt sie unberührt liegen, und sie werden nie überschrieben.
  Der Hinweis „Öffnen dauert länger“ (15 s) legt sich nicht darüber. Der Geräteschlüssel wird nur neu angelegt, wenn er sicher fehlt (`fehltSicher`); sonst
  geht die Ablage nach dem Passwort trotzdem auf, nur das Merken entfällt.
- **Dann** holt die App das Original und lässt es neu lesen; Einteilung und Korrekturen sind verloren, das steht in der Leiste. Gibt es kein Original mehr,
  bleibt eine Meldung bis zum Verwerfen.
- **Umzug in eine andere Ablage oder in den Tresor** geht erst, wenn kein Stapel offen ist (die Meldung hat einen Knopf dorthin) und keine Eingaben, Dateien oder
  Markierungen vom letzten Mal mehr warten (`#nativeEingabenWarten`): sie gehören zu dieser Ablage. Gefragt wird vor der Ordnerwahl (`wechselGesperrt`).

**In Stücken (HS-WPP, 26.12.2026):** Große Dateien stehen nie doppelt im Arbeitsspeicher. Die Kopie in den Tresor wird Stück für Stück aus der gewählten Datei
geschrieben, zurückgelesen und dabei verglichen (`WFPVaultCodec.strom`, `records.gleich`). Die versiegelte PDF liegt in Stücken zu 4 MB in einer eigenen Datenbank
`WPPStapelStuecke1`: erst alle Stücke, dann zeigt der Kopf im Fach `dateien` darauf; was auf keinen Kopf zeigt, räumt die App weg (Abbruch, Verwerfen, Ablegen).
Eigene Datenbank, weil eine ältere Fassung beim Start alles aus `WPPStapel1` wirft, was sie nicht kennt. Alte Stapel werden einer nach dem anderen umgestellt.

Gemessen (100 Seiten, 37 MB, gestellte Ablage in einem eigenen Prozess wie die Hülle, im Rechner, nicht am Gerät; Probe J):

| | Zeit, vorher → jetzt | Spitze der Ansicht, vorher → jetzt |
|---|---|---|
| ohne Tresor (Vergleich) | anlegen 0,3 s, lesen 15,6 s | rund 500 MB |
| anlegen und lesen mit Tresor | anlegen 9,4 → 5,2 s, lesen gleich | 667 → 562 MB |
| alten Stapel umstellen | 12,0 → 6,2 s | 644 → 415 MB |

Auf ein Viertel gedrosselt: anlegen 10,4 s (ohne Tresor 0,9 s), umstellen 14,4 s. Dokumente der Bibliothek brauchen keine Kopie.

Nach dem Ablegen, bei einem still verworfenen Einzelbrief und nach dem Zurückholen bleibt vom Auftrag nur, was „Zuletzt aufgeteilt“ und „Zurückholen“ brauchen
(Kennungen, Zeit; mit Ablage auch kein Dateiname) – kein Text, keine Titel. PDF, Seiten und Auftrag gehen in einer Transaktion. Beim Start räumt die App Reste
weg (Absturz, Fassungen bis 1.0.32); offene Stapel bleiben. Ein spätes Schreiben bringt Verworfenes nicht zurück.

Grenzen: Löscht jemand die App-Daten, bleibt die Kopie eines offenen Stapels (`stapel~…`) verschlüsselt im Tresor liegen; die App kennt sie dann nicht mehr.
Welche Fehler Androids Schlüsselspeicher wirklich meldet, ist am Gerät nicht gemessen. Gelöscht heißt aus der Datenbank entfernt; der Speicher des Geräts wird dabei nicht überschrieben, auch nicht beim Umstellen. Geht der Tresor selbst
verloren (Karte defekt), ist auch ein offener Stapel nicht mehr zu öffnen. Eine ältere Fassung der App kann versiegelte Stapel nicht lesen. Der Suchindex
(Namen, Werte, Seitentext) liegt weiter lesbar im App-Speicher (`docs/TRESORORDNER.md`). Proben `npm run test:stapel-tresor`, Gegenprobe dazu.

## Dateien

- `native/native-stapel.mjs` (+ `native/native-stapel.css`) – Werkzeug, Zwischenspeicher IndexedDB `WPPStapel1`
  (Aufträge, Bytes, jede gelesene Seite → Fortsetzen nach Abbruch oder Neustart).
- `native/stapel-kern/` – `erkennung.mjs`, `lesbar.mjs`: aus der Familienakte übersetzt (nur Typen entfernt, Werkzeug
  `node:module stripTypeScriptTypes`), Quellen byte-gleich unter `quelle/`, Pin `HERKUNFT.json` (Quell-SHA, Ergebnis-SHA, Commit).
  Nie von Hand ändern: `node tools/native/stapel-kern-nachziehen.mjs --quelle ../Meine-Familienakte --commit <sha> --zweig <name>`.
  `prepare-web` bricht bei Abweichung ab. `index.ts` der Akte hängt an Akte-Bausteinen und war nur Vorlage.
- `native/trennblatt.pdf` – Trennblatt (für Familienakte und Workflow PDF Pro), `tools/native/trennblatt-erzeugen.mjs [--pruefen]`.
- `native/native-tresorordner.js` meldet nach „Übernehmen“ die Kennungen (`wpp:eingang-uebernommen`).
- Kern `upstream/workflow-pdf` 1.2.1 (65c815d) byte-gleich; sein eigenes „Stapel prüfen“ (`assets/stapel.js`) und `assets/lesekern-anschluss.js` lädt die App nicht (Tags in `prepare-web` entfernt, Dateien bleiben). Angebunden über `__wfpdf.importDateien`, `WFP.DB`, `WFP.Briefkopf`, `WFP.Scanner`.

## Proben

`npm run test:stapel` (CI-Job `stapel`): A1 Herkunft (Byte ändern → rot), A2 Trennblatt, B1 Trennblatt erkannt / fremder QR nicht,
B2 3-Brief-Stapel mit echter Texterkennung, B3 Prüfen (abgewählter Schnitt, nichts ohne Bestätigung, Korrektur im Text, lesbare Kopie
als ZIP, Zurückholen), B4 lesbare Kopie in Ordner (`_2`, aus = keine Datei), B5 automatisch nach Eingang und Scanner, Einzelbrief still,
Original unverändert, Handy 390 px, D1–D5 Verwerfen, Leeren nach dem Ablegen, Aufräumen beim Start, vier Sprachen, E1 Aussehen in jeder Ansicht (280/360/1333 px, DE/EN/RU/AR), E2 eine Leiste, C Masse 31 PDFs / 120 Seiten mit Abbrechen und Fortsetzen.
Gegenprobe: `WFP_CHROMIUM=… node tools/native/gegenprobe-stapel.mjs` – 56 Sabotagen und eine Kontrolle.

## Grenzen (benannt)

- Nicht am Gerät gemessen (Tab S6, Windows-PC). Masse in der Probe mit digitalen PDFs (Textebene); die echte Texterkennung prüft B2.
- Proben-Briefe sind sauber gesetzt; echte Post trifft ohne Trennblatt seltener – darum nur Vorschlag.
- Seiten drehen und Wortsuche im Scrollband (PDF-Leser der Akte) sind nicht übernommen.
- Lesbare Kopie auf Android nur als ZIP (keine Ordnerwahl in der WebView ohne neue Java-Methode).
- Termine stehen am Dokument und in der Übersicht; kein Kalender in Workflow PDF Pro.
