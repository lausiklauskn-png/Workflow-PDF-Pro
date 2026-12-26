# Suche in der Bibliothek: Wörter und Bedeutung

Klaus, 25.12.2026: Die Suche nach Bedeutung läuft nach **jeder** Wortsuche, auch wenn ein Wort schon etwas getroffen hat. Alltagswörter
wie „Krankschreibung“ finden die „Arbeitsunfähigkeitsbescheinigung“.

## Was geschieht

1. **Wörter.** Der Kern (ab 1.2.18) sucht in Namen, Ordnern, Feldern und Seitentext. Füllwörter („ich suche meine …“) zählen nicht. Eine Liste
   von Alltagswörtern (`assets/alltagswoerter.js`, Quelle Familienakte, gepinnt) übersetzt „Krankschreibung“, „gelber Schein“ und andere in die Wörter der Unterlagen.
   Oben steht, was das Gesuchte **ist** (Name), darunter, was es nur erwähnt.
2. **Bedeutung.** Ist sie eingeschaltet, rechnet dieselbe Frage danach noch einmal nach Bedeutung und ergänzt die Liste. Neu gezeichnet wird nur, wenn
   sich die Reihenfolge ändert und weder Finger noch Maustaste unten ist.
3. **Ausgeschaltet:** bei jeder neuen Suche ein Angebot unter den Treffern. „Später“ gilt, solange an derselben Suche weitergetippt wird.
   Das Modell wird **nur nach einem Tipp** geladen.

## Einordnen

- Einmal eingeschaltet, bleibt es an, auch nach dem Neuladen. Neue und geänderte Dokumente ordnet die App still ein: kein Balken, keine Mitteilung, keine Frage.
- „Abbrechen“ hält an, bis man wieder „Einordnen“ tippt; das gilt auch nach dem Neuladen.
- Sind noch nicht alle eingeordnet, steht unter den Treffern „n von m Dokumenten …“.
- Das stille Einordnen wartet, solange etwas anderes rechnet oder jemand die App bedient: `window.WFPEinordnenPause()` in `native/native-hintergrund.js`
  (Hintergrundaufgaben, „Stapel prüfen“ und Ablegen, Texterkennung, Tippen und Wischen).
- Liegt das Modell in der Ablage „KI-Modelle“ und fehlt sie (Karte abgezogen), bleibt die Suche nach Bedeutung aus und das Angebot steht wieder da.
  Es wird nie ungefragt neu geladen.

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
- In der Web-Version braucht das Modell beim Einschalten Internet.

Proben: `npm run test:suche`, Gegenprobe `npm run test:suche-gegenprobe`.
