# Workflow PDF Pro 1.0.32 (Build 33): Inhalt und Grenzen

Schmale Fassung, keine neuen Funktionen. Kern Workflow PDF Basic 1.2.6.

## Inhalt
- **PDF ohne Reste** (`native/pro-pdf-rein.js`, Fassung 7): Beim Löschen von Seiten gehen auch deren Inhalte aus der Datei. Lässt sich etwas nicht
  sicher entfernen, bleibt es stehen, und die App sagt es vor dem Teilen, Herunterladen und Sichern. Ein unverändertes Original bleibt Byte für Byte.
- **Markieren:** kein Strich geht beim schnellen Weiterarbeiten, Dokumentwechsel oder Beenden verloren.
- **KI-Maske:** besondere Bindestriche, Tabellen mit Kopfzeile, sehr kurze Vornamen, verbogene Platzhalter, Dateinamen; Straßen ohne Postleitzahl daneben („Karl-Marx-Straße 5“, „Lange Straße 4“, „Straße des 17. Juni 5“); sehr lange Bindestrich-Ketten halten die App nicht mehr an.
- **Handy-Tasten:** Die App hält Abstand zu Tasten, Statusleiste, Aussparung und Tastatur (`FensterRaender.java`, für alle Pro-Apps gedacht).

## Bekannte Grenzen
- Schon geteilte PDFs und alte Sicherungen werden nicht geändert.
- PDFs mit einem gemeinsamen Bilderverzeichnis für alle Seiten: Bilder gelöschter Seiten bleiben, die App warnt.
- Handy quer mit offener Tastatur: Die Unterleiste verdeckt das Feld zum Teil (1.0.33).
- Android 15 mit dunklem System: Die drei Tasten sind im Emulator nur blass zu sehen.
- Maske: Tabellen in PDF-Seiten, deren Spalten nur durch Abstand getrennt sind, bleiben ohne eigene Angaben zum Teil lesbar (1.0.33).
- Maske: Nummern mit Klammern („+49 (0) 4321 …“, „(04321) …“) bleiben lesbar, wenn kein „Tel.“ davor steht, auch wenn sie in „Meine Angaben“ stehen. Mit „Tel.“ davor oder ohne Klammern werden sie verdeckt (behoben in 1.0.33).
- Maske: Steht in „Meine Angaben“ ein Wert von mehr als etwa 5000 bis 10000 Zeichen (je nach Zeichen), bricht der Copilot den Auftrag ab. Es geht dabei nichts hinaus; die Fehlermeldung auf dem Gerät enthält den Wert (behoben in 1.0.33).
- Gemessen im Browser und Emulator, nicht am Gerät und nicht in Samsung DeX.
