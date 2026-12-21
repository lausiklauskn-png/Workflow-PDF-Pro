// Copilot ✦ · Werkzeuge von Workflow PDF Pro (WPP-B4, 21.12.2026). WPP-eigen, nicht gepinnt.
// Ausgangsstand: Familienakte lib/claudekern/werkzeuge.ts (Prüfsumme in native/ki-kern/HERKUNFT.json › vorlagen) – dieselbe
// Schnittstelle (LESEND, VORSCHLAG, aktiveWerkzeuge, eingabePruefen …), aber die Liste von Workflow PDF: keine Akte, kein
// Postfach, kein Kalender. Lesen ja; alles Ändernde nur als VORSCHLAG (Karte, erst nach „Übernehmen“). Kein Lösch-Werkzeug.
// Reine Daten und Prüfungen: kein Netz, kein DOM.

export const DOK_KENNUNG = /^D\d{1,4}$/;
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
  { name: 'felder_lesen', description: 'Liest die Formularfelder des offenen Dokuments (Feldname, Art, Seite, jetziger Inhalt).',
    input_schema: s('', {}, []) },
];

export const LESEND = new Set(['seite_lesen', 'dokument_lesen', 'suchen', 'uebersicht', 'felder_lesen']);
export const VORSCHLAG = new Set([]);
/** Löschen gibt es in Workflow PDF nicht als Werkzeug. Die Menge bleibt für die gemeinsame Schnittstelle leer. */
export const NUR_AUF_ANWEISUNG = new Set([]);
export const verlangtLoeschen = () => false;

export const GRUPPEN_TITEL = { lesen: 'Lesen', vorschlagen: 'Vorschlagen (Karte, erst nach „Übernehmen“)' };
export const WERKZEUG_LISTE = [
  { name: 'seite_lesen', gruppe: 'lesen', titel: 'Seite lesen', abWerk: true },
  { name: 'dokument_lesen', gruppe: 'lesen', titel: 'Dokument lesen', abWerk: true },
  { name: 'suchen', gruppe: 'lesen', titel: 'In der Bibliothek suchen', abWerk: true },
  { name: 'uebersicht', gruppe: 'lesen', titel: 'Übersicht der Bibliothek', abWerk: true },
  { name: 'felder_lesen', gruppe: 'lesen', titel: 'Formularfelder lesen', abWerk: true },
];
export const istAn = (name, wahl) => {
  const e = WERKZEUG_LISTE.find((w) => w.name === name); if (!e) return false;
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
    if (p.type === 'string') { if (typeof v !== 'string' || (p.maxLength && v.length > p.maxLength)) return { ok: false }; wert[k] = v.trim(); }
    else if (p.type === 'integer') { if (!Number.isInteger(v) || v < p.minimum || v > p.maximum) return { ok: false }; wert[k] = v; }
    else return { ok: false };
  }
  if (name === 'dokument_lesen' && !DOK_KENNUNG.test(wert.kennung)) return { ok: false };
  return { ok: true, wert };
}

/** Vorschläge entstehen über diese Tabelle (wie VORSCHLAG_BAU der Privaten Akte). Stufe 2 füllt sie. */
export const VORSCHLAG_BAU = {};
