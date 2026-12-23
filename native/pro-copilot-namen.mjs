// Namen, die weder der gepinnte Kern noch die Beschriftungsregeln kennen (für 1.0.34): unter dem Gruß, in der Anrede eines Briefs, zwei Unterschriften
// nebeneinander, „mein Sohn heißt …“, „RA Koch“, „ZOË DE VRIES“, „Name: von Berg“, Zeilen aus Beschriftung und Wert. Rein, ohne DOM.
// merke(klar, art) → Zeichen wie in pro-copilot-vorbereiten.mjs. Firmen, Rollen und gewöhnliche Wörter bleiben lesbar.
import { A_ADEL, GROSS_ENDE, istFirma, LABEL_ALLES, LABEL_ENDUNG, LABEL_PERSON, LABEL_SICHER, nieName, nurTitel, T_KETTE, W_NAME } from './pro-copilot-vorbereiten.mjs';

const ADEL = `(?:${A_ADEL}|VON|VOM|VAN|DE|DEL|DER|DEN|DEM|LA|TEN|TER|ZU|ZUR|ZUM)`, TITEL = `(?:${T_KETTE})?`;
const PERSON = `${TITEL}(?:\\p{Lu}\\.[ ]?){0,2}(?:${ADEL}[ ]){0,3}${W_NAME}(?:[ ](?:\\p{Lu}\\.[ ]?)?(?:${ADEL}[ ]){0,3}${W_NAME}){0,3}`;
const ROLLE = /^(?:kunden?|kundinnen|kund(?:in|\*innen|:innen)|eltern|elternteile|kolleg(?:e|en|in|innen)|mitarbeiter(?:in|innen)?|mitarbeitende[rn]?|team|mitglied(?:er)?|freunde?|freundin(?:nen)?|nachbar(?:n|in|innen)?|gäste|gast|mieter(?:in|innen)?|vermieter(?:in)?|damen|herren|dame|herr|leser(?:in|innen)?|kinder|schüler(?:in|innen)?|teilnehmer(?:in|innen)?|teilnehmende|bewerber(?:in|innen)?|patient(?:en|in|innen)?|versicherte[rn]?|abonnent(?:en|in|innen)?|nutzer(?:in|innen)?|partner(?:in|innen)?|vereinsmitglieder|sportfreunde|grüße|gruß|leute|alle|zusammen|ihr|sie|euch|mama|papa|mutti|vati|oma|opa|geschäftsführer(?:in)?|vorstand|vorsitzende[r]?|vorsitzender|leiter(?:in)?|leitung|sekretariat|sachbearbeiter(?:in)?|unterschrift|stempel|ort|datum|ehemann|ehefrau|bewohner(?:in|innen)?|hausverwaltung|redaktion|kundenservice|kundenbetreuung|assistent(?:in)?|claude|copilot|welt|gemeinde|gott|jahr|zeit|weg|schatz|liebling|service|center|support|honorar)$/iu;
// Gruppen: „Liebe Miteigentümer“, „Liebe Studierende“, „Liebe Bürgerinnen und Bürger“
const GRUPPE = /(?:innen|frauen|männer|leute|eltern|freunde|mitglieder|kinder|gäste|kräfte|gentümer|fahrer|führer|wohner|besitzer|nehmer|geber|bürger|schüler|lehrer|sportler|rentner|helfer|spieler|sänger|hörer|leser|sprecher|händler|bastler|züchter|gärtner|senioren|junioren|kameraden|genossen|kollegen|kunden|nachbarn|wehr|gruppe|klasse|gemeinschaft|vorstände?|besucher|inhaber|partner|berechtigten?|beteiligten?|angehörigen?|verwandten?|ehrenamtlichen?|jugendlichen?|interessierten?|betroffenen?|abonnenten|patienten|klienten|studenten|dozenten|assistenten|referenten|azubis|fans|follower|community|landwirte|wirte|ärzte|anwälte|teams?|crew|runde|bande)$/iu, PARTIZIP = /^\p{L}{3,}(?:enden?|ierten?)$/iu;
const VORNAMEN = new Set(`achim adam adele adelheid adrian agnes ahmed aische ali alexander alexandra alfred alice alina alisa alma amelie amir ana andrea andreas andree andrej angela angelika anja anke ann anna annabell anne annegret annelie annemarie annett annette annika ansgar antje anton arne arno arnold arthur artur astrid axel ayse
barbara bastian beate ben benedikt benjamin benno bente berit bernd bernhard bert berta bettina bianca birgit birte birthe björn bodo boris brigitte britta bruno burkhard carl carla carmen carola carolin caroline carsten caspar catharina celine charlotte chris christa christel christian christiane christin christina christine christoph christopher clara claudia clemens conny constanze cora corinna cornelia
dagmar dana daniel daniela david dennis detlef diana dieter dietmar dietrich dirk dominik dora doris dorothea dörte eberhard eckhard edeltraud edgar edith eduard egon eike elena eleonore elfriede eli elias elif elisa elisabeth elke ella elmar elsa else emil emilia emily emma emre enno erich erik erika ernst erwin esther eugen eva evelyn ewald fabian fatima fatma felix ferdinand fiete finja finn fiona florian frank franz franziska fred frederik frida frieda friederike friedhelm friedrich fritz
gabi gabriel gabriele georg gerald gerd gerda gerhard gerlinde gero gertrud gesa gesche gesine gisela gitta greta gudrun günter günther guido gunnar gustav hanna hannah hannelore hannes hans harald harm hartmut hasan hauke hedwig heide heidi heike heiko heiner heinrich heinz helen helena helene helga helge helmut hendrik henning henri henrike henry herbert hermann hilde hildegard hinnerk holger horst hubert hugo ida ilka ilona ilse imke ina inga ingeborg inge ingo ingrid inka ines ingmar insa irene iris irina irmgard isabel isabell isabella ivan ivana
jakob jan jana jane janina janine jannes jannik jannis jasmin jens jessica jette jill jo joachim jochen johann johanna johannes jon jonas jonathan jorin jörg jörn josef josefine joseph judith jule julia julian juliane julius jürgen justus jutta kai kaja karen karin karina karl karla karlheinz karola karoline karsten katarina katharina kathrin katja katrin kay kerstin kevin kim kira kirsten klara klaus knut konrad konstantin kristian kristin kristina kurt lara larissa lars laura lea leif lena lennart leo leon leonard leonie lia lilli lilly lina linda linus lio lisa liselotte lore lorenz lothar lotta lotte louis louisa luca lucas lucia ludwig luis luisa lukas luna lutz lydia
magdalena maik maike maja malte mandy manfred manja manuel manuela mara marc marcel marco marcus mareike maren margarete margit margot margret maria marianne marie marina mario marion marius mark marko markus marlene marlies marta martha martin martina marvin mathias mathilda mathilde matthias max maximilian maya mehmet meike melanie merle merlin mia michael michaela mika mike milan mina mira miriam mohamed mohammed monika moritz mustafa nadine nadja nat natalie natascha nele nico nicola nicole niels nikolaus nils nina noah nora norbert olaf ole oleg olga oliver olivia oskar otto oke okka omar
pascal patricia patrick paul paula pauline peer peggy peter petra phil philip philipp pia piet pol rahel rainer ralf ralph ramona raphael rebecca regina regine reiner reinhard reinhold renate rené ricarda richard rike rita robert robin roland rolf roman romy ronald ronja ronny rosa rosemarie roswitha rudi rudolf rüdiger ruth sabine sabrina samira samuel sandra sara sarah sascha sebastian selma sergej severin sibylle siegfried sigrid silja silke silvia simon simone sina sofia sofie solveig sonja sophia sophie sören stefan stefanie steffen steffi stephan stephanie susann susanna susanne sven svenja swantje sylvia
tamara tanja tatjana ted thea theo theodor theresa theres thies thomas thorben thorsten till tilda tilman tim timm timo tina tjark tobias tom toni torben torsten traute tristan udo ulf uli ulla ulrich ulrike ursel ursula ute uwe valentin valentina vanessa vera verena veronika victor victoria viktor viktoria vincent viola volker volkmar waldemar walter waltraud wanda werner wiebke wilfried wilhelm wilma willi willy wolf wolfgang yannick yannik yasmin yorick yvonne zoe zoë`.split(/\s+/));
export const istVorname = (w) => { const k = w.toLowerCase(); return VORNAMEN.has(k) || k.split('-').some((x) => VORNAMEN.has(x)); };
/** Sicher ein Name: bekannter Vorname oder mindestens zwei Wörter. */
const sicher = (n) => { const w = worte(n); return w.length > 1 || istVorname(w[0] || ''); };
const gewoehnlich = (w) => ROLLE.test(w) || GRUPPE.test(w) || (PARTIZIP.test(w) && !istVorname(w)) || nieName(w[0] + w.slice(1).toLowerCase()) || LABEL_ENDUNG.test(w) || /(?:straße|weg|platz|brief|schreiben|antrag|schein|nummer|betrag|vertrag|recht|amt|kasse|werke|büro|verein|versicherung|team)$/iu.test(w);
const NUR_ADEL = new RegExp(`^${ADEL}$`, 'u');
const worte = (n) => n.replace(new RegExp(`^${T_KETTE}`, 'u'), '').split(/[ ]+/).filter((x) => !x.endsWith('.') && !NUR_ADEL.test(x));
/** Ist das ein Name? Kein Wort darf ein gewöhnliches sein, das Ganze keine Firma. */
export const istPerson = (n) => { const w = worte(n); return w.length > 0 && !w.some((x) => gewoehnlich(x) || nurTitel(x)) && !istFirma(n); };
const verdecke = (n, merke) => { const t = new RegExp(`^${T_KETTE}`, 'u').exec(n), ab = t ? t[0].length : 0; return n.slice(0, ab) + merke(n.slice(ab), 'NAME'); };
const GANZ = new RegExp(`^${PERSON}$`, 'u');

// Gruß, höchstens zwei Leerzeilen, dann die Unterschrift („i. A. Ulf von Brahmstedt“, „Bernd Ahlrichs und Okka Tiedemann“)
const GRUSS = /((?:(?<!\p{L})(?:(?:gr(?:ü|ue)(?:ß|ss)(?:en|e)?|gru(?:ß|ss))(?:[ ]aus[ ]\p{L}+)?|hochachtungsvoll|regards|sincerely)|(?:^|\n)[ \t]{0,20}(?:mfg|lg|vg|deine?|eu(?:er|re)))[ \t]*[,.!]?[ \t]*(?:\n[ \t]*){1,3})([^\n]{2,})/giu;
const VERTRETUNG = /^(?:(?:i\.?[ ]?[av]\.?|ppa\.?|gez\.?|im Auftrag|in Vertretung|Ihre?|Deine?|Eure?)[ ]+)+/iu, TRENNER = /(\t+|[ ]{2,}|[ ]*;[ ]*|[ ]*[/|&+][ ]*|[ ]+und[ ]+|[ ]*,[ ]*)/u;
// lange Zeilen („Stadtwerke Husum GmbH, Am Markt 3, … Geschäftsführerin …“): nur das erste Stück kann die Unterschrift sein
const zeileVerdecken = (z, merke) => { if (z.length > 90) { const k = z.search(/[,;\t]|[ ]{2}/); return k > 0 && k <= 90 ? zeileVerdecken(z.slice(0, k), merke) + z.slice(k) : z; } const v = (VERTRETUNG.exec(z) || [''])[0], teile = z.slice(v.length).split(TRENNER); return v + teile.map((x, i) => { if (i % 2 || istFirma(x)) return x; const w = x.trim().split(' '); let k = w.length; while (k > 1 && gewoehnlich(w[k - 1])) k--; const n = w.slice(0, k).join(' ');   // „Phil Müller Ansprechpartner“
    return n && GANZ.test(n) && istPerson(n) ? x.replace(n, () => verdecke(n, merke)) : x; }).join(''); };

const ANREDE = new RegExp(`((?:^|\\n|[.!?][ ])[ \\t]*(?:Meine?[ ])?(?:[Ll]iebe[rs]?|LIEBE[RS]?|HALLO|MOIN|Hallo|Hi|Hey|Moin(?:[ ]Moin)?|Servus|Guten[ ](?:Tag|Morgen|Abend)|Grüß[ ]Gott|Dear)[ ](?:Herrn?[ ]|Frau[ ])?)(${PERSON})((?:(?:,[ ]|[ ](?:und|UND)[ ]|[ ]&[ ])(?:(?:liebe[rs]?|LIEBE[RS]?)[ ])?${PERSON}){0,4})(?=[ \\t]*(?:[,!]|\\.(?![ \\t]*[\\d\\p{Ll}])|\\n|$))`, 'gu');
const VERWANDT = '(?:Sohn|Tochter|Mann|Frau|Ehemann|Ehefrau|Mutter|Vater|Bruder|Schwester|Enkel|Enkelin|Enkelkind|Kind|Oma|Opa|Onkel|Tante|Neffe|Nichte|Cousin|Cousine|Partner|Partnerin|Lebensgefährte|Lebensgefährtin|Freund|Freundin|Nachbar|Nachbarin|Kollege|Kollegin|Betreuer|Betreuerin|Vermieter|Vermieterin|Mieter|Mieterin|Chef|Chefin)';
const HEISST = new RegExp(`((?<!\\p{L})(?:${VERWANDT}[ ]heißt|[Ii]ch[ ]heiße|(?:[Mm]ein|[Uu]nser)[ ](?:Name|Nachname|Vorname)[ ](?:ist|lautet))[ ])(${PERSON})(?![\\p{L}\\p{N}])`, 'gu');
const HEISST_SICHER = new RegExp(`((?<!\\p{L})(?:(?:[Ee]r|[Ss]ie|[Ee]s)[ ]heißt|(?:[Dd]er|[Ss]ein|[Ii]hr|[Dd]ein)[ ](?:Name|Nachname|Vorname)[ ](?:ist|lautet)|${VERWANDT},)[ ])(${PERSON})(?![\\p{L}\\p{N}])`, 'gu');   // „Er heißt Flur.“: nur ein sicherer Name
const SATZWORT = '(?:ist|hat|war|hatte|wird|kann|konnte|zahlt|geht|kommt|wohnt|fehlt|möchte|will|braucht|muss|soll|darf|arbeitet|besucht|lebt|bekommt|erhält|schreibt|sagt|heißt|und|,|\\.|geboren|geb\\.)';
const VERWANDT_RE = new RegExp(`((?<!\\p{L})(?:[Mm]ein|[Dd]ein|[Ss]ein|[Ii]hr|[Uu]nser|[Ee]uer)(?:e|er|em|en|es)?[ ]${VERWANDT}(?:s|n|es)?[ ])(${PERSON})(?=[ ]?${SATZWORT}(?!\\p{L}))`, 'gu');
const BERUF = new RegExp(`((?<!\\p{L})(?:RA|RAin|RÄin|StB|StBin|RAe|Rechtsanwalt|Rechtsanwältin|Notar|Notarin|Steuerberater|Steuerberaterin|Hausarzt|Hausärztin|Zahnarzt|Zahnärztin|Pfarrer|Pfarrerin|Pastor|Pastorin|Geschäftsführer|Geschäftsführerin)[ ])(${W_NAME}(?:[ ]?,[ ]${W_NAME}|[ ]\\(${W_NAME}\\)(?:[ ]${W_NAME})?)|${PERSON})(?![\\p{L}\\p{N}])`, 'gu');
// „ZOË DE VRIES“ ohne Anrede: nur mit einem Namenswort, das in Überschriften nicht vorkommt; „VON“ nur vor einem Wort, das kein gewöhnliches ist
const GROSS_ADEL = new RegExp(`(?<![\\p{L}\\p{N}-])((?:\\p{Lu}{2,}(?:-\\p{Lu}{2,})?[ ]){1,2}(?:VON[ ]DER|VON[ ]DEN|VAN[ ]DER|VAN[ ]DEN|DE[ ]LA|VAN|VON|DE|TEN|TER)[ ]\\p{Lu}{3,}(?:-\\p{Lu}{2,})?)(?![\\p{L}\\p{N}]|[ ]{1,2}\\d)`, 'gu');   // „ACHTER DE KARK 2“ ist eine Straße
// „Versicherte Berit von Osterloh“ mitten im Satz: nur mit bekanntem Vornamen und Nachnamen dahinter
const ROLLE_NAME = new RegExp(`((?<![\\p{L}-])(?:${LABEL_PERSON})[ ])((?:[\\p{L}'’-]+[ ]){1,4}[\\p{L}'’-]+)`, 'giu'), ROLLE_PERSON = new RegExp(`^${W_NAME}(?:[ ](?:${ADEL}[ ]){0,3}${W_NAME})(?![\\p{L}\\p{N}])`, 'u');   // „… Osterloh Goethestraße 101“: die Straße gehört nicht dazu
const UEBERSCHRIFT = /(?:EN|UNG|TION|TÄT|GABE|NAHME|LAGE|BEGINN|ENDE|GELT|ERWERB|KAUF|KOPIE|BEZUG|NACHWEIS|ZUG|VERLUST|BESITZ|WECHSEL|WERT|HÖHE|ANZAHL|MENGE|LISTE|PREISE?|BAU|TAUSCH|VERLEIH|SCHUTZ|ERHALT|VERSAND|BEDARF|MANGEL|ANTRAG|SCHREIBEN)$/;   // „RÜCKGABE VON GERÄTEN“
const KLEIN_VORN = new RegExp(`((?:^|[\\n\\t|;,]|[ ]{2})[ ]{0,8}(?:${LABEL_SICHER})[ ]{0,8}[:=\\t|][ \\t]{0,20})((?:${ADEL}[ ]){1,3}${W_NAME}(?:(?:,[ ]?|[ ])${W_NAME}){0,3})(?![\\p{L}\\p{N}:])`, 'giu');

const KLEIN_NAME = new RegExp(`^(?:${ADEL}[ ]){1,3}${W_NAME}(?:(?:,[ ]?|[ ])${W_NAME}){0,3}(?![\\p{L}\\p{N}])`, 'u');   // ohne i-Flag: groß geschrieben

/** Zeile aus Beschriftung und Wert im Wechsel („Kunde | Berit | Mieter | Oke“), mindestens zwei Paare. */
function paare(z, merke) {
  if (!/[|\t]/.test(z)) return z; const t = z.split(/([|\t][|\t]*)/u), ist = (x) => LABEL_ALLES.test(x.trim()); let n = 0;
  for (let i = 0; i + 2 < t.length; i += 2) if (ist(t[i]) && !ist(t[i + 2])) n++;
  if (n < 2 || !t.some((x, i) => i % 2 === 0 && !ist(x) && GANZ.test(x.trim()) && istPerson(x.trim()) && sicher(x.trim()))) return z;   // „Eigentümer | Anteil | Mieter | Fläche“ ist ein Tabellenkopf
  for (let i = 0; i + 2 < t.length; i += 2) { const x = t[i + 2].trim(); if (ist(t[i]) && !ist(x) && GANZ.test(x) && istPerson(x)) { t[i + 2] = t[i + 2].replace(x, () => verdecke(x, merke)); i += 2; } }
  return t.join('');
}
const SPALTE = new RegExp(`^(?:${W_NAME}[ ]?,[ ]?${W_NAME}|${W_NAME}[ ]?\\([ ]?${W_NAME}[ ]?\\)[ ]?(?:${W_NAME})?)$`, 'u');
/** Zwei Unterschriften nebeneinander, darunter ihre Rollen („Vermieter        Mieterin“). */
function unterschriften(text, merke) {
  const z = text.split('\n'), rolle = (x) => LABEL_ALLES.test(x) || ROLLE.test(x), trenne = (x, re) => x.trim().split(re).map((y) => y.trim()).filter(Boolean), FEIN = /[ ]{2,}|\t+|[/|]/;
  const alleNamen = (x) => { const w = x.split(/[ ,()]+/).filter((y) => y && !NUR_ADEL.test(y) && !/^\p{Lu}\.$/u.test(y)); return w.length > 0 && w.every((y) => /^\p{Lu}[\p{L}'’-]+$/u.test(y) && istPerson(y)); };
  for (let i = 0; i + 1 < z.length; i++) { const k = z[i + 1].trim() ? i + 1 : i + 2, unten = z[k] || ''; if (unten.length > 200 || z[i].length > 400) continue;
    const fein = trenne(unten, FEIN), eng = fein.length < 2, r = eng ? trenne(unten, /[ ]+/) : fein; if (r.length < 2 || !r.every(rolle)) continue;
    // gleiche Spalten: nach Tabulator, sonst nach jeder Lücke; steht unten nur ein Leerzeichen, muss oben ein bekannter Vorname sein („Pflichten Rechte“)
    const luecke = Math.min(...[...unten.trim().matchAll(/[ ]{3,}/g)].map((m) => m[0].length)), breit = Number.isFinite(luecke) ? new RegExp(`[ ]{${luecke},}`) : /\t+/;   // gleiche Lücke wie unten („Lio  Wolf        Oke Mag“)
    const o = trenne(z[i], breit).length === r.length ? trenne(z[i], breit) : trenne(z[i], FEIN).slice(-r.length), vorname = (x) => x.split(/[ ,()]+/).some((y) => y && istVorname(y));
    if (!o.some((x) => alleNamen(x) && (vorname(x) || x.split(/[ ,()]+/).filter(Boolean).length > 3 || (!eng && GANZ.test(x) && sicher(x))))) continue;
    for (const x of o) if (!LABEL_ALLES.test(x) && alleNamen(x)) z[i] = z[i].replace(x, () => (GANZ.test(x) ? verdecke(x, merke) : merke(x, 'NAME'))); }
  return z.join('\n');
}
export function namenImText(text, merke) {
  const eins = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; const v = w.slice(0, k).join(' '); return v && GANZ.test(v) ? a + verdecke(v, merke) + n.slice(v.length) : m; };
  text = unterschriften(text, merke).split('\n').map((z) => paare(z, merke)).join('\n');
  return text.replace(GRUSS, (m, a, z) => a + zeileVerdecken(z, merke))
    .replace(ANREDE, (m, a, n, mehr) => { const l = (n + mehr).split(/(,[ ](?:liebe[rs]?[ ])?|[ ](?:und|&)[ ](?:liebe[rs]?[ ])?)/iu);
      // ein einzelnes unbekanntes Wort („Liebe Klöppler,“): hier verdeckt, im übrigen Brief nicht gelernt; hinter einem Komma ohne „liebe“ nur ein sicherer Name („Hallo Berit, Az. …“)
      return a + l.map((x, i) => (i % 2 || !istPerson(x) || (i && /^,[ ]$/.test(l[i - 1]) && !sicher(x)) ? x : sicher(x) ? verdecke(x, merke) : merke(x, 'NAME', `\uE010${x}\uE010`))).join(''); })
    .replace(HEISST, eins).replace(HEISST_SICHER, (m, a, n) => (sicher(n.split(' ')[0]) || (n.includes(' ') && !/,[ ]$/.test(a)) ? eins(m, a, n) : m)).replace(VERWANDT_RE, eins).replace(BERUF, (m, a, n) => (SPALTE.test(n) ? (n.split(/[ ,()]+/).filter(Boolean).every((y) => istPerson(y)) ? a + merke(n, 'NAME') : ((k) => eins(a + k, a, k) + n.slice(k.length))(n.split(/[ ]?[,(]/)[0])) : eins(m, a, n)))
    .replace(ROLLE_NAME, (m, a, n0, ab, ganz) => { const n = (ROLLE_PERSON.exec(n0) || [''])[0]; return n && !/^(?:familie|eheleute)/i.test(a) && !/^[ ]{0,2}\d/.test(ganz.slice(ab + a.length + n.length, ab + a.length + n.length + 4)) && istVorname(n.split(' ')[0]) ? eins(a + n, a, n) + n0.slice(n.length) : m; })
    .replace(KLEIN_VORN, (m, a, n0) => { const n = (KLEIN_NAME.exec(n0) || [''])[0]; return !n || n.split(/,?[ ]+/).some((x) => /^\p{Lu}/u.test(x) && !NUR_ADEL.test(x) && gewoehnlich(x)) || istFirma(n) ? m : a + merke(n, 'NAME') + n0.slice(n.length); })
    .replace(GROSS_ADEL, (m, n) => { const w = worte(n); return w.length < 2 || /^(?:OP|ACHTER|BI|UT|TO|TOM|UP|AN|IN|AUF|BEI|HINTER|VOR|AUS|MIT|FÜR|DIE|DER|DAS)[ ]/.test(n) || w.some((x) => gewoehnlich(x) || GROSS_ENDE.test(x) || (x === w[0] && UEBERSCHRIFT.test(x))) || (/^\S+(?: \S+)? (?:VON|DE) (?!DER |DEN |LA )/.test(n) && !istVorname(w[0])) ? m : merke(n, 'NAME'); });
}
/** Nach dem Kern: Name hinter einer Titelkette, auch wenn der Titel selbst verdeckt ist („FRAU ⟦PERSON-1⟧. KOCH“ beim eigenen Eintrag „Dr“). klar(zeichen) → Klartext eines Namens. */
export function titelRest(text, merke, klar) {
  const rest = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; return k ? a + merke(w.slice(0, k).join(' '), 'NAME') + n.slice(w.slice(0, k).join(' ').length) : m; };
  return text.replace(new RegExp(`((?<!\\p{L})(?=(?:PD|Dr|DR|Prof|PROF|Dipl|DIPL|Mag\\.|MAG\\.))${T_KETTE})(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), rest)
    .replace(new RegExp(`((⟦(?:NAME|PERSON)-\\d+⟧)\\.?[ ])(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), (m, a, z, n) => (nurTitel(klar(z) || '') ? rest(m, a, n) : m))
    .replace(new RegExp(`((?<!\\p{L})(?:Familie|Eheleute|FAMILIE|EHELEUTE)[ ])(${W_NAME}[ ]${W_NAME})(?![\\p{L}\\p{N}]|[ ]\\d)`, 'gu'), (m, a, n) => (istVorname(n.split(' ')[0]) && istPerson(n) ? a + merke(n, 'NAME') : m))
    // „⟦Oke⟧ (⟦Jorin⟧) Sandkuhl“ und „⟦Tannhagen⟧, Oke“: der Rest eines schon gefundenen Namens
    .replace(new RegExp(`(⟦(?:NAME|PERSON)-\\d+⟧[ ]{1,3}\\([ ]?⟦(?:NAME|PERSON)-\\d+⟧[ ]?\\)[ ]{1,3})(${W_NAME})(?![\\p{L}\\p{N}])`, 'gu'), (m, a, n) => (istPerson(n) ? a + merke(n, 'NAME') : m))
    .replace(new RegExp(`(⟦(?:NAME|PERSON)-\\d+⟧[ ]?,[ ])(${W_NAME})(?![\\p{L}\\p{N}]|[ ]?[:,])`, 'gu'), (m, a, n) => (istVorname(n) && istPerson(n) ? a + merke(n, 'NAME') : m));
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
