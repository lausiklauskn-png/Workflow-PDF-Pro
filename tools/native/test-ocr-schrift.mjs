// Schrift der Seite (native/native-ocr-schrift.js): russische und gemischte Scans werden mit rus+deu gelesen, deutsche und englische wie bisher.
// Echte Texterkennung (Tesseract, PaddleOCR) im Bündel, alle Briefe erfunden. TEIL=B,C fährt nur diese Teile; WWW=<Ordner> ein anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { SCANS } from './ocr-schrift-scans.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www')), TEIL = (process.env.TEIL || '').split(',').filter(Boolean);
const teil = (n, name, fn) => test(n + ' ' + name, { timeout: 600000, skip: TEIL.length && !TEIL.includes(n) ? 'nur ' + TEIL : false }, fn);
async function app(t, { genau = false, ruhig = true } = {}) {
  const s = createServer(async (req, res) => { try { const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error(); const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); } catch { res.statusCode = 404; res.end(); } });
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(async () => { await b.close(); s.close(); });
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } }), fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript(([genau]) => { const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.0' }); window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } }; if (genau) localStorage.setItem('wfp_texterkennung_v1', 'genau'); }, [genau]);
  await page.goto('http://127.0.0.1:' + s.address().port + '/'); await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPOcr && window.WPPOcrSchrift && window.WPPStapel); await page.evaluate(SCANS); return { page, fehler };
}
const lies = (page, arten, name = 'Erfundener Scan') => page.evaluate(async ([arten, name]) => { const b = await __scanPdf(arten); await window.__wfpdf.importDateien([new File([b], name + '.pdf', { type: 'application/pdf' })], null, {}); }, [arten, name]);
async function fertig(page, n) { await page.waitForFunction(n => WPPOcr.stand.schichten.reduce((s, x) => s + x.seiten.length, 0) >= n && document.getElementById('wppOcrZeile')?.hidden, n, { timeout: 400000 }); }
/* Je Seite: Zeichenfehler des Seitentexts der Suche und der Textschicht in der gespeicherten Datei */
const ergebnis = (page, arten) => page.evaluate(async arten => { const id = window.__wfpdf.S.doc.id, rec = await WFP.DB.get('texte', id), pdf = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise, aus = [];
  for (let i = 0; i < arten.length; i++) { const soll = __scanTexte[arten[i].split(':')[0]].join(' '), tc = await (await pdf.getPage(i + 1)).getTextContent(); aus.push({ such: 100 * __cer(soll, rec.seiten[i].map(w => w[0]).join(' ')), pdf: 100 * __cer(soll, tc.items.map(x => x.str).join(' ')), schrift: WPPOcr.stand.seiten[i]?.schrift || 'latein', leser: WPPOcr.stand.seiten[i]?.leser }); }
  await pdf.destroy(); return aus; }, arten);

test('A Bündel: native-ocr-schrift.js zwischen Lesekern-Anschluss und native-ocr.js; Kern liest weiter mit deu, rus liegt im Bündel', async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8'), a = html.indexOf('native/native-lesekern.js'), b = html.indexOf('native/native-ocr-schrift.js'), c = html.indexOf('native/native-ocr.js'); assert.ok(a > 0 && b > a && c > b, [a, b, c].join());
  assert.match(await readFile(join(WWW, 'assets/app.js'), 'utf8'), /createWorker\('deu', 1/); assert.ok((await readFile(join(WWW, 'vendor/tesseract/lang/rus.traineddata'))).length > 1e6);
});

teil('B', 'Öffnen: deutsch, russisch, gemischt, englisch in einem Scan – Suche und Textschicht richtig, russisch nie „Genau“', async t => {
  const { page, fehler } = await app(t), arten = ['de:scan', 'ru:scan', 'mix:scan', 'en:scan', 'de:sauber']; await lies(page, arten); await fertig(page, 5);
  const e = await ergebnis(page, arten); console.log('  ' + e.map((x, i) => `${arten[i]} ${x.such.toFixed(1)} %`).join(' · '));
  e.forEach((x, i) => { assert.ok(x.such <= 2, `${arten[i]}: Seitentext ${x.such.toFixed(1)} % falsch`); assert.ok(x.pdf <= 2, `${arten[i]}: Textschicht der PDF ${x.pdf.toFixed(1)} % falsch`); assert.equal(x.leser, 'tesseract'); });
  assert.deepEqual(e.map(x => x.schrift), ['latein', 'kyrillisch', 'kyrillisch', 'latein', 'latein']);
  const st = await page.evaluate(() => ({ ...WPPOcrSchrift.stand })); assert.equal(st.gleich, 1, 'die Seite nach einer kyrillischen beginnt gleich mit rus+deu'); assert.equal(st.versuche, 1, 'nur ein Versuch im ganzen Dokument');
  await page.fill('#edSuche', 'Уважаемая'); await page.waitForFunction(() => /2/.test(document.getElementById('wppDokTreffer')?.textContent || ''), null, { timeout: 20000 });   // Seite 2 und 3
  assert.deepEqual(fehler, []); await page.close();
});

teil('C', 'Deutsch und Englisch: kein Versuch, keine zweite Arbeitskraft, dasselbe Ergebnis wie ohne die Prüfung', async t => {
  const { page, fehler } = await app(t), r = await page.evaluate(async () => { const u = s => new URL(s, location.href).href, o = { workerPath: u('vendor/tesseract/worker.min.js'), corePath: u('vendor/tesseract/'), langPath: u('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' }, geholt = [], aus = [];
    if (!window.Tesseract) await new Promise(ok => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; document.head.append(s); });
    const mach = s => { geholt.push(s); return Tesseract.createWorker([s].flatMap(x => x.split('+')), 1, o); };
    for (const mit of [false, true]) { const w = WPPOcr.hybridHuelle(await mach('deu'), mit ? { immer: true, erzeugen: mach } : { immer: true }); for (const a of ['de:sauber', 'de:scan', 'de:blass', 'en:scan', 'deKurz:sauber', 'zahlen:sauber']) { const { canvas } = __scan(...a.split(':')); aus.push([mit, a, (await w.recognize(canvas, {}, { blocks: true, text: false })).data.woerter.map(x => x.text + x.bbox.x0).join(' ')]); } await w.terminate(); }
    return { geholt, aus, versuche: WPPOcrSchrift.stand.versuche }; });
  const [ohne, mit] = [false, true].map(m => r.aus.filter(x => x[0] === m)); mit.forEach((x, i) => assert.equal(x[2], ohne[i][2], x[1] + ': unverändert')); assert.ok(ohne[0][2].length > 100);
  assert.deepEqual(r.geholt, ['deu', 'deu'], 'rus wird nie geladen'); assert.equal(r.versuche, 0); assert.deepEqual(fehler, []); await page.close();
});

teil('D', 'Eine russische Zeile in einem deutschen Brief wird gelesen; bei „Genau“ bleibt „Genau“ und nur diese Zeile kommt dazu; ganz russisch wechselt', async t => {
  const { page, fehler } = await app(t, { genau: true }), arten = ['zeile:scan', 'de:scan', 'ru:scan']; await lies(page, arten); await fertig(page, 3); const e = await ergebnis(page, arten); console.log('  „Genau“: ' + e.map((x, i) => `${arten[i]} ${x.such.toFixed(1)} % ${x.leser}`).join(' · '));
  e.forEach((x, i) => assert.ok(x.such <= 2.5 && x.pdf <= 2.5, `${arten[i]}: ${x.such.toFixed(1)} / ${x.pdf.toFixed(1)} % falsch`)); assert.deepEqual(e.map(x => x.leser), ['paddle', 'paddle', 'tesseract']); assert.equal(await page.evaluate(() => WPPOcrSchrift.stand.ergaenzt), 1);
  await page.close(); const z = await app(t); await lies(z.page, ['zeile:scan']); await fertig(z.page, 1); const [f] = await ergebnis(z.page, ['zeile:scan']); assert.ok(f.such <= 2, '„Schnell“: ' + f.such.toFixed(1)); assert.deepEqual([...fehler, ...z.fehler], []); await z.page.close();
});

teil('E', 'Stapel prüfen: russischer Brief im Stapel wird richtig gelesen; „Text ändern“ (eine Seite) ebenso', async t => {
  const { page, fehler } = await app(t); await page.evaluate(async () => WPPStapel.einreihen([{ name: 'Erfundener Stapel.pdf', bytes: await __scanPdf(['de:scan', 'ru:scan', 'en:sauber']) }]));
  await page.waitForFunction(() => document.querySelector('#wppStapelLeiste [data-stapel-bereit]') && !WPPStapel.laeuft(), null, { timeout: 300000 });
  const cer = await page.evaluate(async () => { const a = (await WPPStapel.auftraege())[0], s = await WPPStapel.seiten(a.id); return ['de', 'ru', 'en'].map((k, i) => 100 * __cer(__scanTexte[k].join(' '), s[i].zeilen.map(z => z.text).join(' '))); });
  console.log('  Stapel: ' + cer.map(x => x.toFixed(1) + ' %').join(' · ')); cer.forEach(x => assert.ok(x <= 3, 'Stapel: ' + cer.map(y => y.toFixed(1)))); assert.equal(await page.evaluate(() => WPPOcrSchrift.stand.kyrillisch), 1);
  await page.evaluate(() => localStorage.setItem('wpp_ocr_v1', 'aus')); await lies(page, ['ru:scan'], 'Erfundener Brief'); await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && __wfpdf.S.doc); await page.waitForTimeout(1500);
  const n = await page.evaluate(async () => { await WPPOcr.seiteLesen(0); return 100 * __cer(__scanTexte.ru.join(' '), (await WFP.DB.get('texte', __wfpdf.S.doc.id)).seiten[0].map(w => w[0]).join(' ')); }); assert.ok(n <= 2, 'eine Seite: ' + n.toFixed(1) + ' %');
  assert.deepEqual(fehler, []); await page.close();
});

teil('F', 'Geht rus+deu schief, bleibt die erste Lesung; der Prüfkern behält seine eigenen Sprachen', async t => {
  const { page, fehler } = await app(t); await page.route('**/rus.traineddata', r => r.abort()); await lies(page, ['zeile:scan']); await fertig(page, 1); const [e] = await ergebnis(page, ['zeile:scan']); assert.ok(e.such > 2 && e.such < 12, 'deutsche Lesung bleibt: ' + e.such.toFixed(1)); assert.equal(e.schrift, 'latein');
  assert.match(await readFile(join(WWW, 'assets/pruefer-anhang.js'), 'utf8'), /OCR_SPRACHEN = \["deu", "eng", "rus"\]/); assert.deepEqual(fehler, []); await page.close();
});
