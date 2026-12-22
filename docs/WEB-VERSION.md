# Web-Version (PWA) von Workflow PDF Pro

Bausitzung WPP-B7, 22.12.2026. Adresse: <https://lausiklauskn-png.github.io/Workflow-PDF-Pro/>

**Vorher:** In den Nachweisen stand „PWA über GitHub Pages“. Pages baute aber nur `main` aus dem Wurzelordner, und dort liegt keine Seite.
Die neue Oberfläche kam im Web nie an.

## Einmal umstellen (nur Klaus kann das)

Im Repo Workflow-PDF-Pro: **Settings → Pages → Build and deployment → Source: „GitHub Actions“** (statt „Deploy from a branch“).

- Danach veröffentlicht ein Merge nichts mehr, nur noch der Ablauf unten.
- Bis zur ersten Auslieferung bleibt stehen, was heute dort steht.
- Ohne diese Einstellung bricht der Ablauf mit genau diesem Hinweis ab. Android und Windows sind davon nicht betroffen.

Warum nicht ohne Umstellung: Dann müsste das gebaute Paket (rund 70 MB) auf `main` liegen. Warum kein Zweig `gh-pages`: Nach GitHubs Beschreibung
(gefunden in der Fassung für Enterprise Server) stößt ein Ablauf, der in einen Zweig schreibt, dort keinen Seitenbau an.

## Ausliefern

`.github/workflows/web-version.yml`, angestoßen am Ende von `workflow-pdf-release.yml` (Android-Veröffentlichung) oder von Hand mit dem Tag.
Verlangt: veröffentlichte Fassung, Tag auf `main`, Version steigt (zurück nur mit `zurueck = ja`). Dann bauen, Probe, ausliefern, und zuletzt jede
Datei von außen laden und vergleichen (`tools/native/web-pruefen.mjs`).

## Bau

`npm run build:pwa` baut `www/` wie immer und daraus `www-pwa/` (`tools/native/prepare-pwa.mjs`). `www/` wird nur gelesen. Der Kern bleibt byte-gleich.

| Datei | Aufgabe |
| --- | --- |
| `native/web/raum.js` | eigener Speicher, erstes Skript im Kopf |
| `native/web/sw-vorlage.js` | Service Worker mit Prüfsummen, daraus entsteht `sw.js` |
| `native/web/web-schicht.js` | Update ohne Verlust, richtiger App-Name |
| `native/web/icons/` | Symbol der Pro-App (Basic hat ein anderes) |

In `native/*.js` steht an wenigen Stellen `window.WPPWeb`. Das gibt es nur in der Web-Version; Android und Windows verhalten sich wie vorher.

## Getrennt von Basic und den anderen Apps

Datenbanken, `localStorage`, Vorräte und Sperren gehören im Browser der ganzen Adresse `lausiklauskn-png.github.io`. Pro und Basic haben denselben Kern
und dieselben Namen. Ohne Trennung hätte Pro in den Dokumenten von Basic gearbeitet.

- Jeder Name in der Web-Version beginnt mit `wpp-web:`. Listen zeigen nur Eigenes. Auch „alles löschen“ trifft nur Eigenes.
- Lässt sich das in einem Browser nicht herstellen, startet die App nicht und sagt es.
- Nicht umbenannt: der Kanal des Mycels (`BroadcastChannel`). Dort gelten Nachrichten einer Knoten-Kennung, und die ist eine eigene.
- **Offen in Basic:** Dessen ⟳ löscht die Vorräte und Service Worker ALLER Apps der Adresse (`app.js`, `btnNeu`). Dokumente trifft das nicht. Pro richtet
  sich beim nächsten Start mit Netz wieder ein, muss benutzte Modelle aber neu laden. Der Fix gehört in den Kern.

## Laden, offline, Update

- Beim ersten Start rund 9 MB, jedes Stück geprüft. Danach startet die App ohne Netz.
- Texterkennung, große Schriften, Demo-Dokumente und Handbuch (zusammen rund 62 MB) kommen erst beim ersten Gebrauch, geprüft mit SHA-256. **Wer etwas davon
  noch nie benutzt hat, braucht dafür einmal Netz.**
- Neue Fassung: Das Fähnchen „Update X.Y.Z“ erscheint. Ein Tipp lädt erst alles Geänderte und schaltet dann um. Klappt das nicht, läuft die alte Fassung
  weiter. Dokument, Eingaben und geladene Modelle bleiben, offene Fenster ziehen mit.

## Was im Web anders ist

| Stelle | Web-Version |
| --- | --- |
| Tresor & Ablage | heißt „Speicher“: Die Dokumente liegen im Browser, unverschlüsselt. Wer die Browserdaten löscht, löscht sie mit. |
| Meine Angaben | verschlüsselt, aber der Schlüssel liegt im selben Browser daneben. Wer den Browser öffnen kann, kann sie lesen; technisch auch jede andere App derselben Adresse. So steht es hinter ⓘ. Nicht in der Sicherung. |
| Schlüssel des Copiloten | nur im Arbeitsspeicher, nach Schließen oder Neuladen weg |
| Schlüssel der KI-Felderkennung | unverschlüsselt im Speicher des Browsers (so ist der Kern, und so sagt er es) |
| Sicherung | die des Kerns. Die Sicherung der App (`.wfps`) lässt sich im Web nicht einlesen. |
| Spracherkennung | „Browser“ statt „Google“: Chrome schickt den Ton an Google, Safari an Apple. „Android“ entfällt. |
| Texterkennung „Genau“ | rechnet mit einem Kern, weil GitHub Pages die nötigen Kopfzeilen nicht schickt. Ab Werk „Schnell“. |
| Teilen aus anderen Apps | geht, sobald die Web-Version installiert ist |

## Proben

`npm run test:web-version` (A–H, echter Basic-Kern und eine erfundene Nachbar-App auf derselben Adresse) und `npm run test:web-version-gegenprobe`
(26 Sabotagen), beide als CI-Jobs.

Bestehende Proben am Web-Bau (`WWW=www-pwa`): Markieren und „Stapel prüfen“ laufen unverändert. Andere stellen Voreinstellungen ohne Vorsatz in den
Speicher, bevor die Seite startet; die sieht die Web-Version zu Recht nicht. Mit übersetzten Voreinstellungen sind auch „OCR“, „Seiten gerade“ und der
Datenbank-Schutz grün, außer dem Fall „Tresor gesperrt“: Er greift vor dem Start in Sperren ein, und einen Tresor gibt es im Web nicht.

**Nicht geprüft:** die echte Adresse auf GitHub, ein echtes Handy oder Tablet, Safari/iPhone und Firefox (gemessen nur in Chromium), Whisper im Web.
Datenschutzerklärung (`impressum.html`): Sie stammt aus dem Kern und nennt Copilot und Whisper nicht ausdrücklich. Das muss Klaus entscheiden.
