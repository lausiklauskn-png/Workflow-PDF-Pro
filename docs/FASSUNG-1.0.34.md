# Workflow PDF Pro 1.0.34 (Build 35): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.17.

## Neu
- **KI-Maske:** groß geschriebene Namen und Anschriften ohne Beschriftung gehen verdeckt hinaus; Rückweg über mehrere Nachrichten Zeichen für Zeichen geprüft.
- **Copilot:** Ein fertiger Vorschlag bleibt stehen, wenn man danach das Dokument wechselt; keine neue Anfrage.
- **Markieren:** einzelne Farben ein- und ausblenden, Verbesserungen der Leiste.
- **Aufgehobene Originale:** Einstellungen → Tresor & Ablage zeigt aufgehobene Originale und Reste mit Größe; Entfernen nur nach Rückfrage (`docs/AUFGEHOBENE-FASSUNGEN.md`).
- **Ein Fenster je Ablage:** ein zweites Fenster wartet mit Hinweis.
- **„Auf dem Gerät“** wechselt beim Diktat nie von selbst zu Google.
- **„Im Netz antworten“** schweigt bei gesperrter Ablage.
- **Geteilte PDFs** liegen höchstens einen Tag im Zwischenspeicher der App.
- **Prüfung:** Nach dem Anhängen von Seiten gilt ein Dokument wieder als „noch nicht geprüft“; Arbeitsstände werden an der PDF darin geprüft.
- **Rechtliches:** Haftungsausschluss in den Einstellungen, keine Fußzeile.
- **Tastatur (Android):** Die Tastatur-Hilfe findet das Feld auch in eingebetteten Seiten der App.

## Grenzen
- Wechselt man das Dokument, BEVOR der Vorschlag des Copiloten da ist, wird er verworfen; die Anfrage ist dann umsonst bezahlt.
- Verdecken dauert bei 100 Seiten rund 3,4 s (vorher 2,3 s, gemessen am Rechner).
- Eine Steuer-ID hinter zwei Beschriftungen in der Zeile davor („Vermieterin Mieterin“) kann für die KI lesbar bleiben (wie in 1.0.33).
- Die Grenzen aus `docs/FASSUNG-1.0.33.md` gelten weiter, soweit oben nicht genannt.
- Auf keinem echten Gerät geprüft.
