# Workflow PDF Pro 1.0.39 (Build 40): Inhalt und Grenzen (in Arbeit, nicht veröffentlicht)

Kern Workflow PDF Basic 1.2.23.

- **„Im Netz antworten“ nur noch im eigenen Netz (Chefcode):** Bauregel „Netz und Inhalte“ (Sage-Protokol `docs/BAUREGEL_NETZ_UND_INHALTE.md`). Bis 1.0.38 antwortete die App auf Wunsch auch im öffentlichen Netz mit Dateinamen. Jetzt nie mehr: Öffentlich steht nur die Beschreibung der App. Geprüft wird beim Einschalten, bei jeder Frage, nach der Suche und direkt vor dem Senden (`darf()` in `native/native-netz.js`); wird mitten in einer Antwort gesperrt oder das Netz gewechselt, geht nichts hinaus. Die Schalter tragen „(Test)“ und sind ohne Chefcode grau, der Grund steht daneben (DE/EN/RU/AR).
  - Beim Bau gefunden: Der Bestand war im Suchmodul allgemein angemeldet. Ein zweites Netzmodul (05), das beim Verbinden mitlauscht, hätte daraus auch Fragen von außerhalb beantwortet. Jetzt bekommt ihn nur die eine erlaubte Suche.
  - Der Knopf „Antworten“ im Mycel-Fenster lässt sich ohne den Schalter in den Einstellungen nicht mehr einschalten.
  - Wer das Antworten früher öffentlich eingeschaltet hatte, wird beim Start nicht mehr verbunden; der Schalter steht dann auf aus. Wird der Chefcode entfernt, geht das Antworten aus und bleibt aus.
  - Verglichen wird nur, was mit demselben Sprachmodell eingeordnet ist (wirkt ab Kern 1.2.21, der die Modellkennung mitschreibt).
  - Das Sprachmodell wird dafür nur vom Gerät geladen, nie ungefragt aus dem Netz.
  - Hat das Gerät im Netz noch keine Kennung, steht ein verständlicher Hinweis auf die Kachel „Siegel“ da statt einer technischen Meldung. Verbinden und Einschalten laden nie ein Sprachmodell herunter (geprüft).
  - Datenschutztext der App und der Web-Version angepasst.
- **„Reihenfolge umkehren“ im Seitenraster:** dreht die Seiten der PDF um (von hinten gescannter Stapel). Text, Markierungen, Notizen und Felder bleiben an ihrer Seite. Geschrieben wird mit „Fertig“, danach „Rückgängig“; ein zweiter Tipp auf den Knopf nimmt es schon vorher zurück.
- **Schlüssel des Zwischenplatzes:** Änderte sich im Hintergrund noch etwas, nachdem schon aufgeräumt war, blieb der dafür neu geholte Schlüssel bis zum nächsten Verlassen oder Sperren liegen (bis einschließlich 1.0.38); Daten waren nicht betroffen. Jetzt geht auch er weg (Probe `test-tresor-schneller` 9).
- **Mehrere Dateien an andere Pro-Apps weitergeben oder übernehmen** geht in Päckchen statt einzeln: deutlich schneller, mit „Datei 51 von 110 …“ und „Anhalten“; was nicht ging, steht mit Grund da, ein erneuter Tipp sendet nur den Rest (Bausitzung WPP-B6, `docs/PRO-VERBUND-BEDIENUNG.md`, `docs/TRESORORDNER.md`).
- **Einordnen und gesperrter Tresor:** Wird mitten im Einordnen für die Bedeutungssuche gesperrt, wartet die App ruhig und macht nach dem Entsperren an derselben Stelle weiter; nichts wird doppelt gerechnet, keine falsche Meldung (`WFP.speicherGesperrt` in `native/native-vault.js`, ab Kern 1.2.21).
- **Scanner:** Solange er offen ist, zeichnet die App das Dokument und die Bibliothek darunter nicht mehr mit (`docs/SCAN-ANSICHT.md`, WPP-B6). Dazu bauen die Prüfläufe die Android-Probe jetzt vor dem Start des Emulators und nennen den Grund einer Zeitüberschreitung.
- **„Auch nach Bedeutung suchen?“:** Die Größe steht gleich da („Einschalten · 135 MB“), als fetter, antippbarer Text statt eines dicken Knopfs; ebenso „Jetzt sichern“ in der Hinweiszeile. Liegt das Sprachmodell schon auf dem Gerät, bleibt der ganze Kasten weg, und die Suche nach Bedeutung geht bei der ersten Suche von selbst an, ohne Netz (`docs/SUCHE-BEDEUTUNG.md`).
- **Lange Dokumente brauchen viel weniger Arbeitsspeicher (Kern 1.2.23):** Gezeichnet gehalten werden nur die sichtbaren Seiten und ihre Nachbarn; weiter entfernte zeigen kurz eine kleine Vorschau, bis sie neu gezeichnet sind. Dass Markierungen, Notizen, Felder, geänderter Text und Unterschriften dabei bleiben, prüft `tools/native/test-seiten-frei.mjs`.
- **Nichts wird ungefragt aus dem Netz geholt:** Auch „Antwort holen“ im Mycel-Fenster und das Siegel rechnen nur mit einem Sprachmodell, das schon auf dem Gerät liegt (Kern 1.2.23). Eine neue Probe tippt auf einem leeren Gerät jeden Knopf der App an und schreibt jeden Abruf nach draußen mit (`tools/native/test-abrufe.mjs`).
- **Eigene Fragen im öffentlichen Netz:** Am Fragefeld steht jetzt, dass dort alle die Frage lesen können.

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.38.md` gelten weiter.
- Ist das Antworten im eigenen Netz eingeschaltet, verbindet sich die App beim nächsten Start von selbst wieder mit dem eigenen Netz.
- Wird in den Augenblicken des Unterschreibens gesperrt oder gewechselt, geht diese eine Antwort noch hinaus (im eigenen Netz, verschlüsselt).
- „Reihenfolge umkehren“ verwirft wie jedes Umordnen das aufgehobene Original von „Text ändern“; „Rückgängig“ legt es zurück.
- Auf keinem echten Gerät geprüft; das Netz nur mit gestellter Leitung.
