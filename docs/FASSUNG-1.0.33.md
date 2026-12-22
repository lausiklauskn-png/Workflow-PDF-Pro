# Workflow PDF Pro 1.0.33 (Build 34): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.14, Lesekern Fassung 3.

## Neu
- **Text direkt ändern:** gelesenen Text auf der Seite antippen und ändern, ohne eigenes Textfenster; auch bei gescannten Seiten mit Texterkennung.
- **Bibliothek:** Kacheln in A4-Form ohne graue Ränder; am Handy sitzen Warnzeichen, Haken und Menü am rechten Rand; ✦ liegt nie auf einem Knopf.
- **Stapel prüfen** im neuen Design: Trennen, Einordnen, Ablegen. „Abbrechen“ wirkt sofort.
- **Texterkennung nach Schrift:** Kyrillisch wird je Seite von selbst erkannt (`docs/OCR-SCHRIFT.md`).
- **Teilen** fragt bei Dokumenten mit Feldern „Fest“ oder „Ausfüllbar“; ein leeres Unterschriftsfeld geht bei ausfüllbaren PDFs mit.
- **Copilot:** KI-Knopf in der Werkzeugleiste, Text- und Notiz-Werkzeuge, ein KI-Schlüssel für alles, „Mit KI übersetzen“ mit Maske.
- **KI-Maske:** Beschriftungen („Versicherte Person“, „Rechnungsempfänger“ …), „Herr von …“, GROSS geschriebene Namen, Ordnernamen,
  Telefonnummern mit Klammern, acht Fremdsprachen. Kennt die Maske eine Sprache nicht, fragt der Copilot vor dem Senden.
- **Notizen und Striche** werden sofort verschlüsselt zwischengelegt und gesammelt in den Tresor geschrieben.
- **Mikrofon:** geht nach „Stopp“, bei einem Fehler beim Start und beim Verlassen des Testfelds immer aus.
- **Vorlesen** nimmt auch unter Windows nur Stimmen, die auf dem Gerät liegen.
- **Windows:** „Genau“ hängt nicht mehr; scheitert es einmal, liest die Sitzung mit „Schnell“ weiter.
- **Web-Version** ist gebaut, wird aber eigens ausgeliefert (`docs/WEB-VERSION.md`).

## Bekannte Grenzen
- Die Maske ist eine Hilfe, keine Garantie: Diagnosen und Pflegegrad gehen hinaus; Tabellen, deren Spalten nur durch ein oder zwei Leerzeichen
  getrennt sind, und Lesefehler der Texterkennung bleiben zum Teil lesbar (`docs/COPILOT.md`).
- Neben den Dokumenten im Tresor liegen Namen, Vorschaubilder, eingetragene Werte und gelesener Text unverschlüsselt im App-Speicher.
- Schon geteilte PDFs und alte Sicherungen werden nicht geändert.
- Handschrift, Griechisch und Arabisch erkennt die Texterkennung nicht.
- Eingelesene Scan-PDFs und Stapel werden nicht von selbst gerade gezogen, nur neue Scans.
- Unter Windows öffnet „Neue Version herunterladen“ nur die Seite; installiert wird von Hand.
- Russische und arabische Texte der App hat kein Muttersprachler geprüft.
- Gemessen im Browser, Emulator und auf dem Windows-Rechner der CI, nicht am Gerät und nicht in Samsung DeX.
