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
import { falten, leckSuchen, maskieren, ocrUmlauteZusammen, zurueckfuehren } from './ki-kern/maske.mjs';
import { firmenSchuetzen } from './ki-kern/sortierkern/ki-sortieren.mjs';
import { dateiNamen, ebnen, geklebteNamen, nummernFinden, istFirma, nurHier, nurHierWeg, werteLesbar, werteVerdecken } from './pro-copilot-vorbereiten.mjs';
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
  const text = ebnen(e.text).replace(/\s+/g, ' ').trim().slice(0, 200); if (text.length < 2) return null;
  const wl = (l) => [...new Set((Array.isArray(l) ? l : []).filter((x) => typeof x === 'string').map((x) => ebnen(x).replace(/\s+/g, ' ').trim()).filter((x) => x.length >= 2 && x !== text))].slice(0, 20);
  return { id: String(e.id || ''), text, gelesen: wl(e.gelesen), an: e.an !== false, dok: [...new Set((Array.isArray(e.dok) ? e.dok : []).filter((x) => typeof x === 'string'))].slice(-200), quelle: String(e.quelle || 'selbst') };
}
/** Wird dieser Eintrag in diesem Dokument verdeckt? Nur ein ausdrückliches „ohne Haken“ macht lesbar. */
export const eintragAn = (e, docId) => e.an !== false && !(docId && e.dok.includes(docId));

const TRENN = '(?:-[ \\t]*\\n[ \\t]*)?';                                     // Trennung am Zeilenende mitten im Wort
const wortMuster = (w) => [...w].map(R).join(/^\p{L}+$/u.test(w) ? TRENN : '');
/** Muster eines Werts: Wörter mit Leerzeichen, Bindestrich oder Zeilenwechsel dazwischen; Nummern mit beliebiger Gliederung. */
export function wertMuster(wert) {
  if (NUR_NUMMER(wert)) return [...wert.replace(/[^\p{L}\p{N}]/gu, '')].map(R).join('[\\s./-]{0,3}');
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

/* Namen am Anschriftfeld, auch ohne Herr/Frau: ein bis vier großgeschriebene Wörter über Straße und PLZ/Ort oder davor in derselben Zeile; dazu die
 * c/o-Person und ein zweiter Name darüber. Was nach einer Firma oder Behörde heißt (istFirma), bleibt lesbar. Ziffern im Wort sind Verleser („Testfe1d“). */
const AW = "(?:\\p{Lu}[\\p{Ll}ß01|]+(?:[-'’]\\p{Lu}?[\\p{Ll}ß01|]+)*|\\p{Lu}\\.|\\p{Lu}{2,}(?:-\\p{Lu}{2,})*)", ANREDE = '(?:(?:Herrn?|Frau|Familie|Fam\\.|Eheleute|An)[ \\t]+)*(?:(?:Dr|Prof|Dipl)\\.[ \\t-]*(?:Ing\\.|med\\.|jur\\.)?[ \\t]*)*', PART = '(?:von|van|de|zu|der|den|und|u\\.|&)';
const ANSCHRIFT_NAME = new RegExp(`^(${ANREDE}(?:c[/.]o\\.?:?[ \\t]*|z\\.[ \\t]?Hd\\.[ \\t]*|bei[ \\t]+)?${ANREDE})(${AW}(?:,?[ \\t]+(?:${PART}[ \\t]+)*${AW}){0,4})[ \\t]*,?[ \\t]*$`, 'u');
const KEIN_ANSCHRIFTNAME = /^(?:Einschreiben|Persönlich|Vertraulich|Lieferadresse|Rechnungsadresse|Kontakt|Kunde|Kundin|Mieter|Vermieter|Eigentümer|Versicherter?|Patient(?:in)?|Wohnhaft|Name|Vorname|Nachname|Straße|Ort|PLZ|Telefon|Unterschrift|Hinweis|Objekt|Wohnung|Baustelle|Treffpunkt|Zählerstand|Abteilung|Zentrale|Hauptsitz|Postfach|Ladung|Einladung|Kündigung|Erinnerung|Gutschrift|Quittung|Lieferschein|Mietvertrag|Kaufvertrag|Termin|Ihr|Unsere?|Bei|Nach|Von|Vom|Für|Bitte|Wir|Sie|Es|Und|Oder|Auch|Adressat|Zustelladresse)$/iu;
const STRASSE_Z = "(?:⟦m\\d+⟧|\\p{Lu}[\\p{L}ß.'-]*(?:[ -][\\p{L}ß.'-]+){0,4}[ \\t]+[\\dOIl]{1,4}[ \\t]?[a-zA-Z]?(?:[ \\t]?[-/][ \\t]?\\d{1,4}[a-zA-Z]?)?)", PLZ_Z = '(?:(?:D-)?(?=[\\dOIl]*\\d)[\\dOIl]{5}(?!\\d)|⟦m\\d+⟧)';
const Z_STRASSE = new RegExp(`^${STRASSE_Z}[ \\t]*,?[ \\t]*$`, 'u'), Z_PLZ = new RegExp(`^${PLZ_Z}(?:[ \\t]+(?:\\p{Lu}|⟦m)|[ \\t]*$)`, 'u'), Z_BEIDES = new RegExp(`^${STRASSE_Z}[ \\t]*[·•|,–—-][ \\t]*${PLZ_Z}`, 'u');
const EINZEILIG = new RegExp(`(?<![\\p{L}\\p{N}⟧_-])((?:c[/.]o[ \\t]*)?)(${AW}(?:[ \\t]+(?:${PART}[ \\t]+)*${AW}){0,3})(?=([ \\t]*[·•|,–—][ \\t]*|[ \\t]+-[ \\t]+)(?:(?:c[/.]o[ \\t]*)?${AW}(?:[ \\t]+${AW}){0,3}(?:[ \\t]*[·•|,–—][ \\t]*|[ \\t]+-[ \\t]+)){0,2}${STRASSE_Z}[ \\t]*[·•|,–—-]?[ \\t]*${PLZ_Z}(?!\\p{L}))`, 'gu');
/** Führende Anrede- und Formularwörter ab, Rest ist der Name; '' = keiner. */
function anschriftName(n, fest) {
  const w = n.split(/[ \t]+/); while (w.length && (KEIN_NAME.test(w[0]) || KEIN_ANSCHRIFTNAME.test(w[0]))) w.shift();
  const x = w.join(' '); if (!/\p{L}{3}/u.test(x) || w.some((y) => KEIN_NAME.test(y) || KEIN_ANSCHRIFTNAME.test(y)) || istFirma(x) || FIRMA_EIGEN.test(x) || fest.some((f) => f.includes(x.toLocaleLowerCase('de')))) return '';
  return x;
}
const FIRMA_EIGEN = /(?<!\p{L})(?:firma|praxis|schule|verein|team|service|center|zentrum|postfach|abteilung|energie|versicherung|stadtwerke|bank|verwaltung|amt|kasse)(?!\p{L})/iu;
function namenAmAnschriftfeld(text0, merker, fest, istAnschrift) {
  // schon verdeckte Teile zählen nur als Straße oder PLZ/Ort, wenn sie das sind
  const text = text0.replace(/⟦m(\d+)⟧/g, (m, n) => (istAnschrift(Number(n)) ? m : `⟦n${n}⟧`)), z = text.split('\n'), tun = (i) => { const m = ANSCHRIFT_NAME.exec(z[i].trim()); if (!m) return false; const n = anschriftName(m[2], fest); if (n) z[i] = z[i].replace(n, () => merker(n.replace(/,$/, ''), 'NAME')); return true; };
  for (let i = 1; i < z.length; i++) {
    const hier = z[i].trim(); let k = i + 1; while (k < z.length && k < i + 3 && !z[k].trim()) k++;
    if (!(Z_BEIDES.test(hier) || (Z_STRASSE.test(hier) && k < z.length && Z_PLZ.test(z[k].trim())))) continue;
    // bis zu vier Zeilen darüber (Name, c/o, zweiter Name, Zusatz); eine einzelne Leerzeile (Texterkennung) darf dazwischen liegen
    for (let j = i - 1, n = 0, leer = 0; j >= 0 && n < 4; j--) { const q = z[j].trim(); if (!q) { if (++leer > 1) break; continue; } n++; if (/⟦[mn]\d+⟧/.test(q)) continue; if (n > 1 && !/[ \t]/.test(q)) continue; if (!tun(j) && n > 1) break; }
  }
  return z.join('\n').replace(EINZEILIG, (m, co, n) => { const x = anschriftName(n, fest); return x ? co + n.replace(x, () => merker(x, 'NAME')) : m; }).replace(/⟦n(\d+)⟧/g, '⟦m$1⟧');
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
  t = t.replace(/(?<![\p{L}\p{N}.,/-])\d(?:[ -]?\d){12,18}(?![\p{L}\p{N}]|[.,]\d)/gu, (m) => (luhn(m) ? merker(m, 'KARTE') : m));
  // Versicherten- und Kartennummern in jeder Gliederung (pro-copilot-vorbereiten.mjs)
  t = nummernFinden(t, merker);
  t = t.replace(GEBURT_RE, (m, w, d) => w + merker(d, 'GEBURTSDATUM'));
  // Telefon ohne Feldwort und mit Gliederung („04321 / 98 76-54“): beginnt mit 0 oder +Land, mindestens acht Ziffern; kein Datum, keine Zahlenreihe
  t = t.replace(/(?<![\p{L}\p{N}.,/-]|\d )(?:\+\d{2}[ ]?(?:\(0\)[ ]?)?|\(?0)\d{1,5}\)?[ ]?[/-]?[ ]?\d(?:[ /-]{0,3}\d){3,11}(?![\p{L}\p{N}]|[.,/-]\d)/gu, (m) => ((m.match(/\d/g) || []).length >= 8 && !/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}$/.test(m.trim()) && /\d{3}/.test(m) ? merker(m, 'TELEFON') : m));
  // Nummern hinter ihrem Feldwort (auch in der nächsten Zeile)
  { let aus = '', pos = 0; NR_FELD.lastIndex = 0; let m;
    while ((m = NR_FELD.exec(t))) { const ab = m.index + m[0].length, bis = nummerNach(t, ab); if (!bis) { NR_FELD.lastIndex = m.index + Math.max(1, m[0].trimEnd().length); continue; }
      aus += t.slice(pos, ab) + merker(t.slice(ab, bis), /zeichen|^a?z\b/iu.test(m[0]) ? 'AKTENZEICHEN' : 'NUMMER'); pos = bis; NR_FELD.lastIndex = bis; }
    t = aus + t.slice(pos); }
  // Tabellenkopf ohne Ziffern („Kundennummer  Vertragsnummer  Datum“), Werte in der nächsten Zeile: Nummern verdeckt, Datum und Betrag lesbar
  { const z = t.split('\n');
    for (let i = 0; i + 1 < z.length; i++) { if (/\d/.test(z[i].replace(/⟦m\d+⟧/g, '')) || !(z[i].match(NR_KOPF) || []).length) continue;
      let j = i + 1; while (j < z.length && !z[j].trim()) j++; if (j >= z.length) break;
      z[j] = z[j].replace(/(?<![^\s])[A-Za-zÄÖÜ0-9][A-Za-zÄÖÜ0-9./-]*(?![^\s])(?![ \t]?(?:€|EUR|Euro|%))/gu, (w) => ((w.match(/\d/g) || []).length >= 4 && !DATUM_TEIL.test(w) && !/^(?:19|20)\d{2}$/.test(w) ? merker(w, 'NUMMER') : w)); }
    t = z.join('\n'); }
  return namenAmAnschriftfeld(t, merker, fest, istAnschrift);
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
/** Tor: profil = { eintraege, personen, stellen, nieVerdecken }. ausnahmen = false: ohne Haken zählt nicht (Verbesserungen, die an die Bausitzung gehen). */
export function torBauen(p, profil, { ausnahmen = true } = {}) {
  const eintraege = (profil.eintraege || []).map((e) => (ausnahmen ? e : { ...e, an: true, dok: [] }));
  const anWorte = (docId) => eintraege.filter((e) => eintragAn(e, docId)).flatMap((e) => [e.text, ...e.gelesen]);
  function verdecken(text, map0, docId = null, { zeigen = false, eigen = false, ganz = [] } = {}) {
    let map = { ...(map0 || {}) };
    const st = [];                                                                        // eigene Zeichen ⟦m1⟧ … → { klar, tok | offen }
    const zahl = {}; for (const k of Object.keys(map)) { const m = /^⟦([A-Z][A-Z0-9_]*)-(\d+)⟧$/.exec(k); if (m) zahl[m[1]] = Math.max(zahl[m[1]] || 0, +m[2]); }
    const zurueckMap = new Map(Object.entries(map).map(([k, v]) => [String(v), k]));
    const zeichen = (x) => { st.push(x); return `⟦m${st.length}⟧`; };
    const klarVon = (s) => s.replace(/⟦m(\d+)⟧/g, (m, n) => (st[n - 1] ? st[n - 1].klar : m));
    const merker = (klar, art, wert) => { const k = klarVon(klar), w = klarVon(wert || klar); let tok = zurueckMap.get(w); if (!tok) { zahl[art] = (zahl[art] || 0) + 1; tok = `⟦${art}-${zahl[art]}⟧`; map[tok] = w; zurueckMap.set(w, tok); } return zeichen({ klar: k, tok }); };
    const rein = (x) => ocrUmlauteZusammen(ebnen(x));
    const fremde = (x) => x.replace(/⟦([^⟦⟧\n]{0,60})⟧/g, (m, x) => (eigen && Object.hasOwn(map, m) ? zeichen({ klar: m, tok: m }) : `‹${x}›`)).replace(/⟦(?!m\d+⟧)/g, '‹').replace(/(?<!⟦m\d+)⟧/g, '›').replace(/\[\[([A-Z][A-Z0-9_]*_\d+)\]\]/g, '‹$1›');   // eigen: zweiter Durchgang über Text aus der Maske – nur dort sind Platzhalter die eigenen
    let t = fremde(rein(text));
    // ganz: Feldwerte, die nur ganz verdeckt hinausgehen – außer genau diesen Wert hat die Person freigegeben
    for (const g of ganz.map((x) => fremde(rein(x))).filter((x) => x.trim() && !eintraege.some((e) => !eintragAn(e, docId) && [e.text, ...e.gelesen].some((w) => gleichWort(w, x))))) t = t.split(`„${g}“`).join(`„${merker(g, 'ANGABE', nurHier(klarVon(g)))}“`);
    const muster = eintraegeMuster(eintraege, docId);
    const mitMuster = (s, tun) => (muster ? s.replace(muster.re, (...a) => { const m = { 0: a[0], groups: a[a.length - 1] }, x = muster.treffer(m); return x && muster.gilt(x, a[0]) ? tun(x, a[0]) : a[0]; }) : s);
    t = mitMuster(t, (x, s) => (!x.an ? zeichen({ klar: s, offen: true }) : selbstVerdecken(x.e) ? merker(s, NUR_NUMMER(x.e.text) ? 'NUMMER' : 'PERSON', x.e.text) : s));
    t = aehnlicheVerdecken(t, eintraege, docId, merker);
    const an = anWorte(docId); t = geklebteNamen(t, [...an.filter((w) => !/\d/.test(w)), ...(profil.personen || [])], (m, name) => merker(m, 'PERSON', name)); const istAn = (w) => an.some((a) => gleichWort(a, w));
    const firmen = [...new Set([...(profil.stellen || []).filter((s) => !istAn(s)), ...werteLesbar(t, profil.werte || [])])];
    t = dateiNamen(t, merker);
    // gespeicherte Angaben; Firmen davor schützen („Stadtwerke Musterstadt“ bleibt lesbar)
    { const f0 = firmenSchuetzen(firmen); t = f0.zurueck(werteVerdecken(f0.schuetzen(t), profil.werte || [], merker)); }
    t = t.replace(DOPPELNAME, (m, a, n) => a + merker(n, 'NAME'));
    t = eigeneFunde(t, merker, firmen, (n) => /^⟦(?:ADRESSE|ORT|PLZ)-/.test((st[n - 1] || {}).tok || ''));
    const str = strassenVerdecken(t, merker); t = str.text;
    const fs = firmenSchuetzen([...firmen, ...str.lesbar]);
    const geschuetzt = fs.schuetzen(t);
    const personen = [...new Set([...an.filter((w) => !/\d/.test(w) && !/^\S*-\S*$/.test(w)), ...(profil.personen || []), ...empfaengerNamen(geschuetzt, firmen)])].filter((w) => w.length >= 3);
    const basis = { personen, stellen: firmen, nieVerdecken: [...new Set([...(profil.nieVerdecken || []), ...firmen])].filter((w) => !istAn(w)) };
    const personWoerter = new Set(personen.flatMap((n) => n.toLocaleLowerCase('de').split(/\s+/)).filter((x) => x.length >= 3));
    // Der Kern entschärft fremde ⟦…⟧ selbst und lässt nur Firmen-Merker ⟦F1⟧ stehen: unsere eigenen Zeichen gehen als solche hinein (ab 1001) und kommen als ⟦m1⟧ zurück.
    if (st.length > 8999) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };
    const alsF = (x) => x.replace(/⟦m(\d+)⟧/g, (m, n) => `⟦F${1000 + Number(n)}⟧`), alsM = (x) => x.replace(/⟦F(\d{4})⟧/g, (m, n) => `⟦m${Number(n) - 1000}⟧`);
    const imKern = (x, pr) => { const k = maskieren(p, alsF(x), pr, map, { firmen: true }); return { ...k, text: alsM(k.text), leck: k.leck && alsM(k.leck), map: Object.fromEntries(Object.entries(k.map).map(([t, w]) => [t, typeof w === 'string' ? alsM(w) : w])) }; };
    let r = imKern(geschuetzt, basis);
    if (r.schonPseudonymisiert) return { text: '', map: { ...(map0 || {}) }, leck: 'Ein Teil des Textes', pruef: '' };   // darf nicht vorkommen: dann geht nichts hinaus
    const lesbar = r.unsicher.filter((u) => !u.toLocaleLowerCase('de').split(/\s+/).some((x) => personWoerter.has(x)));
    if (lesbar.length) r = imKern(geschuetzt, { ...basis, nieVerdecken: [...basis.nieVerdecken, ...lesbar] });
    const roh = fs.zurueck(ohneMarke(r.text));
    const ein = (s, wie) => s.replace(/⟦m(\d+)⟧/g, (m, n) => { const x = st[n - 1]; return !x ? m : x.tok || wie(x); });
    const aus = { ...r.map }; for (const [k, v] of Object.entries(aus)) if (typeof v === 'string' && v.includes('⟦')) aus[k] = klarVon(fs.zurueck(v));
    // Leck-Prüfung mit den Ausnahmen: ausgenommene Stellen zählen als ⟦·⟧, alles andere muss verdeckt sein.
    const pruef = ein(roh, () => '⟦·⟧');
    let leck = r.leck;
    if (!leck && muster) mitMuster(pruef.replace(/⟦[^⟦⟧]*⟧/g, (m) => '⟦' + ' '.repeat(Math.max(0, m.length - 2)) + '⟧'), (x, s) => { if (x.an && selbstVerdecken(x.e)) leck = leck || s; return s; });
    if (!leck) leck = leckSuchen(firmenSchuetzen(firmen).schuetzen(pruef), aus);
    return { text: ein(roh, (x) => (zeigen ? `\uE000${x.klar}\uE001` : x.klar)), map: aus, leck, pruef };
  }
  return {
    verdecken,
    /** Was das Profil kennt – für den Verlauf: nur ein neuer Wert macht einen alten Text noch einmal prüfenswert. */
    bekannt: () => [...anWorte(null), ...(profil.personen || []), ...(profil.werte || []).map((x) => x.wert)],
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
