// Copilot ✦ · Werkzeuge von Workflow PDF Pro (WPP-B4, 21.12.2026). WPP-eigen, nicht gepinnt.
// Ausgangsstand: Familienakte lib/claudekern/werkzeuge.ts (Prüfsumme in native/ki-kern/HERKUNFT.json › vorlagen) – dieselbe
// Schnittstelle (LESEND, VORSCHLAG, aktiveWerkzeuge, eingabePruefen …), aber die Liste von Workflow PDF: keine Akte, kein
// Postfach, kein Kalender. Lesen ja; alles Ändernde als VORSCHLAG – ausgeführt von der App (selbst, wenn angehakt; sonst erst nach „Übernehmen“). Kein Lösch-Werkzeug.
// Reine Daten und Prüfungen: kein Netz, kein DOM.

export const DOK_KENNUNG = /^D\d{1,4}$/;
/** Feldarten des Kerns (app.js TYPEN), ohne Unterschrift, QR-Code und Kästchen – die füllt der Copilot nie aus. */
export const FELD_TYPEN = ['text', 'datum', 'email', 'tel', 'url', 'kdnr', 'artnr'];
const s = (beschreibung, props, pflicht) => ({ type: 'object', properties: props, required: pflicht, additionalProperties: false });
const str = (d, max) => ({ type: 'string', description: d, ...(max ? { maxLength: max } : {}) });
const zahl = (d) => ({ type: 'integer', description: d, minimum: 1, maximum: 9999 });

export const WERKZEUGE = [
  { name: 'seite_lesen', description: 'Liest den Text einer Seite des Dokuments, das die Person gerade offen hat (ohne Angabe: die Seite, die sie gerade sieht). Scan-Seiten ohne Text liest die App mit ihrer Texterkennung, wenn die Person sie eingeschaltet hat.',
    input_schema: s('', { seite: zahl('Seitennummer, 1 = erste Seite') }, []) },
  { name: 'dokument_lesen', description: 'Liest ein ganzes Dokument (Kennung D1, D2 … aus der Übersicht, der Suche oder aus <offen>). Lange Dokumente kommen gekürzt.',
    input_schema: s('', { kennung: str('Kennung des Dokuments, z. B. D1', 8) }, ['kennung']) },
  { name: 'suchen', description: 'Sucht in der Bibliothek der Person (Name, Ordner, Seitentext) und gibt Treffer mit Kennung und kurzem Ausschnitt zurück.',
    input_schema: s('', { frage: str('Suchwörter', 200) }, ['frage']) },
  { name: 'uebersicht', description: 'Zeigt die Ordner der Bibliothek und die Dokumente darin (Kennung, Name, Seitenzahl, Datum).',
    input_schema: s('', {}, []) },
  { name: 'felder_lesen', description: 'Liest die Formularfelder des offenen Dokuments (Kennung F1, F2 …, Feldname, Art, Seite, jetziger Inhalt).',
    input_schema: s('', {}, []) },
  { name: 'stapel_lesen', description: 'Liest den Stapel, den die Person gerade in „Stapel prüfen“ offen hat: Text je Seite (gekürzt) und wo jetzt getrennt wird (sicher, Vorschlag oder nicht).',
    input_schema: s('', {}, []) },
  // ── Vorschläge: nur Karte, ausgeführt erst nach „Übernehmen“ ──
  { name: 'textfeld_vorschlagen', description: 'Schlägt vor, einen Text (Zusammenfassung, Erklärung, Notiz, Antwortentwurf) als Textfeld auf eine Seite des Dokuments zu setzen. Ohne Kennung: das offene Dokument; ohne Seite: die Seite, die die Person sieht.',
    input_schema: s('', { text: str('Der Text für das Feld', 4000), kennung: str('Kennung des Dokuments, z. B. D1', 8), seite: zahl('Seite, 1 = erste') }, ['text']) },
  { name: 'pdf_entwerfen', description: 'Schlägt ein NEUES PDF-Dokument vor (Antwort, Widerspruch, Brief), das neben das offene Dokument in denselben Ordner kommt. Nur der Text; die Person prüft und übernimmt.',
    input_schema: s('', { titel: str('Name des neuen Dokuments', 120), text: str('Der ganze Brieftext mit Absätzen', 12000) }, ['titel', 'text']) },
  { name: 'felder_vorschlagen', description: 'Schlägt Werte für Formularfelder des offenen Dokuments vor (Kennungen F1, F2 … aus felder_lesen). Unterschrift, QR-Code und Kästchen füllt die App nicht aus.',
    input_schema: s('', { werte: { type: 'array', maxItems: 40, items: { type: 'object', properties: { feld: str('Kennung F1, F2 …', 6), wert: str('Vorgeschlagener Inhalt', 600), typ: { type: 'string', enum: FELD_TYPEN, description: 'Neue Art des Feldes, wenn sie falsch ist (z. B. ein Text-Feld, das ein Datum meint → datum)' } }, required: ['feld', 'wert'], additionalProperties: false } } }, ['werte']) },
  { name: 'feld_anlegen_vorschlagen', description: 'Schlägt ein NEUES Formularfeld rechts neben einer Beschriftung auf der Seite vor (z. B. neben „Geburtsdatum:“), mit Art und Inhalt.',
    input_schema: s('', { seite: zahl('Seite, 1 = erste'), bei_text: str('Beschriftung, neben die das Feld kommt (genau so, wie sie auf der Seite steht)', 80), typ: { type: 'string', enum: FELD_TYPEN, description: 'Art des Feldes' }, wert: str('Inhalt', 600), name: str('Name des Feldes', 60) }, ['seite', 'bei_text', 'typ']) },
  { name: 'angaben_lesen', description: 'Zeigt, welche gespeicherten Angaben der Person für das Ausfüllen da sind (nur die NAMEN der Angaben wie VORNAME, GEBURTSDATUM, IBAN – nie die Werte; die App setzt sie selbst ein). Für „mit meinen Angaben ausfüllen“.',
    input_schema: s('', {}, []) },
  { name: 'angaben_ausfuellen', description: 'Füllt Formularfelder mit den gespeicherten Angaben der Person: du ordnest nur zu, welche Angabe (Name aus angaben_lesen, z. B. VORNAME) in welches Feld gehört (F1, F2 … aus felder_lesen) und welche Art das Feld haben soll (Geburtsdatum → datum). Fehlt ein Feld, gib es unter „neu“ mit der Beschriftung an, neben der es hin soll. Die Werte setzt die App auf dem Gerät ein.',
    input_schema: s('', { zuordnung: { type: 'array', maxItems: 40, items: { type: 'object', properties: { feld: str('Kennung F1, F2 …', 6), angabe: str('Name der Angabe, z. B. VORNAME', 24), typ: { type: 'string', enum: FELD_TYPEN, description: 'Art des Feldes' } }, required: ['feld', 'angabe'], additionalProperties: false } },
      neu: { type: 'array', maxItems: 20, items: { type: 'object', properties: { seite: zahl('Seite, 1 = erste'), bei_text: str('Beschriftung, neben die das Feld kommt (genau wie auf der Seite)', 80), angabe: str('Name der Angabe, z. B. GEBURTSORT', 24), typ: { type: 'string', enum: FELD_TYPEN, description: 'Art des Feldes' } }, required: ['seite', 'bei_text', 'angabe'], additionalProperties: false } } }, []) },
  { name: 'markieren_vorschlagen', description: 'Markiert eine Textstelle auf einer Seite des offenen Dokuments farbig (echte PDF-Markierung, andere Programme zeigen sie). Gib die Stelle genau so an, wie seite_lesen sie zeigt.',
    input_schema: s('', { seite: zahl('Seite, 1 = erste'), text: str('Die Textstelle, genau wie auf der Seite', 300), farbe: { type: 'string', enum: ['Gelb', 'Grün', 'Blau', 'Rosa', 'Orange'], description: 'Farbe (ab Werk Gelb)' }, unterstreichen: { type: 'boolean', description: 'unterstreichen statt hervorheben' } }, ['seite', 'text']) },
  { name: 'text_aendern_vorschlagen', description: 'Ändert GEDRUCKTEN Text im offenen Dokument an Ort und Stelle (auch in einem Scan); der alte Text ist danach aus der Datei heraus. „alt“ genau so, wie seite_lesen ihn zeigt, innerhalb EINER Zeile und eindeutig auf der Seite; „neu“ ersetzt nur diese Stelle (leer = entfernen) und muss ungefähr in die Zeile passen. Je Stelle ein Aufruf. Für Formularfelder felder_vorschlagen, für zusätzlichen Text textfeld_vorschlagen.',
    input_schema: s('', { seite: zahl('Seite, 1 = erste'), alt: str('Der jetzige Text, genau wie auf der Seite', 300), neu: str('Der neue Text für diese Stelle', 300) }, ['seite', 'alt', 'neu']) },
  { name: 'notiz_vorschlagen', description: 'Setzt eine Notiz (echte PDF-Notiz, Zettel am Seitenrand) neben eine Textstelle des offenen Dokuments. Der gedruckte Text bleibt, wie er ist.',
    input_schema: s('', { seite: zahl('Seite, 1 = erste'), bei_text: str('Textstelle, zu der die Notiz gehört, genau wie auf der Seite', 300), text: str('Der Text der Notiz', 1000) }, ['seite', 'bei_text', 'text']) },
  { name: 'seiten_ordnen_vorschlagen', description: 'Ordnet die Seiten des offenen Dokuments neu und/oder dreht Seiten. reihenfolge = ALLE Seitennummern in der neuen Reihenfolge (zum Löschen gibt es seiten_loeschen_vorschlagen). drehen = Seiten mit Grad im Uhrzeigersinn.',
    input_schema: s('', { reihenfolge: { type: 'array', maxItems: 500, items: { type: 'integer', minimum: 1, maximum: 9999 } }, drehen: { type: 'array', maxItems: 500, items: { type: 'object', properties: { seite: zahl('Seite, 1 = erste'), grad: { type: 'integer', enum: [90, 180, 270], description: 'Grad im Uhrzeigersinn' } }, required: ['seite', 'grad'], additionalProperties: false } } }, []) },
  { name: 'seiten_loeschen_vorschlagen', description: 'Schlägt vor, einzelne Seiten aus dem offenen Dokument zu entfernen (z. B. leere Rückseiten). Mindestens eine Seite bleibt. Ganze Dokumente löscht der Copilot nie.',
    input_schema: s('', { seiten: { type: 'array', maxItems: 500, items: { type: 'integer', minimum: 1, maximum: 9999 } }, grund: str('Kurzer Grund', 160) }, ['seiten']) },
  { name: 'zusammenfuehren_vorschlagen', description: 'Schlägt vor, mehrere Dokumente zu einem neuen PDF zusammenzuführen (Kennungen D1, D2 … in der gewünschten Reihenfolge). Die App legt sie in ihren Zusammenführen-Container; die Originale bleiben unverändert.',
    input_schema: s('', { kennungen: { type: 'array', maxItems: 30, items: { type: 'string', maxLength: 8 } } }, ['kennungen']) },
  { name: 'bild_pruefen', description: 'Nur in der Scanner-/Kamera-Ansicht: misst das aktuelle Bild auf dem Gerät (Helligkeit, Kontrast, Schräglage, jetzige Einstellungen). Das Bild selbst geht nicht hinaus.',
    input_schema: s('', {}, []) },
  { name: 'bild_verbessern_vorschlagen', description: 'Nur in der Scanner-/Kamera-Ansicht: schlägt Einstellungen vor, damit die Texterkennung das Blatt gut liest (Filter, Helligkeit, Kontrast, Schärfe, drehen, Ränder automatisch). Die App zeigt Vorher/Nachher; übernommen wird erst nach dem Tipp. Schräglage und Papier gleicht die Texterkennung („Seiten putzen“) ohnehin aus.',
    input_schema: s('', { filter: { type: 'string', enum: ['original', 'farbe', 'grau', 'dokument', 'sw'], description: 'Filter' }, hell: { type: 'integer', minimum: -100, maximum: 100, description: 'Helligkeit' }, kontrast: { type: 'integer', minimum: -100, maximum: 100, description: 'Kontrast' }, schaerfe: { type: 'integer', minimum: 0, maximum: 100, description: 'Schärfe' }, drehen: { type: 'integer', minimum: -1, maximum: 1, description: '-1 links, 1 rechts' }, raender: { type: 'boolean', description: 'Ränder neu automatisch finden' }, grund: str('Kurzer Grund', 160) }, []) },
  { name: 'einordnen_vorschlagen', description: 'Schlägt für ein Dokument einen besseren Namen, das Briefdatum (JJJJ-MM-TT), den Absender und/oder einen vorhandenen Ordner vor. Nur was du angibst, ändert sich.',
    input_schema: s('', { kennung: str('Kennung des Dokuments, z. B. D1', 8), titel: str('Neuer Name', 120), datum: str('Briefdatum JJJJ-MM-TT', 10), absender: str('Absender', 120), ordner: str('Name eines vorhandenen Ordners', 100) }, ['kennung']) },
  { name: 'termin_vorschlagen', description: 'Schlägt eine Frist oder einen Termin aus dem Dokument vor; er wird am Dokument vermerkt (kein Kalender).',
    input_schema: s('', { kennung: str('Kennung des Dokuments, z. B. D1', 8), titel: str('Worum es geht, kurz', 90), datum: str('Datum JJJJ-MM-TT', 10) }, ['kennung', 'titel', 'datum']) },
  { name: 'uebersetzung_vorschlagen', description: 'Schlägt vor, ein ganzes Dokument mit der Übersetzung der App als neues PDF zu übersetzen (öffnet den Übersetzen-Dialog der App). Für kurze Übersetzungen antworte einfach mit dem Text.',
    input_schema: s('', { kennung: str('Kennung des Dokuments, z. B. D1', 8), sprache: str('Zielsprache, z. B. Englisch', 30) }, ['kennung']) },
  { name: 'trennstelle_vorschlagen', description: 'In „Stapel prüfen“: schlägt vor, vor einer Seite zu trennen (neuer Brief beginnt) oder dort nicht zu trennen (gehört zum vorigen Brief).',
    input_schema: s('', { seite: zahl('Seite, mit der ein neuer Brief beginnt bzw. die zum vorigen gehört (ab 2)'), art: { type: 'string', enum: ['trennen', 'zusammen'], description: 'trennen oder zusammen' }, grund: str('Kurzer Grund', 160) }, ['seite', 'art']) },
];

export const LESEND = new Set(['angaben_lesen', 'seite_lesen', 'dokument_lesen', 'suchen', 'uebersicht', 'felder_lesen', 'stapel_lesen', 'bild_pruefen']);
export const VORSCHLAG = new Set(['text_aendern_vorschlagen', 'notiz_vorschlagen', 'markieren_vorschlagen', 'seiten_ordnen_vorschlagen', 'seiten_loeschen_vorschlagen', 'zusammenfuehren_vorschlagen', 'angaben_ausfuellen', 'textfeld_vorschlagen', 'pdf_entwerfen', 'felder_vorschlagen', 'einordnen_vorschlagen', 'termin_vorschlagen', 'uebersetzung_vorschlagen', 'trennstelle_vorschlagen', 'feld_anlegen_vorschlagen', 'bild_verbessern_vorschlagen']);
/** Löschen gibt es in Workflow PDF nicht als Werkzeug. Die Menge bleibt für die gemeinsame Schnittstelle leer. */
export const NUR_AUF_ANWEISUNG = new Set([]);
export const verlangtLoeschen = () => false;

export const GRUPPEN_TITEL = { lesen: 'Lesen', vorschlagen: 'Ändern – angehakt: selbst ausführen (mit Rückgängig), sonst Vorschau und fragen' };
/** Werkzeugliste wie in Familienakte/Privater Akte (Klaus 21.12.2026): Ändern-Werkzeuge, die angehakt sind, führt der Copilot selbst aus;
 *  das Ergebnis steht sofort in der Ansicht, im Copilot nur „Erledigt: … · Rückgängig“. Nicht angehakt: Vorschau und „Übernehmen · Verwerfen“.
 *  Ab Werk selbst: Felder, Textfeld, Markieren, Umbenennen/Ordner, Bild verbessern. Neues PDF, Frist, Übersetzen, Trennstellen fragen ab Werk.
 *  Löschen gibt es weiter nicht. */
export const SELBST_AB_WERK = new Set(['notiz_vorschlagen', 'markieren_vorschlagen', 'angaben_ausfuellen', 'textfeld_vorschlagen', 'felder_vorschlagen', 'feld_anlegen_vorschlagen', 'einordnen_vorschlagen', 'bild_verbessern_vorschlagen']);
/** Art des Vorschlags → Werkzeug (für die Frage „selbst ausführen?“). */
export const ART_WERKZEUG = { drucktext: 'text_aendern_vorschlagen', notiz: 'notiz_vorschlagen', markieren: 'markieren_vorschlagen', seiten: 'seiten_ordnen_vorschlagen', seiten_weg: 'seiten_loeschen_vorschlagen', zusammen: 'zusammenfuehren_vorschlagen', angaben: 'angaben_ausfuellen', textfeld: 'textfeld_vorschlagen', pdf: 'pdf_entwerfen', felder: 'felder_vorschlagen', feld_neu: 'feld_anlegen_vorschlagen', bild: 'bild_verbessern_vorschlagen', einordnen: 'einordnen_vorschlagen', termin: 'termin_vorschlagen', uebersetzung: 'uebersetzung_vorschlagen', trennstelle: 'trennstelle_vorschlagen' };
/** wahl = gespeicherte Haken (dauerhaft), sitzung = für diese Sitzung erlaubt. */
export const selbstAn = (name, wahl, sitzung) => (sitzung && sitzung.has && sitzung.has(name)) || (wahl && typeof wahl[name] === 'boolean' ? wahl[name] : SELBST_AB_WERK.has(name));
export const WERKZEUG_LISTE = [
  { name: 'seite_lesen', gruppe: 'lesen', titel: 'Seite lesen', abWerk: true },
  { name: 'dokument_lesen', gruppe: 'lesen', titel: 'Dokument lesen', abWerk: true },
  { name: 'suchen', gruppe: 'lesen', titel: 'In der Bibliothek suchen', abWerk: true },
  { name: 'uebersicht', gruppe: 'lesen', titel: 'Übersicht der Bibliothek', abWerk: true },
  { name: 'felder_lesen', gruppe: 'lesen', titel: 'Formularfelder lesen', abWerk: true },
  { name: 'stapel_lesen', gruppe: 'lesen', titel: 'Stapel lesen (Stapel prüfen)', abWerk: true },
  { name: 'textfeld_vorschlagen', gruppe: 'vorschlagen', titel: 'Text als Textfeld ins Dokument', abWerk: true },
  { name: 'pdf_entwerfen', gruppe: 'vorschlagen', titel: 'Antwort/Widerspruch als neues PDF', abWerk: true },
  { name: 'felder_vorschlagen', gruppe: 'vorschlagen', titel: 'Formularfelder ausfüllen', abWerk: true },
  { name: 'einordnen_vorschlagen', gruppe: 'vorschlagen', titel: 'Name, Datum, Absender, Ordner', abWerk: true },
  { name: 'termin_vorschlagen', gruppe: 'vorschlagen', titel: 'Frist am Dokument vermerken', abWerk: true },
  { name: 'uebersetzung_vorschlagen', gruppe: 'vorschlagen', titel: 'Ganzes Dokument übersetzen (Dialog der App)', abWerk: true },
  { name: 'trennstelle_vorschlagen', gruppe: 'vorschlagen', titel: 'Trennstellen im Stapel', abWerk: true },
  { name: 'feld_anlegen_vorschlagen', gruppe: 'vorschlagen', titel: 'Neues Formularfeld neben einer Beschriftung', abWerk: true },
  { name: 'angaben_lesen', gruppe: 'lesen', titel: 'Welche meiner Angaben da sind (nur Namen, nie Werte)', abWerk: true },
  { name: 'angaben_ausfuellen', gruppe: 'vorschlagen', titel: 'Mit meinen Angaben ausfüllen (Werte setzt die App ein)', abWerk: true },
  { name: 'markieren_vorschlagen', gruppe: 'vorschlagen', titel: 'Textstellen markieren', abWerk: true },
  { name: 'text_aendern_vorschlagen', gruppe: 'vorschlagen', titel: 'Gedruckten Text ändern (mit „Original zurück“)', abWerk: true },
  { name: 'notiz_vorschlagen', gruppe: 'vorschlagen', titel: 'Notiz an eine Textstelle', abWerk: true },
  { name: 'seiten_ordnen_vorschlagen', gruppe: 'vorschlagen', titel: 'Seiten drehen und ordnen', abWerk: true },
  { name: 'seiten_loeschen_vorschlagen', gruppe: 'vorschlagen', titel: 'Seiten löschen (nie das ganze Dokument)', abWerk: true },
  { name: 'zusammenfuehren_vorschlagen', gruppe: 'vorschlagen', titel: 'Dokumente zusammenführen (Originale bleiben)', abWerk: true },
  { name: 'bild_pruefen', gruppe: 'lesen', titel: 'Scanner-Bild messen (bleibt auf dem Gerät)', abWerk: true },
  { name: 'bild_verbessern_vorschlagen', gruppe: 'vorschlagen', titel: 'Scanner-Bild für die Texterkennung verbessern', abWerk: true },
];
export const istAn = (name, wahl) => {
  const e = WERKZEUG_LISTE.find((w) => w.name === name); if (!e) return false;
  if (e.gruppe === 'vorschlagen') return true; // Ändern ist immer möglich – der Haken entscheidet nur „selbst“ oder „fragen“
  return wahl && typeof wahl[name] === 'boolean' ? wahl[name] : e.abWerk;
};
export const aktiveWerkzeuge = (wahl) => WERKZEUGE.filter((w) => istAn(w.name, wahl));
export const ausgeschaltet = (wahl) => WERKZEUG_LISTE.filter((w) => !istAn(w.name, wahl)).map((w) => w.name);
export const istLesend = (n) => LESEND.has(n);
export const istVorschlag = (n) => VORSCHLAG.has(n);
export const istWerkzeug = (n) => WERKZEUGE.some((w) => w.name === n);

/** Prüft die Eingabe gegen das Schema. Unbekannte Felder, falsche Arten oder zu lange Texte: abgelehnt. */
export function eingabePruefen(name, roh) {
  const w = WERKZEUGE.find((x) => x.name === name); if (!w) return { ok: false };
  const e = roh && typeof roh === 'object' && !Array.isArray(roh) ? roh : null; if (!e) return { ok: false };
  const sch = w.input_schema, wert = {};
  for (const k of Object.keys(e)) if (!(k in sch.properties)) return { ok: false };
  for (const k of sch.required) if (!(k in e)) return { ok: false };
  for (const [k, p] of Object.entries(sch.properties)) {
    if (!(k in e)) continue;
    const v = e[k];
    if (p.type === 'string') { if (typeof v !== 'string' || (p.maxLength && v.length > p.maxLength) || (p.enum && !p.enum.includes(v))) return { ok: false }; wert[k] = v.trim(); }
    else if (p.type === 'array') {
      if (!Array.isArray(v) || v.length > p.maxItems) return { ok: false };
      const l = [];
      for (const x of v) {
        if (p.items.type === 'integer') { if (!Number.isInteger(x) || x < p.items.minimum || x > p.items.maximum) return { ok: false }; l.push(x); continue; }
        if (p.items.type === 'string') { if (typeof x !== 'string' || (p.items.maxLength && x.length > p.items.maxLength)) return { ok: false }; l.push(x.trim()); continue; }
        const r = eingabePruefen.objekt(p.items, x); if (!r) return { ok: false }; l.push(r); }
      wert[k] = l;
    }
    else if (p.type === 'integer') { if (!Number.isInteger(v) || v < p.minimum || v > p.maximum) return { ok: false }; wert[k] = v; }
    else if (p.type === 'boolean') { if (typeof v !== 'boolean') return { ok: false }; wert[k] = v; }
    else return { ok: false };
  }
  if ('kennung' in wert && wert.kennung && !DOK_KENNUNG.test(wert.kennung)) return { ok: false };
  if ('kennungen' in wert && wert.kennungen.some((k) => !DOK_KENNUNG.test(k))) return { ok: false };
  if (name === 'dokument_lesen' && !wert.kennung) return { ok: false };
  for (const k of ['datum']) if (k in wert && wert[k] && !ISO_TAG.test(wert[k])) return { ok: false };
  return { ok: true, wert };
}
const ISO_TAG = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
/** Ein Objekt gegen ein einfaches Schema (nur Text-Felder). */
eingabePruefen.objekt = (sch, e) => {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return null;
  for (const k of Object.keys(e)) if (!(k in sch.properties)) return null;
  for (const k of sch.required) if (!(k in e)) return null;
  const w = {};
  for (const [k, p] of Object.entries(sch.properties)) { if (!(k in e)) continue; const v = e[k];
    if (p.type === 'integer') { if (!Number.isInteger(v) || (p.enum ? !p.enum.includes(v) : v < p.minimum || v > p.maximum)) return null; w[k] = v; continue; }
    if (typeof v !== 'string' || (p.maxLength && v.length > p.maxLength) || (p.enum && !p.enum.includes(v))) return null; w[k] = v.trim(); }
  return w;
};

/** Vorschläge entstehen über diese Tabelle (wie VORSCHLAG_BAU der Privaten Akte). `klar` führt Platzhalter in die echten Angaben
 *  zurück (nur auf dem Gerät); `kurz` steht im Protokoll. Kennungen (D…, F…) und Zahlen bleiben, wie Claude sie nannte. */
const kurzText = (t, n = 60) => String(t || '').replace(/\s+/g, ' ').slice(0, n);
export const VORSCHLAG_BAU = {
  textfeld_vorschlagen: (e, klar, nr) => ({ nr, art: 'textfeld', text: klar(e.text), kennung: e.kennung || '', seite: e.seite || 0, kurz: `Textfeld: ${kurzText(e.text)}` }),
  pdf_entwerfen: (e, klar, nr) => ({ nr, art: 'pdf', titel: klar(e.titel), text: klar(e.text), kurz: `Neues PDF: ${kurzText(e.titel)}` }),
  felder_vorschlagen: (e, klar, nr) => ({ nr, art: 'felder', werte: e.werte.map((w) => ({ feld: w.feld, wert: klar(w.wert), ...(w.typ ? { typ: w.typ } : {}) })), kurz: `Felder: ${e.werte.map((w) => w.feld).join(', ')}` }),
  markieren_vorschlagen: (e, klar, nr) => ({ nr, art: 'markieren', seite: e.seite, text: klar(e.text), farbe: e.farbe || 'Gelb', unter: e.unterstreichen === true, kurz: `Markieren S. ${e.seite}` }),
  text_aendern_vorschlagen: (e, klar, nr) => ({ nr, art: 'drucktext', seite: e.seite, alt: klar(e.alt), neu: klar(e.neu), kurz: `Text ändern S. ${e.seite}` }),
  notiz_vorschlagen: (e, klar, nr) => ({ nr, art: 'notiz', seite: e.seite, beiText: klar(e.bei_text), text: klar(e.text), kurz: `Notiz S. ${e.seite}` }),
  seiten_ordnen_vorschlagen: (e, klar, nr) => ({ nr, art: 'seiten', reihenfolge: e.reihenfolge || null, drehen: (e.drehen || []).map((d) => ({ seite: d.seite, grad: d.grad })), kurz: 'Seiten ordnen/drehen' }),
  seiten_loeschen_vorschlagen: (e, klar, nr) => ({ nr, art: 'seiten_weg', seiten: [...new Set(e.seiten)].sort((a, b) => a - b), grund: e.grund ? klar(e.grund) : '', kurz: `Seiten löschen: ${e.seiten.join(', ')}` }),
  zusammenfuehren_vorschlagen: (e, klar, nr) => ({ nr, art: 'zusammen', kennungen: e.kennungen, kurz: `Zusammenführen ${e.kennungen.join(', ')}` }),
  angaben_ausfuellen: (e, klar, nr) => ({ nr, art: 'angaben', zuordnung: (e.zuordnung || []).map((z) => ({ feld: z.feld, angabe: z.angabe, ...(z.typ ? { typ: z.typ } : {}) })), neu: (e.neu || []).map((z) => ({ seite: z.seite, beiText: klar(z.bei_text), angabe: z.angabe, ...(z.typ ? { typ: z.typ } : {}) })), kurz: `Angaben: ${(e.zuordnung || []).length} Felder, ${(e.neu || []).length} neu` }),
  feld_anlegen_vorschlagen: (e, klar, nr) => ({ nr, art: 'feld_neu', seite: e.seite, beiText: klar(e.bei_text), typ: e.typ, wert: e.wert ? klar(e.wert) : '', name: e.name ? klar(e.name) : '', kurz: `Neues Feld (${e.typ}) S. ${e.seite}` }),
  bild_verbessern_vorschlagen: (e, klar, nr) => ({ nr, art: 'bild', einst: Object.fromEntries(['filter', 'hell', 'kontrast', 'schaerfe', 'drehen', 'raender'].filter((k) => k in e).map((k) => [k, e[k]])), grund: e.grund ? klar(e.grund) : '', kurz: 'Bild verbessern' }),
  einordnen_vorschlagen: (e, klar, nr) => ({ nr, art: 'einordnen', kennung: e.kennung, titel: e.titel ? klar(e.titel) : '', datum: e.datum || '', absender: e.absender ? klar(e.absender) : '', ordner: e.ordner ? klar(e.ordner) : '', kurz: `Einordnen ${e.kennung}` }),
  termin_vorschlagen: (e, klar, nr) => ({ nr, art: 'termin', kennung: e.kennung, titel: klar(e.titel), datum: e.datum, kurz: `Frist ${e.datum}: ${kurzText(e.titel)}` }),
  uebersetzung_vorschlagen: (e, klar, nr) => ({ nr, art: 'uebersetzung', kennung: e.kennung, sprache: e.sprache || '', kurz: `Übersetzen ${e.kennung}` }),
  trennstelle_vorschlagen: (e, klar, nr) => ({ nr, art: 'trennstelle', seite: e.seite, wie: e.art, grund: e.grund ? klar(e.grund) : '', kurz: `${e.art === 'trennen' ? 'Trennen vor' : 'Zusammen mit'} Seite ${e.seite}` }),
};

/** Werkzeuge je Ansicht (Klaus 21.12.2026: „nur was dort Sinn hat“). Die Werkzeugliste der Person (Haken) gilt zusätzlich. */
export const JE_ANSICHT = {
  dokument: ['seite_lesen', 'dokument_lesen', 'felder_lesen', 'angaben_lesen', 'angaben_ausfuellen', 'text_aendern_vorschlagen', 'notiz_vorschlagen', 'markieren_vorschlagen', 'seiten_ordnen_vorschlagen', 'seiten_loeschen_vorschlagen', 'zusammenfuehren_vorschlagen', 'suchen', 'uebersicht', 'textfeld_vorschlagen', 'felder_vorschlagen', 'feld_anlegen_vorschlagen', 'pdf_entwerfen', 'einordnen_vorschlagen', 'termin_vorschlagen', 'uebersetzung_vorschlagen'],
  bib: ['dokument_lesen', 'suchen', 'uebersicht', 'zusammenfuehren_vorschlagen', 'einordnen_vorschlagen', 'termin_vorschlagen', 'uebersetzung_vorschlagen', 'pdf_entwerfen'],
  stapel: ['stapel_lesen', 'trennstelle_vorschlagen'],
  scanner: ['bild_pruefen', 'bild_verbessern_vorschlagen'],
  einst: ['suchen', 'uebersicht', 'dokument_lesen'],
};
export const werkzeugeFuer = (ansicht, wahl) => { const l = JE_ANSICHT[ansicht] || JE_ANSICHT.bib; return aktiveWerkzeuge(wahl).filter((w) => l.includes(w.name)); };
