# Dokumentansicht: was andere Pro-Apps wiederverwenden können (WPP-B2, 22.12.2026)

Ergänzt `docs/UEBERNAHME-ANDERE-APPS.md`. Geändert wird nur an der Quelle, übernommen wird byte-gleich mit Pin.

| Datei | Ohne WPP-Bezug nutzbar? | Braucht |
|---|---|---|
| `native/pro-markieren.js` + `.css` (Fassung 8.1) | ja, wenn die App die Schnittstelle unten **vollständig** liefert (auch `kennung` und `geschlossen`) | `window.PDFLib` (pdf-lib); `window.pdfjsLib` nur für den Filter |
| `native/pro-ziehen.js` | ja | nichts |
| `native/pro-zusammen.js` + `.css` | ja; die Rechnung stammt aus der Familienakte, dort ist die Quelle | `pro-ziehen.js`, pdf-lib |
| `native/native-dokument.js` + `.css` (Leiste, Kopf, Seitenraster, Feld-Editor) | **nein**, hängt am Kern (`window.__wfpdf`, seine Kennungen) | Verhalten nachbauen, nicht kopieren |
| `native/native-ocr.js`: `WPPDateiFolge`, `WPPDocAendern`, `WPPCursorMerken` | nein, Muster übernehmen | – |

## Schnittstelle `WFPMarkieren.binden({ … })`

**Dokument**
- `kennung()` → Kennung des offenen Dokuments oder `null`. Fehlt sie, sucht der Baustein `window.__wfpdf`.
- `bytes()` → die PDF des offenen Dokuments, `Uint8Array`. Bei jedem neuen Stand ein **neues** Objekt; daran erkennt der Baustein die Änderung.
- `seitenInfo()` → `[{ w, h, t }]` je Seite: Größe und Matrix des pdf.js-Viewports bei Maßstab 1.
- `stuecke(i, k)` → für Seite `i` des Dokuments `k`, das inzwischen auch geschlossen sein kann; bei einem Fehler **ablehnen**, nie eine leere Liste liefern (sonst ginge der Strich verloren). Promise mit `[[text, x, y, w, h], …]` in Prozent der Seite (Textschicht oder Texterkennung). Auf schiefen Seiten zusätzlich ein sechstes Feld mit den vier Ecken der Schrift, ebenfalls in Prozent: `[x0,y0, x1,y1, x2,y2, x3,y3]` = oben links, oben rechts, unten rechts, unten links (aus `schrift.ecken` des Lesekerns ab Fassung 3, geteilt durch Breite und Höhe des Bilds). Ohne das Feld bleibt der Kasten gerade.

**Name der App**
- `programm` → Text oder Funktion; steht als Verfasser (`/T`) an jeder Anmerkung. Ohne Angabe „Workflow PDF Pro“.
- `WFPZusammen.seitenZusammenfuegen(quellen, liste, pdfLib, programm)` schreibt den Namen als Producer und Creator („… · zusammengeführt“); ohne Angabe steht dort kein App-Name. `pro-ziehen.js` trägt keinen Namen.
- In WPP steht der Name an einer Stelle (`PROGRAMM` in `native-dokument.js`, überschreibbar mit `window.WPP_PROGRAMM`).

**Anzeige**
- `seitenElemente()` → Seitenelemente mit `data-i` (ab 0), `position: relative`, ohne Rahmen und Innenabstand.
- `seitenWurzel` → Selektor des Elements, dessen direkte Kinder die Seiten sind (ab Werk `#seiten`); sein Elternelement ist die rollende Fläche.
- `neuZeichnen()`, `zuSeite(i, yProzent)`, `pdf()` (pdf.js-Dokument) – für den Filter und das Springen. `wahlGeaendert()` – Farbe oder Art wurde an der Stelle gewählt.

- **Ebene (ab Fassung 8.1):** Notizblatt und kurze Leiste liegen auf `z-index: var(--pm-ebene, 40)`, der Hinweis mit dem Notiztext eins darüber, das Blatt am Handy auf mindestens 91. Liegt die Dokumentansicht der App höher (z. B. 80), genügt `html { --pm-ebene: 90; }`; den Baustein nicht ändern.
- **Fenster ändert sich (ab Fassung 8.1):** beim Drehen, Klappen, in freien Fenstern und bei offener Bildschirmtastatur (`visualViewport`) rückt das offene Notizblatt von selbst in den sichtbaren Bereich. Das Feld bleibt dasselbe Element, Text, Fokus und Schreibmarke bleiben. Die App muss dafür nichts tun.

**Speichern**
- `speichern(bytes, was, ausgangsBytes)` → Promise. Muss mit einem Fehler **abweisen**, wenn `ausgangsBytes` nicht mehr zum offenen Dokument gehören; der Baustein rechnet dann neu. Nach dem Speichern liefert `bytes()` den neuen Stand, die Seiten werden neu gezeichnet und `neu()` wird gerufen.
- `geschlossen: { lesen(k) → { bytes, seiten } | null, schreiben(k, bytes), folge(k, tun) }` → für ein Dokument, das inzwischen nicht mehr offen ist. `folge` lässt je Dokument nur einen zur Zeit schreiben. Ohne Angabe gilt der Weg von Workflow PDF Pro (`WFP.DB`).
- In den Akten bleibt das Original unverändert: dort legt `speichern` eine neue, verknüpfte Fassung an, und `kennung()` meint diese Fassung.

- `abgelegt(k, vorher, nachher, ops)` → freiwillig: gerufen, nachdem Schritte für Dokument `k` gespeichert sind. Für Apps, die weitere Fassungen derselben Datei aufheben: eine entfernte oder geänderte Notiz (`ops` mit `weg`, `alles`, `aendern`) dort ebenso entfernen.
- `notstand: { merken(eintrag) → Schlüssel, druck(schlüssel, abdruck), weg(schlüssel[]), lesen() → Einträge, ersetzen(schlüssel, { op }) }` → freiwillig, empfohlen: hält angenommene, noch nicht gespeicherte Schritte fest, falls die App beendet wird. Einträge tragen `{ k, op, wo, seiten, druck }`, beim Lesen zusätzlich `nr` = Schlüssel; nur eigene Ablage und keine Schritte einer noch laufenden Sitzung liefern. `nachtragen()` → `{ eingetragen, abgelehnt: [{ nr, k, seiten, grund, passt }] }`; Abgelehntes bleibt liegen, die App sagt es und ruft `nochmal(nr[])` oder nach Bestätigung `verwerfen(nr[])`. Scheitert ein Schritt im laufenden Betrieb: `geblieben(liste)`, gleiche Form. `stuecke(i, k)` wirft bei Lesefehlern (nie `[]`) und liest auch das geschlossene Dokument `k`. Einträge enthalten keinen Seitentext; die App löscht sie mit, wenn das Dokument gelöscht wird, und ruft `nachtragen()` erst auf, wenn pdf-lib geladen ist. Mit `ersetzen` (nur wenn der Eintrag noch da ist) hebt der Baustein ab Fassung 8 auch den Notiztext während des Schreibens als Entwurf auf; ohne die Methode entfällt nur der Entwurf. Vorlage `stricheNotstand` in `native-dokument.js`.
- Die App ruft nach dem Start `nachtragen()` (erst wenn ihre Ablage offen ist) und vor dem Sperren sowie im Hintergrund `sichern()`.

**Rückgängig**
- `meldung(text, rueck?)` → Hinweis; mit `rueck` ein Knopf „Rückgängig“, der `rueck()` ruft. Dokument und Seiten prüft der Baustein selbst, Strg+Z auch. Der Hinweis trägt `role="status"`.

**Zurück kommt** `modus('markieren' | 'radieren' | 'kopieren' | 'notiz' | null)`, `farbe`, `unterstreichen`, `neu`, `ruhe` (wartet, bis alles gespeichert ist – vor dem Ordnen von Seiten), `rueckgaengig`, `filter`, `zaehlen`, `springen`, `farbeLoeschen`, `alleLoeschen`, `marken`.

Die sichtbaren Texte sind deutsch; WPP übersetzt sie über `native-texte.js`.

## Muster, die mitgehören
- „Rückgängig“ gilt nur für das Dokument und den Stand, zu dem es gehört.
- Nach jedem Warten vor dem Schreiben prüfen: noch dasselbe Dokument, noch dieselben Bytes?
- Seitenraster: zweiter Tipp auf „Seiten“, Zurück und Doppeltipp auf eine Seite übernehmen wie „Fertig“; nur × und Esc verwerfen.
- Doppeltipp zum Vergrößern (1.0.38): Ein Finger meldet ihn zweimal, als zweites `pointerup` und gleich darauf als `dblclick`. Wer auf beides hört, wertet das `dblclick` nach einem Finger-Doppeltipp nicht noch einmal (`fingerDoppel` in `native-dokument.js`), sonst springt die Ansicht zurück.
- Nur eine Leiste am unteren Rand zugleich.

Proben: `test-markieren-abnahme.mjs` (A, G: eine App, die abweist), `test-dokument-neu.mjs`, `test-dokument-131.mjs`.
