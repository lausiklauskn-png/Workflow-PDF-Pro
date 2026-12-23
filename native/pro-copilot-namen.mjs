// Namen, die weder der gepinnte Kern noch die Beschriftungsregeln kennen (für 1.0.34): unter dem Gruß, in der Anrede eines Briefs, zwei Unterschriften
// nebeneinander, „mein Sohn heißt …“, „RA Koch“, „ZOË DE VRIES“, „Name: von Berg“, Zeilen aus Beschriftung und Wert. Rein, ohne DOM.
// merke(klar, art) → Zeichen wie in pro-copilot-vorbereiten.mjs. Firmen, Rollen und gewöhnliche Wörter bleiben lesbar.
import { A_ADEL, GROSS_ENDE, istFirma, LABEL_ALLES, LABEL_ENDUNG, LABEL_PERSON, LABEL_SICHER, nieName, nurTitel, T_KETTE, W_NAME } from './pro-copilot-vorbereiten.mjs';

const ADEL = `(?:${A_ADEL}|VON|VOM|VAN|DE|DEL|DER|DEN|DEM|LA|TEN|TER|ZU|ZUR|ZUM)`, TITEL = `(?:${T_KETTE})?`;
const PERSON = `${TITEL}(?:\\p{Lu}\\.[ ]?){0,2}(?:${ADEL}[ ]){0,3}${W_NAME}(?:[ ](?:\\p{Lu}\\.[ ]?)?(?:${ADEL}[ ]){0,3}${W_NAME}){0,3}`;
const ROLLE = /^(?:kunden?|kundinnen|kund(?:in|\*innen|:innen)|eltern|elternteile|kolleg(?:e|en|in|innen)|mitarbeiter(?:in|innen)?|mitarbeitende[rn]?|team|mitglied(?:er)?|freunde?|freundin(?:nen)?|nachbar(?:n|in|innen)?|gäste|gast|mieter(?:in|innen)?|vermieter(?:in)?|damen|herren|dame|herr|leser(?:in|innen)?|kinder|schüler(?:in|innen)?|teilnehmer(?:in|innen)?|teilnehmende|bewerber(?:in|innen)?|patient(?:en|in|innen)?|versicherte[rn]?|abonnent(?:en|in|innen)?|nutzer(?:in|innen)?|partner(?:in|innen)?|vereinsmitglieder|sportfreunde|grüße|gruß|leute|alle|zusammen|ihr|sie|euch|mama|papa|mutti|vati|oma|opa|geschäftsführer(?:in)?|vorstand|vorsitzende[r]?|vorsitzender|leiter(?:in)?|leitung|sekretariat|sachbearbeiter(?:in)?|unterschrift|stempel|ort|datum|ehemann|ehefrau|bewohner(?:in|innen)?|hausverwaltung|redaktion|kundenservice|kundenbetreuung|assistent(?:in)?|claude|copilot|welt|gemeinde|gott|jahr|zeit|weg|schatz|liebling|service|center|support|honorar)$/iu;
// Gruppen: „Liebe Miteigentümer“, „Liebe Studierende“, „Liebe Bürgerinnen und Bürger“
const GRUPPE = /(?:innen|frauen|männer|leute|eltern|freunde|mitglieder|kinder|gäste|kräfte|gentümer|fahrer|führer|wohner|besitzer|nehmer|geber|bürger|schüler|lehrer|sportler|rentner|helfer|spieler|sänger|hörer|leser|sprecher|händler|bastler|züchter|gärtner|senioren|junioren|kameraden|genossen|kollegen|kunden|nachbarn|wehr|gruppe|klasse|gemeinschaft|vorstände?|besucher|inhaber|partner|berechtigten?|beteiligten?|angehörigen?|verwandten?|ehrenamtlichen?|jugendlichen?|interessierten?|betroffenen?|abonnenten|patienten|klienten|studenten|dozenten|assistenten|referenten|azubis|mandanten|wähler|förderer|konfirmanden|friesen|siedler|fans|follower|community|landwirte|wirte|ärzte|anwälte|teams?|crew|runde|bande)$/iu, PARTIZIP = /^\p{L}{3,}(?:enden?|ierten?)$/iu;
const VORNAMEN = new Set(`achim adam adele adelheid adrian agnes ahmed aische ali alexander alexandra alfred alice alina alisa alma amelie amir ana andrea andreas andree andrej angela angelika anja anke ann anna annabell anne annegret annelie annemarie annett annette annika ansgar antje anton arne arno arnold arthur artur astrid axel ayse
barbara bastian beate ben benedikt benjamin benno bente berit bernd bernhard bert berta bettina bianca birgit birte birthe björn bodo boris brigitte britta bruno burkhard carl carla carmen carola carolin caroline carsten caspar catharina celine charlotte chris christa christel christian christiane christin christina christine christoph christopher clara claudia clemens conny constanze cora corinna cornelia
dagmar dana daniel daniela david dennis detlef diana dieter dietmar dietrich dirk dominik dora doris dorothea dörte eberhard eckhard edeltraud edgar edith eduard egon eike elena eleonore elfriede eli elias elif elisa elisabeth elke ella elmar elsa else emil emilia emily emma emre enno erich erik erika ernst erwin esther eugen eva evelyn ewald fabian fatima fatma felix ferdinand fiete finja finn fiona florian frank franz franziska fred frederik frida frieda friederike friedhelm friedrich fritz
gabi gabriel gabriele georg gerald gerd gerda gerhard gerlinde gero gertrud gesa gesche gesine gisela gitta greta gudrun günter günther guido gunnar gustav hanna hannah hannelore hannes hans harald harm hartmut hasan hauke hedwig heide heidi heike heiko heiner heinrich heinz helen helena helene helga helge helmut hendrik henning henri henrike henry herbert hermann hilde hildegard hinnerk holger horst hubert hugo ida ilka ilona ilse imke ina inga ingeborg inge ingo ingrid inka ines ingmar insa irene iris irina irmgard isabel isabell isabella ivan ivana
jakob jan jana jane janina janine jannes jannik jannis jasmin jens jessica jette jill jo joachim jochen johann johanna johannes jon jonas jonathan jorin jörg jörn josef josefine joseph judith jule julia julian juliane julius jürgen justus jutta kai kaja karen karin karina karl karla karlheinz karola karoline karsten katarina katharina kathrin katja katrin kay kerstin kevin kim kira kirsten klara klaus knut konrad konstantin kristian kristin kristina kurt lara larissa lars laura lea leif lena lennart leo leon leonard leonie lia lilli lilly lina linda linus lio lisa liselotte lore lorenz lothar lotta lotte louis louisa luca lucas lucia ludwig luis luisa lukas luna lutz lydia
magdalena maik maike maja malte mandy manfred manja manuel manuela mara marc marcel marco marcus mareike maren margarete margit margot margret maria marianne marie marina mario marion marius mark marko markus marlene marlies marta martha martin martina marvin mathias mathilda mathilde matthias max maximilian maya mehmet meike melanie merle merlin mia michael michaela mika mike milan mina mira miriam mohamed mohammed monika moritz mustafa nadine nadja nat natalie natascha nele nico nicola nicole niels nikolaus nils nina noah nora norbert olaf ole oleg olga oliver olivia oskar otto oke okka omar
pascal patricia patrick paul paula pauline peer peggy peter petra phil philip philipp pia piet pol rahel rainer ralf ralph ramona raphael rebecca regina regine reiner reinhard reinhold renate rené ricarda richard rike rita robert robin roland rolf roman romy ronald ronja ronny rosa rosemarie roswitha rudi rudolf rüdiger ruth sabine sabrina samira samuel sandra sara sarah sascha sebastian selma sergej severin sibylle siegfried sigrid silja silke silvia simon simone sina sofia sofie solveig sonja sophia sophie sören stefan stefanie steffen steffi stephan stephanie susann susanna susanne sven svenja swantje sylvia
tamara tanja tatjana ted thea theo theodor theresa theres thies thomas thorben thorsten till tilda tilman tim timm timo tina tjark tobias tom toni torben torsten traute tristan udo ulf uli ulla ulrich ulrike ursel ursula ute uwe valentin valentina vanessa vera verena veronika victor victoria viktor viktoria vincent viola volker volkmar waldemar walter waltraud wanda werner wiebke wilfried wilhelm wilma willi willy wolf wolfgang yannick yannik yasmin yorick yvonne zoe zoë
yusuf aylin mathis rasmus levke tomke fenja bjarne dilara nguyen aaron abdul abdullah achmed adnan aisha akin aleksandra aleksandar alessandro alessia aliya alva amal amina amira anastasia andrzej anisa annelies anouk antonia antonio arda ariane arjen arwen asli aurelia ayaz aylin aziz azra baran bastiaan bela belinda bendix bente berk beyza bilal bogdan boyke brar broder burak can cansu cem cemal charlotta chiara constantin damian danilo daria darius dariusz deik deniz derya dilek dina dmitri dorian dragan dunja ebru edda ege eike ekaterina ela elena elin elina elira eliza elvira emilio emir emmy enes enrico erdem erkan esma esra eyüp fabienne farid fatih fatme faye femke fenna ferhat ferit filip finnja fjodor flora folkert francesca francesco frauke freya furkan geert gina giovanni giulia göran grit grzegorz gül gülay habib hakan halil hamid hamza harun hatice hayke hedda hella henk hilke hinrich ibo ibrahim ihsan ilja ilyas imran ina inken irfan isa ismail iwan izabela jaap jacek jacqueline jamal janek janne jaron jaroslaw jarno jaya jelena jella jelle jeremy joana joke jolanta jonna joost jorge jose josip juan jurij jytte kadir kalle kamil karim karsta katarzyna kemal kenan kerem kian kjell klaas konstanze krzysztof kübra laila lale lasse laurin layla leandro leila lene leni leyla lieke liam lieselotte liv ljudmila loris luan luc lukasz lütfi maarten maciej magnus mahmoud mahmut mai maja malgorzata malin malina malte malwine manon marek marian marija marten marthe marwa marzena mateo matteo mats mattes maurice mehdi mele melek melina melissa meret mert merve metin michail michal mikkel mila milena milo mirco mirja miroslav mischa mona morten murat musa nahne naomi natalia nesrin neele neven nihat nikita nikola nils noemi nour nuri ocke okke olena olivera omar omer orhan osman ömer özge özlem pablo pawel pedro peder pelle pierre piotr quentin rabea rafael rana rasha raul ravn renata resul ricardo rieke ronan runa sabri said salim salma sami samir samira sanne sarina savas seda selim selina semra serdar sergio serkan sevda sevgi sibel sinan sinje slawomir snezana sönke sofija stanislaw stine stefano sultan svetlana svea swea tamer tarek tarik tatiana tayfun teelke telse thea thijs thore tilo tine tjorben tobi tomasz tomma tore tuana tugba turid ubbo ufuk uma ümit umut vasili viktorija vitali vladimir volkert wencke wiebe wiebeke wieland wienke wladimir wojciech xenia yagmur yaren yasemin yasin yilmaz yildiz younes yunus yuri zehra zeynep zofia zoran`.split(/\s+/));
export const istVorname = (w) => { const k = w.toLowerCase(); return VORNAMEN.has(k) || k.split('-').some((x) => VORNAMEN.has(x)); };
/** Sicher ein Name: bekannter Vorname oder mindestens zwei Wörter. */
/** Steht das unbekannte Wort der Anrede später ohne Artikel vor einem Verb in der Einzahl („Yusuf kommt“), ist es ein Name. */
const wieName = (text, w) => new RegExp(`(?<!(?:^|[^\\p{L}])(?:[Dd](?:ie|er|as|en|em)|[Aa]lle|[Uu]nsere?|[Ee]ure|[Vv]iele|[Jj]ede[rs]?|[Kk]eine?|[Ee]ine?)[ ])(?<![\\p{L}-])${w}[ ](?:ist|hat|war|hatte|wird|kann|konnte|zahlt|geht|kommt|wohnt|fehlt|möchte|will|braucht|muss|soll|darf|arbeitet|besucht|lebt|bekommt|schreibt|sagt|meint|bringt|holt)(?!\\p{L})`, 'u').test(text);
const sicher = (n) => { const w = worte(n); return w.length > 1 || istVorname(w[0] || ''); };
const gewoehnlich = (w) => ROLLE.test(w) || GRUPPE.test(w) || (PARTIZIP.test(w) && !istVorname(w)) || nieName(w[0] + w.slice(1).toLowerCase()) || LABEL_ENDUNG.test(w) || /(?:straße|weg|platz|brief|schreiben|antrag|schein|nummer|betrag|vertrag|recht|amt|kasse|werke|büro|verein|versicherung|team)$/iu.test(w);
const NUR_ADEL = new RegExp(`^${ADEL}$`, 'u');
const KETTE_VORN = new RegExp(`^${T_KETTE}`, 'u');
const worte = (n) => n.replace(KETTE_VORN, '').split(/[ ]+/).filter((x) => !x.endsWith('.') && !NUR_ADEL.test(x));
/** Ist das ein Name? Kein Wort darf ein gewöhnliches sein, das Ganze keine Firma. */
export const istPerson = (n) => { const w = worte(n); return w.length > 0 && !w.some((x) => gewoehnlich(x) || nurTitel(x)) && !istFirma(n); };
const verdecke = (n, merke) => { const t = KETTE_VORN.exec(n), ab = t ? t[0].length : 0; return n.slice(0, ab) + merke(n.slice(ab), 'NAME'); };
const GANZ = new RegExp(`^${PERSON}$`, 'u');

// Gruß, höchstens zwei Leerzeilen, dann die Unterschrift („i. A. Ulf von Brahmstedt“, „Bernd Ahlrichs und Okka Tiedemann“)
const GRUSS = /((?:(?<!\p{L})(?:(?:gr(?:ü|ue)(?:ß|ss)(?:en|e)?|gru(?:ß|ss))(?:[ ]aus[ ]\p{L}+)?|hochachtungsvoll|regards|sincerely)|(?:^|\n)[ \t]{0,20}(?:mfg|lg|vg|deine?|eu(?:er|re)))[ \t]*[,.!]?[ \t]*(?:\n[ \t]*){1,3})(?=[^\n]{2})/giu;
// Rollen, die auch Nachnamen sind
const ROLLE_ALS_NAME = /^(?:(?:ver)?mieter|(?:ver)?käufer|(?:ver)?pächter|eigentümer|schüler|lehrer|wirt|bürger)$/iu;
/** Endet der Text mit einem Vornamen oder Fund, steht dahinter wohl ein Nachname („Berit ‹Pächter›“). */
export const vornameDavor = (x) => { const m = /(?:^|[^\p{L}-])(\p{Lu}[\p{L}-]+)[ ]$/u.exec(x.slice(-40)); return Boolean(m && istVorname(m[1])); };
const VERTRETUNG = /^(?:(?:i\.?[ ]?[av]\.?|ppa\.?|gez\.?|im Auftrag|in Vertretung|Ihre?|Deine?|Eure?)[ ]+)+/iu, TRENNER = /(\t+|[ ]{2,}|[ ]*;[ ]*|[ ]*[/|&+][ ]*|[ ]+und[ ]+|[ ]*,[ ]*)/u;
// lange Zeilen („Stadtwerke Husum GmbH, Am Markt 3, … Geschäftsführerin …“): nur das erste Stück kann die Unterschrift sein
const alleNamen = (x) => { const w = x.split(/[ ,()]+/).filter((y) => y && !NUR_ADEL.test(y) && !/^\p{Lu}\.$/u.test(y)); return w.length > 0 && w.every((y) => /^\p{Lu}[\p{L}'’-]+$/u.test(y) && istPerson(y)); };
const zeileVerdecken = (z, merke) => { if (z.length > 90) { const k = z.search(/[,;\t]|[ ]{2}/); return k > 0 && k <= 90 ? zeileVerdecken(z.slice(0, k), merke) + z.slice(k) : z; } const v = (VERTRETUNG.exec(z) || [''])[0], teile = z.slice(v.length).split(TRENNER); return v + teile.map((x, i) => { if (i % 2 || istFirma(x)) return x; const w = x.trim().split(' '); let k = w.length; while (k > 1 && gewoehnlich(w[k - 1])) k--; if (k === 1 && w.length === 2 && ROLLE_ALS_NAME.test(w[1]) && istVorname(w[0])) k = 2; const n = w.slice(0, k).join(' ');   // „Phil Müller Ansprechpartner“, aber „Berit Pächter“ ist ein Name
    if (/[(]/.test(x) && alleNamen(x) && istVorname(w[0])) return x.replace(x.trim(), () => merke(x.trim(), 'NAME'));   // „Berit (Oke) Mooskamp“
    return n && GANZ.test(n) && (istPerson(n) || (w.length === 2 && k === 2 && ROLLE_ALS_NAME.test(w[1]))) ? x.replace(n, () => verdecke(n, merke)) : x; }).join(''); };

/** Jeder Gruß für sich, auch wenn in der Zeile der Unterschrift schon der nächste beginnt. */
function gruesse(text, merke) {
  let m; GRUSS.lastIndex = 0;
  while ((m = GRUSS.exec(text))) { const ab = m.index + m[0].length, e = text.indexOf('\n', ab), bis = e < 0 ? text.length : e, z = text.slice(ab, bis), neu = zeileVerdecken(z, merke); if (neu !== z) text = text.slice(0, ab) + neu + text.slice(bis); GRUSS.lastIndex = ab; }
  return text;
}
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
const ROLLEN_ZEILE = /^[ \t]*(\p{Lu}[\p{L}/-]*)([ ]*[/|][ ]*|\t+|[ ]+)(\p{Lu}[\p{L}-]*)(?![\p{L}-])/u;
function unterschriften(text, merke) {
  const z = text.split('\n'), rolle = (x) => LABEL_ALLES.test(x) || ROLLE.test(x), trenne = (x, re) => x.trim().split(re).map((y) => y.trim()).filter(Boolean), FEIN = /[ ]{2,}|\t+|[/|]/;
  const vorname = (x) => x.split(/[ ,()]+/).some((y) => y && istVorname(y));
  for (let i = 0; i + 1 < z.length; i++) { const k = z[i + 1].trim() ? i + 1 : i + 2, m = ROLLEN_ZEILE.exec(z[k] || ''); if (!m || !rolle(m[1]) || !rolle(m[3])) continue;
    // Hinter den Rollen darf schon das Nächste stehen, vor den Namen noch das Vorige („Er zahlt.⇥Berit Mag   Oke Wolf“): gezählt wird von rechts, getrennt wie unten.
    const sep = m[2], eng = sep === ' ', luecke = sep.length, art = /[/|]/.test(sep) ? /[ ]*[/|][ ]*|\t+|[ ]{3,}/ : /\t/.test(sep) ? /\t+/ : eng ? /\t+|[ ]{3,}/ : new RegExp(`[ ]{${Math.max(2, luecke)},}|\\t+`), oben = z[i].slice(-400);
    let o = trenne(oben, art); if (o.length < 2 && !eng) o = trenne(oben, FEIN); o = o.slice(eng ? -1 : -2).map((x) => { let y = x; for (let n = 0; n < 3; n++) { const w = /^(\p{L}+)[ ,;/|]+(?=\p{Lu})/u.exec(y); if (!w || !rolle(w[1])) break; y = y.slice(w[0].length); }
      if (alleNamen(y)) return y;   // hinter einer PLZ steht zuerst der Ort
      const w = y.split(' '); let n = w.length; while (n > 0 && alleNamen(w[n - 1])) n--; if (n > 0 && /^\d{5}$/.test(w[n - 1])) n++; const e = w.slice(n).join(' '); return vorname(e) ? e : y; });   // „… 33 Oke Wolf“: nur der Name am Ende
    if (!o.some((x) => alleNamen(x) && (vorname(x) || x.split(/[ ,()]+/).filter(Boolean).length > 3 || (!eng && ((y) => (GANZ.test(y) && sicher(y)) || /^\p{Lu}\.[ ]\p{Lu}[\p{L}-]+$/u.test(y))(x.replace(/[ ]+/g, ' ')))))) continue;   // „Vet  Müller / P. Sandkuhl“
    for (const x of o) if (!LABEL_ALLES.test(x) && alleNamen(x)) { const p = z[i].lastIndexOf(x); if (p >= 0) z[i] = z[i].slice(0, p) + (GANZ.test(x) ? verdecke(x, merke) : merke(x, 'NAME')) + z[i].slice(p + x.length); } }
  return z.join('\n');
}
/** Rollen eines Vertrags in einer Zeile („Käufer Verkäufer“, „Auftraggeber:“), darunter die Namen, auch mehrere Zeilen („Berit Wolf⏎Oke Sandkuhl“) oder zwei
 *  nebeneinander. Genau zwei Wörter gelten auch mit unbekanntem Vornamen; „Pflichten Rechte“ und „Neue Fassung“ bleiben lesbar. */
const VERTRAGSROLLE = '(?:(?:ver)?käufer|(?:ver|unter|haupt)?mieter|(?:ver)?pächter|(?:arbeit|auftrag|kredit|darlehens|leasing|lizenz)(?:geber|nehmer)|(?:mit)?eigentümer|absender|empfänger|besteller|lieferant|gläubiger|schuldner|bürge|erwerber|veräußerer|schenker|beschenkter?|makler|kunde|kundin|unternehmer|verbraucher)(?:in|/-?in|\\(in\\))?';
const ROLLEN_KOPF = new RegExp(`^[ \\t]*${VERTRAGSROLLE}(?:(?:[ ]*[/|,&][ ]*|[ ]+und[ ]+|:?[ \\t]+)${VERTRAGSROLLE})?[ \\t]*:?[ \\t]*$`, 'iu');
const VERTRAGSWORT = /^(?:pflichten|rechte|übergabe|besitz|gelesen|verstanden|vereinbart|erhalten|einverstanden|leistung(?:en)?|gegenleistung|preis|gegenstand|bestimmungen|vereinbarungen|bedingungen|regelungen|angaben|mängel|zustand|wagen|fahrzeug|form|eigentum|schäden|gebraucht\p{L}*|gemeinsam\p{L}*|folgend\p{L}*|weiter\p{L}*|sonstig\p{L}*|allgemein\p{L}*|besonder\p{L}*|schriftlich\p{L}*|\p{L}+(?:liche|ische|ungen|barung|schaft|heit|keit))[rsnm]?$/iu;
function unterRollen(text, merke) {
  if (!/käufer|mieter|pächter|geber|nehmer|eigentümer|absender|empfänger|besteller|lieferant|gläubiger|schuldner|bürge|erwerber|veräußerer|schenk|makler|kund|verbraucher/i.test(text)) return text;
  const z = text.split('\n'), name = (x) => { const w = x.split(/[ ,]+/).filter(Boolean), v = w.filter((y) => !NUR_ADEL.test(y)); return w.length > 1 && w.length < 7 && v.length > 1 && v.every((y) => /^\p{Lu}(?:[\p{L}'’-]+|\.)$/u.test(y) && !LABEL_ALLES.test(y) && !ROLLE.test(y) && !istFirma(y)) && (istVorname(v[0]) || (/,/.test(x) && istVorname(v[v.length - 1])) || (/^\p{Lu}\.$/u.test(v[0]) && istPerson(v[v.length - 1])) || (v.length === 2 && v.every((y) => istPerson(y) && !VERTRAGSWORT.test(y) && !/^\p{Lu}{1,2}$/u.test(y)))); };
  for (let i = 0; i + 1 < z.length; i++) { if (z[i].length > 80 || !ROLLEN_KOPF.test(z[i])) continue;
    for (let k = z[i + 1].trim() ? i + 1 : i + 2, n = 0; k < z.length && n < 4; k++, n++) { if (z[k].length > 200) break;
      const t = z[k].split(/(\t+|[ ]{2,}|[ ]*[/|;][ ]*|[ ]+und[ ]+)/u); if (!t.some((x, j) => j % 2 === 0 && (/⟦/.test(x) || name(x.trim())))) break;
      z[k] = t.map((x, j) => (j % 2 || !name(x.trim()) ? x : x.replace(x.trim(), (y) => merke(y, 'NAME')))).join(''); } }
  return z.join('\n');
}
/** Die langen Muster der Beschriftungen nur dort, wo sie treffen können: Zeilen mit einem bekannten Vornamen bzw. mit „…name“. */
function zeilenweise(z, eins, merke) {
  if ((z.match(/\p{Lu}[\p{L}-]+/gu) || []).some(istVorname)) z = z.replace(ROLLE_NAME, (m, a, n0, ab, ganz) => { const n = (ROLLE_PERSON.exec(n0) || [''])[0]; return n && !/^(?:familie|eheleute)/i.test(a) && !/^[ ]{0,2}\d/.test(ganz.slice(ab + a.length + n.length, ab + a.length + n.length + 4)) && istVorname(n.split(' ')[0]) ? eins(a + n, a, n) + n0.slice(n.length) : m; });
  return /name/i.test(z) ? z.replace(KLEIN_VORN, (m, a, n0) => { const n = (KLEIN_NAME.exec(n0) || [''])[0]; return !n || n.split(/,?[ ]+/).some((x) => /^\p{Lu}/u.test(x) && !NUR_ADEL.test(x) && gewoehnlich(x)) || istFirma(n) ? m : a + merke(n, 'NAME') + n0.slice(n.length); }) : z;
}
export function namenImText(text, merke) {
  const text0 = text;
  const eins = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; const v = w.slice(0, k).join(' '); return v && GANZ.test(v) ? a + verdecke(v, merke) + n.slice(v.length) : m; };
  text = unterRollen(unterschriften(text, merke), merke).split('\n').map((z) => paare(z, merke)).join('\n');
  return gruesse(text, merke)
    .replace(ANREDE, (m, a, n, mehr) => { const l = (n + mehr).split(/(,[ ](?:liebe[rs]?[ ])?|[ ](?:und|&)[ ](?:liebe[rs]?[ ])?)/iu);
      // ein einzelnes unbekanntes Wort („Liebe Klöppler,“): hier verdeckt, im übrigen Brief nicht gelernt; hinter einem Komma ohne „liebe“ nur ein sicherer Name („Hallo Berit, Az. …“)
      return a + l.map((x, i) => (i % 2 || !istPerson(x) || (i && /^,[ ]$/.test(l[i - 1]) && !sicher(x)) ? x : sicher(x) || wieName(text0, x) ? verdecke(x, merke) : merke(x, 'NAME', `\uE010${x}\uE010`))).join(''); })
    .replace(HEISST, eins).replace(HEISST_SICHER, (m, a, n) => (sicher(n.split(' ')[0]) || (n.includes(' ') && !/,[ ]$/.test(a)) ? eins(m, a, n) : m)).replace(VERWANDT_RE, eins).replace(BERUF, (m, a, n) => (SPALTE.test(n) ? (n.split(/[ ,()]+/).filter(Boolean).every((y) => istPerson(y)) ? a + merke(n, 'NAME') : ((k) => eins(a + k, a, k) + n.slice(k.length))(n.split(/[ ]?[,(]/)[0])) : eins(m, a, n)))
    .split('\n').map((z) => zeilenweise(z, eins, merke)).join('\n')
    .replace(GROSS_ADEL, (m, n) => { const w = worte(n); return w.length < 2 || /^(?:OP|ACHTER|BI|UT|TO|TOM|UP|AN|IN|AUF|BEI|HINTER|VOR|AUS|MIT|FÜR|DIE|DER|DAS)[ ]/.test(n) || w.some((x) => gewoehnlich(x) || GROSS_ENDE.test(x) || (x === w[0] && UEBERSCHRIFT.test(x))) || (/^\S+(?: \S+)? (?:VON|DE) (?!DER |DEN |LA )/.test(n) && !istVorname(w[0])) ? m : merke(n, 'NAME'); });
}
/** Nach dem Kern: Name hinter einer Titelkette, auch wenn der Titel selbst verdeckt ist („FRAU ⟦PERSON-1⟧. KOCH“ beim eigenen Eintrag „Dr“). klar(zeichen) → Klartext eines Namens. */
const REST_1 = new RegExp(`((?<!\\p{L})(?=(?:PD|Dr|DR|Prof|PROF|Dipl|DIPL|Mag\\.|MAG\\.))${T_KETTE})(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), REST_2 = new RegExp(`((⟦(?:NAME|PERSON)-\\d+⟧)\\.?[ ])(${W_NAME}(?:[ ]${W_NAME}){0,2})(?![\\p{L}\\p{N}])`, 'gu'), REST_3 = new RegExp(`((?<!\\p{L})(?:Familie|Eheleute|FAMILIE|EHELEUTE)[ ])(${W_NAME}[ ]${W_NAME})(?![\\p{L}\\p{N}]|[ ]\\d)`, 'gu'), REST_4 = new RegExp(`(⟦(?:NAME|PERSON)-\\d+⟧[ ]{1,3}\\([ ]?⟦(?:NAME|PERSON)-\\d+⟧[ ]?\\)[ ]{1,3})(${W_NAME})(?![\\p{L}\\p{N}])`, 'gu'), REST_5 = new RegExp(`(⟦(?:NAME|PERSON)-\\d+⟧[ ]?,[ ])(${W_NAME})(?![\\p{L}\\p{N}]|[ ]?[:,])`, 'gu');
// „⟦Berit⟧  MAG“ mit zwei Leerzeichen und „Herr ⟦Anna-Lena⟧⏎Mooskamp zahlt“: der Nachname hinter einem gefundenen Vornamen
const REST_6 = new RegExp(`((⟦(?:NAME|PERSON)-\\d+⟧)[ ]{2})(${W_NAME})(?=[ \\t]*(?:\\n|$|[,;.)])|[ ]\\p{Ll})`, 'gu'), REST_7 = new RegExp(`((?<!\\p{L})(?:Herrn?|Frau|RA|RAin|StB|Notar(?:in)?|Dr\\.|Prof\\.|HERRN?|FRAU|DR\\.|PROF\\.)[ ]{1,2}(⟦(?:NAME|PERSON)-\\d+⟧)[ ]?\\n[ ]?)(${W_NAME})(?=[ \\t]*(?:\\n|$|[,;.)])|[ ]\\p{Ll})`, 'gu');
const NAME_ROLLE = /((⟦(?:NAME|PERSON)-\d+⟧)[ ])(\p{Lu}\p{L}+)(?=[ \t]*(?:\n|$|[,;.]))/gu;   // „Name: Oke Mieter“
export function titelRest(text, merke, klar) {
  const rest = (m, a, n) => { const w = n.split(' '); let k = w.length; while (k && !istPerson(w.slice(0, k).join(' '))) k--; return k ? a + merke(w.slice(0, k).join(' '), 'NAME') + n.slice(w.slice(0, k).join(' ').length) : m; };
  return text.replace(NAME_ROLLE, (m, a, z, n) => (istVorname(klar(z) || '') && ROLLE_ALS_NAME.test(n) ? a + merke(n, 'NAME') : m)).replace(REST_1, rest)
    .replace(REST_2, (m, a, z, n) => (nurTitel(klar(z) || '') ? rest(m, a, n) : m))
    .replace(REST_3, (m, a, n) => (istVorname(n.split(' ')[0]) && istPerson(n) ? a + merke(n, 'NAME') : m))
    // „⟦Oke⟧ (⟦Jorin⟧) Sandkuhl“ und „⟦Tannhagen⟧, Oke“: der Rest eines schon gefundenen Namens
    .replace(REST_4, (m, a, n) => (istPerson(n) ? a + merke(n, 'NAME') : m))
    .replace(REST_5, (m, a, n) => (istVorname(n) && istPerson(n) ? a + merke(n, 'NAME') : m))
    .replace(REST_6, (m, a, z, n) => (istVorname(klar(z) || '') && (istPerson(n) || nurTitel(n)) && !LABEL_ALLES.test(n) && !ROLLE.test(n) ? a + merke(n, 'NAME') : m))
    .replace(REST_7, (m, a, z, n) => (istVorname(klar(z) || '') && istPerson(n) && !LABEL_ALLES.test(n) && !ROLLE.test(n) && !istFirma(n) ? a + merke(n, 'NAME') : m));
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
/** Zeile direkt über Straße und Ort: „Yusuf Markt“, „Oke Haus“, „MALTE ⟦Osterloh⟧“. Dort steht ein Name, auch wenn der Nachname ein gewöhnliches Wort ist.
 *  Nur mit einem Vornamen (bekannt oder unbekannt, aber kein Eigenschaftswort) davor; Behörde, Firma und Einzelwörter bleiben lesbar. */
const ANSCHRIFT_DRUNTER = /[ \t]*\n[ \t]*(?:⟦(?:NAME|PERSON)-\d+⟧[ ])?⟦ADRESSE-\d+⟧[ ,;\t\n]{1,4}⟦ORT-\d+⟧/gu;
const UEBER_ANSCHRIFT = /((?:^|[\t;]|[ ]{2})[ \t]*)([^\t;]{3,70}?)$/u;
// die letzten zwei Wörter der Zeile: „… Yusuf Post“, „⟦Oke⟧ Markt“, auch wenn davor noch anderes klebt
const ZWEI_DAVOR = new RegExp(`(?<![\\p{L}\\p{N}-])(⟦(?:NAME|PERSON)-\\d+⟧|${W_NAME})[ ]{1,3}(\\p{Lu}[\\p{L}-]+)$`, 'u');
const nachname = (x) => !nurTitel(x) && !LABEL_ALLES.test(x) && !ROLLE.test(x) && !AW_GANZ.test(x) && !(istFirma(x) && x.length > 6 && !x.includes('-'));
// „Nordlicht Energie“, „Küsten Reisen“: hinter einem unbekannten Wort ist das ein Betrieb, hinter einem bekannten Vornamen („Oke Bank“) ein Nachname
const BETRIEB = /^(?:energie|strom|gas|wasser|wärme|solar|netze?|reisen|technik|elektro|küchen|möbel|bau|holz|bank|optik|moden?|medien|druck|verlag|apotheke|immobilien|logistik|spedition|transporte?|reederei|versicherung(?:en)?|service|systeme|software|handel|bäckerei|fleischerei|gärtnerei|gartenbau|touristik|fitness|kosmetik|friseure?|hotel|café|restaurant|praxis|klinik|pflege|kita|schule|akademie|stiftung|verein|gruppe|holding|mobil|telekom|digital|kommunikation)$/iu;
const EIGENSCHAFT = /^(?:alt|neu|groß|klein|ober|unter|hoh|lang)(?:e[rsnm]?)$/iu;
export function nameUeberAnschrift(text, merke) {
  if (!text.includes('⟦ORT-')) return text;
  let aus = '', ab = 0;   // nur die Zeile über einer Anschrift ansehen, höchstens 200 Zeichen davon
  for (const f of text.matchAll(ANSCHRIFT_DRUNTER)) { const von = Math.max(ab, text.lastIndexOf('\n', f.index - 1) + 1, f.index - 200); if (von >= f.index) continue; aus += text.slice(ab, von) + nameZeile(text.slice(von, f.index), merke); ab = f.index; }
  return aus + text.slice(ab);
}
function nameZeile(text, merke) {
  text = text.replace(ZWEI_DAVOR, (m, v, n, wo) => { if (!nachname(n)) return m; if (v[0] === '⟦') return m.slice(0, m.length - n.length) + merke(n, 'NAME');
    // unbekannter Vorname („Wulfhild Haus“): nur, wenn davor schon etwas Verdecktes oder eine Rolle klebt
    const davor = /(⟦[^⟧]*⟧|\p{L}+)[ ]+$/u.exec(text.slice(0, wo)), klebt = davor && (davor[1][0] === '⟦' || ROLLE.test(davor[1]));
    return istVorname(v) || (klebt && istPerson(v) && !EIGENSCHAFT.test(v) && !istFirma(v) && !BETRIEB.test(n)) ? merke(m, 'NAME') : m; });
  return text.replace(UEBER_ANSCHRIFT, (m, a, z) => { const w = z.trim().split(/[ ]+/); if (w.length < 2 || w.length > 5) return m;
    const anrede = /^(?:herrn?|frau|familie|eheleute|an)$/iu.test(w[0]) ? 1 : 0, rest = w.slice(anrede), frei = rest.filter((x) => !/^⟦[^⟧]*⟧[,]?$/.test(x)); if (!frei.length || rest.length < 2 || !frei.every((x) => NUR_ADEL.test(x) || /^\p{Lu}[\p{L}'’-]*[.,]?$/u.test(x))) return m;
    const erst = rest[0].replace(/[.,]$/, ''), gefunden = rest.some((x) => /^⟦(?:NAME|PERSON)-/.test(x)), worte2 = frei.map((x) => x.replace(/[.,]$/, '')).filter((x) => x.length > 1 && !NUR_ADEL.test(x));
    if (worte2.some((x) => (istFirma(x) && x.length > 6 && !x.includes('-')) || AW_GANZ.test(x))) return m;
    if (!(istVorname(erst) || gefunden || (rest.length === 2 && istPerson(erst) && !EIGENSCHAFT.test(erst) && !istFirma(erst) && !BETRIEB.test(rest[1])))) return m;
    if (gefunden) return a + z.replace(/⟦[^⟧]*⟧|\p{Lu}[\p{L}'’-]+/gu, (x, p) => (x[0] === '⟦' || (anrede && p < w[0].length) || nurTitel(x) || (!istVorname(x) && !istPerson(x)) ? x : merke(x, 'NAME')));
    const kopf = anrede ? w[0] + ' ' : '', name = z.trim().slice(kopf.length); return a + kopf + merke(name, 'NAME') + z.slice(kopf.length + name.length); });
}
/** „Finanzamt Husum Berit Osterloh ⟦ADRESSE⟧ ⟦ORT⟧“ in einer Zeile: ein bis drei Namenswörter direkt vor der Anschrift. Behörde, Firma und ihr Ort bleiben lesbar. klar(zeichen) → Klartext. */
const VOR_ANSCHRIFT = new RegExp(`((?:(?:${ADEL}|\\p{Lu}\\.|${W_NAME})[ ]){1,7})(?=(⟦ADRESSE-\\d+⟧)[ ,;\\t]{1,4}(⟦ORT-\\d+⟧))`, 'gu');
export function nameVorAnschrift(text, merke, klar) {
  if (!text.includes('⟦ORT-')) return text;
  return text.replace(VOR_ANSCHRIFT, (m, n, adresse, ort) => { const w = n.trimEnd().split(' '), o = klar(ort).toLocaleLowerCase('de').split(/[^\p{L}-]+/u); let k = w.length;
    while (k > 0 && w.length - k < 5 && (NUR_ADEL.test(w[k - 1]) || /^\p{Lu}\.$/u.test(w[k - 1]) || (istPerson(w[k - 1]) && !AW_GANZ.test(w[k - 1])))) k--;
    const davor = k, v = w.findIndex((x, i) => i >= k && istVorname(x) && !NUR_ADEL.test(x)); if (v >= 0) k = v; else { while (k < w.length && o.includes(w[k].toLocaleLowerCase('de'))) k++; if (davor > 0 && k === davor && w.length - k < 3) { if (w.length - k < 2) return m; } else if (davor > 0 && k === davor) k++; }   // ohne bekannten Vornamen: hinter der Behörde steht zuerst ihr Ort
    while (k < w.length && NUR_ADEL.test(w[k]) && v < 0 && /^(?:im|am|an|in|der|die|das)$/iu.test(w[k])) k++;
    const name = w.slice(k).join(' '); return name && w.slice(k).some((x) => !NUR_ADEL.test(x) && x.length > 2) ? n.slice(0, n.length - name.length - 1) + merke(name, 'NAME') + ' ' : m; });
}
