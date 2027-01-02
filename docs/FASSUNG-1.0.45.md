# Workflow PDF Pro 1.0.45 (Build 46): Inhalt und Grenzen

Kern unverändert 1.2.28. Browser-App 2.0.4.

- **Video-Handbuch (Klaus 02.01.2027):** Ein Tipp auf die Kamera öffnet das kleine Fenster und spielt gleich ab dem passenden Kapitel. Darin steht die ganze Videoansicht: alle Kapitel zum Antippen, Balken über das ganze Video. Das Fenster bleibt vorn, auch wenn man in der App weiterarbeitet; an der Ecke größer und kleiner zu ziehen; am Handy unter dem Kopf der App (Baustein Fassung 3, `docs/BAUSTEIN-VIDEO-HANDBUCH.md`). Die Datenschutzseite sagt, dass nach einem Tipp gleich das Video kommt (A8, Browser P6).
- **Windows:** Auch die mittlere Maustaste öffnet Links im Browser statt in einem zweiten Fenster der App (`native/native-files.js`, Probe `test-file-adapter`).
- **Browser-App:** Die Weiche beim Wechsel von der alten Fassung (`native/web/tor.js`) schrieb die Seite manchmal mitten in „load“ neu; dann kam dieses Ereignis nie mehr, und Übernahme, Zurück-Taste und anderes, was darauf wartet, begann nicht. Gefunden, weil eine Probe unter Last etwa jedes 30. Mal hängen blieb. Jetzt erst danach (Probe `test-browser-app` I, Gegenprobe).
- **Freigabeprüfung:** Android 15 fährt mit anderer Grafik des Emulators (`docs/ANDROID-GERAETE.md` Abschnitt 8).

## Grenzen
- Die Grenzen aus `docs/FASSUNG-1.0.44.md` gelten weiter.
- Im Browser mit der echten Videoseite geprüft, nicht am Gerät. Die Reihe der Kapitel braucht den Stand der Videoseite vom 02.01.2027.
