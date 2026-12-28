# Suche in der Bibliothek: Wörter und Bedeutung

Klaus, 25.12.2026: Die Suche nach Bedeutung läuft nach **jeder** Wortsuche, auch wenn ein Wort schon etwas getroffen hat. Alltagswörter
wie „Krankschreibung“ finden die „Arbeitsunfähigkeitsbescheinigung“.

## Was geschieht

1. **Wörter.** Der Kern (ab 1.2.18) sucht in Namen, Ordnern, Feldern und Seitentext. Füllwörter („ich suche meine …“) zählen nicht. Eine Liste
   von Alltagswörtern (`assets/alltagswoerter.js`, Quelle Familienakte, gepinnt) übersetzt „Krankschreibung“, „gelber Schein“ und andere in die Wörter der Unterlagen.
   Oben steht, was das Gesuchte **ist** (Name), darunter, was es nur erwähnt.
2. **Bedeutung.** Ist sie eingeschaltet, rechnet dieselbe Frage danach noch einmal nach Bedeutung und ergänzt die Liste. Neu gezeichnet wird nur, wenn
   sich die Reihenfolge ändert und weder Finger noch Maustaste unten ist.
3. **Ein Zeichen im Suchfeld** (seit 1.0.40, Klaus 28.12.2026, Vorbild Mein Rezeptbuch; `native/native-sinn.js`, gemeinsamer Baustein `native/pro-zeichen.js`): ein Lämpchen links vom Mikrofon, sonst nichts, kein Kasten und keine Zeile
   (`#bedeutungLeiste` und `[data-bed-angebot]` des Kerns bleiben unsichtbar). Grau = aus, rot = an, Ring = lädt oder ordnet ein, roter Punkt = es ging etwas schief.
   Der erste Tipp sieht nach, ob es auf dem Gerät geht (WebAssembly, Arbeitsspeicher ab 2 GB, rund 300 MB frei, Netz), und nennt sonst den Grund in einem Satz. Geht es, kommt **eine** Frage mit
   „Laden · 135 MB“. Das Modell wird nur nach diesem Tipp geladen. An → Tipp schaltet aus. Beim Einordnen bietet der Tipp „Anhalten“, beim Fehler „Erneut versuchen“.
4. **Modell schon auf dem Gerät:** keine Frage. Die Suche nach Bedeutung geht bei der ersten Suche von selbst an, nur mit dem Modell vom Gerät, nie aus dem Netz. Beim Öffnen startet nichts.
   Wer sie selbst ausgeschaltet hat (`EINST.bedeutung === false`), dem schaltet die App sie nicht wieder ein; ein Tipp genügt dann.

## Einordnen

- Einmal eingeschaltet, bleibt es an, auch nach dem Neuladen. Neue und geänderte Dokumente ordnet die App still ein: kein Balken, keine Mitteilung, keine Frage.
- „Abbrechen“ hält an, bis man wieder „Einordnen“ tippt; das gilt auch nach dem Neuladen.
- Sind noch nicht alle eingeordnet, steht unter den Treffern „n von m Dokumenten …“.
- Das stille Einordnen wartet, solange etwas anderes rechnet oder jemand die App bedient: `window.WFPEinordnenPause()` in `native/native-hintergrund.js`
  (Hintergrundaufgaben, „Stapel prüfen“ und Ablegen, Texterkennung, Tippen und Wischen).
- Liegt das Modell in der Ablage „KI-Modelle“ und ist sie nicht erreichbar (Karte abgezogen, Ordner nicht mehr freigegeben), bleibt die Suche nach Bedeutung aus.
  Es wird nie ungefragt neu geladen.
  - **„Nicht erreichbar“ ist nicht „fehlt“** (für 1.0.37): das Plugin meldet beides als „Datei nicht da“. Unterschieden wird an den Ordnern `Bedeutungsmodelle` und
    `Whisper-Sprachmodelle`, die jede App beim Wählen anlegt. Ist keiner zu sehen, bleibt gemerkt, was dort lag; das Angebot heißt „Nachsehen“ und daneben „Neu laden“.
  - Beim Zurückkommen in die App sieht sie von selbst nach und macht weiter. Vorher vergaß sie die Ablage und bot 135 MB zum Laden an.
  - Ein Modell, das eine andere Pro-App dorthin gelegt hat, wird beim Start erkannt, auch wenn hier noch nichts gemerkt ist.
  - Eine leere Prüfsumme heißt „nicht lesbar“ und löscht nie eine Datei.
- Eine neue Fassung der App lässt das Modell liegen: der Service Worker räumt nur die eigenen alten Schalen weg (Probe I mit echtem Worker).

## Viele Dokumente

Der Kern zeichnet sofort nur die ersten Karten und legt den Rest in Stücken nach (`data-karten-offen` am `#dokGitter`, Marke `[data-karten-rest]`).
Regeln für die Hülle, damit 500 Dokumente bedienbar bleiben:

- `native-karten.js` fasst nur Karten an, an denen sich etwas geändert hat, zuerst die sichtbaren, den Rest in Stücken von 12 ms (`zieht()` ist währenddessen wahr).
- Solange der Kern nachlegt, zählen Änderungen in den Karten nicht (`WPPKarten.still`); nimmt er die Marke weg, läuft ein voller Durchgang.
- Beobachter über die ganze Seite (`native-bibliothek.js`, `pro-copilot.js`) lassen diesen Nachzug und die unsichtbare Leiste des stillen Einordnens aus.
- „älteste zuerst“ dreht der Kern beim Zeichnen um (`window.WFPListeUmgedreht`), nie die Hülle im fertigen Raster.
- Der ✦-Knopf sucht seine freie Stelle ohne die Karten zu durchsuchen (`ausserKarten`).

## Grenzen

- Die Bedeutung allein reicht für ganze Fragen, nicht sicher für ein einzelnes Wort: Ohne die Liste der Alltagswörter kann bei „Krankschreibung“ etwas anderes oben stehen.
- Die Liste kennt nur Deutsch.
- Auf einem sehr langsamen Gerät kann die erste Suche in 500 Dokumenten kurz stocken (gemessen auf ein Viertel gedrosselt: bis etwa 0,4 Sekunden).
- Die Ablage ist nur gestellt geprüft; ob Android bei abgezogener Karte immer so antwortet wie das nachgebaute Plugin, ist am Gerät nicht gemessen.
- Löscht jemand den ganzen Ordner „KI-Modelle“, sagt die App ebenfalls „nicht erreichbar“; „Neu laden“ oder eine neue Ablage hilft.
- In der Web-Version braucht das Modell beim Einschalten Internet.

Proben: `npm run test:suche`, Gegenprobe `npm run test:suche-gegenprobe`.

## Wo Modul 03 das Modell „auf dem Gerät“ findet (28.12.2026, am Code geprüft, ab Kern 1.2.22)

Modul 03 sieht in zwei Orten nach: im Zwischenspeicher der WebView (`transformers-cache`, alle vier Dateien) und bei der App selbst. Der zweite Weg gilt nur unter `localhost`.

- **Windows** (`tauri.localhost`): liefert kein Bedeutungsmodell mit und hat keine Ablage „KI-Modelle“. Ein Modell liegt dort immer im Zwischenspeicher, und der gilt unter jeder Adresse: keine überflüssige Frage, kein Netz.
- **Android** (`localhost`): liest aus der Ablage über `/_modellablage/…`; wird als mitgeliefert erkannt.
- ⚠ Bekommt Windows einmal eine Ablage oder ein mitgeliefertes Modell, erkennt Modul 03 es unter `tauri.localhost` **nicht** (nachgestellt: „Das Modell liegt nicht auf dem Gerät“). Dann muss vorher Modul 03 in Sage diese Adresse kennen.

Probe `test-suche-bedeutung` K, mit dem echten Modul 03 und gestellter Rechenbibliothek.
