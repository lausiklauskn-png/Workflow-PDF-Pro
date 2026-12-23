# Workflow PDF Pro 1.0.33 (Build 34): Inhalt und Grenzen

Kern Workflow PDF Basic 1.2.16, Lesekern Fassung 3.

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
- **Diktat mit „Android“:** Nennt das Gerät eine eigene Erkennung, die nicht antwortet (Android 12), oder fehlt ihr Sprachpaket, macht die App mit Google
  weiter und sagt das vorher am Mikrofon – aber nur, wenn „Android“ ab Werk eingestellt war. Wer „Android“ selbst gewählt hat, bekommt eine Meldung,
  und die App wechselt nicht zu Google. Bis 1.0.32 ging das Diktat bei fehlendem Sprachpaket auch dann an Google.
  Wer auf einem Gerät ohne eigene Spracherkennung ausdrücklich „Android“ gewählt hat, bekommt jetzt diese Meldung statt Text.
- **Vorlesen** nimmt auch unter Windows nur Stimmen, die auf dem Gerät liegen.
- **Windows:** „Genau“ hängt nicht mehr; scheitert es einmal, liest die Sitzung mit „Schnell“ weiter.
- **Erster Tipp:** Beim Öffnen werden die Seiten nur noch einmal gezeichnet, ein Tipp gleich danach trifft sein Feld.
- **Tastatur (Android):** Bleibt die Bildschirmtastatur nach dem Antippen eines Textfelds aus oder ist sie mit nichts verbunden, holt die App sie einmal
  selbst. Bis 1.0.32 ging sie selten erst beim zweiten Tipp auf (Emulator: rund 3 von 100 schnellen Starts).
- **Notizzettel** bleibt stehen, während die Seite neu gezeichnet wird.
- **Speicher:** Beim Zoomen, Drehen und Wechseln des Dokuments werden alte Seiten wieder freigegeben (Kern 1.2.14). Bis 1.0.32 blieb je Neuzeichnen
  ein Blatt von rund 20 MB liegen.
- **Web-Version** ist gebaut, wird aber eigens ausgeliefert (`docs/WEB-VERSION.md`).

## Bekannte Grenzen
- Die Maske ist eine Hilfe, keine Garantie: Diagnosen und Pflegegrad gehen hinaus; Tabellen, deren Spalten nur durch ein oder zwei Leerzeichen
  getrennt sind, und Lesefehler der Texterkennung bleiben zum Teil lesbar (`docs/COPILOT.md`).
- Neben den Dokumenten im Tresor liegen Namen, Vorschaubilder, eingetragene Werte und gelesener Text unverschlüsselt im App-Speicher.
- Schon geteilte PDFs und alte Sicherungen werden nicht geändert.
- Taste genau im Augenblick einer Drehung: Mit der einfachen Tastatur des Emulators gehen Buchstaben verloren, in 1.0.33 öfter als in 1.0.32
  (Formular 25,5 % statt 10,0 %, Copilot 15,6 % statt 4,2 %). Mit der Google-Tastatur trat es nicht auf (0 von 375 Drehungen, Android 12 und 15),
  und 500 ms nach der Drehung ging mit beiden Tastaturen nichts verloren (0 von 2112 Tasten). Samsungs Tastatur und echte Geräte: nicht gemessen.
- Tastatur-Hilfe: nur im Emulator geprüft, nicht mit Samsungs Tastatur. Warum die Verbindung selten fehlt, ist ungeklärt (auch in 1.0.32).
- Steht ein Behördenbrief ohne Zeilenumbruch in einer einzigen Zeile, kann der Name vor der Anschrift lesbar bleiben („Finanzamt Husum Berit Osterloh
  Fliederweg 9 …“); mit Umbrüchen ist er verdeckt. Ebenso selten der Nachname „Markt“ über einer Anschrift und ein Vorname ganz in GROSS über Straßen
  wie „ACHTERN DIEK 12“. In beidem war 1.0.32 teils dichter.
- Nach dem Zurücksetzen kann ein Buchstabe groß werden („KrankenVersicherungsnummer“); Namen und Zahlen ändern sich nicht.
- Verträge mit der Unterschriftszeile „Vermieter … Mieter“ kann der Copilot ganz sperren (wie 1.0.32); es geht dann nichts hinaus.
- Android 12, Umstellen der Systemschrift während des Schreibens: Die Bildschirmtastatur kann zugehen (Emulator, einmal); ein Tipp ins Feld öffnet sie
  wieder, Getipptes bleibt stehen.
- Klapphandy (Android 17, Emulator, einmal): Halb geklappt meldet Android den Falz gelegentlich nicht, der Copilot liegt dann über dem Knick.
- Beim Übersetzen kann ein Name aus einer GROSS geschriebenen Anschrift in normaler Schreibung zurückkommen („Malte“ statt „MALTE“).
- Zwei Namen nebeneinander, etwa zwei Unterschriften, verdeckt die Maske nicht (wie 1.0.32).
- Lesbar bleiben wie in 1.0.32: ein Name mitten im Satz ohne Anrede („Mein Sohn heißt …“), außer er ist selbst eingetragen, und eine Rufnummer am
  Satzende direkt hinter einem Datum, einer Zahl oder einem Komma ohne Leerzeichen.
- Handschrift, Griechisch und Arabisch erkennt die Texterkennung nicht.
- Eingelesene Scan-PDFs und Stapel werden nicht von selbst gerade gezogen, nur neue Scans.
- Unter Windows öffnet „Neue Version herunterladen“ nur die Seite; installiert wird von Hand.
- Russische und arabische Texte der App hat kein Muttersprachler geprüft.
- Gemessen im Browser, Emulator und auf dem Windows-Rechner der CI, nicht am Gerät und nicht in Samsung DeX.
