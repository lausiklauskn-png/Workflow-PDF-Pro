# Workflow PDF Pro 1.0.40 (Build 41): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.26 (d79a711e): Alle Fenster des Kerns haben das neue Aussehen, Titel und ✕ bleiben oben stehen, die Knöpfe unten; wo etwas gelöscht oder verworfen wird, steht der Fokus auf „Abbrechen“. Aus 1.2.25, mit den Netz-Modulen aus Sage 13f6fa28: Das Sprachmodell wird nirgends mehr ohne Ja geladen, auch nicht aus dem Netz-Fenster oder dem Siegel. Aus 1.2.24: Lässt sich eine Seite nicht zeichnen, wird es höchstens dreimal versucht, und ein Satz auf der Seite sagt es; an der Speichergrenze wird nicht mehr ständig neu gezeichnet.

1.0.39 wurde nicht ausgegeben; ihr Inhalt (`docs/FASSUNG-1.0.39.md`) steckt in dieser Fassung.

- **Suche nach Bedeutung als Lämpchen im Suchfeld:** kein Kasten und keine Zeile mehr. Der erste Tipp prüft, ob es auf dem Gerät geht, und fragt einmal mit der Größe (135 MB). Liegt das Sprachmodell schon auf dem Gerät, geht sie von selbst an (`docs/SUCHE-BEDEUTUNG.md`).
- **Sichern über die Diskette:** Die gelbe Hinweiszeile entfällt. Die Diskette steht im Aufklappfeld vorn und wird rot, wenn eine Sicherung empfohlen ist; dann trägt auch der Aufklapp-Knopf einen roten Punkt. Der Ort bleibt frei wählbar (`docs/SICHERUNG-UND-HINTERGRUND.md`).
- **Fehler behoben (bis 1.0.39): „Die letzte Sicherung ist 19 Tage alt“, obwohl gerade gesichert wurde.** Endete die App kurz nach dem Sichern, etwa durch eine Aktualisierung, ging das gemerkte Datum verloren. Die Sicherung selbst war davon nicht betroffen.
- **Copilot-Maske:** Namen in Listen, Tabellen und Formularen werden mit jedem Trennzeichen verdeckt („ – “, „ / “, „ · “, Komma, Leerzeichen …), auch nummeriert, zitiert oder nur mit einem Titel darüber; bis 1.0.39 blieben viele lesbar (`docs/COPILOT.md`, letzter Abschnitt).
- **✦ liegt nicht mehr auf dem Text:** Solange ein Fenster wie „PDF ausgeben“ oder „Prüfbericht“ offen ist, ist der runde Knopf weg, danach steht er wieder an seinem Platz. Ein offenes Gespräch bleibt.

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.39.md` gelten weiter.
- Ein Datum, das vor 1.0.40 verloren ging, kommt nicht zurück; nach der nächsten Sicherung stimmt es.
- Der graue Punkt am Aufklapp-Knopf heißt „hier steht noch mehr“, der rote „Sicherung empfohlen“.
- Copilot-Maske: Eine einzelne Zeile „Nachname – Testfeld“ ohne zweite Angabe daneben bleibt lesbar.
- Listen im Copilot: Fehlen in einer Tabelle Zellen oder Trennzeichen, bleibt manchmal ein Name lesbar; ein Name aus einem gewöhnlichen Wort („Ende“, „Grund“) am ehesten (Messwerte in `docs/COPILOT.md`).
- Am Handy verdeckt die Kurzmeldung oben für einen Moment den Titel eines hohen Fensters; Tipps gehen durch sie hindurch, nur ein Knopf in der Meldung („Felder erkennen“) liegt bei großer Schrift einige Sekunden über ⓘ und ✕.
- ✦ ragt bei 740 × 360 und 130 % Schrift über den Rand des Siegel-Fensters.
- Auf keinem echten Gerät geprüft.
