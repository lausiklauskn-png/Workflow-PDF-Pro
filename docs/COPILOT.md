# Copilot ✦ in Workflow PDF Pro

Auftrag Klaus (21.12.2026, über HS-WPP, Bausitzung WPP-B4): Copilot ✦ wie in der Privaten Akte und der Familienakte,
immer auf der Oberfläche, mit allen Funktionen dieser Copiloten. Was nur für die Akten gilt, entfällt; dafür kommen
Workflow-PDF-eigene Aufträge dazu. Claude ändert nie selbst etwas: es schlägt vor, die **App** führt aus – selbst, wenn das
Werkzeug angehakt ist, sonst erst nach „Übernehmen“.

## Grundsätze (Bedienmuster bewährter Copiloten, kein Nachbau fremder Marken)

1. **Eingabe unten**, darüber das Gespräch, oben EINE Steuerzeile (28 px).
2. **Knappe Statuszeile** während der Arbeit: „Claude liest … 3 s“, „Claude ändert Mit Angaben von Mara …“; **Anhalten** jederzeit (■).
3. **Änderungen erscheinen in der Arbeitsfläche**, nicht im Copilot: im Dokument hervorgehoben (grün = erledigt, orange gestrichelt =
   Vorschau, blau = neues Feld), im Stapel am Spalt, im Scanner mit Vorher/Nachher.
4. **Eine Zeile Ergebnis**: „Erledigt: 3 Felder → Datum · Rückgängig“ – keine Karten, kein zweites Fenster. Rückgängig nimmt die
   ganze Kette eines Auftrags zurück (rückwärts).
5. **Werkzeug-Freigaben**: in ⚙ › Werkzeuge je Werkzeug (Lesen; Ändern: angehakt = selbst ausführen, sonst Vorschau +
   „Übernehmen · Verwerfen“) – dauerhaft; „immer“ an einer Vorschlagszeile (unter „einzeln ›“) erlaubt es nur für diese Sitzung.
   Ab Werk selbst: Felder, Mit meinen Angaben ausfüllen, Textfeld, Feld anlegen, Name/Datum/Absender/Ordner, Bild verbessern.
   Ab Werk fragend: neues PDF, Frist, Übersetzen, Trennstellen. Löschen gibt es nicht.
6. **Nur Werkzeuge der Ansicht** (Dokument, Bibliothek, Stapel, Scanner, Einstellungen).
7. **Hinaus nur durch die Maske**; Werte aus „Meine Angaben“ gehen nie hinaus.
8. **✦ weicht Fußzeilen aus**: Ist ein Blatt oder Dialog mit Fußzeile offen (Einstellungen, Unterblätter, Dialoge des Kerns, Stapel,
   Scanner, Eingang-Zeile, Stapel-Leiste, sichtbarer Toast) und überdeckt ✦ dort einen Knopf oder die Fußleiste, rückt er darüber (8 px Luft) und danach zurück; die von Hand
   gewählte Lage bleibt gemerkt (Probe Teil T, 360 und 1280 px).
9. **In den Einstellungen der App** stehen die Abschnitte „Copilot ✦“ (Zustand: Weg, ✓ bei gespeichertem Schlüssel; ein Knopf öffnet ⚙
   des Copilots) und „Meine Angaben“. Die Spracherkennung steht zusätzlich direkt im Copilot (⚙ › Mikrofon, derselbe Kasten, seit 22.12.2026).

Bestandsliste (Schritt 1) und Antworten der Leitung: Q1 eigener verschlüsselter Schlüsselspeicher, Kern-Schlüssel einmal
auf Tipp übernehmen und danach im Kern entfernen · Q2 Vorlesen bauen, ab Werk nicht automatisch · Q3 Firmen-Schutz byte-gleich
mit Pin · Q4 Seite als Bild nur auf Tipp · Q5 Einstiege aus Werkzeugleiste (B2) und Bibliothek (B1) mit vorgewähltem Umfang.

## Stufe 1 (dieser Stand): Fenster, Knopf, Weg, Maske, Schlüssel, Kosten

| Teil | Wo | Herkunft |
|---|---|---|
| ✦-Knopf, schwebend, ziehbar, Lage je Gerät gemerkt, dockt nah am Platz ab Werk an, wird bei Annäherung größer | `native/pro-copilot.js` `knopfZeichnen` | PA `copilot.js`, FA `fliegend.tsx` (`KiKnopf`, `useNahGross`, Andocken 24 px) |
| Fenster am `<body>` über allem (z-index über Dialogen und Scanner), Kopf = Griff, Doppeltipp = zurück | `bauen`, `lage` | PA `copilot.js` |
| Größen NUR als Symbole ▁ □ ⤢ × (Strichgrafik, Name in `aria-label` und `title`) | `zeichnen` | PA `I.min/norm/voll/zu` |
| Eingabezeile und Kopf bleiben immer im Bild; Android-Navigationsleiste zählt nicht | `lage`, `untenFrei` | PA (Klaus 02.12.2026) |
| Breit ≥ 900 px: Maß an der Ecke ziehbar und gemerkt; < 230 px hoch = klein | `ResizeObserver` | PA, FA `useFensterGroesse` |
| Kopfzeile „Ort“: Bibliothek (Ordner) · Dokument „Titel“ · Seite n von m · Stapel prüfen · Einstellungen · Scanner | `ort()` | WPP-eigen (PA `offen()`) |
| Weg „Kopieren und einfügen“ / „✦ Direkt mit Claude“ | `zeichnen`, `senden` | PA |
| Kopier-Weg: verdeckter Auftrag, Claude/ChatGPT/Gemini/Nur kopieren/**Als Datei**, Antwort einfügen, „Echte Angaben einsetzen“ mit Rückweg-Prüfung, „Ins Feld übernehmen“, „Die KI fragt zuerst, wenn etwas unklar ist“ | `kopieHtml`, `pro-copilot-ki.mjs` `kopie` | PA `kopie`, FA `ki-auftrag-dialog.tsx`/`ki-weg.ts` |
| Umfang: Seite · Seiten … · Auswahl · Dokument · Dokumente … (≤ 12; vorbelegt mit der Auswahl der Bibliothek) | `umfangHtml`, `umfangStuecke` | WPP-eigen (FA „Unterlagen der Akte“) |
| Textgrundlage: gespeicherter Seitentext; Scan-Seite ohne Text → vorhandener Lesekern (Tesseract, über den Pro-Anschluss geputzt), höchstens 5 Seiten je Auftrag, nur wenn der Knopf „OCR“ an ist | `dokText`, `seiteErkennen` | FA `OCR_SEITEN`, WPP Lesekern |
| Maske „durch die Maske / offen“ (bleibt, bis umgestellt; ab Werk Maske), Leck-Prüfung, Rückübersetzung | `pro-copilot-ki.mjs` `tor` | FA `maske.ts`, `claude-tor.ts`, `pseudokern` (gepinnt) + PA-Ergänzungen (Empfängerzeile, Großwörter, „darf Claude sehen“) |
| Profil der Maske (eigene Namen) + Empfänger aus den Briefköpfen der Bibliothek (ohne „An“, „Frau“ …); erkennbare Firmen und Behörden bleiben lesbar; Ordnernamen gehen als `Ordner „…“` hinaus und werden wie Titel verdeckt, übliche Wörter wie „Strom“ bleiben | `profilBauen` | WPP-eigen (keine Personenliste wie in den Akten) |
| „Wer ist wer?“, „Was hat Claude gesehen?“ (verdeckt gelb, Tipp zeigt nur am Gerät) | Tafeln `wer`, `gesehen` | PA |
| Schleuse: Prüfliste des Kerns (`assets/pruefer-mail.js`, unverändert); ohne Liste geht nichts hinaus | `anweisungPruefer` | FA `claude-tor.ts` (gepinnt) |
| Werkzeug-Runden (≤ 8), Grenzen je Auftrag/Tag mit Rückfrage „Weitermachen?“, Anhalten, Bilder (≤ 4, neu gezeichnet, Hinweis „unverdeckt“) | `pro-copilot-lauf.mjs` | FA `claudekern/lauf.ts` (Ausgangsstand) |
| Lese-Werkzeuge `seite_lesen`, `dokument_lesen`, `suchen`, `uebersicht`, `felder_lesen`; Werkzeugliste zum Abhaken | `pro-copilot-werkzeuge.mjs` | WPP-eigen (Schnittstelle wie FA `werkzeuge.ts`) |
| Kosten: dieser Auftrag · heute · Grenze; Modellwahl gründlich/ausgewogen/günstig | Fußzeile, `kosten.mjs` | FA `kosten.ts` (gepinnt), PA `anbieter.ts` (gepinnt) |
| Schlüssel: Passwortfeld, „anzeigen“, „Schlüssel bei Anthropic holen“, **Anleitung in 4 Schritten hinter ⓘ**, Form-Prüfung ohne Nennung, nur „… abcd“, Ändern/Entfernen, Einmal-Haken „kein EU-Anbieter“ | Tafel `schluessel`, `einst` | PA, FA `schluessel.ts` (gepinnt) |
| Schlüssel verschlüsselt (AES-GCM, HKDF aus Gerätegeheimnis); App: bleibt über Neustart/Update; PWA: nur bis zum Schließen | `schluesselHolen`, `speichern` | PA |
| Ein Schlüssel für alles: Copilot, „Mit KI übersetzen“ und „Mit KI erkennen“ benutzen denselben (`native-ki-anschluss.js`, letzter Abschnitt) | gebaut |
| Verbesserungen für die App („Verbesserung: …“ bleibt auf dem Gerät, maskiert bündeln) | `verbesserungen` | PA |
| ✦-Knopf zeigen (Einstellung), Spracherkennung und Vorlesen einstellen (Tafeln `sprache`, `laut`) | Tafel `einst` | PA |
| DE/EN/RU/AR, Arabisch rechts-nach-links | `TX`, `T()` | WPP-eigen (PA/FA nur DE) |

**Weggelassen (Grund):** Gesundheit verdeckt/frei, Akten-, Mail-, Kalender-, Portemonnaie- und Eingang-Vorschläge,
Springen in andere Apps, Löschen (WPP hat diese Bereiche nicht; ein Lösch-Werkzeug gibt es bewusst nicht) · gemerkte
Gespräche der FA (PA hat sie auch nicht; nichts Privates auf Platte) · „Ein Co-Pilot“-Schalter der PA (kein Private-Brain-Rahmen).

## Eine Steuerzeile (Klaus 21.12.2026, Foto Handy)

Der Bereich über dem Gespräch war am Handy ~5 Zeilen hoch. Jetzt EINE Zeile (28 px) unter dem Fensterkopf, nur Symbole/Chips mit Namen
in `aria-label` und `title`: **Weg** (✦ Direkt bzw. ⧉ Kopieren – Tipp schaltet um) · **Maske** (Schild grün = verdeckt, rot mit „offen?“) ·
**Umfang-Chip** „Dokument ▾“ (Menü: Seite, Seiten …, Auswahl, Dokument, Dokumente … mit Liste, + Seite als Bild) · **Auge** „Was hat Claude
gesehen?“ · rechts **+** (nur wenn ein Gespräch läuft) und **⚙**. Die Modellwahl steht nur noch in ⚙ (mit Schlüssel, Grenzen, Lautsprecher,
Mikrofon-Verweis). Schnellaufträge: eine waagerecht wischbare Chip-Zeile über der Eingabe. Vorschläge als eine Zeile je Vorschlag (siehe unten). Probe Teil I misst am Handy 360×740: Steuerzeile ≤ 36 px,
keine Modellwahl sichtbar, Gespräch ≥ 60 % der Fensterhöhe, Schnellaufträge eine Zeile; Gegenprobe +4.

## Technik und Herkunft

- **Kern unverändert** (`upstream/workflow-pdf` byte-gleich). Gelesen wird über `window.__wfpdf` (`S`, `EINST`, `einstSpeichern`,
  `oeffneDok`) und `WFP.DB` (`texte`, `files`).
- **Gepinnt, byte-gleich** unter `native/ki-kern/` (Pin `HERKUNFT.json`, Quellen unter `quelle/`): FA `lib/claudekern/{kosten,schluessel}.ts`,
  `lib/{maske,ki-auftrag,namensmuster,claude-tor}.ts`, `lib/pseudokern/*`, `lib/sortierkern/{ki-sortieren,betraege,vorzeichen,kategorien,lehrmodell,erkennen,typen}.ts`
  (nur weil `claude-tor` `firmenSchuetzen` daraus holt), `public/native/25_pseudonym.js`; PA `src/kikern/anbieter.ts`.
  Übersetzung: `node:module stripTypeScriptTypes` (nur Typen) und relative Importe `.ts` → `.mjs`. Nachziehen nur mit
  `node tools/native/ki-kern-nachziehen.mjs --fa ../Meine-Familienakte --fa-commit … --pa ../Private-Akte --pa-commit …`;
  `prepare-web` bricht bei Abweichung ab.
- **WPP-eigen** (wie die Private Akte: „jede App trägt ihren eigenen KI-Kern“): `native/pro-copilot-lauf.mjs` (Ausgangsstand FA `lauf.ts`,
  vier Zusicherungen unverändert; Vorschläge über eine Tabelle `VORSCHLAG_BAU`), `native/pro-copilot-werkzeuge.mjs`, Anschluss
  `native/pro-copilot-ki.mjs`, Oberfläche `native/pro-copilot.js` + `.css`. Ausgangsstände stehen mit Prüfsumme unter `vorlagen` im Pin.
- **Bündel:** Anschluss, Lauf, Werkzeuge und KI-Kern liegen in EINEM Ordner `native/copilot-<prüfsumme>/` (Service Worker des Kerns:
  Vorrat zuerst); `pro-copilot.js` lädt ihn erst beim ersten Öffnen über `<meta name="wpp-copilot-ki">`.
- **Netz:** genau ein Ziel, `https://api.anthropic.com/v1/messages`, mit dem Schlüssel der Person im Kopf `x-api-key` (kein SDK-Bündel;
  der Lauf nutzt das SDK der FA nur als Typ). CSP: Windows erlaubt `connect-src https:` schon; Android und PWA haben keine
  connect-Sperre – keine Änderung nötig.
- **Maße** nach Familienakte (Knopf 28 px, Hauptknopf 32 px, Zeile 36/52 px, rem; jede Bedienfläche ≥ 24 px, geprüft).
- **Für die Einstiege** (B1 „Mit KI ✦“, B2 „KI ✦“): `WPPCopilot.auf({ umfang, docIds, text, feld })` öffnet mit vorgewähltem Umfang;
  `feld` bekommt das Ergebnis über „Ins Feld übernehmen“.

## Proben

- `npm run test:copilot` (CI-Job `copilot`), gestellter Claude-Server (`page.route`), nur erfundene Daten, Teile A–I:
  Pin/Bündel/kein Schlüssel im Repo · überall erreichbar (Bibliothek, Dokument, Stapel prüfen, Einstellungen; ✦ obenauf) ·
  Fenstergrößen nur Symbole, Ziehen, Merken, Doppeltipp, Eingabe im Bild · Schlüssel (Anleitung, verschlüsselt, nie im DOM/Speicher/
  Konsole, App bleibt, PWA nicht) · Maske (kein Klarname/Anschrift/IBAN in der Anfrage, Antwort zurück, Kosten, „Gesehen“) ·
  Werkzeug-Runde verdeckt + Schleuse sperrt eine Anweisung an eine KI · Kopier-Weg ohne Netz · Kern-Schlüssel übernehmen/entfernen ·
  Lage 360×740 und 1280×800, Bedienflächen ≥ 24 px, AR/EN/RU.
- `npm run test:copilot-gegenprobe` (CI-Job `copilot-gegenprobe`): 18 Sabotagen, jede rot; Kontrolle grün.
- Fotos `docs/vorschau/1.0.30/copilot-*` (`FOTOS=1`).

**Nicht gemessen:** echtes Gerät (Tablet, Handy), echte Antwort von Anthropic (nur gestellter Server), Windows-WebView2 und
Android-WebView (nur Chromium im Browser), Texterkennung im Copilot an echten Scans.

## Stufe 2: WPP-Aufträge (Vorschläge mit Vorschau), Mikrofon, Vorlesen

**Meine Angaben + „Mit meinen Angaben ausfüllen“ (Klaus 21.12.2026):** Einstellungen › Abschnitt „Meine Angaben“ (`native/native-angaben.js`;
in der Abschnittsliste aus #121 mit Zustand „n Personen“): Personen (ich, Partner/in, Kind, weitere) mit Vorname, Name, Geburtsdatum/-ort, Anschrift,
Telefon, E-Mail, IBAN/BIC, Steuer-ID, Versicherungsnummer und frei ergänzbaren Angaben; Prüfziffer-Hinweis für IBAN und Steuer-ID wie
Familienakte `stapel-werkzeug/kern/stammdaten.ts`. Abgelegt **verschlüsselt** mit dem Gerätegeheimnis des Copilots über die gepinnte
Ablage `schluessel.mjs` (Zweck „angaben“), nie im Klartext; Demo mit eigenem erfundenem Satz (Namensraum der Demo); die gestreamte
Sicherung legt die Angaben in ihr verschlüsseltes Kopfstück (Passwort der Sicherung), Zurückholen ergänzt nur. Werkzeuge (Dokument):
`angaben_lesen` gibt nur die **Namen** der vorhandenen Angaben (VORNAME, GEBURTSDATUM (Datum), FREI_1 · Mitgliedsnummer …), nie Werte
und nie den Namen der Person; `angaben_ausfuellen` ordnet Felder → Angabe (+ Feldart) zu und legt fehlende Felder neben Beschriftungen an;
die **App setzt die Werte auf dem Gerät ein** (Datum als Datumsfeld TT.MM.JJJJ). Welche Person: ein Vorname im Auftrag („für Lio“, wird
dabei maskiert – die Namen aus „Meine Angaben“ kennt die Maske immer), sonst der Chip 👤 in der Steuerzeile (bei mehreren Personen),
ab Werk „ich“. Lücke: die Sicherung der PWA (Weg des Kerns) nimmt die Angaben nicht mit.

**Vorschau statt Tabellenkarten (HS-WPP 21.12.2026), für nicht angehakte Werkzeuge:** Ein Vorschlag erscheint **sofort als Vorschau dort, wo er wirkt** – im Dokument
orange gestrichelt über dem Feld (neues Feld blau, mit Feldart-Zeichen und Wert), in „Stapel prüfen“ am Spalt, im Scanner als echte
Einstellung mit **Vorher/Nachher**-Bildchen. Im Copilot steht je Vorschlag nur EINE kurze Zeile („2 Felder → Datum“, „Textfeld auf S. 1:
„…““, „Bild: Dokument Kontrast +20“) und darunter EINE Leiste **Übernehmen · Verwerfen · einzeln ›** (aufgeklappt je Zeile ✓/×).
Die Vorschau speichert nichts (Ebene `.cp-vorschau-ebene` über der Seite, `aria-hidden`); erst „Übernehmen“ ruft `bestaetigen()`,
danach „Rückgängig“. Verwerfen entfernt die Vorschau (Scanner: alte Einstellungen zurück). Die App prüft jeden Vorschlag, bevor er
erscheint (`vorschlagPruefen`, ändert nichts). Die Zeilen zeigen die echten Angaben (nur am Gerät); hinaus gingen Platzhalter.

**Werkzeuge je Ansicht:** Claude bekommt nur die Werkzeuge der Ansicht, in der der Copilot gerade steht (`JE_ANSICHT` in
`pro-copilot-werkzeuge.mjs`): Dokument (Lesen, Felder, Textfeld, Feld anlegen, PDF, Einordnen, Frist, Übersetzen), Bibliothek (Suchen,
Überblick, Einordnen), Stapel prüfen (`stapel_lesen`, `trennstelle_vorschlagen`), Scanner/Kamera (`bild_pruefen`,
`bild_verbessern_vorschlagen`), Einstellungen (nur Fragen).

**Scanner/Kamera „Bild verbessern“:** `bild_pruefen` misst das Bild **auf dem Gerät** (mittlere Helligkeit, Streuung, Schräglage über
den Lesekern „Seiten putzen“ `WFPSeitePutzen`, jetzige Einstellungen) und gibt nur Zahlen hinaus – kein Bild. Claude schlägt
Filter/Helligkeit/Kontrast/Schärfe/Drehen/Ränder vor; die App setzt sie über den Zustand und das Zeichnen des Kern-Scanners
(`WFP.Scanner`, dieselben Felder wie seine Knöpfe), lokal. Verwerfen und Rückgängig stellen den alten Stand her.

**Schutz beim Dokumentwechsel:** Jeder Vorschlag, der ein Dokument ändert (Textfeld, Felder, Angaben, Feld anlegen, neues PDF,
Markieren, Seiten), gehört zu dem Dokument, das beim **Start des Auftrags** offen war. Ist inzwischen ein anderes offen – weil die
Antwort spät kam oder erst später „Übernehmen“ getippt wird –, ändert die App nichts und sagt ruhig „Inzwischen ist ein anderes
Dokument offen. Es wurde nichts geändert.“ „Rückgängig“ wirkt nur, wenn das eigene Dokument offen ist. Seiten gehen über
`WPPDokument.seitenAnwenden(plan, id)` mit Kennung (#127). Probe Teil V: A starten, B öffnen, Antwort kommt – B bleibt byte-gleich.

**Seiten und Zusammenführen** laufen über die Dokumentansicht aus #117 (`WPPDokument`), nichts nachgebaut. „Dokument ersetzen“ gibt es
nicht als Werkzeug (benannt).

| Werkzeug | Karte | Beim „Übernehmen“ (Weg der App) | Rückgängig |
|---|---|---|---|
| `textfeld_vorschlagen` | Text als Textfeld ins Dokument (Zusammenfassung, Erklärung, Notiz) | Feld `type: 'text'` des Kerns auf der sichtbaren Seite, Dokument gespeichert und an derselben Stelle neu geöffnet | Feld wieder weg |
| `pdf_entwerfen` | Antwort/Widerspruch als neues PDF | PDF mit Noto Sans des Kerns (Latein/Kyrillisch; Arabisch: benannte Lücke, Zeichen werden „?“), `importDateien` in den Ordner des offenen Dokuments; Original unverändert | neues PDF wieder entfernt |
| `felder_lesen` + `felder_vorschlagen` | Wert und auf Wunsch Feldart je Feld (F1, F2 …; „alle Datumsfelder“ → Feldart `datum`) | nur bestätigte Werte/Arten in `d.fields[]`; Unterschrift, QR-Code und Kästchen weist die App ab | alte Werte und Arten zurück |
| `feld_anlegen_vorschlagen` | neues Feld neben einer Beschriftung („Geburtsort:“) | Lage aus den gespeicherten Textstücken des Kerns (rechts daneben), Feld des Kerns | Feld weg |
| `bild_pruefen` + `bild_verbessern_vorschlagen` | Scanner-Einstellungen mit Vorher/Nachher | bleiben gesetzt (Vorschau = schon die echte Einstellung) | alter Stand |
| `einordnen_vorschlagen` | Name, Briefdatum, Absender, vorhandener Ordner | wie „Briefkopf bearbeiten“ des Kerns (`d.briefkopf`, `d.name`, `d.folderId`); unbekannter Ordner wird abgewiesen (Claude bekommt die Liste, verdeckt) | alter Stand |
| `termin_vorschlagen` | Frist am Dokument | `d.termine` wie „Stapel prüfen“ (kein Kalender in WPP) | Frist weg |
| `uebersetzung_vorschlagen` | ganzes Dokument übersetzen | öffnet den Übersetzen-Dialog des Kerns (dort bestätigt die Person noch einmal); kurze Übersetzungen kommen als Antworttext | – |
| `stapel_lesen` + `trennstelle_vorschlagen` | „Vor Seite n trennen“ / „zum vorigen Brief“ | in „Stapel prüfen“ derselbe Tipp in den Spalt wie von Hand (durchgezogen = sicher); „Ablegen erst, wenn alle bestätigt“ bleibt | Spalt zurück (nicht bei einem vorher nur vorgeschlagenen Schnitt) |
| `markieren_vorschlagen` | Textstelle farbig markieren oder unterstreichen (ab Werk **selbst**) | über den Markier-Baustein der Dokumentansicht (`WPPDokument.marker.markieren`, echte /Highlight- bzw. /Underline-Anmerkung); die Stelle wird in den Wörtern der Seite gesucht | Markierung weg (`radieren`) |
| `seiten_ordnen_vorschlagen` | Reihenfolge (alle Seiten) und/oder drehen (ab Werk **fragend**) | `WPPDokument.seitenAnwenden` (#117): Originalseiten, Felder und Seitentext ziehen mit; Vorschau: je Seite EIN Rahmen „→ Stelle 2 · ↻ 90°“ | ganzer Stand von vorher (Datei, Seitentext, Seiten, Felder) |
| `seiten_loeschen_vorschlagen` | einzelne Seiten entfernen (ab Werk **fragend**), nie alle; ganze Dokumente löscht der Copilot nie | wie oben; Vorschau rot „✕ wird entfernt“ | ganzer Stand von vorher |
| `zusammenfuehren_vorschlagen` | Dokumente D1, D2 … zusammenführen (fragend; Dokument- und Bibliotheksansicht) | `WPPDokument.zusammenMit`: in den Zusammenführen-Container; das neue PDF entsteht dort mit „Als neues PDF“, die Originale bleiben | – |

Kurze Wege je Ort (DE/EN/RU/AR): im Dokument Zusammenfassen, Erklären, Frist, Antwort als PDF, Widerspruch als PDF, Formular ausfüllen,
Einordnen, Übersetzen; in der Bibliothek Überblick, Suche, Einordnen der gewählten Dokumente; in „Stapel prüfen“ Trennstellen prüfen; im Scanner „Bild für die Texterkennung verbessern“; im Formular „Datumsfelder zu Datum-Feldern“.

**Spracherkennung direkt im Copilot (Klaus am Tablet, HS-WPP 22.12.2026; löst „nur in den Einstellungen“ vom 21.12. ab):** ⚙ › „Mikrofon:
Google ›“ öffnet die Tafel `sprache` im selben Fenster. Darin liegt derselbe Kasten wie in den Einstellungen (`native/native-sprache.mjs`,
`WPPSprache.zeigeIn(host)`, `#wppSpracheKi`): Google · Android · Auf dem Gerät, die drei Stufen mit Größe, Herunterladen mit Fortschritt und
Löschen, Ablage, „Sprache beim Sprechen“, Testfeld (Google · Android · Whisper). Eine Quelle: ein Zustand, zwei Ansichten; ein laufender
Download läuft weiter, wenn die Tafel zugeht.

**Mikrofon:** derselbe Weg wie Bibliothekssuche und Bildbeschreibung – die Spracheingabe des Kerns (`WFSprechen`, Balken im Feld) mit der
Pro-Weiche davor (Google, Android, „Auf dem Gerät“/Whisper aus `native-sprache.mjs`). Sprache der Erkennung = Sprache der App.

**Vorlesen (neu, in PA/FA nicht vorhanden; Q2):** 🔊 an jeder Antwort (Tipp noch einmal = anhalten), Tafel „Lautsprecher · Vorlesen“ in
⚙: Sprache, Stimme, Tempo, Tonhöhe, Lautstärke, „Probe hören“/„Anhalten“, „Antworten automatisch vorlesen“ (ab Werk **aus**), gemerkt
`wpp_ki_vorlesen_v1`. Baustein `native/native-vorlesen.js` (`WPPVorlesen`): in der **Android-App** das eigene Plugin `WorkflowTts`
(`ProVorlesenPlugin.java`, Androids TextToSpeech, `<queries>` TTS_SERVICE), weil die WebView keine `speechSynthesis`-Stimmen hat; im Browser
und unter Windows weiter `speechSynthesis`. Auf Android nur Stimmen, die **auf dem Gerät** liegen (eine Netz-Stimme schickte den Text an
ihren Anbieter), langer Text in Stücken am Satzende (`VorleseText.java`), Ruhe, sobald die App in den Hintergrund geht oder das Mikrofon
angeht. Fehlt eine Stimme, steht das da mit „Stimme in Android laden ›“; danach ist sie ohne Neustart da. Am Gerät ungemessen.

Probe-Teile J–P (Textfeld, Formularfelder, neues PDF/Einordnen/Frist/unbekannter Ordner, Trennstelle im Stapel, Mikrofon mit gestellter
Erkennung, Vorlesen mit gestellter Sprachausgabe), Gegenprobe um 11 Sabotagen erweitert (dazu: Kachel nicht angeschlossen) (Vorschlag ohne Tipp ausgeführt, Platzhalter im
Dokument, Unterschrift ausgefüllt, PDF ohne Ordner, PDF nicht zurücknehmbar, Trennstelle nicht gesetzt, Mikrofon nicht angeschlossen,
Vorlesen automatisch, Tempo ohne Wirkung, keine Stimme ohne Hinweis).

**Einstieg aus der Bibliothek (B1, #118 auf main):** die Kachel „Mit KI ✦“ im Feld ist nicht mehr ausgegraut; ein Tipp öffnet den
Copilot, die in der Bibliothek gewählten Dokumente sind der Umfang „Mehrere“ (`native/native-bibliothek.js`, Probe-Teil P; die Probe
`test-bibliothek-neu.mjs` erwartet die Kachel jetzt an statt aus).

**Demo-Modus (#119, HS-WPP 21.12.2026):** der Copilot läuft auch in der Demo (ohne Ablage/Tresor; er benutzt sie ohnehin nicht).
Entscheidung der Leitung: **Schlüssel gemeinsam** (gehört zum Gerät; ebenso Einstellungen, Grenzen und Tageskosten – das Geld ist echt),
**Masken-Profil und Freigaben getrennt** (Demo-Namensraum `WPP-Demo-v1:` über `window.WFPDemo`); das Gespräch liegt nur im Speicher und
endet mit dem Umschalten (Neuladen). Die Kopfzeile nennt „Demo · …“. Probe-Teil Q, Gegenprobe +2.

**Noch offen:** Markieren und der Einstieg „KI ✦“ in der Werkzeugleiste des Dokuments (B2, #117) – beides, sobald #117 auf main ist.

## Abnahme 2 (HS-WPP, 21.12.2026)

- **✦ nie über Bedienelementen:** nach dem Ausweichen vor Fußzeilen prüft `knopfEinpassen`, ob ✦ noch auf einem sichtbaren, obenauf liegenden Bedienelement (Knopf, Link, Feld, Rolle button/tab/…) oder einer Leiste liegt; dann sucht `freiePlatz` die nächste freie Stelle (senkrecht bevorzugt), sonst dockt ✦ verkleinert (24 px, `data-klein`) an den Rand. Neu gerechnet auch beim Rollen und bei Größenänderung des sichtbaren Bereichs (Tastatur). Gemerkte Lage bleibt.
- **Straßen im Fließtext:** `strassenVerdecken` (vor der gepinnten Maske) verdeckt „Am/An der/In der/Im/Auf dem/Zum/Zur … + Name + Hausnummer“ als `⟦ADRESSE-n⟧`; Wörter wie Anlage, Jahr, Monate, Wochentage zählen nicht als Straßenname. Diese Gegenfälle werden zusätzlich vor dem Kern geschützt (sonst nähme er „In der Anlage 3,“ vor einem Komma als Adresse).
- **Begrüßung** nennt nach der echten Werkzeugliste, was die App selbst erledigt (mit Rückgängig) und was erst mit Vorschau und „Übernehmen“ geht.
- **360 px:** die Leiste „Übernehmen · Verwerfen · einzeln ›“ bricht um statt abzuschneiden; passt der Platzhalter nicht, steht ein kurzer da.
- **Konsole:** `RenderingCancelledException` nach schnellen Änderungen wird still abgefangen (nur diese).
- Probe Teil W, Gegenprobe 12 Fälle „Abnahme 2: …“ (der Kern schreibt abgebrochenes Zeichnen selbst mit `console.error` – nur genau diese Meldung wird still).

### Wackelnde Kontrolle (CI #133, 22.12.2026)

- **Ursache (unter gemischter Last nachgestellt, ✦ auf „Ausgabe“/„KI ✦“ bzw. „Seiten“):** Teil W las nach festen 500 ms die Lage, während die Werkzeugleiste gerade erschien. Bei der nächsten Messung (nach unter 0,1 s) war ✦ frei; ein Bild-Zähler in der Seite fand unter Last keine Überdeckung über mehr als ein Bild. Kein App-Fehler. Ob der CI-Lauf genau daran fiel, ist nicht belegt: sein Protokoll nannte keinen Grund.
- `stehtStill` (W und T) wartet, bis alles 300 ms und 10 Bilder lang unverändert steht, und liest im selben Augenblick, was unter ✦ liegt. Bleibt ✦ liegen, bleibt es rot.
- **Loch geschlossen:** der Schritt „Bibliothek“ in W maß in Wahrheit den Editor (der Kern öffnet ein einzeln eingelesenes PDF). Jetzt `still: true` und die Zusicherung, dass der Editor zu ist.
- Die Gegenprobe nennt Teil, Meldung und Zeile (`--test-reporter=tap`; Node 24 schrieb sonst „spec“, dann blieb der Grund leer), bei roter Kontrolle ganz. `DROSSEL=4` drosselt den Browser für wackelnde Teile.

## Maske: Profil, Ausnahmen, Auge, Umfang „Seiten …“ (Klaus 22.12.2026, WPP-B4, für 1.0.31)

Rechnung in `native/pro-copilot-maske.mjs` (rein, kein DOM, kein Speicher), VOR der gepinnten Maske (`ki-kern/maske.mjs`, byte-gleich).

**⚠ Behobenes Leck (steckte in 1.0.30):** die gepinnte Maske hält einen Text mit mindestens drei Platzhaltern der Form `⟦WORT-n⟧` für „schon verdeckt“ und
gibt ihn unverändert zurück, ohne Leck-Meldung. Die Hülle setzte vorher selbst solche Platzhalter (`⟦FREI-n⟧` für „darf Claude sehen“, `⟦ADRESSE-n⟧` für
Straßen wie „Am Alten Markt 7“). Kam ein freigegebener Wert dreimal in einem Stück vor, gingen Namen und Nummern dieses Stücks im Klartext hinaus. Jetzt
stehen vor der gepinnten Maske nur eigene Zeichen `⟦m1⟧`, fremde `⟦…⟧` aus einem Dokument werden entschärft, und meldet die Maske trotzdem „schon
verdeckt“, geht nichts hinaus. Regel für Änderungen: **nie `⟦WORT-n⟧` in den Text setzen, bevor `maskieren` gelaufen ist.**

- **Profil** (⚙ › Maske): jede Zeile gleich gebaut – Haken = wird verdeckt, Text direkt änderbar, ✕ entfernt. Das gilt auch für die von selbst übernommenen Namen
  (Empfänger, „Meine Angaben“). Entferntes kommt nicht von selbst wieder. Wird ein übernommener oder ähnlicher Name berichtigt, bleibt die alte Schreibweise
  („auch so gelesen“) mit verdeckt; beide bekommen einen Platzhalter, zurück kommt die richtige. Ähnliche Schreibweisen mehrteiliger Namen (je Wort ein
  Zeichen) werden mit verdeckt.
- **Ohne Haken = ausdrückliche Ausnahme:** ab Werk nur in diesem Dokument („nur hier“), auf Tipp „immer“; daneben steht „geht offen hinaus“. Ganze Wortgruppe,
  der längste Eintrag gewinnt („Müller-Thurgau“ ohne, „Müller“ mit Haken und umgekehrt), auch ohne Bindestrich, mit Trennung am Zeilenende, groß und im
  Genitiv. Die Leck-Prüfung kennt die Ausnahmen, alles andere fängt sie weiter.
- **Alte Einstellungen** (`wpp_ki_profil_v1`, `wpp_ki_frei_v1`) werden umgerechnet nach `wpp_ki_maske_v2`; lesbar bleibt nur, was vorher ausdrücklich angehakt war.
  Unklare oder kaputte Angaben zählen als verdeckt. In der Demo getrennt wie bisher.
- **Von selbst** (Kasten oben, belegt durch Proben): IBAN/Konto/BLZ, Karten, Steuer-ID/Steuernummer, Versicherten-/Kunden-/Vertrags-/Aktennummern und jedes
  andere Wort mit „-nummer“/„-Nr.“ (außer Artikel-, Haus-, Seitennummer …), Telefon, E-Mail (auch „(at)“), Geburtsdatum, Anschriften, Namen mit Anrede oder Titel, im
  Anschriftfeld, in Feldern und unter dem Gruß. **Grenze (steht hinter ⓘ):** ein Name mitten im Satz ohne Anrede nur, wenn er im Profil steht. Beträge, Fristen,
  Firmen bleiben lesbar.
- **Auge:** oben „Das ginge jetzt hinaus“ – Umfang und Frage durch die Maske, ohne etwas zu senden. Verdeckte Stelle antippen → „Lesbar lassen“ (nur hier /
  immer); offene Stelle antippen → „Verdecken“; markierter Text → „Markierten Text verdecken“. Jede Wahl legt die Zeile im Profil an.
- **Umfang:** „Mehrere“ heißt jetzt „Dokumente …“ (gleiche Namen mit Datum und Seitenzahl), neu „Seiten …“ (Vorschaubilder antippen oder „1–3, 5“). Claude liest und
  ändert dann nur diese Seiten (`ausserhalb`), alles eines Auftrags hat ein Rückgängig. Das Seitenraster kennt keine Auswahl, darum wählt man im Copilot.
- **Tastatur/Linie:** am Android-Gerät setzt der Copilot nicht mehr von selbst den Fokus; ein Feld, das beim Umzeichnen verschwindet, wird vorher abgemeldet.
- Proben `tools/native/test-copilot-maske.mjs` (11), Gegenprobe in `gegenprobe-copilot.mjs` (`NUR_PROBE=1`). Nicht am Gerät, nur erfundene Briefe.

### Nach der dritten Abnahme (22.12.2026, für 1.0.32)

- **Persönliche Felder** (`istPersoenlich`, `stueck.ganz`): der ganze Wert wird verdeckt, bevor Freigaben gelten; lesbar bleibt nur ein Feld, dessen Wert genau freigegeben ist. Dazu Vermieter,
  Mieter, Ansprechpartner, Unterzeichner, Kind 1 …, ein altes Datum ohne Beschriftung. „Name des Produkts“, „Ort der Veranstaltung“ bleiben lesbar.
- **Anschriftblock ohne Herr/Frau** (`namenAmAnschriftfeld`): ein bis vier großgeschriebene Wörter über Straße und PLZ/Ort oder davor in der Zeile, c/o-Person, zweiter Name, „Nachname,
  Vorname“, Ziffern als Verleser. Firmen und Behörden (`istFirma`) bleiben lesbar.
- **„Meine Angaben“ im Text:** Datum auch „01. Jan. 1980“ und „01011980“; der eigene Ort in einem Behördennamen und ein Betrag wie die eigene PLZ bleiben lesbar (`werteLesbar`).
  Gewöhnliche Feldwerte („3“, „ledig“) sind nur im Feld verdeckt (`nurHier`).
- **Verlauf:** wird die Maske strenger, beginnt er neu; sonst geht er vor jeder Frage noch einmal durch die Maske, aber nur Texte, in denen ein seither bekannter Wert stehen könnte
  (`verlaufNeu`, `koennteStehen`).
- **Tippen:** zeichnet sich das Fenster neu, während ein Finger darauf liegt, wartet das bis nach dem Tipp (höchstens 1,5 s).
- Proben `test-copilot` 1–7. Grenze: ein Wort über einer Anschrift, das nach keiner Firma aussieht („Musterhausen“), wird als Name verdeckt.
- **KI-Kern aus Meine-Familienakte ca42808** (2.28.136): er entschärft fremde `⟦…⟧` jetzt selbst und erkennt Namen im Anschriftblock. Er lässt nur Firmen-Merker `⟦F1⟧` stehen; unsere eigenen Zeichen
  `⟦m1⟧` gehen darum als `⟦F1001⟧` ff. hinein (`imKern`, `{ firmen: true }`) und kommen als `⟦m1⟧` zurück. Mehr als 8999 davon in einem Stück: nichts geht hinaus.

## Maske 1.0.32: Schreibweisen, Tabellen, Dateinamen (22.12.2026, WPP-B4)

Alles in der WPP-eigenen Vorschicht `native/pro-copilot-vorbereiten.mjs` (aufgerufen in `native/pro-copilot-maske.mjs`), der gepinnte Kern bleibt byte-gleich.

- **Suchform und Original** (`suchform`, `mitOriginal`): gesucht wird in einer gleich langen Fassung – U+2010–2012, 2043, FE58, FE63, FF0D immer als „-“, U+2013, 2014, 2015, 2212 nur im Wort oder
  zwischen Ziffern, Vollbreite- und arabische Ziffern als 0–9, U+2028/2029 als Zeilenwechsel. Text **und** gespeicherte Werte gehen durch dieselbe Form. Hinaus und in die Zuordnung geht das
  Original: ein Vorschlag schreibt „Müller‑Lüdtke“ zurück, wie es dasteht. Lässt sich ein Stück nicht zuordnen, geht die Suchform hinaus (verdeckt ist es dann auch).
- **Tabellen** (`tabellenVerdecken`): Kopfzeile ohne Ziffern mit mindestens zwei Überschriften, eine davon persönlich; Trenner Tabulator, `|`, `;`, mehrere Leerzeichen (fremde Überschriften
  erlaubt), Komma und ein Leerzeichen (alle müssen bekannt sein, sonst träfe es Sätze). Lesbar bleiben Beträge, Kopfzeile, Warenlisten, Sachen unter „Name“, ein Ort neben „Kontakt“, Sätze.
  **Grenzen:** keine Kopfzeile, Kopf mit Ziffern, Überschriften nur deutsch und englisch; eine Sache, die nicht in der Liste `SACHE` steht, wird unter „Name“ mit verdeckt.
- **Namen:** bekannte ganze Namen zuerst, auch „Nachname, Vorname“ und „Li …“ (`ganzeNamen`); „Name:“ mit Vor- und Nachname darunter (`nameUnterFeld`); Name über der Anschrift
  (`namenAmAnschriftfeld`). Ein Name aus zwei Buchstaben gilt nur an seiner Stelle.
- **Dateinamen** (`titelImText`): in „Rechnung_Kowalzik.pdf“ geht jedes Wort, das kein übliches ist, verdeckt hinaus, aber nur dort – es kann auch eine Sache sein.
- **Rückweg:** „[NAME-1]“, „<NAME-1>“, „⟦NAME-1“ im Vorschlag wird abgelehnt, nie umgewandelt, außer genau diese Form stand schon im gesendeten Text. Nach „Maske → offen“ zeigen
  Vorschläge die echten Werte.
- Proben `test-copilot` 8 und 9, Gegenprobe +19.
- **Diagnosen:** jede in der Zeile wird verdeckt; die Gruppe, die der Kern dahinter schreibt („[Psyche]“), nimmt die Hülle weg (HS-WPP 22.12.2026).

### Nach der unabhängigen Prüfung (für 1.0.33)

- **Spalten aus der Lage** (`zeilenAusStuecken`): der Seitentext entsteht aus den Wortstücken mit ihrer Lage. Ein Abstand über etwa eine Schrifthöhe wird zum Tabulator, unter einer
  Tabellen-Kopfzeile behält eine leere Zelle ihren Platz. Vorher war jeder Spaltenabstand ein Leerzeichen, und die Tabellenregel griff in PDFs kaum. Auch Claude sieht jetzt die Spalten.
- Tabellen: eine Leerzeile mittendrin, eine leere erste Zelle, Komma mit leerer Zelle.
- Titel ohne Dateiform („Rechnung Kowalzik“) und Dateinamen im Fließtext; „Absender: Testfeld Mara“; Rentenversicherungsnummer mit Leerzeichen; fremder Name über der eigenen Anschrift.
- Weniger zu viel verdeckt: Betriebe ohne Rechtsform (`BRANCHE`), Überschriften über Anschriften, „Version 0123.45678“, „Warmwasser“, „Name Verbrauch Kosten“, Werkzeugnamen.
- Derselbe Wert in zwei Schreibweisen bekommt zwei Platzhalter: jede kommt zurück, wie sie dasteht. Claude sieht dann zwei Zeichen für dieselbe Person (selten: nur bei Sonderstrichen).
- Wirft der Kern, geht nichts hinaus und das Fenster sagt es ruhig.
- **Diagnosen:** Codes mit Punkt („F32.1“) auch ohne das Wort „Diagnose“.
- Proben `test-copilot-maske` K, Gegenprobe +12.

**Sehr lange Werte (Befund BookLedgerPro, 22.12.2026, 1.0.33):** aus einem Wert ab etwa 5000 Zeichen wurde ein Suchmuster, das der Browser ablehnt („Stack overflow“); die Maske ließ dann gar nichts mehr hinaus. Werte über 300 Zeichen sucht sie jetzt ohne Muster (`langesMuster`, benimmt sich in `replace()` wie eins), verdeckt in Stücken von 200 Zeichen. Ein Wort ohne Zwischenraum von mehr als 600 Zeichen wird ganz verdeckt (es bremste die Maske auf 40 s). Dabei gefunden und geschlossen: Profileinträge über 200 Zeichen wurden abgeschnitten und dann nicht verdeckt; Nummern mit Klammern („+49 (0) …“) fand das eigene Muster nicht; die Fehlermeldung trug den Wert ins Protokoll. Probe `test-copilot-maske` L.

**Telefonnummern hinter einer Zahl (Befund Familienbüro, 22.12.2026, 1.0.33):** stand direkt vor der Nummer eine Zahl („Zimmer 5 +49 (0) 4321 …“, „12.03.2027 +49 (0) …“) oder ein Punkt ohne Leerzeichen („Fon.+49 …“, „Nr.(0 43 21) …“), blieb sie lesbar; „(0 43 21) 98 76 54“ ohne Stichwort auch. Jetzt sucht `telefonFinden` (`pro-copilot-maske.mjs`) alle Schreibweisen an einer Stelle. „01-12-2026“, „01/2026 02/2026“, Beträge, Uhrzeiten und Zahlenreihen („01 02 03 04 05“) bleiben lesbar; hinter einem Datum wird weitergesucht, und Datum und Nummer zusammen gelten nicht mehr zufällig als Kartennummer. Probe `test-copilot-maske` M, Gegenprobe +7.

**Gedruckten Text ändern und Notizen (Klaus über HS-WPP, 22.12.2026, 1.0.33):** zwei Werkzeuge in der Dokumentansicht. `text_aendern_vorschlagen` ersetzt eine eindeutige Stelle in EINER Zeile, über denselben Weg wie „Text ändern“ von Hand (`WPPText.probieren` rechnet nur, `WPPText.ersetzen` legt ab; alter Text aus der Datei heraus, „Original zurück“ bleibt). Ab Werk fragt es: die neue Zeile steht als Vorschau an ihrer Stelle, gespeichert wird erst mit „Übernehmen“; angehakt führt es selbst aus. Nicht eindeutig, nicht in einer Zeile, zu lang, ohne passende Schrift oder digital unterschrieben: abgewiesen mit Grund. `notiz_vorschlagen` setzt eine echte PDF-Notiz neben eine Textstelle (`marker.notieren`), ab Werk selbst. Hinaus gehen nur Platzhalter, zurückübersetzt wird am Gerät; Rückgängig stellt die Datei Byte für Byte her. Probe `test-copilot` g, Gegenprobe +5.

**Beträge und kurze Telefonnummern (1.0.33):** steht unter „Meine Angaben“ ein Telefon ohne Vorwahl (123456), bleibt „1.234,56 EUR“ trotzdem lesbar – nur mit Cent und nie hinter Tel., Kunden-Nr., Konto und Ähnlichem. Probe `test-copilot-maske` M, Gegenprobe +2.

## Ein Schlüssel und die Maske für „Mit KI übersetzen“ (WPP-B3 für HS-WPP, 22.12.2026, für 1.0.33)

**Schlüssel (`native/native-ki-anschluss.js`, Kern byte-gleich).** Je Anbieter ein Schlüssel für Copilot und Kern, eingetragen an einer der beiden Stellen. In der App liegt er
verschlüsselt (`wpp_ki_schluessel_v1`, wie bisher). `EINST.schluessel` des Kerns ist dafür ein Zugriff: im Arbeitsspeicher der Wert, in `JSON.stringify` nur, was noch nicht sicher
verschlüsselt liegt. Ein Klartext-Schlüssel von früher bekommt beim ersten Start ein Paket dazu und verschwindet erst, wenn das Paket nach einem Neustart wirklich wieder aufging.
Geht etwas nicht (AES fehlt, Geheimnis des Geräts weg, Paket beschädigt), bleibt der Klartext stehen bzw. das Paket liegen. Liegen beim Kern und beim Copilot verschiedene Schlüssel
desselben Anbieters, bleiben beide und gelten je an ihrer Stelle; die App fragt einmal, welcher bleiben soll (Anbieter und letzte vier Zeichen), danach steht die Wahl unter ⚙. Hat der Anbieter des Kerns keinen Schlüssel, stellt die App auf den um, der einen hat. Web-Fassung: Der Kern legt ab wie immer, der
Schlüssel aus dem Copilot gilt auch dort nur bis zum Schließen. Die Knöpfe „Übernehmen?“ und „im Kern entfernen“ sind weg.

**Maske (`WFP.kiMaske`, Schnittstelle Kern ab 1.2.14; `pro-copilot-uebersetzen.mjs`, `pro-copilot-fremd.mjs`).** `verdecken(texte, { zweck, dok, von, nach, felder })` →
`{ texte, zurueck, sperre }`. Immer an, auch wenn das Gespräch auf „offen“ steht. Zwei Durchgänge: Zuerst lernt die App aus dem ganzen Dokument im Zusammenhang, was zu verdecken ist
(nur im Speicher), dann wird jeder Absatz für sich verdeckt. So findet sie einen Namen auch allein in einem Absatz und im schon übersetzten Text der Gegenprobe. Bei Einträgen
(`zweck: 'eintraege'`) sagt `felder`, was ein Wert ist; Persönliches geht nur ganz verdeckt hinaus, ohne `felder` wird gesperrt. Lädt die Maske nicht, wirft sie oder steht am Ende
noch etwas Gelerntes lesbar da, geht nichts hinaus.

**Fremdsprachige Vorlagen (`native/pro-copilot-fremd.mjs`, Baustein für alle Apps, Quelle hier, Pin `pro-copilot-fremd-herkunft.json`, nach jeder Änderung
`node tools/native/fremd-pins.mjs --schreiben`).** Der gepinnte Maskenkern kennt nur deutsche Briefe. Benutzt im Gespräch (Tor und Gegenkontrolle, `'auto'`) und beim Übersetzen.

| Sprache | Namen | Anschrift, Ort | Geburtsdatum | Nummern | Telefon |
|---|---|---|---|---|---|
| Englisch, Russisch, Ukrainisch, Polnisch, Türkisch, Französisch, Spanisch, Italienisch | nach Anrede, Gruß, Beschriftung, Grußformel, Zahlungswort; Initialen, Vatersname, mitten im Satz, über einer Anschrift; Russisch und Ukrainisch in jeder Beugung | ja | nach Beschriftung („born on“, „né le“, „г.р.“ …) | nach Beschriftung (Ausweis, Vertrag, Kunde, Steuer, PESEL, ИНН …), ab neun Ziffern immer | ja |
| Arabisch | nur nach Anrede, Beschriftung, Gruß oder mit „بن“/„عبد“ | nur „شارع …“ und nach „العنوان“ | ja | ja | ja |
| andere Sprachen und Schriften (Niederländisch, Portugiesisch, Rumänisch, Griechisch, Chinesisch …) | nein | nein | nach bekannter Beschriftung | ab neun Ziffern | meist |

Bei Arabisch und den Sprachen der letzten Zeile fragt die App, bevor etwas hinausgeht („Nicht senden“ ist vorgewählt): beim Übersetzen je Dokument einmal, im Gespräch je Sprache.
Ob gefragt wird, sagt `pro-copilot-sprache.mjs`: `fremdsprachig` (Familienakte `lib/fremdsprache.ts`, gepinnt unter `ki-kern/`) merkt fremden Text, auch mitten in deutschem; gefragt wird, wenn
der Baustein die Sprache nicht sicher als eine der acht erkennt. Der Pin nennt den Commit des Zweigs 3fe3cba; nach dem Zusammenführen dort auf den main-Commit umstellen (`--datei fremdsprache.mjs`). Lesbar bleiben Beträge, Fristen,
Rechnungsnummer und -datum, Firmen. `bekannteFunde` findet schon bekannte Personen auch gebeugt, in GROSS, in lateinischer Schreibweise und mit anderer Vorwahl.

Grenzen: Die Sprache wird an häufigen Wörtern geschätzt; ein einzelner kurzer Satz in einer Sprache ohne Regeln kann durchfallen. Ein Name ganz ohne Kennzeichen (nur ein Wort, nicht in „Meine
Angaben“) kann lesbar bleiben. Zwei große Wörter mitten im Satz gelten in diesen Sprachen als Name; so wird auch einmal ein Straßen- oder Schulname verdeckt. „Mit KI erkennen“ schickt ein Bild
der Seite, das keine Maske verdeckt; davor fragt der Kern. Nur mit erfundenen Texten geprüft, keine echte KI-Antwort, nicht am Gerät.

**Auch neu:** „Ganzes Dokument übersetzen“ nennt dem Dialog die Sprache; Knopf „Kopieren“ unter jeder Antwort. Proben `test-maske-fremd.mjs` (A–O, Messfälle aus BookLedgerPro), `test-ki-uebersetzen.mjs` (A–L), `test-copilot` H, b–e, k und g (g fährt eine ganze Übersetzung mit dem Kern ab 1.2.14).

**Fremdsprachige Briefe im Gespräch (Befund WPP-B3, 22.12.2026, 1.0.33):** russischer, englischer und arabischer Text ging im Copilot fast unverdeckt hinaus. Das Tor (`torBauen`, `fremdVerdecken`) nimmt jetzt für jedes Stück die Funde aus `pro-copilot-fremd.mjs` (`fremdeFunde(text, 'auto')`: englische Teile findet es selbst), dazu alle Namen, die ein früheres Stück verraten hat, in jeder Form (`namensFormen`: russisch gebeugt, arabisch mit „و“, „ل“ …). Das gilt für Frage, Umfang, Werkzeug-Ergebnisse, Verlauf, Vorschau und Kopier-Weg. Gegenkontrolle: steht nach dem Verdecken noch ein Fund da, geht nichts hinaus. Der Kopier-Weg verdeckt jetzt in zwei Durchgängen wie das Gespräch. 60.000 Zeichen brauchen unter 0,5 s, deutsche Briefe ändern sich nicht. Grenze: ein Name ohne jedes Kennzeichen, den kein Brief verrät, bleibt lesbar. Proben `test-copilot-maske` N, `test-copilot` f, Gegenprobe +9.

**Sprache ohne sichere Regeln (HS-WPP, 1.0.33):** erkennt die Maske eine Sprache nicht zuverlässig (`spracheOhneRegeln`: Niederländisch, Arabisch …), fragt der Copilot vor dem Senden – für Frage und Umfang, für das, was ein Werkzeug liest, und im Kopier-Weg. „Nicht senden“ hält das Stück zurück, „Trotzdem senden“ gilt für diese Sprache bis zum Neustart. Probe `test-copilot` h, Gegenprobe +2.

**Name hinter einer Beschriftung (Befund Familienbüro, 22.12.2026, 1.0.33):** „Full name: …“, „Versicherte Person: …“, „Rechnungsempfänger: …“, auch „Mooskamp, Jorin“ und GROSS, blieben lesbar. `namenAusBeschriftung` (`pro-copilot-vorbereiten.mjs`) kennt rund 60 deutsche und englische Beschriftungen, mit Doppelpunkt, Tabulator, darunter oder ohne. Firmen, Behörden, Sachen und Formularwörter bleiben lesbar. Lange Zeilen: 20.000 Zellen mit Komma 0,2 s; an 100.000 Leerzeichen oder 20.000 großen Wörtern hintereinander rechnete der gepinnte Kern quadratisch (4 und 9 s, im Hauptfaden); `langesTeilen` trennt dort mit lesbaren Zeichen, der Kern bleibt unverändert (0,1 und 1 s). Paare („Eltern: Tilda und Jorin …“) und klein geschriebene Namen hinter einem Doppelpunkt sind verdeckt. Probe `test-copilot-maske` O, Gegenprobe +2.

**Abnahme der Maske für 1.0.33 (HS-WPP, 22.12.2026):**
- Sehr lange Zeilen werden für den gepinnten Kern geschnitten. Ein zweiter Durchgang schneidet versetzt (`versetztTeilen`) und sieht am ersten Schnitt wieder den ganzen Namen: kein Name liegt mehr an einem Schnitt. Die Trennzeichen stehen nie im Ergebnis, im Protokoll oder im Dokument.
- `anredeNamen`: Adelswort gleich nach der Anrede („Herr von …“), alles GROSS mit Anrede, „PLZ ORT“ groß, Name über den Zeilenumbruch oder mit Trennstrich, „Name, geboren 3.4.1980“ ohne Anrede, Wege auf -stieg, -kamp, -redder … mit Hausnummer.
- Mehr Beschriftungen (vor Gericht, Pacht, Pflege, „Rechnung an“, „Bearbeitet von“ …, je auch weiblich), IBAN über den Umbruch, Passwort, PIN, PESEL und T.C. Kimlik allein im deutschen Text.
- **Ordnernamen** gehen nur als `Ordner „…“` hinaus und werden wie Titel verdeckt; Claude ordnet über den Platzhalter ein (`ordnerFinden`).
- Lesbar bleiben „Tochter: heute krank“, „Eltern: getrennt lebend“, „Kind Krank“, „Vater Staat“, „Absender Rückseite“ und ein leeres Formular („Vorname:“, darunter „Geburtsdatum:“).
- **Grenzen, die bleiben:** Pflegegrad, Konfession und im Satz beschriebene Diagnosen gehen mit hinaus – ohne sie könnte Claude bei solchen Briefen nicht helfen; wer das nicht möchte, trägt sie im Profil ein oder schickt die Seite nicht. Tabellen, deren Spalten nur ein oder zwei Leerzeichen trennen, sind nicht sicher als Tabelle zu erkennen: Namen darin können lesbar bleiben (in der Abnahme rund 30 %). Von der Texterkennung verlesene Namen werden nur gefunden, wenn der richtige Name im Profil oder in „Meine Angaben“ steht. Eine niederländische Adresse in einem deutschen Brief kann lesbar bleiben. Im Rückweg steht der Name so, wie er im Dokument stand, auch wenn der Satz eine andere Beugung bräuchte.
- **Zufallsvergleich mit 1.0.32** (Probe S, `tools/native/maske-vergleich/`): 6000 erfundene Texte mit fester Saat; nichts darf lesbar sein, was 1.0.32 verdeckt hat, und insgesamt muss deutlich weniger lesbar sein. Er fand anfangs in 3 % der Texte neu Lesbares: Eine Regel nahm nur einen Teil des Namens, den Rest erkannte der Kern dann nicht mehr. Dagegen: `namenWeiter` (der Name geht weiter: „Jorin⏎Mooskamp“, „Jorin  MOOSKAMP“, „Mooskamp , Jorin“, „Jorin (Tjark) Mooskamp“), `umAnschrift`, `spalteUeberAnschrift` und ein zusätzlicher Blick des Kerns auf den unveränderten Text; was er dort als Namen findet, bleibt verdeckt. Nach einer neuen Regel immer diese Probe fahren.
- **Anschrift als Ganzes** (Nachabnahme, 23.12.2026): `anschriftGanz` verdeckt Straße, PLZ und Ort zusammen, bevor eine andere Regel läuft (St., Sankt, Bad, „a. d.“, „(Holst.)“, alles GROSS, „Op de …“, „Achter de …“, „An den …“), `namenVorAnschrift` den Namen davor. Fristen gelten nur mit Geburtswort als Geburtsdatum. Verbesserungen nennen keine Ordner.
- **Titel:** „Dr.“, „Prof. Dr. med.“, „Dipl.-Ing.“ und „Herr“ allein sind kein Fund und stehen nie in der Zuordnung; sonst sperrte ein „Dr.“ jeden Brief mit einem zweiten „Dr.“. Die Probe zählt gesperrte Texte gegen 1.0.32 (80.000 Texte: 0 statt 17). Der Titel kommt schon hinter jedem Lauf der gepinnten Maske in den Text zurück; danach gibt die App keinen Platzhalter aus, den die Zuordnung nicht kennt (sonst geht nichts hinaus). Probe U prüft Titel, GROSS, lange Zeilen und zwei Texte im selben Gespräch auf den Rückweg, Probe S tut es im Zufallsvergleich (60.000 Texte: 0 falsch). Grenze: „Dr de Vries“ ohne Punkt und ohne Anrede bleibt lesbar. **Kurze Namen, die wie Titel aussehen** („Phil“, „Pol“, „Mag“, „Ing“): allein zählen nur Anreden, „Dr“, „Prof“, „Dipl“ und „PD“ als Titel, die Zusätze nur mit Punkt in einer Kette („Dr. phil.“). Eigene Einträge gehen immer vor, auch „Dr“. Probe W, solche Namen stehen auch im Zufallsvergleich. Grenze wie in 1.0.32: „Mag“, „Ing“ oder „Sc“ allein im Satz bleiben lesbar, solange niemand sie eingetragen hat; „Frau Dr“ ohne Namen bleibt lesbar. **Straßen aus zwei Wörtern** („Alter Markt 3“, „Großer Kamp 5“, „Drei Eichen 7“) sind mit PLZ und Ort wieder ganz verdeckt. Probe X hält je Regel ein Beispiel, das nur sie fängt.
- **Gemessen:** 120.000 Texte, Startzahlen 501–512, gegen 1.0.32: keine Straße und keine PLZ neu lesbar, 8 Texte mit einem neu lesbaren Namensstück (mehrere Angaben ohne Trennung in einer Zeile, z. B. „… Beispielhausen Fahrer Tilda von Wolf Vor- und Nachname | …“); insgesamt noch lesbar 3.792 statt 230.535 Stücke. Rund 30 ms je Seite mit 3.200 Zeichen; ein Text mit 200 verschiedenen Namen braucht 2,6 statt 0,9 s.
- „Einträge ins Original“ und „Mit KI erkennen“ mit dem echten Kern: `test-copilot` l. Beim Erkennen geht das Seitenbild unverdeckt hinaus; der Kern sagt das und fragt bei jedem Auftrag.
- **Grenze:** Ein Name ganz ohne Beschriftung, Anrede oder Anschrift bleibt lesbar, wenn er nicht im Profil steht.
- Proben `test-copilot-maske` P, Q, R, S und `test-copilot` i, j, l; Gegenproben dazu in `gegenprobe-copilot.mjs`.

### Für 1.0.34: Rufnummern ohne Stichwort, Namen im Brief

- **Rufnummern** (`native/pro-copilot-rufnummern.mjs`, Regeln aus Private Akte, PR #274): am Satzende hinter Datum oder Zahl („am 03.01.2027 0171 …“), ohne Leerzeichen davor („melden,0431 …“), mit Klammern und Schrägstrich. Gemessen an 2.864 Beispielen: 0 lesbar (vorher 745). Grenze: „Nr. 4711-0432198765“ bleibt lesbar.
- **Namen** (`native/pro-copilot-namen.mjs`): unter dem Gruß (auch „i. A.“, „von“, zwei Unterschriften), in der Anrede („Lieber Phil,“), „Mein Sohn heißt …“, „Meine Tochter Berit ist …“, „RA Koch“, „Name: von Berg“, „ZOË DE VRIES“, Zeilen aus Beschriftung und Wert („Kunde | Berit | Mieter | Oke“). Rollen („Liebe Nachbarn“), Firmen und Überschriften („RÜCKGABE VON GERÄTEN“) bleiben lesbar.
- **Verträge:** „Vermieter        Mieter“ unter den Unterschriften sind Rollen und kommen nie in die Zuordnung; bis 1.0.33 sperrte das solche Verträge. Die Namen darüber werden verdeckt, auch „Wolf, Oke“ und „Pol (Phil) Mooskamp“.
- **Anreden an Gruppen** („Liebe Miteigentümer,“, „Liebe Bürgerinnen und Bürger,“) bleiben lesbar. Ein einzelnes unbekanntes Wort hinter „Liebe …,“ wird dort verdeckt, im übrigen Brief aber nicht gelernt; dafür gibt es eine Liste üblicher Vornamen.
- **Hinter Behörde oder Firma** („Finanzamt Husum Berit Osterloh Fliederweg 9 25813 Husum“ in einer Zeile) wird der Name vor der Anschrift verdeckt, „Finanzamt Husum“ bleibt.
- **Feste Ausdrücke** („Vertragsnummer:“, „Wohnort:“) gelten nur als ganzes Wort; vorher kam „Mietvertragsnummer“ als „MietVertragsnummer“ zurück.
- **Unbekannte Vornamen** nach „Liebe …,“ werden im Brief gelernt, wenn das Wort später ohne Artikel vor einem Verb in der Einzahl steht („Yusuf kommt“).
- Grenze: sehr lange Texte aus lauter gleichen Namen (100.000 Zeichen) rechnen im gepinnten Kern mehrere Sekunden.
- **Beschriftungen einer Anschrift** („Lieferadresse Fliederweg 9“, „Objekt“, „Baustelle“, „Wohnung“ …) bleiben lesbar, nur die Straße geht als Platzhalter hinaus. Das Wort wird erst ganz am Ende aus dem fertigen Fund gelöst (`ohneAnschriftWort`); früher herausgenommen, verlören Namen davor ihre Erkennung.
- Ein eigener Eintrag „Dr“ verdeckt auch den Namen dahinter; „Name“ steht nie in der Zuordnung (es sperrte den nächsten Text mit „Name:“); „Konto_2026_12_23.pdf“ bleibt lesbar.
- **Über Straße und Ort** („Malte Osterloh“, „Yusuf Markt“, „Oke Haus“) wird die ganze Namenszeile verdeckt, auch wenn der Nachname ein gewöhnliches Wort ist oder davor etwas klebt (`nameUeberAnschrift`). Behörden, Betriebe („Nordlicht Energie“) und Beschriftungen bleiben lesbar. Straßen mit „Achtern“, „Hinterm“, „Neben“ … werden erkannt.
- **Der Nachname geht weiter:** „Berit  MAG“ mit zwei Leerzeichen, „Herr Anna-Lena⏎Mooskamp zahlt“, „P. Sandkuhl“ unter einem Vertrag.
- **Dokumentwechsel während eines Auftrags:** Ein schon angekommener Vorschlag bleibt im Gespräch stehen und lässt sich nach dem Zurückkehren übernehmen, ohne neue Anfrage (Probe V). Wird gewechselt, bevor der Vorschlag kommt, wird er weiter abgewiesen.
- **Vergleich über den echten Weg** (Probe b, im Browser Probe m in `test-copilot`): Umfang, drei Nachrichten je Gespräch, danach der Kopierweg. Der gestellte Claude schickt die Unterlage zurück, sie muss Zeichen für Zeichen stimmen. Gemessen: 9.000 Nachrichten, 0 falsch, 0 gesperrt, kein Platzhalter steht für einen anderen; der Stand vor der Korrektur für 1.0.33 hatte in denselben Gesprächen 372 falsche Antworten und 124 gesperrte Nachrichten.
- Proben Y, Z, a, b und c in `test-copilot-maske` mit Gegenproben. Der Zufallsvergleich enthält Miet- und Kaufverträge, Grüße, Anreden an Gruppen und Anschriften hinter einer Beschriftung. Gemessen am Ende, je 30.000 Texte mit Absätzen und ohne (Verträge und Grüße mitten in der Zeile): gegen 1.0.32 neu lesbar 3 und 13 Texte, gesperrt 0 statt 677 und 480, Rückweg 0 falsch, lesbare Stücke 482 und 870 statt 56.887 und 58.086. Probe S misst beide Fälle, den zweiten mit fester Obergrenze (3 von 3.000). 100 Seiten rechnen rund 45 % länger als in 1.0.33 (etwa 3,4 statt 2,3 Sekunden auf dem Prüfrechner).
- **Nummer unter zwei Beschriftungen** („Vermieterin Mieterin⏎Steuer-ID 12 345 678 901“): Die Beschriftung einer Nummer ist nie ein Name (`nummerWort`, geprüft an der einen Stelle, die Namen ersetzt). Vorher ging „Steuer-ID“ als Name weg, und die Nummer dahinter blieb lesbar. Probe d. Gemessen gegen 1.0.34, 72.000 Texte: neu lesbar 0, neu gesperrt 0, Rückweg 0 falsch.
- **Namen unter den Rollen eines Vertrags** („Käufer Verkäufer⏎Berit Wolf“): verdeckt auch bei nur einem Leerzeichen zwischen den Rollen, bei einer einzelnen Rolle, mehreren Zeilen und seltenen Vornamen (`unterRollen`, Probe e). Überschriften wie „Pflichten Rechte“ bleiben dort lesbar.

### Für 1.0.40: Listen, Tabellen und Formulare mit jedem Trennzeichen

- Bis 1.0.39 blieb „Name – Klasse⏎Mara Testfeld – 3a“ lesbar, ebenso viele Listen mit Komma oder mehreren Leerzeichen. Jetzt arbeiten zwei Regeln nacheinander:
  1. `tabellenVerdecken` (`native/pro-copilot-vorbereiten.mjs`): Kopfzeile, Tab, „|“, „;“, Komma, mehrere Leerzeichen und die Striche „ – “, „ — “, „ - “, „ / “, „ · “, „ • “. Die Tabelle geht über Leerzeilen und eine einzelne Zeile dazwischen weiter; hat eine Zeile eine Zelle zu viel oder zu wenig, wird im Zweifel verdeckt.
  2. `listeMitTrenner` aus der Familienakte (1cb57269, gepinnt unter `native/ki-kern/listen/`), angeschlossen mit `listenVerdecken`: auch nummerierte und zitierte Listen, zwei Personen je Zelle, Listen nur mit einem Titel darüber.
- **Nur diese eine Regel** kommt aus dem neueren Stand. Die ganze neuere Maske der Familienakte wurde probeweise übernommen und passt nicht unter die Hülle: Sie kürzt lange Leerstrecken, der Rückweg stimmte nicht mehr Zeichen für Zeichen, und freigegebene Stellen blieben verdeckt (9 von 35 Teilen der Probe rot).
- **Formular** („Nachname – Testfeld“, „Ort / Husum“): Der Wert wird verdeckt, wenn daneben eine zweite solche Zeile steht oder der Wert ein ganzer Name ist (`formularWert`).
- **Lesbar bleiben** Überschriften, Wochentage, Sachen und Sätze mit Gedankenstrich („Wir liefern – wie besprochen – am Montag.“), ebenso die Liste der Angaben für den Copilot („VORNAME · Vorname“).
- **Schutz vor dem Verdecken** (Prüfung vom 29.12.2026): `stellenSchuetzen` hält lesbar, was kein Name ist, und ersetzt dabei nur ganze Wörter, jede Schreibweise mit eigenem Zeichen. Vorher schützte die Spalte „Art“ auch „Arthur“, „Ende“ auch „Enders“, und aus „Ansprechpartner“ kam „AnsprechpArtner“ zurück. Eine Überschrift ist nur noch als ganze Zeile geschützt, ihre Wörter nie im übrigen Text. „Catering“ unter „Name“ bleibt lesbar, außer dasselbe Wort steht im Text bei einer Person („Herr Keller“).
- **Zwei Tabellen untereinander:** Beginnt darunter eine Überschrift mit einem anderen Trennzeichen, ist das eine neue Tabelle (`kopfZeile`); „Mara Testfeld | Mieter“ unter „Name | Art“ bleibt eine Zeile (`neuerKopf`). „Name; Menge“ direkt unter Personen und „Kind – Menge“ gelten als Personen, nicht als Waren.
- **Vorname im Brief:** Steht „Grundmann“ in der Tabelle, geht „Mara Grundmann hat angerufen“ als Ganzes (`vornamenDazu`).
- **Festes Maß gegen 1.0.38:** `tools/native/maske-zufall.mjs` erzeugt Texte mit ein oder zwei Tabellen, Briefzeilen, eigenen Angaben und Firmen; was 1.0.38 lesbar ließ, steht in `tools/native/daten/maske-1.0.38.json`. `test-copilot-tabellen` verlangt für 3.000 Texte: nichts neu lesbar, Rückweg überall genau. Mit `--gegen <Copilot-Ordner der 1.0.38>` lassen sich beliebig viele weitere fahren.
- **Ohne Trennzeichen** („Mara Testfeld Lindenweg 12 Husum“ unter „Name Anschrift Wohnort“) zählt die Stelle in der Zeile; fehlt eine Zelle, wird der Name am Zeilenanfang trotzdem verdeckt.
- **Gemessen am 29.12.2026** gegen 1.0.38: 24.000 Texte mit vollständigen Tabellen und Briefzeilen, nichts neu lesbar; 48.000 Texte mit absichtlich beschädigten Zeilen (Zellen oder Trennzeichen fehlen), 16 neu lesbar. Irgendeine Angabe steht noch in 11 von 100 dieser schwierigen Texte lesbar (1.0.38: 70). Rückweg überall genau (1.0.38: in 5 von 100 Texten falsch, meist die Schreibweise einer Firma). Die Probe der Familienakte (über 1.100 Listen) ist am App-Bündel ganz grün.
- **Firma aus einem Wort** („Otto“): Steht sie im Text hinter einer Anrede („Herr Otto Quendelin“), ist sie dort ein Name und wird überall verdeckt.
- **Neuerer Stand der Listen-Regel** (Familienakte 338b7246): am 29.12.2026 zweimal gemessen, nicht übernommen. In 6.000 + 6.000 Zufallstexten gegen 1.0.40 gleich gut (0 neu lesbar), unter „Nachname | Kunden-Nr.“ ließ sie aber die zweite Tabelle „Datum | Nachname, Vorname“ offen, die 1cb57269 verdeckt.
- **1.0.41: Doppelpunkt trennt Spalten.** „Name: Geburtsdatum“ über „Mara Sommer: 16.04.1958“ ließ in 1.0.40 das Datum lesbar, unter „Mieter: Kundennummer“ ab der zweiten Zeile auch Name und Nummer: Die Zeilen galten als Formularzeilen und beendeten die Tabelle. `tabellenVerdecken` kennt „:“ jetzt als eigenes Trennzeichen, wenn die Überschrift nur aus bekannten Spaltenwörtern besteht. „10:30“ und „https://“ trennen nicht; „Betrag: 20,00“ oder „Datum: …“ darunter ist eine Beschriftung und beendet die Tabelle (`beschriftet`).
- Dazu: „Nachname, Vorname“ ist eine Überschrift (zweite Tabelle „Datum | Nachname, Vorname“ unter „Nachname | Kundennummer“ jetzt verdeckt), eine leere Zelle vorn oder hinten verwirft bei Tabulatoren nicht mehr die ganze Tabelle.
- **Gemessen** (`maske-zufall.mjs`): 3.000 feste Texte gegen 1.0.38 und 18.000 weitere gegen 1.0.40, nichts neu lesbar. Dieselbe Reihe mit „:“ (`--doppelpunkt`): irgendeine Angabe lesbar in 11 von 100 Texten (1.0.40: 63), gegen a6ba3ae7 in 19.000 Texten 16 neu lesbar, fast alle bei Zeilen, denen Zellen fehlen. Rückweg überall genau.
- **Grenzen:** Eine einzelne Zeile „Nachname – Testfeld“ ohne zweite Angabe daneben bleibt lesbar, ebenso eine Überschrift über zwei Zeilen und ein Nachname, der allein und ohne Trenner in einer Zeile steht. Nachnamen, die auch Spaltenwörter sind („Ende“, „Grund“), bleiben in beschädigten Zeilen manchmal lesbar.
- Proben f in `test-copilot-maske`, `test-copilot-listen`, `test-copilot-tabellen`; Gegenproben „Tabelle …“, „Doppelpunkt …“, „Formular …“, „Listen …“, „Spaltenwort …“, „Zweite Tabelle …“, „Firma …“, „Zufall …“.

**1.0.43, Überschrift „Geburtsdaten:“ über einer Liste** (`geburtslisteVerdecken`, `native/pro-copilot-vorbereiten.mjs`): „Geburtsdaten“, „Geburtstage im Mai:“, „Geburtstagsliste 2026“, „Jahrgang“, „Birthdays“ gelten für die Zeilen darunter, solange außer Datum und Trennzeichen nur Namen übrig bleiben; eine einzelne Leerzeile beendet die Liste nicht, ein Satz schon. Probe `test-copilot-tabellen` m, Gegenprobe „Geburtstagsliste: …“. „Nummer“ als Spalte neben einer Person („Kunde Nummer Ort“) ist ihre Kundennummer und verdeckt; vorher blieb die ganze Tabelle lesbar. „Artikel Nummer“ bleibt lesbar (Probe n). Zu viel verdeckt werden Wörter, die die Maske nicht als Sachwort kennt („Betreff“, „Reparatur“ unter „Kunde: Betrag“).

**1.0.44, kleine Tabellen mit einem Leerzeichen** (`kleineTabellen`, `tabellenVerdecken` mit `klein`): So liest die Texterkennung Spalten oft. Bis 1.0.43 blieb unter „Mieter Status“ die einzige Zeile „Mara Klassen neu“ lesbar, ebenso ein Name in der letzten Spalte („Funktion Name“ über „Trainer Zoraya Grundmann“), kurze Zeilen nach der ersten („Tagert ja“) und der Nachname, wenn eine Zelle fehlte („Tammo Enders 2025“ unter „Mitglied Jahr Typ“). Regel: Die Überschrift besteht nur aus Spaltenwörtern, die Zeile darunter ist kurz und ohne Satzzeichen, und vorn steht kein Wort, das einen Satz beginnt. **Reihenfolge (⚠ nie ändern):** `kleineTabellen` läuft ganz am Ende, auch nach dem Kern, am Text von vor den Listen-Regeln. So kann sie nur etwas dazu verdecken. Vor den anderen Regeln nahm sie der Listen-Erkennung den Zusammenhang, und anderes wurde lesbar (gefunden von der unabhängigen Prüfung, die feste Reihe sah es nicht). Gemessen gegen 1.0.43: 45.000 Texte, 0 neu lesbar, 1.386 besser, Rückweg überall genau. Bekannte Firmen, „nie verdecken“ und Freigegebenes bleiben lesbar (`frei`). Ein Text kann jetzt etwas öfter gar nicht hinausgehen, wenn ein Name aus der Tabelle im Satz darunter in anderer Form steht („Öztürks haben angerufen“); ein Eintrag im Profil löst das. Preis: „Projekt läuft noch“ unter „Name Status“ wird „⟦NAME-1⟧ läuft noch“, in der Antwort steht es wieder richtig da. „Name Menge“ gilt weiter als Warenliste und bleibt lesbar. Wochentage und „Porto“ in der Namensspalte bleiben verdeckt: „Sonntag“ ist auch ein Nachname. Probe `test-copilot-tabellen` o, Gegenprobe „Kleine Tabelle: …“.
