// Copilot ✦ · Text für die Maske vorbereiten (WPP-B4, 22.12.2026). Reine Rechnung, kein Netz, kein DOM. WPP-eigen, vor dem gepinnten Maskenkern.
const R = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LEER = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g, NICHTS = /[\u00ad\u200b-\u200f\u2060-\u2064\ufeff](?!\p{Script=Arabic})/gu;
/** Gleiche Zeichen gleich schreiben: zerlegte Umlaute, besondere Leerzeichen, unsichtbare Trenner. */
export const ebnen = (t) => String(t ?? '').normalize('NFC').replace(NICHTS, '').replace(LEER, ' ');
/** Namen in Dateinamen („Brief_Frau_Mara_Muster“, „Brief-Herr-Muster.pdf“): nur der Name wird ersetzt, der übrige Text bleibt Zeichen für Zeichen
 *  („KD_2026_15“ und „Kunden_Nr:“ dürfen sich nicht ändern). */
const DATEINAME = /(?<=(?:^|[^\p{L}])(?:Frau|Herrn?|Familie|Fam|Eheleute)[_-])\p{L}[\p{L}ß]+(?:[_-]\p{Lu}[\p{Ll}ß]+){0,2}/gu;
// Gemerkt wird die Fassung mit Leerzeichen: so steht der Name im Brief („Mara Muster“), und so erkennt ihn der ganze Text.
export const dateiNamen = (t, merke) => t.replace(DATEINAME, (m, ab, ganz) => merke(m, 'NAME', m.split(ganz[ab - 1]).join(' ')));
/** Bekannte Namen auch zusammengeschrieben („BriefMaraMuster“, „MusterMara“, „mara.muster“ in Dateinamen). */
export function geklebteNamen(t, namen, merke) {
  for (const n of [...namen].sort((a, b) => b.length - a.length)) {
    const w = n.split(/[\s-]+/).filter((x) => x.length >= 2);
    if (w.length > 1 && w.join('').length >= 7) for (const f of [w, [...w].reverse()]) t = t.replace(new RegExp(f.map(R).join('[._-]?') + '(?![\\p{L}\\p{N}._-]*[@⟧])', 'giu'), (m) => merke(m, n));
    const nach = w[w.length - 1]; if (!nach || nach.length < 4) continue;
    // Nachname an Kleinbuchstaben, Ziffern oder einem einzelnen Großbuchstaben („ScanMuster“, „2026Muster“, „Muster2026“, „MMuster“)
    const N = R(nach[0].toLocaleUpperCase('de') + nach.slice(1));
    t = t.replace(new RegExp(`(?<=\\p{Ll}|\\d|(?<!\\p{L})\\p{Lu})${N}(?!\\p{Ll})|(?<!\\p{L})${N}(?=\\d)`, 'gu'), (m) => merke(m, nach));
  }
  return t;
}
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const MONAT_KURZ = ['Jan', 'Feb', '(?:Mär|Mrz)', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sept?', 'Okt', 'Nov', 'Dez'], zwei = (n) => String(n).padStart(2, '0');
const LUECKE = '[ .,/\\n-]{0,3}';
/** Muster eines gespeicherten Werts: Datum in allen Schreibweisen, Nummern mit beliebiger Gliederung, Wörter mit beliebigem Zwischenraum. */
export function wertRe(wert) {
  const w = ebnen(wert).trim(), d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(w) || (/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(w) || []).slice().reverse();
  const dat = d.length === 4 && (/^\d{4}$/.test(d[1]) ? [d[1], d[2], d[3]] : [d[0], d[1], d[2]]);
  if (dat) { const [j, m, t] = [dat[0], +dat[1], +dat[2]], T = `0?${t}`, M = `0?${m}`, J = `(?:${j}|${j.slice(2)})`; return new RegExp(`(?<!\\d)(?:${T}[ ]?[./-][ ]?${M}[ ]?[./-][ ]?${J}|${T}\\.?[ ]*(?:${MONATE[m - 1] || 'x'}|${MONAT_KURZ[m - 1] || 'x'})\\.?[ ]*${j}|${zwei(t)}${zwei(m)}${j}|${j}${zwei(m)}${zwei(t)}|${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')})(?!\\d)`, 'giu'); }
  const ziffern = (w.match(/\d/g) || []).length;
  if (/^\d{5}$/.test(w)) return new RegExp(`(?<![\\p{L}\\p{N}]|\\d[.,])${w}(?![\\p{L}\\p{N}]|[.,]\\d)`, 'gu');   // PLZ: nie zerlegt
  if (ziffern >= 4 && !/\p{L}{4,}/u.test(w)) return new RegExp(`(?<![\\p{L}\\p{N}])${[...w.replace(/[^\p{L}\p{N}+]/gu, '')].map(R).join(LUECKE)}(?![\\p{L}\\p{N}])`, 'giu');
  if (w.replace(/[^\p{L}\p{N}]/gu, '').length < 3) return null;   // zu kurz für den Fließtext; in Feldern gilt der ganze Wert
  return new RegExp(`(?<![\\p{L}\\p{N}])${w.split(/[\s,]+/).map(R).join('[\\s,]+')}(?![\\p{L}\\p{N}])`, 'giu');
}
/** Zu gewöhnlich, um ihn überall im Text zu suchen („3“, „2026“, „ledig“, „nein“): verdeckt nur dort, wo er als Feldwert steht –
 *  sonst wäre „Seite 3“ überall verdeckt. */
const ALLGEMEIN = /^(?:ja|nein|keine?|deutsch|deutschland|männlich|weiblich|divers|verheiratet|geschieden|verwitwet|katholisch|evangelisch|vollzeit|teilzeit)$/iu;
export const istAllgemein = (w) => { const k = String(w).replace(/[^\p{L}\p{N}]/gu, ''); return /^\d*$/.test(k) ? k.length <= 4 : k.length <= 3 || /^\p{Ll}+$/u.test(String(w).trim()) || ALLGEMEIN.test(String(w).trim()); };
const NUR_HIER = '\uE010';
/** Wert für die Zuordnung: ein gewöhnlicher bekommt ein Zeichen, damit ihn niemand sonst im Text sucht; nurHierWeg nimmt es auf dem Rückweg ab. */
export const nurHier = (w) => (istAllgemein(w) ? NUR_HIER + w + NUR_HIER : w);
export const nurHierWeg = (t) => String(t).replace(/\uE010/g, '');
/** Werte aus „Meine Angaben“ überall verdecken. werte: [{ wert, art }]. */
/** Was trotz „Meine Angaben“ lesbar bleibt: der eigene Ort im Namen einer Behörde oder Firma („Finanzamt Musterstadt“), ein Betrag, der wie die eigene
 *  PLZ aussieht („54321 Euro“). → Wortgruppen, die der Aufrufer schützt. */
export function werteLesbar(t, werte) {
  const aus = new Set();
  for (const x of werte) { if (x.art !== 'ORT') continue; const w = ebnen(x.wert).trim();
    if (/^\d{5}$/.test(w)) for (const m of t.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.,])${w}(?:[ ]?(?:€|EUR|Euro|Cent|kWh|km|Stück|Punkte)(?!\\p{L}))`, 'gu'))) aus.add(m[0]);
    else if (w.length >= 3) for (const m of t.matchAll(new RegExp(`(\\p{Lu}[\\p{L}-]+)[ ]${w.split(/\s+/).map(R).join('[ ]')}(?!\\p{L})`, 'gu'))) if (istFirma(m[1]) || /^(?:Stadt|Gemeinde|Landkreis|Kreis|Bezirksamt|Stadtwerke|Universität|Hochschule|Rathaus|Bürgerbüro|Polizei)$/.test(m[1])) aus.add(m[0]); }
  return [...aus];
}
export function werteVerdecken(t, werte, merke) { for (const x of werte.filter((y) => !istAllgemein(y.wert)).sort((a, b) => b.wert.length - a.wert.length)) { const re = wertRe(x.wert); if (re) t = t.replace(re, (m) => merke(m, x.art)); } return t; }
/* Wörter, die eine Person bezeichnen – als Beschriftung („Vermieter“, „Kind 1“) oder nach „Name des/der …“. */
const PERSON_WORT = '(?:antragsteller|mieter|vermieter|untermieter|ansprechpartner|unterzeichner|unterzeichnende|kontoinhaber|karteninhaber|inhaber|versicherte|patient|kind|kinde|kinder|ehegatt|ehefrau|ehemann|ehepartner|lebenspartner|partner|mutter|vater|eltern|sohn|tochter|person|kunde|kundin|käufer|verkäufer|halter|fahrer|eigentümer|bevollmächtigt|betreuer|erziehungsberechtigt|sorgeberechtigt|zahler|zahlungspflichtig|empfänger|absender|mitglied|schüler|teilnehmer|arbeitnehmer|beschäftigt|erblasser|zeuge|bewohner|auftraggeber|besteller|gast|anmelder|geschädigt|schuldner|gläubiger|begünstigt|beschenkt|vertreter)';
const PERSON_RE = new RegExp(`(?<!\\p{L})${PERSON_WORT}(?:in|innen|en|er|e|n|s|es)?(?:[/*:-]?in(?:nen)?)?(?!\\p{L})`, 'iu');
const PERSOENLICH = /(?:(?<!\p{L})(?:vor|nach|zu|familien|geburts|ehe|ruf|benutzer|anmelde)?-?namen?(?!\p{L})|unterschrift|geb(?:oren|urts|\.)|geschlecht|familienstand|staatsangeh|konfession|religion|anschrift|adresse|stra(?:ß|ss)e|haus-?(?:nr|nummer)|wohn(?:ort|haft|sitz)|plz|postleitzahl|(?<!\p{L})ort(?!\p{L})|iban|(?<!\p{L})bic(?!\p{L})|konto(?!stand|auszug|art|führ)|bankverb|steuer-?\s?(?:id|nr|nummer|ident)|idnr|(?<!\p{L})id(?!\p{L})|(?:sozial|renten|kranken|pflege)-?vers|versich\p{L}*-?\s?(?:nr|nummer|schein)|kunden-?\s?(?:nr|nummer|konto|kennung)|kd\.?-?\s?nr|mitglieds?-?\s?(?:nr|nummer)|vertrags?-?\s?(?:nr|nummer|konto)|aktenzeichen|(?<!\p{L})az(?!\p{L})|ausweis|(?<!\p{L})(?:reise)?pass(?:nummer|-?nr\.?)?(?!\p{L})|telefon|(?<!\p{L})tel(?!\p{L})|handy|mobil(?:nummer|-?nr|telefon)?(?!\p{L})|(?<!\p{L})fax(?!\p{L})|e-?mail|фамилия|имя|адрес|телефон|рожд|الاسم|العنوان|الهاتف|الميلاد|(?<!\p{L})(?:sur|first|last|full)?name(?!\p{L})|address|birth|phone|(?<!\p{L})(?:street|city)(?!\p{L}))/iu;
const VON_WEM = /(?<!\p{L})(?:name|namen|ort|ortes|anschrift|adresse|telefon|telefonnummer|bezeichnung)\s+(?:des|der|dem|den|vom|von|einer|eines|für)\s+(?:die\s+|das\s+|den\s+|der\s+)?(\p{L}+(?:[-/]\p{L}+)?)/iu;
/** Sagt die Beschriftung oder die Feldart, dass hier etwas Persönliches steht? Dann geht der Wert nur ganz verdeckt hinaus. „Name des Produkts“ und
 *  „Ort der Veranstaltung“ sagen es nicht, „Name des Kindes“ schon. Ein altes Datum ohne Beschriftung gilt als Geburtsdatum. */
export function istPersoenlich(label, typ = '', wert = '', heute = new Date()) {
  const l = ebnen(label || '').trim(); if (/^(?:email|tel|kdnr)$/.test(typ)) return true;
  if (!l || /^(?:feld|text|textfeld|datum|datumsfeld|field)?[\s_-]*\d*$/iu.test(l)) { const d = /^(?:(\d{1,2})[./-]\s?(\d{1,2})[./-]\s?(\d{4}|\d{2})|(\d{4})-\d{2}-\d{2})$/.exec(ebnen(wert).trim()); if (!d) return false; let j = Number(d[4] || d[3]); if (j < 100) j += j > heute.getFullYear() % 100 ? 1900 : 2000; return heute.getFullYear() - j > 1; }
  const v = VON_WEM.exec(l); if (v && !PERSON_RE.test(v[1])) return false;
  return PERSOENLICH.test(l) || PERSON_RE.test(l);
}
const luhn = (s) => { let n = 0; [...s.replace(/\D/g, '')].reverse().forEach((z, i) => { let d = +z; if (i % 2) { d *= 2; if (d > 9) d -= 9; } n += d; }); return n % 10 === 0; };
const G = '[ .\\n-]{0,2}', VOR = '(?<![\\p{L}\\p{N}])', NACH = '(?![\\p{L}\\p{N}]|[.,]\\d)';
const KVNR = new RegExp(`${VOR}[A-Za-z]${G}\\d{3}${G}\\d{3}${G}\\d{3}${NACH}`, 'gu'), KARTE = new RegExp(`(?<![\\p{L}\\p{N}]|\\d[.,/-])(?:\\d{4}${G}\\d{4}${G}\\d{4}${G}\\d{4}(?:${G}\\d{1,3})?|\\d{4}${G}\\d{6}${G}\\d{5})${NACH}`, 'gu');
/** Versicherten- und Kartennummern, die der Maskenkern nicht kennt (Leerzeichen, Punkt, Zeilenumbruch, Kleinbuchstabe; Karten nur mit Prüfziffer). */
export const nummernFinden = (t, merke) => t.replace(KVNR, (m) => merke(m, 'KVNR')).replace(KARTE, (m) => (luhn(m) ? merke(m, 'KARTE') : m));

const FIRMA = /(?<![\p{L}])(?:gmbh|ggmbh|mbh|ag|kg|kgaa|ohg|ug|eg|gbr|inc|ltd|llc|e\.\s?[vkg]\.?|&\s?co|kundenservice|jobcenter|finanzamt|amtsgericht|landgericht|sparkasse|krankenkasse|hausverwaltung|stadtverwaltung)(?![\p{L}])|^(?:stadt|gemeinde|landkreis|bezirksamt|universität|hochschule|ministerium|agentur|bundesagentur)\s/iu;
// Wortenden, die kein Nachname sind. „Sandbank“, „Neumarkt“, „Steinbau“, „Land“, „Post“ sind welche – die gelten nur mit Rechtsform.
const FIRMA_TEIL = /(?:kasse|kassen|volksbank|raiffeisenbank|commerzbank|postbank|landesbank|versicherung|versicherungen|verwaltung|stadtwerke|gemeindewerke|behörde|gericht|klinik|klinikum|krankenhaus|apotheke|kanzlei|verlag|verband|gesellschaft|genossenschaft|ministerium|kundenservice|stiftung|institut|universität|sozialamt|standesamt|bürgeramt|ordnungsamt|jugendamt|bauamt|landratsamt)$/iu;
/** Nur erkennbare Firmen und Behörden bleiben lesbar; nie, was einen bekannten Namen enthält. */
export function istFirma(name, personen = []) {
  const n = ebnen(name).trim(), klein = n.toLocaleLowerCase('de'); if (n.length < 3) return false;
  for (const p of personen) for (const w of ebnen(p).toLocaleLowerCase('de').split(/[\s,-]+/)) if (w.length >= 3 && new RegExp(`(?<![\\p{L}])${R(w)}(?![\\p{L}])`, 'u').test(klein)) return false;
  return FIRMA.test(n) || n.split(/[\s,·-]+/).some((w) => FIRMA_TEIL.test(w));
}

const RAND = 400;
/** Vor der Maske grob schneiden (Rechenzeit), an einer Lücke und mit Rand: was am Schnitt halb steht, fällt danach weg. → { text, hinten } */
export function vorSchnitt(text, max) { const t = String(text), grenze = max + 4000; if (t.length <= grenze) return { text: t, hinten: false }; const i = t.slice(0, grenze).search(/\s\S*$/); return { text: t.slice(0, i > max ? i : grenze), hinten: true }; }
/** Nach der Maske schneiden, nie in einem Platzhalter; vorne/hinten: dort war schon vor der Maske geschnitten. */
export function nachSchnitt(text, { max = 0, vorne = false, hinten = false } = {}) {
  let a = vorne ? Math.min(RAND, text.length) : 0, e = hinten ? Math.max(a, text.length - RAND) : text.length, kurz = vorne || hinten;
  if (max && e - a > max) { e = a + max; kurz = true; }
  if (!kurz) return text;
  const auf = text.lastIndexOf('⟦', a - 1), zu = text.lastIndexOf('⟧', a - 1); if (a && auf > zu) a = text.indexOf('⟧', a) + 1 || text.length;
  const auf2 = text.lastIndexOf('⟦', e - 1), zu2 = text.lastIndexOf('⟧', e - 1); if (e < text.length && auf2 > zu2) e = auf2;
  return text.slice(a, Math.max(a, e));
}
