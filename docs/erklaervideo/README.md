# Erklärvideo Workflow PDF Pro

Klaus (2027-01-01, über HS-VIDEO): Erklärvideo neu, „neue Bildschirmfotos … die neuen Punkte mit anführen … mit dem
Finger und wie sie bedient wird … im selben Stil“.

**Stand: Entwurf, nicht freigegeben.** Quer, 5:45, aufgenommen in 1920×1080 mit der App **1.0.42** (`www`-Bau dieses
Depots). Der Entwurf zum Ansehen liegt auf der Videoseite in drei Fassungen: `workflow-pdf-pro-erklaervideo-entwurf` (720p),
`…-entwurf-1080p` und `…-entwurf-480p` (H.264 High, Level höchstens 4.1, yuv420p, 30 Bilder/s, AAC, `+faststart`). Das bisherige Erklärvideo (`workfloh-pdf-erklaervideo-*`, gebaut in
Workfloh-PDF-Page) ist unverändert; keine Links sind umgestellt.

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

Kapitel: Titel · 1 Bibliothek · 2 Scannen · 3 Lesen (Texterkennung, Suche, Prüfpunkt) · 4 Markieren · 5 Text ändern ·
6 Ausfüllen (mit Unterschrift und Ausgabe) · 7 Seiten · 8 Stapel prüfen · 9 Copilot ✦ (Maske) · 10 Tresor & Sicherung ·
11 Und noch mehr (vier Sprachen, Diktieren, Demo-Modus, Android und Windows, „Workflow PDF“ ohne Pro im Browser) · Schluss.

## Neu bauen

```bash
npm ci && npm run build:web
export WFP_CHROMIUM=/pfad/chrome                       # wenn Playwright keinen eigenen Browser findet
node docs/erklaervideo/foto-bauen.mjs                  # einmal
node docs/erklaervideo/aufnahme.mjs --dev              # ohne Aufnahme: ein Standbild je Bandtext nach _roh/dev
node docs/erklaervideo/aufnahme.mjs                    # ganzer Film, knapp 6 Minuten in Echtzeit
MUSIK=/pfad/friends.wav MUSIK_LAUT=1 node docs/erklaervideo/schnitt.mjs quer
# → _roh/quer/workflow-pdf-pro-erklaervideo.mp4 (H.264 High, yuv420p, AAC) und kapitel.json
```

`--nur=scannen,lesen` nimmt einzelne Szenen. Alles unter `_roh/` bleibt außerhalb von Git.

**Musik:** „Friends“ wie im bisherigen Erklärvideo. Die Datei liegt in keinem Depot (Pixabay erlaubt sie im Video, nicht
als Datei zum Weitergeben). Für den Entwurf ist sie aus den sechs bisherigen Videos in `Workfloh-PDF-Page/assets`
zurückgewonnen: je Abtastwert der mittlere der sechs Werte, damit fallen die Klicks weg (so auch am 2026-10-22). Sie ist
dort schon auf 0,75 gestellt, darum `MUSIK_LAUT=1`. Die Schleife (121 s → 49 s, 1,2 s überblendet) ist die des alten
Schnitts. Gemessen am Entwurf: kein Halbsekunden-Fenster unter −40 dB, keine schwarzen Bilder.

## Was gestellt ist

- **Daten:** nur die erfundenen Demo-Dokumente der App (`native/demo/`), als gewöhnliche Dokumente in ihre Ordner gelegt.
  Stapel und Formular kommen erst im Film dazu.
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

Nur Deutsch, nur quer. Am Tablet und am Handy nicht angesehen. Länge 5:45 (das alte Video: 4:34). Übersetzen ist nur
noch eine Folie, kein eigenes Kapitel. In 480p sind Bandtext und Dokumente gut lesbar, die kleinsten Beschriftungen der
Werkzeugleiste nur noch knapp.
