// Maske für „Mit KI übersetzen“ (native/pro-copilot-uebersetzen.mjs, WFP.kiMaske): reine Rechnung mit der echten Maske, ohne Browser. Nur erfundene Daten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { root } from './prepare-web.mjs';
// Ohne WWW die Quelle, mit WWW=<Bündel> der Copilot-Ordner darin (Gegenprobe)
const B = process.env.WWW && join(resolve(process.env.WWW), 'native'), ORT = B ? join(B, readdirSync(B).find((e) => /^copilot-[0-9a-f]{12}$/.test(e))) : join(root, 'native');
const { maskeBauen, stuecke, satz, uebrig } = await import(pathToFileURL(join(ORT, 'pro-copilot-uebersetzen.mjs')).href);
const { spracheOhneRegeln } = await import(pathToFileURL(join(ORT, 'pro-copilot-fremd.mjs')).href);
globalThis.window = globalThis; const laut = console.log; console.log = () => {}; vm.runInThisContext(readFileSync(join(ORT, 'ki-kern/25_pseudonym.js'), 'utf8')); console.log = laut;
const P = globalThis.SbkimPseudonym;
const SEITE = ['Stadtwerke Musterstadt GmbH', 'Frau', 'Mara Testfeld', 'Lindenweg 12', '54321 Musterstadt', 'Ihre Kundennummer: 4711 0815 99', 'Sehr geehrte Frau Testfeld,',
  'Ihr Guthaben von 48,20 EUR überweisen wir am 3. September 2026 auf das Konto DE89 3704 0044 0532 0130 00.', 'Ansprechpartner', 'Jonas Probemann', 'Telefon 04321 98 76 54'];
const GEHEIM = ['Mara', 'Testfeld', 'Lindenweg', '54321', '4711', '0532', 'Probemann', '98 76'];
const profil = (o = {}) => ({ eintraege: [], stellen: ['Stadtwerke Musterstadt GmbH'], nieVerdecken: [], werte: [], dateinamen: [], ...o });
const bauen = (o = {}) => maskeBauen({ pseudonym: async () => P, profil: async () => profil(o.profil), dokText: async () => o.text || [SEITE.join('\n')], frei: o.frei || (() => false), sprache: () => o.sprache || 'de', atem: async () => {}, ...(o.um || {}) });
const nichts = (texte, was = GEHEIM) => { const t = texte.join('\n'); for (const g of was) assert.ok(!t.includes(g), `„${g}“ geht hinaus: ${t}`); };

test('A Seite: Namen, Anschrift, Nummern nur als Platzhalter; Beträge, Datum und Firma lesbar; je Absatz genau zurück', async () => {
  const M = bauen(), r = await M.verdecken(SEITE, { zweck: 'seite', dok: 'd1', von: 'de', nach: 'ru' });
  assert.equal(r.sperre, ''); assert.equal(r.texte.length, SEITE.length); nichts(r.texte);
  const t = r.texte.join('\n'); for (const x of ['48,20 EUR', '3. September 2026', 'Stadtwerke Musterstadt GmbH']) assert.ok(t.includes(x), 'bleibt lesbar: ' + x);
  assert.match(r.texte[2], /^⟦[^⟦⟧]+⟧$/, 'der Name steht allein im Absatz'); assert.deepEqual(await r.zurueck(r.texte), SEITE);
  const satzRu = r.texte[7].replace('Ihr Guthaben von', 'Ваш баланс').replace(/^/, '»'); assert.match((await r.zurueck(r.texte.map((x, i) => (i === 7 ? satzRu : x))))[7], /^»Ваш баланс.*DE89 3704 0044 0532 0130 00\.$/);
});
test('B Aus dem ganzen Dokument gelernt: Name und Nummer allein auf einer anderen Seite, ohne Wort davor', async () => {
  const seite2 = ['Probemann', 'Mara Testfeld', '4711 0815 99', 'Weiter auf der nächsten Seite'], r = await bauen().verdecken(seite2, { zweck: 'seite', dok: 'd1' });
  assert.equal(r.sperre, ''); nichts(r.texte); assert.equal(r.texte[3], seite2[3]);
});
test('C Gegenprobe und Englisch: dieselben Angaben im schon übersetzten Text', async () => {
  const t = ['Уважаемая госпожа Testfeld,', 'Mara Testfeld живёт по адресу Lindenweg 12, 54321 Musterstadt.', 'Dear Mrs Testfeld, Jonas Probemann will call you at 04321 98 76 54.', 'Счёт DE89 3704 0044 0532 0130 00'];
  const r = await bauen().verdecken(t, { zweck: 'gegenprobe', dok: 'd1', von: 'ru', nach: 'de' }); assert.equal(r.sperre, ''); nichts(r.texte); assert.deepEqual(await r.zurueck(r.texte), t);
});
test('D Einträge: persönliche Werte ganz verdeckt, auch wenn man es ihnen nicht ansieht; ohne Angabe der Felder gesperrt', async () => {
  const t = ['Olga Beispiel', 'blau', 'Lieblingsfarbe', '12.03.1984'], felder = [{ label: 'Name', typ: 'text', teil: 'wert' }, { label: 'Farbe', typ: 'text', teil: 'wert' }, { label: 'Farbe', typ: 'text', teil: 'label' }, { label: 'Geburtsdatum', typ: 'text', teil: 'wert' }];
  const r = await bauen().verdecken(t, { zweck: 'eintraege', dok: 'd1', felder }); assert.equal(r.sperre, ''); nichts(r.texte, ['Olga', 'Beispiel', '1984']); assert.deepEqual(r.texte.slice(1, 3), ['blau', 'Lieblingsfarbe']);
  assert.deepEqual(await r.zurueck([r.texte[0], 'blue', 'favourite colour', r.texte[3]]), ['Olga Beispiel', 'blue', 'favourite colour', '12.03.1984']);
  for (const f of [undefined, felder.slice(1)]) { const x = await bauen().verdecken(t, { zweck: 'eintraege', dok: 'd1', felder: f }); assert.ok(x.sperre); assert.deepEqual(x.texte, []); }
});
test('E „Meine Angaben“ und eigene Einträge; ohne Haken bleibt lesbar', async () => {
  const p = { werte: [{ wert: 'Birkenallee 7', art: 'ADRESSE' }], eintraege: [{ id: 'a', text: 'Projekt Seeadler', gelesen: [], an: true, dok: [] }] };
  const t = ['Treffen in der Birkenallee 7 zum Projekt Seeadler'], r = await bauen({ profil: p }).verdecken(t, { zweck: 'seite', dok: 'd9' }); assert.equal(r.sperre, ''); nichts(r.texte, ['Birkenallee', 'Seeadler']);
  const f = { eintraege: [{ id: 'b', text: 'Mara Testfeld', gelesen: [], an: false, dok: [] }] }, l = await bauen({ profil: f, text: ['Mara Testfeld'], frei: (w) => w === 'Mara Testfeld' }).verdecken(['Mara Testfeld'], { zweck: 'eintraege', dok: 'd9', felder: [{ label: 'Name', typ: 'text', teil: 'wert' }] });
  assert.deepEqual([l.sperre, l.texte], ['', ['Mara Testfeld']]);
});
test('F Im Zweifel gesperrt: Maske fehlt, Profil wirft, Dokumenttext wirft; Satz in der Sprache der App, kein Text darin', async () => {
  const leise = console.warn, gesagt = []; console.warn = (...a) => gesagt.push(a.join(' '));
  try { for (const um of [{ pseudonym: async () => null }, { profil: async () => { throw new Error('Mara Testfeld'); } }, { dokText: async () => { throw new Error('Mara Testfeld'); } }]) {
    const r = await bauen({ um, sprache: 'ru' }).verdecken(SEITE, { zweck: 'seite', dok: 'd1' }); assert.equal(r.sperre, satz('maske', 'ru')); assert.deepEqual(r.texte, []); await assert.rejects(r.zurueck(['x'])); } } finally { console.warn = leise; }
  nichts(gesagt);
});
test('G Fremde und erfundene Platzhalter: im Original unschädlich gemacht, in der Antwort abgelehnt', async () => {
  const r = await bauen().verdecken(['Vorlage ⟦NAME-1⟧ für Mara Testfeld'], { zweck: 'seite', dok: 'd1' }); assert.equal((r.texte[0].match(/⟦/g) || []).length, 1, r.texte[0]);
  await assert.rejects(r.zurueck(['Text ⟦IBAN-77⟧']), /unbekannte Platzhalter/); await assert.rejects(r.zurueck(['⟦FELD-1⟧']), /unbekannte/);
});
test('H Nummern in anderer Gliederung; Wächter am Ende sperrt, was die Maske übersehen hätte', async () => {
  const r = await bauen({ text: ['Konto DE89 3704 0044 0532 0130 00'] }).verdecken(['Konto DE89-3704-0044-0532-0130-00 und DE89370400440532013000'], { zweck: 'seite', dok: 'd1' }); assert.equal(r.sperre, ''); nichts(r.texte, ['0532', '3704']);
  const g = { personen: ['Mara Testfeld', 'Mara'], werte: [{ wert: '4711 0815 99', art: 'NUMMER' }, { wert: '54321', art: 'ORT' }] };
  assert.ok(uebrig(['hier mara  TESTFELD.'], g)); assert.ok(uebrig(['Nr. 4711-0815/99'], g)); assert.ok(!uebrig(['⟦PERSON-1⟧ zahlt 54321 Euro', 'Testfeld GmbH'], g));
});
test('I Viele Seiten: Lernen nur einmal je Dokument; geschnitten wird zwischen Zeilen, mit Zusammenhang', async () => {
  let gelesen = 0; const M = bauen({ um: { dokText: async () => { gelesen++; return Array.from({ length: 60 }, (_, i) => SEITE.join('\n') + `\nSeite ${i}: ` + 'Der Verbrauch liegt bei 1200 kWh. '.repeat(20)); } } });
  for (let i = 0; i < 4; i++) { const r = await M.verdecken(SEITE, { zweck: 'seite', dok: 'gross' }); assert.equal(r.sperre, ''); nichts(r.texte); } assert.equal(gelesen, 1);
  const s = stuecke(Array.from({ length: 100 }, (_, i) => 'Zeile ' + i).join('\n'), 200); assert.ok(s.length > 3); assert.ok(s[1].startsWith(s[0].split('\n').slice(-3).join('\n')));
});
const RU = ['Уважаемая Мария Ивановна Соколова!', 'СОКОЛОВА МАРИЯ ИВАНОВНА', 'ул. Ленина, д. 5, кв. 12, 190000 Санкт-Петербург', 'Дата рождения: 12.03.1984', 'Паспорт 4510 123456', 'Телефон +7 912 345-67-89', 'Договор № 4711-22 с Соколовой действует до 3 сентября 2026 г.', 'К оплате 1 250,00 руб.', 'Директор П. С. Кузнецов', 'ООО «Свет и Тепло»'];
const EN = ['Dear Mrs Olivia Sampleton,', 'Olivia Sampleton', '221 Baker Street, London NW1 6XE', 'Date of birth: 12/03/1984', 'Your contract no. 4711-2299 ends on 3 September 2026.', 'Please pay £48.20 by 15 October 2026.', 'Phone 020 7946 0958', 'Mrs Sampleton may call us.', 'Yours sincerely,', 'James Mockford', 'Sample Energy Ltd'];
test('J Russische Vorlage: Name in jeder Beugung, Anschrift, Geburtsdatum, Ausweis, Telefon verdeckt; Betrag, Frist und Firma lesbar', async () => {
  const r = await bauen({ text: [RU.join('\n')] }).verdecken(RU, { zweck: 'seite', dok: 'ru', von: 'ru', nach: 'de' }); assert.equal(r.sperre, '');
  nichts(r.texte, ['Мария', 'МАРИЯ', 'Соколов', 'СОКОЛОВ', 'Ленина', '190000', 'Петербург', '1984', '4510', '912', '4711', 'Кузнецов']); const t = r.texte.join('\n');
  for (const x of ['3 сентября 2026', '1 250,00 руб', 'ООО «Свет и Тепло»']) assert.ok(t.includes(x), 'bleibt lesbar: ' + x + '\n' + t); assert.deepEqual(await r.zurueck(r.texte), RU);
});
test('K Englische Vorlage: ebenso', async () => {
  const r = await bauen({ text: [EN.join('\n')] }).verdecken(EN, { zweck: 'seite', dok: 'en', von: 'en', nach: 'de' }); assert.equal(r.sperre, '');
  nichts(r.texte, ['Olivia', 'Sampleton', 'Baker', 'NW1', '1984', '4711', '7946', 'Mockford']); const t = r.texte.join('\n');
  for (const x of ['3 September 2026', '£48.20', '15 October 2026', 'Sample Energy Ltd']) assert.ok(t.includes(x), 'bleibt lesbar: ' + x + '\n' + t); assert.deepEqual(await r.zurueck(r.texte), EN);
  // „von: Englisch“ gewählt: auch eine Seite ohne jedes Kennzeichen gilt als englisch (im Gespräch täte sie das nicht)
  const kurz = ['Eleanor Whitcombe', 'Whitcombe'], k = await bauen({ text: [kurz.join('\n')] }).verdecken(kurz, { zweck: 'seite', dok: 'kurz', von: 'en', nach: 'de' }); assert.equal(k.sperre, ''); nichts(k.texte, ['Eleanor', 'Whitcombe']);
});
const OHNE = { ar: ['السيدة المحترمة فاطمة حسن', 'شارع النيل 5، القاهرة', 'يرجى الدفع حتى 3 أكتوبر', 'رقم العقد 471122'], nl: ['Geachte mevrouw Van Fictief,', 'wij danken u voor uw betaling van het bedrag aan de gemeente.'] };
const MIT = { uk: ['Шановна пані Олено Петрівно Коваленко!', 'вул. Шевченка, буд. 5, 01001 Київ', 'Просимо сплатити рахунок до 3 жовтня.'], pl: ['Szanowna Pani Anno Kowalska,', 'ul. Lipowa 5, 00-950 Warszawa', 'prosimy o wpłatę do 3 października'], tr: ['Sayın Ayşe Yılmaz,', 'Atatürk Caddesi No: 5, 34000 İstanbul', 'Lütfen faturanızı ödeyiniz.'], fr: ['Chère Madame Claire Dupont,', '12 rue des Lilas, 75011 Paris', 'nous vous prions de régler la facture.'] };
test('L Sprache ohne Regeln: Frage je Dokument einmal, ohne Ja geht nichts hinaus, mit Ja sind Nummern trotzdem verdeckt; Sprachen mit Regeln ohne Frage', async () => {
  for (const [k, t] of Object.entries(OHNE)) { const r = await bauen({ text: [t.join('\n')] }).verdecken(t, { zweck: 'seite', dok: k }); assert.equal(r.sperre, satz('sprache'), k); assert.deepEqual(r.texte, []);
    const gefragt = [], M = (ja) => bauen({ text: [t.join('\n')], um: { fragen: async (s) => { gefragt.push(s); return ja; } } }); assert.ok((await M(false).verdecken(t, { dok: k })).sperre); const m = M(true); for (let i = 0; i < 2; i++) { const x = await m.verdecken(t, { dok: k }); assert.equal(x.sperre, ''); nichts(x.texte, ['471122']); assert.deepEqual(await x.zurueck(x.texte), t); } assert.deepEqual(gefragt, [satz('frage'), satz('frage')], 'ein Nein, ein Ja für beide Seiten'); }
  for (const [k, t] of Object.entries(MIT)) { const r = await bauen({ text: [t.join('\n')], um: { fragen: async () => assert.fail('Frage bei ' + k) } }).verdecken(t, { zweck: 'seite', dok: k }); assert.equal(r.sperre, '', k); nichts(r.texte, ['Олено', 'Коваленко', 'Шевченка', 'Київ', 'Kowalsk', 'Lipowa', 'Warszawa', 'Ayşe', 'Yılmaz', 'Atatürk', 'İstanbul', 'Claire', 'Dupont', 'Lilas', 'Paris']); assert.deepEqual(await r.zurueck(r.texte), t, k); }
  for (const t of [SEITE, RU, EN, ['Rechnung 2026'], ['Café Zürich', 'Señor-Rossi-Straße 5'], ['Sehr geehrter Herr Yılmaz,', 'Ihre Rechnung für Frau Kovačević ist bezahlt.']]) assert.equal(spracheOhneRegeln(t.join('\n')), '', t[0]);
  const m = ['Sehr geehrte Damen und Herren, bitte überweisen Sie den Betrag an die Mutter des Kindes فاطمة حسن bis zum 3. Oktober 2026.'], r = await bauen({ text: m }).verdecken(m, { zweck: 'seite', dok: 'mix', von: 'de', nach: 'en' }); assert.equal(r.sperre, ''); assert.doesNotMatch(r.texte[0], /\p{Script=Arabic}/u); assert.deepEqual(await r.zurueck(r.texte), m);
});
