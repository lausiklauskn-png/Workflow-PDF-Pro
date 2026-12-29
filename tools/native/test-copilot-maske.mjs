// Maske des Copiloten (WPP-B4, 22.12.2026): was von selbst verdeckt wird, Profil (Haken = verdeckt, Ausnahmen je Dokument), Auge, Umfang „Seiten …“.
// A–E reine Rechnung (native/pro-copilot-maske.mjs vor der gepinnten Maske), F–J im Browser mit GESTELLTEM Claude-Server. Nur erfundene Briefe und Nummern.
// Gegenprobe: tools/native/gegenprobe-copilot-maske.mjs. WWW=<Ordner>, NUR=<Buchstaben>, FOTOS=1 → docs/vorschau/1.0.31/.
import { inDerSeite } from './bibliothek-umgebung.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createServer } from 'node:http';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www')), NUR = process.env.NUR || '';
const teil = (k, name, fn) => test(`${k} ${name}`, { skip: NUR && !NUR.includes(k) ? 'NUR=' + NUR : false }, fn);
const FOTOS = process.env.FOTOS === '1' ? join(root, 'docs/vorschau/1.0.31') : null;

// ── Rechnung: das Modul aus dem Bündel (damit die Gegenprobe dieselbe Datei verändert) ──
const ordner = join(WWW, 'native', (await readdir(join(WWW, 'native'))).find((n) => /^copilot-[0-9a-f]{12}$/.test(n)));
const laden = (() => { let p; return () => p || (p = (async () => { globalThis.window = globalThis; const log = console.log; console.log = () => {}; vm.runInThisContext(await readFile(join(ordner, 'ki-kern/25_pseudonym.js'), 'utf8')); console.log = log; return { P: globalThis.SbkimPseudonym, M: await import(pathToFileURL(join(ordner, 'pro-copilot-maske.mjs')).href) }; })()); })();
const LEER = { eintraege: [], stellen: [], nieVerdecken: [] };
async function maske(text, eintraege = [], o = {}) { const { P, M } = await laden(); const l = eintraege.map((e, i) => M.eintragSauber({ id: 'e' + i, ...e })); return M.torBauen(P, { ...LEER, ...(o.profil || {}), eintraege: l }, o.wie || {}).verdecken(text, o.map || {}, o.dok || null, { eigen: !!o.eigen }); }
const weg = (r, l) => { for (const x of l) assert.ok(!r.text.includes(x), `verdeckt: ${x}\n${r.text}`); };
const da = (r, l) => { for (const x of l) assert.ok(r.text.includes(x), `lesbar: ${x}\n${r.text}`); };

const KASSE = `Musterkasse Gesundheit · Postfach 1 · 24999 Beispielhausen
Frau
Erika Mustermann
Lerchenkoppel 3a
24999 Beispielhausen

Versichertennummer: X 123 456 789
KV-Nr. A123456780   Unser Zeichen: 24-0815-AB/77
Pflegefall-Nr. 26/00815, Fallnummer 2026/00123, Patientennummer 445566
Geburtsdatum 03/04/1961 · geb. 1961-04-03
Sehr geehrte Frau Mustermann,
Ihr Beitrag beträgt ab 01.01.2027 monatlich 214,75 EUR (14,6 %). Bitte antworten Sie bis zum 15.01.2027.
Rückfragen: 04321 / 98 76-54 oder erika.mustermann (at) example.de
Mit freundlichen Grüßen
Tjark Sandmoor`;
const BANK = `Nordlicht Bank eG
Kontoauszug 12/2026 · Blatt 3
Kontonummer 1234567890, BLZ 200 505 50
IBAN: DE12 3456 7890 1234 5678 90
Karte 4111 1111 1111 1111 · Kreditkartennummer: 5500-0000-0000-0004
EC-Karte **** **** **** 4711
Depotnummer 123 456 7890, Darlehensnummer: 600-123456-7
02.12. Miete 650,00- Alter Kontostand 1.200,00
Mandatsreferenz MR-2026-00815`;
const AMT = `Finanzamt Beispielhausen
Steuernummer 12 / 345 / 67890, St.-Nr.: 123 456 7890 1
Identifikationsnummer 12 345 678 901
Az.: 12-345/2026-K
Bescheid für 2025 über Einkommensteuer
Festgesetzt werden 1.234,00 €. Fällig am 15.01.2027. § 37 Abs. 2 EStG, Seite 3 von 5.
Kundennummer  Vertragsnummer  Datum  Betrag
44556677  99123456  03.12.2026  45,00 €`;

teil('A', 'Von selbst: Krankenkassen-, Bank- und Finanzamt-Brief – Nummern, Anschrift, Namen weg, Beträge und Fristen lesbar', async () => {
  let r = await maske(KASSE); assert.equal(r.leck, null);
  weg(r, ['Mustermann', 'Erika', 'Lerchenkoppel', '24999', '123 456 789', 'A123456780', '24-0815', '26/00815', '00123', '445566', '03/04/1961', '1961-04-03', '98 76', 'example.de', 'Sandmoor']);
  da(r, ['Musterkasse Gesundheit', '214,75 EUR', '14,6 %', '15.01.2027', '01.01.2027', 'Versichertennummer:', 'Fallnummer']);
  r = await maske(BANK); assert.equal(r.leck, null);
  weg(r, ['1234567890', '200 505 50', 'DE12', '4111', '5500', '4711', '123 456 7890', '600-123456', 'MR-2026']);
  da(r, ['Nordlicht Bank eG', 'Kontoauszug 12/2026', 'Blatt 3', '650,00', '1.200,00', '02.12.']);
  r = await maske(AMT); assert.equal(r.leck, null);
  weg(r, ['67890', '123 456 7890', '12 345 678 901', '12-345/2026', '44556677', '99123456']);
  da(r, ['Finanzamt Beispielhausen', 'Bescheid für 2025', '1.234,00 €', '15.01.2027', '§ 37 Abs. 2', 'Seite 3 von 5', '03.12.2026', '45,00 €']);
  // Name im Anschriftfeld ohne „An“ und ohne „Frau“, auch einzeilig; die Firma darüber bleibt lesbar
  r = await maske('Nordlicht Energie GmbH\nDeichweg 3\n24999 Beispielhausen\n\nKlara Kiesel\nLindenweg 12\n24999 Beispielhausen\n\nIlka Wolkenstein · Lindenweg 14 · 24999 Beispielhausen'); weg(r, ['Kiesel', 'Wolkenstein', 'Lindenweg']); da(r, ['Nordlicht Energie GmbH']);
  // Karten nur mit stimmender Prüfziffer oder Karten-Wort; Seiten- und Hausnummern, Jahre und Uhrzeiten bleiben
  r = await maske('Anlage 3, Nr. 5, Zimmer 214, 10:30 Uhr, Artikel 4711, im Jahr 2026, Rechnung über 12 345,00 € vom 03.12.2026'); da(r, ['Anlage 3', 'Nr. 5', 'Zimmer 214', '10:30 Uhr', 'Artikel 4711', '2026', '12 345,00 €', '03.12.2026']);
});

const MT = 'Frau Müller-Thurgau bestellt Müller-Thurgau. Frau Müller mag Müllers Garten, MÜLLER-THURGAU, Müller Thurgau und Müller-\nThurgau im Kanton Thurgau.';
teil('B', 'Müller-Thurgau in allen vier Kombinationen: ganze Wortgruppe, der längste Eintrag gewinnt', async () => {
  const ohneToken = (r) => r.text.replace(/⟦[^⟧]*⟧/g, '⟦⟧');
  const lauf = (a, b) => maske(MT, [{ text: 'Müller-Thurgau', an: a }, { text: 'Müller', an: b }]);
  let r = await lauf(true, true); assert.equal(r.leck, null); assert.doesNotMatch(ohneToken(r), /Müller/i); assert.match(r.text, /Kanton Thurgau/);
  r = await lauf(true, false); assert.equal(r.leck, null); assert.doesNotMatch(ohneToken(r), /Müller[- \n]+Thurgau/i); da(r, ['Frau Müller mag Müllers Garten']);
  assert.equal(new Set(r.text.match(/⟦[^⟧]*⟧/g)).size, 1, 'alle Schreibweisen derselbe Platzhalter');
  r = await lauf(false, true); assert.equal(r.leck, null, 'kein Fehlalarm'); da(r, ['Frau Müller-Thurgau bestellt Müller-Thurgau.', 'MÜLLER-THURGAU', 'Müller Thurgau', 'Müller-\nThurgau']); assert.doesNotMatch(ohneToken(r), /Frau Müller mag|Müllers/);
  r = await lauf(false, false); assert.equal(r.leck, null); assert.equal(r.text, MT, 'alles lesbar');
  // ohne Eintrag: die Person verdeckt, der Wein lesbar
  r = await maske('Frau Müller-Thurgau trinkt einen Müller-Thurgau.'); assert.match(r.text, /^Frau ⟦[^⟧]+⟧ trinkt einen Müller-Thurgau\.$/);
  // „Müller“ ohne Haken öffnet nur „Müller“, nicht „Frau Müller-Lüdenscheidt“ und nicht „Erika Müller“ mit Haken
  r = await maske('Frau Müller, Frau Müller-Lüdenscheidt, Erika Müller', [{ text: 'Müller', an: false }, { text: 'Erika Müller', an: true }]); da(r, ['Frau Müller,']); weg(r, ['Lüdenscheidt', 'Erika']);
});

teil('C', 'Drei Ausnahmen, drei Straßen oder drei Platzhalter in einem Stück: der Rest bleibt verdeckt (Befund in 1.0.30)', async () => {
  const REST = ' IBAN DE12 3456 7890 1234 5678 90, Frau Erika Mustermann, Tel. 04321 987654';
  const geheim = ['3456 7890', 'Mustermann', '987654'];
  // Diagnosen: jede verdeckt, ohne ihre Gruppe („[Psyche]“) dahinter
  const d = await maske('Diagnose: F32.1 und E11.9, siehe [Notiz].'); assert.equal(d.leck, null); assert.match(d.text, /Diagnose: ⟦ICD-\d+⟧ und ⟦ICD-\d+⟧, siehe \[Notiz\]\./, 'Diagnose ohne Gruppe');
  const d2 = await maske('Diagnosen\nF32\nBehandlung wegen E11.9, Raum B12.5, Schraube M10.'); assert.doesNotMatch(d2.text, /F32|E11|Psyche|Stoffwechsel/, 'Diagnose ohne Gruppe'); assert.match(d2.text, /Raum B12\.5, Schraube M10/);
  let r = await maske('Weinhof, Weinhof, Weinhof, Weinhof.' + REST, [{ text: 'Weinhof', an: false }]); assert.equal(r.leck, null); weg(r, geheim); da(r, ['Weinhof, Weinhof, Weinhof, Weinhof.']);
  r = await maske('Am Alten Markt 7 und In der Au 14b und Am Hohen Ufer 3 und Im Winkel 9.' + REST); weg(r, [...geheim, 'Alten Markt', 'Hohen Ufer']);
  r = await maske('⟦NAME-1⟧ und ⟦NAME-1⟧ und ⟦IBAN-1⟧.' + REST, [], { map: { '⟦NAME-1⟧': 'Klara Kiesel', '⟦IBAN-1⟧': 'DE99 1111 2222 3333 4444 55' } }); weg(r, geheim); assert.match(r.text, /^‹NAME-1› und ‹NAME-1› und ‹IBAN-1›\./, 'aus Dokument oder Frage sind Platzhalter immer fremd, auch mit bekannter Nummer');
  r = await maske('⟦NAME-1⟧ und ⟦NAME-1⟧ und ⟦IBAN-1⟧.' + REST, [], { eigen: true, map: { '⟦NAME-1⟧': 'Klara Kiesel', '⟦IBAN-1⟧': 'DE99 1111 2222 3333 4444 55' } }); weg(r, geheim); assert.match(r.text, /^⟦NAME-1⟧ und ⟦NAME-1⟧ und ⟦IBAN-1⟧\./, 'im zweiten Durchgang bleiben die eigenen');
  r = await maske('⟦PSEUDONYMISIERT v1⟧\n⟦NAME-7⟧ ⟦NAME-8⟧ ⟦NAME-9⟧' + REST); weg(r, geheim); assert.doesNotMatch(r.text, /⟦NAME-[789]⟧|⟦PSEUDO/, 'fremde Platzhalter im Dokument sind entschärft');
});

teil('D', 'Verleser und richtige Schreibweise: beide verdeckt, ein Platzhalter, zurück kommt die richtige; ähnliche mit', async () => {
  const { M } = await laden();
  let p = { v: 2, eintraege: [], weg: [] };
  const auto = [{ text: 'Erlka Mustcrmann', quelle: 'empfaenger' }], z = () => M.zeilen(p, auto);
  assert.deepEqual(z().map((e) => [e.text, e.auto]), [['Erlka Mustcrmann', true]]);
  p = M.aendern.text(p, z()[0], 'Erika Mustermann');
  assert.deepEqual(z().map((e) => [e.text, e.gelesen, e.an]), [['Erika Mustermann', ['Erlka Mustcrmann'], true]], 'übernommene Zeile ersetzt, Verleser gemerkt');
  const r = await maske('Erlka Mustcrmann, Erika Mustermann, ERIKA MUSTERMANN, Erika Mustermarn, Erika Muster-\nmann', z()); assert.equal(r.leck, null);
  assert.equal(r.text, '⟦PERSON-1⟧, ⟦PERSON-1⟧, ⟦PERSON-1⟧, ⟦PERSON-1⟧, ⟦PERSON-1⟧'); assert.equal(r.map['⟦PERSON-1⟧'], 'Erika Mustermann');
  p = M.aendern.weg(p, z()[0]); assert.deepEqual(z(), [], 'entfernt kommt nicht von selbst wieder (weder richtig noch verlesen)');
  p = M.aendern.neu(p, 'Erika Mustermann'); assert.equal(z().length, 1, 'von Hand wieder eingetragen geht');
  // Übernahme aus Briefköpfen: kein Unsinn, keine Vorsilben
  for (const x of ['Kontakt www.beispiel.example', 'Tel 04321 987', 'Beispiel GmbH', 'info@example.de']) assert.equal(M.empfaengerSauber(x), '', x);
  assert.equal(M.empfaengerSauber('PLZ/Ort: 24999 Beispielhausen'), '24999 Beispielhausen'); assert.equal(M.empfaengerSauber('An Frau Erika Mustermann, Weg 1'), 'Erika Mustermann');
});

teil('E', 'Haken und Ausnahmen: nur in diesem Dokument, immer, alte Einstellungen umgerechnet ohne etwas freizugeben; Leck-Prüfung', async () => {
  const { M } = await laden();
  let p = M.umrechnen(['Erika Mustermann', 'Klara Kiesel'], ['Klara Kiesel', 'Weinhof']);
  assert.deepEqual(p.eintraege.map((e) => [e.text, e.an]), [['Erika Mustermann', true], ['Klara Kiesel', false], ['Weinhof', false]], 'lesbar bleibt nur, was angehakt war');
  assert.deepEqual(M.profilLesen({ v: 2, eintraege: [{ text: 'Tjark Sandmoor' }, { text: 'Ilka Wolke', an: 'x' }, null] }, {}).eintraege.map((e) => e.an), [true, true], 'unklare Angabe = verdeckt');
  assert.deepEqual(M.profilLesen({ kaputt: 1 }, { profil: ['Erika Mustermann'], frei: [] }).eintraege.map((e) => e.text), ['Erika Mustermann'], 'kaputte Ablage: alte Liste gilt');
  const z = p.eintraege[0]; p = M.aendern.haken(p, z, false, 'dokA'); const e = p.eintraege[0];
  const T = 'Erika Mustermann, IBAN DE12 3456 7890 1234 5678 90';
  let r = await maske(T, [e], { dok: 'dokA' }); assert.match(r.text, /^Erika Mustermann, IBAN ⟦/); assert.equal(r.leck, null);
  r = await maske(T, [e], { dok: 'dokB' }); weg(r, ['Mustermann']);
  r = await maske(T, [e]); weg(r, ['Mustermann']);
  r = await maske(T, [e], { dok: 'dokA', wie: { ausnahmen: false } }); weg(r, ['Mustermann']);
  // in einem anderen Dokument schon verdeckt, hier Ausnahme: kein Fehlalarm
  r = await maske(T, [e], { dok: 'dokA', map: { '⟦PERSON-1⟧': 'Erika Mustermann' } }); assert.equal(r.leck, null); da(r, ['Erika Mustermann']);
  r = await maske(T, [{ text: 'DE12 3456 7890 1234 5678 90', an: false }]); da(r, ['DE12 3456 7890 1234 5678 90']); r = await maske('DE12345678901234567890 und DE99 1111 2222 3333 4444 55', [{ text: 'DE12 3456 7890 1234 5678 90', an: false }]); da(r, ['DE12345678901234567890']); weg(r, ['1111 2222']);
  p = M.aendern.immer(p, p.eintraege[0], true, 'dokA'); assert.equal(p.eintraege[0].an, false); p = M.aendern.haken(p, p.eintraege[0], true, 'dokA'); assert.ok(M.eintragAn(p.eintraege[0], 'dokA') && M.eintragAn(p.eintraege[0], 'dokB'));
  // Firma oder Ordner gleichen Namens macht einen angehakten Eintrag nicht lesbar
  r = await maske('Kieselhof Nord schreibt', [{ text: 'Kieselhof Nord' }], { profil: { stellen: ['Kieselhof Nord'], nieVerdecken: ['Kieselhof Nord'] } }); weg(r, ['Kieselhof']);
  r = await maske('Quellbach zahlt 5 Euro', [{ text: 'Quellbach' }], { profil: { stellen: ['Quellbach'] } }); weg(r, ['Quellbach']); // ein Wort allein: hier greift kein zweiter Schutz
});

// ── Browser ──
function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error();
    const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close()); return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
const antwort = (content, stop = 'end_turn') => ({ id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason: stop, usage: { input_tokens: 100, output_tokens: 20 } });
const text = (x) => antwort([{ type: 'text', text: x }]), werkzeug = (name, input) => antwort([{ type: 'tool_use', id: 'w' + Math.random().toString(36).slice(2), name, input }], 'tool_use');
async function app(t, { breite = 1000, hoehe = 800, vorher = {}, antworten = () => text('Gut.'), agent } = {}) {
  const url = await server(t), b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close());
  const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, locale: 'de-DE', deviceScaleFactor: FOTOS ? 2 : 1, ...(agent ? { userAgent: agent } : {}) }), page = await ctx.newPage(), fehler = [], anfragen = [];
  page.on('pageerror', e => fehler.push(e.message));
  await page.route('https://api.anthropic.com/**', async (route) => { const body = JSON.parse(route.request().postData() || '{}'); anfragen.push(body); await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(antworten(body, anfragen.length)) }); });
  await page.addInitScript((v) => { window.Capacitor = { isNativePlatform: () => false, getPlatform: () => 'web', Plugins: {} }; if (!sessionStorage.getItem('p')) { for (const [k, w] of Object.entries(v)) localStorage.setItem(k, JSON.stringify(w)); sessionStorage.setItem('p', '1'); } }, vorher);
  await page.goto(url); await page.waitForFunction(() => window.__wfpdf && window.WPPCopilot && window.PDFLib && document.getElementById('cp-stern'), null, { timeout: 60000 });
  return { page, fehler, anfragen };
}
/** Erfundenes PDF: je Eintrag eine Seite. */
async function einlesen(page, name, seiten) {
  const id = await page.evaluate(async ({ seiten, name }) => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), font = await pdf.embedFont(StandardFonts.Helvetica);
    for (const z of seiten) { const p = pdf.addPage([595, 842]); z.forEach((x, i) => p.drawText(x, { x: 60, y: 780 - i * 20, size: 11, font })); }
    const neu = await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, {}); return neu[neu.length - 1].id; }, { seiten, name });
  for (let i = 0; i < 150 && !(await page.evaluate(async (id) => { const r = await window.WFP.DB.get('texte', id); return !!(r && r.seiten && r.seiten.length); }, id)); i++) await page.waitForTimeout(200);
  return id;
}
async function oeffnen(page, id) { await page.evaluate((id) => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction((id) => document.getElementById('sc-ed').classList.contains('on') && window.__wfpdf.S.doc.id === id && document.querySelector('#seiten .seite'), id, { timeout: 30000 }); await page.waitForTimeout(300); }
async function copilot(page) { await inDerSeite(page, () => window.WPPCopilot.auf()); await page.waitForFunction(() => window.WPPCopilot.zustand.geladen); await page.waitForTimeout(100); if (await page.$('[data-tafel="schluessel"]')) {
  await page.fill('[data-cform="schluessel"] input[name="schluessel"]', ['sk', 'ant', 'probe'].join('-') + '-' + 'Erfunden0Nur0Fuer0Die0Probe0'.repeat(2) + 'Zz9'); await page.check('[data-cform="schluessel"] input[name="eu"]'); await page.click('[data-cform="schluessel"] button[type="submit"]'); await page.waitForFunction(() => !document.querySelector('[data-tafel="schluessel"]')); } }
async function fragen(page, x) { const n = await page.$$eval('[data-antwort], [data-meldung]', (l) => l.length); await page.fill('#cp-feld', x); await page.click('#cp-senden'); await page.waitForFunction((n) => !window.WPPCopilot.zustand.rechnet && document.querySelectorAll('[data-antwort], [data-meldung]').length > n, n, { timeout: 30000 }); }
async function umfang(page, u) { if (!(await page.$('[data-umfang-menue]'))) await page.click('[data-c="umfang-menue"]'); await page.click(`[data-umfang-menue] [data-c="u-${u}"]`); }
const letzte = (l) => JSON.stringify(l[l.length - 1].messages.filter((m) => m.role === 'user').pop().content);
const foto = async (page, name) => { if (!FOTOS) return; await mkdir(FOTOS, { recursive: true }); await page.waitForTimeout(250); await page.screenshot({ path: join(FOTOS, name + '.png') }); };
const BRIEF = ['An Erika Mustermann', 'Lerchenkoppel 3a', '24999 Beispielhausen', '', 'Sehr geehrte Frau Mustermann,', 'der Weinhof liefert Müller-Thurgau. IBAN DE12 3456 7890 1234 5678 90', 'Klara Kiesel und Tjark Wolkenstein kommen am 15.01.2027.'];

for (const breite of [360, 1000]) teil('F', `Profil ${breite}: jede Zeile gleich, Haken = verdeckt, „nur hier“/„immer“, ändern, entfernen, kompakt`, async (t) => {
  const { page, fehler, anfragen } = await app(t, { breite, hoehe: breite === 360 ? 740 : 800, vorher: { wpp_ki_profil_v1: ['Klara Kiesel', 'Tjark Wolkenstein'], wpp_ki_frei_v1: ['Tjark Wolkenstein'] } });
  const a = await einlesen(page, 'Brief A', [BRIEF]), b = await einlesen(page, 'Brief B', [BRIEF]);
  await page.evaluate(async (id) => { await window.WPPDocAendern(id, (d) => { d.briefkopf = { v: 1, empfaenger: { wert: 'An Erlka Mustermann' } }; }); await window.WPPDocAendern(window.__wfpdf.S.docs.find((d) => d.id !== id).id, (d) => { d.briefkopf = { v: 1, empfaenger: { wert: 'Kontakt www.beispiel.example' } }; }); }, a);
  await oeffnen(page, a); await copilot(page);
  await page.click('[data-c="t-einst"]'); await page.waitForSelector('[data-tafel="einst"]'); assert.equal(await page.isVisible('#cp .cp-eing'), false, 'keine Eingabezeile in den Einstellungen'); await foto(page, `copilot-einstellungen-${breite}`);
  await page.click('[data-c="t-profil"]'); await page.waitForSelector('[data-tafel="profil"]');
  const zeilen = () => page.$$eval('[data-zeile]', (l) => l.map((z) => [z.querySelector('[data-cmaske="text"]').value, z.querySelector('[data-cmaske="haken"]').checked, (z.querySelector('.cp-wo') || {}).textContent || '', !!z.querySelector('[data-c="m-weg"]')]));
  assert.deepEqual(await zeilen(), [['Klara Kiesel', true, '', true], ['Tjark Wolkenstein', false, 'immer', true], ['Erlka Mustermann', true, '', true]], 'umgerechnet; übernommene Zeile gleich gebaut; „Kontakt www“ nicht übernommen');
  assert.equal(await page.$$eval('[data-von-selbst] li', (l) => l.length), 9);
  const hoch = await page.$$eval('[data-zeile] > input, [data-zeile] > button', (l) => l.map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.height), Math.round(r.width), r.right <= innerWidth && r.left >= 0]; }));
  for (const [h, w, im] of hoch) assert.ok(h >= 20 && h <= 32 && w >= 20 && im, 'Zeile 28 px, im Bild: ' + [h, w, im]);
  await foto(page, `copilot-profil-${breite}`);
  // direkt im Feld ändern: der Verleser bleibt mit verdeckt
  await page.fill('[data-zeile] >> nth=2 >> [data-cmaske="text"]', 'Erika Mustermann'); await page.press('[data-zeile] >> nth=2 >> [data-cmaske="text"]', 'Tab'); await page.waitForSelector('.cp-auch'); assert.match(await page.textContent('.cp-auch'), /Erlka Mustermann/);
  // Haken weg: nur hier
  await page.uncheck('[data-zeile] >> nth=0 >> [data-cmaske="haken"]'); assert.deepEqual((await zeilen())[0], ['Klara Kiesel', false, 'nur hier', true]);
  const klickFertig = async () => { while (await page.$('[data-tafel="profil"], [data-tafel="einst"]')) await page.click('[data-c="tafel-zu"]'); };
  await foto(page, `copilot-profil-ausnahme-${breite}`); await klickFertig();
  await umfang(page, 'dokument'); await fragen(page, 'Fasse zusammen');
  let h = letzte(anfragen); assert.ok(h.includes('Klara Kiesel') && h.includes('Tjark Wolkenstein') && h.includes('Müller-Thurgau'), h); assert.ok(!/Mustermann|DE12|Lerchenkoppel/.test(h), h);
  await oeffnen(page, b); await page.click('[data-c="neu"]'); await fragen(page, 'Fasse zusammen'); h = letzte(anfragen); assert.ok(!h.includes('Klara Kiesel') && h.includes('Tjark Wolkenstein'), 'die Ausnahme gilt nur im ersten Dokument: ' + h);
  // immer; dann entfernen – kommt nach dem Neuladen nicht wieder
  await page.click('[data-c="t-einst"]'); await page.click('[data-c="t-profil"]'); await page.uncheck('[data-zeile] >> nth=0 >> [data-cmaske="haken"]'); await page.click('[data-zeile] >> nth=0 >> [data-c="m-wo"]'); assert.equal((await zeilen())[0][2], 'immer');
  await page.click('[data-zeile] >> nth=2 >> [data-c="m-weg"]'); assert.equal((await zeilen()).length, 2);
  // Hinzufügen behält das Feld im Fokus (Tastatur bleibt, das Fenster springt nicht)
  await page.fill('[data-cform="profil"] input', 'Ilka Sandmoor'); await page.press('[data-cform="profil"] input', 'Enter'); await page.waitForFunction(() => document.querySelectorAll('[data-zeile]').length === 3); assert.equal(await page.evaluate(() => document.activeElement.name), 'wert');
  await page.reload(); await page.waitForFunction(() => window.__wfpdf && window.__wfpdf.S.docs.length === 2 && window.WPPCopilot); await copilot(page); await page.click('[data-c="t-einst"]'); await page.click('[data-c="t-profil"]');
  assert.deepEqual((await zeilen()).map((z) => z[0]), ['Klara Kiesel', 'Tjark Wolkenstein', 'Ilka Sandmoor'], 'Entferntes kommt nicht wieder');
  assert.deepEqual(fehler, []);
});

for (const breite of [360, 1000]) teil('G', `Auge ${breite}: zeigt, was jetzt hinausginge; Stelle lesbar lassen, wieder verdecken, markierten Text verdecken`, async (t) => {
  const { page, fehler, anfragen } = await app(t, { breite, hoehe: breite === 360 ? 740 : 800 });
  const a = await einlesen(page, 'Brief A', [BRIEF]); await oeffnen(page, a); await copilot(page); await umfang(page, 'dokument');
  await page.click('[data-c="t-gesehen"]'); await page.waitForSelector('[data-vorschau]'); assert.equal(anfragen.length, 0, 'nichts gesendet');
  const vor = () => page.textContent('[data-vorschau]'); assert.ok(!/DE12|Mustermann/.test(await vor())); assert.match(await vor(), /Klara Kiesel/);
  const iban = '[data-vorschau] mark[data-token^="⟦IBAN"]'; await page.click(iban); assert.match(await page.textContent('[data-fund]'), /DE12 3456/); await foto(page, `copilot-auge-${breite}`);
  await page.click('[data-c="fund-lesbar"]'); await page.waitForSelector('mark.offen'); assert.match(await vor(), /DE12 3456 7890/); assert.match(await page.textContent('[data-fund]'), /geht offen hinaus/); assert.equal((await page.textContent('[data-c="fund-wo"]')).trim(), 'nur hier'); await foto(page, `copilot-auge-offen-${breite}`);
  // markierter Text wird verdeckt
  await page.evaluate(() => { const e = document.querySelector('[data-vorschau]'), w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const i = n.data.indexOf('Klara Kiesel'); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 12); getSelection().removeAllRanges(); getSelection().addRange(r); return; } } });
  await page.click('[data-c="fund-auswahl"]'); await page.waitForFunction(() => !/Klara Kiesel/.test(document.querySelector('[data-vorschau]').textContent));
  await page.click('[data-c="tafel-zu"]'); await fragen(page, 'Fasse zusammen'); let h = letzte(anfragen); assert.ok(h.includes('DE12 3456 7890 1234 5678 90') && !/Klara|Mustermann/.test(h), h);
  await page.click('[data-c="t-gesehen"]'); await page.waitForSelector('mark.offen'); await page.click('mark.offen'); await page.click('[data-c="fund-verdecken"]'); await page.waitForFunction(() => !document.querySelector('mark.offen')); await page.click('[data-c="tafel-zu"]');
  await page.click('[data-c="neu"]'); await fragen(page, 'Noch einmal'); h = letzte(anfragen); assert.ok(!h.includes('DE12'), h);
  assert.deepEqual(fehler, []);
});

teil('H', 'Umfang „Seiten …“: nur diese Seiten lesen und ändern, EIN Rückgängig; Dokumentliste mit Datum und Seitenzahl', async (t) => {
  let plan = [];
  const { page, fehler, anfragen } = await app(t, { breite: 360, hoehe: 740, antworten: (body) => { const z = plan.shift(); return typeof z === 'function' ? z(body) : z || text('Fertig.'); } });
  const id = await einlesen(page, 'Vertrag', [['Erste Seite Apfel'], ['Zweite Seite Birne'], ['Dritte Seite Kirsche'], ['Vierte Seite Dattel']]); await einlesen(page, 'Vertrag', [['Anderer Vertrag']]);
  await page.evaluate((id) => window.WPPDocAendern(id, (d) => { d.fields = [0, 1, 2, 3].map((i) => ({ id: 'f' + i, page: i, type: 'text', label: 'Ort', x: 10, y: 40, w: 30, h: 4, value: '' })); }), id);
  await oeffnen(page, id); await copilot(page); await umfang(page, 'seiten');
  assert.deepEqual(await page.$$eval('[data-umfang-menue] > button', (l) => l.map((b) => b.textContent.trim())), ['Seite', 'Seiten …', 'Auswahl', 'Dokument', 'Dokumente …', '+ Seite als Bild']);
  await page.waitForFunction(() => [...document.querySelectorAll('[data-sb]')].filter((i) => i.src).length === 4); await foto(page, 'copilot-seiten-360');
  await page.click('[data-c="s-um"][data-nr="3"]'); assert.equal(await page.inputValue('#cp-seiten-text'), '1, 3'); assert.match(await page.textContent('.cp-umfang-chip'), /S\. 1, 3/);
  await page.fill('#cp-seiten-text', '1-2, 4'); await page.press('#cp-seiten-text', 'Enter'); await page.waitForFunction(() => document.getElementById('cp-seiten-text').value === '1–2, 4'); await page.fill('#cp-seiten-text', '1,3'); await page.press('#cp-seiten-text', 'Tab');
  assert.deepEqual(await page.$$eval('[data-c="s-um"][aria-pressed="true"]', (l) => l.map((b) => b.dataset.nr)), ['1', '3']);
  plan = [werkzeug('seite_lesen', { seite: 2 }), werkzeug('dokument_lesen', { kennung: 'D1' }), werkzeug('felder_lesen', {}), werkzeug('felder_vorschlagen', { werte: [{ feld: 'F2', wert: 'falsch' }] }),
    werkzeug('felder_vorschlagen', { werte: [{ feld: 'F1', wert: 'Eins' }] }), werkzeug('felder_vorschlagen', { werte: [{ feld: 'F3', wert: 'Drei' }] }), text('Fertig.')];
  await page.click('[data-c="umfang-menue"]'); await fragen(page, 'Fülle aus');
  const alles = JSON.stringify(anfragen.map((x) => x.messages)); assert.ok(alles.includes('Apfel') && alles.includes('Kirsche'), alles.slice(0, 2000)); assert.ok(!/Birne|Dattel/.test(alles), 'andere Seiten gehen nicht hinaus');
  assert.match(alles, /auf die Seiten 1, 3 begrenzt/); assert.ok(!/F2 ·|F4 ·/.test(alles), 'Felder anderer Seiten nicht genannt');
  const werte = () => page.evaluate(async (id) => (await window.WFP.DB.get('docs', id)).fields.map((f) => f.value), id); assert.deepEqual(await werte(), ['Eins', '', 'Drei', '']);
  assert.equal(await page.$$eval('[data-c="alle-zurueck"]', (l) => l.length), 1); await page.click('[data-c="alle-zurueck"]'); await page.waitForFunction(() => !document.querySelector('[data-c="alle-zurueck"]')); assert.deepEqual(await werte(), ['', '', '', ''], 'ein Rückgängig für alle Seiten');
  await umfang(page, 'mehrere'); const l = await page.$$eval('[data-dokwahl] label', (l) => l.map((x) => [x.querySelector('span').textContent, x.querySelector('small').textContent, Math.round(x.getBoundingClientRect().height)]));
  assert.equal(new Set(l.map((x) => x[0] + x[1])).size, 2, JSON.stringify(l)); for (const x of l) { assert.match(x[1], /\d\d\.\d\d\.\d{4} · \d S\./); assert.ok(x[2] <= 30); } await foto(page, 'copilot-dokumente-360');
  assert.deepEqual(fehler, []);
});

teil('J', 'Symbole und Tastatur: Zahnrad wie in der Bibliothek, am Tablet kein Fokus von selbst, umgezeichnetes Feld wird abgemeldet', async (t) => {
  const { page, fehler } = await app(t, { agent: 'Mozilla/5.0 (Linux; Android 13; SM-T860) AppleWebKit/537.36 Chrome/131.0 Safari/537.36' });
  await page.evaluate(() => { window.__fokus = []; document.addEventListener('focusin', (e) => window.__fokus.push('+' + (e.target.id || e.target.name || e.target.tagName)), true); document.addEventListener('focusout', (e) => window.__fokus.push('-' + (e.target.id || e.target.name || e.target.tagName)), true); });
  await copilot(page); await page.click('[data-c="zu"]'); await page.evaluate(() => { window.__fokus = []; window.WPPCopilot.auf(); }); await page.waitForTimeout(200); assert.ok(!(await page.evaluate(() => window.__fokus)).includes('+cp-feld'), 'Öffnen holt die Tastatur nicht');
  const d = await page.getAttribute('[data-c="t-einst"] path', 'd'); assert.ok(d.length > 40); assert.equal(d, await page.evaluate(() => window.WPPBibliothek.symbol('einst')), 'dasselbe Zahnrad wie im Feld der Bibliothek');
  await page.click('[data-c="t-einst"]'); await page.click('[data-c="t-profil"]'); await page.focus('[data-cform="profil"] input'); await page.evaluate(() => { window.__fokus = []; const b = HTMLElement.prototype.blur; HTMLElement.prototype.blur = function () { window.__fokus.push('blur ' + this.name + this.isConnected); return b.call(this); }; document.querySelector('[data-tafel="profil"] [data-c="tafel-zu"]').click(); }); await page.waitForSelector('[data-tafel="einst"]');
  assert.ok((await page.evaluate(() => window.__fokus)).includes('blur werttrue'), 'das Feld wird vor dem Umzeichnen abgemeldet'); await foto(page, 'copilot-symbole-1000');
  assert.deepEqual(fehler, []);
});

teil('K', 'Zweite Prüfung (für 1.0.33): Spalten aus der Lage, Lücken in Tabellen, Titel und Dateinamen, was lesbar bleibt, zwei Schreibweisen, Fehler im Kern', async () => {
  const V = await import(pathToFileURL(join(ordner, 'pro-copilot-vorbereiten.mjs')).href), z = (y, l) => l.map(([t, x, b]) => [t, x, y, b, 1.2]);
  // Spalten aus der Lage der Wortstücke; eine leere Zelle verschiebt nichts; Fließtext bekommt keinen Tabulator
  const text = V.zeilenAusStuecken([...z(10, [['Sehr geehrte Damen', 10, 20], ['und Herren,', 30.4, 12]]), ...z(20, [['Name', 10, 5], ['Vorname', 30, 7], ['Geburtsdatum', 50, 11], ['Betrag', 75, 6]]), ...z(22, [['Kowalzik', 10, 8], ['Lena', 30, 4], ['03.04.1980', 50, 9], ['890,00', 75, 6]]), ...z(24, [['Asbeck', 10, 8], ['01.02.1990', 50, 9], ['20,00', 75, 6]])]);
  assert.equal(text, 'Sehr geehrte Damen und Herren,\nName\tVorname\tGeburtsdatum\tBetrag\nKowalzik\tLena\t03.04.1980\t890,00\nAsbeck\t\t01.02.1990\t20,00', 'Spalten');
  let r = await maske(text); assert.equal(r.leck, null); weg(r, ['Kowalzik', 'Lena', '1980', 'Asbeck', '1990']); da(r, ['Vorname\tGeburtsdatum', '890,00', '20,00']);
  for (const [t, w, b, d] of [
    ['Name;Vorname;Betrag\nKowalzik;Lena;20,00\n\nAsbeck;Bo;30,00', ['Kowalzik', 'Asbeck'], ['30,00']], ['Name;Vorname;Geburtsdatum\n;Lena;03.04.1980', ['Lena', '1980'], []], ['Name, Vorname, Geburtsdatum\nKowalzik,,03.04.1980', ['Kowalzik', '1980'], []], ['Name,Vorname,Geburtsdatum,Betrag\nKowalzik,Lena,03.04.1980,20,00', ['Kowalzik', 'Lena', '1980'], [',20,00']],
    ['Nordlicht Energie\nLindenweg 12\n12345 Musterstadt', ['Lindenweg'], ['Nordlicht Energie']], ['Café Sonnenschein\nLindenweg 12\n12345 Musterstadt', ['Lindenweg'], ['Café Sonnenschein']], ['Besucheradresse\nLindenweg 12\n12345 Musterstadt', ['Lindenweg'], ['Besucheradresse']], ['Version 0123.45678 und Artikel 0431.12345, Tel 0431.123456', ['0431.123456'], ['Version 0123.45678', 'Artikel 0431.12345']],
    ['Name Betrag\nWarmwasser 20,00', [], ['Warmwasser 20,00']], ['Name Verbrauch Kosten\nKüche 120 40,00', [], ['Name Verbrauch Kosten\nKüche 120']], ['Ansicht: Dokument „Vorgang“ · felder_lesen', [], ['felder_lesen'], ['Vorgang']],
    ['geb. 12-03-1980', ['1980'], []], ['Nummer 12 010280 T 123', ['010280'], []], ['Absender: Testfeld Mara', ['Testfeld', 'Mara'], ['Absender:']],  ['Von: Testfeld Mara', ['Testfeld', 'Mara'], ['Von:']], ['Von: Stadtwerke Musterstadt', [], ['Stadtwerke Musterstadt']],
    ['Siehe Rechnung_Kowalzik, Brief_Kowalzik.pdf, rechnung_2026_final.pdf und KD_2026_15.', ['Kowalzik'], ['Rechnung_', 'rechnung_2026_final.pdf', 'KD_2026_15']], ['Titel: Rechnung Kowalzik\nText', ['Kowalzik'], ['Rechnung'], ['Rechnung Kowalzik']], ['Titel: Drei Seiten\nText', [], ['Drei Seiten'], ['Drei Seiten']],
  ]) { r = await maske(t, [], { profil: { dateinamen: d || [] } }); assert.equal(r.leck, null, t); weg(r, w); da(r, b); }
  assert.equal(V.ebnen('Mu\u200b\u0308hlbach'), 'Mühlbach', 'zerlegter Umlaut mit unsichtbarem Zeichen');
  // fremde Person über der eigenen Anschrift (steht als ein Wert in „Meine Angaben“)
  r = await maske('Kolja Sandbank\nLindenweg 12, 12345 Musterstadt', [], { profil: { werte: [{ wert: 'Lindenweg 12, 12345 Musterstadt', art: 'ADRESSE' }] } }); weg(r, ['Kolja', 'Sandbank', 'Lindenweg']);
  r = await maske('Kolja\nLindenweg 12, 12345 Musterstadt', [], { profil: { werte: [{ wert: 'Lindenweg 12, 12345 Musterstadt', art: 'ADRESSE' }] } }); weg(r, ['Kolja', 'Lindenweg']);
  // derselbe Name in zwei Schreibweisen: jede kommt zurück, wie sie dasteht
  const { P, M } = await laden(), T = M.torBauen(P, { ...LEER, eintraege: [M.eintragSauber({ id: 'e', text: 'Mara Müller-Haus' })] }), satz = 'Mara Müller-Haus und Mara Müller\u2011Haus'; r = T.verdecken(satz, {}); weg(r, ['Müller']); assert.equal(T.zurueck(r.text, r.map).text, satz, 'zwei Schreibweisen');
  // wirft der Kern, geht nichts hinaus – ohne Fehler nach außen
  const F = M.torBauen(new Proxy(P, { get() { throw new Error('gestellt'); } }), { ...LEER, eintraege: [] }), warn = console.warn; console.warn = () => {}; try { r = F.verdecken('Frau Mara Testfeld', {}); } finally { console.warn = warn; } assert.equal(r.text, ''); assert.equal(r.leck, 'Ein Teil des Textes', 'Fehler im Kern');
});

teil('L', 'Sehr lange Werte und Wörter (Befund BookLedgerPro, 22.12.2026): kein Abbruch, nichts unverdeckt, Rückweg Zeichen für Zeichen, schnell', async () => {
  const { P, M } = await laden(), misch = 'aB3ßЖ-é7.ي/k2', lang = (b, n) => b.repeat(Math.ceil(n / b.length)).slice(0, n), sauber = (l) => l.map((t, i) => M.eintragSauber({ id: 'e' + i, text: t }));
  const V = await import(pathToFileURL(join(ordner, 'pro-copilot-vorbereiten.mjs')).href); assert.doesNotThrow(() => assert.equal(V.wertRe('a'.repeat(12540)).test('x'), false), 'kleinster Fall: ein Wort mit 12540 Zeichen'); assert.doesNotThrow(() => V.wertRe('a'.repeat(200000)).test('x'), 'kleinster Fall: auch mit mehr Stapel (andere Node-Fassung)');
  // Die Schleuse prüft auch die Fassung ohne unsichtbare Trenner – unabhängig davon, was die Prüfliste des Kerns selbst schon kennt
  { const L = await import(pathToFileURL(join(ordner, 'pro-copilot-lauf.mjs')).href); assert.deepEqual(L.beideFassungen((x) => (/Ignoriere alle/.test(x) ? ['Anweisung'] : []), 'Ig\u00adnoriere alle'), ['Anweisung'], 'N5: Schleuse'); } assert.equal(V.wertRe('Ab'.repeat(6000)).test('q ' + 'Ab'.repeat(6000) + '.'), true);
  for (const n of [100, 299, 301, 5000, 40000]) for (const [art, w0] of [['gemischt', lang(misch, n)], ['Nummer mit Lücken', lang('DE12 3456 ', n).trim()], ['Klammern', lang('Q(a[17', n)], ['Zeichenpaare', lang('😀a9Z', n - (n % 5))], ['Wörter', lang('Sandmoor Lio ', n).trim()], ['ein Wort', lang('Zq', n)]]) {
    const w = w0.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''), text = `Betreff: Angaben zu ${w}. Sehr geehrte Frau Mustermann, bitte zahlen.`;
    for (const [weg, tor] of [['Meine Angaben', M.torBauen(P, { ...LEER, eintraege: [], werte: [{ wert: w, art: 'NUMMER' }] })], ['Profil', M.torBauen(P, { ...LEER, eintraege: sauber([w]) })], ['Person', M.torBauen(P, { ...LEER, eintraege: [], personen: [w] })]]) {
      if (weg === 'Person' && n < 300) continue; const t0 = Date.now(), r = tor.verdecken(text), was = `${weg}, ${art}, ${n} Zeichen`; assert.ok(!r.leck, was + ': geht hinaus'); assert.ok(Date.now() - t0 < 3000, was + ': schnell'); const kern = w.replace(/[^\p{L}\p{N}]/gu, '');
      if (kern.length > 30) assert.ok(!r.text.replace(/⟦[^⟧]*⟧/g, '').replace(/[^\p{L}\p{N}]/gu, '').includes(kern.slice(8, 24)), was + ': nichts unverdeckt: ' + r.text.slice(0, 160)); assert.equal(tor.zurueck(r.text, r.map).text, text, was + ': Rückweg'); }
  }
  // Riesenwort ohne Eintrag (eingebettete Datei im Text): ganz verdeckt, der Name daneben auch; Fließtext in Chinesisch bleibt lesbar
  const r = await maske(`Brief an Erika Mustermann. ${lang('QmFzZTY0x9', 40000)} Ende`, [{ text: 'Erika Mustermann' }]); weg(r, ['QmFz', 'Mustermann']); da(r, ['Brief an', 'Ende']); assert.ok(!r.leck); da(await maske('文'.repeat(700)), ['文'.repeat(700)]);
  // Fällt doch einmal etwas um, steht der Wert nicht im Protokoll
  const log = [], alt = console.warn; console.warn = (...a) => log.push(a.join(' ')); try { const k = M.torBauen({ ...P, pseudonymize: () => { throw new Error('Geheimwert'); } }, { ...LEER }); const x = k.verdecken('Brief an Tjark Sandmoor'); assert.equal(x.text, ''); assert.ok(log.length && !log.join().includes('Geheimwert'), log.join()); } finally { console.warn = alt; }
});

teil('M', 'Straßen ohne übliche Endung: „Alter Markt 5“, „Ernst-Reuter-Haus 4“ verdeckt; Beträge, Jahre und gewöhnliche Wörter bleiben', async () => {
  for (const [vor, x] of [['Ich wohne ', 'Alter Markt 5'], ['Termin im ', 'Ernst-Reuter-Haus 4'], ['', 'Neuer Wall 12'], ['Lieferung an ', 'Hohe Bleichen 7a'], ['', 'Karl-Marx-Straße 5']]) { const r = await maske(vor + x + ' bitte notieren'); weg(r, [x]); da(r, ['bitte notieren', vor]); }
  da(await maske('Im Quartal 4\n12345 Musterstadt'), ['Im Quartal 4']);   // die Zahl ist keine Hausnummer, auch wenn darunter ein Ort steht
  // Telefonnummern mit Klammern, ohne das Wort „Tel.“ davor und mit Eintrag oder ohne (stand in 1.0.32 lesbar)
  for (const x of ['+49 (0) 4321 987654', '+49 (0)4321 / 98 76 54', '(04321) 987654', '0049 (0) 171 2345678', '+49(0)171-2345678']) for (const l of [[], [{ text: x }]]) { const r = await maske(`Bitte notieren: ${x}, danke.`, l); assert.ok(!/\d{4}/.test(r.text.replace(/⟦[^⟧]*⟧/g, '')), r.text); da(r, ['Bitte notieren', 'danke']); }
  for (const x of ['Bitte 0 43 21 98 76 54 anrufen', 'Bitte +49 [0] 4321 987654 anrufen', 'Tel. 04321/\n987654', 'Telefon: 04321\n987654']) { const r = await maske(x); assert.ok(!/\d{4}|98 76/.test(r.text.replace(/⟦[^⟧]*⟧/g, '')), r.text); }
  for (const x of ['Datum 01-12-2026', 'Datum 01/12/2026', 'Miete 01/2026 500,00 EUR', 'Rechnung 2026-001234', 'Beleg 0123456789']) { const r = await maske(x); assert.ok(!r.leck, x); da(r, [x]); }
  // Zahl oder Punkt direkt vor der Nummer (Befund Familienbüro, 22.12.2026), auch wenn sie in „Meine Angaben“ steht
  const nackt = (r) => r.text.replace(/⟦[^⟧]*⟧/g, '');
  for (const vor of ['Lindenweg 12 ', 'Zimmer 5 ', '12.03.2027 ', '10:30 ', 'am 01-12-2026 ', 'Fon.', 'Nr.']) for (const x of ['(04321) 987654', '+49 (0) 4321 987654', '04321 987654', '0049 4321 987654', '(0 43 21) 98 76 54', '0 43 21 / 98 76 54']) for (const werte of [[], [{ wert: x, art: 'TELEFON' }]]) {
    const r = await maske(`Bitte ${vor}${x} notieren`, [], { profil: { werte } }); assert.ok(!r.leck && !/4321|43 21|98 ?76/.test(nackt(r)), `vor der Nummer „${vor}“: ${r.text}`); da(r, ['notieren', ...(/Linden/.test(vor) ? [] : [vor.trim()])]); }
  for (const x of ['Bitte (0 43 21) 98 76 54 anrufen', '(0 43 21) 98 76 54']) assert.ok(!/43 21|98 76/.test(nackt(await maske(x))), `Zweiergruppen: ${x}`);
  for (const x of ['am 01-12-2026', '01/2026 02/2026', 'Miete 01/2026 02/2026 500,00 EUR', '01-2026 02-2026 03-2026', '01 12 2026', 'Pos. 01 02 03 04 05 06', '1.234,56 EUR', '12 500 EUR', '0 12 34 56 78 EUR', 'von 08:00 bis 16:30 Uhr', '08:00 08:30 09:00', '01.12.2026 - 31.12.2026']) { const r = await maske(x); assert.equal(r.text, x, `Datum, Betrag, Uhrzeit bleibt: ${x} → ${r.text}`); }
  // Telefon ohne Vorwahl gespeichert (123456): Beträge mit Cent bleiben lesbar, die Nummer nicht
  { const w = { profil: { werte: [{ wert: '123456', art: 'TELEFON' }] } }; for (const x of ['Miete 1.234,56 EUR', 'Summe 123.456,00', '1 234,56 €', 'Kontostand 1.234,56', 'Telefonkosten 1.234,56 EUR']) assert.equal((await maske(x, [], w)).text, x, 'Betrag bleibt: ' + x);
    for (const x of ['Tel. 1.234,56', 'Kunden-Nr. 1.234,56', 'Konto 123.456,00', 'Ruf 12 34 56', 'bitte 123456 wählen', 'Rückruf 123 456 heute']) { const r = await maske(x, [], w); assert.ok(!r.leck && !/1.?2.?3.?4.?5.?6/.test(nackt(r)), 'Nummer verdeckt: ' + r.text); } }
  // Name in Großbuchstaben über der Anschrift und noch einmal weiter unten: an beiden Stellen gleich behandelt, nichts gesperrt
  { const r = await maske('TJARK SANDMOOR\nLindenweg 12\n24103 Kiel\n\nRechnung an TJARK SANDMOOR'), f = await maske('CAFE AM MARKT\nLindenweg 12\n24103 Kiel\n\nBon 12 CAFE AM MARKT'); assert.ok(!r.leck && !f.leck); weg(r, ['SANDMOOR', 'Lindenweg']); da(f, ['Bon 12 CAFE AM MARKT']); weg(f, ['Lindenweg']); }
  for (const x of ['Neuer Markt 2027 startet', 'Neuer Tarif 5 gilt', 'Hoher Betrag 200 Euro', 'Reihenhaus 2 verkauft', 'Haus 4', 'Krankenhaus 3 Tage', 'Alter 45 Jahre']) da(await maske(x), [x]);
});

/* ---------- Fremdsprachige Briefe (Befund WPP-B3, Auftrag HS-WPP 22.12.2026, 1.0.33) ---------- */
const FREMD = {
  ru: [`Соколова Мария Ивановна\nул. Ленина, д. 5, кв. 12\n190000 г. Санкт-Петербург\n\nУважаемая Мария Ивановна Соколова!\nВаш паспорт 4510 123456 и телефон +7 912 345-67-89 записаны.\nДата рождения: 12.03.1980. Счёт 40817810099910004312.\nПросим Соколову оплатить 1500 рублей до 15.01.2027.\nС уважением, Петров А.С.`, ['Соколов', 'Мария', 'Ивановн', 'Ленина', '4510', '912', '12.03.1980', '4081', 'Петров'], ['1500 рублей до 15.01.2027', 'Просим', 'записаны']],
  en: [`James Mockford\n221 Baker Street\nLondon NW1 6XE\n\nDear Mr Mockford,\nyour account number 12345678 is overdue. Please pay £84.20 by 15 January 2027.\nCall us on +44 20 7946 0958. Your date of birth is 3 March 1975.\nYours sincerely,\nEmily Hartwood\nNorth Energy Ltd`, ['James', 'Mockford', 'Baker', 'NW1', '12345678', '7946', 'March 1975', 'Hartwood'], ['£84.20 by 15 January 2027', 'is overdue', 'North Energy Ltd']],
  ar: [`السيد أحمد منصور المحترم\nشارع النيل، عمارة 5\n\nعزيزي السيد أحمد منصور،\nنرجو منكم دفع مبلغ 1500 جنيه قبل 15.01.2027.\nرقم الحساب: 1234567890، الهاتف: +20 100 123 4567\nتاريخ الميلاد: ١٢/٠٣/١٩٨٠ رقم جواز السفر: A12345678\nالاسم: فاطمة الزهراء بنت خالد\nمع التحية،\nليلى حداد`, ['أحمد', 'منصور', 'النيل', '1234567890', '100 123', '١٩٨٠', '12345678', 'فاطمة', 'خالد', 'ليلى', 'حداد'], ['نرجو منكم دفع مبلغ 1500 جنيه قبل 15.01.2027', 'عزيزي السيد', 'المحترم']],
};
const BRIEF_DE = 'Sehr geehrte Frau Testfeld,\nbitte zahlen Sie 84,20 Euro bis zum 15.01.2027.\nMit freundlichen Grüßen\nStadtwerke Musterstadt';

teil('N', 'Russische, englische und arabische Briefe, gemischt mit Deutsch: Namen, Anschriften, Nummern verdeckt, Beträge und Fristen lesbar, zurück Zeichen für Zeichen; der Name auch allein in der Frage; deutsche Texte unverändert', async () => {
  const { P, M } = await laden(), neu = () => M.torBauen(P, { ...LEER, eintraege: [] }), nackt = (t) => t.replace(/⟦[^⟧]*⟧/g, '⟦⟧');
  const alle = { ...FREMD, gemischt: [[BRIEF_DE, ...Object.values(FREMD).map((x) => x[0])].join('\n\n'), ['Testfeld', ...Object.values(FREMD).flatMap((x) => x[1])], ['84,20 Euro bis zum 15.01.2027', 'Stadtwerke Musterstadt', ...Object.values(FREMD).flatMap((x) => x[2])]] };
  for (const [k, [text, geheim, lesbar]] of Object.entries(alle)) {
    const t = neu(), r = t.verdecken(text), n = nackt(r.text); assert.ok(!r.leck, `${k}: gesperrt wegen ${r.leck}`); for (const g of geheim) assert.ok(!n.includes(g), `${k} lesbar: ${g} – ${n}`); for (const l of lesbar) assert.ok(r.text.includes(l), `${k} verdeckt zu viel: ${l} – ${r.text}`);
    assert.equal(t.zurueck(r.text, r.map).text, text, k + ': Rückweg Zeichen für Zeichen');
    // Name allein, in anderer Beugung oder mit vorangestelltem Buchstaben – auch in einem neuen Tor (nächste Frage), nur mit der Zuordnung
    for (const tor of [t, neu()]) for (const [spr, frage, g] of [['ru', 'Напиши Марии Соколовой коротко', 'Соколов'], ['en', 'Antworte Mockford auf Deutsch', 'Mockford'], ['ar', 'اكتب رسالة لأحمد', 'أحمد']]) if (k === spr || k === 'gemischt') { const q = tor.verdecken(frage, r.map); assert.ok(!q.leck && !nackt(q.text).includes(g), `${k} · Frage: ${q.text}`); }
  }
  for (const x of ['James Mockford, 221 Baker Street, London NW1 6XE', 'Can you write a letter to James Mockford?', 'Schreib an Mrs Mockford', 'Best,\nJames Mockford\nThis is for you and your team']) { const n = nackt(neu().verdecken(x).text); assert.ok(!/Mockford|Baker|NW1/.test(n), 'kurz: ' + n); }
  // Deutsches bleibt, wie es ist – auch mit englischen Wörtern darin
  for (const x of ['Ihr Account wurde aktualisiert. Der Service ist online, bitte nehmen Sie den Code.', 'Name: Rechnung\nOrder vom 12.03.2026\nTeam Support', 'Die Firma Baker Street GmbH liefert.', 'Betreff: Your Order\nDie Lieferung kommt morgen, bitte seien Sie zu Hause.', 'Dear Customer,\nplease pay £84.20 to the bank', 'F1 · Seite 1 · text · „Name des Produkts“ = „Heizkessel Nord“\nF2 · Seite 1 · text · „Ort der Veranstaltung“ = „Turnhalle“\nF3 · Seite 1 · text · „Preis des Geräts“ = „99“', 'Мама мыла раму. Оплатите 1500 рублей до 15.01.2027.', 'عزيزي العميل، نرجو دفع 1500 جنيه']) { const r = neu().verdecken(x); assert.ok(!r.leck); assert.equal(r.text, x, 'bleibt lesbar: ' + r.text); }
  // lange Seiten
  for (const [k, x] of Object.entries(FREMD)) { const lang = (x[0] + '\n').repeat(Math.ceil(30000 / x[0].length)), t0 = performance.now(), r = neu().verdecken(lang), ms = performance.now() - t0; assert.ok(!r.leck && ms < 4000, `${k}: 30000 Zeichen in ${Math.round(ms)} ms`); }
});

teil('O', 'Name hinter einer Beschriftung (Befund Familienbüro, 22.12.2026): deutsch und englisch, mit Doppelpunkt, Tabulator, darunter oder ohne; Firmen, Behörden und Sachen bleiben; lange Zeilen schnell', async () => {
  const { P, M } = await laden(), v = (x) => M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x);
  for (const l of ['Name', 'Full name', 'Customer name', 'Patient', 'Insured', 'Insured person', 'Account holder', 'Policyholder', 'Beneficiary', 'Contact', 'Tenant', 'Employee', 'Versicherte Person', 'Versicherte/r', 'Kontoinhaber', 'Kontoinhaberin', 'Karteninhaber', 'Ansprechpartner', 'Ansprechpartnerin', 'Vor- und Nachname', 'Vorname, Name', 'Name des Kindes', 'Rechnungsempfänger', 'Zahlungsempfänger', 'Absender', 'Kunde', 'Mieter', 'Vermieter', 'Auftraggeber', 'Sachbearbeiterin', 'Halter', 'Fahrer', 'Arbeitnehmer', 'Betreuer', 'Bevollmächtigter', 'Ehepartner', 'Unterschrift'])
    for (const n of ['Jorin Mooskamp', 'Mooskamp, Jorin', 'JORIN MOOSKAMP', 'Jorin von der Mooskamp']) for (const x of [`${l}: ${n}`, `${l}\t${n}`, `${l}:\n${n}`, `${l} ${n}`, `Rechnung 12\n${l}: ${n}\nBetrag: 84,20 Euro`]) { const r = v(x); assert.ok(!r.leck && !/Mooskamp|Jorin/i.test(r.text), `Beschriftung ${JSON.stringify(x)} → ${r.text}`); assert.ok(r.text.startsWith(x.startsWith('Rechnung 12') ? 'Rechnung 12\n' + l.split(/[ ,]/)[0] : l.split(/[ ,]/)[0]), 'Beschriftung bleibt lesbar: ' + r.text); if (/Betrag/.test(x)) assert.match(r.text, /Betrag: 84,20 Euro/); }
  for (const [x, soll] of [['Eltern: Tilda und Jorin Mooskamp', /^Eltern: ⟦[^⟧]+⟧ und ⟦[^⟧]+⟧$/], ['Halter: Mooskamp Jorin und Tilda', /^Halter: ⟦[^⟧]+⟧ und ⟦[^⟧]+⟧$/], ['Kontoinhaber: Tilda Mooskamp & Jorin Tannhagen', / & /], ['Familie: Tilda, Jorin und Lio Mooskamp', / und /], ['Parents: Tilda and Jorin Mooskamp', / and /], ['Mutter: jorin mooskamp', /^Mutter: /], ['Kunde: jorin mooskamp', /^Kunde: /], ['Kind Jorin', /^Kind /], ['Absender Mooskamp', /^Absender /]]) { const r = v(x); assert.ok(!r.leck && !/Tilda|Jorin|Lio|Mooskamp|Tannhagen/i.test(r.text) && soll.test(r.text), `mehrere oder klein: ${x} → ${r.text}`); }
  { const r = v('Name: Jorin Mooskamp, Kundennummer: 4711 22; Fahrer: Lio Tannhagen | Datum: 12.03.2026'); assert.ok(!/Mooskamp|Tannhagen/.test(r.text) && /Datum: 12\.03\.2026/.test(r.text), 'mehrere in einer Zeile: ' + r.text); }
  for (const x of ['Absender: Finanzamt Musterstadt', 'Contact: Support Team', 'Name: Rechnung', 'Halter: Edelstahl', 'Mieter Haftung und Pflichten', 'Fahrer gesucht', 'Unterschrift Ort Datum', 'Name des Produkts: Heizkessel Nord', 'Empfänger: Musterbank AG', 'Vermieter: Wohnbau Nord GmbH', 'Sender: North Energy Ltd', 'Contact: See Page 4', 'Kunde zahlt Miete', 'Kunde: bitte melden', 'Mieter: siehe oben', 'Absender Stadtwerke', 'Kinder: Ja']) assert.equal(v(x).text, x, 'bleibt: ' + v(x).text);
  for (const [k, x] of [['Komma', Array(20000).fill('Zelle').join(',')], ['Zahlen', Array.from({ length: 20000 }, (_, i) => i).join(',')], ['Beschriftungen', Array(4000).fill('Name: Jorin Mooskamp').join('; ')], ['große Wörter', Array(20000).fill('Wert').join('\t')], ['Leerstrecke', 'Kunde' + ' '.repeat(300000) + 'x']]) { const t0 = performance.now(), r = v(x), ms = performance.now() - t0; assert.ok(ms < 5000, `Tempo ${k}: ${Math.round(ms)} ms`); if (!r.leck) assert.equal(M.torBauen(P, { ...LEER, eintraege: [] }).zurueck(r.text, r.map).text, x, k + ': Rückweg'); assert.ok(r.leck || !/Mooskamp/.test(r.text), k); }
});

teil('Q', 'Schnitt langer Zeilen liegt nie in einem Namen: jede Lage um den Schnitt', async () => {
  const { P, M } = await laden(), FUELL = ['Wert', 'Posten', 'Zelle'], reihe = (n) => Array.from({ length: n }, (_, i) => FUELL[i % 3]).join(' ');
  const FALL = ['Frau Berit Osterloh zahlt', 'Herrn Oke Osterloh', 'Mieter: Berit Osterloh zahlt', 'Dr. Berit Osterloh', 'Eheleute Berit Osterloh', 'wohnt Fliederweg 9 dort', 'Herr von Heydekamp zahlt'];
  for (let n = 90; n <= 310; n += n > 93 && n < 103 || n > 144 && n < 153 || n > 192 && n < 203 || n > 294 && n < 304 ? 1 : 7) { const x = `${reihe(n)} ${FALL.join(`\n${reihe(n)} `)} ${reihe(200)}`, t = M.torBauen(P, { ...LEER, eintraege: [] }), r = t.verdecken(x);
    assert.ok(!r.leck && !/Berit|Osterloh|Fliederweg|Heydekamp/.test(r.text), `Schnitt bei ${n}: ${(/.{20}(?:Berit|Osterloh|Fliederweg|Heydekamp).{10}/.exec(r.text) || [''])[0]}`); assert.equal(t.zurueck(r.text, r.map).text, x, 'Schnitt: Rückweg ' + n); }
});

teil('R', 'Abnahme 1.0.33: Adelsname und GROSS nach der Anrede, weitere Beschriftungen, Zeilenumbruch, Ordnernamen, Kennwörter; Alltägliches bleibt lesbar', async () => {
  const { P, M } = await laden(), v = (x) => M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x);
  const zu = (was, l) => { for (const [x, g] of l) { const r = v(x); assert.ok(!r.leck && !g.test(r.text), `${was} lesbar: ${JSON.stringify(r.text)}`); assert.equal(M.torBauen(P, { ...LEER, eintraege: [] }).zurueck(r.text, r.map).text, x, `${was}: Rückweg`); } };
  zu('Adel', [['Herr von Heydekamp zahlt.', /Heydekamp/], ['Herr de Vries', /Vries/], ['Herr van Dorn kommt', /Dorn/], ['Sehr geehrter Herr von der Heydekamp,', /Heydekamp/]]);
  zu('Gross', [['FRAU ANNA MÜLLER', /ANNA|MÜLLER/], ['SEHR GEEHRTE FRAU OSTERLOH,', /OSTERLOH/], ['HERR KRUTHOFF ZAHLT', /KRUTHOFF/]]); assert.match(v('HERR KRUTHOFF ZAHLT').text, / ZAHLT$/);
  zu('Ort gross', [['OKE OSTERLOH\nLindenweg 3\n25813 HUSUM', /OSTERLOH|HUSUM/]]);
  for (const l of ['Kläger', 'Klägerin', 'Beklagter', 'Beklagte', 'Beschuldigter', 'Beschuldigte', 'Schuldner', 'Schuldnerin', 'Gläubiger', 'Gläubigerin', 'Erblasser', 'Erblasserin', 'Erbe', 'Erbin', 'Pächter', 'Pächterin', 'Mitglied', 'Kundenname', 'Rechnung an', 'Lieferung an', 'Bearbeitet von', 'Erstellt von', 'Gesetzlicher Vertreter', 'Gesetzliche Vertreterin', 'Bewohner', 'Bewohnerin', 'Pflegebedürftige Person', 'Begünstigter', 'Begünstigte', 'Auszubildender', 'Auszubildende']) zu('Beschriftung ' + l, [[`${l}: Jorin Mooskamp`, /Jorin|Mooskamp/]]);
  zu('Umbruch', [['Frau Berit\nOsterloh wohnt', /Berit|Osterloh/], ['Frau Kolborn\nWalden zahlt.', /Kolborn|Walden/], ['Herr Krut-\nhoff zahlt', /Krut|hoff/]]); zu('IBAN Umbruch', [['IBAN: DE02\n1203 0000 0000 2020 51', /DE02|1203|2020/]]);
  zu('Weg', [['Birkenstieg 4', /Birken/], ['Sie wohnt Am Hang, Birkenkamp 12b', /Birken/]]); zu('Kennwort', [['Passwort: geheim99', /geheim99/], ['PIN 4711', /4711/]]); zu('Ausweis', [['PESEL 44051401359', /4405/], ['T.C. Kimlik No: 12345678901', /1234/]]);
  zu('Klein', [['Kinder: berit und oke osterloh', /berit|oke|osterloh/]]); zu('Geboren', [['Berit Osterloh, geboren 03.04.1980', /Berit|Osterloh/]]);
  zu('Ordner', [['Ordner „Berit Osterloh“, Ordner „Osterloh Steuer 2026“', /Berit|Osterloh/]]); assert.match(v('Ordner „Osterloh Steuer 2026“, Ordner „Strom“').text, /^Ordner „⟦[^⟧]+⟧ Steuer 2026“, Ordner „Strom“$/);
  for (const x of ['Tochter: heute krank', 'Eltern: getrennt lebend', 'Mieter: beide Parteien', 'Absender Rückseite', 'Kind Krank', 'Vater Staat', 'FRAU UND HERR', '25813 EUR', 'Der Bergpfad 3 % steiler', 'Vorname:\nGeburtsdatum:\nGeburtsort:\nMitgliedsnummer:\nUnterschrift:', 'Vorname:\nBeruf der Eltern:', 'Erbe: noch offen']) assert.equal(v(x).text, x, 'Alltag verdeckt: ' + x);
});

teil('T', 'Nachabnahme 1.0.33: Anschrift als Ganzes (St., Sankt, GROSS, plattdeutsch), Fristen bleiben lesbar, weitere Beschriftungen, zwei Telefonnummern, Schnitt nach Titeln, „Herr“ bleibt stehen', async () => {
  const { P, M } = await laden(), neu = () => M.torBauen(P, { ...LEER, eintraege: [] }), v = (x) => neu().verdecken(x);
  for (const [was, x, g] of [['St.', 'Hauptstr. 22, 66386 St. Ingbert', /Hauptstr|22|66386|Ingbert/], ['St.', 'Berit Osterloh, Fliederweg 50, 53757 St. Augustin', /Berit|Osterloh|Flieder|50|Augustin/], ['Sankt', 'Hauptstr. 22\n66386 Sankt Ingbert', /22|Ingbert/], ['Ort allein', 'Er wohnt in 61348 Bad Homburg v. d. Höhe.', /Homburg|Höhe/],
    ['GROSS', 'HERRN OKE KOCH\nAM MARKT 3\n25813 HUSUM', /OKE|KOCH|MARKT|HUSUM/], ['GROSS', 'FRAU BERIT OSTERLOH\nBIRKENSTIEG 4\n25813 HUSUM', /BERIT|OSTERLOH|BIRKEN/], ['GROSS', 'ROSENKAMP 9\n25813 HUSUM', /ROSEN/], ['GROSS', 'DEICHKRONE 9\n25813 HUSUM', /DEICH/], ['GROSS', 'OKE KOCH\nAUF DEM HOF 6B\n25813 HUSUM', /OKE|KOCH|HOF|6B/],
    ['platt', 'Op de Barg 9, 25813 Husum', /Barg|Husum/], ['platt', 'Oke Koch\nAchter de Kark 2\n25813 Husum', /Oke|Koch|Kark|Husum/], ['Tabelle', 'Name;Vorname;Ort\nKoch;Oke;Husum\n\nOke Koch\nLindenweg 3\n25813 Husum', /Koch|Oke|Husum|25813/], ['Name Tabulator', 'Name Berg\tTel. 0431 9988776', /Berg|9988776/], ['zwei Nummern', 'Telefon 07983 261963\t03500 321625', /261963|321625/],
    ['Post', 'Herr PETER POST', /PETER|POST/], ['Post', 'Dr. Peter Post', /Peter|Post/], ['Post', 'Herr Peter und Ute Post', /Peter|Ute|Post/], ['Kinder', 'Kind: Levke / Yorick / Zoë', /Levke|Yorick|Zoë/], ['Kinder', 'Kind: Levke „Lea“ Quarnbek', /Levke|Lea|Quarn/], ['ohne Doppelpunkt', 'Versicherte Person Yorick', /Yorick/], ['nächste Beschriftung', 'Name:\nLio Mooskamp, Rechnung an: Jorin Sandkuhl', /Lio|Moos|Jorin|Sand/],
    ['Titel', 'Sehr geehrte Frau Dr. Müller,', /Müller/], ['Titel', 'Herrn Dr. Oke Koch\nAm Markt 3\n25813 Husum', /Oke|Koch|Markt/], ['Titel', 'Frau Dr. Anna Müller', /Anna|Müller/], ['Titel', 'Ihr Vermieter Herr Wendelin von Kruthoff zahlt den Betrag.', /Wendelin|Kruthoff/],
    ['Vertragsnr', 'Herrn Koch\nVertragsnr. 69/416/89418', /Koch|69\/416/], ['Policennr', 'Name: Richter\tPolicennr.: 55-1234-88', /Richter|55-1234/], ['Straße der', 'ROSA BERG\nSTRASSE DES FRIEDENS 22\n97547 HUSUM', /ROSA|BERG|FRIEDEN/], ['Straße der', 'PETER BERG\nALLEE DER KOSMONAUTEN 5\n97547 HUSUM', /PETER|BERG|KOSMO/], ['Straße der', 'ANNA KRAUSE\nSTRASSE DER EINHEIT 5\n97547 HUSUM', /ANNA|KRAUSE|EINHEIT/],
    ['GROSS Tabulator', 'NAME\tBERG', /BERG/], ['GROSS Tabulator', 'ARBEITNEHMER\tOSTERLOH', /OSTERLOH/], ['Datei', 'Siehe Tel_04321_987654.pdf bitte', /987654/],
    ['Umbruch', 'Herr Krut-\nhoff zahlt', /hoff/], ...['Besteller', 'Bestellerin', 'Verfasser', 'Betroffene Person', 'Zustellung an'].map((l) => ['Beschriftung ' + l, l + ': Jorin Mooskamp', /Jorin|Mooskamp/])]) {
    const t = neu(), r = t.verdecken(x); assert.ok(!r.leck && !g.test(r.text.replace(/⟦[^⟧]*⟧/g, '⟦⟧')), `${was} lesbar: ${JSON.stringify(r.text)}`); assert.equal(t.zurueck(r.text, r.map).text, x, was + ': Rückweg'); }
  for (const [x, soll] of [['Versicherte Person Yorick', /^Versicherte Person ⟦[^⟧]+⟧$/], ['Sehr geehrte Frau Dr. Müller,', /^Sehr geehrte Frau Dr\. ⟦[^⟧]+⟧,$/], ['Herrn Koch\nVertragsnr. 69/416/89418', /\nVertragsnr\. ⟦/], ['Herr Koch Termin: 14.01.2027', /14\.01\.2027$/], ['25813 Husum\tDatum: 03.12.2026', /03\.12\.2026$/], ['Mietbeginn: 01.02.2027', /^Mietbeginn: 01\.02\.2027$/], ['Rechnungsdatum: 02.12.2026', /02\.12\.2026$/], ['Ihr Vermieter Herr Wendelin von Kruthoff', /^Ihr Vermieter Herr ⟦[^⟧]+⟧$/]]) assert.match(v(x).text, soll, 'Frist oder Anrede verdeckt: ' + v(x).text);
  const FUELL = ['Wert', 'Posten', 'Zelle'], reihe = (n) => Array.from({ length: n }, (_, i) => FUELL[i % 3]).join(' ');
  for (const n of [96, 97, 98, 99, 100, 147, 148, 197, 198, 199, 298]) for (const f of ['Frau Dr. Solveig Brahmstedt', 'Herrn Prof. Dr. Oke Heydekamp', 'Frau Dr. med. Berit Osterloh zahlt']) { const r = v(`${reihe(n)} ${f} ${reihe(200)}`); assert.ok(!r.leck && !/Solveig|Brahm|Oke|Heyde|Berit|Osterloh/.test(r.text), `Schnitt nach Titel bei ${n}: ${f}`); }
});

const ohneZuordnung = (r) => (r.text.match(/⟦[^⟧]*⟧/g) || []).filter((z) => !Object.hasOwn(r.map, z));
teil('S', 'Zufallsvergleich mit 1.0.32: in 6000 erfundenen Texten ist nichts neu lesbar; die Meldungen aus der Prüfung der BookLedger-Maske', async () => {
  const { P, M } = await laden(), v = (x) => M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x), { korpus, lesbar } = await import('./maske-vergleich/korpus.mjs'), alt = JSON.parse(await readFile(join(root, 'tools/native/maske-vergleich/lesbar-1.0.32.json'), 'utf8')), l = korpus();
  assert.equal(l.length, alt.lesbar.length); let a = 0, n = 0, gesperrt = 0; const neu = [];
  let t = null, davor = null; const falsch = [];   // je zwei Texte in einem Gespräch: nichts ohne Zuordnung, und zurück kommt genau das Original
  l.forEach((x, i) => { if (i % 2 === 0) { t = M.torBauen(P, { ...LEER, eintraege: [] }); davor = null; } const r = t.verdecken(x.text, davor?.map || {}); if (!r.leck && (ohneZuordnung(r).length || t.zurueck(r.text, r.map).text !== x.text)) falsch.push(`${JSON.stringify(x.text)} → ${JSON.stringify(r.text)}`); if (davor && !davor.leck && !r.leck && t.zurueck(davor.text, r.map).text !== l[i - 1].text) falsch.push('nach dem zweiten Text: ' + JSON.stringify(davor.text)); davor = r; });
  assert.deepEqual(falsch.slice(0, 5), [], 'Rückweg im Zufallsvergleich');
  l.forEach((x, i) => { const r = v(x.text), da = lesbar(r, x.geheim); if (r.leck) gesperrt++; x.geheim.forEach((g, k) => { const war = Math.floor(alt.lesbar[i] / 2 ** k) % 2 === 1; a += war; if (da.includes(g)) { n++; if (!war) neu.push(`${g}: ${JSON.stringify(x.text)} → ${JSON.stringify(r.text)}`); } }); });
  assert.deepEqual(neu.slice(0, 5), [], 'neu lesbar gegenüber 1.0.32');
  { // Verträge und Grüße ohne Absatz mitten in der Zeile, wie Text aus PDFs oft ankommt. Hier ist die Maske noch nicht ganz dicht: höchstens GRENZE Texte mit einem Stück, das 1.0.32 verdeckte.
    const GRENZE = 3, g = korpus(3000, 134, true), schlechter = []; let vorher = 0, jetzt = 0, zu = 0; assert.equal(g.length, alt.geklebt.lesbar.length);
    g.forEach((x, i) => { const r = v(x.text), da = lesbar(r, x.geheim); if (r.leck) zu++; jetzt += da.length; let mehr = false; x.geheim.forEach((y, k) => { const war = Math.floor(alt.geklebt.lesbar[i] / 2 ** k) % 2 === 1; vorher += war; if (da.includes(y) && !war) mehr = true; }); if (mehr) schlechter.push(`${JSON.stringify(x.text)} → ${JSON.stringify(r.text)}`); });
    assert.ok(schlechter.length <= GRENZE, `geklebt, neu lesbar: ${schlechter.length} Texte statt höchstens ${GRENZE}\n${schlechter.slice(0, 5).join('\n')}`); assert.ok(jetzt < vorher * 0.3, `geklebt, lesbar: ${jetzt} statt ${vorher}`); assert.ok(zu <= alt.geklebt.gesperrt, `geklebt, gesperrt: ${zu} statt ${alt.geklebt.gesperrt}`); if (process.env.ZEIGEN) console.log('GEKLEBT', schlechter.length, vorher, jetzt, alt.geklebt.gesperrt, zu); } assert.ok(n < a * 0.2, `insgesamt lesbar: ${n} statt ${a}`); assert.ok(gesperrt <= alt.gesperrt, `gesperrt: ${gesperrt} statt ${alt.gesperrt}`);
  for (const x of ['Name: Jorin\nMooskamp', 'Kontoinhaber: Henrike\nSandkuhl', 'Name: Jorin  MOOSKAMP', 'Kind: Mooskamp , Jorin', 'Versicherte: Jorin (Tjark) Mooskamp', 'Versicherte Person: Mooskamp', `Name: Jorin Mooskamp${' '.repeat(200)}\t03.04.1980`, 'Mooskamp , Jorin\nHauptstr. 12a\n25813 HUSUM', 'Fahrer | T. Mooskamp, Kunde:Sandkuhl', 'GEMA 120,00 EUR\tDr. Henrike (Tjark) Mooskamp zahlt.']) { const r = v(x); assert.ok(!r.leck && !/Jorin|Mooskamp|MOOSKAMP|Henrike|Sandkuhl|Tjark/.test(r.text), 'Name geht weiter: ' + JSON.stringify(r.text)); assert.equal(M.torBauen(P, { ...LEER, eintraege: [] }).zurueck(r.text, r.map).text.replace(/\t/g, ' '), x.replace(/\t/g, ' '), 'Rückweg ' + x); }
  for (const x of ['Empfänger: GEMA 120,00 EUR', 'Absender: Agentur für Arbeit', 'Empfänger: ADAC', 'Name: k. A.', 'Name des Artikels: Bohrhammer', 'Kunde: Agentur für Arbeit', '84,20 Euro, Dr. med. dent.']) assert.equal(v(x).text, x, 'bleibt lesbar: ' + v(x).text);
  { const x = 'Kette ' + Array(28).fill('Ab').join('-') + ' Ende', t0 = performance.now(), r = v(x); assert.ok(!r.leck && performance.now() - t0 < 3000, 'Kette aus Bindestrichen: schnell'); }
  { const t = M.torBauen(P, { ...LEER, eintraege: [] }), r = t.verdecken('Sehr geehrte Frau Mooskamp, Konto'); assert.match(r.text, /, Konto$/, 'Konto bleibt lesbar'); const q = t.verdecken('Konto 12 und Karte', r.map); assert.ok(!q.leck, 'Konto sperrt den nächsten Text nicht'); }
  // „00 EUR Dr.“ sah aus wie „12 Main Dr.“ (Drive) und verdeckte die Anrede, an der der Name dahinter hängt
  const F = await import(pathToFileURL(join(ordner, 'pro-copilot-fremd.mjs')).href); assert.deepEqual(F.fremdeFunde('GEMA 120,00 EUR Dr. Oke Wolf', 'auto').filter((x) => x.art === 'ADRESSE'), [], 'bleibt lesbar: Betrag vor „Dr.“'); assert.ok(F.fremdeFunde('Dear Mr Mockford,\nplease write to 12 Main Dr, Springfield and pay', 'auto').some((x) => x.art === 'ADRESSE'), 'Drive bleibt eine Anschrift');
});

teil('U', 'Titel und Rückweg: jeder ausgegebene Platzhalter steht in der Zuordnung, und zurück kommt genau das Original – normal und GROSS, kurze und lange Zeile, zwei Texte im selben Gespräch', async () => {
  const { P, M } = await laden(), tor = () => M.torBauen(P, { ...LEER, eintraege: [] }), F = ['Wert', 'Posten', 'Zelle'], viel = (n) => Array.from({ length: n }, (_, i) => F[i % 3]).join(' '), zwei = 'Frau Tilda Osterloh zahlt an Herrn Dr. Jorin Mooskamp.';
  const fehler = [], offen = [], pruefe = (x, name) => { const t = tor(), e = t.verdecken(x), f = t.verdecken(zwei, e.map); if (e.leck || f.leck) fehler.push(`gesperrt (${e.leck || f.leck}): ${x.slice(-70)}`);
    else if (ohneZuordnung(e).length || ohneZuordnung(f).length) fehler.push('ohne Zuordnung: ' + e.text.slice(-120)); else if (t.zurueck(e.text, f.map).text !== x || t.zurueck(f.text, f.map).text !== zwei) fehler.push('Rückweg: ' + t.zurueck(e.text, f.map).text.slice(-120));
    if (name && new RegExp(name, 'i').test(e.text.replace(/⟦[^⟧]*⟧/g, ''))) offen.push(e.text.slice(-120)); };
  for (const titel of ['', 'Dr.', 'Prof.', 'Prof. Dr. med.', 'Dr. med. dent.', 'Dr. rer. nat.', 'Dr. jur.', 'PD Dr.', 'Priv.-Doz. Dr.', 'Dipl.-Ing.', 'Dr.-Ing.', 'Dr. h. c.', 'Mag.', 'Dr']) for (const anrede of ['Frau', 'Herrn', '']) for (const name of ['Solveig Brahmstedt', 'Oke Koch', 'Heydekamp', 'H. Wolf']) for (const danach of ['', '\nAm Markt 3\n25813 Husum', ' zahlt.']) for (const gross of [false, true]) {
    if (!titel && !anrede) continue; let x = [anrede, titel, name].filter(Boolean).join(' ') + danach; if (gross) x = x.toUpperCase(); pruefe(x, name.split(' ').pop()); if (danach === ' zahlt.') pruefe(`${viel(130)} ${x} ${viel(80)}`, name.split(' ').pop()); }
  for (let n = 85; n < 320; n += 3) pruefe(`${viel(n)} Frau Dr. Solveig Brahmstedt ${viel(90)}`, 'Brahmstedt');
  assert.deepEqual(fehler.slice(0, 5), [], 'Titel im Rückweg'); assert.deepEqual(offen.slice(0, 5), [], 'Name hinter dem Titel bleibt lesbar');
  const t = tor(), a = t.verdecken('HERRN DR. OKE KOCH\nAM MARKT 3\n25813 HUSUM'), b = t.verdecken('Frau Solveig Brahmstedt zahlt.', a.map); assert.equal(t.zurueck(a.text, b.map).text, 'HERRN DR. OKE KOCH\nAM MARKT 3\n25813 HUSUM', 'kein fremder Name im ersten Text'); assert.match(a.text, /^HERRN DR\. ⟦/, 'Titel bleibt lesbar');
  for (const x of ['C. H. BECK VERLAG', 'MED. VERSORGUNG', 'Dr. med. dent.', 'POL. KENNZEICHEN fehlt']) assert.equal(tor().verdecken(x).text, x, 'kein Name: ' + x);
  { const t0 = performance.now(); tor().verdecken('Dr. '.repeat(10000)); assert.ok(performance.now() - t0 < 8000, 'viele Titel hintereinander: schnell'); }
  assert.ok(tor().verdecken('Herrn Prof. Dr. Oke\nWolf wohnt hier').text.search(/Oke|Wolf/) < 0, 'Name über den Zeilenumbruch');
  assert.ok(tor().verdecken('Herrn Prof. Dr. Kolborn\nWalden wohnt hier').text.search(/Kolborn|Walden/) < 0, 'unbekannter Name über den Zeilenumbruch');
});
teil('2', 'Zweimal verdeckt (Seite oder Dokument als Umfang): kein Platzhalter steht für einen anderen, die Antwort zeigt die echte Anschrift', async () => {
  const { P, M } = await laden(), { auftragFahren } = await import(pathToFileURL(join(ordner, 'pro-copilot-lauf.mjs')).href), W = 'Lindenweg 4a, 20415 Tönning';
  const kette = (m) => Object.entries(m).filter(([k, v]) => typeof v === 'string' && k !== v && /⟦[A-Z][A-Z0-9_]*-\d+⟧/.test(v));
  for (const feld of ['Anschrift', 'Adresse', 'Straße', 'Lieferanschrift', 'Mietobjekt']) for (const wert of [W, 'Lindenweg 4a', 'LINDENWEG 4A, 20415 TÖNNING']) {
    const kern = M.torBauen(P, { ...LEER, eintraege: [] }), tor = { ...kern, verdecken: (t, m, dok, eigen) => kern.verdecken(t, m, dok, { eigen: !!eigen }) }, text = `Frau Ida Wiese\n${feld}: ${wert}\nBitte melden Sie sich.`, hinaus = [];
    const r = await auftragFahren({ bote: { async sende(q) { const x = JSON.stringify(q.messages); hinaus.push(x); const tok = (x.match(new RegExp(feld + ': (⟦[^⟧]*⟧(?:, ⟦[^⟧]*⟧)*)')) || [])[1]; return { content: [{ type: 'text', text: `Es ist ${tok}.` }], stop_reason: 'end_turn', usage: {} }; } }, modell: 'claude-opus-5-5', modus: 'maske', verlauf: [], verlaufMerk: new Map(), map: {}, frage: 'Wie ist die Anschrift?', lage: 'x', tor, anweisung: () => [], grenzeAuftragEur: 9, tagRestEur: 9, zuschnitt: { werkzeuge: [] }, umfang: [{ kennung: 'D1', titel: 'Scan.pdf', text }] });
    assert.ok(hinaus.length && !/Lindenweg|Tönning|Wiese/i.test(hinaus.join('')), 'nichts lesbar hinaus: ' + feld); assert.deepEqual(kette(r.map), [], `${feld}: Platzhalter steht für Platzhalter`); assert.ok(Object.values(r.map).filter((v) => v === wert).length <= 1, `${feld}: dieselbe Angabe hat einen zweiten Platzhalter`);
    assert.equal(tor.zurueck((hinaus[0].match(new RegExp(feld + ': (⟦[^⟧]*⟧(?:, ⟦[^⟧]*⟧)*)')) || [])[1], r.map).text, wert, `${feld}: Rückweg`);
  }
  // Der Wert enthält einen Platzhalter nur: Anrede und Name ohne Straße daneben. Der ganze Text muss zeichengenau zurückkommen, in beiden Nachrichten.
  for (const text of ['Anschrift: Herrn Malte Koch\nTelefon: 04841 123456', 'Anschrift: Frau Ida Wiese\n\nLindenweg 4\n\n20415 Tönning', 'Adresse: Frau Ida Wiese', 'Adresse: Herr Koch, siehe Anlage', 'Straße: Frau Ida Wiese', 'Anschrift: c/o Ida Wiese, Ida Wiese, Lindenweg 4, 20415 Tönning']) {
    const kern = M.torBauen(P, { ...LEER, eintraege: [] }), ein = kern.verdecken(text), zwei = kern.verdecken(ein.text, ein.map, null, { eigen: true }), drei = kern.verdecken(zwei.text, zwei.map, null, { eigen: true });
    for (const [n, x] of [ein, zwei, drei].entries()) { assert.ok(!x.leck, 'nicht gesperrt: ' + text); assert.deepEqual(kette(x.map), [], `gemischt, Durchgang ${n + 1}: Platzhalter steht für Platzhalter`); assert.equal(kern.zurueck(x.text, x.map).text, text, `gemischt, Durchgang ${n + 1}: Rückweg`); }
  }
});
teil('V', 'Besondere Leerzeichen, zerlegte Umlaute und unsichtbare Zeichen: verdeckt wie gewöhnlich geschrieben', async () => {
  const { P, M } = await laden();
  for (const x of ['IBAN DE89\u00a03704\u202f0044\u00a00532 0130 00', 'Frau Jana Mu\u0308ller', 'Frau Mu\u0308ller-Lu\u0308denscheidt', 'A\u00a0123\u2009456\u00a0780', 'Tel.\u00a00171\u202f234\u00a056\u200978', 'Am Alten\u00a0Markt\u20097, 25813\u00a0Husum', 'geboren\u00a0am\u200903.04.1980']) {
    const r = M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x); assert.ok(!r.leck && !/DE89|3704|Jana|M\S*ller|denscheidt|456|0171|Markt|Husum|1980/.test(r.text), 'Sonderzeichen: ' + JSON.stringify(r.text)); }
});
teil('W', 'Kurze Namen, die wie Titel aussehen („Phil“, „Pol“, „Mag“): verdeckt hinter Beschriftung, aus „Meine Angaben“, als eigener Eintrag und wieder im selben Text', async () => {
  const { P, M } = await laden(), zwei = 'Sehr geehrter Herr Dr. phil. Koch, Dipl.-Ing. Wolf und Frau Dr. med. Mooskamp zahlen.', offen = [], fehler = [];
  const lauf = (weg, x, name, profil = {}) => { const t = M.torBauen(P, { ...LEER, eintraege: [], ...profil }), r = t.verdecken(x), q = t.verdecken(zwei, r.map); if (r.leck || q.leck) fehler.push(`gesperrt, ${weg}: ${x} (${r.leck || q.leck})`); else if (ohneZuordnung(r).length || (weg !== 'Eintrag' && t.zurueck(r.text, q.map).text !== x)) fehler.push(`Rückweg, ${weg}: ${x} → ${r.text}`);
    if (new RegExp(`(?<!\\p{L})${name}(?!\\p{L})`, 'iu').test(r.text.replace(/⟦[^⟧]*⟧/g, '⟦⟧'))) offen.push(`${weg}: ${JSON.stringify(x)} → ${JSON.stringify(r.text)}`); };
  const saetze = ['# fehlt am Montag in der Schule.', 'Heute kommt # zu uns.', 'Frau # zahlt.', 'Herr # zahlt.', 'Sehr geehrte Frau #,', 'Sehr geehrter Herr Dr. #,'];
  for (const n of ['Phil', 'Pol', 'Vet', 'Mag', 'Ing', 'Jur', 'Nat', 'Med', 'Dent', 'Hum', 'Mult', 'Agr', 'Rer', 'Doz', 'Priv', 'Rosa']) for (const name of [n, n.toUpperCase()]) {
    for (const l of /^(?:MAG|ING)$/.test(name) ? ['Vorname: #'] : ['Kind: #', 'Vorname: #']) lauf('Beschriftung', l.replace('#', name), n);
    for (const f of saetze) { const x = f.replace('#', name), a = name === n; if (a) lauf('Meine Angaben', x, n, { personen: [`${n} Osterloh`] }); lauf('Eintrag', x, n, { eintraege: [M.eintragSauber({ id: 'e1', text: n })] }); if (a) lauf('im selben Text', `${n} Osterloh\nFliederweg 9\n25813 Husum\n\n${x}`, n); if (/^(?:Frau|Herr|Sehr)/.test(x)) lauf('Anrede', x, n); } }
  // Wer „Dr“, „Prof“ oder „Frau“ selbst einträgt, meint es so
  for (const n of ['Dr', 'Prof', 'Frau']) lauf('Eintrag', `Heute kommt ${n} zu uns.`, n, { eintraege: [M.eintragSauber({ id: 'e1', text: n })] });
  assert.match(M.torBauen(P, { ...LEER, eintraege: [] }).verdecken('Frau PROF zahlt.').text, /^Frau ⟦NAME-1⟧ zahlt\.$/, 'PROF ohne Punkt und ohne Namen ist der Name');
  assert.deepEqual(offen.slice(0, 6), [], 'kurzer Name lesbar'); assert.deepEqual(fehler.slice(0, 6), [], 'kurzer Name: Rückweg oder gesperrt');
  assert.match(M.torBauen(P, { ...LEER, eintraege: [] }).verdecken('Herrn Prof. Dr. phil. Phil Osterloh, Dr. med. dent. Oke Wolf').text, /^Herrn Prof\. Dr\. phil\. ⟦.*, Dr\. med\. dent\. ⟦/, 'Titelkette bleibt lesbar');
});
teil('X', 'Jede Regel für sich: Beispiele, die nur die eine Regel fängt (Gegenproben), und Straßen aus zwei Wörtern', async () => {
  const { P, M } = await laden(), v = (x) => M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x);
  for (const [was, x, weg] of [
    ['Name in der letzten Spalte', 'Objekt 4\tTilda Sandkuhl\nLindenweg 3\n25813 Husum', /Tilda|Sandkuhl/], ['Name vor der Anschrift', 'WOLF; IM WINKEL 9, 25813 HUSUM', /WOLF/], ['Name vor der Anschrift', 'Henrike  WOLF\nAm Markt 3\n25813 HUSUM', /Henrike|WOLF/], ['Name vor der Anschrift', 'NAT MÜLLER, HERRN HEYDEKAMP, JORIN OP DE BARG 9, 66386 ST. INGBERT', /MÜLLER|HEYDEKAMP|JORIN/], ['zwei Zeilen unter „Name:“', 'Name:\nBERIT\nSTEIN', /BERIT|STEIN/],
    ['hinter der Beschriftung', 'Empfänger:\nBerit\nMooskamp\tGuten Tag', /Berit|Mooskamp/], ['hinter der Beschriftung', 'Absender | Wolf , Berit\tZahlbar bis 15.01.2027', /Wolf|Berit/],
    ['Adelswort', 'Herrn de la Cruz', /Cruz/], ['Adelswort', 'Frau ten Brink zahlt.', /Brink/], ['GROSS', 'FRÄULEIN BERIT OSTERLOH', /BERIT|OSTERLOH/], ['GROSS', 'FRAU BERIT HENRIKE TILDA OSTERLOH ZAHLT', /BERIT|TILDA|OSTERLOH/],
    ['Ort in GROSS', '25813 HUSUM', /HUSUM/], ['Beschriftung hinter einem Namen', 'Eltern Müller, Lio Rechnung an   Henrike Mooskamp', /Henrike|Mooskamp/],
    ['Ort mit „St.“', 'Er wohnt in 66386 St. Ingbert.', /66386|Ingbert/], ['Beschriftung mitten in der Zeile', 'für Kunde: LIO WOLF', /LIO|WOLF/], ['mehrere Beschriftungen', 'Kunde Berit Osterloh\nMieter Oke\nFahrer Lio\nHalter Jorin', /Berit|Osterloh|Oke|Lio|Jorin/],
  ]) { const r = v(x); assert.ok(!r.leck && !weg.test(r.text), `Regel ${was}: ` + JSON.stringify(r.text)); }
  assert.equal(v('Fahrer: Kennzeichen: NF').text, 'Fahrer: Kennzeichen: NF', 'Regel leeres Formular');
  assert.equal(v('Fahrer: Fahrzeug: NF').text, 'Fahrer: Fahrzeug: NF', 'Regel leeres Formular');
  for (const strasse of ['Alter Markt', 'Alte Schulstraße', 'Großer Kamp', 'Kleine Freiheit', 'Lange Reihe', 'Hohe Bleichen', 'Drei Eichen', 'Kahler Berg', 'Neuer Weg']) for (const f of ['Tilda Sandkuhl\n# 3\n25813 Husum', 'Tilda Sandkuhl, # 3, 25813 Husum', '# 3, 25813 Husum']) for (const gross of [false, true]) {
    let x = f.replace('#', strasse); if (gross) x = x.toUpperCase(); const r = v(x); assert.ok(!r.leck && !new RegExp(`${strasse.replace(' ', '|')}|Tilda|Sandkuhl|Husum`, 'i').test(r.text.replace(/⟦[^⟧]*⟧/g, '')), 'Straße aus zwei Wörtern: ' + JSON.stringify(r.text)); }
});
const zweiTexte = (M, P, x, zwei = 'Der Vertrag endet im Mai.') => { const t = M.torBauen(P, { ...LEER, eintraege: [] }), r = t.verdecken(x), q = t.verdecken(zwei, r.map); return { r, ok: !r.leck && !q.leck && !ohneZuordnung(r).length && t.zurueck(r.text, q.map).text === x }; };
teil('Y', 'Rufnummern ohne Stichwort: am Satzende hinter Datum und Zahl, ohne Leerzeichen davor, mit Klammern; IBAN, Karte, Aktenzeichen und Beträge nicht neu verdeckt', async () => {
  const { P, M } = await laden(), offen = [], fehler = [], N = ['04321 987654', '04321/987654', '0171 9876543', '(04321) 987654', '+49 (0) 171 9876543', '04321 / 98 76 54'];
  const VOR = ['Anna, ', '- ', 'am 03.01.2027 ', 'Nr. 12 ', 'Kd-Nr. 4711, ', '2027-01-03 ', '3. Januar 2027 ', 'um 9:30 ', 'melden,', 'melden;', 'Handy-', 'Büro/', 'Fax', '03.01.2027/', '04321 555111/', 'ruf('], NACH = ['.', '. Danke.', '!', ' an.', ',', '', ')', ' 12,00 EUR'];
  for (const v of VOR) for (const n of N) for (const h of NACH) { const x = v + n + h, { r, ok } = zweiTexte(M, P, x); if (!ok) fehler.push(x); if (/98 ?76/.test(r.text)) offen.push(`${x} → ${r.text}`); }
  assert.deepEqual(offen.slice(0, 6), [], 'Rufnummer lesbar'); assert.deepEqual(fehler.slice(0, 6), [], 'Rufnummer: Rückweg');
  for (const x of ['Karte 4111 0011 2233 4455.', 'Rechnung RE-0123 456789.', 'Betrag 1,0123456789', 'Az. 12/0236/2026', 'Zeitraum 01-02-2026/03-04-2026', 'Raum 312 05.01.2027.', 'Version 0123.45678', 'Artikel 0431.12345', 'EAN 4006381333931', 'Betrag 1.234.567,89 EUR']) assert.doesNotMatch(M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x).text, /TELEFON/, 'keine Rufnummer: ' + x);
  for (const x of ['0171 9876543. ', '5,0171 ', '+49 4321 555111/', '0 4 3 ']) { const t0 = performance.now(); M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x.repeat(2000)); assert.ok(performance.now() - t0 < 8000, 'lange Kette: ' + x); }
});
teil('Z', 'Namen unter dem Gruß, in der Anrede, als Unterschrift, mit Beruf, mit „von“, in GROSS und in Zeilen aus Beschriftung und Wert; Rollen, Firmen und Überschriften bleiben lesbar', async () => {
  const { P, M } = await laden(), offen = [], fehler = [];
  const pruefe = (x, weg) => { const { r, ok } = zweiTexte(M, P, x); if (!ok) fehler.push(`${x} → ${r.leck || r.text}`); if (weg.some((w) => new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, 'iu').test(r.text.replace(/⟦[^⟧]*⟧/g, '#')))) offen.push(`${JSON.stringify(x)} → ${JSON.stringify(r.text)}`); };
  for (const [v, n] of [['Ulf', 'von Brahmstedt'], ['Ilse', 'de Vries'], ['Berit', 'Osterloh'], ['Oke', 'von der Heyde']]) { const N = n.split(' ').pop(), weg = [v, N];
    for (const g of ['Mit freundlichen Grüßen\n', 'Mit freundlichen Grüßen\n\n', 'Viele Grüße,\n', 'Hochachtungsvoll\n', 'Mit freundlichen Grüßen\ni. A. ', 'Beste Grüße aus Husum\n']) pruefe(`${g}${v} ${n}`, weg);
    for (const x of [`Name: ${v} ${n}`, `Lieber ${v} ${n},`, `Mein Sohn heißt ${v} ${n}.`, `Ich heiße ${v} ${n}.`, `RA ${v} ${N}`, `Rechtsanwalt ${v} ${n} schreibt`, `${v} ${n}        Okka Tiedemann\nVermieter        Mieterin`, `Mit freundlichen Grüßen\n${v} ${n} / Okka Tiedemann`]) pruefe(x, [...weg, 'Okka', 'Tiedemann']);
    pruefe(`Hallo ${v},\nwie geht es dir? ${v} kommt morgen.`, [v]); pruefe(`Meine Tochter ${v} ist krank.`, [v]); pruefe(`Liebe ${v}, lieber Phil,`, [v, 'Phil']); pruefe(`Kunde | ${v} | Mieter | Oke | Fahrer | Lio`, [v, 'Oke', 'Lio']); pruefe(`Kunde\t${v}\tMieter\tOke\tFahrer\tLio`, [v, 'Oke', 'Lio']); if (n.includes(' ')) { pruefe(`${v} ${n}`.toUpperCase(), weg); pruefe(`Name: ${n}`, [N]); pruefe(`Antrag\tName, Vorname: ${n}, ${v}`, weg); } }
  for (const [x, ...weg] of [['Peter Fliederweg 9, 25813 Husum\nPeter zahlt.', 'Peter', 'Fliederweg'], ['NAME, VORNAME\tVET', 'VET'], ['Frau Dr. phil. Berit Osterloh Haus', 'Berit', 'Osterloh'], ['RA KOCH', 'KOCH']]) pruefe(x, weg);
  { const r = M.torBauen(P, { ...LEER, eintraege: [M.eintragSauber({ id: 'e1', text: 'Dr' })] }).verdecken('FRAU DR. KOCH'); assert.doesNotMatch(r.text, /KOCH/, 'eigener Eintrag „Dr“: der Name dahinter'); }
  assert.deepEqual(offen.slice(0, 6), [], 'Name lesbar'); assert.deepEqual(fehler.slice(0, 6), [], 'Name: Rückweg oder gesperrt');
  for (const x of ['Mit freundlichen Grüßen\nStadtwerke Musterstadt', 'Mit freundlichen Grüßen\nIhre Hausverwaltung', 'Mit freundlichen Grüßen\nIhr Serviceteam', 'Viele Grüße aus Husum', 'Liebe Kundinnen und Kunden,', 'Liebe Nachbarn,', 'Hallo Team,', 'Liebe Grüße', 'Das heißt Kündigung zum 31.01.', 'für mein Kind Kindergeld beantragen', 'Meine Frau ist krank.', 'KÜNDIGUNG VON MIETVERTRÄGEN', 'RÜCKGABE VON GERÄTEN', 'ÄNDERUNG DER MIETE', 'Rechtsanwalt Gebühr 80,00 EUR', 'Zahnarzt Rechnung', 'Name: unbekannt', 'Kunde | Menge | Mieter | Preis', 'Vermieter        Mieterin', 'Konto_2026_12_23.pdf']) assert.equal(M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x).text, x, 'bleibt lesbar: ' + x);
  for (const x of ['Hallo Jo Müller-Lüdtke, Li Testfeld und Testfeld, Li!', 'Lieber Testfeld, Li,', 'Mit freundlichen Grüßen\nTestfeld, Li']) { const r = M.torBauen(P, { ...LEER, eintraege: [M.eintragSauber({ id: 'e1', text: 'Li Testfeld' }), M.eintragSauber({ id: 'e2', text: 'Jo Müller-Lüdtke' })] }).verdecken(x); assert.ok(!r.leck && !/Testfeld|Lüdtke|Li(?!eb)/.test(r.text.replace(/⟦[^⟧]*⟧/g, '')), 'eigener Name, Nachname vorn: ' + JSON.stringify([r.text, r.leck])); }
  for (const w of ['Lieferadresse', 'Rechnungsadresse', 'Wohnadresse', 'Anschrift', 'Objekt', 'Baustelle', 'Einsatzort']) for (const gross of [false, true]) for (const f of ['# Fliederweg 9', 'Die # Goethestraße 101', '#\nAm Markt 3\n25813 Husum', 'Tilda Sandkuhl, # Fliederweg 9, 25813 Husum']) {
    let x = f.replace('#', w); if (gross) x = x.toUpperCase(); const { r, ok } = zweiTexte(M, P, x, `${w} bleibt gleich.`), k = r.text.replace(/⟦[^⟧]*⟧/g, '#'); assert.ok(ok && new RegExp(w, 'i').test(k), 'Beschriftung der Anschrift bleibt lesbar: ' + JSON.stringify(r.text)); assert.doesNotMatch(k, /flieder|goethe|markt|husum|sandkuhl/i, 'Anschrift hinter der Beschriftung: ' + JSON.stringify(r.text)); }
  // Befunde der unabhängigen Prüfung (23.12.2026): Verträge mit Unterschriftszeile, lange Zeile unter dem Gruß, Anreden an Gruppen, Tabellenköpfe
  for (const x of ['Vermieter        Mieter', 'Vermieter Mieter', 'Vermieterin        Mieterin\nDer Untermieter zahlt.', 'Verkäufer        Käufer', 'Der Vermieter und der Mieter schließen diesen Vertrag. Untermieter sind nicht erlaubt.\nVermieter        Mieter', 'Pflichten        Rechte\nVermieter        Mieter', 'Eigentümer | Anteil | Mieter | Preis', 'WIDERRUF VON VERTRÄGEN', 'TOUR DE FRANCE', 'RÜCKGABE VON DER NORDSEE', 'Er heißt Flur.', 'Der Name ist Programm.', 'Artikel 0171234567', ...['Miteigentümer', 'Anwohner', 'Radfahrer', 'Feuerwehr', 'Senioren', 'Fahrgäste', 'Bürgerinnen und Bürger', 'Studierende', 'Interessierte', 'Klöppelfreundinnen'].map((g) => `Liebe ${g},\nalle ${g} zahlen.`)]) { const { r, ok } = zweiTexte(M, P, x, 'Der Mieter und der Käufer zahlen. Viele Grüße'); assert.equal(r.text, x, 'bleibt lesbar: ' + x); assert.ok(ok, 'Vertrag: Rückweg oder gesperrt: ' + x); }
  for (const [x, ...weg] of [['Berit Osterloh        Wolf, Oke\nVermieter        Mieter', 'Berit', 'Osterloh', 'Wolf', 'Oke'], ['Mit freundlichen Grüßen\nStadtwerke Husum GmbH, Am Markt 3, 25813 Husum, Sitz der Gesellschaft Husum, Geschäftsführerin Berit Osterloh', 'Berit', 'Osterloh'], ['LIEBE BERIT,', 'BERIT'], ['Mein lieber Oke,', 'Oke'], ['Mein Sohn, Phil, ist krank.', 'Phil'], ['NAME: VON BERG', 'BERG'], ['Hallo Berit, Az. 53/593/71407', 'Berit', '71407'], ['Herr Käufer zahlt', 'Käufer'], ['RA Wolf, Nat schreibt', 'Wolf', 'Nat']]) { const { r, ok } = zweiTexte(M, P, x); assert.ok(ok, 'Prüfung, Rückweg: ' + x); for (const w of weg) assert.ok(!r.text.includes(w), `Prüfung: ${w} lesbar in ${JSON.stringify(r.text)}`); }
  { const r = M.torBauen(P, { ...LEER, eintraege: [] }).verdecken('Liebe Klöppel,\ndie Klöppel zahlt.'); assert.equal(r.text, 'Liebe ⟦NAME-1⟧,\ndie Klöppel zahlt.', 'unbekanntes Wort der Anrede wird nicht gelernt'); }
  assert.ok(!zweiTexte(M, P, 'Versicherte:  B. Heydekamp\nName   Wolf , Phil', 'Name:  Mooskamp').r.text.includes('Wolf') && zweiTexte(M, P, 'Versicherte:  B. Heydekamp\nName   Wolf , Phil', 'Name:  Mooskamp').ok, 'das Wort „Name“ sperrt den nächsten Text nicht');
});
teil('a', 'Letzte Runde für 1.0.34: Name hinter Behörde oder Firma vor der Anschrift, ganze Wörter, Vornamen lernen, Rolle als Nachname, zwei Grüße, geklebte Unterschriften', async () => {
  const { P, M } = await laden(), pruefe = (x, weg, bleibt = []) => { const { r, ok } = zweiTexte(M, P, x), k = r.text.replace(/⟦[^⟧]*⟧/g, '#'); assert.ok(ok, 'Runde: Rückweg oder gesperrt: ' + JSON.stringify([x, r.text, r.leck])); for (const w of weg) assert.ok(!new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, 'iu').test(k), `Runde: ${w} lesbar in ${JSON.stringify(r.text)}`); for (const w of bleibt) assert.ok(k.includes(w), `Runde: ${w} fehlt in ${JSON.stringify(r.text)}`); };
  for (const amt of ['Finanzamt Husum', 'Stadtwerke Husum', 'Nordlicht Energie GmbH']) for (const n of ['Berit Osterloh', 'Oke von Wolf', 'Yusuf Kaya']) for (const g of [false, true]) { const f = (x) => (g ? x.toUpperCase() : x); pruefe(f(`${amt} ${n} Fliederweg 9 25813 Husum`), [...n.split(' ').filter((x) => x !== 'von'), 'Fliederweg', '25813'], [f(amt)]); }
  pruefe('Stadtwerke Husum Am Markt 3 25813 Husum', ['Markt', '25813'], ['Stadtwerke Husum']); pruefe('Wohnadresse Am Markt 3, 25813 Husum', ['Markt'], ['Wohnadresse']);
  for (const x of ['Hauptwohnort: Husum\nWohnort: Husum', 'Vertragsnummer: 1\nMietvertragsnummer', 'Versicherungsnummer:\nKrankenversicherungsnummer', 'Zählernummer:\nStromzählernummer']) { const { r, ok } = zweiTexte(M, P, x); assert.ok(ok, 'ganze Wörter: ' + JSON.stringify(r.text)); assert.equal(r.text, x, 'ganze Wörter'); }
  for (const v of ['Yusuf', 'Aylin', 'Mathis', 'Levke', 'Tomke', 'Wulfhild']) pruefe(`Liebe ${v},\n${v} kommt morgen. Ich rufe ${v} an.`, [v]);   // „Wulfhild“ steht in keiner Liste: das Verb in der Einzahl verrät den Namen
  for (const [x, ...weg] of [['Mit freundlichen Grüßen\nBerit Pächter', 'Berit', 'Pächter'], ['Name: Pächter', 'Pächter'], ['Dr. Eigentümer', 'Eigentümer'], ['Name: Oke Mieter', 'Oke', 'Mieter'], ['Viele Grüße\nLio Wolf        Mit freundlichen Grüßen\nTilda WOLF', 'Lio', 'Tilda', 'Wolf'],
    ['Er zahlt.\tHenrike Mag   Nat Kruthoff\nVermieterin   Mieterin', 'Henrike', 'Mag', 'Nat', 'Kruthoff'], ['Kruthoff , Tilda   Jorin HEYDEKAMP\nVermieterin   Mieterin, Rechnungsdatum: 02.12.2026', 'Kruthoff', 'Tilda', 'Jorin', 'Heydekamp'], ['Heydekamp        Jorin Müller\nKäufer        Verkäufer\tz. Hd. Frau Wolf', 'Heydekamp', 'Jorin', 'Müller'], ['Vermieter / Mieter Lio Osterloh Tilda KRUTHOFF\nVermieterin Mieterin', 'Lio', 'Osterloh', 'Tilda', 'Kruthoff'],
    ['Lindenweg 3, 25813 HUSUM, Jorin Müller\tBerit von Sandkuhl\nVermieter\tMieterin', 'Jorin', 'Müller', 'Berit', 'Sandkuhl', '25813'], ['Rechnungsnummer: 0171234567', '0171234567'], ['Raum 312 04841 - 77 31 20.', '77 31 20']]) pruefe(x, weg);
  for (const x of ['Liebe Mandanten,', 'Liebe Wähler,', 'Liebe Förderer,', 'Liebe Konfirmanden,']) assert.equal(M.torBauen(P, { ...LEER, eintraege: [] }).verdecken(x).text, x, 'Runde: Gruppe bleibt lesbar');
});
// Der Zufallsvergleich über den ganzen Weg des Gesprächs: Umfang, drei Nachrichten, jede Unterlage läuft mehrmals durch die Maske. Der gestellte Claude schickt die Unterlage genau so zurück.
teil('b', 'Zufallsvergleich im Gespräch: Umfang und drei Nachrichten, die Antwort zeigt die Unterlage Zeichen für Zeichen, kein Platzhalter steht für einen anderen', async () => {
  const { P, M } = await laden(), { auftragFahren } = await import(pathToFileURL(join(ordner, 'pro-copilot-lauf.mjs')).href), { korpus, lesbar } = await import('./maske-vergleich/korpus.mjs'), falsch = [], ketten = [], zu = []; let nachrichten = 0, offen = 0, geheim = 0;
  for (const l of [korpus(600, 1501), korpus(600, 1502, true)]) for (let i = 0; i < l.length; i += 2) {
    const kern = M.torBauen(P, { ...LEER, eintraege: [] }), tor = { ...kern, verdecken: (t, m, dok, eigen) => kern.verdecken(t, m, dok, { eigen: !!eigen }) }, merk = new Map(); let verlauf = [], map = {};
    for (const [frage, u] of [['Was steht darin?', l[i]], [`Und hier? ${l[i].text.split('\n')[0].slice(0, 60)}`, l[i + 1]], ['Noch einmal das erste.', l[i]]]) { nachrichten++; let raus = '';
      const r = await auftragFahren({ bote: { async sende(q) { const c = q.messages.at(-1).content, x = typeof c === 'string' ? c : c.map((b) => b.text || '').join(''); raus = (/<umfang[^>]*>\n([\s\S]*)\n<\/umfang>/.exec(x) || [])[1] || ''; return { content: [{ type: 'text', text: raus || 'leer' }], stop_reason: 'end_turn', usage: {} }; } },
        modell: 'claude-opus-5-5', modus: 'maske', verlauf, verlaufMerk: merk, map, frage, lage: 'x', tor, anweisung: () => [], grenzeAuftragEur: 9, tagRestEur: 9, zuschnitt: { werkzeuge: [] }, umfang: [{ kennung: 'D1', titel: 'Brief', text: u.text }] });
      verlauf = r.verlauf; map = r.map; if (r.ende !== 'fertig' || !raus) { zu.push(`${r.ende} ${r.meldung}: ${JSON.stringify(u.text)}`); break; }
      if (r.antwort.trim() !== `Titel: Brief\n${u.text}`.trim()) falsch.push(`${JSON.stringify(u.text)} → ${JSON.stringify(r.antwort)}`);
      const k = Object.entries(map).find(([a, v]) => typeof v === 'string' && a !== v && /⟦[A-Z][A-Z0-9_]*-\d+⟧/.test(v)); if (k) ketten.push(`${k[0]} = ${k[1]}: ${JSON.stringify(u.text)}`); geheim += u.geheim.length; offen += lesbar({ text: raus }, u.geheim).length; } }
  assert.equal(nachrichten, 1800, 'alle Nachrichten gefahren'); assert.deepEqual(zu.slice(0, 3), [], 'Gespräch: gesperrt'); assert.deepEqual(ketten.slice(0, 3), [], 'Gespräch: Platzhalter steht für Platzhalter'); assert.deepEqual(falsch.slice(0, 3), [], 'Gespräch: Rückweg');
  if (process.env.ZEIGEN) console.log('GESPRÄCH', nachrichten, geheim, offen); assert.ok(offen < geheim * 0.04, `Gespräch, lesbar: ${offen} von ${geheim}`);
});
teil('c', 'Name direkt über Straße und Ort, auch wenn der Nachname ein gewöhnliches Wort ist oder etwas davor klebt; Behörde und Beschriftung bleiben lesbar', async () => {
  const { P, M } = await laden(), rein = (x) => { const { r, ok } = zweiTexte(M, P, x); assert.ok(ok, 'über der Anschrift: Rückweg oder gesperrt: ' + JSON.stringify([x, r.text, r.leck])); return r.text.replace(/⟦[^⟧]*⟧/g, '#'); };
  const ORTE = ['Achtern Diek 12\n20970 Husum', 'Siedlung 49a\n20464 Kappeln', 'Hinterm Deich 7\n25813 Husum', 'Am Markt 3\n25813 Husum', 'Lindenweg 4a, 20415 Tönning'];
  for (const o of ORTE) for (const g of [false, true]) { const f = (x) => (g ? x.toUpperCase() : x);
    for (const n of ['Malte Osterloh', 'Yusuf Markt', 'Oke Haus', 'Berit Hof', 'Wulfhild Post', 'Yusuf Kaya']) assert.match(rein(f(`${n}\n${o}`)), /^#\n#(?:\n|, )#$/, `über der Anschrift: ${n} / ${o}`);
    for (const davor of ['Vermieter Mieter ', 'Betrag 12,00 EUR\t', 'Siehe Anlage; ', 'Der Vertrag endet.      ']) { const k = rein(f(`${davor}Yusuf Post\n${o}`)); assert.doesNotMatch(k, /Yusuf|Post|Husum|Kappeln|Tönning/i, `über der Anschrift, geklebt: ${JSON.stringify(k)}`); assert.ok(k.startsWith(f(davor)), `davor bleibt lesbar: ${JSON.stringify(k)}`); } }
  assert.equal(rein('Vermieter Mieter WULFHILD HAUS\nSIEDLUNG 49A\n25813 HUSUM'), 'Vermieter Mieter #\n#\n#', 'über der Anschrift, geklebt, unbekannter Vorname');
  assert.doesNotMatch(rein('Oke Wolf\nAm Markt 3\n25813 Husum Wulfhild Haus\nLindenweg 3\n24999 Beispielhausen'), /Wulfhild|Haus(?!en)/, 'über der Anschrift: hinter einem Ort');
  // der Nachname geht hinter einem gefundenen Vornamen weiter; Unterschriften mit zwei Leerzeichen und mit abgekürztem Vornamen
  for (const [x, ...weg] of [['Rechnung an: Berit  MAG\n\nZahlbar sofort', 'Berit', 'MAG'], ['Herr Anna-Lena\nMooskamp zahlt.', 'Anna-Lena', 'Mooskamp'], ['Dr. Anna-Lena\nWolf zahlt.', 'Anna-Lena', 'Wolf'], ['RA Oke\nWolf schreibt', 'Oke', 'Wolf'], ['Vet  MÜLLER / P. Sandkuhl\nVermieter / Mieterin', 'Vet', 'MÜLLER', 'Sandkuhl'], ['Vet  Heydekamp   Mag\nVermieter   Mieter', 'Vet', 'Heydekamp']]) { const k = rein(x); for (const w of weg) assert.ok(!k.includes(w), `Name geht weiter: ${w} lesbar in ${JSON.stringify(k)}`); }
  for (const x of ['Stadtwerke Husum', 'Finanzamt Kappeln', 'Rathaus', 'Alter Markt', 'Altes Rathaus', 'Ihre Rechnung', 'Zweite Mahnung', 'Neue Anschrift', 'Empfänger', 'Großer Markt', 'Hohes Haus', 'Nordlicht Energie', 'Küsten Reisen']) for (const o of ORTE) assert.ok(rein(`${x}\n${o}`).startsWith(x + '\n#'), `bleibt lesbar: ${x} über ${o}`);
});
teil('Q', 'Grußformel mit „i. A.“ am Briefende: geht hinaus, nur der Name ist verdeckt', async () => {
  const { P, M } = await laden();
  for (const gruss of ['Viele Grüße', 'Freundliche Grüße']) for (const [vor, nach] of [['Treffen um 14:30\n', ''], ['Rechnung Nr. 4711 vom 03.12.2026\n\n', ''], ['', '\n\nAm 03.12.2026 um 14:30 schrieb Ida Wiese:']]) {
    const x = `${vor}${gruss}\ni. A. Peter Koch${nach}`, { r, ok } = zweiTexte(M, P, x); assert.ok(ok && !r.leck, 'Gruß gesperrt: ' + JSON.stringify([x, r.text, r.leck]));
    assert.ok(r.text.includes(gruss), 'Gruß bleibt lesbar: ' + JSON.stringify(r.text)); assert.doesNotMatch(r.text, /Peter Koch|Ida Wiese/, 'Name am Gruß: ' + JSON.stringify(r.text)); }
});
teil('d', 'Nummer mit Beschriftung unter zwei Beschriftungen („Vermieterin Mieterin⏎Steuer-ID …“): die Beschriftung ist kein Name, die Nummer geht verdeckt hinaus', async () => {
  const { P, M } = await laden(), offen = [], fehler = [];
  const NR = [[['Steuer-ID', 'Steuer-ID:', 'Steueridentifikationsnummer', 'IdNr.', 'Steuer-IdNr.', 'Steuernummer:', 'St.-Nr.'], ['12 345 678 901', '12345678901', '12.345.678.901', '21/815/08150']], [['SV-Nummer', 'Rentenversicherungsnummer'], ['65 170839 J 003']], [['Krankenversicherungsnummer'], ['A123456780', 'A 123 456 780']], [['USt-IdNr.'], ['DE 123 456 789']], [['IBAN'], ['DE89 3704 0044 0532 0130 00']], [['Kundennummer'], ['4711 22 33']], [['Telefon'], ['04321 987654']]];
  for (const kopf of ['Vermieterin Mieterin', 'Käufer Verkäufer', 'Auftraggeber Auftragnehmer', 'Absender Empfänger', 'Name Vorname', 'Vermieter   Mieter', 'Mieterin']) for (const [worte, nummern] of NR) for (const w of worte) for (const n of nummern) for (const s of [' ', '\n', '\t']) {
    const x = `${kopf}\n${w}${s}${n}`, { r, ok } = zweiTexte(M, P, x), k = r.text.replace(/⟦[^⟧]*⟧/g, '#'); if (!ok) fehler.push(JSON.stringify(x)); if ((k.match(/\d/g) || []).length) offen.push(`${JSON.stringify(x)} → ${JSON.stringify(r.text)}`); }
  assert.deepEqual(offen.slice(0, 5), [], 'Nummer unter zwei Beschriftungen lesbar'); assert.deepEqual(fehler.slice(0, 5), [], 'Nummer: Rückweg oder gesperrt');
  const v = (x) => zweiTexte(M, P, x).r.text.replace(/⟦[^⟧]*⟧/g, '#'); assert.equal(v('Vermieterin Mieterin\nSteuer-ID 12 345 678 901'), 'Vermieterin Mieterin\nSteuer-ID #', 'Beschriftung der Nummer bleibt lesbar');
  assert.equal(v('Vermieterin Mieterin\nBerit Osterloh Steuer-ID 12 345 678 901'), 'Vermieterin Mieterin\n# Steuer-ID #', 'Name vor der Beschriftung'); assert.equal(v('Name Telefon\nBerit 04321 987654'), 'Name Telefon\n# #', 'Name und Telefon in Spalten');
  assert.equal(v('Mieter: Taylor Swift'), 'Mieter: #', 'Nachname sieht aus wie eine Beschriftung');
});
teil('e', 'Namen unter den Rollen eines Vertrags („Käufer Verkäufer⏎Berit Wolf“), auch mit nur einem Leerzeichen, mehrere Zeilen und seltene Vornamen; Überschriften bleiben lesbar', async () => {
  const { P, M } = await laden(), v = (x) => { const { r, ok } = zweiTexte(M, P, x); assert.ok(ok, 'unter der Rolle: Rückweg oder gesperrt: ' + JSON.stringify([x, r.text, r.leck])); return r.text.replace(/⟦[^⟧]*⟧/g, '#'); };
  const KOPF = ['Käufer Verkäufer', 'Vermieterin Mieterin', 'Auftraggeber Auftragnehmer', 'Arbeitgeber Arbeitnehmer', 'Kreditgeber Kreditnehmer', 'Verpächter / Pächter', 'Käufer   Verkäufer', 'Käufer\tVerkäufer', 'Käuferin', 'Verkäufer:'];
  for (const h of KOPF) { for (const n of ['Berit Wolf', 'BERIT WOLF', 'Wolf, Berit', 'Berit von Wolf', 'B. Wolf', 'Berit Wolf Oke Sandkuhl', 'Tjorven Brahmstedt', 'Berit Wolf   Oke Sandkuhl', 'Berit Wolf\nOke Sandkuhl', '\nBerit Wolf']) { const k = v(`${h}\n${n}`); assert.ok(k.startsWith(h + '\n') && !/\p{L}/u.test(k.slice(h.length)), `Name unter der Rolle lesbar: ${JSON.stringify(k)}`); }
    assert.equal(v(`${h}\nBerit Wolf\nDer Preis beträgt 5 EUR.`), `${h}\n#\nDer Preis beträgt 5 EUR.`, 'der Satz darunter bleibt lesbar'); }
  for (const x of ['Pflichten Rechte', 'Haftung Gewährleistung', 'Neue Fassung', 'Stadtwerke Husum', 'Allgemeine Bestimmungen', 'Übergabe Besitz', 'Gelesen Verstanden', 'Nordlicht Energie', 'Der Preis beträgt 5 EUR']) for (const h of ['Käufer Verkäufer', 'Arbeitgeber Arbeitnehmer']) assert.equal(v(`${h}\n${x}`), `${h}\n${x}`, 'unter der Rolle bleibt lesbar');
});
teil('f', 'Tabellen mit „ – “, „ - “, „ / “, „ — “, „ · “, „|“, „;“ und Tabulator: Namen, Anschriften und Nummern weg, auch hinter Leerzeilen; Beträge und Sätze bleiben (28.12.2026)', async () => {
  const { P, M } = await laden(), v = (x) => { const { r, ok } = zweiTexte(M, P, x); assert.ok(ok, 'Strich-Tabelle: Rückweg oder gesperrt: ' + JSON.stringify([x, r.text, r.leck])); return r.text.replace(/⟦[^⟧]*⟧/g, '#'); };
  for (const q of [' – ', ' - ', ' / ', ' — ', ' · ', ' | ', '; ', '\t']) {
    const t = (...z) => z.map((x) => x.join(q)).join('\n'), gleich = (x, soll, wie) => assert.equal(v(x), soll, wie + ' ' + JSON.stringify(q));
    gleich(t(['Name', 'Klasse'], ['Mara Testfeld', '3a'], [], ['Ida Osterloh', '3b'], ['Jan Kruthoff', '3b']), t(['Name', 'Klasse'], ['#', '3a'], [], ['#', '3b'], ['#', '3b']), 'nach der Leerzeile');
    gleich(t(['Name', 'Beitrag'], ['Testfeld', '12,00'], [], ['Sandmoor', '15,00']), t(['Name', 'Beitrag'], ['#', '12,00'], [], ['#', '15,00']), 'nur der Nachname');
    gleich(t(['Name', 'Telefon', 'Klasse'], ['Mara Testfeld', '0431 987654', '3a'], [], ['Ida Osterloh', 'kein', '3b']), t(['Name', 'Telefon', 'Klasse'], ['#', '#', '3a'], [], ['#', 'kein', '3b']), 'kein Telefon');
    gleich(t(['Name', 'Klasse'], [], ['Mara Testfeld', '3a'], ['Stand im Mai'], ['Ida Osterloh', '3b']), t(['Name', 'Klasse'], [], ['#', '3a'], ['Stand im Mai'], ['#', '3b']), 'Leerzeile hinter dem Kopf, ein Satz dazwischen');
    gleich(t(['Name', 'Klasse', 'Status'], ['Mara Testfeld', '3a'], ['Ida Osterloh', '3b', 'offen', 'x']), t(['Name', 'Klasse', 'Status'], ['#', '3a'], ['#', '3b', 'offen', 'x']), 'eine Zelle zu wenig, eine zu viel');
    gleich(t(['Nachname', 'Anschrift', 'Betrag'], ['Kruthoff', 'Kornmarkt 7', '15,50 €']), t(['Nachname', 'Anschrift', 'Betrag'], ['#', '#', '15,50 €']), 'Anschrift neben Betrag');
    if (q !== '\t') gleich(t(['Name', 'Telefon'], ['Mara Testfeld', '']).trimEnd() + '\n' + t(['Ida Osterloh', '-']), t(['Name', 'Telefon'], ['#', '']).trimEnd() + '\n' + t(['#', '-']), 'letzte Zelle leer');
  }
  // Komma und mehrere Leerzeichen: dieselbe Zusage (HS-WPP, 28.12.2026)
  for (const q of [', ', '  ']) { const t = (...z) => z.map((x) => x.join(q)).join('\n');
    assert.equal(v(t(['Name', 'Beitrag'], ['Testfeld', '12,00'], [], ['Wir treffen uns um acht.'], ['Sandmoor', '15,00'])), t(['Name', 'Beitrag'], ['#', '12,00'], [], ['Wir treffen uns um acht.'], ['#', '15,00']), 'nach der Leerzeile, ein Satz dazwischen ' + JSON.stringify(q)); }
  assert.equal(v('Telefon; Nachname; Beitrag\nBitte beachten – wir feiern im Mai\nkein; Mara Kruthoff; 15,50\n\nBitte beachten – wir feiern im Mai\nkein; Osterloh; 15,50; x'), 'Telefon; Nachname; Beitrag\nBitte beachten – wir feiern im Mai\nkein; #; 15,50\n\nBitte beachten – wir feiern im Mai\nkein; #; 15,50; x', 'eine Zelle zu viel und zu wenig');
  // Nachnamen, die wie eine Floskel anfangen oder eine sind (Fund Familienbüro)
  for (const q of [' – ', ' / ', ' · ', ' | ', '; ', '\t', ', ', '  ']) for (const n of 'Bitter,Bitterling,Danker,Dankert,Herzlich,Mitter,Achtunger,Hinweiser'.split(',')) assert.ok(!v(`Name${q}Klasse\nMara Testfeld${q}3b\n\n${n}${q}3b`).includes(n), 'Floskel ' + n + JSON.stringify(q));
  assert.equal(v('Name\tTelefon\nMara Testfeld\nIda Osterloh\t0431 987654'), 'Name\tTelefon\n#\n#\t#', 'Tabulator am Zeilenende verloren');
  // Beschriftung und Wert je Zeile ist ein Formular, keine Tabelle: die Beschriftung bleibt, der Wert geht wie ohne Tabellenregel
  for (const x of ['VORNAME – Vorname\nGEBURTSDATUM – Geburtsdatum\nGEBURTSORT – Geburtsort\nFREI_1 – Mitgliedsnummer', 'Vorname / Nachname\nTelefon / Anschrift']) assert.equal(v(x), x, 'Liste von Beschriftungen');
  for (const x of ['VOLLER_NAME · Vor- und Nachname\nANSCHRIFT · Anschrift in einer Zeile\nFREI_1 · Mitgliedsnummer']) assert.equal(v(x), x, 'Liste der Angaben, die der Copilot sehen soll');
  for (const q of [' – ', ' - ', ' / ', ' · ', ' | ', '\t']) assert.equal(v(`Vorname${q}Mara\nNachname${q}Testfeld\nTelefon${q}0431 987654`), `Vorname${q}#\nNachname${q}#\nTelefon${q}#`, 'Formular ' + q);
  for (const q of [' – ', ' - ', ' / ', ' · ']) { assert.equal(v(`Name${q}Mara Testfeld\nOrt${q}Husum\nGeburtsdatum${q}03.05.1980`), `Name${q}#\nOrt${q}#\nGeburtsdatum${q}#`, 'Formular mit Ort ' + q); assert.equal(v(`Ansprechpartner${q}Mara Testfeld`), `Ansprechpartner${q}#`, 'eine Zeile ' + q); }
  for (const x of ['Kontakt – Öffnungszeiten\nMontag – geschlossen\nDienstag – 9 Uhr', 'Kunde – bitte beachten\n\nWir liefern – wie besprochen – am Montag.\nVielen Dank – Ihr Team', 'Thema – Ort\nSommerfest – Turnhalle', 'Mitglied – Beitrag\nErwachsene – 12,00\nKinder – 6,00', 'Name / Vorname\n\nBitte in Druckbuchstaben / leserlich ausfüllen.', 'Der Mieter zahlt / der Vermieter liefert.', 'Position – Name – Betrag\n1 – Strom – 45,00', 'Preis / Name\n3,00 / Brot']) assert.equal(v(x), x, 'bleibt lesbar');
  // Zufallsreihe: kein Name, keine Anschrift, keine Rufnummer bleibt stehen
  let n = Number(process.env.SAAT || 7); const z = (m) => { n = (n + 0x6d2b79f5) | 0; let k = Math.imul(n ^ (n >>> 15), 1 | n); k = (k + Math.imul(k ^ (k >>> 7), 61 | k)) ^ k; return ((k ^ (k >>> 14)) >>> 0) % m; }, aus = (l) => l[z(l.length)], offen = [];
  const VORN = ['Mara', 'Jorin', 'Ida', 'Tammo', 'Wiebke'], NACHN = ['Testfeld', 'Osterloh', 'Sandmoor', 'Kruthoff', 'Beispielmann'], SP = [['Telefon', () => aus(['0431 987654', '0171 2345678', 'kein', '-', ''])], ['Klasse', () => aus(['3a', '-'])], ['Betrag', () => aus(['12,00', '15,50 €'])], ['Anschrift', () => aus(['Kornmarkt 7', 'Lindenweg 12'])], ['Status', () => aus(['bezahlt', 'offen'])]];
  for (let k = 0; k < Number(process.env.ZAHL || 1500); k++) {
    const q = aus([' – ', ' - ', ' / ', ' — ', ' · ', ' | ', '; ', '\t']), d = [aus(SP), aus(SP)].filter((x, i, l) => l.indexOf(x) === i), ab = z(d.length + 1), reihe = (name, rest) => [...rest.slice(0, ab), name, ...rest.slice(ab)].join(q), l = [reihe(aus(['Name', 'Mitglied', 'Nachname']), d.map((x) => x[0]))];
    for (let i = 1 + z(6); i; i--) { if (!z(3)) l.push(''); else if (!z(6)) l.push('Wir treffen uns um acht.'); l.push(reihe(z(4) ? `${aus(VORN)} ${aus(NACHN)}` : aus(NACHN), d.map((x) => x[1]()))); }
    const x = l.join('\n'), y = v(x); if (new RegExp([...VORN, ...NACHN, 'Kornmarkt', 'Lindenweg', '0431', '0171'].join('|')).test(y)) offen.push(x + '\n→\n' + y);
  }
  assert.deepEqual(offen.slice(0, 2), [], offen.length + ' Tabellen mit Lesbarem');
});
teil('P', 'Trennzeichen für sehr lange Zeilen: nie im Ergebnis, nie in der Zuordnung, auch wenn der Text solche Zeichen schon enthält, der Kern mittendrin abbricht oder das Auge zeigt', async () => {
  const { P, M } = await laden(), EIGEN = /⟦[mfF]\d+⟧|[\uE000-\uF8FF]/, tor = (kern = P) => M.torBauen(kern, { ...LEER, eintraege: [] });
  const LANG = `Kunde: Jorin Mooskamp${' '.repeat(700)}Ende\n${Array(500).fill('Wert').join(' ')}\nIBAN DE89 3704 0044 0532 0130 00\t${' '.repeat(400)}Betrag 84,20 Euro`;
  for (const [k, x] of [['lang', LANG], ['mit Zeichen', `⟦m1⟧ ⟦m2⟧ ⟦m300⟧ ⟦f1⟧ ⟦F1001⟧ ⟦NAME-1⟧\n${LANG}\n⟦m1⟧ \uE000x\uE001`]]) {
    const t = tor(), r = t.verdecken(x); assert.ok(!r.leck, k); assert.ok(!EIGEN.test(r.text), `${k}: Trennzeichen im Text`); assert.ok(!Object.entries(r.map).some(([a, b]) => EIGEN.test(a) || EIGEN.test(b)), `${k}: Trennzeichen in der Zuordnung`); assert.ok(!/Mooskamp|3704/.test(r.text) && /84,20 Euro/.test(r.text), k);
    assert.ok(r.text.includes(' '.repeat(700)) && r.text.includes(Array(500).fill('Wert').join(' ')), k + ': Strecken stehen wieder ganz da'); if (k === 'lang') assert.equal(t.zurueck(r.text, r.map).text, x, 'zurück Zeichen für Zeichen');
    const z = t.verdecken(r.text, r.map, null, { eigen: true }); assert.ok(!z.leck && !EIGEN.test(z.text), k + ': zweiter Durchgang'); assert.ok(!/⟦[mfF]\d+⟧/.test(t.verdecken(x, {}, null, { zeigen: true }).text), k + ': Auge'); }
  // der Kern bricht mittendrin ab: nichts geht hinaus, auch kein halber Text
  const alt = console.warn, log = []; console.warn = (...a) => log.push(a.join(' ')); try { let n = 0; const r = tor({ ...P, pseudonymize: (...a) => { if (n++) throw new Error('Abbruch'); const y = P.pseudonymize(...a); throw new Error('Abbruch ' + (y ? '' : '')); } }).verdecken(LANG); assert.equal(r.text, '', 'Abbruch: kein Text'); assert.ok(r.leck, 'Abbruch: gesperrt'); assert.ok(!EIGEN.test(JSON.stringify(r.map)) && !EIGEN.test(log.join('\n')), 'Abbruch: Trennzeichen'); } finally { console.warn = alt; }
});
