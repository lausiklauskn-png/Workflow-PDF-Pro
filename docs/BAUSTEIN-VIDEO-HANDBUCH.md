# Baustein „Video-Handbuch“ für alle Apps

Klaus, 01.01.2027: das Erklärvideo als Handbuch. In der Hilfe eine Liste der Kapitel statt des alten Videos, oben auf der Seite eine kleine Strich-Kamera, die das Kapitel zur offenen Ansicht zeigt.
Quelle ist dieses Repo, Pin `native/pro-video-handbuch-herkunft.json`; Kopien nie von Hand ändern.

| Datei | Inhalt |
|---|---|
| `native/pro-video-handbuch.js` | `window.FPVideoHandbuch`, Fassung 3 (Rahmen = Bild 16:9, 40 px Bedienzeile, 60 px Reihe der Kapitel; die Videoseite füllt genau das). Reines Skript, kein Framework |
| `native/pro-video-handbuch.css` | Aussehen. Farben `--fpv-haupt`, `--fpv-tinte`, `--fpv-leise`, `--fpv-linie`, `--fpv-flaeche`, Ebene `--fpv-ebene` |
| `tools/native/test-video-handbuch.mjs` | eigene Probe im Browser, ohne die App, Videoseite gestellt (82 Prüfungen) |

## So soll es sein

- **Eine Kamera** oben (≥ 24 × 24), nur zu sehen, wenn es zur offenen Ansicht ein Kapitel gibt. Verdeckt eine Ansicht den Kopf (Scanner), trägt sie die Kamera selbst.
- **Nichts ohne Tipp aus dem Netz.** Ein Tipp auf die Kamera holt die Kapitelliste (`videos.json`, rund 60 KB) und spielt gleich ab dem passenden Kapitel. Datenmenge und „nur Deutsch“ stehen unter dem Bild.
- **Die ganze Videoansicht im kleinen Fenster** (Klaus 02.01.2027): alle Kapitel lassen sich dort antippen, der Balken geht über das ganze Video. Nie `abschnitt=1`, das hielte am Ende des Kapitels an. Mehrere Kapitel zur Ansicht: es beginnt beim ersten, das es gibt – das wichtigste zuerst nennen.
- Das Fenster bleibt vorn, auch wenn die Ansicht wechselt; ein Tipp auf die Kamera springt dann zum neuen Kapitel, noch einer schließt. Verschiebbar, an der Ecke größer und kleiner zu ziehen; am Handy unter der Zeile mit der Kamera, damit Kopf, × und Zurück der App frei bleiben (Hinweis der Privatakte). „Im Browser öffnen“ steht immer da.
- Fest in der App stehen nur die Kennungen. Titel, Zeiten und Größen kommen aus der Liste. Kennungen werden auf der Videoseite nie umbenannt.

## Anschluss

```js
const v = FPVideoHandbuch.einrichten({
  video: 'familienakte-erklaervideo',             // Kennung in videos.json
  ansicht: () => ['lesen', 'markieren'],          // Kapitel der offenen Ansicht, leer = keine Kamera
  coep: () => true,                               // trägt die eigene Seite COEP? (Apps mit mehreren Rechenkernen)
  rahmen: () => true });                          // freiwillig: false = nie ein Rahmen, immer der Browser
kopf.append(v.kamera());                          // nach jedem Wechsel der Ansicht v.zeigen()
scannerKopf.append(v.kameraFuer(['scannen']));    // Ansicht, die den Kopf verdeckt
v.liste(hilfeDialog, () => hilfeSchliessen());    // Abschnitt für die Hilfe
v.zu();                                           // Androids Zurück: zuerst das kleine Fenster
```

Beispiel: `native/native-video-handbuch.js`.

## Was die Hülle erlauben muss

- **Platz unten:** liegt eine Leiste des Systems über der Seite, muss die App ihre Höhe nennen: `--sicher-unten` (alle Pro-Apps) oder `--unten-frei` (Familienakte). Sonst steht das Fenster halb dahinter (Befund Klaus, DeX, 02.01.2027).
- **Android:** Der WebViewClient muss die Videoseite im Rahmen laden lassen (`VideoRahmen.java`), die App selbst wird nie weggeleitet. Die Brücke gibt es im Rahmen nicht.
- **Windows:** `frame-src` der CSP um `https://lausiklauskn-png.github.io` ergänzen.
- **Datenschutztext** ergänzen (Vorlage `native/datenschutz-app.html`, A8).
- Seiten mit COEP brauchen `<iframe credentialless>`; das kennt nur Chromium. Kann es der Browser nicht, zeigt der Baustein nur „Im Browser öffnen“.

## Übernehmen

Die drei Dateien und den Pin byte-gleich kopieren, in der App gegen den Pin prüfen, `node tools/native/test-video-handbuch.mjs` laufen lassen (`BAUSTEIN=<Ordner>`, wenn sie woanders liegen).
**Von Fassung 2 auf 3:** Der Datenschutztext ändert sich (A8: kein zweiter Tipp vor dem Video). `v.auf()` spielt sofort, eine Auswahl im Fenster gibt es nicht mehr; Proben, die auf `.fpv-fenster .fpv-zeile` warten, warten jetzt auf `.fpv-fenster iframe`.
Nach einer Änderung hier: `FASSUNG` erhöhen, `node tools/native/video-pins.mjs --schreiben`.

## Grenzen

- Die Datenmenge ist eine Obergrenze aus den Teilen der kleinsten Fassung, nicht gemessen.
- Das Vollbild der Videoseite gibt es in der Android-WebView nicht; dafür hat das Fenster „Größer“.
- Nur Deutsch. Nicht am Gerät.
