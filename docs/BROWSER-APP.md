# Browser-App „Workflow PDF“

28.12.2026. Klaus: „Die native App soll die Workflow PDF Pro sein. Und zum besseren Unterscheiden soll die PWA-App Workflow PDF heißen.“
Die Browser-App ist die bisherige Pro-Web-Version ohne „Pro“, mit dem Floh auf weißem Grund. Sie steht an der Stelle der einfachen App:
<https://lausiklauskn-png.github.io/Workflow-PDF/>. **Ausgeliefert 29.12.2026 als 2.0.0** (Nachweis `VEROEFFENTLICHUNG-BROWSER-2.0.0.json`; nächste 2.0.1). Nicht am Gerät geprüft.

## Was wo gebaut wird

| | |
| --- | --- |
| Bau | hier: `npm run build:browser` → `www-browser/`. `www/` (Android, Windows) wird nur gelesen. |
| Kern | Repo Workflow-PDF, unverändert die Quelle für alle Apps |
| Ausliefern | Repo Workflow-PDF, Ablauf **„Browser-App ausliefern“** (von Hand) |
| Nummer | `ARTEN.browser.version` in `tools/native/prepare-pwa.mjs`, ab 2.0.0. Vor jeder Auslieferung erhöhen. In den Einstellungen steht klein dahinter der Stand der Apps für Android und Windows. |
| Symbole | `native/web/icons-browser/`, erzeugt mit `tools/native/browser-icons.py` |
| Karte und Detailseite | Repo family-project; der Link zeigt auf dieselbe eine Adresse |

## Reihenfolge

Erledigt am 29.12.2026: 1 bis 4. Für jede weitere Fassung gilt nur Schritt 4.

1. Zusammenführen: Workflow-PDF-Pro und Workflow-PDF. Der Merge in Workflow-PDF bringt nur den Ablauf; Pages baut die alte App noch einmal unverändert.
2. **Klaus, einmal:**
   1. <https://github.com/lausiklauskn-png/Workflow-PDF/settings/pages> öffnen.
   2. Abschnitt „Build and deployment“ suchen.
   3. Bei „Source“ auf „Deploy from a branch“ tippen und **„GitHub Actions“** wählen.
   4. Fertig. Die Vorlagen darunter nicht antippen.
3. **Sofort danach** die Leitung: Actions → „Browser-App ausliefern“ → Inhalt **alte-app**. Damit steht dieselbe App wie vorher, nur aus dem neuen Ablauf.
   Ob GitHub die alte Seite beim Umstellen stehen lässt, sagt die Doku nicht; es ist **nicht belegt**. Dieser Lauf macht es in wenigen Minuten sicher. Wer die App
   schon benutzt hat, merkt eine Lücke nicht: sie startet aus dem Browser.
4. Derselbe Ablauf mit Inhalt **browser-app** und dem Stand aus Workflow-PDF-Pro (Tag oder ganze Commit-Nummer auf main). Er baut, fährt alle Proben und vergleicht danach jede Datei von außen.
5. family-project zusammenführen (Name, Logo, Text).
6. **Pause.** Die alte Adresse `/Workflow-PDF-Pro/` bleibt stehen, die Umleitung gehört **nicht** zur Auslieferung (HS-WPP, 28.12.2026). In jedem
   Browser, in dem Klaus die Pro-Web-Version benutzt hat: erst **alle Fenster der Pro-Web-Version schließen**, dann die neue App **neu öffnen**, dann den Satz
   unter **Einstellungen → Speicher** lesen:
   - „✓ Alles übernommen. Dokumente in der bisherigen Web-Fassung: 12. Nachgesehen: …“ → dieser Browser ist fertig.
   - „In diesem Browser gibt es keine Dokumente aus der bisherigen Web-Fassung.“ → hier war nichts zu tun.
   - „⚠ Noch nicht alles übernommen …“, „ließ sich nicht prüfen“ oder „sieht gerade nach“ → **nicht umleiten.**
7. Erst danach, als eigener Schritt: hier Actions → **„Alte Web-Adresse weiterleiten“** mit der Bestätigung, dass Klaus „Alles übernommen“ gelesen hat. Der Ablauf kann das nicht
   selbst nachsehen, die Dokumente liegen nur in seinem Browser. Ein offenes Fenster der
   alten Fassung geht von selbst hinüber, selten erst beim nächsten Öffnen.

**Zurück zur alten App:** Schritt 3 noch einmal. Offene und installierte Apps wechseln beim nächsten Öffnen von selbst, manchmal erst beim übernächsten; bis dahin läuft die neue
vollständig weiter. Die Dokumente sind dieselben. Übernimmt der alte Dienst mitten im Laden, lädt die Seite von selbst noch einmal (`tor.js`), sonst bliebe eine halbe App stehen.
Ein Merge in Workflow-PDF veröffentlicht nach dem Umstellen nichts mehr.

## Dokumente

**Aus der einfachen App:** Es wird nichts umkopiert. Die neue App öffnet dieselbe Datenbank (`WorkflohPDF1`, gleiche Nummer 3), dieselben Einstellungen und die schon
geladenen Sprachmodelle. Welche Namen das sind, steht in `FREI`; alles, was nur die neue App kennt, trägt den Vorsatz `wpdf-web:` und bleibt damit auch von den Nachbar-Apps getrennt.

**Aus der Pro-Web-Version** (`wpp-web:`, gleiche Adresse github.io), `native/web/uebernahme.js`, bei jedem Start:
- nur lesen, kopieren, nachlesen, dann melden. Dort wird nichts geändert oder gelöscht.
- Ein Dokument mit PDF, aufgehobenen Fassungen, Seitentext und Suchwerten kommt in einem Zug: ganz oder gar nicht. Nach einem Abbruch geht es weiter.
- Gleiche Kennung in beiden: verglichen wird jede Angabe einzeln (Dokumentsatz, PDF, aufgehobene Fassungen, Seitentext, Suchwerte). Was hier fehlt, wird ergänzt.
  Steht hier etwas anderes, bleibt das, und das ganze Dokument von dort kommt als „… (andere Fassung)“ dazu. Überschrieben wird nie, mit einer Ausnahme: ein dort
  **von Hand** geänderter Briefkopf (oder eine eigene Bildbeschreibung) ersetzt das hier von der App selbst Gelesene, wie im Kern auch.
- Die Merkliste `Umzug1` hält je Dokument den Stand jeder Angabe dort. Beim nächsten Start zählt nur, was sich dort seitdem geändert hat. Arbeit in der neuen App
  macht darum keine zweite Fassung. Jede weitere widersprechende Änderung dort kommt als eigene Fassung, auch ein nur neu erkannter Seitentext.
- Was die App von selbst mitschreibt (Prüfbefund, Vorschaubild, Zeitstempel, selbst gelesener Briefkopf, Bildbeschreibung des Modells, Suchwerte), macht allein keine andere Fassung.
- Liegt hier von einem gelöschten Dokument noch ein Rest unter derselben Kennung (etwa `‹id›~original`), wird er als `‹id›-rest-…` beiseite gelegt, nicht gelöscht.
- Vorher wird der Platz geprüft. Reicht er nicht, sagt die App, wie viele noch fehlen, offene Stapel mitgezählt; sie liegen unverändert in der bisherigen Fassung.
- Wer dort weiterarbeitet, bekommt Neues und Geändertes beim nächsten Start dazu. Hier Gelöschtes kommt nur wieder, wenn dort danach sein Inhalt geändert wurde.
- Einstellungen, „Meine Angaben“ und eigene Feldarten kommen einmal mit, wo hier noch nichts steht. Offene Stapel aus „Stapel prüfen“ auch.

## Wechsel des Dienstes im Browser

`native/web/tor.js` steht ganz im Kopf der Seite. Solange die neue Fassung (rund 10 MB) nicht vollständig geladen und geprüft ist, zeigt das Gerät die alte App aus ihrem
Vorrat und lädt die neue daneben. Umgeschaltet wird beim nächsten Öffnen, und nur, wenn kein anderes Fenster der App offen ist. **Beim ersten Öffnen nach der Auslieferung
steht also meist noch die alte App da**, mit dem Fähnchen „Update 2.0.0“: ein Tipp darauf wechselt sofort.

## Grenzen

- Die Seiten, die ein Mensch in der alten App gerade übersetzt oder als Stapel gelesen hat, werden neu gelesen; die Dokumente selbst sind da.
- Steht dieselbe Einstellung in beiden bisherigen Fassungen, gilt die der einfachen App. „Im Netz antworten“ und die Kennung im Mycel kommen nicht aus der Pro-Web-Version mit.
- Eine Markierung, die ein Absturz der Pro-Web-Version nur im Notstand hinterließ, kommt erst mit, wenn diese einmal geöffnet wurde. Der Satz in den Einstellungen sagt es.
- Der Satz spricht von Dokumenten und offenen Stapeln. Einstellungen und „Meine Angaben“ kommen einmal beim ersten Start; was dort danach geändert wird, kommt nicht nach. Dasselbe gilt für schon übernommene Stapel.
- Was dort nach der Übernahme entfernt wird (zum Beispiel ein gelöschter Termin), bleibt hier stehen.
- Hier Gelöschtes kommt zurück, wenn es dort danach geöffnet und dabei Text erkannt wurde: Das ändert dort die PDF.
- Wer nach dem Rückweg wieder die alte App benutzt, sieht dort offene Stapel und „Meine Angaben“ der neuen nicht. Sie liegen noch da.
- Installierte Apps behalten ihr altes Symbol, bis der Browser es von selbst erneuert.
- „Workfloh“ mit h bleibt im Mycel-Fenster, im Handbuch, im Erklärvideo und in der Adresse der Webseite. In PDFs der neuen App steht als Verfasser von Markierungen „Workflow PDF“, die Demo-PDFs tragen in ihren Eigenschaften noch den Pro-Namen.
- family-projekt.de hat keine eigene Kopie der App: Sie hätte einen leeren Speicher und verteilte die Dokumente auf zwei Adressen.
- Geprüft nur in Chromium, an der echten Adresse mit einem Server im Behälter. Nicht geprüft: GitHub selbst, Handy, Tablet, Safari, Firefox.

## Proben

`npm run test:browser-app` (A, B, C, D, E, F, G, H, L, N, P, R, S, U, W) und `npm run test:browser-app-gegenprobe` (52 Sabotagen), beide als CI-Jobs. `TEIL=B` wählt.
