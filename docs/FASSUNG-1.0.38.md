# Workflow PDF Pro 1.0.38 (Build 39): Inhalt und Grenzen (nicht veröffentlicht)

- **Wartende Änderung geht nie verloren:** Scheiterte das Schreiben in den Tresor ganz, wurde danach gesperrt und entsperrt, gab das Gerät genau dann den Schlüssel nicht heraus und öffnete jemand ohne die wartenden Eingaben, ersetzte die nächste Änderung am selben Dokument die wartende. Jetzt liegt sie daneben und kommt beim nächsten Start als „… (nicht gesicherter Stand)“ dazu (`native/vault-zwischen.js`: `sitzung` gilt je Öffnen der Ablage). Konnte wenigstens das Journal geschrieben werden, holte schon das den Stand nach.
- **Doppeltipp mit dem Finger zoomt genau einmal:** Ein Finger meldet den Doppeltipp zweimal. War „Felder setzen“ offen, hob das zweite Zoomen das erste immer auf; beim Lesen geschah das nur manchmal, unter Last. Text ändern per Doppeltipp ist davon nicht betroffen.
- **Passwort-, Namens- und Ersatzschlüssel-Fenster (Android):** Ein Tipp auf „Weiter“ im selben Augenblick, in dem das Fenster erschien, schloss es, und die App bekam keine Antwort mehr. Jetzt gilt schon der allererste Tipp. Probe `NativeFensterTippTest` (Emulator).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.37.md` gelten weiter, außer der ersten hier behobenen.
- Auf keinem echten Gerät geprüft.
