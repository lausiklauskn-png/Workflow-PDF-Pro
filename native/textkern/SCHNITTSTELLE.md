# „Text ändern“ – gemeinsamer Baustein

Eingabe: Bytes einer PDF, eine Zeile, neuer Text. Ausgabe: **neue Bytes**. Der Baustein speichert nichts, ändert die Eingabe nicht, kennt keine App und braucht kein Netz. Akten legen das Ergebnis als neue, mit dem Original verknüpfte Fassung ab (`vorher` = SHA-256 des Ausgangsstands).

Laden (klassische Skripte oder `import` nur wegen der Wirkung, sie setzen `globalThis.WFP…`): `text-kern.js`, `text-bild.js`, `text-aendern.js`, im Browser dazu `text-umgebung.js`. Vorher `globalThis.PDFLib` setzen (pdf-lib). Nur `text-umgebung.js` benutzt das DOM.

```js
const U = WFPTextUmgebung.browser({ schriften: new URL('textkern/schriften/', location.href).href });
const r = await WFPTextAendern.zeilen({ bytes, seite: 0, woerter, gelesen });      // r.zeilen, r.mass, r.grund, r.zu (geschützt)
const e = await WFPTextAendern.aendern({ bytes, seite: 0, zeile: r.zeilen[3], neu: 'Mit besten Grüßen', woerter, gelesen, zeilen: r.zeilen }, U);
// e.bytes, e.vorher, e.nachher, e.art, e.woerter (neue Wörter der Seite), e.hinweise, e.verloren
```

| Aufruf | Wirkung |
|---|---|
| `zeilen({ bytes, seite, woerter?, gelesen?, mass? })` | Zeilen mit `text`, `art`, `lage` (`x y b h` in % der angezeigten Seite, `winkel` in Grad), `schrift`, `farbe`, `hoehe`. `art`: `text` (echter Text) · `scan` (Bild mit gelesenem Text) · `bild` (nur mit dem Notweg) |
| `aendern({ …, zeile, neu, eng?, alsBild? }, U)` | ändert den **sichtbaren** Text: Textoperatoren bzw. Schriftpunkte im Scan **und** die unsichtbare Textschicht. Es entsteht kein Textfeld |
| `berichtigen({ …, zeile, neu }, U)` | berichtigt **nur die Textschicht** (Verleser); das Bild bleibt Punkt für Punkt gleich. Ohne Textschicht in der Datei bleiben die Bytes gleich, nur `woerter` ändern sich (`geschichtet: false`) |
| `unterschrieben(bytes)` | digital unterschrieben? Vor dem Ändern warnen, danach ist die Unterschrift ungültig |
| `woerterVon(bytes, seite, U)` | Wörter aus der Textschicht |

`woerter`: `[[text, x %, y %, breite %, höhe %], …]` der angezeigten Seite, `gelesen: true`, wenn sie aus der Texterkennung stammen.

**Fehler** (nichts ist dann geändert): `.zuLang` – mit `.moeglich = { eng, klein }` passt es kleiner gesetzt: die Person fragen, dann mit `eng: true`; ohne: kürzen lassen · `.zeichen` – Zeichen, die keine Schrift hat: nennen, nie still ersetzen · `.unsicher` – Grund, warum es einzeln nicht geht: Notweg anbieten (`alsBild: true`, die Seite wird zum 200-dpi-Bild, der übrige Text liegt unsichtbar darüber) · „encrypt“ im Text – geschützte PDF.

**`hinweise`:** `anhang`, `notiz` – dort steht der alte Wortlaut noch (gehört der Person, wird nicht angetastet). Titel, XMP und Lesezeichen zieht der Baustein selbst mit, wenn der alte Text auf keiner Seite mehr steht.

**Umgebung `U`:** `schrift(stil) → Bytes` (Dateiname: `WFPTextAendern.schriftDatei(stil)`), dazu für Scans, Notweg und Bildvergleich `zeichnen(bytes, seite, mass)`, `leinwand(b, h)`, `gesicht(stil)`, `jpeg(leinwand, güte)`. In Node reicht `schrift`: dann gehen echter Text und Textschicht, geprüft wird nur der Text, nicht das Bild.

**Vor der Rückgabe geprüft:** alter Text weg, neuer lesbar, außerhalb der Stelle kein Bildpunkt anders. **Grenzen:** Zeile für Zeile, kein Umbruch in eine neue Zeile; Arabisch/Hebräisch/Chinesisch ohne Ersatzschrift; Schrift am Scan ist geraten (zehn Kandidaten).

Dateien, Prüfsummen, Lizenzen, Liste der Apps: `HERKUNFT.json` (`node tools/native/textkern-pins.mjs`).
