# Übernahme in die anderen Pro-Apps (HS-WPP, 22.12.2026)

Klaus hat am 22.12.2026 freigegeben, die Änderungen aus Workflow PDF Pro (WPP) in seine anderen Apps zu übertragen, damit er sie dort gleich sieht und testet.
Leitung in den Apps: HS5. Rückfragen zum Muster: HS-WPP. Antwortet niemand in 15 Minuten, entscheidet die Bausitzung selbst.

## Grundsätze
- **Workflow PDF Pro ist die maßgebliche Fassung** (Klaus, 22.12.2026): Die fertige Fassung wird in die anderen Programme eingebaut, spätere Änderungen an ihr werden dort nachgezogen.
- **Texterkennung überall korrigierbar:** in jeder App mit OCR den Text direkt an seiner Stelle ändern, ohne zusätzliches Textfeld. Familienbüro zuerst nachstellen und prüfen. Schriften: vorhandene nutzen, fehlende nur mit freier Lizenz (Lizenztext im Paket, kein Nachladen).
- Übernommen wird **Bedienung und Verhalten**, nicht das Aussehen: jede App behält ihr Design und ihre Farben. Im eingebauten Workflow PDF: Workflow-Maskottchen.
- Gemeinsame Bausteine byte-gleich mit Pin (Quelle, Commit, Prüfsumme), geändert wird nur an der Quelle.
- Original-Dokumente in den Akten bleiben unverändert; Änderungen sind eine neue, verknüpfte Fassung.
- Knöpfe 28 px, Hauptknopf 32, Zeilen 36, nie unter 24 × 24. Erklärungen hinter ⓘ. Kein Dauerbalken.
- Je Übernahme Probe und Gegenprobe, Fotos 360 / 1000 / 2000 px. Nie behaupten, es sei am Gerät geprüft.

## Was wann übernommen werden kann
| Teil | Quelle in WPP | Stand |
|---|---|---|
| Schwebende Werkzeugleiste, schmaler Dokumentkopf | `native-dokument.js/.css` | jetzt (1.0.30, von Klaus gelobt) |
| Markieren, Radieren, Filter, Notizen | `pro-markieren.js/.css` | jetzt; Farben am Wort und Notizzettel mit 1.0.31 |
| Zusammenführen, Seiten ziehen | `pro-zusammen.*`, `pro-ziehen.js` | jetzt |
| Einstellungen als eine Liste mit Zustand | `native-einstellungen.*` | jetzt |
| Demo-Modus mit getrenntem Bestand | `native-demo.js`, `docs/DEMO-MODUS.md` | jetzt |
| Schutz vor Verlust: Schreiben je Angabe, Tresor-Notstand, Tipp-Brücke | `vault-db.js`, `vault-notstand.js`, `vault-gate.js`, `native-ocr.js` (`WPPCursorMerken`) | **zuerst**, geht vor Oberfläche |
| Tresor schneller: verschlüsselter Zwischenplatz, versiegelter Striche-Notstand | `vault-zwischen.js`, `vault-db.js`, `vault-gate.js`, `native-vault.js`; Hülle `zwischenSchluessel`/`zwischenSchluesselWeg` (Java, Rust) | nach Abnahme 1.0.33 |
| Bibliothek: kleine wachsende Kacheln, kleines Sortiermenü, feste Auswahl-Leiste | `native-bibliothek.*` | Aufbau von Klaus bestätigt, Code nach Fertigmeldung B1 |
| Scan-Ansicht in der Leiste, echte 300 dpi | Zweig `claude/wpp-131-scanner` | nach Fertigmeldung B3 |
| Maske: Haken = verdeckt, Ausnahmen, bearbeitbar | `pro-copilot*` | nach Fertigmeldung B4; Bestand in PA/FA nicht verschlechtern |
| Text ändern ohne zusätzliches Textfeld | eigener Baustein (B4) | nach Fertigmeldung; Scan-Teil noch offen |
| Vorlesen über Android, Diktat in mehreren Sprachen | B5 | nach Fertigmeldung |
| Prüfkern ohne Fehlalarm bei senkrechten Nummern | Auslieferung-Pruefer (K1) | nach Fertigmeldung |
| Neueste Android-Fassungen und Klappgeräte | `docs/ANDROID-GERAETE.md` (B6) | nach Fertigmeldung |
| Kern 1.2.6: Arbeit im Hintergrund überschreibt keine Eingaben | Workflow-PDF main 39dc2de | jetzt (Klaus' Ja, 22.12.2026) |

## Eigene Namen für die Datenbanken (Pflicht am selben Ursprung)
Alle Apps auf github.io teilen sich einen Ursprung und damit die Browser-Datenbanken. Wer `native-dokument.js` oder die Tresor-Bausteine übernimmt, setzt
**vor dem Laden aller Skripte** (auch vor `native-demo.js`):

```js
window.WPPSpeicherNamen = { striche: 'FAStricheNotstand1', zwischen: 'FATresorZwischen1', angaben: 'FATresorNotstand1' };
```
Ohne Angabe gelten `WPPStricheNotstand1`, `WPPTresorZwischen1`, `WPPTresorNotstand1` (nur WPP selbst). Den Namen später nicht mehr ändern: was unter dem alten
wartet, fände die App nicht mehr. Probe: `test-tresor-schneller.mjs` Teil W.

## Ab 1.0.37: Notstand der Angaben versiegelt
`WFPVaultNotstand.create(<Kennung>, <Zwischenplatz>)`: ohne zweite Angabe liegt er weiter lesbar da. Wer mit dem Schlüssel des Zwischenplatzes noch anderes versiegelt,
zählt es in `aufraeumen(mehr)` mit; kann er nicht zählen, muss die Zahl größer als 0 sein, sonst wirft die App ihren Schlüssel weg.

## Nicht übernehmen
- Alles, was eine App schon besser löst (Copilot und Spracherkennung in Familienakte und Privatakte sind das Vorbild für WPP, nicht umgekehrt).
- Demo-Modus im Familienbüro (Klaus: nicht nötig). In der Privatakte Umfang erst klären (Portemonnaie).
