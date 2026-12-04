# Abschluss: Ein Arbeitsplatz, zwei Fragen (Workflow PDF Pro, 03./04.12.2026)

Auftrag: Klaus 03.12.2026, Sitzungskette „Ein Arbeitsplatz“ (Privat-Brain-Pro `docs/KETTE_2026-12-03_EIN-ARBEITSPLATZ.md`), Zeile
**Welle A: Workflow-PDF-Pro → danach BookLedgerPro**. Keine Version erhöht, nichts veröffentlicht.

## Umgesetzt

1. **Wo arbeitest du?** Fester Name `Family_Projekt_de` beim Anlegen des Pro-Tresors (keine Namensfrage mehr, nur bei belegtem Namen).
   Ablage außerhalb des Tresors → ruhiger Hinweis + „In den Tresor umziehen …“ (`WorkflowVault.tresorUmziehen`, ohne Ordnerwahl;
   kopieren, nachlesen, erst dann umstellen über die vorhandene Übernahme; alter Ordner bleibt). Ohne gemerkten Tresor:
   „In den Tresor umziehen – nur Speicher wählen …“.
2. **Wohin sicherst du?** Sicherungsdialog: Knopf je Speicher, fester Ordner „Workflow PDF Pro Backup“, nie überschrieben, nachgelesen
   (SHA-256), Tresor als Ziel abgewiesen, gleicher Datenträger ruhig gewarnt, Erklärung hinter ⓘ.
3. **Einlesen ohne Doppelungen:** war schon so (Kennung je Dokument/Ordner, Kern `zusammenfuehren`); Probe vorhanden.
4. **Freigabe-Fehler aus Private Brain Pro 1.0.67:** hier gab es keinen eigenen Rückgabeweg; neu gibt nur `Freigaben.zurueckgeben`
   zurück (prüft Ablagen inkl. älterer Orte, Tresor, Sicherung, Modellablage). **Gefunden** im gepinnten `ModellAblagePlugin`
   (gibt bei neuer Wahl die alte Freigabe ungeprüft zurück) → hier umgangen (`modellwahlVorher/-Nachher`), Plugin nicht geändert.
5. Erklärtexte hinter ⓘ (Umzug, Sicherungsort), keine neuen Kästen im Kasten; „Wo liegt was?“ nennt die Regel (DE/EN).

## Für andere Repos (byte-gleiche Teile hier nicht geändert)

- **Mein Mixarium** (`paket/android/ModellAblagePlugin.java.vorlage`): in `wahlFertig` die alte Freigabe nur zurückgeben, wenn kein
  anderer Teil der App dieselbe Adresse hält (wie `freigabeInGebrauch` in Privat-Brain-Pro PR #194). Danach in Mein Rezeptbuch,
  Workflow PDF Pro u. a. nachziehen; der Umweg `modellwahlVorher/-Nachher` hier kann dann bleiben (schadet nicht).
- **Tresor-Paket `de.familyprojekt.tresor`** (Quelle hier): **nicht geändert**, gibt keine Freigabe zurück – nichts nachzuziehen.
  Offen zur Entscheidung: `Hauptordner.VORSCHLAG` heißt „Family-Projekt“; der feste Name `Family_Projekt_de` steht hier nur in der App.
  Wird er ins Paket genommen, ändern sich die Pins und Lies-mich-Text; dann alle Pro-Apps nachziehen.
- **Workflow-PDF (PWA, Kern):** keine Ordner, kein Tresor; die Sicherung ist der Download des Kerns. Für „Wohin sicherst du?“ bräuchte
  der Kern einen Hinweis „auf einen anderen Datenträger speichern“ im Sicherungsdialog – nur dort zu ändern, hier nicht.

## Grenzen (benannt)

Nicht am Gerät, kein echter USB-Speicher, kein echtes Android-Fenster. Windows: weder Sicherungsort noch Umzug (Brücke ohne diese
Methoden, dort weiter „Speichern unter“). Auto-Backup einmal am Tag ist nicht gebaut. Russisch/Arabisch der neuen Texte kurz.

## Nachweise

`test-arbeitsplatz.mjs` 7/7 (mit JVM `SicherungsOrtTest` 6/6) · Gegenprobe 17 gefangen, 0 durchgerutscht · `test:native-web` 119/0 · CI: PR #90.
