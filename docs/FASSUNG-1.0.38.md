# Workflow PDF Pro 1.0.38 (Build 39): Inhalt und Grenzen (nicht veröffentlicht)

Kern Workflow PDF Basic 1.2.20.

- **Wartende Änderung geht nie verloren:** Scheiterte das Schreiben in den Tresor ganz, wurde danach gesperrt und entsperrt, gab das Gerät genau dann den Schlüssel nicht heraus und öffnete jemand ohne die wartenden Eingaben, ersetzte die nächste Änderung am selben Dokument die wartende. Jetzt liegt sie daneben und kommt beim nächsten Start als „… (nicht gesicherter Stand)“ dazu (`native/vault-zwischen.js`: `sitzung` gilt je Öffnen der Ablage). Konnte wenigstens das Journal geschrieben werden, holte schon das den Stand nach.
- **Doppeltipp mit dem Finger zoomt genau einmal:** Ein Finger meldet den Doppeltipp zweimal. War „Felder setzen“ offen, hob das zweite Zoomen das erste immer auf; beim Lesen geschah das nur manchmal, unter Last. Text ändern per Doppeltipp ist davon nicht betroffen.
- **Passwort-, Namens- und Ersatzschlüssel-Fenster (Android):** Ein Tipp auf „Weiter“ im selben Augenblick, in dem das Fenster erschien, schloss es, und die App bekam keine Antwort mehr. Jetzt gilt schon der allererste Tipp. Probe `NativeFensterTippTest` (Emulator).
- **Dokumente ohne Felder oder Seitenangaben** gelten nicht mehr als beschädigt. Sie stehen normal in der Bibliothek; die Seitenangaben kommen einmal aus der PDF. Angaben zu Briefkopf, Terminen oder Übersetzung in unbekannter Form bleiben am Dokument gespeichert, und die App sagt es beim Einlesen.
- **Haftung:** Neuer Hinweis für private Nutzung und kleine Firmen auf der Seite „Impressum, Datenschutz & Haftung“, auch Englisch, Russisch und Arabisch (Übersetzungen nicht von Muttersprachlern geprüft).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.37.md` gelten weiter, außer der seltenen verlorenen Änderung (siehe oben).
- Auf keinem echten Gerät geprüft.
