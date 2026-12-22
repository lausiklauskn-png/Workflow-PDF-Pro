// Maske · russische und englische Vorlagen (WPP-B3, 22.12.2026). Der gepinnte Maskenkern kennt nur deutsche Briefe; „Мария Ивановна Соколова“ oder
// „221 Baker Street“ gingen sonst lesbar hinaus. Reine Rechnung: findet Stellen, verdeckt selbst nichts. Lieber eine Stelle zu viel als eine zu wenig.
// Grenze: Ein Name ohne jedes Kennzeichen (keine Anrede, kein Vatersname, keine Beschriftung, keine Grußformel) wird nicht erkannt.
const G = '[А-ЯЁ][а-яё]+(?:-[А-ЯЁ][а-яё]+)?', INI = '[А-ЯЁ]\\.[ ]?(?:[А-ЯЁ]\\.)?', V = '(?<![\\p{L}\\p{N}])', N = '(?![\\p{L}\\p{N}])', D = '(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})';
const VATER = '[А-ЯЁ][а-яё]*(?:ович|евич|ьич|овн|евн|ичн|иничн)[а-яё]{0,3}';
const RU_MONAT = '(?:январ|феврал|март|апрел|ма|июн|июл|август|сентябр|октябр|ноябр|декабр)[а-яё]{1,2}';
const RU = [
  ['NAME', new RegExp(`${V}((?:[А-ЯЁ]{2,}[ ]+){0,2}[А-ЯЁ]+(?:ОВИЧ|ЕВИЧ|ЬИЧ|ОВН|ЕВН|ИЧН)[А-ЯЁ]{0,3}(?:[ ]+[А-ЯЁ]{2,})?)${N}`, 'gu')],
  ['NAME', new RegExp(`${V}((?:${G}[ ]+){0,2}${VATER}(?:[ ]+${G})?)${N}`, 'gu')],
  ['NAME', new RegExp(`${V}(?:Уважаем[а-яё]+|[Гг]осподин[а-яё]{0,2}|[Гг]оспож[а-яё]{1,2}|[Гг]-(?:н|на|ну|жа|жи|же)|[Гг]ражданин[а-яё]{0,2}|[Гг]ражданк[а-яё]{1,2}|гр\\.)[ ]+(?:[Гг]оспод[а-яё]+[ ]+|[Гг]оспож[а-яё]+[ ]+)?((?:${INI}[ ]?)?${G}(?:[ ]+${G}){0,2})`, 'gu')],
  ['NAME', new RegExp(`${V}(${G}[ ]+${INI}(?![ ]?[А-ЯЁ])|${INI}[ ]?${G})`, 'gu')],
  ['NAME', new RegExp(`${V}(?:Ф\\.?И\\.?О\\.?|Имя|Фамилия|Отчество|Получатель|Плательщик|Заявитель|Владелец|Пациент(?:ка)?|Страхователь|Арендатор|Арендодатель|Ребёнок|Супруг(?:а)?)(?:[ ]*\\([^)\\n]{0,40}\\))?[ ]*[:\\n][ \\n]*(${G}(?:[ ]+${G}){0,2})`, 'gu')],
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
  ['NAME', new RegExp(`(?:[Ss]incerely|[Ff]aithfully|[Rr]egards|[Bb]est[ ]wishes|[Tt]ruly)[ ]*,?[ ]*\\n\\s*(${PERS})`, 'gu')],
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

const kyrillisch = (t) => /[А-Яа-яЁё]/.test(t);
/** Wortformen eines russischen Namensworts, die im Text wirklich vorkommen („Соколовой“, „Соколову“): sein Stamm, großgeschrieben. */
function formen(text, wort) {
  const stamm = wort.replace(/[аеёиоуыэюяйь]{1,2}$/u, ''); if (stamm.length < 3) return [];
  return [...new Set([...text.matchAll(new RegExp(`${V}${stamm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[а-яё]{0,3}${N}`, 'gu'))].map((m) => m[0]))];
}
/** → [{ wert, art }] für Texte aus dem Russischen und Englischen; deutsche Texte bekommen nichts dazu. */
export function fremdeFunde(text, von = '') {
  const t = String(text), regeln = [...(kyrillisch(t) ? RU : []), ...(von === 'en' ? EN : [])], aus = new Map(); if (!regeln.length) return [];
  const dazu = (w, art) => { const x = w.replace(/\s+/g, ' ').trim().replace(/[,.;:]+$/, ''); if (x.length >= 3 && !(art === 'NAME' && FIRMA.test(x))) aus.set(x, art); };
  for (const [art, re] of regeln) for (const m of t.matchAll(re)) { if (art === 'NUMMER' && (m[1].match(/\d/g) || []).length < 4) continue; for (const z of m[1].split('\n')) dazu(z, art); }
  for (const m of t.matchAll(TELEFON)) if ((m[1].match(/\d/g) || []).length >= 9) dazu(m[1], 'TELEFON');
  // Teile der Namen auch allein („Соколова“, „Mrs Sampleton“ → „Sampleton“); im Russischen in jeder Beugung
  for (const [w, art] of [...aus]) if (art === 'NAME') for (const x of w.split(/[ .]+/)) { if (x.length < 4) continue; if (kyrillisch(x)) formen(t, x).forEach((f) => dazu(f, 'NAME')); else dazu(x, 'NAME'); }
  return [...aus].map(([wert, art]) => ({ wert, art })).sort((a, b) => b.wert.length - a.wert.length);
}
