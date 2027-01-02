# Baustein „Video-Handbuch“ für alle Apps

Klaus, 01.01.2027: das Erklärvideo als Handbuch. In der Hilfe eine Liste der Kapitel statt des alten Videos, oben auf der Seite eine kleine Strich-Kamera, die das Kapitel zur offenen Ansicht zeigt.
Quelle ist dieses Repo, Pin `native/pro-video-handbuch-herkunft.json`; Kopien nie von Hand ändern.

| Datei | Inhalt |
|---|---|
| `native/pro-video-handbuch.js` | `window.FPVideoHandbuch`, Fassung 2 (Rahmen = Bild 16:9 und eine Bedienzeile von 2.5rem; die Videoseite füllt genau das). Reines Skript, kein Framework |
| `native/pro-video-handbuch.css` | Aussehen. Farben `--fpv-haupt`, `--fpv-tinte`, `--fpv-leise`, `--fpv-linie`, `--fpv-flaeche`, Ebene `--fpv-ebene` |
| `tools/native/test-video-handbuch.mjs` | eigene Probe im Browser, ohne die App, Videoseite gestellt (58 Prüfungen) |

## So soll es sein

- **Eine Kamera** oben (≥ 24 × 24), nur zu sehen, wenn es zur offenen Ansicht ein Kapitel gibt. Verdeckt eine Ansicht den Kopf (Scanner), trägt sie die Kamera selbst.
- **Nichts ohne Tipp aus dem Netz.** Erster Tipp: die Kapitelliste (`videos.json`, rund 60 KB). Zweiter Tipp: das Video. Länge und Datenmenge stehen vorher da, ebenso „aus dem Internet, nur auf Deutsch“.
- Mehrere Kapitel zur Ansicht: kleine Auswahl, das wichtigste zuerst.
- Das Video läuft in einem kleinen, verschiebbaren Fenster; die App bleibt bedienbar. „Im Browser öffnen“ steht immer da.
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

- **Android:** Der WebViewClient muss die Videoseite im Rahmen laden lassen (`VideoRahmen.java`), die App selbst wird nie weggeleitet. Die Brücke gibt es im Rahmen nicht.
- **Windows:** `frame-src` der CSP um `https://lausiklauskn-png.github.io` ergänzen.
- **Datenschutztext** ergänzen (Vorlage `native/datenschutz-app.html`, A8).
- Seiten mit COEP brauchen `<iframe credentialless>`; das kennt nur Chromium. Kann es der Browser nicht, zeigt der Baustein nur „Im Browser öffnen“.

## Übernehmen

Die drei Dateien und den Pin byte-gleich kopieren, in der App gegen den Pin prüfen, `node tools/native/test-video-handbuch.mjs` laufen lassen (`BAUSTEIN=<Ordner>`, wenn sie woanders liegen).
Nach einer Änderung hier: `FASSUNG` erhöhen, `node tools/native/video-pins.mjs --schreiben`.

## Grenzen

- Die Datenmenge ist eine Obergrenze aus den Teilen der kleinsten Fassung, nicht gemessen.
- Das Vollbild der Videoseite gibt es in der Android-WebView nicht; dafür hat das Fenster „Größer“.
- Nur Deutsch. Nicht am Gerät.
