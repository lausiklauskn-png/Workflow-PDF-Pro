# Erklärvideo Workflow PDF Pro

Klaus (2027-01-01, über HS-VIDEO): Erklärvideo neu, „neue Bildschirmfotos … die neuen Punkte mit anführen … mit dem
Finger und wie sie bedient wird … im selben Stil“.

**Stand: Entwurf, nicht freigegeben.** Quer, 9:00, aufgenommen in 1920×1080 mit der App **1.0.42** (`www`-Bau dieses
Depots). Auf der Videoseite steht bisher eine frühere Fassung (5:44) als `workflow-pdf-pro-erklaervideo-entwurf` (720p);
die drei Fassungen des jetzigen Schnitts (1080p, 720p, 480p) werden nach Freigabe durch HS-VIDEO abgelegt. Das bisherige
Erklärvideo (`workfloh-pdf-erklaervideo-*`, gebaut in Workfloh-PDF-Page) ist unverändert; keine Links sind umgestellt.

Klaus am selben Tag zum ersten Entwurf: nicht kürzen, nichts weglassen; zu Beginn „Was kann diese App?“ in sieben kurzen
Punkten, einer nach dem anderen, am Ende alle zusammen zum Anhalten; Übersetzen wieder als Kapitel; Kapitelleiste im
Abspieler („wie ein Handbuch als Video“).

## Aufbau

Die echte App läuft in einem Tablet-Rahmen auf der Bühne (`buehne.html`). Die Hand fährt zu echten Knöpfen, jeder
Tipp ist ein echter Mausklick, unten steht das Erklärband, links das Kapitel. Bühne, Hände, Hintergrund und Schnitt
stammen unverändert aus `Workfloh-PDF-Page/video/` (gleicher Stil); neu ist nur, dass die App im Rahmen vergrößert
läuft (1024×640 × 1,25), damit die Schrift auch in 720p lesbar bleibt.

| Datei | |
| --- | --- |
| `aufnahme.mjs` | Bühne starten, gestellte Hülle, Werkzeuge (tippen, ziehen, zeigen, zoomen), Aufnahme Bild für Bild |
| `drehbuch.mjs` | die Szenen; `FOLGE` ist die Reihenfolge im Film |
| `schnitt.mjs` | Bilder mit ihren Zeitstempeln zu 30 Bildern/s, Musik in Schleife, Klick-Geräusch je Tipp |
| `foto-bauen.mjs`, `foto-tisch.html` | das „Kamera-Foto“ für die Scan-Szene (Beispielformular schräg auf einem Tisch) |

Kapitel (Startsekunden in `kapitel.json`, von `schnitt.mjs` geschrieben): Titel · Überblick (sieben Punkte: Scannen,
Durchsuchen, Bearbeiten, Ausfüllen, Übersetzen, Prüfen, Sichern) · 1 Bibliothek (Kacheln, Ordner, Sortieren, Suchen, Fragen
mit dem Mikrofon, Ordnen durch Ziehen) · 2 Scannen · 3 Lesen · 4 Prüfen („Alle prüfen“) · 5 Markieren · 6 Text ändern ·
7 Ausfüllen (Felder erkennen, Feldart, Datum, E-Mail, Kästchen, Unterschrift, Ausgabearten) · 8 Seiten · 9 Stapel prüfen ·
10 Übersetzen (Formular Deutsch → Englisch; Handbuch mit 84 Seiten in drei Teilen) · 11 Copilot ✦ · 12 Tresor & Sicherung ·
13 Und noch mehr · Schluss.

## Neu bauen

```bash
npm ci && npm run build:web
export WFP_CHROMIUM=/pfad/chrome                       # wenn Playwright keinen eigenen Browser findet
node docs/erklaervideo/foto-bauen.mjs                  # einmal
node docs/erklaervideo/handbuch-bauen.mjs              # einmal: erfundenes Handbuch mit 84 Seiten
node docs/erklaervideo/aufnahme.mjs --dev              # ohne Aufnahme: ein Standbild je Bandtext nach _roh/dev
node docs/erklaervideo/aufnahme.mjs                    # ganzer Film, gut 8 Minuten in Echtzeit
MUSIK=/pfad/musik-voll.wav MUSIK_LAUT=1 MUSIK_SCHLEIFE=aus node docs/erklaervideo/schnitt.mjs quer
# → _roh/quer/workflow-pdf-pro-erklaervideo.mp4 (H.264 High, yuv420p, AAC) und kapitel.json
```

`--nur=scannen,lesen` nimmt einzelne Szenen. Alles unter `_roh/` bleibt außerhalb von Git.

**Musik (Klaus 2027-01-01):** zwei Stücke, die Klaus ausgesucht hat, hintereinander; keine Datei davon liegt im Depot.
A (234 s, 104 Schläge je Minute) und W (die Musik des Werbevideos, 188 s, 128 Schläge je Minute), beide mit einem
Musikwerkzeug erzeugt (HS-VIDEO hat die Dateien). Die Musikspur wird vorab als eine WAV-Datei in Filmlänge gebaut und
dem Schnitt ohne Schleife übergeben:

```
MUSIK=/pfad/musik-voll.wav MUSIK_LAUT=1 MUSIK_SCHLEIFE=aus node docs/erklaervideo/schnitt.mjs quer
MUSIK=/pfad/musik-kurz.wav MUSIK_LAUT=1 MUSIK_SCHLEIFE=aus node docs/erklaervideo/schnitt.mjs kurz
```

- Volle Fassung: 0–223,6 s A ab 0 (klingt 1,8 s aus) · 223,6–389,7 s W ab 20,9 s (dort ist es voll da; sein eigener
  Schluss fällt auf das Ende des Kapitels „Stapel prüfen“) · ab 389,85 s A ab 80,8 s bis zu seinem Schluss, der auf das
  Filmende fällt. Die Stücke liegen nie übereinander, die Lücken sind kürzer als 0,4 s.
- In A steht bei 190,5 s ein ganzer Takt Pause (2,3 s). Er ist herausgenommen (es bleiben 0,36 s), damit es nicht nach
  einem Aussetzer klingt.
- Kurzfassung: nur A, die ersten 48,5 s, dann in ganzen Takten weiter mit dem Schlussteil (ab 193,7 s); der Schlussakkord
  fällt auf die Schlusskarte.
- Lautheit wie vorher mit „Friends“: rund −17,5 LUFS (A um 4,2 dB, W um 3,7 dB leiser gestellt), darum `MUSIK_LAUT=1`.
- Bis 2027-01-01 lief „Friends“ (aus den sechs alten Videos zurückgerechnet, Schleife 121 s → 49 s). Der Schnitt kann
  das weiter (ohne `MUSIK_SCHLEIFE=aus`).

## Was gestellt ist

- **Übersetzer und Mikrofon:** Der Test-Browser hat weder einen Übersetzer noch eine Spracherkennung. Die Übersetzung des
  Beispielformulars ist von Hand hinterlegt (`uebersetzung.json`, wie im bisherigen Video), gesprochen wird über
  `window.__sag`. Die App selbst rechnet alles Übrige (Seitenaufbau, Felder, Aufteilung in Teile).
- **Daten:** die erfundenen Demo-Dokumente der App (`native/demo/`), als gewöhnliche Dokumente in ihre Ordner gelegt, dazu
  das Beispielformular der App (`beispiele/`) und ein erfundenes Handbuch. Stapel, Formular und Handbuch kommen im Film dazu.
- **Gerät:** Im Browser läuft kein Android. Ablage im Tresor, Version und Teilen sind nachgestellt
  (`tools/native/ablage-stellen.mjs`, Ordnername „Workflow PDF Pro“). Am Gerät ist damit nichts geprüft.
- **Copilot:** Er baut sich nur im obersten Fenster auf. Nur für die Aufnahme liefert `aufnahme.mjs` die Datei
  `pro-copilot.js` ohne diese eine Bedingung aus; der Bau bleibt unverändert. Gezeigt wird nur, was die App selbst
  rechnet (das Auge mit der Maske); es gibt keine KI-Antwort im Film.
- **Datumsfelder** stehen nur mit `LANG=de_DE.UTF-8` für den Browser als TT.MM.JJJJ da (`--lang` allein reicht nicht).

## Beim Drehen gefunden

- **Scan mit „Durchsuchbar (OCR)“:** Das Testfoto wird ungenau gelesen, und die App meldet danach ihren eigenen Scan als
  „Verdächtiger Inhalt: Unsichtbarer Text im PDF“ (3 von 114 Wörtern der Textebene nicht auf der Seite zu sehen) und
  öffnet den Prüfbericht. Im Film ist der Haken deshalb aus; die Texterkennung zeigt das Kapitel „Lesen“. Nicht an
  einem echten Foto nachgestellt.
- Nach dem Scannen nahm die App den ersten Tipp auf „Zurück“ einmal nicht an (die Prüfung lief noch); das Drehbuch
  tippt dann noch einmal.

## Grenzen

Nur Deutsch, nur quer. Am Tablet und am Handy nicht angesehen. Länge 9:00 (das alte Video: 4:34). Das Zusammenfügen der
übersetzten Teile („Ordner ausgeben“) wird gesagt, nicht gezeigt. In 480p sind Eröffnung, Bandtext und Dokumente gut
lesbar, die kleinsten Beschriftungen der Werkzeugleiste nur noch knapp.

Nachdreh 2027-01-01 (Klaus: nichts soll wegfallen): Felder mit dem Finger verschieben (Kapitel Ausfüllen) und der Rückweg
der Einträge ins deutsche Original (Kapitel Übersetzen) sind wieder drin. Beim Ordnen stimmen Bild und Zahl: zwei gewählt,
zwei verschoben. Vorher zog die Aufnahme zu langsam; die App nimmt beim Ziehen Karten mit, auf denen der Zeiger 250 ms
verweilt. Ein Feld bewegt sich beim ersten Anfassen nicht (Fehler in der Konsole, an HS-WPP gemeldet); die Hand tippt es
darum erst an und zieht dann.

## Kurzfassung

`kurz.mjs` schneidet aus derselben Aufnahme eine Kurzfassung (1:28, Kennung `workflow-pdf-pro-kurz-entwurf`): Titel, die
sieben Punkte, je Punkt ein Ausschnitt von 5 bis 8 Sekunden (dazwischen 0,3 s weich überblendet), Schlusskarte „Das ganze Handbuch: 9 Minuten, mit Kapiteln“
(eigene Szene `kurzschluss`). Die Ausschnitte stehen als Sekunden des ganzen Videos in `FENSTER`; nach einer neuen
Aufnahme müssen sie nachgezogen werden. Kapitel in `kapitel-kurz.json`.

```
node docs/erklaervideo/aufnahme.mjs --nur=kurzschluss
node docs/erklaervideo/kurz.mjs
MUSIK=/pfad/musik-kurz.wav MUSIK_LAUT=1 MUSIK_SCHLEIFE=aus node docs/erklaervideo/schnitt.mjs kurz
```
