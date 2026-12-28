# Browser-App „Workflow PDF“

28.12.2026. Klaus: „Die native App soll die Workflow PDF Pro sein. Und zum besseren Unterscheiden soll die PWA-App Workflow PDF heißen.“
Die Browser-App ist die bisherige Pro-Web-Version ohne „Pro“, mit dem Floh auf weißem Grund. Sie kommt an die Stelle der einfachen App:
<https://lausiklauskn-png.github.io/Workflow-PDF/>. **Noch nicht ausgeliefert, nicht am Gerät geprüft.**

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
6. Zuletzt, wenn die neue App geprüft ist: hier Actions → **„Alte Web-Adresse weiterleiten“** mit „ja“. Vorher bleibt `/Workflow-PDF-Pro/` stehen.

**Zurück zur alten App:** Schritt 3 noch einmal. Offene und installierte Apps wechseln beim nächsten Öffnen von selbst; die Dokumente sind dieselben.
Ein Merge in Workflow-PDF veröffentlicht nach dem Umstellen nichts mehr.

## Dokumente

**Aus der einfachen App:** Es wird nichts umkopiert. Die neue App öffnet dieselbe Datenbank (`WorkflohPDF1`, gleiche Nummer 3), dieselben Einstellungen und die schon
geladenen Sprachmodelle. Welche Namen das sind, steht in `FREI`; alles, was nur die neue App kennt, trägt den Vorsatz `wpdf-web:` und bleibt damit auch von den Nachbar-Apps getrennt.

**Aus der Pro-Web-Version** (`wpp-web:`, gleiche Adresse github.io), `native/web/uebernahme.js`, bei jedem Start:
- nur lesen, kopieren, nachlesen, dann melden. Dort wird nichts geändert oder gelöscht.
- Ein Dokument mit PDF, aufgehobenen Fassungen, Seitentext und Suchwerten kommt in einem Zug: ganz oder gar nicht. Nach einem Abbruch geht es weiter.
- Gleiche Kennung, anderer Inhalt: Das vorhandene bleibt, das andere kommt als „… (andere Fassung)“ dazu.
- Vorher wird der Platz geprüft. Reicht er nicht, sagt die App, wie viele noch fehlen; sie liegen unverändert in der bisherigen Fassung.
- Wer dort weiterarbeitet, bekommt Neues und Geändertes beim nächsten Start dazu. Hier Gelöschtes kommt nicht wieder.
- Einstellungen, „Meine Angaben“ und eigene Feldarten kommen einmal mit, wo hier noch nichts steht. Offene Stapel aus „Stapel prüfen“ auch.

## Wechsel des Dienstes im Browser

`native/web/tor.js` steht ganz im Kopf der Seite. Solange die neue Fassung (rund 10 MB) nicht vollständig geladen und geprüft ist, zeigt das Gerät die alte App aus ihrem
Vorrat und lädt die neue daneben. Umgeschaltet wird beim nächsten Öffnen, und nur, wenn kein anderes Fenster der App offen ist. **Beim ersten Öffnen nach der Auslieferung
steht also meist noch die alte App da**, mit dem Fähnchen „Update 2.0.0“: ein Tipp darauf wechselt sofort.

## Grenzen

- Die Seiten, die ein Mensch in der alten App gerade übersetzt oder als Stapel gelesen hat, werden neu gelesen; die Dokumente selbst sind da.
- Steht dieselbe Einstellung in beiden bisherigen Fassungen, gilt die der einfachen App. „Im Netz antworten“ und die Kennung im Mycel kommen nicht aus der Pro-Web-Version mit.
- Eine Markierung, die ein Absturz der Pro-Web-Version nur im Notstand hinterließ, kommt erst mit, wenn diese einmal geöffnet wurde.
- Wer nach dem Rückweg wieder die alte App benutzt, sieht dort offene Stapel und „Meine Angaben“ der neuen nicht. Sie liegen noch da.
- Installierte Apps behalten ihr altes Symbol, bis der Browser es von selbst erneuert.
- „Workfloh“ mit h bleibt im Mycel-Fenster, im Handbuch, im Erklärvideo und in der Adresse der Webseite. In PDFs der neuen App steht als Verfasser von Markierungen „Workflow PDF“, die Demo-PDFs tragen in ihren Eigenschaften noch den Pro-Namen.
- family-projekt.de hat keine eigene Kopie der App: Sie hätte einen leeren Speicher und verteilte die Dokumente auf zwei Adressen.
- Geprüft nur in Chromium, an der echten Adresse mit einem Server im Behälter. Nicht geprüft: GitHub selbst, Handy, Tablet, Safari, Firefox.

## Proben

`npm run test:browser-app` (A, B, C, D, E, L, N, P, R, S, U, W) und `npm run test:browser-app-gegenprobe` (33 Sabotagen), beide als CI-Jobs. `TEIL=B` wählt.
