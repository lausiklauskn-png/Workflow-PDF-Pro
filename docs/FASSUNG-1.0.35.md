# Workflow PDF Pro 1.0.35 (Build 36): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.17, unverändert. Nur eine Korrektur, keine neuen Funktionen.

- **KI-Maske:** Eine Nummer mit Beschriftung (Steuer-ID, Steuernummer, IBAN, Kundennummer, Telefon …) geht auch dann verdeckt hinaus, wenn in der Zeile davor zwei
  Beschriftungen stehen („Vermieterin Mieterin“). Bis 1.0.34 blieb sie dort lesbar.
- **Web-Version:** Datenschutztext zum Diktat berichtigt.

## Grenzen
- Name unter zwei Beschriftungen mit nur einem Leerzeichen dazwischen („Käufer Verkäufer“, darunter ein Name) kann lesbar bleiben, wie in 1.0.34.
- Die Grenzen aus `docs/FASSUNG-1.0.34.md` gelten weiter, außer der Lücke mit der Steuer-ID.
- Auf keinem echten Gerät geprüft.
