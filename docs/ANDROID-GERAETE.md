# Android-Geräte: neue Fassungen, Klapphandys, jede Fenstergröße

Bausitzung WPP-B6 für HS-WPP, 22.12.2026. Klaus: Die App soll auf den neuesten Geräten voll funktionieren und sich von selbst
anpassen. Grundsatz: **Es zählt die Fenstergröße, nie der Gerätename.** Alles hier ist im Emulator oder Browser gemessen,
nicht am echten Klapphandy, nicht im Samsung-DeX.

## 1. Was gefunden und behoben wurde

| Befund | Nachweis (alter Stand) | Behoben durch |
|---|---|---|
| Systemschrift größer, fette Schrift oder Systemsprache geändert: App startet neu, Getipptes und die aufgenommene Scan-Seite sind weg | Emulator API 36, Klappgerät und Tablet | `configChanges` in `AndroidManifest.xml` vollständig |
| Klappen oder Ziehen auf eine andere Breite: Dokument springt auf Seite 1 | Browser, `test-fenster.mjs` | `native/native-fenster.js` merkt Seite und Stelle |
| Kurz nach dem Öffnen (0,3 bis 0,4 s) nimmt die Werkzeugleiste Platz, das Dokument zeichnet sich neu: wer schon rollte, landete oben | Browser, `test-fenster.mjs` | `native/native-fenster.js` |
| Fenster wird niedriger: das Feld, in das man tippt, rutscht aus dem Bild | Browser, `test-fenster.mjs` | `native/native-fenster.js` |
| Handy quer beim Tippen: mit Tastatur bleiben etwa 150 px, die Kopfzeilen verdeckten das Feld | Emulator API 37 Handy, `test-fenster.mjs` | `native/native-fenster.css`: Kopfzeilen treten beim Tippen zurück |
| Copilot läge auf dem Falz; die WebView meldet den Falz nicht an die Seite (133 und 145 gemessen) | Emulator API 36/37, Browser mit gestelltem Falz | `Falz.java` (Jetpack WindowManager 1.5.1) meldet ihn, `native/native-fenster.css` weicht aus |
| Fenster bei Tastatur: Android durfte zwischen „verkleinern“ und „verschieben“ wählen | gelesen, nicht nachgestellt | `windowSoftInputMode="adjustResize"` |

Zur dunklen Linie im DeX-Fenster siehe Abschnitt 6: **Ursache nicht nachgewiesen.**

## 2. Android 16 und 17 gegen unseren Code

Stand der gelesenen Seiten: 22.12.2026, developer.android.com (Quellen unten). Unser Stand: minSdk 26, Ziel-API 36.

**Betrifft uns, behoben oder schon richtig**

| Änderung | Stand bei uns |
|---|---|
| Neustart bei Umstellungen, die nicht in `configChanges` stehen | behoben, siehe oben. Android 17 startet bei Tastatur, Touch, Farbmodus und Desktop-Wechsel nicht mehr neu, bei Schriftgröße, Sprache und Schreibrichtung weiterhin |
| Ziel 36: Drehsperre und feste Größe gelten ab 600 dp nicht mehr | wir sperren nichts |
| Ziel 36: `onBackPressed` wird nicht mehr gerufen | wir nutzen `OnBackPressedCallback` |
| Randlos ohne Ausweg (Ziel 36) | Capacitor `SystemBars` und `env(safe-area-inset-*)` |
| `dataSync`-Dienste enden nach 6 Stunden | beide Dienste haben `onTimeout` |
| Teilen, Kamera: Leserechte ausdrücklich setzen (Pflicht ab Android 18) | gesetzt, auch bei Capacitors Kameraaufruf |
| 16-KB-Speicherseiten | neue Prüfung `tools/native/speicherseiten-pruefen.py` in der CI und ein Emulator mit 16-KB-Seiten |
| Konfigurationsmaße enthalten Systemleisten | wir lesen keine |
| Tastatur nach dem Drehen kommt bei Neustart nicht wieder | kein Neustart mehr |

**Betrifft uns, offen**

| Änderung | Folge | Aufwand |
|---|---|---|
| Vorhersagbare Zurück-Geste | Zurück arbeitet, aber ohne Vorschau: unser Rückruf ist immer aktiv, weil erst die Seite weiß, ob sie etwas schließt. Er dürfte nur aktiv sein, wenn wirklich etwas offen ist | klein bis mittel, die Seite muss jeden Wechsel melden |
| Speichergrenze je App (Android 17) | „Genau“ braucht viel Speicher. Beendet Android den Seitenprozess, schließt sich heute die App | mittel, `onRenderProcessGone` behandeln und auf Gerät messen |
| Design-/Hintergrundbild-Wechsel (Systemfarben) | kann die App weiter neu starten, es gibt dafür keinen Manifestwert | Zustand sichern, nur falls es auftritt |
| Symbol ohne einfarbige Ebene | Android 16 QPR2 färbt es selbst ein | klein, braucht eine Zeichnung |
| Ziel 38: `content://` in der WebView gesperrt | später prüfen | klein |

**Betrifft uns nicht:** Bluetooth, Gesundheitsdaten, SMS-Codes, Widgets, Hintergrund-Audio (wir spielen nur bei offener App),
Kontakte, `scheduleAtFixedRate`, Klartext-Verkehr (abgeschaltet), Keystore-Grenze, Reflection auf interne Felder, geordnete Broadcasts.

## 3. Ziel-API 37: nächster Schritt, nicht jetzt

- API 37.0 verlangt AGP 9.1.1 und Gradle 9.3.1 (Tabelle von Google). Wir haben 8.13.0 und 8.14.3, passend zu Capacitor 8.
- Capacitor 9 (stabil seit 30.11.2026, 9.2.0) bringt Ziel 37 mit: AGP 9.4.1, Gradle 9.8.2, Node ab 24. minSdk 26 passt.
- Zu prüfen beim Umstieg: SystemBars reicht die Ränder dann ab Werk anders weiter (`native` statt `css`); eigenes Recht
  `ACCESS_LOCAL_NETWORK`, falls Adressen im Heimnetz benutzt werden; Prüfung der Zertifikatslisten; gepinnte Java-Bausteine.
- Aufwand: eine eigene Bausitzung mit voller Freigabeprüfung, für alle Pro-Apps nacheinander. Frist nur für Google Play: August 2027.
- Die App mit Ziel 36 läuft auf Android 17 (Emulator API 37.0, WebView 145, auch mit 16-KB-Seiten); das prüft die CI jetzt.

## 4. Proben

| Probe | Was | Wo |
|---|---|---|
| `NativeGeraeteTest` | echtes Tippen, Copilot, Scanner, Tastatur, während geklappt, gedreht, verkleinert, Schrift/Sprache umgestellt wird; dieselbe Activity, dieselbe Seite | jeder Zweig: API 35. Freigabeprüfung: dazu API 31, 36, 37, Klappgerät, 16 KB. Einzelne Geräte: Eingabe `geraete` in `android-geraete.yml` |
| `tools/native/test-fenster.mjs` | Lesestelle, Tippen, Falz im Browser | jeder Zweig, Job `fenster` |
| `tools/native/test-geraete-layout.mjs` | 22 Fenstergrößen × 7 Ansichten, unter 1 Minute | jeder Zweig, Job `fenster` |
| (Gerätelauf für einen Zweig) | „Vollständige native Android-Freigabeprüfung“ von Hand auf dem Zweig starten | GitHub Actions |
| `tools/native/speicherseiten-pruefen.py <APK>` | 16-KB-Ausrichtung jeder Bibliothek | Freigabeprüfung |

Jede hat eine Gegenprobe (`npm run test:fenster-gegenprobe`, `--gegenprobe`). `NativeGeraeteTest` war auf dem alten Stand rot.

**Messprobe auf einem neuen Stand:** `npm run build:web && node tools/native/test-geraete-layout.mjs`, mit `FOTOS=<Ordner>` samt Bildern.
Sie findet Überstand, angeschnittene oder verdeckte Knöpfe, abgeschnittenen, überdeckten oder gequetschten Text und Knöpfe unter 24 px.
Sie sieht nicht, ob etwas schön oder zu leer ist. Offene, gemeldete Mängel stehen in `tools/native/geraete-layout-bekannt.json`;
die Liste darf nur kürzer werden.

**Klappgerät im Emulator:** `emulator-starten.sh 37.0 klapp` nimmt die Maße des Galaxy Z Fold8 (innen 2448 × 1848). Der Emulator ohne
Fenster meldet „zugeklappt“, schaltet aber nicht auf den Außenbildschirm um. Die Probe setzt darum Klappzustand und halbe Breite zusammen.

**Galaxy Z Fold8 laut Quellen:** außen 5,5 Zoll, 1248 × 1972; innen 7,6 Zoll, 1848 × 2448. Eine Quelle nennt innen 2338, eine 1828 statt 1848;
beides sieht nach Tippfehlern aus. Android 17/One UI 9 stand in keiner der gelesenen Quellen. Das größere Fold8 Ultra hat andere Maße.
Die App hängt an keiner dieser Zahlen.

## 5. Für die anderen Pro-Apps

Gilt für Familienakte, Privatakte, Datei-Organizer, Familienbüro, Private Brain, BookLedger (alle Capacitor):

1. **Manifest:** Capacitors Vorlage lässt `fontScale`, `fontWeightAdjustment`, `layoutDirection`, `touchscreen`, `colorMode`,
   `grammaticalGender`, `mcc`, `mnc` weg. Zeile aus unserem `AndroidManifest.xml` übernehmen, dazu `windowSoftInputMode="adjustResize"`.
2. **Emulator:** `tools/native/emulator-starten.sh` und `speicherseiten-pruefen.py` enthalten nichts App-Eigenes, unverändert kopieren.
3. **Probe:** `NativeGeraeteTest` kopieren und nur `starte`, die Feldnamen und die Scanner-Vorbereitung ersetzen.
4. **Messprobe:** `messen()` in `test-geraete-layout.mjs` ist allgemein; `ANSICHTEN` und die Umgebung sind je App.
5. **Neuzeichnen bei neuer Breite:** Wer Seiten neu aufbaut, muss Lesestelle, Feld und Cursor danach wieder setzen. Muster: `native-fenster.js`.
   Nie mit festen Fristen: Ein langsames Gerät zeichnete im Versuch erst nach 1,8 s neu. Den eigenen Wecker bei jedem `resize` neu und
   länger stellen als den des Neuzeichnens, dann stimmt die Reihenfolge. `resize` kommt außerdem vor `scroll`.
6. **Falz:** Die WebView liefert `viewport.segments` nicht. `Falz.java` und die drei Zeilen in `MainActivity` übernehmen; die Seite bekommt
   `data-wpp-falz`. Flach aufgeklappt, ohne Falz, ohne
   Fensterdienst oder auf älterem Android (ab 8) ändert sich nichts.
7. **Nie den Fokus bei `resize` wegnehmen:** Klappen, Tastatur und Fensterziehen lösen es alle aus.
8. **CI ab API 37:** Mit alten SDK-Werkzeugen stürzte der Systemdienst dauernd ab („Broken pipe“). `emulator-starten.sh` holt die aktuellen und
   wartet, bis der Systemdienst ruhig ist; seitdem laufen die Geräte.
   `am instrument` endet auch bei roten Proben mit 0; das Ergebnis selbst lesen.

## 6. Dunkle Linie im DeX-Fenster

Klaus sah im DeX-Fenster eine dunkle Linie quer über die ganze App, auf etwa 57 % der Höhe, mit gerundeten Ecken, vor allem nach
Wechseln im Copilot. **Ursache nicht nachgewiesen, Behebung nicht bestätigt.**

- **Auslöser (WPP-B4, gelesen und im Browser geprüft):** Mit Maus setzte der Copilot von selbst den Cursor ins Eingabefeld, und beim
  Umschalten verschwand das Feld. Die Tastatur ging dadurch kurz auf und zu. Behoben auf `claude/wpp-131-maske`.
- **Web-Seite:** kein Element passt. Die Linie lag auch über dem Copilot, der ganz oben liegt. Das spricht für den Fensterrahmen.
- **Android-Seite:** `adjustResize` steht jetzt fest im Manifest, damit Android das Fenster bei Tastatur nie verschiebt.
- **Gemessen im Emulator (API 36 und 37):** Tastatur langsam und schnell (0 bis 400 ms) auf und zu, im Vollbild und im freien Fenster in
  zwei Größen. Danach stand der Fensterrahmen wieder wie vorher, und die Suche im Bildschirmfoto fand keine dunkle Linie. Mit dem alten
  Manifest wurde das freie Fenster nicht gemessen; ob die Linie dort im Emulator auftrat, ist also offen.
- **Nicht nachgebildet:** Samsungs DeX, Android 12 im freien Fenster, der echte Monitor. Das entscheidet nur Klaus' Gerät. Tritt die Linie
  wieder auf, hilft ein Bildschirmfoto: Ist sie darauf zu sehen, zeichnet sie Android; fehlt sie, entsteht sie erst im Monitorbild.

## 7. Bekannte Grenze: Android schließt die Tastatur nach einem Umbau

Android 12 schließt die Bildschirmtastatur manchmal selbst, wenn sich beim Tippen Schriftgröße, Anzeigegröße oder Fenster ändern: Das
Fenster bekommt den Fokus neu, bevor die Web-Ansicht ihr Textfeld gemeldet hat (Grund in Androids Buch: `HIDE_UNSPECIFIED_WINDOW`).
Der Text bleibt da, das Feld bleibt gewählt; man tippt es einmal an und schreibt weiter. Gemessen im Emulator (API 31, 28.12.2026):
in 7 von 35 Durchläufen der Geräteprobe. Nicht am Gerät gemessen.

- **Bewusst nicht behoben:** `stateUnchanged` im Manifest ließ die Tastatur auf API 31 ungefragt offen, wenn man aus einer anderen App
  mit offener Tastatur kam (5 von 5 Durchläufen rot). Das wäre schlimmer.
- **Die Probe:** `NativeGeraeteTest` tippt das Feld nur dann noch einmal an, wenn Androids Buch seit dem letzten angekommenen
  Buchstaben allein diesen Grund nennt, und verlangt danach den ganzen Text. Jeder andere oder unbekannte Grund bleibt rot; schließt die App selbst, ebenso
  (`schliesstDieAppSelbstFaelltEsAuf`). Wie oft es vorkam, steht in jedem Lauf unter „Bekannte Grenze“.

## 8. Der Emulator stürzt beim Video-Handbuch ab, nicht die App (02.01.2027)

Mit Fassung 3 des Video-Bausteins endete `NativeVideoHandbuchTest` auf API 35 jedes Mal mit „device not found“. Das Protokoll des Runners nennt
den Grund: `RenderThread: segfault` im Emulator-Programm, immer an derselben Stelle, auch auf API 36; die App und Android meldeten nichts.
Ohne Start von selbst und mit dem alten `abschnitt=1` ebenso; mit dem Baustein aus 1.0.44 nicht. Mit anderer Grafik des Emulators
(`swangle_indirect`, `lavapipe`) läuft dieselbe Probe je 3 von 3 Mal durch. Die Probe ist unverändert, API 35 fährt jetzt mit `swangle_indirect`.
Welche Zeichnung den Fehler auslöst, ist nicht gesucht. Am Gerät nicht geprüft.

## Quellen

Gelesen auf developer.android.com: `about/versions/16/behavior-changes-all`, `…/16/behavior-changes-16`, `…/17/behavior-changes-all`,
`…/17/behavior-changes-17`, `guide/topics/resources/runtime-changes`, `guide/topics/manifest/activity-element`, `guide/practices/page-sizes`,
`develop/ui/views/layout/edge-to-edge`, `…/webapps/understand-window-insets`, `guide/navigation/custom-back/predictive-back-gesture`,
`develop/background-work/services/fgs/timeout`, `studio/releases`. Fold8: samsung.com, digitaltrends.com, androidauthority.com (nur Suchergebnisse).
