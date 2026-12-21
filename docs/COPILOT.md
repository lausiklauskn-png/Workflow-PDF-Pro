# Copilot ✦ in Workflow PDF Pro

Auftrag Klaus (21.12.2026, über HS-WPP, Bausitzung WPP-B4): Copilot ✦ wie in der Privaten Akte und der Familienakte,
immer auf der Oberfläche, mit allen Funktionen dieser Copiloten. Was nur für die Akten gilt, entfällt; dafür kommen
Workflow-PDF-eigene Aufträge dazu. **Claude ändert nie selbst**: jeder Änderungswunsch ist eine Karte mit „Übernehmen“/„Verwerfen“.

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
| Kopier-Weg: verdeckter Auftrag, Claude/ChatGPT/Gemini/Nur kopieren/**Als Datei**, Antwort einfügen, „Echte Angaben einsetzen“ mit Rückweg-Prüfung, „Ins Feld übernehmen“, „KI fragt erst nach“ | `kopieHtml`, `pro-copilot-ki.mjs` `kopie` | PA `kopie`, FA `ki-auftrag-dialog.tsx`/`ki-weg.ts` |
| Umfang: Seite · Auswahl · Dokument · Mehrere (≤ 12; vorbelegt mit der Auswahl der Bibliothek) | `umfangHtml`, `umfangStuecke` | WPP-eigen (FA „Unterlagen der Akte“) |
| Textgrundlage: gespeicherter Seitentext; Scan-Seite ohne Text → vorhandener Lesekern (Tesseract, über den Pro-Anschluss geputzt), höchstens 5 Seiten je Auftrag, nur wenn der Knopf „OCR“ an ist | `dokText`, `seiteErkennen` | FA `OCR_SEITEN`, WPP Lesekern |
| Maske „durch die Maske / offen“ (bleibt, bis umgestellt; ab Werk Maske), Leck-Prüfung, Rückübersetzung | `pro-copilot-ki.mjs` `tor` | FA `maske.ts`, `claude-tor.ts`, `pseudokern` (gepinnt) + PA-Ergänzungen (Empfängerzeile, Großwörter, „darf Claude sehen“) |
| Profil der Maske (eigene Namen) + Empfänger aus den Briefköpfen der Bibliothek (ohne „An“, „Frau“ …); Absender und Ordner bleiben lesbar | `profilBauen` | WPP-eigen (keine Personenliste wie in den Akten) |
| „Wer ist wer?“, „Was hat Claude gesehen?“ (verdeckt gelb, Tipp zeigt nur am Gerät) | Tafeln `wer`, `gesehen` | PA |
| Schleuse: Prüfliste des Kerns (`assets/pruefer-mail.js`, unverändert); ohne Liste geht nichts hinaus | `anweisungPruefer` | FA `claude-tor.ts` (gepinnt) |
| Werkzeug-Runden (≤ 8), Grenzen je Auftrag/Tag mit Rückfrage „Weitermachen?“, Anhalten, Bilder (≤ 4, neu gezeichnet, Hinweis „unverdeckt“) | `pro-copilot-lauf.mjs` | FA `claudekern/lauf.ts` (Ausgangsstand) |
| Lese-Werkzeuge `seite_lesen`, `dokument_lesen`, `suchen`, `uebersicht`, `felder_lesen`; Werkzeugliste zum Abhaken | `pro-copilot-werkzeuge.mjs` | WPP-eigen (Schnittstelle wie FA `werkzeuge.ts`) |
| Kosten: dieser Auftrag · heute · Grenze; Modellwahl gründlich/ausgewogen/günstig | Fußzeile, `kosten.mjs` | FA `kosten.ts` (gepinnt), PA `anbieter.ts` (gepinnt) |
| Schlüssel: Passwortfeld, „anzeigen“, „Schlüssel bei Anthropic holen“, **Anleitung in 4 Schritten hinter ⓘ**, Form-Prüfung ohne Nennung, nur „… abcd“, Ändern/Entfernen, Einmal-Haken „kein EU-Anbieter“ | Tafel `schluessel`, `einst` | PA, FA `schluessel.ts` (gepinnt) |
| Schlüssel verschlüsselt (AES-GCM, HKDF aus Gerätegeheimnis); App: bleibt über Neustart/Update; PWA: nur bis zum Schließen | `schluesselHolen`, `speichern` | PA |
| Kern-Schlüssel: steht unter Einstellungen › KI ein Klartext-Schlüssel von Anthropic, einmal „Übernehmen?“ (nur auf Tipp), danach Knopf „Klartext-Schlüssel im Kern entfernen“ (über `EINST` + `einstSpeichern` des Kerns; Kern byte-gleich) | `kernUebernehmen`, `kernEntfernen` | WPP-eigen (Q1) |
| Verbesserungen für die App („Verbesserung: …“ bleibt auf dem Gerät, maskiert bündeln) | `verbesserungen` | PA |
| ✦-Knopf zeigen (Einstellung), Spracherkennung wählen (öffnet die Einstellungen der App) | Tafel `einst` | PA |
| DE/EN/RU/AR, Arabisch rechts-nach-links | `TX`, `T()` | WPP-eigen (PA/FA nur DE) |

**Weggelassen (Grund):** Gesundheit verdeckt/frei, Akten-, Mail-, Kalender-, Portemonnaie- und Eingang-Vorschläge,
Springen in andere Apps, Löschen (WPP hat diese Bereiche nicht; ein Lösch-Werkzeug gibt es bewusst nicht) · gemerkte
Gespräche der FA (PA hat sie auch nicht; nichts Privates auf Platte) · „Ein Co-Pilot“-Schalter der PA (kein Private-Brain-Rahmen).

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

## Stufe 2 (folgt): WPP-Aufträge und Sprache

Zusammenfassen/Erklären (Karte „Als Textfeld“), Antwort/Widerspruch (Karte „Als neues PDF“ oder „Als Textfeld“), Formularfelder
mit Vorschlägen (nur Bestätigtes), wichtige Stellen markieren (über `pro-markieren.js` aus B2, erst nach #117), Titel/Datum/Absender/
Ordner vorschlagen, Übersetzen (Text; „Als übersetztes PDF“ = Kern-Übersetzung), Trennstellen in „Stapel prüfen“, Frist als Termin am
Dokument; Mikrofon über die vorhandene Spracherkennung; Vorlesen mit Lautsprecher-Einstellungen (Stimme, Tempo, Tonhöhe,
Lautstärke, „automatisch vorlesen“ ab Werk aus).
