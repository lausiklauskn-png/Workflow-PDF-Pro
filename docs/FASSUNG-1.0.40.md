# Workflow PDF Pro 1.0.40 (Build 41): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.24 (9cbbf2d): Lässt sich eine Seite nicht zeichnen, wird es höchstens dreimal versucht, und ein Satz auf der Seite sagt es; an der Speichergrenze wird nicht mehr ständig neu gezeichnet.

- **Suche nach Bedeutung als Lämpchen im Suchfeld:** kein Kasten und keine Zeile mehr. Der erste Tipp prüft, ob es auf dem Gerät geht, und fragt einmal mit der Größe (135 MB). Liegt das Sprachmodell schon auf dem Gerät, geht sie von selbst an (`docs/SUCHE-BEDEUTUNG.md`).
- **Sichern über die Diskette:** Die gelbe Hinweiszeile entfällt. Die Diskette steht im Aufklappfeld vorn und wird rot, wenn eine Sicherung empfohlen ist; dann trägt auch der Aufklapp-Knopf einen roten Punkt. Der Ort bleibt frei wählbar (`docs/SICHERUNG-UND-HINTERGRUND.md`).
- **Fehler behoben (bis 1.0.39): „Die letzte Sicherung ist 19 Tage alt“, obwohl gerade gesichert wurde.** Endete die App kurz nach dem Sichern, etwa durch eine Aktualisierung, ging das gemerkte Datum verloren. Die Sicherung selbst war davon nicht betroffen.
- **Copilot-Maske:** Namen in Listen, Tabellen und Formularen werden mit jedem Trennzeichen verdeckt („ – “, „ / “, „ · “, Komma, Leerzeichen …), auch nummeriert, zitiert oder nur mit einem Titel darüber; bis 1.0.39 blieben viele lesbar (`docs/COPILOT.md`, letzter Abschnitt).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.39.md` gelten weiter.
- Ein Datum, das vor 1.0.40 verloren ging, kommt nicht zurück; nach der nächsten Sicherung stimmt es.
- Der graue Punkt am Aufklapp-Knopf heißt „hier steht noch mehr“, der rote „Sicherung empfohlen“.
- Copilot-Maske: Eine einzelne Zeile „Nachname – Testfeld“ ohne zweite Angabe daneben bleibt lesbar.
- Auf keinem echten Gerät geprüft.
