# Web-Version (PWA) von Workflow PDF Pro

> **28.12.2026:** Diese Fassung wird durch die Browser-App „Workflow PDF“ (ohne „Pro“) abgelöst: [BROWSER-APP.md](BROWSER-APP.md). Bis zur Weiterleitung bleibt sie stehen, wie sie ist; hier nichts Neues mehr ausliefern.

Bausitzung WPP-B7, 22.12.2026. Adresse: <https://lausiklauskn-png.github.io/Workflow-PDF-Pro/>

**Vorher:** In den Nachweisen stand „PWA über GitHub Pages“. Pages baute aber nur `main` aus dem Wurzelordner, und dort liegt keine Seite.
Die neue Oberfläche kam im Web nie an.

## Einmal umstellen (nur Klaus kann das)

1. <https://github.com/lausiklauskn-png/Workflow-PDF-Pro/settings/pages> öffnen und bei GitHub anmelden.
2. Den Abschnitt **Build and deployment** suchen.
3. Unter **Source** steht „Deploy from a branch“. Darauf tippen und **GitHub Actions** wählen.
4. Fertig. Die Vorlagen darunter („Static HTML“, „Jekyll“) nicht antippen.
5. Der Leitung Bescheid geben. Sie stößt die erste Auslieferung an.

- Danach veröffentlicht ein Merge nichts mehr, nur noch der Ablauf unten.
- Ob die jetzige Seite bis zur ersten Auslieferung stehen bleibt, sagt die GitHub-Doku **nicht** (Quelltext der Doku gelesen, 22.12.2026). Zu verlieren ist
  nichts: Dort steht heute nur die Beschreibung des Repos, keine App. Am besten erst umstellen, wenn die Fassung bereit ist.
- Ohne diese Einstellung bricht der Ablauf mit genau diesem Hinweis ab. Er ist ein eigener Lauf: Die Android-Veröffentlichung bleibt grün (Probe J).

Warum nicht ohne Umstellung: Dann müsste das gebaute Paket (rund 70 MB) auf `main` liegen. Warum kein Zweig `gh-pages`: Laut GitHub-Doku lösen Commits,
die ein Ablauf mit `GITHUB_TOKEN` schreibt, keinen Seitenbau aus.

**Größe:** 71 MB, größte Datei 14,8 MB. GitHub erlaubt 1 GB je Seite und nennt 100 GB Übertragung im Monat als weiche Grenze. Ein erster Besuch lädt rund
9 MB, mit allen Modellen rund 71 MB. Es wächst keine Historie im Repo.

## Ausliefern

`.github/workflows/web-version.yml`, von Hand mit dem Tag oder am Ende von `workflow-pdf-release.yml` (Android-Veröffentlichung), wenn dort `web = ja` gewählt ist.
Vorgabe ist **nein** (28.12.2026): Eine Veröffentlichung für Android und Windows lässt die Web-Version stehen, wie sie ist. Klaus möchte nur eine Browser-App ohne „Pro“ im Namen; bis das entschieden ist, wird sie nicht von selbst mit ausgeliefert.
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
- Das ⟳ von Basic räumt seit Kern 1.2.14 nur Eigenes weg (Probe B). Räumt eine andere App doch einmal alle Vorräte der Adresse, bleiben die Dokumente,
  und Pro füllt sich beim nächsten Start mit Netz wieder; benutzte Modelle lädt es dann neu.

## Laden, offline, Update

- Beim ersten Start rund 9 MB, jedes Stück geprüft. Danach startet die App ohne Netz.
- Texterkennung, große Schriften, Demo-Dokumente und Handbuch (zusammen rund 62 MB) kommen erst beim ersten Gebrauch, geprüft mit SHA-256. **Wer etwas davon
  noch nie benutzt hat, braucht dafür einmal Netz.**
- Neue Fassung: Das Fähnchen „Update X.Y.Z“ erscheint. Ein Tipp lädt erst alles Geänderte und schaltet dann um. Klappt das nicht, läuft die alte Fassung
  weiter. Dokument, Eingaben und geladene Modelle bleiben, offene Fenster ziehen mit.
- Steht die Leitung (es kommt 30 s lang nichts an), bricht der Dienst ab und versucht es noch zweimal; danach sagt die App, dass die neue Fassung sich nicht laden ließ. Vorher stand dort „wird geladen“ ohne Ende, und das Fähnchen tat nichts mehr. Gemessen wird Stille, nicht die Dauer: große Modelle auf langsamer Leitung laden zu Ende (`STILLE` in `native/web/sw-vorlage.js`, Probe X).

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
| Vorlesen | nur Stimmen vom Gerät, wie in Android und Windows. Chrome bietet auch Netz-Stimmen an („Google Deutsch“), die den Text hinausschickten; sie sind ausgeblendet. |
| Teilen aus anderen Apps | geht, sobald die Web-Version installiert ist |

## Proben

`npm run test:web-version` (A–J und V, echter Basic-Kern und eine erfundene Nachbar-App auf derselben Adresse) und `npm run test:web-version-gegenprobe`
(40 Sabotagen), beide als CI-Jobs. V prüft den Datenschutz-Abschnitt gegen den Code, I die App ohne Web-Schalter, J den Anstoß. Einmalig verglichen: 375 Ansichten
(Android, Windows, ohne Brücke; DE/EN/RU/AR) mit und ohne die Web-Zweige in `native/`: gleich bis auf das Vorlesen (Netz-Stimmen fallen überall weg).

Bestehende Proben am Web-Bau (`WWW=www-pwa`): Markieren und „Stapel prüfen“ laufen unverändert. Andere stellen Voreinstellungen ohne Vorsatz in den
Speicher, bevor die Seite startet; die sieht die Web-Version zu Recht nicht. Mit übersetzten Voreinstellungen sind auch „OCR“, „Seiten gerade“ und der
Datenbank-Schutz grün, außer dem Fall „Tresor gesperrt“: Er greift vor dem Start in Sperren ein, und einen Tresor gibt es im Web nicht.

**Nicht geprüft:** die echte Adresse auf GitHub, ein echtes Handy oder Tablet, Safari/iPhone und Firefox (gemessen nur in Chromium), Whisper im Web.
Datenschutz: Der Pro-Abschnitt (`native/web/datenschutz.html`, eingesetzt beim Bau) darf so benutzt werden (Klaus, 23.12.2026); er liest ihn später.
