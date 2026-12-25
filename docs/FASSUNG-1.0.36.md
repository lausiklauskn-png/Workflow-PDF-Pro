# Workflow PDF Pro 1.0.36 (Build 37): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.18. Beschreibung der Suche: `docs/SUCHE-BEDEUTUNG.md`.

- **Suche:** „ich suche meine Krankschreibungen“ zeigt die Arbeitsunfähigkeitsbescheinigung oben, auch wenn ein anderes Dokument das Wort trägt.
- **Suche nach Bedeutung:** läuft nach jeder Wortsuche und ergänzt sie. Sie bleibt an, auch nach dem Neuladen. Ist sie aus, steht bei jeder neuen Suche ein Angebot unter den Treffern.
- **Einordnen:** neue und geänderte Dokumente von selbst, ohne Balken und Frage; es wartet, solange die App etwas anderes rechnet oder bedient wird.
- **Speicherkarte abgezogen:** Lag das Modell dort, holt die App es nicht mehr ungefragt neu aus dem Netz.
- **TÜV-Bericht:** „HU / AU“ heißt dort Abgasuntersuchung und erscheint nicht mehr bei „Krankschreibung“.
- **Viele Dokumente:** Bibliothek und Suche bleiben mit 500 Dokumenten bedienbar (am Rechner kein Hänger über 0,1 Sekunden, vorher bis 0,4).
- **Suchtreffer am Tablet:** „⋯“ und ⚠ liegen nicht mehr auf dem Fundtext.

## Grenzen
- Für ein einzelnes Wort braucht die Suche die Liste der Alltagswörter; sie kennt nur Deutsch. Ganze Fragen gehen auch allein nach Bedeutung.
- Auf einem sehr langsamen Gerät kann die erste Suche in 500 Dokumenten bis etwa 0,4 Sekunden stocken.
- Beim ersten Einschalten werden alle Dokumente eingeordnet, das kann bei vielen Seiten lange dauern.
- Die Grenzen aus `docs/FASSUNG-1.0.35.md` gelten weiter.
- Auf keinem echten Gerät geprüft.
