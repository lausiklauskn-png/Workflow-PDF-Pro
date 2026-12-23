// „Genau“ (PaddleOCR) antwortet nie: Steht am Ende trotzdem Text da? (HS-WPP 23.12.2026, Fund aus dem Datei-Organizer: hatte ein Aufrufer eine eigene
// Frist von höchstens 120 s, brach er ab, bevor „Genau“ nach 120 s selbst aufgab, und „Schnell“ kam nie dran.)
// Hier hat kein Aufrufer, der „Genau“ bekommen kann, eine eigene Frist; A hält das fest. B–F fahren die Aufrufer mit einem „Genau“, dessen
// Modelldateien nie ankommen. Zeitraffer: alle Uhren ab 10 s laufen RAFFER-mal schneller (innere und äußere gleich, das Verhältnis bleibt).
// ECHT=1 ohne Zeitraffer (je Aufrufer gut zwei Minuten). TEIL=B,C fährt nur diese Teile, WWW=<Ordner> ein anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { SCANS } from './ocr-schrift-scans.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www')), TEIL = (process.env.TEIL || '').split(',').filter(Boolean), RAFFER = process.env.ECHT ? 1 : 10;
const nur = n => (TEIL.length && !TEIL.includes(n) ? 'nur ' + TEIL : false), lies = p => readFile(join(WWW, p), 'utf8');

test('A Fristen: Wer recognize() ruft, setzt keine eigene Uhr – außer dem Prüfkern und dem Schrift-Versuch, die „Genau“ nie bekommen', { skip: nur('A') }, async () => {
  const rufer = { 'assets/app.js': 1, 'assets/scanner.js': 1, 'assets/uebersetzung.js': 1, 'assets/pruefer-anhang.js': 1, 'native/native-ocr.js': 1, 'native/native-ocr-schrift.js': 1 }, stapel = (await lies('index.html')).match(/native\/native-stapel\.mjs/)[0];
  for (const [p, n] of Object.entries(rufer)) assert.equal((await lies(p)).split('.recognize(').length - 1, n, p + ': Zahl der Aufrufe – kommt einer dazu, gehört er in diese Probe');
  assert.equal((await lies(stapel)).split('.recognize(').length - 1, 1);
  // Der Prüfkern läuft ohne Lesekern (nie „Genau“), der Schrift-Versuch liest rus+deu (nicht nur lateinisch, also nie „Genau“)
  assert.match(await lies('native/native-lesekern.js'), /auslassen: function \(\) \{ var j = vomPruefkern\(\)/); assert.match(await lies('native/native-ocr-schrift.js'), /SPRACHEN = 'rus\+deu'/);
  for (const p of ['assets/app.js', 'assets/scanner.js', 'assets/uebersetzung.js', 'native/native-ocr.js', stapel]) for (const z of (await lies(p)).split('\n')) if (z.includes('.recognize(')) assert.doesNotMatch(z, /race\(|frist\(/i, p);
  assert.match(await lies('native/lesekern/paddle-leser.js'), /opt\.frist \|\| 120000/);
});

async function app(t, { an = true } = {}) {
  const s = createServer(async (req, res) => { try { const p = new URL(req.url, 'http://x').pathname; if (/^\/native\/lesekern\/(modelle|onnxruntime)\//.test(p)) { haengt.push(p); return; }   // kommt nie an
    const path = resolve(WWW, '.' + decodeURIComponent(p)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error(); const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file)); } catch { res.statusCode = 404; res.end(); } }), haengt = [];
  await new Promise(r => s.listen(0, '127.0.0.1', r)); const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(async () => { await b.close(); s.closeAllConnections(); s.close(); });
  const ctx = await b.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  await page.addInitScript(([raffer, an]) => { const uhr = window.setTimeout; window.setTimeout = (f, ms, ...a) => uhr(f, ms >= 10000 ? ms / raffer : ms, ...a); const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.0' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } }; localStorage.setItem('wfp_texterkennung_v1', 'genau'); if (!an) localStorage.setItem('wpp_ocr_v1', 'aus'); }, [RAFFER, an]);
  await page.goto('http://127.0.0.1:' + s.address().port + '/'); await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPOcr && window.WPPStapel && window.WFPLesekern); await page.evaluate(SCANS); return { page, haengt };
}
const einlesen = (page, arten) => page.evaluate(async arten => { const b = await __scanPdf(arten); await window.__wfpdf.importDateien([new File([b], 'Erfundener Scan.pdf', { type: 'application/pdf' })], null, {}); return window.__wfpdf.S.doc?.id; }, arten);
const offen = page => page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && __wfpdf.S.doc);
const fehler = (page, art, i = 0) => page.evaluate(async ([art, i]) => { const r = await WFP.DB.get('texte', __wfpdf.S.doc.id); return 100 * __cer(__scanTexte[art].join(' '), (r?.seiten?.[i] || []).map(w => w[0]).join(' ')); }, [art, i]);
const hing = async (page, haengt) => { assert.ok(haengt.length > 0, '„Genau“ hing wirklich'); assert.match(await page.evaluate(() => WFPLesekern.ausfall() || ''), /Zeit abgelaufen \(120 s\)/, '„Genau“ gab selbst auf'); };
const teil = (n, name, fn) => test(n + ' ' + name, { timeout: 900000, skip: nur(n) }, fn);

teil('B', 'Öffnen: beide Seiten haben Text, die zweite wartet nicht noch einmal', async t => {
  const { page, haengt } = await app(t), ab = Date.now(); await einlesen(page, ['de:scan', 'en:scan']); await page.waitForFunction(() => WPPOcr.stand.schichten.reduce((n, x) => n + x.seiten.length, 0) >= 2, null, { timeout: 300000 });
  await hing(page, haengt); for (const [a, i] of [['de', 0], ['en', 1]]) assert.ok(await fehler(page, a, i) < 3, a + ': Text steht da'); console.log(`  Öffnen: ${Math.round((Date.now() - ab) / 1000)} s`); await page.close();
});
teil('C', 'Stapel prüfen: jede Seite hat Text, der Lauf geht zu Ende', async t => {
  const { page, haengt } = await app(t), ab = Date.now(); await page.evaluate(async () => WPPStapel.einreihen([{ name: 'S.pdf', bytes: await __scanPdf(['de:scan', 'en:scan']) }])); await page.waitForFunction(() => document.querySelector('#wppStapelLeiste [data-stapel-bereit]') && !WPPStapel.laeuft(), null, { timeout: 300000 });
  const cer = await page.evaluate(async () => { const s = await WPPStapel.seiten((await WPPStapel.auftraege())[0].id); return ['de', 'en'].map((k, i) => 100 * __cer(__scanTexte[k].join(' '), (s[i].zeilen || []).map(z => z.text).join(' '))); }); await hing(page, haengt); cer.forEach(x => assert.ok(x < 3, 'Text steht da: ' + cer)); console.log(`  Stapel: ${Math.round((Date.now() - ab) / 1000)} s`); await page.close();
});
teil('D', '„Text ändern“ liest eine Seite: Text steht da', async t => {
  const { page, haengt } = await app(t, { an: false }), ab = Date.now(); await einlesen(page, ['de:scan']); await offen(page); await page.waitForTimeout(1000); assert.ok(await page.evaluate(() => WPPOcr.seiteLesen(0)) > 50); await hing(page, haengt); assert.ok(await fehler(page, 'de') < 3); console.log(`  Text ändern: ${Math.round((Date.now() - ab) / 1000)} s`); await page.close();
});
teil('E', '„Text ändern“, während der Kern an derselben Seite hängt: beide enden, Text steht da', async t => {
  const { page, haengt } = await app(t); await einlesen(page, ['de:scan']); await offen(page); await page.waitForFunction(() => WPPOcr.kernLiest(), null, { timeout: 60000 }); await page.evaluate(() => WPPOcr.seiteLesen(0)); await page.waitForFunction(() => !WPPOcr.kernLiest(), null, { timeout: 300000 }); await hing(page, haengt); assert.ok(await fehler(page, 'de') < 3); await page.close();
});
teil('F', 'Scanner, Übersetzung und Copilot mit genau ihren Aufrufen: Text kommt zurück', async t => {
  const { page, haengt } = await app(t, { an: false }), r = await page.evaluate(async () => { const u = s => new URL(s, location.href).href, o = { workerPath: u('vendor/tesseract/worker.min.js'), corePath: u('vendor/tesseract/'), langPath: u('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' }, aus = [];
    if (!window.Tesseract) await new Promise(ok => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; document.head.append(s); });
    await Promise.all([['Scanner', 'deu', [{}, { blocks: true, text: false }], 'de'], ['Übersetzung', 'eng', [{}, { blocks: true, text: false }], 'en'], ['Copilot', 'deu', [], 'de']].map(async ([wer, spr, args, art]) => { const w = await Tesseract.createWorker(spr, 1, o), { canvas } = __scan(art, 'scan'), d = (await w.recognize(canvas, ...args)).data; await w.terminate();
      aus.push([wer, 100 * __cer(__scanTexte[art].join(' '), wer === 'Copilot' ? d.text : (d.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).map(l => l.text).join(' '))]); })); return aus; });
  await hing(page, haengt); assert.equal(r.length, 3); for (const [wer, x] of r) assert.ok(x < 3, wer + ': ' + x.toFixed(1) + ' % falsch'); await page.close();
});
