// Maske · russische, englische und arabische Texte (WPP-B3, WPP-B4, 22.12.2026; Mit KI übersetzen und Copilot). Der gepinnte Maskenkern kennt nur deutsche Briefe; „Мария Ивановна Соколова“ oder
// „221 Baker Street“ gingen sonst lesbar hinaus. Reine Rechnung: findet Stellen, verdeckt selbst nichts. Lieber eine Stelle zu viel als eine zu wenig.
// Grenze: andere Sprachen (Ukrainisch, Türkisch, Polnisch …) kennt sie nicht. Ein Name ohne jedes Kennzeichen (keine Anrede, kein Vatersname, keine Beschriftung, keine Grußformel) wird nicht erkannt.
const G = '[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?', INI = '[А-ЯЁ]\\.[ ]?(?:[А-ЯЁ]\\.)?', V = '(?<![\\p{L}\\p{N}])', N = '(?![\\p{L}\\p{N}])', D = '(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})';
const VATER = '[А-ЯЁ][а-яё]*(?:ович|евич|ьич|овн|евн|ичн|иничн)[а-яё]{0,3}';
const RU_MONAT = '(?:январ|феврал|март|апрел|ма|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-яё]{1,2}';
const RU = [
  ['NAME', new RegExp(`${V}((?:[А-ЯЁ]{2,}[ ]+){0,2}[А-ЯЁ]+(?:ОВИЧ|ЕВИЧ|ЬИЧ|ОВН|ЕВН|ИЧН)[А-ЯЁ]{0,3}(?:[ ]+[А-ЯЁ]{2,})?)${N}`, 'gu')],
  ['NAME', new RegExp(`${V}((?:${G}[ ]+){0,2}${VATER}(?:[ ]+${G})?)${N}`, 'gu')],
  ['NAME', new RegExp(`${V}(?:Уважаем[а-яё]+|[Гг]осподин[а-яё]{0,2}|[Гг]оспож[а-яё]{1,2}|[Гг]-(?:н|на|ну|жа|жи|же)|[Гг]ражданин[а-яё]{0,2}|[Гг]ражданк[а-яё]{1,2}|гр\\.)[ ]+(?:[Гг]оспод[а-яё]+[ ]+|[Гг]оспож[а-яё]+[ ]+)?((?:${INI}[ ]?)?${G}(?:[ ]+${G}){0,2})`, 'gu')],
  ['NAME', new RegExp(`${V}(${G}[ ]+${INI}(?![ ]?[А-ЯЁ])|${INI}[ ]?${G})`, 'gu')],
  ['NAME', new RegExp(`${V}(?:Ф\\.?И\\.?О\\.?|Имя|Фамилия|Отчество|Кому|От кого|Куда|Получатель|Плательщик|Заявитель|Владелец|Пациент(?:ка)?|Страхователь|Арендатор|Арендодатель|Ребёнок|Супруг(?:а)?)(?:[ ]*\\([^)\\n]{0,40}\\))?[ ]*[:\\n][ \\n]*(${G}(?:[ ]+${G}){0,2})`, 'gu')],
  ['ADRESSE', new RegExp(`${V}((?:\\d{6},?[ ]+)?(?:(?:г|гор|город|с|пос|обл)\\.?[ ]*${G},?[ ]+)?(?:ул|улиц[аеуы]|пр|пр-т|просп|проспект[а-яё]?|пер|переул[а-яё]+|ш|шоссе|наб|набережн[а-яё]+|бул|бульвар[а-яё]?|пл|площад[а-яё]|проезд[а-яё]?)\\.?[ ]+[^,;\\n]{2,40}(?:,[ ]*(?:д|дом|корп|стр|кв|квартира|оф)\\.?[ ]*\\d+[а-яё]?)*(?:,[ ]*\\d{1,4}[а-яё]?(?!\\d))?)`, 'giu')],
  ['ORT', new RegExp(`${V}(\\d{6},?[ ]+(?:г\\.[ ]*)?${G}(?:[- ]${G})?)`, 'gu')],
  ['GEBURTSDATUM', new RegExp(`(?:[Дд]ата[ ]+рождения|[Рр]одил(?:ся|ась)|г\\.[ ]?р\\.)[^\\d\\n]{0,12}\\n?[ ]*(${D}|\\d{1,2}[ ]${RU_MONAT}[ ]\\d{4})`, 'gu')],
  ['GEBURTSDATUM', new RegExp(`(${D}|\\d{1,2}[ ]${RU_MONAT}[ ]\\d{4})[ ]*(?:г\\.?[ ]?р\\.|года[ ]+рождения)`, 'gu')],
  ['NUMMER', new RegExp(`${V}(?:[Пп]аспорт[а-яё]{0,2}|ИНН|СНИЛС|ОГРН(?:ИП)?|КПП|БИК|[Сс]ч[её]т[а-яё]{0,2}|[Пп]олис[а-яё]{0,2}|[Дд]оговор[а-яё]{0,2}|[Дд]ел[оауе]|[Кк]арт[аыеу]|[Нн]омер[а-яё]{0,2}|[Лл]ицев[а-яё]+[ ]сч[её]т[а-яё]{0,2}|[Сс]ерия|№)[^\\d\\n]{0,24}(\\d(?:[\\d /-]*\\d)?)`, 'gu')],
];
const C = "[A-Z][a-z'’]+(?:-[A-Z][a-z'’]+)?", PERS = `(?:[A-Z]\\.?[ ]+)?${C}(?:[ ]+(?:[A-Z]\\.?[ ]+)?${C}){0,2}`;
const EN_MONAT = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)', EN_D = `(?:${D}|\\d{1,2}(?:st|nd|rd|th)?[ ]${EN_MONAT}\\.?,?[ ]\\d{4}|${EN_MONAT}\\.?[ ]\\d{1,2}(?:st|nd|rd|th)?,?[ ]\\d{4})`;
const gross = (l) => l.split(' ').flatMap((w) => [w, w[0].toUpperCase() + w.slice(1), w.toUpperCase()]).join('|');   // „account“, „Account“, „ACCOUNT“
const EN = [
  ['NAME', new RegExp(`${V}(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof|Sir|Madam)\\.?[ ]+(${PERS})`, 'gu')],
  ['NAME', new RegExp(`${V}Dear[ ]+(?!(?:Sir|Madam|Customer|Member|Tenant|Resident|Colleague|Team|Client|Applicant)s?\\b|(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof)\\b)(${PERS})`, 'gu')],
  ['NAME', new RegExp(`(?:[Ss]incerely|[Ff]aithfully|[Rr]egards|[Bb]est[ ]wishes|[Tt]ruly|(?<![\\p{L}])Best|[Tt]hanks)[ ]*,?[ ]*\\n\\s*(${PERS})`, 'gu')],
  ['NAME', new RegExp(`${V}(?:(?:[Ff]irst|[Ll]ast|[Ff]ull|[Mm]iddle|[Ff]amily|[Gg]iven|[Mm]aiden|[Cc]ustomer|[Aa]ccount)[ ][Nn]ames?|Name|Surname|Forenames?|Patient|Tenant|Landlord|Applicant|Policyholder|Beneficiary|Payee|Account[ ][Hh]older|Child|Spouse|Contact)[ ]*[:\\n][ \\n]*(${PERS})`, 'gu')],
  ['ADRESSE', new RegExp(`${V}((?:(?:Flat|Apt\\.?|Apartment|Unit|Suite)[ ]*\\d+\\w?,?[ ]+)?\\d{1,5}\\w?,?[ ]+(?:[A-Z][\\w'’]*[ ]+){1,4}(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Court|Ct|Close|Way|Square|Sq|Boulevard|Blvd|Place|Pl|Terrace|Gardens|Crescent|Grove|Hill|Row|Mews|Highway|Hwy|Parkway)(?![\\p{L}])\\.?)`, 'gu')],
  ['ORT', new RegExp(`${V}((?:${C}[ ]+){0,2}${C},?[ ]+[A-Z]{1,2}\\d[A-Z\\d]?[ ]?\\d[A-Z]{2})${N}`, 'gu')],
  ['ORT', new RegExp(`${V}([A-Z]{1,2}\\d[A-Z\\d]?[ ]\\d[A-Z]{2})${N}`, 'gu')],
  ['ORT', new RegExp(`${V}((?:${C}[ ]+){0,2}${C},[ ]+[A-Z]{2}[ ]+\\d{5}(?:-\\d{4})?)${N}`, 'gu')],
  ['GEBURTSDATUM', new RegExp(`(?:[Dd]ate[ ]of[ ][Bb]irth|DOB|D\\.O\\.B\\.|[Bb]orn(?:[ ]on)?|[Bb]irthday)[^\\d\\nA-Z]{0,6}\\n?[ ]*(${EN_D})`, 'gu')],
  ['NUMMER', new RegExp(`${V}(?:(?:${gross('account contract customer policy member membership patient case file claim reference ref passport licence license insurance invoice order tax id ssn nhs card client booking tenancy')}|[Ss]ort[ ][Cc]ode|[Nn]ational[ ][Ii]nsurance)(?:[ ](?:${gross('no nr number num id code reference ref')}))?|${gross('no number')})\\.?[ ]*[:#.]?[ ]*(?:is[ ]+)?((?=[A-Z\\d /-]*\\d{3}|[A-Z\\d /-]*\\d\\d[ -]\\d\\d)[A-Z\\d](?:[A-Z\\d /-]*[A-Z\\d])?)${N}`, 'gu')],
];
const TELEFON = /(?<![\p{L}\p{N}])((?:\+\d{1,3}|0|8(?=[ (-]*\d{3}))[ ]?(?:\(\d{1,5}\)|\d)(?:[ ()-]{0,2}\d){6,12})(?![\p{L}\p{N}])/gu;
const FIRMA = /(?<![\p{L}])(?:ltd|limited|llc|inc|plc|corp|company|council|bank|insurance|department|office|team|services?|ооо|оао|зао|пао|ао|банк|компани|управлени|департамент|министерств)/iu;

// Arabisch (WPP-B4): keine Großbuchstaben, darum nur nach Anrede, Beschriftung, Grußformel oder mit „بن“/„عبد ال…“; Füllwörter beenden den Namen.
const AW = '[ء-يٱ-ۓ]{2,}', AV = '(?<![\\p{L}\\p{N}])', AP = '(?:[وفبلك]{1,2})?';
const AR_ANREDE = '(?:ال|لل)?(?:سيدة|سيد|آنسة|أستاذة|أستاذ|دكتورة|دكتور|مهندسة|مهندس|شيخ)|عزيزتي|عزيزي|حضرة';
const AR_KEIN = /^(?:ال)?(?:محترم|محترمة|كريم|كريمة|فاضل|فاضلة|مدير|مديرة|رئيس|مسؤول|موظف|عميل|عميلة|زبون|مستأجر|مالك|قاضي|سادة|سيدات|سيد|سيدة|آنسة|أستاذ|أستاذة|دكتور|دكتورة|مهندس|مهندسة|شيخ)$|^(?:نرجو|يرجى|نود|نحيطكم|نفيدكم|نبلغكم|إلى|الى|من|في|على|عن|مع|أن|إن|هذا|هذه|بعد|قبل|تحية|وبعد|أما|لقد|قد|تم|كما|حول|بشأن|بخصوص|بتاريخ|رقم|العنوان|الهاتف|تاريخ|المحترمين|و)$/u;
const AR = [
  ['NAME', new RegExp(`${AV}${AP}(?:${AR_ANREDE})[ ]*[/:]?[ ]+(?:(?:${AR_ANREDE})[ ]*[/:]?[ ]+)?(${AW}(?:[ ]+${AW}){0,3})`, 'gu')],
  ['NAME', new RegExp(`${AV}(?:ال)?(?:اسم(?:[ ]+(?:ال)?(?:كامل|أول|عائلة|عائلي|مستأجر|مريض|عميل|أب|أم|زوج|زوجة|مستلم))?|لقب|مستأجر|مؤجر|مريض|مريضة|مستلم|مستفيد|عميل|متقدم|موقع)[ ]*[:\\n][ \\n]*(${AW}(?:[ ]+${AW}){0,3})`, 'gu')],
  ['NAME', new RegExp(`${AV}(${AW}[ ]+(?:بن|بنت|ابن|ابنة|أبو|آل)[ ]+${AW}(?:[ ]+${AW})?)`, 'gu')],
  ['NAME', new RegExp(`${AV}((?:${AW}[ ]+)?عبد[ ]?ال[ء-ي]{3,}(?:[ ]+${AW})?)`, 'gu')],
  ['NAME', new RegExp(`(?:التحية|التحيات|الاحترام|التقدير|التوقيع|بإخلاص)[ ،,:.]*\\n\\s*(${AW}(?:[ ]+${AW}){1,3})`, 'gu')],
  ['ADRESSE', new RegExp(`${AV}${AP}((?:شارع|طريق|حي|ميدان|زقاق|بناية|عمارة|شقة)[ ]+[^،,;:.\\n]{2,40}(?:[،,][ ]*(?:رقم|عمارة|شقة|بناية|منزل|مبنى|الطابق)?[ ]*\\d+)*)`, 'gu')],
  ['ADRESSE', new RegExp(`${AV}(?:ال)?عنوان(?:[ ]+السكن)?[ ]*[:\\n][ \\n]*([^\\n]{4,80})`, 'gu')],
  ['GEBURTSDATUM', new RegExp(`(?:تاريخ[ ]+(?:ال)?(?:ميلاد|ولادة)|مواليد|ولدت?[ ]+(?:في|بتاريخ))[^\\d\\n]{0,12}\\n?[ ]*(${D})`, 'gu')],
  ['NUMMER', new RegExp(`(?:رقم|حساب|جواز|هوية|بطاقة|عقد|ملف|وثيقة|بوليصة|تأمين)[^\\d\\n]{0,30}(\\d(?:[\\d /-]*\\d)?)`, 'gu')],
];
const arabisch = (t) => /[ء-ي]/.test(t);
/** Ein arabischer Fund ohne Füllwörter am Ende oder mittendrin („أحمد منصور نرجو“ → „أحمد منصور“). */
const arName = (w) => { const l = []; for (const x of w.split(/\s+/)) { if (AR_KEIN.test(x)) break; l.push(x); } return l.join(' '); };
// Zeilen mit englischem Text; einzelne englische Wörter in einem deutschen Brief machen ihn nicht englisch
const EN_WORT = /(?<!\p{L})(?:the|and|of|your|you|our|please|this|that|with|for|have|has|are|will|from|to|be|not|thank|we|is|my|at|on|by|it|as|would|should|which|been|was|were|write|letter|what|does|about)(?!\p{L})/giu;
const DE_WORT = /(?<!\p{L})(?:der|die|das|und|ist|nicht|mit|für|sie|ihre?[nmrs]?|wir|ich|ein|eine[nmrs]?|von|zum|zur|bei|auf|den|dem|im|sehr|geehrte[rn]?|bitte|bis|zu|wird|haben|werden|oder|was|schreib)(?!\p{L})/giu;
const verschieden = (z, re) => new Set((z.match(re) || []).map((x) => x.toLowerCase())).size;
/** Englischer Teil des Textes: ganz, wenn nichts Deutsches dabeisteht, sonst die englischen Zeilen mit je sechs Zeilen Umgebung. */
function englischerTeil(t) {
  const z = t.split('\n'), en = z.map((x) => verschieden(x, EN_WORT) >= 2 || /(?<!\p{L})(?:Dear|Sincerely|Regards|Faithfully)(?!\p{L})/iu.test(x)), de = z.map((x, i) => !en[i] && verschieden(x, DE_WORT) >= 2);
  if (!en.some(Boolean)) return ''; if (!de.some(Boolean)) return t;
  return z.filter((x, i) => !de[i] && en.slice(Math.max(0, i - 6), i + 7).some(Boolean)).join('\n');
}
// gilt überall, auch mitten in einem deutschen Satz: eindeutig englische Kennzeichen
const EN_IMMER = [
  ['NAME', new RegExp(`${V}(?:Mr|Mrs|Ms|Mx)\\.?[ ]+(${PERS})`, 'gu')], ['NAME', new RegExp(`${V}Dear[ ]+(?!(?:Sir|Madam|Customer|Member|Tenant|Resident|Colleague|Team|Client|Applicant)s?(?![\\p{L}])|(?:Mr|Mrs|Ms|Miss|Mx|Dr|Prof)(?![\\p{L}]))(${PERS})`, 'gu')],
  ['ADRESSE', new RegExp(`${V}(\\d{1,5}[A-Za-z]?,?[ ]+(?:[A-Z][\\w'’]*[ ]+){1,3}(?:Street|Road|Avenue|Lane|Drive|Boulevard|Square|Terrace|Crescent))${N}`, 'gu')],
  ['NAME', new RegExp(`${V}(${C}(?:[ ]+(?:[A-Z]\\.?[ ]+)?${C}){1,2}),[ ]+\\d{1,5}[A-Za-z]?,?[ ]+(?:[A-Z][\\w'’]*[ ]+){1,3}(?:Street|Road|Avenue|Lane|Drive|Boulevard|Square|Terrace|Crescent)${N}`, 'gu')],
  ['NAME', new RegExp(`${V}(?:[Ww]rite|[Ll]etter|[Ee]-?mail|[Rr]eply|[Mm]essage|[Ss]end)[^.\\n]{0,24}[ ](?:to|for|from)[ ]+(${C}(?:[ ]+(?:[A-Z]\\.?[ ]+)?${C}){1,2})`, 'gu')],
  ['ORT', new RegExp(`${V}((?:${C}[ ]+){0,2}[A-Z]{1,2}\\d[A-Z\\d]?[ ]\\d[A-Z]{2})${N}`, 'gu')],
];

const kyrillisch = (t) => /[А-Яа-яЁё]/.test(t);
/** Wortformen eines russischen Namensworts, die im Text wirklich vorkommen („Соколовой“, „Соколову“): sein Stamm, großgeschrieben. */
function formen(text, wort) {
  const stamm = wort.replace(/[аеёиоуыэюяйь]{1,2}$/u, ''); if (stamm.length < 3) return [];
  return [...new Set([...text.matchAll(new RegExp(`${V}${stamm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[а-яё]{0,3}${N}`, 'gu'))].map((m) => m[0]))];
}
/** Ein Name in den Formen, in denen er in diesem Text steht: russisch gebeugt, arabisch mit vorangestelltem „و“, „ل“ … */
export function namensFormen(text, name) {
  const aus = []; for (const x of name.split(/[ .]+/)) { if (x.length < (arabisch(x) ? 3 : 4)) continue;
    if (kyrillisch(x)) aus.push(...formen(text, x)); else if (arabisch(x)) { if (!AR_KEIN.test(x) && !/^(?:عبد|ابن|بنت|أبو)$/u.test(x)) aus.push(...[...text.matchAll(new RegExp(`${AV}[وفبلك]{0,2}${x}(?![\\p{L}\\p{N}])`, 'gu'))].map((m) => m[0])); } else aus.push(x); }
  return [...new Set(aus)];
}
/** → [{ wert, art }] für Texte aus dem Russischen, Arabischen und Englischen; deutsche Texte bekommen nichts dazu.
 *  von: 'en' = der ganze Text ist englisch · 'auto' = englische Teile selbst finden (Copilot, gemischte Seiten). */
export function fremdeFunde(text, von = '') {
  const t = String(text), en = von === 'en' ? t : von === 'auto' ? englischerTeil(t) : '', aus = new Map(), ru = kyrillisch(t), ar = arabisch(t);
  const laeufe = [...(ru ? [[t, RU]] : []), ...(ar ? [[t, AR]] : []), ...(en ? [[en, EN]] : []), ...(von === 'auto' && /[A-Z]/.test(t) ? [[t, EN_IMMER]] : [])]; if (!laeufe.length) return [];
  const dazu = (w, art) => { let x = w.replace(/\s+/g, ' ').trim().replace(/[,.;:،]+$/, ''); if (art === 'NAME' && arabisch(x)) x = arName(x); if (x.length >= 3 && !(art === 'NAME' && FIRMA.test(x))) aus.set(x, art); };
  for (const [wo, regeln] of laeufe) for (const [art, re] of regeln) for (const m of wo.matchAll(re)) { if (art === 'NUMMER' && (m[1].match(/\d/g) || []).length < 4) continue; for (const z of m[1].split('\n')) dazu(z, art); }
  // Telefon nur, wo wirklich fremder Text steht: im deutschen gelten die eigenen Regeln der Maske
  const tel = von === 'auto' ? [en, ...t.split('\n').filter((z) => kyrillisch(z) || arabisch(z) || /^\s*(?:Tel|Phone|Mobile|Fax)/i.test(z) && en)].join('\n') : t;
  for (const m of tel.matchAll(TELEFON)) if ((m[1].match(/\d/g) || []).length >= 9) dazu(m[1], 'TELEFON');
  // Name ohne Kennzeichen direkt über einer erkannten Anschrift
  if (von === 'auto') { const z = t.split('\n').map((x) => x.trim()), adr = [...aus].filter((x) => x[1] === 'ADRESSE').map((x) => x[0]);
    z.forEach((x, i) => { if (i + 1 < z.length && adr.some((a) => z[i + 1].startsWith(a)) && (new RegExp(`^${PERS}$`, 'u').test(x) && / /.test(x) || new RegExp(`^${G}(?:[ ]+${G}){1,2}$`, 'u').test(x))) dazu(x, 'NAME'); }); }
  // Teile der Namen auch allein („Соколова“, „Mrs Sampleton“ → „Sampleton“); im Russischen in jeder Beugung
  for (const [w, art] of [...aus]) if (art === 'NAME') namensFormen(t, w).forEach((f) => dazu(f, 'NAME'));
  return [...aus].map(([wert, art]) => ({ wert, art })).sort((a, b) => b.wert.length - a.wert.length);
}
