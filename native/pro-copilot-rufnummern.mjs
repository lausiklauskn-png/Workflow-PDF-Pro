// Rufnummern ohne Stichwort, die telefonFinden und der gepinnte Kern stehen ließen: am Satzende hinter Datum oder Zahl („am 03.01.2027 0171 …“),
// ohne Leerzeichen davor („melden,0431 …“), mit Klammern und Schrägstrichen. Regeln aus Private Akte (src/maske-schutz.ts, PR #274, f8edae6c),
// ohne Typen; sie wandern später in die gemeinsame Quelle (lib/maske.ts) und fallen dann hier weg. Rein, ohne DOM.
// Grenze: „Nr. 4711-0432198765“ bleibt lesbar (sieht aus wie eine lange Nummer).
// Davor darf eine kurze Zahl für sich, eine Uhrzeit oder ein Datum stehen; „00…“ und „0…/“ nie hinter anderen Ziffern (IBAN, Karte).
const T_VOR = "(?:(?<![\\p{L}\\p{N}]|\\d[ \\t\\u00a0./,:-]{1,2})\\d{1,2}\\.?|(?<![\\p{L}\\p{N}])\\d{1,2}[:.]\\d{2}|(?<![\\p{L}\\p{N}])\\d{1,2}\\.[ ]?\\d{1,2}\\.[ ]?(?:\\d{4}|\\d{2})|(?<!\\d)\\d{4}[-/]\\d{2}(?:[-/]\\d{2})?|(?<!\\d)\\d{2}-\\d{2}-\\d{4}|\\d,)[ \\t\\u00a0]{1,2}";
const T_TRENN = "(?:[ \\t\\u00a0]?(?:[-–/][ \\t\\u00a0]?)?)", T_ENDE = "(?<![ \\t\\u00a0]\\d)(?![\\p{L}\\p{N}]|[.,:]\\d)", T_FREI = `(?<![\\p{L}\\p{N}])(?:(?<!\\d[ \\t\\u00a0./,-]{1,2})|(?<=${T_VOR}))`, T_KLAMMER = "\\(\\d(?:[ ]?\\d){0,6}\\)";
const TELEFONE = new RegExp([
  `(?:(?<![\\p{N}+])\\(?\\+[1-9]\\d{0,2}|${T_FREI}\\(?00(?:[34]\\d|[2-9]\\d{1,2}(?=[ \\t\\u00a0(/-])))\\)?${T_TRENN}(?:${T_KLAMMER}${T_TRENN})?\\d(?:(?!(?<=\\d{5})[ ]?/[ ]?0[ ]?\\d)${T_TRENN}\\d){4,13}${T_ENDE}`, // hinter „+49 4321 555111/0171 …“ beginnt eine zweite Nummer. +49 (0) 4321 987654, 0049 4321 …, (+49) 4321 …
  `(?<!\\p{N})\\(0(?:[ ]?\\d){1,6}\\)${T_TRENN}\\d(?:${T_TRENN}\\d){2,11}${T_ENDE}`, // (04321) 987654, (0 43 21) 98 76 54
  `${T_FREI}0(?:[ ]?\\d){2,6}[ ]?/[ ]?\\d(?:[ \\t\\u00a0]?(?:[-–][ \\t\\u00a0]?)?\\d){3,11}${T_ENDE}(?!/\\d)`, // 04321 / 98 76 54
  `${T_FREI}(?:0[1-9]\\d{1,3}\\.\\d{4,}|0[1-9]\\d{1,3}(?:\\.\\d{2,}){2,4}|\\+[1-9]\\d{0,2}(?:\\.\\d{2,}){2,5})(?![\\p{L}\\p{N}]|[.,:]\\d)`, // 04321.987654, +49.4321.987654
].join("|"), "gu");
const T_ALLEIN = "(?<![\\p{L}\\p{N}]|\\d[ \\t\\u00a0./,:-]{1,2})\\d{3,5}", T_PUNKT = "(?=[.!?…]{1,4}(?!\\d))";
// Klebt die Nummer an etwas, zählt ihre eigene Gestalt: Handynummer, Vorwahl mit abgesetztem Rest oder 00 mit Land; nach „RE-“, „KD-“ nicht.
const T_WORT = "[Tt][Ee][Ll](?:[Ee][Ff][Oo][Nn])?|[Ff][Aa][Xx]|[Mm][Oo][Bb][Ii][Ll]|[Hh][Aa][Nn][Dd][Yy]|[Rr][Uu][Ff]";
const T_GESTALT = `(?:(?<![\\p{L}\\p{N}]|\\d[ \\t\\u00a0]{1,2}|(?<!\\p{L})\\p{Lu}{1,2}[-–/])|(?<=(?<!\\p{L})(?:${T_WORT})))(?:01[5-7](?:${T_TRENN}\\d){7,9}`
  + `|(?=0(?:[ /–-]{0,3}\\d){8})0[ ]?[2-9](?:[ ]?\\d){1,3}(?:[ ]?[-–/][ ]?(?:\\d(?:[ ]?\\d){3}(?![-–/ ]?\\d)|\\d(?:[ ]?\\d){4,9})|[ ]\\d(?:[ -]?\\d){3,9})|00(?:[34]\\d|[2-9]\\d{1,2}(?=[ /-]))[ /-]?[1-9](?:${T_TRENN}\\d){6,11})${T_ENDE}`;
const SATZENDE = new RegExp([
  `(?:${T_FREI}|(?<=\\d[ ]?/[ ]))(?<!\\p{Lu}[-–])0[1-9](?:${T_TRENN}\\d){7,13}${T_PUNKT}`, // „RE-0123 456789.“ ist eine Rechnungsnummer
  `(?<=${T_ALLEIN}\\.?[ \\t\\u00a0]{1,2})(?:00[1-9]\\d{0,2}[ /-]?[1-9]|0[1-9])\\d{0,4}[ ]?[-/]?[ ]?\\d{5,9}${T_PUNKT}`, // „Raum 312 0171 9876543.“, „3. Januar 2027 04321 987654.“; Vierergruppen (Karte, IBAN) nicht
  T_GESTALT,
].join("|"), "gu");
// Beträge, Messwerte und Aktenzeichen mit Jahr sind keine Rufnummern; steht ein Betrag direkt dahinter, endet die Nummer davor.
const T_KEINE = /^[ \t\u00a0]*(?:€|%|(?:Euro|EUR|kWh|km|kg|m³|m²|Stück)(?!\p{L}))/u;
const T_VOR_BETRAG = (n) => { const v = n.replace(/[ \t\u00a0]\d{1,3}$/, ""); return v === n ? (/^\(?(?:0\d|\+[1-9]\d{0,2}\)?[ \u00a0-]?\()|\//.test(n) ? n : "") : /^\+?\d{1,3}(?:[ \u00a0]\d{3})+$/.test(v) ? "" : v; };
// eigene Ergänzung: Vorwahl mit Schrägstrich und Zweiergruppen hinter einer allein stehenden Zahl („3. Januar 2027 04321 / 98 76 54“)
const NACH_ZAHL = new RegExp(`(?<=${T_ALLEIN}\\.?[ \\t\\u00a0]{1,2})0[1-9]\\d{1,3}[ ]?/[ ]?\\d(?:[ ]?[-–]?[ ]?\\d){4,11}${T_ENDE}(?!/\\d)`, 'gu');
// „Version 0123.45678“, „Artikel 0431.12345“: mit Punkt und hinter so einem Wort keine Rufnummer
const T_KEIN_VOR = /(?<!\p{L})(?:Version|Ver|Artikel|Art|Modell|Typ|Teil|Bestell|Serien|Rechnung|Charge|Fassung|Code|Zeichnung)[-. :]{0,3}(?:(?:Nr|Nummer)\.?:?[ ]?)?$/iu;
export function rufnummernFinden(text, merker) {
  for (const re of [TELEFONE, SATZENDE, NACH_ZAHL]) text = text.replace(re, (m, ...a) => {
    const ab = a.find((x) => typeof x === 'number'), danach = text.slice(ab + m.length, ab + m.length + 12), n = T_KEINE.test(danach) ? T_VOR_BETRAG(m) : m, z = n.replace(/\D/g, '').length;
    if (/^0\d+(?:\.\d+)+$/.test(m) && T_KEIN_VOR.test(text.slice(Math.max(0, ab - 30), ab))) return m;
    return z >= 7 && z <= 17 && !/\/(?:19|20)\d\d$/.test(n) ? merker(n, 'TELEFON') + m.slice(n.length) : m; });
  return text;
}
