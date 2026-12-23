// Namen, die weder der gepinnte Kern noch die Beschriftungsregeln kennen (für 1.0.34): unter dem Gruß, in der Anrede eines Briefs, zwei Unterschriften
// nebeneinander, „mein Sohn heißt …“, „RA Koch“, „ZOË DE VRIES“, „Name: von Berg“, Zeilen aus Beschriftung und Wert. Rein, ohne DOM.
// merke(klar, art) → Zeichen wie in pro-copilot-vorbereiten.mjs. Firmen, Rollen und gewöhnliche Wörter bleiben lesbar.
import { A_ADEL, GROSS_ENDE, istFirma, LABEL_ALLES, LABEL_ENDUNG, LABEL_SICHER, nieName, nurTitel, T_KETTE, W_NAME } from './pro-copilot-vorbereiten.mjs';

const ADEL = `(?:${A_ADEL}|VON|VOM|VAN|DE|DEL|DER|DEN|DEM|LA|TEN|TER|ZU|ZUR|ZUM)`, TITEL = `(?:${T_KETTE})?`;
const PERSON = `${TITEL}(?:\\p{Lu}\\.[ ]?){0,2}(?:${ADEL}[ ]){0,3}${W_NAME}(?:[ ](?:\\p{Lu}\\.[ ]?)?(?:${ADEL}[ ]){0,3}${W_NAME}){0,3}`;
const ROLLE = /^(?:kunden?|kundinnen|kund(?:in|\*innen|:innen)|eltern|elternteile|kolleg(?:e|en|in|innen)|mitarbeiter(?:in|innen)?|mitarbeitende[rn]?|team|mitglied(?:er)?|freunde?|freundin(?:nen)?|nachbar(?:n|in|innen)?|gäste|gast|mieter(?:in|innen)?|vermieter(?:in)?|damen|herren|dame|herr|leser(?:in|innen)?|kinder|schüler(?:in|innen)?|teilnehmer(?:in|innen)?|teilnehmende|bewerber(?:in|innen)?|patient(?:en|in|innen)?|versicherte[rn]?|abonnent(?:en|in|innen)?|nutzer(?:in|innen)?|partner(?:in|innen)?|vereinsmitglieder|sportfreunde|grüße|gruß|leute|alle|zusammen|ihr|sie|euch|mama|papa|mutti|vati|oma|opa|geschäftsführer(?:in)?|vorstand|vorsitzende[r]?|vorsitzender|leiter(?:in)?|leitung|sekretariat|sachbearbeiter(?:in)?|unterschrift|stempel|ort|datum|ehemann|ehefrau|bewohner(?:in|innen)?|hausverwaltung|redaktion|kundenservice|kundenbetreuung|assistent(?:in)?|claude|copilot|welt|gemeinde|gott|jahr|zeit|weg|schatz|liebling|service|center|support|honorar)$/iu;
const gewoehnlich = (w) => ROLLE.test(w) || nieName(w[0] + w.slice(1).toLowerCase()) || LABEL_ENDUNG.test(w) || /(?:straße|weg|platz|brief|schreiben|antrag|schein|nummer|betrag|vertrag|recht|amt|kasse|werke|büro|verein|versicherung|team)$/iu.test(w);
const worte = (n) => n.replace(new RegExp(`^${T_KETTE}`, 'u'), '').split(/[ ]+/).filter((x) => !x.endsWith('.') && !new RegExp(`^${ADEL}$`, 'u').test(x));
/** Ist das ein Name? Kein Wort darf ein gewöhnliches sein, das Ganze keine Firma. */
export const istPerson = (n) => { const w = worte(n); return w.length > 0 && !w.some((x) => gewoehnlich(x) || nurTitel(x)) && !istFirma(n); };
const verdecke = (n, merke) => { const t = new RegExp(`^${T_KETTE}`, 'u').exec(n), ab = t ? t[0].length : 0; return n.slice(0, ab) + merke(n.slice(ab), 'NAME'); };
const GANZ = new RegExp(`^${PERSON}$`, 'u');

// Gruß, höchstens zwei Leerzeilen, dann die Unterschrift („i. A. Ulf von Brahmstedt“, „Bernd Ahlrichs und Okka Tiedemann“)
const GRUSS = /((?:^|\n)[^\n]{0,60}?(?:(?:gr(?:ü|ue)(?:ß|ss)(?:en|e)?|gru(?:ß|ss))(?:[ ]aus[ ]\p{L}+)?|hochachtungsvoll|mfg|lg|vg|(?:kind |best )?regards|sincerely|dein[e]?|eu(?:er|re))[ \t]*[,.!]?[ \t]*(?:\n[ \t]*){1,3})([^\n]{2,90})/giu;
const VERTRETUNG = /^(?:(?:i\.?[ ]?[av]\.?|ppa\.?|gez\.?|im Auftrag|in Vertretung|Ihre?|Deine?|Eure?)[ ]+)+/iu, TRENNER = /(\t+|[ ]{2,}|[ ]*[/|&+][ ]*|[ ]+und[ ]+|[ ]*,[ ]*)/u;
const zeileVerdecken = (z, merke) => { const v = (VERTRETUNG.exec(z) || [''])[0], teile = z.slice(v.length).split(TRENNER); return v + teile.map((x, i) => (i % 2 || !GANZ.test(x.trim()) || !istPerson(x.trim()) ? x : x.replace(x.trim(), () => verdecke(x.trim(), merke)))).join(''); };

const ANREDE = new RegExp(`((?:^|\\n|[.!?][ ])[ \\t]*(?:Mein[e]?[ ])?(?:Liebe[rs]?|Hallo|Hi|Hey|Moin(?:[ ]Moin)?|Servus|Guten[ ](?:Tag|Morgen|Abend)|Grüß[ ]Gott|Dear)[ ](?:Herrn?[ ]|Frau[ ])?)(${PERSON})((?:(?:,[ ]|[ ]und[ ]|[ ]&[ ])(?:liebe[rs]?[ ])?${PERSON}){0,4})(?=[ \\t]*(?:[,!.]|\\n|$))`, 'gu');
const VERWANDT = '(?:Sohn|Tochter|Mann|Frau|Ehemann|Ehefrau|Mutter|Vater|Bruder|Schwester|Enkel|Enkelin|Enkelkind|Kind|Oma|Opa|Onkel|Tante|Neffe|Nichte|Cousin|Cousine|Partner|Partnerin|Lebensgefährte|Lebensgefährtin|Freund|Freundin|Nachbar|Nachbarin|Kollege|Kollegin|Betreuer|Betreuerin|Vermieter|Vermieterin|Mieter|Mieterin|Chef|Chefin)';
const HEISST = new RegExp(`((?<!\\p{L})(?:(?:${VERWANDT}|[Ee]r|[Ss]ie)[ ]heißt|[Ii]ch[ ]heiße|(?:[Mm]ein|[Ss]ein|[Ii]hr|[Dd]er|[Uu]nser)[ ](?:Name|Nachname|Vorname)[ ](?:ist|lautet))[ ])(${PERSON})(?![\\p{L}\\p{N}])`, 'gu');
const SATZWORT = '(?:ist|hat|war|hatte|wird|kann|konnte|zahlt|geht|kommt|wohnt|fehlt|möchte|will|braucht|muss|soll|darf|arbeitet|besucht|lebt|bekommt|erhält|schreibt|sagt|heißt|und|,|\\.|geboren|geb\\.)';
const VERWANDT_RE = new RegExp(`((?<!\\p{L})(?:[Mm]ein|[Dd]ein|[Ss]ein|[Ii]hr|[Uu]nser|[Ee]uer)(?:e|er|em|en|es)?[ ]${VERWANDT}(?:s|n|es)?[ ])(${PERSON})(?=[ ]?${SATZWORT}(?!\\p{L}))`, 'gu');
const BERUF = new RegExp(`((?<!\\p{L})(?:RA|RAin|RÄin|StB|StBin|RAe|Rechtsanwalt|Rechtsanwältin|Notar|Notarin|Steuerberater|Steuerberaterin|Hausarzt|Hausärztin|Zahnarzt|Zahnärztin|Pfarrer|Pfarrerin|Pastor|Pastorin)[ ])(${PERSON})(?![\\p{L}\\p{N}])`, 'gu');
// „ZOË DE VRIES“ ohne Anrede: nur mit einem Namenswort, das in Überschriften nicht vorkommt; „VON“ nur vor einem Wort, das kein gewöhnliches ist
const GROSS_ADEL = new RegExp(`(?<![\\p{L}\\p{N}-])((?:\\p{Lu}{2,}(?:-\\p{Lu}{2,})?[ ]){1,2}(?:VON[ ]DER|VON[ ]DEN|VAN[ ]DER|VAN[ ]DEN|DE[ ]LA|VAN|VON|DE|TEN|TER)[ ]\\p{Lu}{3,}(?:-\\p{Lu}{2,})?)(?![\\p{L}\\p{N}]|[ ]{1,2}\\d)`, 'gu');   // „ACHTER DE KARK 2“ ist eine Straße
const UEBERSCHRIFT = /(?:EN|UNG|TION|TÄT|GABE|NAHME|LAGE|BEGINN|ENDE|GELT|ERWERB|KAUF|KOPIE|BEZUG|NACHWEIS|ZUG|VERLUST|BESITZ|WECHSEL|WERT|HÖHE|ANZAHL|MENGE|LISTE|PREISE?|BAU|TAUSCH|VERLEIH|SCHUTZ|ERHALT|VERSAND|BEDARF|MANGEL|ANTRAG|SCHREIBEN)$/;   // „RÜCKGABE VON GERÄTEN“
const KLEIN_VORN = new RegExp(`((?:^|[\\n\\t|;,]|[ ]{2})[ ]{0,8}(?:${LABEL_SICHER})[ ]{0,8}[:=\\t|][ \\t]{0,20})((?:${A_ADEL}[ ]){1,3}${W_NAME}(?:(?:,[ ]?|[ ])${W_NAME}){0,3})(?![\\p{L}\\p{N}:])`, 'giu');

const KLEIN_NAME = new RegExp(`^(?:${A_ADEL}[ ]){1,3}${W_NAME}(?:(?:,[ ]?|[ ])${W_NAME}){0,3}(?![\\p{L}\\p{N}])`, 'u');   // ohne i-Flag: groß geschrieben

/** Zeile aus Beschriftung und Wert im Wechsel („Kunde | Berit | Mieter | Oke“), mindestens zwei Paare. */
function paare(z, merke) {
  if (!/[|\t]/.test(z)) return z; const t = z.split(/([|\t][|\t]*)/u), ist = (x) => LABEL_ALLES.test(x.trim()); let n = 0;
  for (let i = 0; i + 2 < t.length; i += 2) if (ist(t[i]) && !ist(t[i + 2])) n++;
  if (n < 2) return z;
  for (let i = 0; i + 2 < t.length; i += 2) { const x = t[i + 2].trim(); if (ist(t[i]) && !ist(x) && GANZ.test(x) && istPerson(x)) { t[i + 2] = t[i + 2].replace(x, () => verdecke(x, merke)); i += 2; } }
  return t.join('');
}
/** Zwei Unterschriften nebeneinander, darunter ihre Rollen („Vermieter        Mieterin“). */
function unterschriften(text, merke) {
  const z = text.split('\n'), teile = (x) => x.trim().split(/[ ]{2,}|\t+|[/|]/).map((y) => y.trim()).filter(Boolean);
  for (let i = 0; i + 1 < z.length; i++) { const k = z[i + 1].trim() ? i + 1 : i + 2, r = teile(z[k] || ''), o = teile(z[i]);
    if (r.length < 2 || o.length !== r.length || !r.every((x) => LABEL_ALLES.test(x) || ROLLE.test(x))) continue;
    for (const x of o) if (GANZ.test(x) && istPerson(x) && !LABEL_ALLES.test(x)) z[i] = z[i].replace(x, () => verdecke(x, merke)); }
  return z.join('\n');
}
export function namenImText(text, merke) {
  const eins = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; const v = w.slice(0, k).join(' '); return v && GANZ.test(v) ? a + verdecke(v, merke) + n.slice(v.length) : m; };
  text = unterschriften(text, merke).split('\n').map((z) => paare(z, merke)).join('\n');
  return text.replace(GRUSS, (m, a, z) => a + zeileVerdecken(z, merke))
    .replace(ANREDE, (m, a, n, mehr) => { const l = (n + mehr).split(/(,[ ](?:liebe[rs]?[ ])?|[ ](?:und|&)[ ](?:liebe[rs]?[ ])?)/u); return a + l.map((x, i) => (i % 2 || !istPerson(x) ? x : verdecke(x, merke))).join(''); })
    .replace(HEISST, eins).replace(VERWANDT_RE, eins).replace(BERUF, eins)
    .replace(KLEIN_VORN, (m, a, n0) => { const n = (KLEIN_NAME.exec(n0) || [''])[0]; return !n || n.split(/,?[ ]+/).some((x) => /^\p{Lu}/u.test(x) && gewoehnlich(x)) || istFirma(n) ? m : a + merke(n, 'NAME') + n0.slice(n.length); })
    .replace(GROSS_ADEL, (m, n) => { const w = worte(n); return w.length < 2 || /^(?:OP|ACHTER|BI|UT|TO|TOM|UP|AN|IN|AUF|BEI|HINTER|VOR|AUS|MIT|FÜR|DIE|DER|DAS)[ ]/.test(n) || w.some((x) => gewoehnlich(x) || GROSS_ENDE.test(x) || (/ VON /.test(n) && x === w[0] && UEBERSCHRIFT.test(x))) ? m : merke(n, 'NAME'); });
}
/** Nach dem Kern: Name hinter einer Titelkette, auch wenn der Titel selbst verdeckt ist („FRAU ⟦PERSON-1⟧. KOCH“ beim eigenen Eintrag „Dr“). klar(zeichen) → Klartext eines Namens. */
export function titelRest(text, merke, klar) {
  const rest = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; return k ? a + merke(w.slice(0, k).join(' '), 'NAME') + n.slice(w.slice(0, k).join(' ').length) : m; };
  return text.replace(new RegExp(`((?<!\\p{L})(?=(?:PD|Dr|DR|Prof|PROF|Dipl|DIPL|Mag\\.|MAG\\.))${T_KETTE})(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), rest)
    .replace(new RegExp(`((⟦(?:NAME|PERSON)-\\d+⟧)\\.?[ ])(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), (m, a, z, n) => (nurTitel(klar(z) || '') ? rest(m, a, n) : m));
}
/** „Peter Fliederweg 9“ geht als EINE Anschrift hinaus; steht „Peter“ noch einmal im Text, ist er dort ein Name. Eigenschafts- und Ortswörter („Alter“, „Husumer“) nicht. */
const VOR_STRASSE = new RegExp(`^(\\p{Lu}\\p{Ll}{2,})(?:[ ]${W_NAME})?[ ](?=\\p{Lu}[\\p{L}-]*(?:straße|strasse|str\\.|weg|platz|allee|gasse|ring|damm|ufer|stieg|kamp|redder|twiete|chaussee)[ ]\\d)`, 'u');
export const nameVorStrasse = (wert) => { const m = VOR_STRASSE.exec(wert); return m && !/(?:er|en|es|e)$/.test(m[1]) || (m && /^(?:Peter|Uwe|Anne|Oke|Antje|Silke|Heike|Elke|Silje|Helene|Marie|Sabine|Christine|Martine|Rainer|Werner|Günter|Dieter|Holger|Volker|Walter|Alexander|Jürgen|Torben|Sven|Karen|Maren|Helen|Johannes|Hannes)$/.test(m[1])) ? (istPerson(m[1]) ? m[1] : '') : ''; };
/** Beschriftung einer Anschrift im Fund („Lieferadresse Fliederweg 9“, „Objekt“, „Sandkuhl, Baustelle“): [verdecken, bleibt, verdecken, …] oder null. */
const AW = `(?:(?:liefer|rechnungs|wohn|post|haus|privat|abhol|versand|melde|absender|empfänger|zustell|firmen|heimat|besuchs|geschäfts|objekt|bau)?(?:adresse|anschrift)|(?:miet)?objekt|baustelle|einsatzort|wohnhaft|wohnort|standort|treffpunkt|firmensitz|wohnung|filiale|(?:liefer|verbrauchs|zähler|abnahme)stelle)`;
const AW_VORN = new RegExp(`^((?:(?:die|der|das|den|dem|zur|zum|an|neue|alte|(?:mein|dein|sein|ihr|unser|eur)e?)[ ]){0,2}${AW}[ ]{0,3}:?(?:[ \\n\\t]+))(?=\\S)`, 'iu'), AW_HINTEN = new RegExp(`([ ]?,?[ \\n\\t]+${AW}[ ]{0,3}:?)$`, 'iu'), AW_GANZ = new RegExp(`^${AW}$`, 'iu');
export function ohneAnschriftWort(wert) {
  if (AW_GANZ.test(wert)) return ['', wert]; const v = AW_VORN.exec(wert), h = AW_HINTEN.exec(wert);
  return v ? ['', v[1], wert.slice(v[1].length)] : h ? [wert.slice(0, h.index), h[1]] : null;
}
