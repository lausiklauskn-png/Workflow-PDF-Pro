# Plan: offene Arbeiten aller Pro-Apps (Stand 26.12.2026)

Zweck: Bricht eine Sitzung ab, steht hier alles, was noch gebaut werden soll. Eine neue Sitzung liest zuerst diese Datei,
dann `CLAUDE.md` und `AGENTS.md` des jeweiligen Repos. Regeln: je App EINE Fassung je Runde. Klaus hat am 26.12.2026 die Fassungen
aus diesem Plan vorab freigegeben, sobald sie geprüft sind (nicht: Unwiderrufliches wie Löschen von Daten). Jede Fassung vorher unabhängig gegenprüfen, Umlagerungen von Daten nie ohne Probe mit Abbruch mittendrin.

## 0. Runde vom 26.12.2026

- [x] Workflow PDF Pro 1.0.36: veröffentlicht 26.12.2026 aus 036c3c5a (Android + Windows), Nachweis `docs/VEROEFFENTLICHUNG-1.0.36.json`; Web-Version angestoßen
- [x] Familienbüro Pro 0.1.20: veröffentlicht 26.12.2026 aus a6739e06 (Android + Windows, SHA-256 geprüft), Nachweis PR #71
- [x] BookLedgerPro 0.1.35: veröffentlicht 26.12.2026 aus 8c886677 (Android + Windows), Nachweis PR #534; BookLedger Basic nachgezogen (#68)

Fertig als Entwurf: Rezeptbuch #606 und Mixarium #374 (Sitzung MR+MX; Lighthouse Mixarium und Kern-Pin fehlen),
Workflow Calculate #37 (danach mit `tools/apps-nachziehen.mjs` nach BookLedgerPro).

Veröffentlicht am 25./26.12.: Familienakte 2.28.144, Privatakte 0.9.70, Private Brain Pro 1.0.81, Datei-Organizer 0.4.62.

## Fortschritt

26.12.2026: Klaus gibt den Start der Umsetzung frei (Bauen und, nach bestandener Prüfung, Veröffentlichen). Beauftragt:
HS-NEU Abschnitt 1, danach Abschnitt 4 seiner Apps · B6 PR #154 · K1 Kern 1.2.19 · Sitzung „Suche“ Klartext im Zwischenspeicher
von Workflow PDF Pro, danach Bedeutungsmodell über Updates. Abgehakt wird erst, was mit Probe und PR belegt ist.

Gebaut, noch nicht geprüft: Privatakte Organizer-Klon 0.4.62 (PR #289, 261c22ce) · Privatakte „Backup einlesen“ nimmt die jüngste vollständige Sicherung (PR #289, 251d99d0) · Familienakte 2.28.145 Organizer-Klon f9a1c639 (PR #486, fa13a209).

## 1. Zuerst: Schutz vor Datenverlust

- [ ] Familienakte und Privatakte: Organizer-Klon auf Datei-Organizer f9a1c639 (nach hartem Ende direkt nach dem Trennen fehlen sonst Briefe in der Liste)
- [ ] Familienakte: sicherer Umzug in den gemeinsamen Tresor `Family_Projekt_de` (kopieren, nachlesen, erst dann umstellen; in 2.28.144 bewusst ausgelassen)
- [ ] „Backup einlesen“ nimmt die jüngste vollständige Sicherung
- [ ] Familienakte: Sicherung läuft bei dunklem Bildschirm weiter (Baustein `de.familyprojekt.hintergrund`, Quelle Private Brain Pro)
- [ ] Doppelte Unterlagen am Inhalt finden: nebeneinander ansehen, behalten oder zusammenlegen, Rückgängig, nie von selbst löschen
- [ ] Workflow PDF Pro: Zwischenspeicher `WPPStapel1` und Notstand im `localStorage` auf Klartext prüfen
- [ ] Workflow PDF Pro 1.0.38 (Zweig `claude/wpp-138-reste`, Inhalt `docs/FASSUNG-1.0.38.md`): Zwischenplatz ersetzt nie einen ungelesenen Eintrag, auch nicht aus derselben Sitzung · Doppeltipp zoomt genau einmal · Android-Fenster nehmen den ersten Tipp an · Kern 1.2.20 (Bedeutungssuche mit Wächter folgt mit 1.2.21)

## 2. Tresor-Paket (Quelle dieses Repo, alle Apps ziehen nach)

- [ ] PR #154: Ordnerlisten je Vorgang merken; vorher Schutz bei verschobenen Ordnern und zwei weitere Proben, dann unabhängige Prüfung, 20 Pins
  - Stand 26.12.: gebaut (9d49f133), CI und unabhängige Prüfung offen
- [ ] **VORRANG (Klaus, 26.12.):** Endet eine App hart beim Schreiben des Inhaltsverzeichnisses, bleibt ein halber Stand liegen und das Fach meldet dauerhaft „beschädigt“
  (Briefe und ältere Stände sind noch da). Eigener PR nach #154: erst unter Zwischennamen schreiben, dann umbenennen; vorhandene halbe Stände mit Meldung heilen
- [ ] Sammel-Senden und Sammel-Quittieren mit einem Verzeichnis-Stand, Verhalten bei Abbruch
- [ ] Quittung um „war schon da“ (`schonDa`) erweitern, damit der Datei-Organizer 0.4.62 den Brief bis zur Bestätigung behält

## 3. Suche und Sprachmodelle

- [x] Alltagswörter in Private Brain Pro (laut HS-NEU in 1.0.81, Stand 256028d); offen: Nachzug der Liste auf Familienakte 2.28.144
- [ ] Bedeutungsmodell bleibt über Updates: nicht nur im räumbaren Speicher der WebView; „nicht erreichbar“ ist nicht „fehlt“ (Workflow PDF Pro, BookLedgerPro)
- [ ] Vorhandene Modell-Ablage erkennen, nur eine benutzen (heute können zwei nebeneinander liegen)
- [ ] Rechentempo der Bedeutungssuche am Tablet messen (zuletzt 17 bis 20 Abschnitte je Minute)

## 4. Je App

**Familienakte:** Vorgangsliste nach großer Übernahme aufräumen (Archiv-Angebot) · Titel mit „ · “ und Tabellenkopf-Wörtern zum Neubilden anbieten ·
Kalender ✓ und Zurückholen · Größe der APK auf doppelte Dateien prüfen · Text und Steckbrief bei Übergaben mitgeben.
**Privatakte:** Filter der Bank-Mitteilungen weiter schärfen · Filme erst beim Antippen laden? (Entscheidung Klaus, rund 60 MB weniger) ·
Workflow-PDF-Teil und Private-Brain-Teil auf den neuesten Stand.
Start der Web-Fassung (PageSpeed mobil 26.12.: Leistung 54, Barrierefreiheit 96, Best Practices 100, SEO 63): Startseite springt beim Aufbau (Layout-Verschiebung 0,77, fast ganz `main#main`; Ziel unter 0,1, Platz vorab freihalten) · `tresor.js` (641 KiB) teilen und nachladen · Kalender-Rahmen der Glocke (rund 250 KiB) erst nach dem ersten Bild laden · Logo in passender Größe · `sprache.js` wird zweimal geladen (einmal mit, einmal ohne `?v=`), nur einmal laden und prüfen, ob zwei Fassungen nebeneinander laufen · JavaScript verkleinern (rund 50 KiB) · Cache-Dauer ist von GitHub Pages fest vorgegeben.
**Datei-Organizer:** Maske bei zwei Namensspalten und bei „Direkt mit Claude“ · Hinweis „setzt bei Seite N fort“ nur kurz zeigen.
**Private Brain Pro:** Personen mit mehreren Schreibweisen.
**Workflow PDF Pro:** Kern 1.2.19 (übernommene fremde Teile und Feldinhalte aus Arbeitsständen prüfen) · neues Design der Kern-Fenster, dann Handbuch ·
Tempo der Maske bei sehr langen Texten · Vorschlag des Copiloten beim Dokumentwechsel nicht verlieren · PDF ohne Reste Fassung 10 ·
Teilen aus dem Kern mit Modus und Unterschriftsfeld im ausfüllbaren PDF.
**Familienbüro, BookLedgerPro:** Personen mit mehreren Schreibweisen · mit 600 Einträgen messen.
**Alle:** gleiches Arbeitszeichen, wenn etwas länger als 0,3 s rechnet; Mitteilung und Restzeit bei langen Läufen.
**Portemonnaie (Privatakte):** Abgleich über den Server, Rezepte/Einkaufsliste, Kontoauszug aus Bildschirmfoto: je Entscheidung Klaus.

## 4b. Server-Sitzung (Montag 28.12.2026, mit Klaus; vorher kein Bau)

Wunsch von Klaus, drei getrennte Dinge auf seinem eigenen Server:

- [ ] Rezepte gemeinsam: Freunde bekommen einen Zugang und nutzen eine gemeinsame Rezept-Bibliothek (Rezeptbuch, Sitzung MR+MX)
  - Entschieden von Klaus (26.12.2026): Jeder hat sein eigenes Rezeptbuch auf dem Server. Eingestellte Rezepte bleiben für andere unverändert
    (nur der Eigentümer ändert oder löscht). Freunde übernehmen ein Rezept als eigene Kopie, ändern sie und stellen sie unter neuem Namen ein;
    daraus entsteht ihr eigenes Rezeptbuch.
  - Das eigene Rezeptbuch lässt sich auf jedem anderen Gerät holen, auch bei leerer Neuinstallation. Folge: Rezeptbücher bleiben dauerhaft
    auf dem Server, die 7 Tage gelten nur für durchlaufende Abgleich-Daten.
  - Vorschlag: Kopie nennt die Herkunft („nach einem Rezept von …“); ein leeres Gerät darf das Buch auf dem Server nie leeren.
- [ ] Eigene Geräte abgleichen: Handy und Tablet über den Server auf demselben Stand halten (getrennt von den Rezepten)
- [ ] Freunde gleichen ihre eigenen Geräte ab: über Klaus' Server oder über einen eigenen (Adresse einstellbar)
- [ ] Aufbewahrung auf dem Server: 7 Tage (Klaus' Entscheidung), am Server einstellen

Grundsätze zur Entscheidung vorgelegt: Daten vor dem Senden auf dem Gerät verschlüsseln, der Server kann nichts lesen · je Freund ein eigener,
einzeln sperrbarer Zugang, PIN nur zusätzlich, Sperre nach Fehlversuchen · keine privaten Akten im gemeinsamen Rezeptbereich · Regel, wenn zwei Geräte
dasselbe ändern: nichts still überschreiben · der Abgleich ersetzt keine Sicherung.
Reihenfolge-Vorschlag: Bestandsaufnahme (was gibt es schon, Kern Modul 23 und Server), Rezepte, eigene Geräte, dann Freunde.

## 5. Klaus testet am Gerät

- [ ] Familienakte: wiedererkannte Briefe oben im Eingang ansehen, Suche „ich suche meine Krankschreibungen“
- [ ] Private Brain: restliche Briefe holen, Titel an allen Stellen
- [ ] Privatakte: gleich große Bereiche, Sicherungsanzeige, neuer Notfallschlüssel
- [ ] Handy: Familienakte neu einrichten, mit Testaufzeichnung

## 6. Zuständig

HS-WPP: Workflow PDF, Tresor-Paket, BookLedger, Familienbüro. HS-NEU: Familienakte, Privatakte, Private Brain Pro, Datei-Organizer.
HS-GELD: Portemonnaie. MR+MX: Rezeptbuch, Mixarium. K1: Kern. B6: PR #154.
