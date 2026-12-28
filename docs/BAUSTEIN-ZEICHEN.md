# Baustein „Lämpchen und Diskette“ für alle Pro-Apps

Klaus, 28.12.2026: keine Hinweiszeilen mit Knöpfen über den Unterlagen. „Einfach nur ein kleines Zeichen“ für die Suche nach Bedeutung, „eine Diskette, das kennt jeder“ fürs Sichern. Die anderen Pro-Apps sollen
genauso aussehen. Quelle ist dieses Repo, Pin `native/pro-zeichen-herkunft.json`; Kopien nie von Hand ändern.

| Datei | Inhalt |
|---|---|
| `native/pro-zeichen.js` | `window.ProZeichen`, Fassung 1. Reines Skript, kein Framework, kein Netz |
| `native/pro-zeichen.css` | Aussehen der beiden Zeichen und der einen Frage. Farben über `--pz-an`, `--pz-aus` |
| `tools/native/test-pro-zeichen.mjs` | eigene Probe im Browser, ohne die App (48 Prüfungen, auch mit hart beendetem Browser) |

## So soll es aussehen

- **Lämpchen im Suchfeld**, links vom Mikrofon. Grau = aus, rot = an, Ring = lädt oder ordnet ein, roter Punkt = es ging etwas schief. Kein Kasten, keine Zeile, kein Text daneben.
  Der erste Tipp prüft das Gerät (WebAssembly, Arbeitsspeicher, freier Platz, Netz) und fragt **einmal** mit der Größe. Geht es nicht, steht der Grund in einem Satz da. Liegt das Modell schon auf dem Gerät, kommt keine Frage.
- **Diskette fürs Sichern** im Aufklappfeld oder Menü oben, ganz vorn. Rot, wenn eine Sicherung empfohlen ist; dann trägt auch der Aufklapp-Knopf einen roten Punkt. Ein Tipp öffnet den vorhandenen Sichern-Dialog mit
  „Wohin sicherst du?“. Kein „Später“, kein ×, kein Erklärsatz (Klaus: „Muss man ihm nicht erklären“).
- Die bisherigen Zeilen („Die letzte Sicherung ist … Tage alt“, „Auch nach Bedeutung suchen?“) entfallen ganz.

## Anschluss

```js
const z = ProZeichen.sinn({
  stand: () => ({ art: 'aus', prozent: 0, grund: '' }),   // 'aus' | 'laedt' | 'ordnet' | 'bereit' | 'fehler'; stilles Einordnen als 'bereit' melden
  liegtDa: async () => false,        // Modell vollständig auf dem Gerät? Nur nachsehen, nie laden
  einschalten: (laden) => {},        // laden = true: die Person hat zugestimmt · false: nur mit dem Modell vom Gerät
  ausschalten: () => {}, anhalten: () => {}, nochmal: () => {},
  ablageZu: () => false, nachsehen: async () => false,   // freiwillig: Modell-Ablage auf einer gezogenen Karte
  freierPlatz: async () => 9e9,      // freiwillig: freie Bytes laut nativer Hülle, sonst fragt der Baustein den Browser
  toast: (text) => {}, groesseMb: 135, brauchtMb: 300, von: ['family-projekt.de', 'Hugging Face'] });
mikrofon.before(z.knopf);            // nach jeder Änderung des Zustands z.zeigen()
z.einschaltenVonSelbst();            // bei der ersten Suche, nur wenn die Person nicht selbst ausgeschaltet hat; lädt nie

ProZeichen.diskette(knopf, { faellig: true, tage: 19 });   // tage: null = noch keine Sicherung; ohne knopf entsteht einer
const s = ProZeichen.gesichert({ datenbank: 'XySicherungStand1', schluessel: 'xy_sicherung_zuletzt' });
await s.merken(new Date().toISOString());                  // erst, wenn die Sicherung geschrieben UND nachgelesen ist
if (await s.nachsehen()) erinnerungNeuZeichnen();           // beim Start
```

Beispiel: `native/native-sinn.js` (Lämpchen), `kachel()` in `native/native-bibliothek.js` (Diskette), `native/native-sicherung.js` (Datum).

## Regeln

- **Das Datum der Sicherung nie allein im `localStorage`.** Endet die App kurz nach dem Sichern, etwa durch eine Aktualisierung, geht es verloren, und sie mahnt gleich wieder (Klaus am Gerät, 1.0.38). Gemessen: 1 s nach dem Schreiben weg,
  nach vielen früheren Schreibvorgängen noch nach 8 s. Jede App, die so merkt, hat denselben Fehler.
- Datenbankname und Schlüssel je App eigen, sonst teilen sich Apps auf derselben Adresse das Datum.
- Texte stehen in DE/EN/RU/AR im Baustein; die Sprache kommt aus `<html lang>`.
- `pro-zeichen.js` vor dem Skript laden, das es benutzt.

## Übernehmen

Die drei Dateien und den Pin byte-gleich kopieren, in der App gegen den Pin prüfen, `node tools/native/test-pro-zeichen.mjs` laufen lassen (`BAUSTEIN=<Ordner>`, wenn sie woanders liegen).
Nach einer Änderung hier: `node tools/native/zeichen-pins.mjs --schreiben`, Fassung im Skript erhöhen.

## Grenzen

- Nur Chromium, nicht am Gerät.
- Chromium nennt mit `navigator.storage.estimate()` den Anteil, den eine Seite haben darf, nicht den wirklich freien Platz. Wer eine native Hülle hat, gibt `freierPlatz` mit.
