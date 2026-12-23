# Aufgehobene Fassungen (native/native-aufheben.js, 23.12.2026)

Neben der Datei eines Dokuments können im Fach „files“ bis zu drei weitere ganze Dateien liegen.

| Eintrag | Entsteht | Wofür | Geht weg |
|---|---|---|---|
| `‹id›~vorOcr` | vor der ersten Textschicht eines Scans | „Weitergeben“ ohne durchsuchbaren Text; gilt nur, solange die Datei seither unverändert ist (`wppOcr.nachSha`) | **von selbst, wenn sie überholt ist** (unten); beim Löschen einer Seite oder einer Anmerkung |
| `‹id›~vorText` | beim ersten „Text ändern“ | „Original zurück“ | **nie von selbst**; mit „Original zurück“, Rückgängig des ersten Schritts, Seiten ordnen; in den Einstellungen auf Tipp |
| `‹id›~original` | Foto oder Datei aus dem Eingang | Prüfung, Urfassung | nach der Prüfung (Kern; ab 1.2.17: Fotos immer, PDFs aus dem Eingang nur, wenn die Datei noch gleich ist, Arbeitsstände nie); was bleibt, in den Einstellungen auf Tipp |

Alle drei gehen mit, wenn das Dokument gelöscht wird.

## Überholte `~vorOcr` räumt die App selbst auf
Nach dem Schließen des Dokuments, in seiner Dateifolge (`WPPDateiFolge`), nur wenn alles zutrifft:
- das Dokument ist nicht offen, und in dieser Sitzung wurde seine Datei nicht geändert („Rückgängig“ lebt nur im Speicher und stellte sie Byte für Byte her). Sonst steht die Kennung im Merkzettel `wpp_aufraeumen_v1`, aufgeräumt wird nach dem nächsten Start;
- die Datei passt nicht mehr zu `nachSha`, und es gibt kein `~vorText`;
- die Datei selbst lässt sich öffnen, jede Seite, und die Seitenzahl stimmt;
- keine Hintergrundaufgabe läuft (Sicherung, Zurückholen, Stapel).

Direkt vor dem Löschen wird noch einmal geprüft, auch der Abdruck der Datei. Dokumente aus früheren Versionen sind dran, wenn sie das nächste Mal geöffnet und geschlossen werden; die Bibliothek wird nicht durchgekämmt.

## Einstellungen → Tresor & Ablage
„Aufgehobene Originale: n · x MB“ und „Reste ohne Dokument: n · x MB“, je mit „Entfernen …“ und einer Rückfrage (Originale einzeln oder alle; Dateien aus dem Eingang tragen „· Eingang“, ein ungeprüftes Foto zählt nicht). Ohne Fund keine Zeile. Ein Rest ist eine aufgehobene Fassung, zu der es weder ein Dokument noch eine Datei gibt und deren Kennung keine angefangene Übernahme hält; beim Entfernen wird neu gezählt, während einer Hintergrundaufgabe gar nichts entfernt.

Wird ein Original entfernt und der Text danach wieder geändert, hebt die App den Stand direkt davor als neues Original auf.

Grenzen: Eine Datei ohne Dokument (`‹id›` selbst) zählt nicht als Rest. Ältere Sicherungen enthalten die Fassungen weiter. Nicht am Gerät gemessen.

Proben `npm run test:aufheben`, Gegenprobe `npm run test:aufheben-gegenprobe`.
