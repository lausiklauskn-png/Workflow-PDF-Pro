# Workflow PDF Pro 1.0.35 (Build 36): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.17, unverändert. Nur eine Korrektur, keine neuen Funktionen.

- **KI-Maske:** Eine Nummer mit Beschriftung (Steuer-ID, Steuernummer, IBAN, Kundennummer, Telefon …) geht auch dann verdeckt hinaus, wenn in der Zeile davor zwei
  Beschriftungen stehen („Vermieterin Mieterin“). Bis 1.0.34 blieb sie dort lesbar.
- **KI-Maske:** Namen in den Zeilen unter Vertragsrollen („Käufer Verkäufer“, „Arbeitgeber“, „Pächter“ …) gehen verdeckt hinaus.
- **Web-Version:** Datenschutztext zum Diktat berichtigt.

## Grenzen
- Unter „Käufer“ und ähnlichen Rollen wird manchmal ein Sachwort zu viel verdeckt („Volkswagen Golf“); es kommt richtig zurück.
- Ein Name allein in einer Zeile ohne Hinweis daneben, auch unter „Der Käufer“, kann lesbar bleiben.
- Texte mit mehreren Tausend Zeilen brauchen zum Verdecken mehrere Sekunden (wie in 1.0.34).
- Die Grenzen aus `docs/FASSUNG-1.0.34.md` gelten weiter, außer der Lücke mit der Steuer-ID.
- Auf keinem echten Gerät geprüft.
