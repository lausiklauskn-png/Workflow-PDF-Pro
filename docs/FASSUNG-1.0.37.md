# Workflow PDF Pro 1.0.37 (Build 38): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.19.

- **Stapel prüfen und nicht Gesichertes:** Mit eingerichtetem Tresor liegen offene Stapel und Eingaben, die noch auf den Tresor warten, nur noch verschlüsselt im Speicher der App. Ein verlorener Geräteschlüssel kostet nie die einzige Kopie (`docs/STAPEL-PRUEFEN.md`, `docs/TRESORORDNER.md`).
- **Sperren:** Vor dem Sperren wird auch frisch Getipptes gespeichert. Klappt das nicht, sagt die App es, und die Eingabe ist beim nächsten Start wieder da.
- **Schlüssel gerade nicht zu holen:** Antwortet der Schlüsselspeicher des Geräts nicht, gilt nichts als verloren. Die App sagt es und versucht es weiter.
- **Ablage wechseln:** geht erst, wenn kein Stapel mehr offen ist und nichts vom letzten Mal mehr wartet. Die Meldung sagt, was noch fehlt.
- **Sprachmodell für die Suche nach Bedeutung:** Ist die Ablage „KI-Modelle“ gerade nicht erreichbar, sagt die App genau das und lädt nichts neu. Kommt die Karte zurück, geht es weiter (`docs/SUCHE-BEDEUTUNG.md`).
- **Arbeitsstände aus fremden Dateien** werden ganz geprüft, auch der Text in Feldern und Namen.
- **Beschädigte Dokumente** nehmen nicht mehr die ganze Bibliothek mit. Sie stehen mit Namen über den Karten: „Reparieren“, „PDF sichern“, „Löschen“. Sicherung, Tresor-Verzeichnis und Umzug nehmen sie weiter mit (`docs/SICHERUNG-UND-HINTERGRUND.md`, letzter Abschnitt).
- **Gemeinsamer Pro-Tresor:** Endete eine App mitten im Schreiben des Inhaltsverzeichnisses, blieb das Fach für alle Pro-Apps unlesbar. Jetzt gilt der Stand davor, ein Hinweis nennt App und Ordner, und Dateien ohne Eintrag lassen sich suchen. Dazu geht das Weitergeben mit vielen Dateien schneller (`docs/TRESORORDNER.md`).

## Grenzen
- Der Suchindex (Namen, Vorschaubilder, Feldwerte, Seitentext) liegt weiter lesbar im Speicher der App, auch mit Tresor. Das steht so hinter dem ⓘ bei „Tresor & Ablage“.
- Ein gewählter Scan kommt beim Anlegen des Stapels zuerst in den Tresor. Bei 100 Seiten (37 MB) dauerte das am Rechner 5 statt unter 1 Sekunde, auf ein Viertel gedrosselt etwa 10. Der Arbeitsspeicher steigt dabei um rund 60 MB.
- Geht der Tresor selbst verloren (Karte defekt), ist auch ein offener Stapel weg. Stürzt die App ab und fehlt zugleich der Geräteschlüssel, fehlen höchstens die Angaben der letzten Minute. Beides steht hinter dem ⓘ.
- Gibt das Gerät den Schlüssel dauerhaft nicht heraus und wartet noch etwas vom letzten Mal, lässt sich die Ablage so lange nicht wechseln.
- Sehr selten kann eine wartende Änderung verloren gehen: Scheitert das Schreiben in den Tresor, wird danach gesperrt und entsperrt, gibt das Gerät genau dann den Schlüssel nicht heraus, öffnet jemand ohne die wartenden Eingaben und ändert dasselbe Dokument, ersetzt die neue Änderung die wartende. Vorgemerkt für 1.0.38.
- Nach einem Zurück auf eine ältere Fassung sieht diese offene Stapel und wartende Eingaben nicht; mit 1.0.37 sind sie wieder da.
- Bilder in Feldern eines Arbeitsstands werden nicht geprüft, der Bericht nennt ihre Zahl.
- Die Grenzen aus `docs/FASSUNG-1.0.36.md` gelten weiter.
- Auf keinem echten Gerät geprüft.
