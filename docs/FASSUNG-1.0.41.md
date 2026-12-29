# Workflow PDF Pro 1.0.41 (Build 42): Inhalt und Grenzen

Kern unverändert 1.2.26. Nur Behebungen aus der Liste der 1.0.40, nichts Neues.

- **Copilot, Listen mit Doppelpunkt:** Unter „Name: Geburtsdatum“ waren in 1.0.40 Geburtsdaten, unter „Mieter: Kundennummer“ auch Namen und Nummern lesbar. Jetzt verdeckt, ebenso eine zweite Tabelle mit „Nachname, Vorname“ und Tabellen mit leerer Zelle vorn (`docs/COPILOT.md`).
- **Kurzmeldung mit „Rückgängig“:** weicht der Werkzeugleiste aus, steht am Handy bei offenem Fenster unter dessen Kopf statt über ⓘ und ✕ und ist über „Stapel prüfen“ zu treffen (`toastLage` in `native/native-bibliothek.js`, Probe `test:kurzmeldung`).
- **Absturz beim Schließen** während eine lange Aufgabe beginnt, behoben. Lange Aufgaben laufen bei dunklem Bildschirm weiter; der Knopf in der Mitteilung heißt „Anhalten“ (`docs/SICHERUNG-UND-HINTERGRUND.md`, letzter Abschnitt).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.40.md` gelten weiter, außer den hier behobenen.
- **Buchstabe geht beim Drehen selten verloren** (angeschlossene Tastatur, 1 von 20 auf API 31): untersucht, nicht behoben. Am 22./23.12.2026 gemessen (`ProbeTastatur.java`): In 60 von 60 mitgeschriebenen Fällen schrieb die Bildschirmtastatur des Systems nach der Drehung ihren alten Wortstand zurück, die App schrieb dabei nichts; es kommt selten auch in einem leeren Fenster ohne Code der App vor. Ein kleiner Eingriff in der App hilft dagegen nicht.
- Copilot-Maske: Fehlen in einer Liste Zellen, bleibt manchmal eine Angabe lesbar.
- Bei offenem Fenster liegt die Kurzmeldung am Handy einige Sekunden auf der ersten Zeile des Inhalts; Tipps gehen durch sie hindurch, außer auf ihren eigenen Knopf.
- Der Knopf in der Mitteilung ist nur Deutsch und Englisch.
- Auf keinem echten Gerät geprüft.
