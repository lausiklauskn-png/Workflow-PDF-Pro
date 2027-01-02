// Copilot ✦ · Maske von Workflow PDF Pro, WPP-eigen (WPP-B4, 22.12.2026, Klaus: „alles von Hand abwählbar“, „das muss automatisch
// passieren“). Reine Rechnung VOR der gepinnten Maske (ki-kern/maske.mjs, byte-gleich aus der Familienakte): kein Netz, kein DOM, kein
// Speicher. Reihenfolge in verdecken():
//   1. Fremde ⟦…⟧ im Text entschärfen, bekannte Platzhalter merken.
//   2. Einträge des Profils: ganze Wortgruppe, der LÄNGSTE Eintrag gewinnt. Haken = verdeckt, ohne Haken = ausdrückliche Ausnahme.
//   3. Was die gepinnte Maske nicht kennt (gemessen 22.12.2026): Versichertennummer mit Leerzeichen, Karten, „St.-Nr.“, Fall-, Patienten-,
//      Bescheid-, Beitrags-, Betriebs-, Depot-, Darlehensnummer, Geburtsdatum mit / oder JJJJ-MM-TT, „name (at) …“, Name im Anschriftfeld.
//   4. Die gepinnte Maske. 5. Eigene Zeichen zurück. 6. Leck-Prüfung mit denselben Einträgen (Ausnahmen sind kein Leck, alles andere schon).
// ⚠ Zwischen 1 und 5 stehen NUR eigene Zeichen ⟦m1⟧ (klein, ohne Bindestrich) im Text: die gepinnte Maske hält einen Text mit drei Platzhaltern der
//   Form ⟦WORT-n⟧ für „schon verdeckt“ und gäbe ihn sonst ganz unverdeckt zurück (Befund 22.12.2026: drei freigegebene Werte oder drei Straßen
//   „Am Alten Markt 7“ in einem Stück → IBAN und Namen im Klartext, ohne Leck-Meldung; in 1.0.30).
import { istVorname, namenImText, nameUeberAnschrift, nameVorAnschrift, vornameDavor, nameVorStrasse, ohneAnschriftWort, titelRest } from './pro-copilot-namen.mjs';
import { rufnummernFinden } from './pro-copilot-rufnummern.mjs';
import { falten, leckSuchen, maskieren, ocrUmlauteZusammen, zurueckfuehren } from './ki-kern/maske.mjs';
import { listeMitTrenner } from './ki-kern/listen/maske.mjs';
import { bekannteFunde, fremdeFunde, namensFormen } from './pro-copilot-fremd.mjs';
import { auchPerson, dateiNamen, ebnen, ganzeNamen, geburtslisteVerdecken, geklebteNamen, istAllgemein, keineAnschrift, kettenVerdecken, kleineTabellen, strassenVorab, kontaktFinden, LANG, langesMuster, LUECKE, mitOriginal, namenAmAnschriftfeld, namenAusBeschriftung, anredeNamen, nameUnterFeld, nameWert, nieInListen, nummernFinden, nurHier, nurHierWeg, riesenWorte, suchform, tabellenVerdecken, titelImText, titelVerdecken, werteLesbar, werteVerdecken, wertRe, festeAusdruecke, namenWeiter, spalteUeberAnschrift, namensWorte, nummerWort, nurTitel, titelStelle, titelWort, umAnschrift, nachnamenDazu, vornamenDazu, anschriftGanz, namenVorAnschrift } from './pro-copilot-vorbereiten.mjs';
import { rueckwegPruefen } from './ki-kern/pseudokern/rueckweg.mjs';

const R = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ohneMarke = (t) => String(t).replace(/^⟦PSEUDONYMISIERT[^⟧]*⟧\n?/, '');
export const gleichWort = (a, b) => String(a).replace(/[\s-]+/g, ' ').trim().toLocaleLowerCase('de') === String(b).replace(/[\s-]+/g, ' ').trim().toLocaleLowerCase('de');

// ── Einträge des Profils ─────────────────────────────────────────────────────────────────────────────────────────────────────
/* Ein Eintrag: { id, text, gelesen: [andere Schreibweisen, z. B. der Verleser der Texterkennung], an: true = verdecken (überall) | false = lesbar
   (immer), dok: [Dokumente, in denen er lesbar bleibt, obwohl der Haken sonst gilt], quelle }. */
export const NUR_NUMMER = (w) => (w.match(/\d/g) || []).length >= 4 && !/\p{L}{4,}/u.test(w);
export function eintragSauber(e) {
  if (!e || typeof e !== 'object' || typeof e.text !== 'string') return null;
  const text = ebnen(e.text).replace(/\s+/g, ' ').trim().slice(0, 200000); if (text.length < 2) return null;
  const wl = (l) => [...new Set((Array.isArray(l) ? l : []).filter((x) => typeof x === 'string').map((x) => ebnen(x).replace(/\s+/g, ' ').trim()).filter((x) => x.length >= 2 && x !== text))].slice(0, 20);
  return { id: String(e.id || ''), text, gelesen: wl(e.gelesen), an: e.an !== false, dok: [...new Set((Array.isArray(e.dok) ? e.dok : []).filter((x) => typeof x === 'string'))].slice(-200), quelle: String(e.quelle || 'selbst') };
}
/** Wird dieser Eintrag in diesem Dokument verdeckt? Nur ein ausdrückliches „ohne Haken“ macht lesbar. */
export const eintragAn = (e, docId) => e.an !== false && !(docId && e.dok.includes(docId));

const TRENN = '(?:-[ \\t]*\\n[ \\t]*)?';                                     // Trennung am Zeilenende mitten im Wort
const wortMuster = (w) => [...w].map(R).join(/^\p{L}+$/u.test(w) ? TRENN : '');
/** Muster eines Werts: Wörter mit Leerzeichen, Bindestrich oder Zeilenwechsel dazwischen; Nummern mit beliebiger Gliederung. */
export function wertMuster(wert) {
  if (NUR_NUMMER(wert)) return [...wert.replace(/[^\p{L}\p{N}]/gu, '')].map(R).join(LUECKE);
  return wert.split(/[\s-]+/).filter(Boolean).map(wortMuster).join('(?:[ \\t]*-\\s*|\\s+)');
}
/** Alle Einträge als EIN Muster, längster zuerst. Ausnahmen nur für die ganze Wortgruppe („Müller“ ohne Haken öffnet „Müller-Lüdenscheidt“ nicht). */
export function eintraegeMuster(eintraege, docId) {
  const l = [];
  for (const e of eintraege) for (const w of [e.text, ...e.gelesen]) if (w.length >= 2) l.push({ e, w, an: eintragAn(e, docId) });
  // gleich lang und beides da (Haken und ohne Haken für dieselbe Schreibung): Haken gewinnt
  l.sort((a, b) => b.w.replace(/[\s-]/g, '').length - a.w.replace(/[\s-]/g, '').length || (a.an === b.an ? 0 : a.an ? -1 : 1));
  if (!l.length) return null;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${l.map((x, i) => `(?<e${i}>${x.an ? '' : '(?<![\\p{L}\\p{N}]-)'}${wertMuster(x.w)}${x.an ? '' : "(?!-\\p{L})"})`).join('|')})(?=(?:['’]?s|s['’]?)?(?![\\p{L}\\p{N}]))`, 'giu');
  const treffer = (m) => { for (let i = 0; i < l.length; i++) if (m.groups['e' + i] !== undefined) return l[i]; return null; };
  // Ein einzelnes Namenswort zählt nur großgeschrieben („Anliegen ernst“ ist nicht „Ernst“).
  const gilt = (x, s) => /[\s-]|\d/.test(x.w) || !/^\p{Lu}/u.test(x.w) || /^\p{Lu}/u.test(s);
  return { re, treffer, gilt };
}
/* Ein-Wort-Namen ohne weitere Schreibweise überlässt die Hülle der gepinnten Maske: sie kennt Beugung, Verleser und Allerweltswörter („im Winter“). */
const selbstVerdecken = (e) => NUR_NUMMER(e.text) || /\d/.test(e.text) || /[\s-]/.test(e.text) || e.gelesen.length > 0 || e.text.length < 4;

/** Abstand zweier Wörter (Levenshtein), bricht bei > max ab. */
function abstand(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let v = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) { const n = [i]; let kl = i; for (let j = 1; j <= b.length; j++) { n[j] = Math.min(v[j] + 1, n[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); kl = Math.min(kl, n[j]); } if (kl > max) return max + 1; v = n; }
  return v[b.length];
}
/** Ähnliche Schreibweisen (Verleser) mehrteiliger Namen: je Wort höchstens ein Zeichen daneben, zusammen höchstens zwei. Nur zum Verdecken. */
function aehnlicheVerdecken(text, eintraege, docId, merker) {
  const l = eintraege.filter((e) => eintragAn(e, docId)).flatMap((e) => [e.text, ...e.gelesen].filter((w) => !/\d/.test(w)).map((w) => ({ e, teile: w.split(/[\s-]+/).filter(Boolean).map((x) => ({ f: falten(x), k: x.toLocaleLowerCase('de') })) }))).filter((x) => x.teile.length >= 2 && x.teile.length <= 5);
  if (!l.length) return text;
  const w = [...text.matchAll(/[\p{L}|0-9'’]+/gu)].map((m) => ({ s: m[0], f: falten(m[0]), k: m[0].toLocaleLowerCase('de'), a: m.index, z: m.index + m[0].length }));
  const aus = [];
  for (let i = 0; i < w.length; i++) for (const x of l) {
    if (i + x.teile.length > w.length || !/^[\p{Lu}|0-9]/u.test(w[i].s)) continue;
    let summe = 0, ok = true;
    for (let j = 0; ok && j < x.teile.length; j++) { const t = w[i + j], z = x.teile[j], d = Math.min(abstand(t.f, z.f, 1), abstand(t.k, z.k, 1));
      if (d > 1 || (d === 1 && z.k.length < 4)) ok = false; summe += d;
      if (j && !/^(?:[ \t]*-\s*|\s+)$/.test(text.slice(w[i + j - 1].z, t.a))) ok = false; }
    if (!ok || summe > 2) continue;
    aus.push({ a: w[i].a, z: w[i + x.teile.length - 1].z, e: x.e }); i += x.teile.length - 1; break;
  }
  let t = text; for (const f of aus.reverse()) t = t.slice(0, f.a) + merker(t.slice(f.a, f.z), 'PERSON', f.e.text) + t.slice(f.z);
  return t;
}

// ── Was die Maske immer von selbst verdeckt (Kasten im Profil) ───────────────────────────────────────────────────────────────
/* Nur, was die Proben belegen (test-copilot-maske.mjs, erfundene Briefe von Krankenkasse, Bank, Finanzamt). */
export const VON_SELBST = ['konto', 'karten', 'steuer', 'nummern', 'telefon', 'email', 'geburt', 'anschrift', 'namen'];

const luhn = (s) => { const z = s.replace(/\D/g, ''); let sum = 0; for (let i = 0; i < z.length; i++) { let d = +z[z.length - 1 - i]; if (i % 2) { d *= 2; if (d > 9) d -= 9; } sum += d; } return z.length >= 13 && z.length <= 19 && sum % 10 === 0 && !/^(\d)\1+$/.test(z); };
const NR_WORT = '(?:Versicherten|Versicherungs|Krankenversicherten|Krankenversicherungs|Krankenkassen|Kunden|Mitglieds|Mitglieder|Patienten|Fall|Akten|Vorgangs|Vorgang|Schaden|Schadens|Bescheid|Beitrags|Beitragskonto|Betriebs|Depot|Darlehens|Darlehen|Kredit|Konto|Kontokorrent|Vertrags|Vertrag|Policen|Personal|Buchungs|Antrags|Geschäfts|Referenz|Mandats|Mandanten|Teilnehmer|Nutzer|Benutzer|Zähler|Anschluss|Abonnement|Abo|Ausweis|Personalausweis|Reisepass|Führerschein|Steuer|Steuerkonto|Renten|Rentenversicherungs|Sozialversicherungs|Bedarfsgemeinschafts|Kindergeld|Leistungs|Partner|Geschäftspartner|Mieter|Objekt|Register|Matrikel|Identifikations|Vers|Kd|Mitgl|Pers|Vertr|St|Str|Pat|Besch|KV|PKV|GKV|RV|SV|BG|VS|EGK)';
/* Dazu jedes andere Wort mit „nummer“/„-Nr.“ („Pflegefall-Nr.“) – außer denen, die keine Person meinen. Die Nummer braucht mindestens drei Ziffern. */
const NR_KEINE = '(?:Artikel|Haus|Zimmer|Raum|Seiten|Seite|Blatt|Modell|Formular|Vordruck|Anlagen|Anlage|Positions|Telefon|Telefax|Fax|Handy|Mobil|Mobilfunk|Ruf|Rechnungs|Tarif|Zeilen|Auflagen|Ordnungs|Typ|Teile|Material|Bau|Straßen|Absatz|Kapitel|Ausgaben|Heft|Band)';
const NR_FELD = new RegExp(`(?<![\\p{L}\\p{N}])(?:(?!${NR_KEINE}[ -]?(?:Nummer|Nr))\\p{L}{2,30}-?(?:Nummer|Nr\\.?)|${NR_WORT}\\.?[ -]?(?:Nummer|Nr\\.?|Nrn?\\.?|No\\.?|Kennung|Kennzeichen|ID)|StNr\\.?|KVNR|Zeichen|Kassenzeichen|Aktenzeichen|Geschäftszeichen|AZ|Az\\.?|GZ|Gz\\.?)(?![\\p{L}\\p{N}])(?:[ \\t]*\\([^)\\n]{0,30}\\))?[ \\t]*[:.]?[ \\t]*(?:\\n[ \\t]*(?=[A-Z]{0,4}[ /-]?\\d))?`, 'giu');
const NR_KOPF = new RegExp(`(?<![\\p{L}\\p{N}])${NR_WORT}\\.?[ -]?(?:Nummer|Nr\\.?)(?![\\p{L}\\p{N}])`, 'giu');
const DATUM_TEIL = /^\d{1,2}\.\d{1,2}\.(?:\d{2}|\d{4})?[,;.]?$/;
/** Wert hinter einem Nummern-Feldwort: Gruppen mit Ziffern, kein Datum, kein Betrag, mindestens drei Ziffern. */
function nummerNach(text, ab) {
  let i = ab, ende = ab, ziffern = 0, n = 0;
  while (n < 8) {
    const m = /^([ \t]?)([^\s,;()⟦⟧]+)/.exec(text.slice(i, i + 48)); if (!m || (n > 0 && !m[1])) break;
    const w = m[2].replace(/[.:]+$/, ''), rest = text.slice(i + m[0].length);
    if (!/^[A-Za-zÄÖÜäöü0-9*][A-Za-zÄÖÜäöü0-9./*-]*$/.test(w)) break;
    const hatZ = /\d/.test(w), kurz = /^[A-ZÄÖÜ]{1,4}$/.test(w) && /^[ \t]\d/.test(rest);
    if (!hatZ && !kurz) break;
    if (n > 0 && (DATUM_TEIL.test(m[2]) || (kurz && w.length > 2))) break;
    if (/^,\d{2}(?!\d)/.test(rest) || /^[ \t]?(?:€|EUR|Euro|Cent|%)/.test(rest)) break;                                // Betrag
    if (n > 0 && /^\d{1,2}:\d{2}$/.test(w)) break;                                                                      // Uhrzeit
    ziffern += (w.match(/\d/g) || []).length; n++; i += m[0].length; ende = i - (m[2].length - w.length);
    if (m[2] !== w) break;
  }
  return ziffern >= 3 ? ende : 0;
}
const MONAT = '(?:Jan(?:uar)?|Feb(?:ruar)?|März|Mrz|Apr(?:il)?|Mai|Juni?|Juli?|Aug(?:ust)?|Sep(?:tember)?|Okt(?:ober)?|Nov(?:ember)?|Dez(?:ember)?)\\.?';
const GEBURT_RE = new RegExp(`((?<![\\p{L}])(?:geb\\.?|geboren|Geburtsdatum|Geburtstag|Geb\\.?[ -]?(?:Datum|Dat\\.?)|Geburtsdat\\.?)(?![\\p{L}])(?:[ \\t]+am)?[ \\t]*[:.]?\\s*)(\\d{1,2}[./-][ \\t]?\\d{1,2}[./-][ \\t]?(?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}\\.?[ \\t]?${MONAT}[ \\t]?\\d{4})(?!\\d)`, 'giu');
export const FIRMA_WORT = /(?<![\p{L}])(gmbh|ag|kg|ohg|ug|se|e\.\s?v\.?|stadtwerke|verwaltung|hausverwaltung|kasse|krankenkasse|gesundheitskasse|bank|sparkasse|versicherung|versicherungen|amt|finanzamt|gemeinde|stadt|kreis|landkreis|behörde|firma|praxis|kanzlei|schule|verein|team|kundenservice|service|center|zentrum|agentur|gericht|klinik|krankenhaus|apotheke|ministerium|universität|postfach|abteilung|jobcenter|familienkasse|rentenversicherung|energie|werke)(?![\p{L}])/iu;
const FIRMA_ENDE = /(?:kasse|bank|versicherung|verwaltung|werke|amt|gericht|klinik|praxis|schule|verein|service|center|zentrum|agentur|verlag|haus|gesellschaft|genossenschaft|betrieb|betriebe|abteilung|behörde|kanzlei)$/iu;
const KEIN_NAME = /^(?:Rechnung|Bescheid|Mahnung|Angebot|Vertrag|Antrag|Betreff|Datum|Seite|Anlage|Anschrift|Adresse|Absender|Empfänger|Lieferung|Sehr|Mit|Ihre?|Unser|Der|Die|Das|Neue|Alte|Rechnungsanschrift|Lieferanschrift|Postanschrift|Hausanschrift|Filiale|Standort|Büro|Haus|Im|Am|An|In|Zum|Zur|Herrn?|Frau|Familie|Eheleute)$/u;
const NW = "\\p{Lu}[\\p{Ll}ß]+(?:[-'’]\\p{Lu}?[\\p{Ll}ß]+)*";
const NAME_ZEILE = new RegExp(`^(?:(?:Herrn?|Frau|Familie|Eheleute)[ \\t]+)?(?:(?:Dr|Prof|Dipl)\\.[ \\t-]*(?:Ing\\.)?[ \\t]*)*(${NW}(?:[ \\t]+(?:\\p{Lu}\\.|von|van|de|zu|der|und|${NW})){0,3}[ \\t]+${NW})$`, 'u');
/** Steht in dieser Zeile nur ein Name (zwei bis fünf Wörter, keine Firma, kein Formularwort)? */
export function nameAusZeile(z) { const m = NAME_ZEILE.exec(z.trim()); if (!m || FIRMA_WORT.test(z)) return ''; return m[1].split(/\s+/).some((w) => KEIN_NAME.test(w) || FIRMA_ENDE.test(w)) ? '' : m[1]; }

// ── Telefonnummern ohne Feldwort ─────────────────────────────────────────────────────────────────────────────────────────────
const TEL_VOR = '(?<![\\p{L}\\p{N},/+-])(?<!\\d\\.)';   // „Fon.+49 …“ gehört dazu, „12.04321…“ nicht
const TEL_KEIN = '(?<!(?<!\\p{L})(?:Beleg|Bon|Artikel|Charge|Zählerstand|Rechnung|Bestellung|Auftrag)(?:s?-?(?:nummer|Nr\\.?))?[ ]?:?[ ]?)';
const TEL_REST = '[ ]?[/-]?[ ]?\\d(?:[ /-]{0,3}\\d){3,11}';
const TEL_RE = new RegExp(TEL_VOR + TEL_KEIN + '(?:'
  + `(?:\\+|00)\\d{2}[ ]?(?:[([]0[)\\]][ ]?)?\\(?\\d{1,5}\\)?${TEL_REST}`   // mit Land: auch direkt hinter einer Zahl („Zimmer 5 +49 …“)
  + `|\\(0(?:[ ]?\\d){1,5}\\)${TEL_REST}`                                     // Vorwahl in Klammern, auch „(0 43 21)“
  + '|0(?:[ ]\\d{2}){2}[ ]?[/-]?[ ]?\\d{2}(?:[ ]\\d{2}){1,3}'                  // Zweiergruppen „0 43 21 / 98 76 54“
  + `|(?<!\\d )0\\d{1,5}${TEL_REST})(?![\\p{L}\\p{N}]|[.,/-]\\d|[ ]?(?:€|EUR|Euro))`, 'gu');
const TEL_DATUM = /^\(?(?:(?:0[1-9]|1[0-2])[ /-](?:19|20)\d{2}|0[1-9][ /-](?:0?[1-9]|1[0-2])[ /-](?:19|20)\d{2}|0[1-9]([/-])(?:0[1-9]|1[0-2])\1\d{2})(?!\d)/;   // „01/2026 02/2026“, „01-12-2026“
/** Nummern, die mit 0 oder +Land beginnen und mindestens acht Ziffern haben. Ein Datum bleibt; dahinter wird weitergesucht. */
export function telefonFinden(t, merker) {
  let aus = '', pos = 0, m; TEL_RE.lastIndex = 0;
  while ((m = TEL_RE.exec(t))) {
    const d = TEL_DATUM.exec(m[0]);
    if (d) { TEL_RE.lastIndex = m.index + d[0].length; continue; }
    if ((m[0].match(/\d/g) || []).length < 8 || !(/\d{3}/.test(m[0]) || /^(?:[+(]|0 )/.test(m[0]))) continue;   // „01 02 03 04 05“ ist eine Zahlenreihe
    aus += t.slice(pos, m.index) + merker(m[0], 'TELEFON'); pos = TEL_RE.lastIndex;
  }
  return aus + t.slice(pos);
}

/** Verdeckt, was die gepinnte Maske nicht kennt. merker(klar, art) liefert das eigene Zeichen. */
export function eigeneFunde(text, merker, firmen = [], istAnschrift = () => true) {
  let t = text; const fest = firmen.map((f) => f.toLocaleLowerCase('de'));
  // E-Mail, auch „name (at) …“ und mit Leerzeichen um das @
  t = t.replace(/(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+[ \t]?(?:@|\((?:at|@)\)|\[(?:at|@)\])[ \t]?[\p{L}\p{N}-]+(?:[ \t]?(?:\.|\((?:punkt|dot)\)|\[(?:punkt|dot)\])[ \t]?[\p{L}\p{N}-]+)*[ \t]?(?:\.|\((?:punkt|dot)\)|\[(?:punkt|dot)\])[ \t]?[a-z]{2,}(?![\p{L}\p{N}])/giu, (m) => merker(m, 'MAIL'));
  // IBAN: jede deutsche IBAN-Form, auch ohne stimmende Prüfziffer und mit O/I/l statt 0/1
  t = t.replace(/(?<![\p{L}\p{N}])DE[ \t]?[\dOIl]{2}(?:[ \t]?[\dOIl]{4}){4}[ \t]?[\dOIl]{2}(?![\p{L}\p{N}])/gu, (m) => merker(m, 'IBAN'));
  // Karten: 13–19 Ziffern mit stimmender Prüfziffer, oder hinter einem Karten-Wort (auch teilweise verdeckt gedruckt)
  t = t.replace(/((?<![\p{L}])(?:\p{L}{0,12}-?Karten?(?:[ -]?(?:Nummer|Nr\.?))?|\p{L}{0,12}-?Cards?(?:[ -]?(?:Nummer|No\.?|Nr\.?))?|Visa)[ \t]*[:.]?[ \t]*)((?:[\dxX*•]{4}[ -]?){2,4}[\dxX*•]{0,4})(?![\dxX*•])/giu, (m, w, z) => { const k = z.replace(/[ -]+$/, ''); return (k.match(/\d/g) || []).length >= 4 ? w + merker(k, 'KARTE') + z.slice(k.length) : m; });
  t = t.replace(/(?<![\p{L}\p{N}.,/-])\d(?:[ -]?\d){12,18}(?![\p{L}\p{N}]|[.,]\d)/gu, (m) => (luhn(m) && !TEL_DATUM.test(m) ? merker(m, 'KARTE') : m));
  // Versicherten- und Kartennummern in jeder Gliederung (pro-copilot-vorbereiten.mjs)
  t = nummernFinden(t, merker);
  // weitere Diagnosen in einer Zeile mit „Diagnose“ oder „ICD“ (der Kern nimmt nur die erste)
  t = t.replace(/(?<![\p{L}\p{N}.])(?<!(?:Abb|Tab|Nr|Raum|Zimmer|Seite|Blatt|Anlage|Position|Artikel|Typ|Modell)\.? )[A-TV-Z]\d{2}\.\d{1,2}(?![\p{L}\p{N}]|\.\d|[ ]?(?:€|EUR|Euro|mm|cm|kg|kWh))/gu, (m) => merker(m, 'ICD'));   // „F32.1“ mit Punkt auch ohne das Wort davor
  t = t.replace(/^.*(?:Diagnose|ICD).*$/gimu, (z) => z.replace(/(?<![\p{L}\p{N}.])[A-TV-Z]\d{2}(?:\.\d{1,2})?(?![\p{L}\p{N}]|\.\d)/gu, (m) => merker(m, 'ICD')));
  t = t.replace(GEBURT_RE, (m, w, d) => w + merker(d, 'GEBURTSDATUM'));
  t = telefonFinden(rufnummernFinden(t, merker), merker);
  // Nummern hinter ihrem Feldwort (auch in der nächsten Zeile)
  { let aus = '', pos = 0; NR_FELD.lastIndex = 0; let m;
    while ((m = NR_FELD.exec(t))) { const ab = m.index + m[0].length, bis = nummerNach(t, ab); if (!bis) { NR_FELD.lastIndex = m.index + Math.max(1, m[0].trimEnd().length); continue; }
      aus += t.slice(pos, ab) + merker(t.slice(ab, bis), /zeichen|^a?z\b/iu.test(m[0]) ? 'AKTENZEICHEN' : 'NUMMER'); pos = bis; NR_FELD.lastIndex = bis; }
    t = aus + t.slice(pos); }
  // Tabellenkopf ohne Ziffern („Kundennummer  Vertragsnummer  Datum“), Werte in der nächsten Zeile: Nummern verdeckt, Datum und Betrag lesbar
  { const z = t.split('\n');
    for (let i = 0; i + 1 < z.length; i++) { if (/\d/.test(z[i]) || !(z[i].match(NR_KOPF) || []).length) continue;
      let j = i + 1; while (j < z.length && !z[j].trim()) j++; if (j >= z.length) break;
      z[j] = z[j].replace(/(?<![^\s])[A-Za-zÄÖÜ0-9][A-Za-zÄÖÜ0-9./-]*(?![^\s])(?![ \t]?(?:€|EUR|Euro|%))/gu, (w) => ((w.match(/\d/g) || []).length >= 4 && !DATUM_TEIL.test(w) && !/^(?:19|20)\d{2}$/.test(w) ? merker(w, 'NUMMER') : w)); }
    t = z.join('\n'); }
  return namenAmAnschriftfeld(t, merker, fest, (x) => { const m = /^⟦m(\d+)⟧$/.exec(x); return m ? istAnschrift(Number(m[1])) : false; });
}

/** Namen in einer Empfängerzeile (aus der Privaten Akte, src/ki.ts empfaengerNamen): „An“, „z. Hd.“, „Empfänger:“ + 2–3 Großwörter. */
export function empfaengerNamen(text, stellen = []) {
  const aus = [], re = /^[ \t]*(?:An|AN|[Zz]\.\s?[Hh]d\.?|[Zz]u [Hh]änden|Empfänger:?)\s+((?:[A-ZÄÖÜ][\p{L}'-]+\s+){1,2}[A-ZÄÖÜ][\p{L}'-]+)[ \t]*(?:,|$)/gmu;
  for (const m of String(text).matchAll(re)) { const n = m[1].replace(/\s+/g, ' ').trim();
    if (!FIRMA_WORT.test(n) && !stellen.some((s) => s.toLocaleLowerCase('de').includes(n.toLocaleLowerCase('de')))) aus.push(n); }
  return [...new Set(aus)];
}
/** Empfänger aus einem Briefkopf → Name für das Profil, oder '' wenn die Zeile keiner ist („Kontakt www.…“); Vorsilben wie „PLZ/Ort:“ fallen weg. */
export function empfaengerSauber(roh) {
  let z = ebnen(roh || '').split(/\n|,/)[0].replace(/\s+/g, ' ').trim();
  z = z.replace(/^(?:[\p{L}./ -]{2,24}:)\s*/u, '').replace(/^\s*(?:an|z\.\s?hd\.?|zu händen|empfänger)\s+/i, '').replace(/^\s*(?:herrn?|frau|familie|eheleute)\s+/i, '').trim();
  if (/www\.|https?:|@|\.(?:de|com|org|net|eu)\b/i.test(z) || /^(?:Kontakt|Telefon|Tel|Fax|Internet|E-?Mail|Datum|Seite|Betreff|Rechnung|Bescheid|Kunden|PLZ|Ort)(?![\p{Ll}])/iu.test(z)) return '';
  if (z.length < 3 || FIRMA_WORT.test(z) || !/\p{L}{2,}/u.test(z)) return '';
  return z;
}

/* Straßen ohne übliche Endung im Fließtext (Abnahme 2, HS-WPP 21.12.2026): „Am Alten Markt 7“, „In der Au 14b“. Die gepinnte Maske
 * kennt solche Anschriften nur am Zeilenende oder vor Komma/PLZ. Gegenfälle bleiben lesbar: „Am 7. Mai“, „In der Anlage 3“, „Im Jahr 2026“. */
const STRASSE_VOR = '(?:Am|An der|An den|An dem|Im|In der|In den|Auf dem|Auf der|Auf den|Zum|Zur|Hinter der|Hinter dem|Unter den|Vor dem|Bei der|Beim|Unterm|Überm)';
const STRASSE_FREI_RE = new RegExp(`(?<![\\p{L}\\p{N}])${STRASSE_VOR}\\s+((?:\\p{Lu}[\\p{Ll}ß-]*\\s+){0,2}\\p{Lu}[\\p{Ll}ß-]+)\\s+(\\d{1,4}\\s?[a-z]?)(?![\\p{L}\\p{N}]|[.,]\\d)`, 'gu');
const KEINE_STRASSE = new Set(['anlage', 'anlagen', 'tabelle', 'abbildung', 'abb', 'zeile', 'spalte', 'seite', 'fassung', 'klasse', 'gruppe', 'stufe', 'woche', 'kalenderwoche', 'regel', 'summe', 'höhe', 'jahr', 'jahre', 'monat', 'monate', 'tag', 'tage', 'quartal', 'ziffer', 'nummer', 'nr', 'punkt', 'abschnitt', 'absatz', 'paragraf', 'paragraph', 'kapitel', 'phase', 'runde', 'version', 'folge', 'etage', 'stock', 'reihe', 'rang', 'platz', 'band', 'heft', 'ausgabe', 'artikel', 'position', 'pos', 'teil', 'schritt', 'fall', 'alter', 'umfang', 'wert', 'betrag', 'jänner', 'januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag', 'minute', 'minuten', 'stunde', 'stunden', 'prozent', 'euro', 'raum', 'zimmer', 'gleis', 'halle', 'tor', 'bereich']);
export function strassenVerdecken(text, merker) {
  const lesbar = [];
  const out = String(text).replace(STRASSE_FREI_RE, (ganz, name) => {
    if (name.split(/\s+/).some((w) => KEINE_STRASSE.has(w.toLocaleLowerCase('de')))) { lesbar.push(ganz); return ganz; }
    return merker(ganz, 'ADRESSE');
  });
  return { text: out, lesbar };
}
/* „Frau Müller-Thurgau“ ist eine Person, auch wenn „Müller-Thurgau“ in der gepinnten Maske als fester Begriff (der Wein) lesbar bleibt; und von
 * einem Doppelnamen nach der Anrede darf nie nur die erste Hälfte verdeckt sein („Frau ⟦NAME-1⟧-Lüdenscheidt“). */
const DOPPELNAME = /((?<![\p{L}])(?:Herrn?|Frau|Familie|Eheleute)[ \t]+(?:(?:Dr|Prof)\.[ \t]*(?:med\.[ \t]*|jur\.[ \t]*)?)*)((?:\p{Lu}[\p{Ll}ß]+[ \t]+){0,2}\p{Lu}[\p{Ll}ß]+(?:-\p{Lu}[\p{Ll}ß]+)+)(?![\p{L}\p{N}-])/gu;

/** Könnte einer dieser Werte im Text stehen? Großzügig: ein Wort zählt schon mit seinem Anfang oder Ende (Verleser, Beugung), eine Nummer ohne
 *  Gliederung, ein Datum immer. Nur zum Überspringen, nie zum Verdecken. Das Verzeichnis eines Textes wird einmal gebaut. */
export function textVerzeichnis(text) {
  const g = ebnen(text).toLocaleLowerCase('de'), enden = new Set();
  for (const t of new Set([...g.split(/[^\p{L}\p{N}]+/u), ...falten(ebnen(text)).toLocaleLowerCase('de').split(/[^\p{L}\p{N}]+/u), ...g.split(/[^\p{L}]+/u)])) if (t.length >= 3) { enden.add('v' + t.slice(0, 3)); enden.add('v' + t.slice(0, 4)); enden.add('h' + t.slice(-3)); enden.add('h' + t.slice(-4)); }
  return { enden, nr: g.replace(/[^\p{L}\p{N}]/gu, '') };
}
export function koennteStehen(v, werte) {
  return werte.some((roh) => { const w = ebnen(roh).toLocaleLowerCase('de').trim();
    if ((w.match(/\d/g) || []).length >= 4) return /^\d{4}-\d{2}-\d{2}$|^\d{1,2}[./-]\s?\d{1,2}[./-]\s?\d{2,4}$/.test(w) || v.nr.includes(w.replace(/[^\p{L}\p{N}]/gu, ''));
    return w.split(/[^\p{L}\p{N}]+/u).filter((x) => x.length >= 3).some((x) => { const n = x.length >= 6 ? 4 : 3; return [x, falten(x).toLocaleLowerCase('de')].some((y) => v.enden.has('v' + y.slice(0, n)) || v.enden.has('h' + y.slice(-n))); }); });
}
const WORTRAND = '[\\p{L}\\p{N}]', ganzesWort = (x) => (/^[\p{L}\p{N}]/u.test(x) ? `(?<!${WORTRAND})` : '') + R(x) + (/[\p{L}\p{N}]$/u.test(x) ? `(?!${WORTRAND})` : '');
/** Wie firmenSchuetzen des gepinnten Kerns, aber nur ganze Wörter und jede Schreibweise mit eigenem Zeichen: sonst schützte „Art“ auch „Arthur“, und aus „MUSTERWERKE“ kam
 *  „Musterwerke“ zurück. koepfe: Tabellenköpfe, nur als ganze Zeile. sachen („Catering“ in einer Tabelle): genau so geschrieben und nie hinter einem Wort („Herr Keller“). */
export function stellenSchuetzen(firmen, koepfe = [], sachen = []) {
  const liste = [], nr = new Map(), gut = (l) => [...new Set(l.filter((x) => x.length >= 3))].sort((a, b) => b.length - a.length);
  const zeichen = (m) => { if (m[0] === '⟦') return m; if (!nr.has(m)) { if (liste.length >= 999) return m; liste.push(m); nr.set(m, liste.length); } return `⟦F${nr.get(m)}⟧`; };   // ab 1000 zählen die eigenen Zeichen
  const k = gut(koepfe), f = gut(firmen), s = gut(sachen), re = [k.length && new RegExp(`(?<=^[ \\t]*)(?:${k.map(R).join('|')})(?=[ \\t]*$)`, 'gmu'), f.length && new RegExp(`⟦[^⟦⟧]*⟧|${f.map(ganzesWort).join('|')}`, 'giu'),
    s.length && new RegExp(`⟦[^⟦⟧]*⟧|(?<!\\p{L}\\.?[ ])(?:${s.map(ganzesWort).join('|')})`, 'gu')].filter(Boolean);
  return { schuetzen: (t) => re.reduce((x, m) => x.replace(m, zeichen), t), zurueck: (t) => t.replace(/⟦F(\d+)⟧/g, (m, n) => liste[+n - 1] ?? m) };
}
/** Listen und Tabellen mit jedem Trennzeichen (Komma, mehrere Leerzeichen, Doppelpunkt …), auch nummeriert, zitiert oder nur mit einem Titel darüber: gelesen von der
 *  gepinnten Listen-Erkennung der Familienakte am ganzen Text, ersetzt, was tabellenVerdecken stehen ließ. Ein Wort allein nur dort, wo es eine ganze Zelle ist. */
export function listenVerdecken(t, vorher, merke, bleibt = []) {
  const nie = new Set(bleibt), namen = listeMitTrenner(vorher).filter((n) => !n.includes('⟦') && !nie.has(n) && !FIRMA_WORT.test(n) && !nieInListen(n)).sort((a, b) => b.length - a.length); if (!namen.length) return t;
  const eins = namen.filter((n) => !/\s/.test(n)), mehr = namen.filter((n) => /\s/.test(n)), wahl = (l) => l.map((n) => n.split(/\s+/).map(R).join('[ \\t]+')).join('|');
  if (mehr.length) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}⟦-])(?:${wahl(mehr)})(?![\\p{L}\\p{N}⟧]|-\\p{L})`, 'gu'), (m) => merke(m, 'NAME'));
  if (eins.length) t = t.replace(new RegExp(`(?<=(?:^|[\\t|;,:>]|[ ]{2}|[ ][·•∙–—/=→-])[ \\t]*["'„*_]*(?:\\d{1,3}[.)][ ]+|(?:Herrn?|Frau)[ ]+)?)(?:${wahl(eins)})(?=["'“”*_]*[ ]?(?:$|[\\t|;,:]|[ ]{2}|[ ][·•∙–—/=→-](?:[ ]|$)|\\([^()\\n]*\\)))`, 'gmu'), (m) => merke(m, 'NAME', nameWert(m)));
  return t;
}
/** Tor: profil = { eintraege, personen, stellen, nieVerdecken }. ausnahmen = false: ohne Haken zählt nicht (Verbesserungen, die an die Bausitzung gehen). */
/** Der gepinnte Kern rechnet an sehr langen Leerstrecken und an sehr langen Reihen großgeschriebener Wörter quadratisch und hielte die Oberfläche an.
 *  Dort trennen lesbare Zeichen den Text; am Ende steht er genau wie vorher da. */
export function langesTeilen(t, zeichen) {
  const offen = (klar) => zeichen({ klar, offen: true, schnitt: klar === ' ' }); let x = t.replace(/[ \t]{300,}/g, offen); if (x.length < 2000) return x;
  let n = 0; return x.split(/( )/).map((w, k, alle) => { if (k % 2 === 0) { n = /^\p{Lu}[^\n]*$/u.test(w) ? n + 1 : 0; return w; } if (n < 100 || (n < 120 && NIE_DANACH.test(alle[k - 1] || ''))) return w; n = 0; return offen(w); }).join('');
}
/** Ein Schnitt kann einen Namen treffen („Frau Berit | Osterloh“). Der zweite Durchgang schneidet darum genau dazwischen: jede Stelle liegt in einem
 *  der beiden Durchgänge mindestens 45 Wörter vom Schnitt entfernt. */
const NIE_DANACH = /^(?:Herrn?|Frau|Familie|Eheleute|Dr\.?|Prof\.?|Dipl\.-\p{L}+\.|[a-z]{1,4}\.|von|vom|van|de|der|den|dem|zu|.*:)$/iu;   // hier wird nicht geschnitten: der Name kommt erst
export function versetztTeilen(t, zeichen, istSchnitt) {
  let seit = -1; return t.split(/( |⟦m\d+⟧)/).map((w, k, alle) => { if (k % 2 && istSchnitt(w)) { seit = 0; return ' '; } if (k % 2) { if (seit < 0) return w; if ((seit === 49 || (seit > 49 && seit < 70)) && w === ' ' && !(seit < 69 && NIE_DANACH.test(alle[k - 1] || ''))) { seit = -1; return zeichen({ klar: ' ', offen: true, schnitt: true }); } return w; } if (seit >= 0 && w) seit++; return w; }).join('');
}
// „Vermieter        Mieter“ unter einem Vertrag: Rollen, keine Namen. Hinter einer Anrede („Frau Käufer“) ist es doch einer.
const ROLLENWORT = /^(?:(?:ver|unter|haupt|mit|nach|vor)?mieter(?:in|innen)?|(?:ver)?käufer(?:in|innen)?|(?:ver)?pächter(?:in)?|(?:auftrag|arbeit)(?:geber|nehmer)(?:in)?|eigentümer(?:in)?)$/i;
const FELDWORT = /^(?:(?:Vor|Nach)?name|Datum|Unterschrift|(?:mit[ ])?(?:(?:viel|freundlich|best|lieb|herzlich)en?[ ])?Grü(?:ß|ss)en?|Gruß|viele|freundliche|herzliche|RA|RAin|StB|StBin|schreibt)$/i;   // „Name“ oder „Grüße“ in der Zuordnung sperrte jeden späteren Text mit diesem Wort
export function torBauen(p, profil0, { ausnahmen = true } = {}) {
  const gelernt = new Map();   // Funde in fremdsprachigen Texten dieses Auftrags: Wert → Art
  // Text und gespeicherte Werte in derselben Suchform (Bindestriche, Ziffern); hinaus und in die Zuordnung geht das Original (mitOriginal)
  const f = (l) => (l || []).map((x) => suchform(x)), profil = { ...profil0, personen: f(profil0.personen), stellen: f(profil0.stellen), nieVerdecken: f(profil0.nieVerdecken), werte: (profil0.werte || []).map((x) => ({ ...x, wert: suchform(x.wert) })), dateinamen: (profil0.dateinamen || []).map((x) => suchform(ebnen(x))) };
  // Werte über LANG Zeichen gehen nie in ein Muster (es sprengte den Stapel, dann ginge gar nichts mehr hinaus), sie werden ohne gesucht: werteVerdecken
  const kurz = (l) => l.filter((x) => x.length <= LANG), lange = (l, art) => l.filter((x) => x.length > LANG).map((wert) => ({ wert, art }));
  profil.werte = [...profil.werte, ...lange(profil.personen, 'PERSON')]; for (const k of ['personen', 'stellen', 'nieVerdecken', 'dateinamen']) profil[k] = kurz(profil[k]);
  const alleEintraege = (profil.eintraege || []).map((e) => ({ ...e, text: suchform(e.text), gelesen: f(e.gelesen), ...(ausnahmen ? {} : { an: true, dok: [] }) }));
  const eintraege = alleEintraege.map((e) => ({ ...e, text: e.text.length > LANG ? kurz(e.gelesen)[0] || '' : e.text, gelesen: kurz(e.gelesen) })).filter((e) => e.text), langeEintraege = (docId) => alleEintraege.filter((e) => eintragAn(e, docId)).flatMap((e) => lange([e.text, ...e.gelesen], 'PERSON'));
  const anWorte = (docId) => eintraege.filter((e) => eintragAn(e, docId)).flatMap((e) => [e.text, ...e.gelesen]);
  function verdecken(text, map0, docId = null, wie = {}) {
    const e = ocrUmlauteZusammen(ebnen(text)).replace(/⟦([^⟦⟧\n]{0,60})⟧/g, (m, x) => (wie.eigen && Object.hasOwn(map0 || {}, m) ? m : `‹${x}›`));
    // Wirft hier etwas, geht nichts hinaus und die Person bekommt die ruhige Meldung
    try { return mitOriginal(e, map0, (such, map1) => inSuchform(such, map1, docId, wie)); } catch (f) { console.warn('Maske', f && f.name);   // nie die Meldung: ein Muster trüge den Wert ins Protokoll
      return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' }; }
  }
  function inSuchform(text, map0, docId, { zeigen = false, eigen = false, ganz = [] }) {
    let map = { ...(map0 || {}) };
    const st = [];                                                                        // eigene Zeichen ⟦m1⟧ … → { klar, tok | offen }
    const zahl = {}; for (const k of Object.keys(map)) { const m = /^⟦([A-Z][A-Z0-9_]*)-(\d+)⟧$/.exec(k); if (m) zahl[m[1]] = Math.max(zahl[m[1]] || 0, +m[2]); }
    const zurueckMap = new Map(Object.entries(map).map(([k, v]) => [String(v), k]));
    const zeichen = (x) => { st.push(x); return `⟦m${st.length}⟧`; };
    const klarVon = (s) => s.replace(/⟦m(\d+)⟧/g, (m, n) => (st[n - 1] ? st[n - 1].klar : m));
    // „Dr“ oder „Frau“ allein ist ein Titel – außer die Person hat genau das selbst eingetragen („Phil“, „Dr“): Eigenes geht immer vor
    const eigen1 = new Set([...anWorte(docId), ...profil.personen].flatMap((x) => { const w = x.trim().split(/[\s,]+/).filter(Boolean); return w.length === 1 ? w : [x.trim(), ...w.filter((y) => !titelStelle('', y.replace(/\.$/, ''), '. ⟦'))]; }).map((x) => x.replace(/\.$/, '').toLocaleLowerCase('de')));
    const istEigen = (x) => eigen1.has(String(x).trim().replace(/\.$/, '').toLocaleLowerCase('de')), titelNur = (x) => nurTitel(x) && !istEigen(x), wortNur = (x) => (FELDWORT.test(x) || ROLLENWORT.test(x)) && !istEigen(x);   // „Mieter“ lesbar ist kein Leck
    // „Testfeld, Li“ aus dem eigenen Profil: das finden die Einträge selbst, auch Nachname vorn. Hier nichts davon herauslösen.
    const eigeneWorte = new Set([...anWorte(docId), ...profil.personen].flatMap((x) => x.toLocaleLowerCase('de').split(/[\s,]+/)).filter((x) => x.length >= 2)), nurEigene = (k) => k.toLocaleLowerCase('de').split(/[\s,]+/).filter(Boolean).every((x) => eigeneWorte.has(x));
    const merker = (klar, art, wert, sicher) => { const nw = art === 'NAME' && !sicher && !istEigen(klar) ? nummerWort(klar) : null; if (nw) return nw[0] ? merker(nw[0], art) + nw[1] + nw[2] : klar; if (!sicher && (titelNur(klar) || (FELDWORT.test(klar) && !istEigen(klar)))) return klar; const k = klarVon(klar), w = klarVon(wert || klar); let tok = zurueckMap.get(w); if (!tok) { zahl[art] = (zahl[art] || 0) + 1; tok = `⟦${art}-${zahl[art]}⟧`; map[tok] = w; zurueckMap.set(w, tok); } return zeichen({ klar: k, tok }); };
    const rein = (x) => suchform(ocrUmlauteZusammen(ebnen(x))), istFrei = (w) => eintraege.some((e) => !eintragAn(e, docId) && [e.text, ...e.gelesen].some((x) => gleichWort(x, w) || (NUR_NUMMER(x) && x.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase() === w.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase()))), merke = (k, art, wert) => (istFrei(k) ? k : merker(k, art, wert)), bleibt = [], koepfe = [], spaltenworte = [];
    const fremde = (x) => x.replace(/⟦([^⟦⟧\n]{0,60})⟧/g, (m, x) => (eigen && Object.hasOwn(map, m) ? zeichen({ klar: m, tok: m }) : `‹${x}›`)).replace(/⟦(?!m\d+⟧)/g, '‹').replace(/(?<!⟦m\d+)⟧/g, '›').replace(/\[\[([A-Z][A-Z0-9_]*_\d+)\]\]/g, '‹$1›');   // eigen: zweiter Durchgang über Text aus der Maske – nur dort sind Platzhalter die eigenen
    const nameKlar = (z) => { const m = /^⟦m(\d+)⟧$/.exec(z), x = m && st[m[1] - 1]; return m ? (x && /^⟦(?:NAME|PERSON)-/.test(x.tok || '') ? x.klar : null) : /^⟦(?:NAME|PERSON)-/.test(z) && typeof map[z] === 'string' ? map[z] : null; };
    let t = fremde(rein(text)); for (const x of langeEintraege(docId)) t = t.replace(langesMuster(x.wert), (m) => merker(m, x.art));
    t = titelImText(riesenWorte(werteVerdecken(t, (profil.werte || []).filter((x) => x.wert.length > LANG), merker), merker), profil.dateinamen, merke);
    t = t.replace(/((?:Ordner|Dokument) „)([^“\n]{1,200})(“)/gu, (m, a, n, e) => a + titelVerdecken(n, merke) + e);   // Ordnernamen wie Titel
    let vorListen = '', kannVorname = istVorname;
    const unberuehrt = t, istAdresse = (z) => { const m = /^⟦m(\d+)⟧$/.exec(z), x = m && st[m[1] - 1]; return Boolean(x && /^⟦ADRESSE-/.test(x.tok || '')); };
    // ganz: Feldwerte, die nur ganz verdeckt hinausgehen – außer genau diesen Wert hat die Person freigegeben
    for (const g of ganz.map((x) => fremde(rein(x))).filter((x) => x.trim() && !eintraege.some((e) => !eintragAn(e, docId) && [e.text, ...e.gelesen].some((w) => gleichWort(w, x))))) t = t.split(`„${g}“`).join(`„${merker(g, 'ANGABE', nurHier(klarVon(g)))}“`);
    t = namenImText(t, (k, art, wert) => (nurEigene(k) ? k : merke(k, art, wert)));
    t = namenVorAnschrift(anschriftGanz(t, merke), istAdresse, merke);
    { const vorher = t, ab = st.length, vornamen = [], vorname = (w) => istVorname(w) || eigeneWorte.has(w.toLocaleLowerCase('de')); t = geburtslisteVerdecken(t, merke); t = listenVerdecken(tabellenVerdecken(t, merke, bleibt, koepfe, spaltenworte, vorname, vornamen), vorher, merke, [...bleibt, ...koepfe, ...spaltenworte]); vorListen = vorher; kannVorname = vorname;
      t = vornamenDazu(vornamenDazu(nachnamenDazu(t, vornamen, merke), st.slice(ab).filter((x) => /^⟦NAME-/.test(x.tok || '')).map((x) => x.klar), merke), spaltenworte, merke, vorname); }
    t = namenAusBeschriftung(nameUnterFeld(t, merke), merke); t = namenWeiter(spalteUeberAnschrift(t, merke), nameKlar, merke);
    t = kontaktFinden(namenAusBeschriftung(t, merke).replace(/\t/g, ' '), merke);   // zweimal: hinter einem gefundenen Namen steht oft gleich die nächste Beschriftung
    t = namenWeiter(t, nameKlar, merke);
    const muster = eintraegeMuster(eintraege, docId);
    const mitMuster = (s, tun) => (muster ? s.replace(muster.re, (...a) => { const m = { 0: a[0], groups: a[a.length - 1] }, x = muster.treffer(m); return x && muster.gilt(x, a[0]) ? tun(x, a[0]) : a[0]; }) : s);
    t = mitMuster(t, (x, s) => (!x.an ? zeichen({ klar: s, offen: true }) : selbstVerdecken(x.e) ? merker(s, NUR_NUMMER(x.e.text) ? 'NUMMER' : 'PERSON', x.e.text) : s));
    t = aehnlicheVerdecken(t, eintraege, docId, merker);
    // „Mag Osterloh“ in „Meine Angaben“: auch „Mag“ allein ist dann der Name (der Kern überspringt solche Wörter)
    { const kurz = [...new Set([...anWorte(docId), ...profil.personen].filter((x) => /\S\s+\S/.test(x)).flatMap((x) => x.split(/[\s,]+/)).filter((x) => /^\p{Lu}\p{L}{1,4}$/u.test(x) && titelWort(x) && !nurTitel(x)))]; if (kurz.length) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}.-])(?:${kurz.flatMap((x) => [x, x.toUpperCase()]).join('|')})(?![\\p{L}\\p{N}.-])`, 'gu'), (m) => merker(m, 'PERSON')); }
    const an = anWorte(docId); t = ganzeNamen(t, [...an.filter((w) => !/\d/.test(w)), ...profil.personen], merker); t = geklebteNamen(t, [...an.filter((w) => !/\d/.test(w)), ...(profil.personen || [])], (m, name) => merker(m, 'PERSON', name)); const istAn = (w) => an.some((a) => gleichWort(a, w));
    // Eine Firma aus einem Wort („Otto“) ist hier ein Name, sobald sie im Text hinter einer Anrede steht („Herr Otto Quendelin“)
    const alsPerson = (s) => !/\s/.test(s) && new RegExp(`(?<!\\p{L})(?:Herrn?|Frau|Familie|Fam\\.|Eheleute|Dr\\.|Prof\\.)[ \\t]+(?:Dr\\.[ ]?)?${R(s)}(?![\\p{L}\\p{N}])`, 'iu').test(unberuehrt);
    const firmen = [...new Set([...(profil.stellen || []).filter((s) => !istAn(s) && !alsPerson(s)), ...werteLesbar(t, profil.werte || [])])];
    t = dateiNamen(t, merker);
    // gespeicherte Angaben; Firmen davor schützen („Stadtwerke Musterstadt“ bleibt lesbar)
    { const f0 = stellenSchuetzen(firmen); t = f0.zurueck(werteVerdecken(f0.schuetzen(t), profil.werte || [], merker)); }
    // russischer, arabischer, englischer Text: der gepinnte Kern kennt nur deutsche Briefe. Bekanntes aus früheren Stücken gilt auch hier.
    t = fremdVerdecken(t, map, merker);
    // Straßen, die der Kern ohne PLZ nicht kennt, und lange Bindestrich-Ketten (dort rechnet er exponentiell)
    t = kettenVerdecken(strassenVorab(t, merke), merke);
    t = anredeNamen(t.replace(DOPPELNAME, (m, a, n) => a + merker(n, 'NAME')), merker); t = namenWeiter(t, nameKlar, merke);
    t = eigeneFunde(t, merker, firmen, (n) => { const x = st[n - 1] || {}; return !/^⟦(?:ADRESSE|ORT|PLZ)-/.test(x.tok || '') ? false : /\d.*(?<!\d)\d{5}(?!\d)/s.test(x.klar) ? 'ganz' : true; });
    const str = strassenVerdecken(t, merker); t = str.text;
    const ohneTab = (l) => l.map((x) => x.replace(/\t/g, ' ')), fs = stellenSchuetzen([...firmen, ...str.lesbar, ...keineAnschrift(t, [...an, ...profil.personen])], ohneTab(koepfe), ohneTab(bleibt.filter((x) => !auchPerson(unberuehrt, x) && !eigeneWorte.has(x.toLocaleLowerCase('de')) && !st.some((y) => y.klar === x && /^⟦(?:NAME|PERSON)-/.test(y.tok || '')))));
    // Feste Ausdrücke („Vertragsnummer:“, „Versicherte Person“) als ganzes Wort und genau so geschrieben, sonst würde aus „Mietvertragsnummer“ „MietVertragsnummer“
    const fest = [...new Set(festeAusdruecke(t))].sort((a, b) => b.length - a.length), festRe = fest.length ? new RegExp(`⟦[^⟦⟧]*⟧|(?<![\\p{L}\\p{N}])(?:${fest.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;
    const festMerken = (x) => (festRe ? x.replace(festRe, (m) => (m[0] === '⟦' ? m : zeichen({ klar: m, fest: true }))) : x);
    t = langesTeilen(festMerken(t), zeichen);
    const geschuetzt = fs.schuetzen(t);
    const personen = [...new Set([...an.filter((w) => !/\d/.test(w) && !/^\S*-\S*$/.test(w)), ...(profil.personen || []), ...empfaengerNamen(geschuetzt, firmen)])].filter((w) => w.length >= 3);
    const basis = { personen, stellen: firmen, nieVerdecken: [...new Set([...(profil.nieVerdecken || []), ...firmen])].filter((w) => !istAn(w)) };
    const personWoerter = new Set(personen.flatMap((n) => n.toLocaleLowerCase('de').split(/\s+/)).filter((x) => x.length >= 3));
    // Der Kern entschärft fremde ⟦…⟧ selbst und lässt nur Firmen-Merker ⟦F1⟧ stehen: unsere eigenen Zeichen gehen als solche hinein (ab 1001) und kommen als ⟦m1⟧ zurück.
    if (st.length > 8999) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };
    const alsF = (x) => x.replace(/⟦m(\d+)⟧/g, (m, n) => `⟦F${1000 + Number(n)}⟧`), alsM = (x) => x.replace(/⟦F(\d{4})⟧/g, (m, n) => `⟦m${Number(n) - 1000}⟧`);
    const imKern = (x, pr) => { const k = maskieren(p, alsF(x), pr, map, { firmen: true });
       // Der Kern schreibt hinter eine verdeckte Diagnose ihre Gruppe („⟦ICD-1⟧ [Psyche]“): das verriete die Gesundheit und stünde nach dem Rückweg im Dokument
      const ohneGruppe = k.text.replace(/(⟦ICD-\d+⟧) \[(\p{L}[\p{L}/]*)\]/gu, (m, t, g) => (x.includes(`${k.map[t]} [${g}]`) ? m : t));
      // „Dr“ oder „Herr“ allein ist kein Fund: sofort zurück in den Text und nie in die Zuordnung. Sonst sperrte es jeden Brief mit einem zweiten „Dr.“
      // „MED“ in „DR. MED. KOCH“ zählt nur dort als Titel, wo die Kette steht; kommt es auch anders vor, bleibt es überall verdeckt.
      const titel = new Map(), offen = () => Object.entries(k.map).filter(([t, w]) => !titel.has(t) && !Object.hasOwn(map, t) && /^⟦(?:NAME|PERSON)-/.test(t) && typeof w === 'string' && w.length < 80 && !istEigen(w)); let fertig = ohneGruppe;
      for (let n = 0, neu = true; neu && n < 6; n++) { neu = false; for (const [t, w] of offen()) { const teile = fertig.split(t); if (!nurTitel(w) && !FELDWORT.test(w) && !(ROLLENWORT.test(w) && teile.length > 1 && !teile.slice(0, -1).some((x) => /(?:(?:Herrn?|Frau|Familie|Eheleute)[ ]{1,3}|(?<!\p{L})(?:Dr|Prof)\.[ ]|(?:^|[\n\t])[ ]{0,3}(?:(?:Nach|Familien|Geburts)?name|Vor- und Nachname)[ ]?:[ ]{0,3})$/iu.test(x) || vornameDavor(x))) && !(teile.length > 1 && /^[\p{L} .-]+$/u.test(w) && teile.every((x, i) => !i || titelStelle(teile[i - 1], w, x.slice(0, 40))))) continue; titel.set(t, w); fertig = teile.join(w); neu = true; } }
      return { ...k, text: alsM(fertig), leck: k.leck && !titelNur(k.leck) && !wortNur(k.leck) ? alsM(k.leck) : null, map: Object.fromEntries(Object.entries(k.map).filter(([t]) => !titel.has(t)).map(([t, w]) => [t, typeof w === 'string' ? alsM(w) : w])) }; };
    let r = imKern(geschuetzt, basis);
    if (r.schonPseudonymisiert) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };   // darf nicht vorkommen: dann geht nichts hinaus
    // Netz: der Kern sieht auch den Text ohne unsere eigenen Funde. Nimmt eine unserer Regeln nur einen Teil eines Namens weg, erkennt er den Rest sonst nicht mehr.
    const stand = st.length, vorab = [], mz = (k, art) => { if (art === 'GEBURTSDATUM') return k; if (/^(?:NAME|PERSON)$/.test(art)) vorab.push(klarVon(k)); return zeichen({ klar: klarVon(k), tok: `⟦${art}-0⟧` }); };
    let u = kontaktFinden(namenImText(unberuehrt, (k, art, wert) => (wert || nurEigene(k) ? k : mz(k, art))).replace(/\t/g, ' '), mz); u = eigeneFunde(kettenVerdecken(strassenVorab(u, mz), mz), mz, firmen, (n) => { const x = st[n - 1] || {}; return !/^⟦(?:ADRESSE|ORT|PLZ)-/.test(x.tok || '') ? false : /\d.*(?<!\d)\d{5}(?!\d)/s.test(x.klar) ? 'ganz' : true; });
    u = langesTeilen(festMerken(fs.schuetzen(strassenVerdecken(u, mz).text)), zeichen);
    // In Stücken: der Kern rechnet auf sehr langen Texten im Quadrat. Die Stücke überlappen, damit kein Name an ihrer Grenze liegt.
    if (u.length > 20000) u = [...new Set(u.split(/(?<=[\n;])/))].join('');   // was sich wiederholt (Kopfzeilen, Formulare), nur einmal ansehen
    const blicke = []; if (st.length <= 8999) for (let von = 0; von < u.length;) { let bis = Math.min(u.length, von + 1000); if (bis < u.length) { const k = Math.max(u.lastIndexOf('\n', bis), u.lastIndexOf(' ', bis)); if (k > von + 500) bis = k; }
      blicke.push(maskieren(p, alsF(u.slice(von, bis)), { ...basis, nieVerdecken: [...basis.nieVerdecken] }, {}, { firmen: true })); if (bis >= u.length) break; const z = u.indexOf(' ', bis - 200); von = z > 0 && z < bis ? z : bis; }
    const ersterBlick = { map: blicke.filter((b) => !b.schonPseudonymisiert).flatMap((b) => Object.entries(b.map).filter(([, w]) => !b.unsicher.includes(w))) }; st.length = stand;
    const netz = [...new Set(ersterBlick.map.flatMap(([k, w]) => (/^⟦(?:NAME|PERSON|GEBURTSORT)-/.test(k) && typeof w === 'string' ? namensWorte(w) : [])).concat(vorab.flatMap(namensWorte)))];
    const lesbar = r.unsicher.filter((u) => !u.toLocaleLowerCase('de').split(/\s+/).some((x) => personWoerter.has(x)));
    if (lesbar.length) r = imKern(geschuetzt, { ...basis, nieVerdecken: [...basis.nieVerdecken, ...lesbar] });
    const istSchnitt = (z) => { const m = /^⟦m(\d+)⟧$/.exec(z); return Boolean(m && st[m[1] - 1] && st[m[1] - 1].schnitt); };
    if (st.some((x) => x.schnitt)) { map = r.map; const vorher = r, zweit = versetztTeilen(r.text.replace(/⟦([A-Z][A-Z0-9_]*-\d+)⟧/g, (m) => (Object.hasOwn(map, m) ? zeichen({ klar: m, tok: m }) : m)), zeichen, istSchnitt);
      if (st.length > 8999) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };
      r = imKern(ohneMarke(zweit), lesbar.length ? { ...basis, nieVerdecken: [...basis.nieVerdecken, ...lesbar] } : basis); if (r.schonPseudonymisiert) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' }; r = { ...r, leck: vorher.leck || r.leck }; }
    // Was der Kern halb fand, zu Ende führen; seine Nummern zuerst übernehmen
    map = r.map;
    for (const [k, v] of Object.entries(map)) { const m = /^⟦([A-Z][A-Z0-9_]*)-(\d+)⟧$/.exec(k); if (m) { zahl[m[1]] = Math.max(zahl[m[1]] || 0, +m[2]); if (typeof v === 'string') zurueckMap.set(klarVon(v), k); } }
    const spaet = []; let roh = namenWeiter(fs.zurueck(ohneMarke(r.text)).replace(/⟦m(\d+)⟧/g, (m, n) => (st[n - 1] && (st[n - 1].tok || (st[n - 1].fest && st[n - 1].klar))) || m), nameKlar, (k, art, wert) => { spaet.push(k); return merke(k, art, wert); }); roh = umAnschrift(roh, (k, art) => { if (art === 'NAME') spaet.push(k); return merke(k, art); }, nameKlar);
    roh = nameUeberAnschrift(roh, (k, art) => { spaet.push(k); return merke(k, art); });
    roh = nameVorAnschrift(roh, (k, art) => { spaet.push(k); return merke(k, art); }, (z) => (typeof map[z] === 'string' ? klarVon(map[z]) : ''));
    roh = titelRest(roh, (k, art) => { spaet.push(k); return merke(k, art); }, nameKlar);
    { const klar = (m) => { const x = /^⟦m(\d+)⟧$/.exec(m), w = x ? st[x[1] - 1]?.klar : map[m]; return typeof w === 'string' ? klarVon(w) : ''; };
      roh = kleineTabellen(roh, vorListen, (k, art, wert) => { if (art === 'NAME' || art === 'ADRESSE') spaet.push(k); /* auch Orte überall: sonst sperrt die Leck-Prüfung „Kiel“ aus der nächsten Zeile */ return merke(k, art, wert); }, kannVorname, (x) => (x.match(/⟦[^⟦⟧]*⟧/g) || []).reduce((n, m) => n + (klar(m).split('\n').length - 1), 0),
        (w) => [w, w.split(/[\s,]+/).filter(Boolean).reverse().join(' ')].some(istFrei) || / /.test(w) && !istAn(w) && !alsPerson(w) && [...firmen, ...(profil.nieVerdecken || [])].some((x) => gleichWort(x, w))); }
    spaet.push(...Object.entries(map).flatMap(([k, v]) => (/^⟦ADRESSE-/.test(k) && typeof v === 'string' && !v.includes('⟦') && nameVorStrasse(v)) || []));
    const amSchnitt = Object.entries(map).flatMap(([k, v]) => (/^⟦(?:NAME|PERSON)-/.test(k) && typeof v === 'string' && / /.test(v) && !/[⟦\n]/.test(v) && roh.includes(v) ? [v] : []));   // ein ganzer Name über einem Schnitt
    const namen = [...new Set([...spaet, ...netz, ...amSchnitt])].filter((x) => x.length >= 3 && x.length <= LANG && !istFrei(x)).sort((a, b) => b.length - a.length);   // derselbe Name steht oft noch woanders
    if (namen.length) roh = roh.replace(new RegExp(`⟦[^⟦⟧]*⟧|(?<![\\p{L}\\p{N}])(?:${namen.flatMap((x) => [...new Set([x, x.toUpperCase(), x.toLowerCase().replace(/(?<!\p{L})\p{L}/gu, (y) => y.toUpperCase())])]).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}])`, 'gu'), (m) => (m[0] === '⟦' ? m : merker(m, 'NAME', netz.includes(m) ? undefined : nurHier(m))));
    for (let k = 0; k < 3; k++) { const neu = umAnschrift(roh, merke, nameKlar); if (neu === roh) break; roh = neu; }
    // „Lieferadresse Fliederweg 9“ ging als Ganzes: die Beschriftung kommt zurück in den Text, der Rest behält einen Platzhalter. Erst hier, damit keine Regel davor den Namen in der Nähe verliert.
    const weg = new Set(); roh = roh.replace(/⟦m(\d+)⟧/g, (m, n) => (st[n - 1] && st[n - 1].tok) || m).replace(/⟦(?:ADRESSE|NAME|PERSON)-\d+⟧/g, (z) => { const v = map[z]; if (typeof v !== 'string' || Object.hasOwn(map0 || {}, z) || v.includes('⟦') || istEigen(v)) return z;
      const l = ohneAnschriftWort(v); if (!l) return z; weg.add(z); return l.map((x, i) => (i % 2 || !x ? x : merker(x, z.slice(1, z.indexOf('-'))))).join(''); }).replace(/⟦m(\d+)⟧/g, (m, n) => (st[n - 1] && st[n - 1].tok) || m);
    for (const z of weg) if (!roh.includes(z)) { zurueckMap.delete(map[z]); delete map[z]; }
    const ein = (s, wie) => s.replace(/⟦m(\d+)⟧/g, (m, n) => { const x = st[n - 1]; return !x ? m : x.tok || wie(x); });
    const aus = { ...r.map }; for (const [k, v] of Object.entries(aus)) if (typeof v === 'string' && v.includes('⟦')) aus[k] = klarVon(fs.zurueck(v));
    // Ein schon verdeckter Text läuft ein zweites Mal durch (Umfang, pro-copilot-lauf.mjs): aus „Anschrift: ⟦ADRESSE-2⟧“ darf kein ⟦ADRESSE-3⟧ mit dem
    // Wert „⟦ADRESSE-2⟧“ werden – der Rückweg löst nur eine Ebene auf, die Antwort zeigte den Platzhalter statt der Anschrift.
    for (const [k, v] of Object.entries(aus)) if (typeof v === 'string' && v !== k && !(map0 && Object.hasOwn(map0, k)) && /^⟦[A-Z][A-Z0-9_]*-\d+⟧$/.test(v) && Object.hasOwn(aus, v)) { roh = roh.split(k).join(v); delete aus[k]; }
    // Ebenso, wenn der Wert einen Platzhalter nur enthält („Herrn ⟦NAME-1⟧“): gleich den echten Wert eintragen.
    for (let n = 0; n < 3; n++) for (const [k, v] of Object.entries(aus)) if (typeof v === 'string' && !(map0 && Object.hasOwn(map0, k))) aus[k] = v.replace(/⟦[A-Z][A-Z0-9_]*-\d+⟧/g, (m) => (m !== k && typeof aus[m] === 'string' ? nurHierWeg(aus[m]) : m));
    // Leck-Prüfung mit den Ausnahmen: ausgenommene Stellen zählen als ⟦·⟧, alles andere muss verdeckt sein.
    const pruef = ein(roh, () => '⟦·⟧');
    let leck = r.leck && !pruef.includes(r.leck) ? null : r.leck;   // inzwischen verdeckt; unten wird der fertige Text noch einmal ganz geprüft
    if (!leck && muster) mitMuster(pruef.replace(/⟦[^⟦⟧]*⟧/g, (m) => '⟦' + ' '.repeat(Math.max(0, m.length - 2)) + '⟧'), (x, s) => { if (x.an && selbstVerdecken(x.e)) leck = leck || s; return s; });
    if (!leck) leck = leckSuchen(fs.schuetzen(pruef), Object.fromEntries(Object.entries(aus).filter(([, v]) => !titelNur(v) && !wortNur(v))));
    if (!leck) { const x = fremdeFunde(fs.schuetzen(pruef).replace(/⟦[^⟦⟧]*⟧/g, '⟦·⟧'), 'auto').find((y) => !istAllgemein(y.wert) && !titelNur(y.wert) && !wortNur(y.wert) && wertRe(y.wert)); if (x) leck = x.wert; }
    // Sicherung: kein Platzhalter geht hinaus, den die Zuordnung nicht kennt – im Rückweg bliebe er stehen oder bekäme später einen fremden Namen
    if ((ein(roh, () => '').match(/⟦[A-Z][A-Z0-9_]*-\d+⟧/g) || []).some((z) => !Object.hasOwn(aus, z))) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };
    return { text: ein(roh, (x) => (zeigen ? `\uE000${x.klar}\uE001` : x.klar)), map: aus, leck, pruef };
  }
  /* Zwei Durchgänge: nach dem Verdecken kann ein Fund erst frei stehen. Was danach noch als Fund dasteht, meldet die Leck-Prüfung. */
  function fremdVerdecken(t, map, merker) {
    for (const [k, w] of Object.entries(map)) if (typeof w === 'string' && /^⟦(?:NAME|PERSON)-/.test(k) && /[А-Яа-яЁёء-ي]/.test(w)) gelernt.set(nurHierWeg(w), 'NAME');
    for (let n = 0; n < 2; n++) { const l = new Map(fremdeFunde(t, 'auto').map((x) => [x.wert, x.art])); for (const [w, art] of l) if (art !== 'NAME' || !/ /.test(w) || w.length < 60) gelernt.set(w, art);
      for (const [w, art] of gelernt) { if (!l.has(w)) l.set(w, art); if (art === 'NAME') for (const f of namensFormen(t, w)) if (!l.has(f)) l.set(f, 'NAME'); }
      for (const x of bekannteFunde(t, [...gelernt].map(([wert, art]) => ({ wert, art })))) if (!l.has(x.wert)) l.set(x.wert, x.art);   // GROSS, lateinisch geschrieben, andere Vorwahl
      const neu = werteVerdecken(t, [...l].map(([wert, art]) => ({ wert, art })), merker); if (neu === t) break; t = neu; }
    return t;
  }
  return {
    verdecken,
    /** Was das Profil kennt – für den Verlauf: nur ein neuer Wert macht einen alten Text noch einmal prüfenswert. */
    bekannt: () => [...gelernt.keys(), ...anWorte(null), ...(profil.personen || []), ...(profil.werte || []).map((x) => x.wert)],
    zurueck(text, map) { const r = zurueckfuehren(p, text, map), fremd = [];
      // eigene Zeichen oder erfundene Klammern, die das Modell schreibt, kommen nie in ein Dokument (offen → der Vorschlag wird abgelehnt)
      const t = ohneMarke(nurHierWeg(r.text)).replace(/⟦([^⟦⟧\n]*)⟧/g, (m) => { if (!r.offen.includes(m)) fremd.push(m); return /^⟦[A-Z][A-Z0-9_]*-\d+⟧$/.test(m) ? m : '…'; });
      return { text: t, offen: [...r.offen, ...fremd] }; },
    pruefen: (antwort, klar, map, gesendet) => rueckwegPruefen(antwort, klar, map, gesendet).filter((x) => x.stufe !== 'ok' && x.kennung !== 'PLATZHALTER-UEBRIG' && x.kennung !== 'PLATZHALTER-FEHLT').map((x) => x.satz),
  };
}

// ── Profil: speichern, umrechnen, ändern (die Ablage selbst gibt pro-copilot-ki.mjs herein) ──────────────────────────────────
const neueId = () => `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** Alte Einstellungen (zwei Listen: „immer verdecken“ und „darf Claude sehen“) → Einträge. Lesbar wird nur, was ausdrücklich angehakt war. */
export function umrechnen(profilAlt, freiAlt) {
  const l = []; const da = (w) => l.find((e) => e.text === w);
  for (const w of profilAlt || []) { const e = eintragSauber({ id: 'alt:' + w, text: w, an: true, quelle: 'selbst' }); if (e && !da(e.text)) l.push(e); }
  for (const w of freiAlt || []) { const e = eintragSauber({ id: 'alt:' + w, text: w, an: false, quelle: 'frei' }); if (!e) continue; const x = l.find((y) => y.text.toLocaleLowerCase('de') === e.text.toLocaleLowerCase('de')); if (x) x.an = false; else l.push(e); }
  return { v: 2, eintraege: l, weg: [] };
}
export function profilLesen(roh, alt) {
  if (roh && roh.v === 2 && Array.isArray(roh.eintraege)) return { v: 2, eintraege: roh.eintraege.map(eintragSauber).filter(Boolean).slice(0, 400), weg: (Array.isArray(roh.weg) ? roh.weg : []).filter((x) => typeof x === 'string').slice(-400) };
  return umrechnen(alt.profil, alt.frei);
}
/** Alle Zeilen: eigene Einträge und die von selbst übernommenen Namen (Empfänger, Meine Angaben), soweit nicht ersetzt oder entfernt. */
export function zeilen(p, auto) {
  const hat = (w) => p.eintraege.some((e) => [e.text, ...e.gelesen].some((x) => gleichWort(x, w))) || p.weg.some((x) => gleichWort(x, w));
  const a = []; for (const x of auto) { const e = eintragSauber({ id: 'auto:' + x.text, text: x.text, an: true, quelle: x.quelle }); if (e && !hat(e.text) && !a.some((y) => gleichWort(y.text, e.text))) a.push({ ...e, auto: true }); }
  return [...p.eintraege, ...a];
}
/** Ändert das Profil und gibt es zurück. `z` ist eine Zeile aus zeilen(); eine übernommene Zeile wird dabei zum eigenen Eintrag. */
export const aendern = {
  _fest(p, z, teil) { const i = p.eintraege.findIndex((e) => e.id === z.id); const neu = eintragSauber({ ...z, ...teil, id: z.auto ? neueId() : z.id }); if (!neu) return p;
    const l = p.eintraege.slice(); if (i >= 0) l[i] = neu; else l.push(neu); return { ...p, eintraege: l, weg: p.weg.filter((w) => !gleichWort(w, neu.text)) }; },
  neu(p, text, teil = {}) { const t = String(text).replace(/\s+/g, ' ').trim(); if (t.length < 2) return p; const da = p.eintraege.find((e) => e.text.toLocaleLowerCase('de') === t.toLocaleLowerCase('de')); return da ? this._fest(p, da, teil) : this._fest(p, { id: neueId(), text: t, gelesen: [], an: true, dok: [], quelle: 'selbst' }, teil); },
  /** Text ändern: die alte Schreibweise steht oft genau so im Dokument (Verleser) – ein übernommener oder ähnlicher Wert wird weiter mit behandelt. */
  text(p, z, text) { const t = String(text).replace(/\s+/g, ' ').trim(); if (t === z.text) return p; if (t.length < 2) return p; const aehnlich = z.auto || z.quelle === 'empfaenger' || abstand(falten(t), falten(z.text), Math.ceil(t.length / 3)) <= Math.ceil(t.length / 3);
    return this._fest(p, z, { text: t, gelesen: aehnlich ? [...z.gelesen, z.text] : z.gelesen }); },
  gelesenWeg(p, z, g) { return this._fest(p, z, { gelesen: z.gelesen.filter((x) => x !== g) }); },
  /** Haken: weg = lesbar, ab Werk nur in diesem Dokument; ohne offenes Dokument überall. Haken wieder dran = verdeckt. */
  haken(p, z, an, docId) { return an ? this._fest(p, z, { an: true, dok: docId ? z.dok.filter((d) => d !== docId) : [] }) : docId ? this._fest(p, z, { dok: [...z.dok, docId] }) : this._fest(p, z, { an: false }); },
  immer(p, z, immer, docId) { return immer ? this._fest(p, z, { an: false }) : this._fest(p, z, { an: true, dok: docId ? [...z.dok.filter((d) => d !== docId), docId] : z.dok }); },
  weg(p, z) { return { ...p, eintraege: p.eintraege.filter((e) => e.id !== z.id), weg: [...new Set([...p.weg, z.text, ...z.gelesen])].slice(-400) }; },
};
