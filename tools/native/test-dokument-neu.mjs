// Dokumentansicht nach Klaus' Entwurf (Bausitzung WPP-B2, 21.12.2026): Leser (Zoom, Breite, Seitensprung, Seitenbilder, Suche,
// Doppeltipp, Spreizen), schwebende Werkzeugleiste (ziehen, anheften, gemerkt, einklappen), Markieren/Radieren als echte PDF-Anmerkungen,
// Seiten drehen/löschen/umsortieren, Editor des Kerns weiter erreichbar, Lage bei 360 und 1280 px.
// Nur erfundene PDFs (pdf-lib, Helvetica). Gegenprobe: tools/native/gegenprobe-dokument-neu.mjs.
// WWW=<Ordner> prüft ein anderes Bündel. DOK_ALT='{"schalter":true}' setzt Gegenprobe-Schalter. NUR_TEIL=B|C|… nur diese Teile.
// FOTOS=1 legt Fotos in docs/vorschau/1.0.30/ ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { warteBis } from './warten.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www'));
const ALT = process.env.DOK_ALT ? JSON.parse(process.env.DOK_ALT) : null;
const teil = (k) => !process.env.NUR_TEIL || process.env.NUR_TEIL.split(',').includes(k);

test('A Bündel: Reihenfolge, Stile, Anker im Kern', { skip: !teil('A') }, async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const ocr = html.indexOf('native/native-ocr.js'), mark = html.indexOf('native/pro-markieren.js?'), dok = html.indexOf('native/native-dokument.js?'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(ocr > 0 && mark > ocr && dok > mark && app > dok, 'Reihenfolge: OCR-Knopf, Markieren, Dokumentansicht, app.js');
  assert.match(html, /native\/pro-markieren\.css\?v=/); assert.match(html, /native\/native-dokument\.css\?v=/);
  const kern = await readFile(join(root, 'upstream/workflow-pdf/assets/app.js'), 'utf8');
  assert.match(kern, /function zoom\(f\) \{ S\.zoom = clamp\(S\.zoom \* f, 0\.5, 3\); zeichneSeiten\(\); \}/, 'Zoom des Kerns (0,5–3, zeichnet neu)');
  assert.match(kern, /\$\('zMinus'\)\.onclick = \(\) => zoom\(1 \/ 1\.2\)/);
  assert.match(kern, /const b = seitenBreite\(\); if \(b === _rzBreite\) return; _rzBreite = b; zeichneSeiten\(\);/, 'Kern zeichnet bei neuer Breite neu');
  assert.match(kern, /dlg: \{[^}]*platzierenStart[^}]*\}/, 'platzierenStart über __wfpdf.dlg');
  assert.match(kern, /\$\('inAnhang'\)\.onchange = /, 'Seite anhängen: Dateiwahl des Kerns'); assert.match(kern, /ziel === 'anhang' \? 'Seiten anhängen' : 'PDF erstellen'/, 'Scanner zum Anhängen erkennbar an fertigText');
  assert.match(kern, /data-m="druck"/, 'Ansehen/Drucken im Ausgabe-Dialog');
});

function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error();
    const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close());
  return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function browser(t) { const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close()); return b; }
async function appSeite(b, url, breite = 1280, hoehe = 800, opt = {}) {
  const page = await b.newPage({ viewport: { width: breite, height: hoehe }, hasTouch: !!opt.touch }); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript(({ alt, vorher }) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.29' });
    window.__geteilt = 0; f.share = async () => { window.__geteilt++; return {}; };
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
    window.__geoeffnet = 0; window.open = () => { window.__geoeffnet++; return {}; };
    try { if (!sessionStorage.getItem('probe-start')) { sessionStorage.setItem('probe-start', '1'); localStorage.setItem('wpp_ocr_v1', 'aus'); for (const [k, v] of Object.entries(vorher || {})) localStorage.setItem(k, v); } } catch (_) {}
    // Nur Gegenprobe: der Kern merkt sich seit 1.2.8 selbst Feld und Schreibstelle (tippStelle) und deckte damit fehlende Riegel der Hülle zu.
    // Hier findet er nichts: document.activeElement ist für genau diese Funktion leer.
    if (alt && alt.__ohneKern) { const g = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement').get; window.__kernGefragt = 0; Object.defineProperty(document, 'activeElement', { configurable: true, get() { if (/\btippStelle\b/.test(new Error().stack || '')) { window.__kernGefragt++; return null; } return g.call(document); } }); }
    if (alt) { window.__dokAlt = alt; for (const k of Object.keys(alt)) if (k.startsWith('__')) window[k] = true; }
  }, { alt: ALT, vorher: opt.vorher || null });
  // Nur Gegenprobe: seit 1.2.8 trägt auch der Kern beim Neuöffnen nach, was währenddessen getippt wurde, und deckte damit den Riegel der Hülle zu
  if (ALT && ALT.__kernTraegtNicht) await page.route(/\/assets\/app\.js/, async r => { const a = await r.fetch(), t = await a.text(), alt = 'nachtragen(d, vor, stand);'; if (t.split(alt).length !== 2) throw new Error('toter Anker im Kern: ' + alt); await r.fulfill({ response: a, body: t.replace(alt, 'false;') }); });
  await page.goto(url);
  await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument && window.WFPMarkieren, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  return { page, fehler };
}
/* Erfundener Bescheid mit Textebene: n Seiten, je Überschrift „Seite k“ und 12 Zeilen mit „Widerspruch“. */
async function bescheid(page, n = 3, name = 'Erfundener-Bescheid') {
  await page.evaluate(async ({ n, name }) => {
    const { PDFDocument, StandardFonts } = PDFLib; const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
    for (let s = 0; s < n; s++) {
      const p = pdf.addPage([595, 842]); p.drawText('Grundsteuerbescheid Musterstadt Seite ' + (s + 1), { x: 60, y: 760, size: 18, font: f });
      for (let i = 0; i < 12; i++) p.drawText('Gegen diesen Bescheid ist der Widerspruch moeglich Zeile ' + (i + 1), { x: 60, y: 700 - i * 30, size: 12, font: f });
    }
    await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, {});
  }, { n, name });
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && window.__wfpdf.S.doc && document.querySelectorAll('#seiten > .seite').length, null, { timeout: 30000 });
  await page.waitForTimeout(500);
}
/* Warten auf eine async-Bedingung: page.waitForFunction nimmt das Promise selbst schon als „wahr“ und wartet nicht (Befund HS-WPP). */
async function bis(page, fn, arg, ms = 20000) { const ende = Date.now() + ms; for (;;) { const v = await page.evaluate(fn, arg); if (v) return v; if (Date.now() > ende) throw new Error('Zeit abgelaufen: ' + String(fn).slice(0, 120)); await page.waitForTimeout(100); } }
const rect = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; }, sel);
const zoom = page => page.evaluate(() => window.__wfpdf.S.zoom);
const seiteBreite = page => page.evaluate(() => document.querySelector('#seiten > .seite').getBoundingClientRect().width);
const schneiden = (a, b) => a && b && a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
async function foto(page, name, fassung = '1.0.30') {
  if (!process.env.FOTOS) return;
  const ziel = join(root, 'docs/vorschau', fassung); await mkdir(ziel, { recursive: true });
  await page.screenshot({ path: join(ziel, name + '.png') });
}

/* 7 Gruppen (OCR · Text ändern · Markieren · Ausfüllen · Seiten · Ausgabe · KI): Werkzeug über seine Gruppe und die Unterleiste aufrufen */
const GRUPPE = { radieren: 'markieren', text: 'ausfuellen', ausfuellen: 'ausfuellen', bearbeiten: 'ausfuellen', felder: 'ausfuellen', unterschrift: 'ausfuellen', erkennen: 'ausfuellen', teilen: 'ausgabe', weiterleiten: 'ausgabe', drucken: 'ausgabe', pdf: 'ausgabe', mehr: 'ausgabe' };
async function wz(page, id) {
  // Handy (1.0.33): die Werkzeuge stehen IN der Leiste an Stelle der Gruppen – erst „‹ Zurück“, dann die andere Gruppe
  const drin = await page.evaluate(() => { const u = document.querySelector('#wppWzLeiste.drin > #wppUnter'); return u ? u.dataset.gruppe : ''; });
  if (drin && drin !== GRUPPE[id]) { await page.click('[data-unter-zurueck]'); if (drin === id) return; }
  if (['ocr', 'seiten', 'markieren', 'ki'].includes(id)) { await page.click('#wppWzLeiste [data-gruppe="' + id + '"]'); return; }
  const g = GRUPPE[id];
  if (!(await page.evaluate(g => { const u = document.getElementById('wppUnter'); return !!u && u.dataset.gruppe === g; }, g))) await page.click('#wppWzLeiste [data-gruppe="' + g + '"]');
  await page.click('#wppUnter [data-werkzeug="' + id + '"]');
}
/* Lage einer Textzeile in Bildschirmpunkten (aus der Textebene, wie der Seitentext des Kerns) */
const zeile = (page, seite, text) => page.evaluate(async ({ seite, text }) => {
  const S = window.__wfpdf.S, p = await S.pdf.getPage(seite + 1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
  const it = tc.items.find(i => i.str.includes(text)); const tr = pdfjsLib.Util.transform(vp.transform, it.transform), fh = Math.hypot(tr[2], tr[3]);
  const el = document.querySelector('#seiten > .seite[data-i="' + seite + '"]'), fl = document.getElementById('edFlaeche');
  const yVon = () => { const r = el.getBoundingClientRect(); return r.top + (tr[5] - fh * 0.4) / vp.height * r.height; };
  const f = fl.getBoundingClientRect(); fl.scrollTop += yVon() - (f.top + f.height / 2);
  const r = el.getBoundingClientRect(), x0 = r.left + tr[4] / vp.width * r.width, x1 = r.left + (tr[4] + it.width) / vp.width * r.width, y = yVon();
  return { x0, x1, y };
}, { seite, text });
/* Anmerkungen der GESPEICHERTEN Datei */
const anmerkungen = page => page.evaluate(async () => {
  const b = await WFP.DB.getFile(window.__wfpdf.S.doc.id), L = PDFLib, doc = await L.PDFDocument.load(b), out = [];
  doc.getPages().forEach((pg, s) => { const a = pg.node.Annots(); if (!a) return; for (let i = 0; i < a.size(); i++) { const d = a.lookup(i); const st = d.lookup(L.PDFName.of('Subtype')).asString(); const nm = d.lookup(L.PDFName.of('NM')); const c = d.lookup(L.PDFName.of('C')); const ap = d.lookup(L.PDFName.of('AP'));
    out.push({ s, art: st, nm: nm ? nm.decodeText() : '', c: c ? c.asArray().map(x => Math.round(x.asNumber() * 100) / 100).join(',') : '', ap: !!ap, q: (d.lookup(L.PDFName.of('QuadPoints')) || { size: () => 0 }).size() }); } });
  return out;
});
/* Seiteninhalt (ohne Anmerkungen) als Pixel: gleich vorher/nachher = Bild unverändert */
const seitenPixel = page => page.evaluate(async () => {
  const b = await WFP.DB.getFile(window.__wfpdf.S.doc.id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, out = [];
  for (let n = 1; n <= pdf.numPages; n++) { const p = await pdf.getPage(n), vp = p.getViewport({ scale: 0.6 }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    await p.render({ canvasContext: c.getContext('2d'), viewport: vp, annotationMode: pdfjsLib.AnnotationMode.DISABLE }).promise; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; out.push(h); }
  pdf.destroy(); return out;
});

test('B Leser (1280): eine Dokumentzeile (Pfad, Zustand, Symbole), Kern-Funktionen in der Leiste, Zoom 0,25–3, Breite, Doppeltipp, Seitensprung, Seitenbilder, Suche „2 von 3“', { skip: !teil('B'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page);
  const kopf = await page.evaluate(() => {
    const k = document.getElementById('wppDokKopf'), ed = document.getElementById('sc-ed');
    const sym = [...k.querySelectorAll('.wpp-dok-symbole button')].map(x => [x.getAttribute('aria-label'), x.title, x.textContent.trim(), !!x.querySelector('svg')]);
    return { kopfErst: ed.firstElementChild === k, name: !!k.querySelector('.wpp-dok-pfad #edName'), pfad: [...k.querySelector('.wpp-dok-pfad').children].filter(x => !x.hidden && x.getBoundingClientRect().width > 0).map(x => x.querySelector('input') ? x.querySelector('input').value : x.textContent.trim()).join(' '), suche: !!k.querySelector('#edSuchForm'), pruef: !!k.querySelector('#edPruefung'),
      altSichtbar: getComputedStyle(ed.querySelector('.ed-leiste')).display !== 'none', copilot: !!k.querySelector('[data-copilot-platz]'), n: k.querySelector('[data-dok-n]').textContent, sym,
      mehr: !!k.querySelector('[data-dok-mehr]'), zustand: getComputedStyle(k.querySelector('[data-dok-zustand]')).display !== 'none', chips: getComputedStyle(k.querySelector('[data-dok-chips]')).display,
      hoehe: Math.round(k.getBoundingClientRect().height), knopf: Math.round(k.querySelector('[data-dok-speichern]').getBoundingClientRect().height), k28: Math.round(k.querySelector('[data-dok-groesser]').getBoundingClientRect().height) };
  });
  assert.deepEqual([kopf.kopfErst, kopf.name, kopf.suche, kopf.pruef, kopf.copilot, kopf.n], [true, true, true, true, false, '3'], 'Kopf: Titel im Pfad, Prüfbericht, Suche des Kerns, kein toter ✦ (KI steht in der Werkzeugleiste), „von 3“');
  assert.equal(kopf.pfad, 'Bibliothek / Erfundener-Bescheid', 'Pfad: Bibliothek / Titel (ohne Ordner)');
  assert.equal(kopf.altSichtbar, false, 'keine Knopfreihe des Kerns'); assert.equal(kopf.mehr, false, 'kein „Mehr ▾“ für die Kern-Leiste');
  assert.deepEqual(kopf.sym.map(x => x[0]), ['Speichern', 'Teilen', 'PDF ausgeben'], 'rechts drei Symbole');
  assert.ok(kopf.sym.every(x => x[1] === x[0] && x[2] === '' && x[3]), 'nur Symbole, ohne Text, mit title');
  assert.ok(kopf.zustand && kopf.chips === 'none', 'Prüfbericht/Briefkopf hinter dem Zustandspunkt');
  assert.equal(kopf.knopf, 32, 'Symbolknopf 32 px'); assert.equal(kopf.k28, 28, 'Zoomknopf 28 px'); assert.ok(kopf.hoehe >= 52 && kopf.hoehe <= 60, 'Kopfzeile ~52 px (' + kopf.hoehe + ')');
  // Über dem Dokument höchstens zwei Zeilen: App-Kopf + Dokumentzeile
  const zeilen = await page.evaluate(() => { const fl = document.getElementById('edFlaeche').getBoundingClientRect().top; const kopfApp = document.querySelector('header.kopf').getBoundingClientRect(), dok = document.getElementById('wppDokKopf').getBoundingClientRect();
    const sichtbar = [...document.querySelectorAll('#sc-ed > *')].filter(e => e !== document.getElementById('wppDokKopf') && e.id !== 'edFlaeche' && e.id !== 'wppDokMinis' && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().bottom <= fl + 1).map(e => e.id || e.className);
    return { fl, appUnten: kopfApp.bottom, dokOben: dok.top, dokUnten: dok.bottom, sichtbar }; });
  assert.deepEqual(zeilen.sichtbar, [], 'nichts weiter über dem Dokument: ' + zeilen.sichtbar);
  assert.ok(Math.abs(zeilen.dokOben - zeilen.appUnten) <= 2 && Math.abs(zeilen.fl - zeilen.dokUnten) <= 2, 'App-Kopf, Dokumentzeile, dann gleich das Dokument');
  // Pfad mit Ordner: Bibliothek / Ordner / Titel – Tipp auf den Ordner führt in die Bibliothek mit diesem Ordner
  await page.evaluate(async () => { const S = window.__wfpdf.S, o = { id: 'probe-ordner', name: 'Erfundene Steuer', createdAt: new Date().toISOString() };
    await window.WFP.DB.put('folders', o); S.ordner.push(o); S.doc.folderId = o.id; await window.WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
  await page.waitForFunction(() => !document.querySelector('[data-dok-pfad-ordner]').hidden, null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => [...document.querySelector('.wpp-dok-pfad').children].filter(x => !x.hidden).map(x => x.querySelector('input') ? x.querySelector('input').value : x.textContent.trim()).join(' ')),
    'Bibliothek / Erfundene Steuer / Erfundener-Bescheid', 'Pfad: Bibliothek / Ordner / Titel');
  await foto(page, 'dokument-pfad-1280x800');
  await page.click('[data-dok-pfad-ordner]');
  await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on'), null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__wfpdf.S.aktOrdner), 'probe-ordner', 'Tipp auf den Ordner: Bibliothek mit diesem Ordner');
  await page.waitForFunction(() => window.__wfpdf.S.docs && window.__wfpdf.S.docs.length); await page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id));
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && document.querySelectorAll('#seiten > .seite').length === 3); await page.waitForTimeout(300);
  // Zustandspunkt klappt Prüfbericht/Briefkopf über dem Dokument auf
  await page.waitForSelector('[data-dok-zustand]:not([hidden])'); await page.click('[data-dok-zustand]');
  assert.ok(await page.isVisible('#edBrief, #edPruefung'), 'Tipp auf den Zustandspunkt zeigt Prüfbericht/Briefkopf');
  assert.equal(await page.evaluate(() => document.getElementById('edFlaeche').getBoundingClientRect().top), zeilen.fl, 'aufgeklappt rückt nichts');
  await page.click('[data-dok-zustand]');
  // Symbole rufen die Wege des Kerns
  await page.evaluate(() => { window.__kern = []; for (const id of ['edSpeichern', 'edExport']) document.getElementById(id).addEventListener('click', () => window.__kern.push(id)); });
  await page.evaluate(() => { document.querySelector('[data-dok-speichern]').click(); document.querySelector('[data-dok-pdf]').click(); }); await page.waitForTimeout(200);
  assert.deepEqual(await page.evaluate(() => window.__kern), ['edSpeichern', 'edExport'], 'Speichern/PDF ausgeben = Knöpfe des Kerns');
  // beide Dialoge kommen lassen, dann wegräumen: der zweite geht auf langsamen Rechnern erst nach den 0,2 s auf und läge sonst auf der Leiste
  await page.waitForFunction(() => [...document.querySelectorAll('.dlg h2')].some(x => /[Gg]espeichert/.test(x.textContent)), null, { timeout: 20000 });
  await page.evaluate(() => { const m = document.getElementById('modals'); if (m) m.innerHTML = ''; document.querySelectorAll('.dlg, dialog[open]').forEach(x => x.remove && x.remove()); });
  // Alle Funktionen der Kern-Leiste über die Werkzeugleiste/Mehr erreichbar
  await page.evaluate(() => { window.__kern2 = []; for (const id of ['mBearbeiten', 'mAusfuellen', 'edErkennen', 'edZuschneiden']) document.getElementById(id).addEventListener('click', e => { window.__kern2.push(id); if (id === 'edErkennen' || id === 'edZuschneiden') e.stopImmediatePropagation(); }, true); });
  await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]'); await page.waitForSelector('#wppUnter[data-gruppe="ausfuellen"]');
  const unterA = await page.$$eval('#wppUnter [data-werkzeug]', bs => bs.map(x => x.dataset.werkzeug));
  assert.deepEqual(unterA, ['bearbeiten', 'ausfuellen', 'felder', 'erkennen', 'unterschrift', 'text'], 'Gruppe Ausfüllen: Felder bearbeiten, Ausfüllen, Felder setzen, Felder erkennen, Unterschrift, Text');
  for (const w of ['bearbeiten', 'ausfuellen', 'erkennen']) { if (!(await page.isVisible('#wppUnter[data-gruppe="ausfuellen"]'))) await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]'); await page.click('#wppUnter [data-werkzeug="' + w + '"]'); await page.waitForTimeout(100); }
  await page.click('#wppWzLeiste [data-gruppe="seiten"]'); await page.waitForSelector('#wppSeiten [data-seiten-zuschneiden]'); await page.click('#wppSeiten [data-seiten-zuschneiden]'); await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(() => window.__kern2), ['mBearbeiten', 'mAusfuellen', 'edErkennen', 'edZuschneiden'], 'Felder bearbeiten, Ausfüllen, Felder erkennen (Leiste) und Zuschneiden (Seiten) = Wege des Kerns');
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#sc-ed .ed-leiste')).display), 'none', 'Kern-Leiste bleibt verborgen');
  if (await page.isVisible('#wppSeiten')) await page.click('#wppSeiten [data-seiten-ab]');
  if (await page.isVisible('#wppUnter')) await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]').catch(() => {});
  await page.evaluate(() => document.getElementById('mBearbeiten').click()); await page.waitForTimeout(150);
  // Zoom
  const w1 = await seiteBreite(page);
  await page.click('[data-dok-groesser]'); await page.waitForTimeout(150);
  assert.equal(await zoom(page), 1.25, '+ = 125 %'); assert.equal(await page.textContent('[data-dok-prozent]'), '125 %');
  assert.ok(Math.abs(await seiteBreite(page) - w1 * 1.25) < 3, 'Seite wird größer');
  for (let i = 0; i < 12; i++) { await page.click('[data-dok-kleiner]'); await page.waitForTimeout(60); }
  await page.waitForTimeout(450);
  assert.equal(await zoom(page), 0.25, 'kleinste Stufe 25 %'); assert.ok(Math.abs(await seiteBreite(page) - w1 * 0.25) < 3, 'Seite auf ein Viertel (' + await seiteBreite(page) + ')');
  for (let i = 0; i < 12; i++) { await page.click('[data-dok-groesser]'); await page.waitForTimeout(40); }
  assert.equal(await zoom(page), 3, 'größte Stufe 300 %');
  await page.click('[data-dok-breite]'); await page.waitForTimeout(150);
  const fl = await page.evaluate(() => document.getElementById('edFlaeche').clientWidth);
  assert.ok(Math.abs(await seiteBreite(page) - (fl - 24)) < 3, 'Breite: Seite füllt die Fläche');
  const breite = await zoom(page);
  const mitte = await rect(page, '#edFlaeche');
  // Seit „Text direkt ändern“ sieht die App erst nach, ob dort eine Zeile steht; auf einem belasteten Rechner dauert das länger als 0,2 s.
  // Getippt wird im leeren rechten Rand: in der Mitte steht je nach Rollstelle eine Zeile, und die ginge zum Ändern auf
  const zoomBis = async (z) => { for (let k = 0; k < 50 && Math.abs(await zoom(page) - z) >= 0.02; k++) await page.waitForTimeout(100); await page.waitForTimeout(200); };
  await page.mouse.dblclick(mitte.l + mitte.w * 0.93, mitte.t + mitte.h / 2); await zoomBis(Math.min(3, breite * 2));
  assert.ok(Math.abs(await zoom(page) - Math.min(3, breite * 2)) < 0.02, 'Doppeltipp: doppelt so groß');
  // Doppelt so groß liegt dieselbe Stelle mitten in der Seite, je nach Rollstelle auf einer Zeile (die ginge zu Recht zum Ändern auf): erst nach rechts rollen
  const amRand = await page.evaluate(x => { const f = document.getElementById('edFlaeche'); f.scrollLeft = f.scrollWidth; const r = document.querySelector('#seiten > .seite').getBoundingClientRect(); return (x - r.left) / r.width; }, mitte.l + mitte.w * 0.93); assert.ok(amRand > 0.85, 'Tipp im leeren rechten Rand: ' + amRand);
  await page.mouse.dblclick(mitte.l + mitte.w * 0.93, mitte.t + mitte.h / 2); await zoomBis(breite);
  assert.ok(Math.abs(await zoom(page) - breite) < 0.02, 'zweiter Doppeltipp: zurück auf Breite');
  await page.click('[data-dok-kleiner]'); await page.click('[data-dok-kleiner]'); await page.waitForTimeout(200);
  // Seitensprung
  await page.fill('[data-dok-seite]', '3'); await page.press('[data-dok-seite]', 'Enter'); await page.waitForTimeout(250);
  let oben = await page.evaluate(() => { const fl = document.getElementById('edFlaeche').getBoundingClientRect(); return document.querySelector('#seiten > .seite[data-i="2"]').getBoundingClientRect().top - fl.top; });
  assert.ok(oben >= -2 && oben <= 30, 'Seite 3 oben (' + oben + ')');
  assert.equal(await page.inputValue('[data-dok-seite]'), '3');
  // Seitenbilder
  const minis = await page.evaluate(() => ({ n: document.querySelectorAll('#wppDokMinis [data-dok-mini]').length, sichtbar: document.getElementById('wppDokMinis').getBoundingClientRect().width }));
  assert.equal(minis.n, 3, 'drei Seitenbilder'); assert.ok(minis.sichtbar >= 100, 'Seitenbilder links sichtbar');
  await page.waitForFunction(() => { const c = document.querySelector('#wppDokMinis [data-dok-mini="1"] canvas'); if (!c || !c.width) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && d[i] < 200) return true; return false; }, null, { timeout: 10000 });
  await page.click('#wppDokMinis [data-dok-mini="1"]'); await page.waitForTimeout(250);
  oben = await page.evaluate(() => { const fl = document.getElementById('edFlaeche').getBoundingClientRect(); return document.querySelector('#seiten > .seite[data-i="1"]').getBoundingClientRect().top - fl.top; });
  assert.ok(oben >= -2 && oben <= 30, 'Tipp aufs Seitenbild springt zu Seite 2 (' + oben + ')');
  assert.equal(await page.getAttribute('#wppDokMinis [data-dok-mini="1"]', 'aria-current'), 'page', 'Seitenbild 2 ist die aktuelle Seite');
  // Suche im Dokument (die des Kerns): Treffer gelb, „1 von 36“, Enter/▼ weiter
  await page.fill('#edSuche', 'Widerspruch'); await page.press('#edSuche', 'Enter');
  await page.waitForFunction(() => /von 36$/.test(document.getElementById('wppDokTreffer').textContent), null, { timeout: 10000 });
  const t1 = await page.textContent('#wppDokTreffer');
  await page.click('#edSuchWeiter'); await page.waitForTimeout(150);
  const t2 = await page.textContent('#wppDokTreffer');
  const n1 = parseInt(t1, 10), n2 = parseInt(t2, 10);
  assert.ok(/^\d+ von 36$/.test(t1) && n2 === n1 + 1, 'Treffer „x von 36“, ▼ = nächster (' + t1 + ' → ' + t2 + ')');
  const gelb = await page.evaluate(() => { const f = document.querySelector('.fund'); return f ? getComputedStyle(f).backgroundColor : ''; });
  assert.match(gelb, /rgba\(255, 214, 0/, 'Treffer gelb');
  await foto(page, 'dokument-1280x800');
  assert.deepEqual(fehler, []);
});

test('B2 Spreizen mit zwei Fingern (Handy 360)', { skip: !teil('B'), timeout: 120000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 360, 740, { touch: true });
  await bescheid(page, 2);
  const z0 = await zoom(page);
  await page.evaluate(() => {
    const fl = document.getElementById('edFlaeche'), r = fl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + 200;
    const ev = (typ, id, x) => fl.dispatchEvent(new PointerEvent(typ, { pointerId: id, pointerType: 'touch', clientX: x, clientY: cy, bubbles: true, isPrimary: id === 1 }));
    ev('pointerdown', 1, cx - 30); ev('pointerdown', 2, cx + 30); ev('pointermove', 1, cx - 60); ev('pointermove', 2, cx + 60); ev('pointerup', 1, cx - 60); ev('pointerup', 2, cx + 60);
  });
  await page.waitForTimeout(500);
  assert.ok(Math.abs(await zoom(page) - z0 * 2) < 0.05, 'Spreizen auf den doppelten Abstand = doppelt so groß (' + await zoom(page) + ')');
  assert.deepEqual(fehler, []);
});

test('C Werkzeugleiste: rechts angeheftet ohne Überdeckung, ziehen nach links/unten, gemerkt, einklappen, Doppeltipp = zurück', { skip: !teil('C'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page);
  const lage = async () => ({ l: await rect(page, '#wppWzLeiste'), s: await rect(page, '#seiten > .seite[data-i="0"]'), fl: await rect(page, '#edFlaeche'), d: await page.getAttribute('#wppWzLeiste', 'data-leiste') });
  let m = await lage();
  assert.equal(m.d, 'r', 'ab Werk rechts'); assert.ok(!schneiden(m.l, m.s) && m.fl.r <= m.l.l, 'rechts: Seite und Fläche enden vor der Leiste');
  const werkzeuge = await page.$$eval('#wppWzLeiste [data-gruppe]', bs => bs.map(b => b.textContent.trim()));
  assert.deepEqual(werkzeuge, ['OCR', 'Text ändern', 'Markieren', 'Ausfüllen', 'Seiten', 'Ausgabe', 'KI ✦'], '7 Gruppen, „Text ändern“ direkt unter OCR');
  const g = await rect(page, '[data-leiste-griff]');
  // Ziehen: unter 6 px bleibt es ein Tipp
  await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(g.l + g.w / 2 - 4, g.t + g.h / 2); await page.mouse.up();
  assert.equal(await page.getAttribute('#wppWzLeiste', 'data-leiste'), 'r', 'unter 6 px kein Ziehen');
  await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(400, 300, { steps: 6 }); await page.mouse.move(120, 320, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
  m = await lage();
  assert.equal(m.d, 'l', 'nach links gezogen: links angeheftet');
  assert.ok(!schneiden(m.l, m.s) && m.fl.l >= m.l.r, 'links: die Fläche beginnt rechts der Leiste (Leiste ' + m.l.r + ', Fläche ' + m.fl.l + ')');
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_werkzeugleiste_v1'))).breit.seite, 'l', 'gemerkt');
  await foto(page, 'leiste-links-1280x800');
  await page.reload(); await page.waitForFunction(() => window.WPPDokument && window.__wfpdf && window.__wfpdf.S.docs.length); await page.evaluate(id => window.__wfpdf.oeffneDok(id), await page.evaluate(() => window.__wfpdf.S.docs[0] && window.__wfpdf.S.docs[0].id));
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && document.querySelectorAll('#seiten > .seite').length); await page.waitForTimeout(500);
  assert.equal(await page.getAttribute('#wppWzLeiste', 'data-leiste'), 'l', 'nach dem Neuladen weiter links');
  // nach unten
  const g2 = await rect(page, '[data-leiste-griff]');
  await page.mouse.move(g2.l + g2.w / 2, g2.t + g2.h / 2); await page.mouse.down(); await page.mouse.move(640, 600, { steps: 6 }); await page.mouse.move(640, 780, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
  m = await lage();
  assert.equal(m.d, 'u', 'nach unten gezogen: unten angeheftet');
  assert.ok(m.l.w > m.l.h, 'unten: waagerecht'); assert.ok(m.fl.b <= m.l.t, 'unten: die Fläche endet über der Leiste');
  await foto(page, 'leiste-unten-1280x800');
  // einklappen
  const gu = await rect(page, '[data-leiste-griff]'); // unten waagerecht: der Griff sitzt links
  await page.mouse.move(gu.l + gu.w / 2, gu.t + gu.h / 2); await page.mouse.down(); await page.mouse.move(1100, 400, { steps: 6 }); await page.mouse.move(1200, 400, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(400);
  assert.equal(await page.getAttribute('#wppWzLeiste', 'data-leiste'), 'r', 'nach rechts gezogen');
  const vorher = await rect(page, '#edFlaeche');
  await page.click('[data-leiste-klapp]'); await page.waitForTimeout(500);
  m = await lage();
  assert.equal(m.d, 'r-zu', 'eingeklappt'); assert.ok(m.l.w <= 44, 'eingeklappt schmal (' + m.l.w + ')'); assert.ok(m.fl.w > vorher.w + 30, 'eingeklappt: die Seite bekommt den Platz');
  assert.equal(await page.isVisible('[data-gruppe="markieren"]'), false, 'Werkzeuge eingeklappt verborgen');
  await page.click('[data-leiste-klapp]'); await page.waitForTimeout(300);
  // Doppeltipp auf den Griff = Platz ab Werk
  await page.mouse.move(400, 300); await page.mouse.down(); await page.mouse.up(); // (nichts)
  const g3 = await rect(page, '[data-leiste-griff]');
  await page.mouse.move(g3.l + g3.w / 2, g3.t + g3.h / 2); await page.mouse.down(); await page.mouse.move(200, 400, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300);
  assert.equal(await page.getAttribute('#wppWzLeiste', 'data-leiste'), 'l');
  const g4 = await rect(page, '[data-leiste-griff]');
  await page.mouse.dblclick(g4.l + g4.w / 2, g4.t + g4.h / 2); await page.waitForTimeout(300);
  assert.equal(await page.getAttribute('#wppWzLeiste', 'data-leiste'), 'r', 'Doppeltipp auf den Griff: zurück nach rechts');
  assert.deepEqual(fehler, []);
});

test('D Markieren in 5 Farben + Unterstreichen → echte Anmerkungen; Radieren mit Rückgängig; Bild pixelgleich', { skip: !teil('D'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 2);
  const pix0 = await seitenPixel(page);
  await wz(page, 'markieren');
  assert.equal(await page.getAttribute('#wppWzLeiste [data-gruppe="markieren"]', 'aria-pressed'), 'true');
  const farben = await page.$$eval('#wppUnter [data-farbe]', bs => bs.map(b => b.getAttribute('aria-label')));
  assert.deepEqual(farben, ['Gelb', 'Grün', 'Blau', 'Rosa', 'Orange'], 'fünf Farben');
  for (let i = 0; i < 5; i++) {
    await page.click('#wppUnter [data-farbe="' + farben[i] + '"]');
    const z = await zeile(page, 0, 'Zeile ' + (i + 1) + '');
    await page.mouse.move(z.x0 + 2, z.y); await page.mouse.down(); await page.mouse.move((z.x0 + z.x1) / 2, z.y, { steps: 4 }); await page.mouse.move(z.x1 - 2, z.y, { steps: 4 }); await page.mouse.up();
    await page.waitForFunction(n => window.WPPDokument.marker && window.WPPDokument.marker.stand.markiert >= n, i + 1, { timeout: 15000 });
  }
  await page.click('#wppUnter [data-unterstreichen]');
  const z6 = await zeile(page, 0, 'Zeile 6');
  await page.mouse.move(z6.x0 + 2, z6.y); await page.mouse.down(); await page.mouse.move(z6.x1 - 2, z6.y, { steps: 5 }); await page.mouse.up();
  await page.waitForFunction(() => window.WPPDokument.marker.stand.markiert >= 6, null, { timeout: 15000 });
  let a = await anmerkungen(page);
  assert.equal(a.filter(x => x.art === '/Highlight').length, 5, 'fünf Highlight-Anmerkungen in der gespeicherten PDF');
  assert.equal(a.filter(x => x.art === '/Underline').length, 1, 'eine Underline-Anmerkung');
  assert.equal(new Set(a.filter(x => x.art === '/Highlight').map(x => x.c)).size, 5, 'fünf verschiedene Farben (C)');
  assert.ok(a.every(x => /^wpp-mark-/.test(x.nm) && x.ap && x.q >= 8), 'Kennung, eigenes Erscheinungsbild, QuadPoints');
  assert.deepEqual(await seitenPixel(page), pix0, 'Seiteninhalt (ohne Anmerkungen) pixelgleich');
  // Sichtbar auf der gezeichneten Seite (pdf.js zeichnet das Erscheinungsbild): gelbe Pixel an Zeile 1
  const gelb = await page.evaluate(async () => {
    await new Promise(r => setTimeout(r, 400));
    const el = document.querySelector('#seiten > .seite[data-i="0"]'), c = el.querySelector('canvas'), x = c.getContext('2d'), sx = c.width / el.clientWidth;
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 200 && d[i + 2] < 140) n++; return n;
  });
  assert.ok(gelb > 200, 'Markierung auf der Seite zu sehen (' + gelb + ' gelbe Bildpunkte)');
  await foto(page, 'markieren-1280x800');
  // Radieren: antippen → weg; Rückgängig → wieder da
  await wz(page, 'radieren');
  assert.equal(await page.getAttribute('#wppUnter [data-werkzeug="radieren"]', 'aria-pressed'), 'true');
  const id = a.find(x => x.c === '1,0.88,0.4').nm;
  await page.waitForSelector('.pm-marke[data-mark-id="' + id + '"]');
  const mr = await rect(page, '.pm-marke[data-mark-id="' + id + '"]');
  await page.mouse.click(mr.l + mr.w / 2, mr.t + mr.h / 2);
  await page.waitForFunction(() => window.WPPDokument.marker.stand.radiert >= 1, null, { timeout: 15000 });
  a = await anmerkungen(page);
  assert.equal(a.length, 5, 'Radieren: eine Anmerkung weniger'); assert.ok(!a.some(x => x.nm === id), 'die angetippte ist weg');
  await page.waitForSelector('#toast [data-rueckgaengig]'); await page.click('#toast [data-rueckgaengig]');
  await bis(page, async () => { const d = await PDFLib.PDFDocument.load(await WFP.DB.getFile(window.__wfpdf.S.doc.id)); return d.getPages().reduce((n, p) => n + (p.node.Annots() ? p.node.Annots().size() : 0), 0) === 6; });
  a = await anmerkungen(page);
  assert.equal(a.length, 6, 'Rückgängig: wieder da'); assert.ok(a.some(x => x.nm === id), 'dieselbe Kennung');
  assert.deepEqual(await seitenPixel(page), pix0, 'nach Radieren und Rückgängig: Seiteninhalt pixelgleich');
  // Ausgabe trägt die Markierungen mit (S.bytes = gespeicherte Datei)
  assert.equal(await page.evaluate(async () => (await WFP.DB.getFile(window.__wfpdf.S.doc.id)).length === window.__wfpdf.S.bytes.length), true, 'S.bytes nachgezogen (Teilen/Ausgabe)');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => window.WPPDokument.marker.aktiv), null, 'Esc beendet den Modus');
  assert.equal(await page.isVisible('#wppUnter'), false, 'Esc schließt die Unterleiste');
  assert.deepEqual(fehler, []);
});

test('E Seiten: drehen, löschen, umsortieren (Originalseiten); Felder und Seitentext ziehen mit', { skip: !teil('E'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 3);
  // ein Feld auf Seite 3 (Weg des Kerns: Werkzeug „Text“, dann auf die Seite tippen)
  await wz(page, 'text');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.platzieren), 'text', 'Werkzeug Text: Feld setzen des Kerns');
  await page.evaluate(() => window.WPPDokument.zuSeite(2)); await page.waitForTimeout(200);
  const s3 = await rect(page, '#seiten > .seite[data-i="2"] .lage');
  await page.mouse.click(s3.l + s3.w * 0.3, s3.t + 40);
  await page.waitForFunction(() => window.__wfpdf.S.doc.fields.length === 1);
  // ein zweites Feld auf Seite 1 (wird gedreht): seine Lage muss mit der Seite mitdrehen
  await page.evaluate(() => { const S = window.__wfpdf.S; S.doc.fields.push(Object.assign({}, S.doc.fields[0], { id: 'probe-feld-1', page: 0, x: 10, y: 20, w: 30, h: 4 })); });
  await wz(page, 'seiten');
  await page.waitForSelector('#wppSeiten [data-seite-karte="2"]');
  await page.click('#wppSeiten [data-seite-karte="0"] [data-seite-drehen]');
  await page.click('#wppSeiten [data-seite-karte="1"] [data-seite-weg]');
  await page.focus('#wppSeiten [data-seite-karte="2"]'); await page.keyboard.press('Alt+ArrowLeft'); await page.keyboard.press('Alt+ArrowLeft');
  assert.match(await page.textContent('#wppSeiten [data-seiten-stand]'), /1 Seite wird gelöscht/);
  await foto(page, 'seiten-1280x800');
  await page.click('#wppSeiten [data-seiten-ok]');
  await page.waitForFunction(() => !document.getElementById('wppSeiten') && window.__wppSeitenStand, null, { timeout: 30000 });
  await page.waitForTimeout(500);
  const r = await page.evaluate(async () => {
    const S = window.__wfpdf.S, b = await WFP.DB.getFile(S.doc.id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, t = [];
    for (let n = 1; n <= pdf.numPages; n++) { const p = await pdf.getPage(n); t.push({ text: (await p.getTextContent()).items.map(i => i.str).join(' ').slice(0, 40), rot: p.rotate }); }
    return { t, pages: S.doc.pages.length, sichtbar: document.querySelectorAll('#seiten > .seite').length, feld: S.doc.fields.map(f => f.page), w0: S.doc.pages[1].w > S.doc.pages[1].h, n: document.querySelector('[data-dok-n]').textContent };
  });
  assert.equal(r.pages, 2, 'eine Seite gelöscht'); assert.equal(r.sichtbar, 2); assert.equal(r.n, '2');
  assert.match(r.t[0].text, /Seite 3/, 'Seite 3 steht vorn'); assert.match(r.t[1].text, /Seite 1/, 'danach Seite 1');
  assert.equal(r.t[1].rot, 90, 'Seite 1 um 90° gedreht'); assert.ok(r.w0, 'gedrehte Seite liegt quer');
  assert.deepEqual(r.feld, [0, 1], 'das Feld von Seite 3 steht jetzt auf Seite 1, das von Seite 1 auf Seite 2');
  const gedreht = await page.evaluate(() => { const f = window.__wfpdf.S.doc.fields.find(x => x.id === 'probe-feld-1'); return [f.x, f.y, f.w, f.h].map(v => Math.round(v * 100) / 100); });
  assert.deepEqual(gedreht, [76, 10, 4, 30], 'Feld auf der gedrehten Seite dreht mit (x = 100 − y − h, y = x)');
  // Seitentext zieht mit: Suche findet „Seite 3“ auf der ersten Seite
  await page.fill('#edSuche', 'Seite 3'); await page.press('#edSuche', 'Enter');
  await page.waitForFunction(() => /von/.test(document.getElementById('wppDokTreffer').textContent), null, { timeout: 10000 });
  assert.equal(await page.evaluate(() => window.__wfpdf.S.funde[0].page), 0, 'Suche: Treffer auf der neuen Seite 1');
  assert.equal(await page.evaluate(() => location.hash), '#dok');
  assert.deepEqual(fehler, []);
});

test('F Werkzeuge rufen die Wege des Kerns auf (Ausfüllen, Unterschrift, Teilen, Weiterleiten, Drucken, PDF ausgeben, Mehr)', { skip: !teil('F'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 1);
  const zu = () => page.evaluate(() => { const m = document.getElementById('modals'); m.querySelectorAll('[data-x]').forEach(x => x.click()); m.innerHTML = ''; });
  const fuss = () => page.evaluate(() => getComputedStyle(document.getElementById('edFuss')).display !== 'none' && document.getElementById('edFuss').getBoundingClientRect().height > 0);
  assert.equal(await fuss(), false, '„Feld setzen“-Zeile ab Werk verborgen');
  // Klaus über HS-WPP: keine zweite/dritte Knopfreihe – die Zeile „Feld setzen“ nur bei „Felder setzen“ (Gruppe Ausfüllen), nicht beim Ausfüllen
  await wz(page, 'ausfuellen');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'ausfuellen', 'Ausfüllen: Modus des Kerns');
  assert.equal(await fuss(), false, 'Ausfüllen: keine Zeile des Kerns');
  // „Eintragen“ ist vorgewählt (1.0.33): noch ein Tipp schaltet nicht aus, zurück führt „Ändern“
  await wz(page, 'ausfuellen'); assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'ausfuellen', 'Eintragen noch einmal: bleibt an'); await wz(page, 'bearbeiten');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'bearbeiten', 'Ändern: zurück');
  await wz(page, 'felder');
  assert.equal(await fuss(), true, 'Felder setzen: Zeile „Feld setzen“ da');
  assert.match(await page.textContent('#edFuss'), /Feld setzen/);
  await wz(page, 'felder');
  assert.equal(await fuss(), false, 'Felder setzen noch einmal: wieder weg');
  await wz(page, 'unterschrift');
  assert.equal(await fuss(), true, 'beim Setzen eines Felds steht die Zeile da (Abbrechen)');
  assert.deepEqual(await page.evaluate(() => [window.__wfpdf.S.modus, window.__wfpdf.S.platzieren]), ['bearbeiten', 'unterschrift'], 'Unterschrift: Feld setzen des Kerns');
  await wz(page, 'ausfuellen');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'ausfuellen', 'Ausfüllen: Modus des Kerns');
  assert.equal(await page.getAttribute('#wppWzLeiste [data-gruppe="ausfuellen"]', 'aria-pressed'), 'true');
  await wz(page, 'pdf');
  assert.ok(await page.isVisible('#modals [data-m="fest"]'), 'PDF ausgeben: Dialog des Kerns'); await zu();
  await wz(page, 'drucken');
  // „Ansehen / Drucken“ des Kerns: window.open mit dem festen PDF – in der App zeigt native-files.js daraus die Vorschau mit „Drucken“
  await page.waitForFunction(() => window.__geoeffnet > 0 || document.querySelector('.native-pdf-view'), null, { timeout: 15000 }).catch(() => {});
  assert.ok(await page.evaluate(() => window.__geoeffnet > 0 || !!document.querySelector('.native-pdf-view')), 'Drucken: „Ansehen / Drucken“ des Kerns öffnet das feste PDF');
  await page.evaluate(() => { const v = document.querySelector('.native-pdf-view'); if (v) v.close(); }); await zu();
  for (const w of ['teilen', 'weiterleiten']) {
    const vorher = await page.evaluate(() => window.__geteilt);
    await wz(page, w);
    await page.waitForFunction(v => window.__geteilt > v, vorher, { timeout: 15000 }).catch(() => {});
    assert.ok(await page.evaluate(v => window.__geteilt > v, vorher), w + ': Teilen-Weg des Kerns'); await zu();
  }
  await wz(page, 'ocr');
  assert.equal(await page.evaluate(() => window.WPPOcr.an()), true, 'OCR: schaltet den Knopf der Kopfleiste');
  assert.equal(await page.getAttribute('#wppWzLeiste [data-gruppe="ocr"]', 'data-an'), 'ja', 'OCR-Werkzeug zeigt die Lampe grün');
  await wz(page, 'ocr');
  // Mehr: Speichern, Felder setzen, Felder erkennen, Zuschneiden, Übersetzen, Seite anhängen
  await wz(page, 'mehr');
  const mehr = await page.$$eval('#wppLeisteMehr [data-werkzeug]', bs => bs.map(b => b.textContent.trim()));
  assert.deepEqual(mehr, ['Speichern', 'Felder setzen', 'Felder erkennen', 'Zuschneiden', 'Übersetzen', 'Seite anhängen', 'Zusammenführen']);
  await page.click('#wppLeisteMehr [data-werkzeug="felder"]');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'bearbeiten', 'Felder setzen: Bearbeiten-Modus des Kerns');
  for (const w of ['speichern', 'erkennen', 'anhaengen']) {
    await wz(page, 'mehr'); await page.click('#wppLeisteMehr [data-werkzeug="' + w + '"]'); await page.waitForTimeout(200);
    assert.ok(await page.evaluate(() => document.getElementById('modals').children.length > 0), w + ': Dialog des Kerns geöffnet'); await zu();
  }
  assert.deepEqual(fehler, []);
});

test('G Lage 360 und 1280: kein seitliches Rollen, Leiste verdeckt keinen Text (rechts und links), Tippflächen', { skip: !teil('G'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    await bescheid(page, 2);
    for (const seite of ['r', 'l']) {
      if (seite === 'l') { const g = await rect(page, '[data-leiste-griff]'); await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(w / 2, 300, { steps: 5 }); await page.mouse.move(20, 300, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(600); }
      const m = await page.evaluate(() => {
        const L = document.getElementById('wppWzLeiste').getBoundingClientRect(), seiten = Array.from(document.querySelectorAll('#seiten > .seite')).map(e => e.getBoundingClientRect());
        const kopf = document.getElementById('wppDokKopf').getBoundingClientRect();
        return { leiste: { l: L.left, r: L.right, t: L.top, b: L.bottom }, seiten: seiten.map(r => ({ l: r.left, r: r.right, t: r.top, b: r.bottom })), quer: document.documentElement.scrollWidth > innerWidth, kopfB: kopf.bottom, d: document.getElementById('wppWzLeiste').dataset.leiste,
          kopfQuer: document.getElementById('wppDokKopf').scrollWidth > document.getElementById('wppDokKopf').clientWidth + 1 };
      });
      assert.equal(m.d, seite, w + ': angeheftet ' + seite);
      assert.ok(!m.quer, w + ': kein seitliches Rollen');
      assert.ok(m.seiten.every(s => !schneiden(m.leiste, s)), w + '/' + seite + ': Leiste liegt über keiner Seite');
      assert.ok(m.leiste.t >= m.kopfB - 1, w + ': Leiste unter dem Kopf');
      assert.ok(!m.kopfQuer, w + ': Kopf passt in die Breite');
      // Klaus über HS-WPP: über dem Dokument höchstens zwei Zeilen (App-Kopf + Dokumentzeile), keine Kern-Leiste, rechts drei Symbole
      const z2 = await page.evaluate(() => { const fl = document.getElementById('edFlaeche').getBoundingClientRect().top, app = document.querySelector('header.kopf').getBoundingClientRect(), dok = document.getElementById('wppDokKopf').getBoundingClientRect();
        const rest = [...document.querySelectorAll('#sc-ed > *')].filter(e => !['wppDokKopf', 'edFlaeche', 'wppDokMinis'].includes(e.id) && !['fixed', 'absolute'].includes(getComputedStyle(e).position) && e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().bottom <= fl + 1).map(e => e.id || e.className);
        const sym = [...document.querySelectorAll('#wppDokKopf .wpp-dok-symbole button')].filter(x => x.getBoundingClientRect().width > 0 && x.getBoundingClientRect().right <= innerWidth).map(x => x.getAttribute('aria-label'));
        return { rest, kern: getComputedStyle(document.querySelector('#sc-ed .ed-leiste')).display, zwei: Math.abs(dok.top - app.bottom) <= 2 && Math.abs(fl - dok.bottom) <= 2, dokH: dok.height, sym }; });
      assert.deepEqual(z2.rest, [], w + ': nichts weiter über dem Dokument');
      assert.equal(z2.kern, 'none', w + ': keine Knopfreihe des Kerns');
      assert.ok(z2.zwei && z2.dokH <= 60, w + ': App-Kopf, eine Dokumentzeile (' + z2.dokH + ' px), dann das Dokument');
      assert.deepEqual(z2.sym, ['Speichern', 'Teilen', 'PDF ausgeben'], w + ': rechts drei Symbole ganz zu sehen');
      await foto(page, 'dokument-' + (seite === 'l' ? 'links-' : '') + w + 'x' + h);
    }
    // Maße nach Familienakte „Feste Höhen und Maße“ (Klaus über HS-WPP): Mindestziel 24 × 24 (WCAG 2.2), Einträge der Leiste ~40 px, nichts darüber
    const tipp = await page.evaluate(() => ['[data-dok-zurueck]', '[data-dok-teilen]', '[data-leiste-griff]', '#wppWzLeiste [data-gruppe]', '[data-leiste-klapp]'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }));
    assert.ok(tipp.every(x => x >= 24), w + ': Tippflächen ≥ 24 px (' + tipp.join(', ') + ')');
    const eintrag = await page.evaluate(() => Math.round(document.querySelector('#wppWzLeiste [data-gruppe]').getBoundingClientRect().height));
    assert.ok(eintrag >= 36 && eintrag <= 40, w + ': Werkzeug-Eintrag ~40 px (' + eintrag + ')');
    if (w === 360) {
      const handy = await page.$$eval('#wppWzLeiste [data-gruppe]', bs => bs.map(b => b.querySelector('.wpp-wz-wort').textContent.trim()));
      assert.deepEqual(handy, ['OCR', 'Text ändern', 'Markieren', 'Ausfüllen', 'Seiten', 'Ausgabe', 'KI ✦'], 'Handy: dieselben 7 Gruppen');
      assert.match(await page.textContent('[data-dok-unter]'), /^\s*2 Seiten · 100 %\s*$/, 'Handy: unter dem Namen nur „2 Seiten · 100 %“');
      // Seite nur als kurze Pille beim Blättern (~1,2 s); Tipp darauf → Seite eingeben und springen
      assert.equal(await page.isVisible('#wppDokPille.an'), false, 'Handy: Seiten-Pille ohne Blättern unsichtbar');
      await page.evaluate(() => { const f = document.getElementById('edFlaeche'); f.scrollTop = f.scrollHeight; });
      await page.waitForSelector('#wppDokPille.an', { timeout: 3000 });
      const pl = await page.evaluate(() => { const p = document.getElementById('wppDokPille'), r = p.getBoundingClientRect(), k = document.getElementById('wppDokKopf').getBoundingClientRect(); return { text: p.textContent.replace(/\s+/g, ' ').trim(), wert: p.querySelector('input').value, t: r.top, kb: k.bottom, h: r.height, op: getComputedStyle(p).opacity }; });
      assert.match(pl.text, /Seite\s*von 2/, 'Pille zeigt „Seite x von 2“'); assert.equal(pl.wert, '2', 'Pille zeigt die aktuelle Seite');
      assert.ok(pl.t >= pl.kb, 'Pille unter dem Dokumentkopf'); assert.ok(pl.h >= 24, 'Pille ≥ 24 px hoch');
      await page.waitForTimeout(1700);
      assert.equal(await page.evaluate(() => document.getElementById('wppDokPille').classList.contains('an')), false, 'Pille verschwindet nach ~1,2 s');
      await page.evaluate(() => { const f = document.getElementById('edFlaeche'); f.scrollTop -= 40; });
      await page.waitForSelector('#wppDokPille.an', { timeout: 3000 });
      await page.click('#wppDokPille'); await page.keyboard.type('1'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => window.WPPDokument.jetzt), 0, 'Tipp auf die Pille springt zur eingegebenen Seite');
      const unter = await page.evaluate(() => ({ kopf: document.getElementById('wppDokKopf').getBoundingClientRect().bottom, fl: document.getElementById('edFlaeche').getBoundingClientRect().top, fuss: getComputedStyle(document.getElementById('edFuss')).display }));
      assert.ok(Math.abs(unter.fl - unter.kopf) <= 2, 'Handy: das Dokument beginnt direkt unter dem Dokumentkopf (Kopf ' + unter.kopf + ', Fläche ' + unter.fl + ')');
      assert.equal(unter.fuss, 'none', 'Handy: keine „Feld setzen“-Zeile unten');
      const kh = await page.evaluate(() => document.getElementById('wppDokKopf').getBoundingClientRect().height);
      assert.ok(kh <= 60, 'Handy: Dokumentkopf höchstens zwei Textzeilen hoch, keine Zustandszeile (' + kh + ' px)');
      assert.equal(await page.isVisible('[data-dok-chips]'), false, 'Handy: Zustand zuerst zugeklappt');
      await page.waitForSelector('[data-dok-zustand]:not([hidden])');
      await page.click('[data-dok-zustand]');
      assert.ok(await page.isVisible('[data-dok-chips]') && await page.isVisible('#edBrief, #edPruefung'), 'Tipp auf den Zustandspunkt zeigt Prüfbericht/Briefkopf');
      assert.equal(await page.evaluate(() => document.getElementById('edFlaeche').getBoundingClientRect().top), unter.fl, 'aufgeklappt liegt die Leiste über dem Dokument, nichts rückt');
      await foto(page, 'dokument-zustand-360x740');
      await page.click('[data-dok-zustand]'); assert.equal(await page.isVisible('[data-dok-chips]'), false, 'zweiter Tipp klappt zu');
      await page.click('[data-dok-such-auf]'); assert.ok(await page.isVisible('#edSuche'), 'Handy: Lupe öffnet die Suche');
      await foto(page, 'dokument-suche-360x740');
      await wz(page, 'mehr');
      const mehr = await page.$$eval('#wppLeisteMehr [data-werkzeug]', bs => bs.map(b => b.textContent.trim()));
      assert.deepEqual(mehr, ['Speichern', 'Felder setzen', 'Felder erkennen', 'Zuschneiden', 'Übersetzen', 'Seite anhängen', 'Zusammenführen'], 'Handy: „Mehr“ in der Gruppe Ausgabe');
      // Werkzeuge am Handy: in der Leiste, gleich breit, Symbol mit kurzem Wort (ganzer Name in aria-label), ≥ 24 px
      const u = await page.evaluate(() => { const e = document.getElementById('wppUnter'), r = e.getBoundingClientRect(), b = e.querySelector('[data-werkzeug]'), br = b.getBoundingClientRect(); return { l: r.left, r: r.right, wort: [...e.querySelectorAll('.wpp-uk span')].every(x => x.offsetWidth > 4 && x.scrollWidth <= x.clientWidth + 1), label: [...e.querySelectorAll('button')].every(x => x.getAttribute('aria-label') || x.textContent.trim()), h: Math.round(br.height), leiste: e.parentElement.id, breit: e.parentElement.offsetWidth }; });
      assert.ok(u.l >= 0 && u.r <= w, 'Werkzeuge ganz im Bild'); assert.equal(u.leiste, 'wppWzLeiste', 'Handy: in der Leiste'); assert.equal(u.breit, 60, 'nicht breiter als sonst'); assert.ok(u.wort, 'Wörter ganz zu lesen'); assert.ok(u.label, 'mit Namen (aria-label)'); assert.ok(u.h >= 24, 'Knopf ≥ 24 px');
      const mr = await rect(page, '#wppLeisteMehr'); assert.ok(mr.l >= 0 && mr.r <= w && mr.t >= 0 && mr.b <= h, 'Menü ganz im Bild');
      await foto(page, 'leiste-mehr-360x740');
    }
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('H Kein Augenblick ohne Seitentext: Datei ersetzen (Textschicht, Markieren, Seiten) löscht das Fach „texte“ nicht zwischendurch', { skip: !teil('H'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 1280, 800, { vorher: { wpp_ocr_v1: 'an' } });
  // Wer liest, nachdem das Fach „texte“ für ein Dokument gelöscht wurde und bevor der neue Text steht? Genau dort liest diese Probe.
  await page.evaluate(() => {
    window.__fenster = []; window.__fensterAn = false;
    const del = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (key) {
      const r = del.apply(this, arguments);
      if (window.__fensterAn && this.name === 'texte' && typeof key === 'string') {
        const tx = this.transaction, db = tx.db;
        tx.addEventListener('complete', () => { const g = db.transaction('texte').objectStore('texte').get(key); g.onsuccess = () => window.__fenster.push({ key, da: !!g.result }); });
      }
      return r;
    };
  });
  // 1) Textschicht der Texterkennung (native-ocr.js) an einem erfundenen Scan
  await page.evaluate(async () => {
    const { PDFDocument } = PDFLib, pdf = await PDFDocument.create(), c = document.createElement('canvas'); c.width = 1240; c.height = 1754;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.font = '30px serif';
    for (let i = 0; i < 12; i++) x.fillText('Erfundene Zeile ' + (i + 1) + ' Grundsteuer Musterstadt Bescheid', 100, 140 + i * 90);
    const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.9)), im = await pdf.embedJpg(jpg), p = pdf.addPage([595, 842]); p.drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    const [d] = await window.__wfpdf.importDateien([new File([await pdf.save()], 'Erfundener-Scan-Fenster.pdf', { type: 'application/pdf' })], null, { still: true });
    window.__fensterAn = true; await window.__wfpdf.oeffneDok(d.id);
  });
  await page.waitForFunction(() => window.WPPOcr.stand.schichten.length >= 1, null, { timeout: 180000 });
  await page.waitForTimeout(500);
  const nachOcr = await page.evaluate(() => window.__fenster.slice());
  // 2) Markieren (Datei mit Anmerkung ersetzen) und 3) Seiten (umsortieren)
  await page.evaluate(() => { window.__fensterAn = false; });
  await bescheid(page, 2, 'Erfundener-Bescheid-Fenster');
  await page.evaluate(() => { window.__fensterAn = true; });
  await wz(page, 'markieren');
  const z = await zeile(page, 0, 'Zeile 2');
  await page.mouse.move(z.x0 + 2, z.y); await page.mouse.down(); await page.mouse.move(z.x1 - 2, z.y, { steps: 5 }); await page.mouse.up();
  await page.waitForFunction(() => window.WPPDokument.marker.stand.markiert >= 1, null, { timeout: 15000 });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.WPPDokument.seitenAnwenden([{ quelle: 1, dreh: 0 }, { quelle: 0, dreh: 0 }], window.__wfpdf.S.doc.id));
  await page.waitForTimeout(500);
  const alle = await page.evaluate(() => window.__fenster.slice());
  const luecken = alle.filter(f => !f.da);
  assert.ok(alle.length >= 0 && nachOcr.every(f => f.da), 'Textschicht: kein Augenblick ohne Seitentext (' + JSON.stringify(nachOcr) + ')');
  assert.deepEqual(luecken, [], 'Markieren/Seiten: kein Augenblick ohne Seitentext');
  const text = await page.evaluate(async () => (await WFP.DB.get('texte', window.__wfpdf.S.doc.id)).seiten.map(s => s.map(i => i[0]).join(' ')));
  assert.match(text[0], /Seite 2/, 'Seitentext steht nach dem Umsortieren bei seiner Seite'); assert.match(text[1], /Seite 1/);
  assert.deepEqual(fehler, []);
});

test('I Seiten von Hand ziehen: Seitenbild 3 auf Platz 1 (sofort, mit Rückgängig) und im Seiten-Gitter (Einfügemarke)', { skip: !teil('I'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 3);
  const folge = () => page.evaluate(async () => {
    const S = window.__wfpdf.S, b = await WFP.DB.getFile(S.doc.id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, out = [];
    for (let n = 1; n <= pdf.numPages; n++) out.push(((await (await pdf.getPage(n)).getTextContent()).items.map(i => i.str).join(' ').match(/Seite (\d)/) || [])[1]);
    const t = await WFP.DB.get('texte', S.doc.id); pdf.destroy();
    return { pdf: out.join(','), text: t.seiten.map(s => (s.map(i => i[0]).join(' ').match(/Seite (\d)/) || [])[1]).join(',') };
  });
  const ziehen = async (von, nach, oben) => { const a = await rect(page, von), z = await rect(page, nach);
    await page.mouse.move(a.l + a.w / 2, a.t + a.h / 2); await page.mouse.down(); await page.mouse.move(a.l + a.w / 2, a.t + a.h / 2 - 20, { steps: 4 });
    await page.mouse.move(z.l + z.w / 2, oben ? z.t + 4 : z.t + z.h / 2, { steps: 8 });
    const marke = await page.evaluate(() => { const m = document.querySelector('[data-zf-einfuegen]'); return m ? m.getAttribute('data-zf-einfuegen') : null; });
    await page.mouse.up(); return marke; };
  const m1 = await ziehen('#wppDokMinis [data-dok-mini="2"]', '#wppDokMinis [data-dok-mini="0"]', true);
  assert.equal(m1, 'vor', 'Einfügemarke vor Seite 1');
  await page.waitForFunction(() => window.__wppSeitenStand, null, { timeout: 30000 }); await page.waitForTimeout(400);
  assert.deepEqual(await folge(), { pdf: '3,1,2', text: '3,1,2' }, 'gespeichert: 3, 1, 2 – der Text bleibt bei seiner Seite');
  await foto(page, 'seiten-gezogen-1280x800');
  await page.evaluate(() => { window.__wppSeitenStand = null; });
  await page.click('#toast [data-rueckgaengig]');
  await page.waitForFunction(() => window.__wppSeitenStand, null, { timeout: 30000 }); await page.waitForTimeout(400);
  assert.deepEqual(await folge(), { pdf: '1,2,3', text: '1,2,3' }, 'Rückgängig: wieder 1, 2, 3');
  // Seiten-Gitter: Karte 3 vor Karte 1 ziehen, dann übernehmen
  await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte="2"]');
  await page.evaluate(() => { window.__wppSeitenStand = null; });
  const m2 = await ziehen('#wppSeiten [data-seite-karte="2"] .wpp-seite-bild', '#wppSeiten [data-seite-karte="0"]', false);
  assert.ok(m2 === 'vor' || m2 === 'nach', 'Einfügemarke im Gitter (' + m2 + ')');
  const karten = await page.$$eval('#wppSeiten [data-seite-karte]', ks => ks.map(k => k.dataset.seiteKarte).join(','));
  assert.equal(karten, m2 === 'vor' ? '2,0,1' : '0,2,1', 'Gitter zeigt die neue Folge');
  await page.click('#wppSeiten [data-seiten-ok]');
  await page.waitForFunction(() => window.__wppSeitenStand && !document.getElementById('wppSeiten'), null, { timeout: 30000 }); await page.waitForTimeout(400);
  assert.equal((await folge()).pdf, m2 === 'vor' ? '3,1,2' : '1,3,2', 'Gitter übernommen');
  assert.deepEqual(fehler, []);
});

test('J Werkzeugleiste in drei Stufen (zu · schmal · breit mit Beschreibung), je Gerät gemerkt; Handy: Blatt; Sprachen', { skip: !teil('J'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    await bescheid(page, 2);
    const stand = () => page.evaluate(() => { const L = document.getElementById('wppWzLeiste'), r = L.getBoundingClientRect(), f = document.getElementById('edFlaeche').getBoundingClientRect();
      return { d: L.dataset.leiste, stufe: L.dataset.stufe, w: r.width, l: r.left, flR: f.right, beschr: Array.from(L.querySelectorAll('[data-wz-beschr]')).map(x => x.textContent), titel: (L.querySelector('[data-gruppe="markieren"]') || {}).title,
        aria: L.querySelector('[data-gruppe="seiten"]').getAttribute('aria-description') }; });
    let m = await stand();
    assert.equal(m.stufe, 'schmal', w + ': ab Werk schmal'); assert.equal(m.beschr.length, 0, 'schmal: ohne Beschreibung');
    assert.equal(m.titel, 'Markieren – Text farbig hervorheben', 'Beschreibung als Hinweis (title)');
    assert.equal(m.aria, 'drehen, löschen, ordnen', 'Beschreibung als aria-description');
    await page.click('[data-leiste-breiter]'); await page.waitForTimeout(400);
    m = await stand();
    assert.equal(m.stufe, 'breit'); assert.ok(m.w >= 200, w + ': breit (' + m.w + ' px)');
    assert.ok(m.beschr.includes('Text farbig hervorheben') && m.beschr.includes('drehen, löschen, ordnen') && m.beschr.includes('Text erkennen, durchsuchbar'), 'kurze Beschreibung je Werkzeug');
    assert.ok(m.beschr.every(x => x.length <= 30), 'Beschreibungen ≤ 30 Zeichen');
    if (w === 1280) assert.ok(m.flR <= m.l, '1280 breit: die Seite rückt, die Leiste verdeckt nichts');
    else assert.ok(m.flR > m.l + 100, '360 breit: Blatt über dem Dokument (die Seite rückt nicht)');
    await foto(page, 'leiste-breit-' + w + 'x' + h);
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_werkzeugleiste_v1')))[w === 360 ? 'schmal' : 'breit'].stufe, 'breit', 'Stufe je Gerätebreite gemerkt');
    if (w === 360) {
      await wz(page, 'text'); await page.waitForTimeout(300);
      assert.equal((await stand()).stufe, 'schmal', 'Handy: Tipp auf ein Werkzeug schließt das Blatt');
      assert.equal(await page.evaluate(() => window.__wfpdf.S.platzieren), 'text', '… und das Werkzeug wirkt');
    } else {
      await page.reload(); await page.waitForFunction(() => window.WPPDokument && window.__wfpdf);
      await page.waitForFunction(() => window.__wfpdf.S.docs && window.__wfpdf.S.docs.length); await page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await page.waitForFunction(() => document.querySelectorAll('#seiten > .seite').length); await page.waitForTimeout(500);
      assert.equal((await stand()).stufe, 'breit', 'nach dem Neuladen weiter breit');
      await page.click('[data-leiste-breiter]'); await page.waitForTimeout(200);
      assert.equal((await stand()).stufe, 'schmal', '« zurück auf schmal');
      await page.click('[data-leiste-klapp]'); await page.waitForTimeout(200);
      assert.equal((await stand()).stufe, 'zu', '› einklappen');
      assert.equal(await page.isVisible('[data-leiste-breiter]'), false, 'eingeklappt nur Griff und Aufklappen');
      await foto(page, 'leiste-zu-1280x800');
      await page.click('[data-leiste-klapp]'); await page.waitForTimeout(200);
      // Englisch: Wörter und Beschreibungen aus der eigenen Tafel
      await page.evaluate(() => { document.documentElement.lang = 'en'; }); await page.waitForTimeout(200);
      await page.click('[data-leiste-breiter]'); await page.waitForTimeout(300);
      const en = await page.evaluate(() => ({ w: document.querySelector('#wppWzLeiste [data-gruppe="markieren"] .wpp-wz-wort').textContent, b: document.querySelector('#wppWzLeiste [data-gruppe="markieren"] [data-wz-beschr]').textContent }));
      assert.deepEqual(en, { w: 'Highlight', b: 'Highlight text in colour' }, 'Englisch');
      await page.evaluate(() => { document.documentElement.lang = 'ar'; }); await page.waitForTimeout(300);
      assert.equal(await page.getAttribute('#wppWzLeiste', 'dir'), 'rtl', 'Arabisch: rechts nach links');
      assert.equal(await page.evaluate(() => document.querySelector('#wppWzLeiste [data-gruppe="seiten"] [data-wz-beschr]').textContent), 'تدوير وحذف وترتيب');
      await page.evaluate(() => { document.documentElement.lang = 'de'; });
    }
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('K Zusammenführen: Seiten aus 2 erfundenen PDFs → neues Dokument in richtiger Folge, Originale gleich; umsortieren, entfernen; Lage 360/1280', { skip: !teil('K'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    // Zwei erfundene PDFs: B (2 Seiten) zuerst, dann A (3 Seiten, bleibt offen)
    for (const [name, n, kz] of [['Erfundenes-B', 2, 'B'], ['Erfundenes-A', 3, 'A']]) await page.evaluate(async ({ name, n, kz }) => {
      const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
      for (let s = 0; s < n; s++) { const p = pdf.addPage([595, 842]); p.drawText('Kennung ' + kz + (s + 1) + ' erfundene Seite', { x: 60, y: 760, size: 20, font: f }); }
      await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, {});
    }, { name, n, kz });
    await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && window.__wfpdf.S.doc && window.__wfpdf.S.doc.name === 'Erfundenes-A' && document.querySelectorAll('#seiten > .seite').length === 3, null, { timeout: 30000 });
    await page.waitForTimeout(500);
    const ids = await page.evaluate(() => { const S = window.__wfpdf.S; return { a: S.doc.id, b: S.docs.find(d => d.name === 'Erfundenes-B').id }; });
    const hash = id => page.evaluate(async id => { const b = await WFP.DB.getFile(id); const d = await crypto.subtle.digest('SHA-256', b); return Array.from(new Uint8Array(d)).map(x => x.toString(16).padStart(2, '0')).join(''); }, id);
    const vorher = { a: await hash(ids.a), b: await hash(ids.b) };
    // B, Seite 2 trägt (wie ein gelesener Scan) erkannten Text, der nicht in der Textschicht steht – er muss mitgehen
    await page.evaluate(async id => { const t = await WFP.DB.get('texte', id); t.seiten[1] = t.seiten[1].concat([['Erkannt Zebrastreifen', 10, 50, 30, 2]]); t.ocr = { erkannt: [1] }; await WFP.DB.put('texte', t); }, ids.b);
    // Container: Tablet über das Seitenraster („Container“), Handy über „Mehr“ in der Gruppe Ausgabe
    if (w === 360) { await wz(page, 'mehr'); await page.click('#wppLeisteMehr [data-werkzeug="zusammen"]'); }
    else { await wz(page, 'seiten'); await page.click('#wppSeiten [data-werkzeug="zusammen"]'); }
    await page.waitForSelector('#wppZusammen:not([hidden]) [data-zf-leer]');
    // ＋ an Seite 3 von A, dann B ganz über „PDF aus der Bibliothek“, dann A-Seite 1 per Ziehen (Seitenbild bzw. Griff ⠿ an der Seite)
    await page.evaluate(() => window.WPPDokument.zuSeite(2)); await page.waitForTimeout(200);
    await page.click('#seiten > .seite[data-i="2"] [data-zf-seite-dazu]');
    await page.click('[data-zf-pdf-waehlen]'); await page.fill('[data-zf-wahl-suche]', 'Erfundenes-B'); await page.click('[data-zf-wahl-dok="' + ids.b + '"]'); await page.click('[data-zf-wahl-zu]');
    await page.evaluate(() => window.WPPDokument.zuSeite(0)); await page.waitForTimeout(200);
    const g = await rect(page, '#seiten > .seite[data-i="0"] [data-zf-seite-griff]'), c = await rect(page, '#wppZusammen .zf-liste li:first-child');
    await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(g.l + 30, g.t + 30, { steps: 4 }); await page.mouse.move(c.l + c.w / 2, c.t + 4, { steps: 10 }); await page.mouse.up();
    await page.waitForTimeout(300);
    const liste = () => page.$$eval('#wppZusammen [data-zf-eintrag]', ls => ls.map(l => l.dataset.zfEintrag));
    let l = await liste();
    assert.deepEqual(l, [ids.a + '#0', ids.a + '#2', ids.b + '#0', ids.b + '#1'], w + ': A1 (gezogen, vorn), A3 (＋), B ganz');
    // umsortieren nur per Halten und Ziehen der Zeile (keine ↑/↓, kein eigener Griff): B2 vor B1 ziehen, dann A3 entfernen
    assert.equal(await page.$$eval('#wppZusammen [data-zf-hoch], #wppZusammen [data-zf-runter], #wppZusammen [data-zf-griff]', x => x.length), 0, 'keine ↑/↓ und kein Griff je Zeile');
    const z4 = await rect(page, '#wppZusammen [data-zf-zeile="4"] [data-zf-name]'), z3 = await rect(page, '#wppZusammen [data-zf-zeile="3"]');
    await page.mouse.move(z4.l + 10, z4.t + z4.h / 2); await page.mouse.down(); await page.mouse.move(z4.l + 10, z4.t - 8, { steps: 4 }); await page.mouse.move(z3.l + 40, z3.t + 3, { steps: 8 }); await page.mouse.up();
    await page.waitForTimeout(200);
    l = await liste(); assert.deepEqual(l, [ids.a + '#0', ids.a + '#2', ids.b + '#1', ids.b + '#0'], 'Ziehen verschiebt');
    // Tastatur: Zeile wählen, Alt+↓ / Alt+↑
    await page.focus('#wppZusammen [data-zf-zeile="3"]'); await page.keyboard.press('Alt+ArrowDown');
    l = await liste(); assert.deepEqual(l, [ids.a + '#0', ids.a + '#2', ids.b + '#0', ids.b + '#1'], 'Alt+↓ verschiebt');
    await page.keyboard.press('Alt+ArrowUp');
    l = await liste(); assert.deepEqual(l, [ids.a + '#0', ids.a + '#2', ids.b + '#1', ids.b + '#0'], 'Alt+↑ verschiebt zurück (Fokus bleibt auf der Zeile)');
    const zeile = await page.evaluate(() => { const li = document.querySelector('#wppZusammen [data-zf-zeile="1"]'), w = li.querySelector('[data-zf-weg]').getBoundingClientRect(), n = li.querySelector('[data-zf-name]');
      return { h: Math.round(li.getBoundingClientRect().height), weg: [Math.round(w.width), Math.round(w.height)], title: li.title, ganz: n.scrollHeight <= n.clientHeight + 1 && n.scrollWidth <= n.clientWidth + 1, pdf: document.querySelectorAll('#wppZusammen [data-zf-pdf-waehlen]').length, kopf: document.querySelector('#wppZusammen .zf-kopf').textContent }; });
    assert.equal(zeile.h, 36, 'Zeile 36 px'); assert.deepEqual(zeile.weg, [28, 28], 'Papierkorb 28 × 28');
    assert.ok(zeile.ganz || /Erfundenes-A · Seite 1/.test(zeile.title), 'Name ganz lesbar oder vollständig im Hinweis (' + zeile.title + ')');
    assert.equal(zeile.pdf, 1, 'genau ein Knopf „+ PDF“'); assert.match(zeile.kopf, /Zusammenführen· 4 Seiten/, 'Kopf „Zusammenführen · n Seiten“');
    await page.click('#wppZusammen [data-zf-weg="2"]');
    l = await liste(); assert.deepEqual(l, [ids.a + '#0', ids.b + '#1', ids.b + '#0'], 'entfernt');
    // Lage: Container verdeckt keine Seite, Leiste verdeckt den Container nicht
    const lage = await page.evaluate(() => { const r = e => { const x = e.getBoundingClientRect(); return { l: x.left, r: x.right, t: x.top, b: x.bottom }; };
      return { zf: r(document.getElementById('wppZusammen')), leiste: r(document.getElementById('wppWzLeiste')), seiten: Array.from(document.querySelectorAll('#seiten > .seite')).map(r), fl: r(document.getElementById('edFlaeche')), quer: document.documentElement.scrollWidth > innerWidth }; });
    const sichtbar = s => ({ l: Math.max(s.l, lage.fl.l), r: Math.min(s.r, lage.fl.r), t: Math.max(s.t, lage.fl.t), b: Math.min(s.b, lage.fl.b) });
    assert.ok(lage.seiten.map(sichtbar).every(s => s.r <= s.l || s.b <= s.t || !schneiden(s, lage.zf)), w + ': kein sichtbarer Teil einer Seite unter dem Container');
    assert.ok(!schneiden(lage.fl, lage.zf), w + ': Fläche und Container nebeneinander/übereinander');
    assert.ok(!schneiden(lage.zf, lage.leiste), w + ': Leiste verdeckt den Container nicht'); assert.ok(!lage.quer, w + ': kein seitliches Rollen');
    await foto(page, 'zusammen-' + w + 'x' + h);
    // Zusammenführen → neues Dokument
    await page.click('#wppZusammen [data-zf-los]');
    await page.waitForFunction(() => window.__wppZusammenStand, null, { timeout: 30000 });
    const neu = await page.evaluate(async () => {
      const id = window.__wppZusammenStand.id, b = await WFP.DB.getFile(id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, out = [];
      for (let n = 1; n <= pdf.numPages; n++) out.push(((await (await pdf.getPage(n)).getTextContent()).items.map(i => i.str).join(' ').match(/Kennung (\w\d)/) || [])[1]);
      const t = await WFP.DB.get('texte', id); pdf.destroy();
      return { zebra: t.seiten.map(s => s.some(i => /Zebrastreifen/.test(i[0]))), erkannt: (t.ocr && t.ocr.erkannt) || [], folge: out.join(','), text: t.seiten.map(s => (s.map(i => i[0]).join(' ').match(/Kennung (\w\d)/) || [])[1]).join(','), inBib: window.__wfpdf.S.docs.some(d => d.id === id), name: window.__wfpdf.S.docs.find(d => d.id === id).name };
    });
    assert.equal(neu.folge, 'A1,B2,B1', 'neues PDF in der Reihenfolge des Containers');
    assert.deepEqual(neu.zebra, [false, true, false], 'erkannter Text von B2 geht mit (Seite 2 des neuen Dokuments)'); assert.deepEqual(neu.erkannt, [1], 'als erkannt vermerkt – wird nicht neu gelesen'); assert.equal(neu.text, 'A1,B2,B1', 'Seitentext je Seite mitgenommen');
    assert.ok(neu.inBib, 'neues Dokument in der Bibliothek'); assert.match(neu.name, /^Zusammengeführt – /);
    assert.deepEqual({ a: await hash(ids.a), b: await hash(ids.b) }, vorher, 'Originale byte-gleich');
    assert.ok(await page.isVisible('[data-zf-ergebnis] [data-zf-teilen]'), 'Ergebnis mit „Teilen“');
    assert.equal(await page.$$eval('.wpp-meldung, #wppMeldung', t => t.length), 0, 'nur ein Hinweis zur Zeit (der des Kerns, keine zweite Meldung darüber)');
    const v = await page.evaluate(() => window.__geteilt); await page.click('[data-zf-ergebnis] [data-zf-teilen]');
    await page.waitForFunction(v => window.__geteilt > v, v, { timeout: 15000 });
    await page.evaluate(() => { const m = document.getElementById('modals'); m.innerHTML = ''; });
    await foto(page, 'zusammen-fertig-' + w + 'x' + h);
    if (w === 1280) {
      // Weg aus „Stapel prüfen“ (Knopf „In den Container“ ruft WPPDokument.zusammenMit mit den abgelegten Briefen)
      await page.evaluate(ids => window.WPPDokument.zusammenMit([ids.b]), ids); await page.waitForTimeout(500);
      assert.deepEqual(await liste(), [ids.b + '#0', ids.b + '#1'], 'zusammenMit legt die Briefe ganz hinein');
      assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.name), 'Erfundenes-B', '… und öffnet den ersten');
      assert.match(await readFile(join(root, 'native/native-stapel.mjs'), 'utf8'), /data-stapel-zusammen[\s\S]*WPPDokument\.zusammenMit\(f\.teileIds\)[\s\S]*WPPDokument\.zusammenMit\(erg\.ids\)/, 'Stapel prüfen: Knopf „In den Container“ an beiden Stellen');
    }
    if (w === 360) {
      await page.click('[data-zf-klapp]'); await page.waitForTimeout(300);
      const zu = await page.evaluate(() => document.getElementById('wppZusammen').getBoundingClientRect().height);
      assert.ok(zu <= 50, 'Handy: Container einklappbar (' + zu + ' px)');
    }
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('L Leiste: oben bündig unter dem Dokumentkopf, Höhe ziehen und gemerkt, nie über Container oder „Feld setzen“, Einklappen zum Tab', { skip: !teil('L'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    await bescheid(page, 2);
    const m = () => page.evaluate(() => { const L = document.getElementById('wppWzLeiste').getBoundingClientRect(), k = document.getElementById('wppDokKopf').getBoundingClientRect(), f = document.getElementById('edFlaeche').getBoundingClientRect();
      return { t: L.top, b: L.bottom, l: L.left, r: L.right, w: L.width, h: L.height, kopf: k.bottom, flR: f.right, d: document.getElementById('wppWzLeiste').dataset.leiste }; });
    let a = await m();
    assert.ok(a.t - a.kopf >= 6 && a.t - a.kopf <= 12, w + ': ab Werk oben bündig, ~8 px unter dem Dokumentkopf (' + (a.t - a.kopf) + ')');
    // Höhe ziehen (gleiche Seite) und gemerkt
    const g = await rect(page, '[data-leiste-griff]');
    await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(g.l + g.w / 2, g.t + 60, { steps: 5 }); await page.mouse.move(g.l + g.w / 2, g.t + 120, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(300);
    const nach = await m();
    assert.equal(nach.d, 'r', 'bleibt rechts'); assert.ok(nach.t > a.t + 60, w + ': Höhe folgt dem Ziehen (' + a.t + ' → ' + nach.t + ')');
    assert.ok(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_werkzeugleiste_v1')))[w <= 600 ? 'schmal' : 'breit'].oben >= 8, 'Höhe in % gemerkt');
    await page.reload(); await page.waitForFunction(() => window.WPPDokument && window.__wfpdf);
    await page.waitForFunction(() => window.__wfpdf.S.docs && window.__wfpdf.S.docs.length); await page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await page.waitForFunction(() => document.querySelectorAll('#seiten > .seite').length); await page.waitForTimeout(600);
    assert.ok(Math.abs((await m()).t - nach.t) <= 8, w + ': nach dem Neuladen auf derselben Höhe');
    const g2 = await rect(page, '[data-leiste-griff]'); await page.mouse.dblclick(g2.l + g2.w / 2, g2.t + g2.h / 2); await page.waitForTimeout(300);
    a = await m(); assert.ok(a.t - a.kopf >= 6 && a.t - a.kopf <= 12, 'Doppeltipp: zurück oben bündig');
    // „Feld setzen“-Zeile offen: die Leiste endet darüber
    if (w === 1280) {
      await wz(page, 'mehr'); await page.click('#wppLeisteMehr [data-werkzeug="felder"]'); await page.waitForTimeout(400);
      const fuss = await rect(page, '#edFuss'); a = await m();
      assert.ok(a.b <= fuss.t + 1, '1280: Leiste endet über der „Feld setzen“-Zeile (' + a.b + ' / ' + fuss.t + ')');
      await wz(page, 'mehr'); await page.click('#wppLeisteMehr [data-werkzeug="felder"]'); await page.waitForTimeout(300);
    } else {
      // Handy: Container unten offen – die Leiste liegt nie darüber, Einklappen bleibt erreichbar (vorher weit nach unten gezogen)
      const g3 = await rect(page, '[data-leiste-griff]');
      await page.mouse.move(g3.l + g3.w / 2, g3.t + g3.h / 2); await page.mouse.down(); await page.mouse.move(g3.l + g3.w / 2, g3.t + 100, { steps: 5 }); await page.mouse.move(g3.l + g3.w / 2, h * 0.7, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(300);
      await wz(page, 'mehr'); await page.click('#wppLeisteMehr [data-werkzeug="zusammen"]'); await page.waitForTimeout(500);
      const c = await rect(page, '#wppZusammen'); a = await m();
      assert.ok(a.b <= c.t + 1, '360: Leiste endet über dem Container (' + a.b + ' / ' + c.t + ')');
      assert.ok(await page.isVisible('[data-leiste-klapp]'), 'Einklappen sichtbar, auch mit Container');
      await foto(page, 'leiste-container-360x740');
    }
    // Einklappen → nur ein schmaler Tab am Rand, Dokument frei; Aufklappen → alte Stufe
    if (w === 1280) { await page.click('[data-leiste-breiter]'); await page.waitForTimeout(200); }
    const vorStufe = await page.getAttribute('#wppWzLeiste', 'data-stufe');
    const k = await page.evaluate(() => { const b = document.querySelector('[data-leiste-klapp]'); const r = b.getBoundingClientRect(); return { w: r.width, h: r.height, r: b.dataset.richtung, svg: b.querySelector('path').getAttribute('d'), fill: b.querySelector('svg').getAttribute('fill') }; });
    assert.ok(k.w >= 24 && k.h >= 24 && k.w <= 32, 'Einklapp-Dreieck 24–28 px (' + k.w + ')'); assert.equal(k.r, 'rechts', 'offen: Dreieck zeigt zum Rand'); assert.equal(k.fill, 'none', 'nur Umriss');
    await page.click('[data-leiste-klapp]'); await page.waitForTimeout(400);
    a = await m();
    assert.equal(a.d, 'r-zu'); assert.ok(Math.round(a.w) === 24 && a.h >= 70 && a.h <= 80, 'eingeklappt: Tab 24 × 76 (Mindestziel 24 px, Abnahme HS-WPP) (' + a.w + ' × ' + a.h + ')');
    assert.ok(a.r >= w - 1, 'Tab am Rand'); assert.ok(a.flR >= w - 28, 'Dokument frei bis an den Tab (' + a.flR + ')');
    assert.equal(await page.getAttribute('[data-leiste-klapp]', 'data-richtung'), 'links', 'eingeklappt: Dreieck ◁ zeigt in den Bildschirm');
    await foto(page, 'leiste-tab-' + w + 'x' + h);
    await page.click('[data-leiste-klapp]'); await page.waitForTimeout(300);
    assert.equal(await page.getAttribute('#wppWzLeiste', 'data-stufe'), vorStufe, 'Aufklappen: wieder die alte Stufe (' + vorStufe + ')');
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('M Markierungen jederzeit änderbar: fremde und eigene, nach Ausgeben + neu Einlesen; Notiz am Rand; Text kopieren; Filter je Farbe', { skip: !teil('M'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  // Erfundenes PDF mit einer FREMDEN Markierung (pdf-lib, ohne /NM und ohne Erscheinungsbild) und einer Durchstreichung
  await page.evaluate(async () => {
    const L = PDFLib, pdf = await L.PDFDocument.create(), f = await pdf.embedFont(L.StandardFonts.Helvetica);
    for (let s = 0; s < 2; s++) { const p = pdf.addPage([595, 842]); p.drawText('Grundsteuerbescheid Musterstadt Seite ' + (s + 1), { x: 60, y: 760, size: 18, font: f }); for (let i = 0; i < 12; i++) p.drawText('Gegen diesen Bescheid ist der Widerspruch moeglich Zeile ' + (i + 1), { x: 60, y: 700 - i * 30, size: 12, font: f }); }
    const p0 = pdf.getPage(0), ctx = pdf.context;
    const hl = (st, y, c) => p0.node.addAnnot(ctx.register(ctx.obj({ Type: 'Annot', Subtype: st, Rect: [58, y - 3, 400, y + 12], QuadPoints: [58, y + 12, 400, y + 12, 58, y - 3, 400, y - 3], C: c, F: 4 })));
    hl('Highlight', 400, [0.55, 0.91, 0.6]); hl('StrikeOut', 370, [1, 0.66, 0.3]);
    await window.__wfpdf.importDateien([new File([await pdf.save()], 'Erfundenes-Fremd.pdf', { type: 'application/pdf' })], null, {});
  });
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && document.querySelectorAll('#seiten > .seite').length === 2, null, { timeout: 30000 });
  await page.waitForFunction(() => window.WPPDokument.marker && window.WPPDokument.marker.marken.length === 2, null, { timeout: 15000 });
  const pix0 = await seitenPixel(page);
  let mk = await page.evaluate(() => window.WPPDokument.marker.marken.map(m => m.art + ':' + m.farbe));
  assert.deepEqual(mk.sort(), ['Highlight:Grün', 'StrikeOut:Orange'], 'fremde Markierungen erkannt (Highlight, StrikeOut)');
  // eigene Markierung dazu
  await wz(page, 'markieren'); await page.click('#wppUnter [data-farbe="Gelb"]');
  const z1 = await zeile(page, 0, 'Zeile 1');
  await page.mouse.move(z1.x0 + 2, z1.y); await page.mouse.down(); await page.mouse.move(z1.x1 - 2, z1.y, { steps: 5 }); await page.mouse.up();
  await page.waitForFunction(() => window.WPPDokument.marker.stand.markiert >= 1, null, { timeout: 15000 });
  // Text kopieren
  await page.click('#wppUnter [data-werkzeug="kopieren"]');
  const z3 = await zeile(page, 0, 'Zeile 3');
  await page.mouse.move(z3.x0 + 2, z3.y); await page.mouse.down(); await page.mouse.move(z3.x1 - 2, z3.y, { steps: 5 }); await page.mouse.up();
  await page.waitForFunction(() => /Text kopiert/.test((document.getElementById('toast') || {}).textContent || ''), null, { timeout: 10000 });
  const ablage = await page.evaluate(() => navigator.clipboard.readText().catch(e => 'Fehler: ' + e.message));
  assert.match(ablage, /Widerspruch moeglich Zeile 3/, 'Text liegt wirklich in der Zwischenablage');
  // Notiz am Rand
  await page.click('#wppUnter [data-werkzeug="notiz"]');
  const z5 = await zeile(page, 0, 'Zeile 5');
  await page.mouse.click((z5.x0 + z5.x1) / 2, z5.y);
  await page.waitForSelector('#pmBlatt [data-pm-notiz]', { timeout: 15000 });
  await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene Randnotiz'); await page.click('#pmBlatt [data-pm-zu]');
  await page.waitForFunction(() => window.WPPDokument.marker.marken.some(m => m.art === 'Text' && m.notiz === 'Erfundene Randnotiz'), null, { timeout: 15000 });
  const rand = await page.evaluate(async () => {
    const el = document.querySelector('#seiten > .seite[data-i="0"]'), r = el.getBoundingClientRect(), n = el.querySelector('.pm-notiz').getBoundingClientRect();
    const S = window.__wfpdf.S, p = await S.pdf.getPage(1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
    const woerter = tc.items.filter(i => i.str.trim()).map(i => { const tr = pdfjsLib.Util.transform(vp.transform, i.transform), fh = Math.hypot(tr[2], tr[3]); return { l: r.left + tr[4] / vp.width * r.width, r: r.left + (tr[4] + i.width) / vp.width * r.width, t: r.top + (tr[5] - fh) / vp.height * r.height, b: r.top + tr[5] / vp.height * r.height }; });
    return { ueber: woerter.some(w => n.left < w.r && w.l < n.right && n.top < w.b && w.t < n.bottom), strich: !!el.querySelector('.pm-notiz-strich line'), amRand: n.left - r.left < r.width * 0.1 || r.right - n.right < r.width * 0.1 };
  });
  assert.ok(!rand.ueber, 'Notiz-Symbol liegt nicht über Text'); assert.ok(rand.amRand, 'Notiz am Rand der Seite'); assert.ok(rand.strich, 'kurzer Strich zur Stelle');
  await page.keyboard.press('Escape');
  await foto(page, 'markieren-notiz-1280x800');
  // Ausgeben („fest“, Weg des Kerns) und neu einlesen: alles wieder da und bearbeitbar
  const neuId = await page.evaluate(async () => {
    const S = window.__wfpdf.S, e = await WFP.Export.exportieren(S.doc, S.bytes, 'fest', {}), by = e.bytes || e;
    const [d] = await window.__wfpdf.importDateien([new File([by], 'Erfundenes-Fremd-ausgegeben.pdf', { type: 'application/pdf' })], null, { still: true });
    await window.__wfpdf.oeffneDok(d.id); return d.id;
  });
  await page.waitForFunction(id => window.__wfpdf.S.doc.id === id && window.WPPDokument.marker.marken.length === 4, neuId, { timeout: 20000 });
  mk = await page.evaluate(() => window.WPPDokument.marker.marken.map(m => m.art + ':' + m.farbe + (m.notiz && m.art === 'Text' ? ':' + m.notiz : '')));
  assert.deepEqual(mk.sort(), ['Highlight:Gelb', 'Highlight:Grün', 'StrikeOut:Orange', 'Text:Gelb:Erfundene Randnotiz'], 'nach Ausgeben + neu Einlesen: alle Markierungen und die Notiz erkannt');
  // fremde (grüne) antippen → Blau, mit Notiz; Rückgängig; dann entfernen
  const gruen = await page.evaluate(() => window.WPPDokument.marker.marken.find(m => m.farbe === 'Grün').id);
  await page.evaluate(() => window.WPPDokument.zuSeite(0)); await page.waitForTimeout(200);
  await page.evaluate(id => document.querySelector('.pm-marke[data-mark-id="' + id + '"]').scrollIntoView({ block: 'center' }), gruen); await page.waitForTimeout(200);
  const gr = await rect(page, '.pm-marke[data-mark-id="' + gruen + '"]');
  await page.mouse.click(gr.l + gr.w / 2, gr.t + gr.h / 2);
  await page.waitForSelector('#pmBlatt');
  await page.click('#pmBlatt [data-pm-notiz-auf]'); // kurze Leiste an der Stelle → Notiz dazu (1.0.31)
  await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene Bemerkung'); await page.click('#pmBlatt [data-pm-farbe="Blau"]');
  await page.waitForFunction(() => window.WPPDokument.marker.marken.some(m => m.farbe === 'Blau' && m.notiz === 'Erfundene Bemerkung'), null, { timeout: 15000 });
  let a = await anmerkungen(page);
  assert.ok(a.some(x => x.c === '0.46,0.75,0.99' && /^wpp-mark-/.test(x.nm)), 'Farbe geändert, eigene Kennung, im PDF');
  await page.waitForSelector('#toast [data-rueckgaengig]'); await page.click('#toast [data-rueckgaengig]');
  await page.waitForFunction(() => window.WPPDokument.marker.marken.some(m => m.farbe === 'Grün') && !window.WPPDokument.marker.marken.some(m => m.farbe === 'Blau'), null, { timeout: 15000 });
  const gruen2 = await page.evaluate(() => window.WPPDokument.marker.marken.find(m => m.farbe === 'Grün').id);
  await page.evaluate(id => document.querySelector('.pm-marke[data-mark-id="' + id + '"]').scrollIntoView({ block: 'center' }), gruen2); await page.waitForTimeout(200);
  const gr2 = await rect(page, '.pm-marke[data-mark-id="' + gruen2 + '"]');
  await page.mouse.click(gr2.l + gr2.w / 2, gr2.t + gr2.h / 2); await page.waitForSelector('#pmBlatt'); await page.click('#pmBlatt [data-pm-weg]');
  await page.waitForFunction(() => !window.WPPDokument.marker.marken.some(m => m.farbe === 'Grün'), null, { timeout: 15000 });
  assert.equal((await anmerkungen(page)).length, 3, 'fremde Markierung entfernt');
  // Filter: Gelb ausblenden (nur Anzeige), Springen, Gelb löschen + Rückgängig, Alle löschen + Rückgängig
  await wz(page, 'markieren'); await page.click('#wppUnter [data-werkzeug="filter"]');
  await page.waitForSelector('#wppFilter');
  const vorFilter = await page.evaluate(async () => (await WFP.DB.getFile(window.__wfpdf.S.doc.id)).length);
  await page.click('#wppFilter [data-filter-kat="Gelb"] [data-filter-zeigen]'); await page.waitForTimeout(600);
  const f1 = await page.evaluate(() => ({ gelb: document.querySelectorAll('.pm-marke[data-farbe="Gelb"]').length, unter: document.querySelectorAll('.pm-marke[data-art="StrikeOut"]').length, gelbPx: (() => { const el = document.querySelector('#seiten > .seite[data-i="0"]'), c = el.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 200 && d[i + 2] < 140) n++; return n; })() }));
  assert.equal(f1.gelb, 0, 'Gelb ausgeblendet'); assert.ok(f1.unter > 0, 'andere bleiben'); assert.ok(f1.gelbPx < 50, 'auf der Seite nicht mehr zu sehen (' + f1.gelbPx + ')');
  assert.equal(await page.evaluate(async () => (await WFP.DB.getFile(window.__wfpdf.S.doc.id)).length), vorFilter, 'Filter ändert das PDF nicht');
  await foto(page, 'markieren-filter-1280x800');
  await page.click('#wppFilter [data-filter-kat="Gelb"] [data-filter-zeigen]'); await page.waitForTimeout(400);
  assert.ok(await page.evaluate(() => document.querySelectorAll('.pm-marke[data-farbe="Gelb"]').length) > 0, 'wieder gezeigt');
  await page.evaluate(() => { document.getElementById('edFlaeche').scrollTop = 99999; });
  await page.click('#wppFilter [data-filter-kat="Notizen"] [data-filter-runter]'); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => window.WPPDokument.jetzt), 0, 'Springen ▼ zur Notiz auf Seite 1');
  await page.click('#wppFilter [data-filter-kat="Gelb"] [data-filter-weg]');
  await page.waitForFunction(() => !window.WPPDokument.marker.marken.some(m => m.farbe === 'Gelb' && m.art === 'Highlight'), null, { timeout: 15000 });
  a = await anmerkungen(page); assert.deepEqual(a.map(x => x.art).sort(), ['/StrikeOut', '/Text'], 'nur Gelb entfernt');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => window.WPPDokument.marker.marken.length === 3, null, { timeout: 15000 });
  await page.click('#wppFilter [data-filter-alle]'); await page.waitForFunction(() => window.WPPDokument.marker.marken.length === 0, null, { timeout: 15000 });
  assert.equal((await anmerkungen(page)).length, 0, 'Alle gelöscht – gespeichertes PDF ohne Anmerkung');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => window.WPPDokument.marker.marken.length === 3, null, { timeout: 15000 });
  assert.deepEqual(await seitenPixel(page), pix0, 'Seiteninhalt die ganze Zeit pixelgleich');
  assert.deepEqual(fehler, []);
});

test('N Leiste unten an Tablet und Handy: waagerecht, über der Systemleiste, Unterleiste nach oben, ▽/△, gemerkt, über dem Container', { skip: !teil('N'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    await bescheid(page);
    const g = await rect(page, '[data-leiste-griff]');
    await page.mouse.move(g.l + g.w / 2, g.t + g.h / 2); await page.mouse.down(); await page.mouse.move(w / 2, h * 0.6, { steps: 6 }); await page.mouse.move(w / 2, h - 8, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
    const lage = () => page.evaluate(() => {
      const L = document.getElementById('wppWzLeiste'), r = L.getBoundingClientRect(), fl = document.getElementById('edFlaeche').getBoundingClientRect();
      const gr = [...L.querySelectorAll('[data-gruppe], [data-leiste-klapp], [data-leiste-griff]')].map(x => x.getBoundingClientRect()).map(q => q.width > 0 && q.left >= r.left - 1 && q.right <= r.right + 1 && q.top >= r.top - 1 && q.bottom <= r.bottom + 1);
      return { d: L.dataset.leiste, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, flB: fl.bottom, flH: fl.height, gruppen: gr, boden: L.style.bottom, richtung: L.querySelector('[data-leiste-klapp]').dataset.richtung, quer: document.documentElement.scrollWidth > innerWidth };
    });
    let m = await lage();
    await foto(page, 'leiste-unten-' + w + 'x' + h);
    assert.equal(m.d, 'u', w + ': nach unten gezogen → unten angeheftet');
    assert.ok(m.w > m.h, w + ': waagerecht'); assert.ok(m.l >= 0 && m.r <= w && m.b <= h, w + ': ganz im Bild');
    assert.ok(m.gruppen.length === 9 && m.gruppen.every(Boolean), w + ': Griff, alle 7 Gruppen und ▽ ganz zu sehen ' + JSON.stringify(m.gruppen));
    assert.ok(m.flB <= m.t + 1, w + ': das Dokument endet über der Leiste (Fläche ' + m.flB + ', Leiste ' + m.t + ')');
    assert.match(m.boden, /--sicher-unten/, w + ': über der Systemleiste (safe-area)');
    assert.ok(!m.quer, w + ': kein seitliches Rollen');
    assert.equal(m.richtung, 'runter', w + ': offenes Dreieck ▽ zum Rand');
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_werkzeugleiste_v1')))[w > 600 ? 'breit' : 'schmal'].seite, 'u', w + ': gemerkt');
    // Werkzeuge: am Tablet eine Reihe über der Leiste, am Handy in ihr (gleich hoch); nichts unter ihr
    await wz(page, 'markieren'); await page.waitForSelector('#wppUnter:not([hidden])'); await page.waitForTimeout(400);
    const u = await rect(page, '#wppUnter'), mu = await lage();
    if (w > 600) assert.ok(u.b <= m.t + 1 && u.t >= 0 && u.l >= 0 && u.r <= w, w + ': Werkzeuge über der Leiste und im Bild');
    else assert.ok(u.t >= mu.t && u.b <= mu.b && u.l >= mu.l && u.r <= mu.r && mu.h <= m.h + 2 && mu.b <= h && mu.l >= 0 && mu.r <= w, w + ': Werkzeuge in der Leiste, gleich hoch ' + JSON.stringify([u, mu]));
    await foto(page, 'leiste-unten-markieren-' + w + 'x' + h);
    await wz(page, 'markieren'); await page.waitForTimeout(300);
    // einklappen ▽ → Lasche unten, △ klappt wieder auf
    await page.click('[data-leiste-klapp]'); await page.waitForTimeout(400);
    const z = await lage();
    assert.equal(z.d, 'u-zu', w + ': eingeklappt'); assert.equal(z.richtung, 'hoch', w + ': △ zeigt nach oben'); assert.ok(z.h >= 24 && z.h <= 26 && z.b <= h, w + ': flache Lasche am unteren Rand (' + z.h + ')');
    assert.ok(z.flH > m.flH + 20, w + ': eingeklappt bekommt das Dokument den Platz');
    await foto(page, 'leiste-unten-zu-' + w + 'x' + h);
    await page.click('[data-leiste-klapp]'); await page.waitForTimeout(400);
    assert.equal((await lage()).d, 'u', w + ': wieder aufgeklappt');
    // nach dem Neuladen weiter unten
    await page.reload(); await page.waitForFunction(() => window.WPPDokument && window.__wfpdf);
    await page.waitForFunction(() => window.__wfpdf.S.docs && window.__wfpdf.S.docs.length); await page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id));
    await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && document.querySelectorAll('#seiten > .seite').length); await page.waitForTimeout(500);
    assert.equal((await lage()).d, 'u', w + ': nach dem Neuladen weiter unten');
    if (w === 360) {
      // Handy: Container offen → die Leiste steht darüber, nichts deckt sich
      await page.evaluate(() => window.WPPDokument.werkzeug('zusammen')); await page.waitForTimeout(600);
      await page.waitForSelector('#wppZusammen:not([hidden])');
      const c = await rect(page, '#wppZusammen'), n = await lage();
      assert.ok(n.b <= c.t + 1, '360: Leiste über dem Container (Leiste ' + n.b + ', Container ' + c.t + ')');
      await foto(page, 'leiste-unten-container-360x740');
    }
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('O Zusammenführen aus der Bibliothek: Kachel im Feld (Auswahl aus der Bibliothek), gewählte Karten, Karten in die Ablage ziehen', { skip: !teil('O'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 2, 'Erfundener-Bescheid-A'); await bescheid(page, 3, 'Erfundener-Bescheid-B'); await bescheid(page, 1, 'Erfundener-Bescheid-C');
  const ids = await page.evaluate(() => Object.fromEntries(window.__wfpdf.S.docs.map(d => [d.name.replace(/\.pdf$/, ''), d.id])));
  const zurBibliothek = async () => { await page.click('[data-dok-zurueck]'); await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on') && document.querySelectorAll('#dokGitter .dok[data-id]').length >= 3); await page.waitForTimeout(300); };
  const leeren = () => page.evaluate(() => { window.WPPDokument.zusammen.liste = []; localStorage.removeItem('wpp_zusammen_v1'); });
  const imContainer = () => page.evaluate(() => [...new Set(window.WPPDokument.zusammen.liste.map(e => e.qKey))]);
  await zurBibliothek(); await leeren();
  // 1) Kachel im Feld → Auswahl aus der Bibliothek → zwei PDFs → Fertig → Dokument mit offenem Container
  await page.click('#wppMehr'); await page.waitForSelector('#wppFeld:not([hidden]) [data-wpp-k="zusammen"]');
  await foto(page, 'zusammen-kachel-1280x800');
  await page.click('#wppFeld [data-wpp-k="zusammen"]');
  await page.waitForSelector('#wppZfWahl');
  await page.click('#wppZfWahl [data-zf-wahl-dok="' + ids['Erfundener-Bescheid-A'] + '"]'); await page.click('#wppZfWahl [data-zf-wahl-dok="' + ids['Erfundener-Bescheid-C'] + '"]');
  await page.click('#wppZfWahl [data-zf-wahl-zu]');
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && !document.getElementById('wppZusammen').hidden, null, { timeout: 15000 });
  assert.deepEqual(await imContainer(), [ids['Erfundener-Bescheid-A'], ids['Erfundener-Bescheid-C']], 'Kachel: gewählte PDFs in der gewählten Folge im Container');
  assert.equal(await page.evaluate(() => window.WPPDokument.zusammen.liste.length), 3, 'alle Seiten (2 + 1)');
  // 2) Karten mit Haken wählen → Kachel → sofort in den Container
  await zurBibliothek(); await leeren();
  for (const n of ['Erfundener-Bescheid-B', 'Erfundener-Bescheid-A']) await page.click('#dokGitter .dok[data-id="' + ids[n] + '"] [data-haken]');
  if (!(await page.evaluate(() => WPPBibliothek.offen()))) await page.click('#wppMehr');
  await page.click('#wppFeld [data-wpp-k="zusammen"]');
  await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && !document.getElementById('wppZusammen').hidden, null, { timeout: 15000 });
  assert.deepEqual((await imContainer()).sort(), [ids['Erfundener-Bescheid-A'], ids['Erfundener-Bescheid-B']].sort(), 'gewählte Karten → Container');
  assert.equal(await page.evaluate(() => window.__wfpdf.dlg.WAHL.size), 0, 'Auswahl danach beendet');
  // 3) Karte ziehen (Maus): Ablage „Zusammenführen“ erscheint, dort loslassen → im Container, Meldung mit „Öffnen“
  await zurBibliothek(); await leeren();
  const k = await rect(page, '#dokGitter .dok[data-id="' + ids['Erfundener-Bescheid-B'] + '"] .dok-bild');
  assert.equal(await page.isVisible('#wppZfAblage'), false, 'Ablage ohne Ziehen unsichtbar');
  await page.mouse.move(k.l + k.w / 2, k.t + k.h / 2); await page.mouse.down(); await page.mouse.move(k.l + k.w / 2 + 40, k.t + k.h / 2 + 30, { steps: 6 });
  await page.waitForSelector('#wppZfAblage:not([hidden])', { timeout: 3000 });
  const a = await rect(page, '#wppZfAblage');
  await page.mouse.move(a.l + a.w / 2, a.t + a.h / 2, { steps: 8 }); await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => document.getElementById('wppZfAblage').hasAttribute('data-ueber')), true, 'über der Ablage hervorgehoben');
  await foto(page, 'zusammen-ablage-1280x800');
  await page.mouse.up(); await page.waitForTimeout(400);
  assert.deepEqual(await imContainer(), [ids['Erfundener-Bescheid-B']], 'gezogene Karte liegt im Container');
  assert.equal(await page.isVisible('#wppZfAblage'), false, 'Ablage nach dem Loslassen weg');
  assert.equal(await page.evaluate(() => window.__wfpdf.dlg.WAHL.size), 0, 'Auswahl danach beendet');
  assert.match(await page.textContent('#toast'), /im Container \(1\)/, 'Meldung nennt den Container');
  assert.ok(await page.evaluate(() => document.getElementById('sc-bib').classList.contains('on')), 'man bleibt in der Bibliothek (weitere Karten möglich)');
  await page.click('#toast button'); await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && !document.getElementById('wppZusammen').hidden, null, { timeout: 15000 });
  assert.equal(await page.evaluate(() => window.WPPDokument.zusammen.liste.length), 3, '„Öffnen“: Container mit den 3 Seiten');
  assert.deepEqual(fehler, []);
});

test('P Weitergeben: Fest · Ausfüllbar (echte Felder + leeres Unterschriftsfeld, mit pdf-lib und pdf.js ausgefüllt) · ohne Textschicht; Herkunft', { skip: !teil('P'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 1280, 800, { vorher: { wpp_ocr_v1: 'an' } });
  // Herkunft beim Teilen mitschreiben (so liest sie die App-Brücke: native-pro-transfers.js → __wfpdf.ausgabeHerkunft)
  await page.evaluate(() => { const o = navigator.share; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { window.__hk = window.__wfpdf.ausgabeHerkunft(d.files[0]); window.__hkName = d.files[0].name; return o(d); } }); });
  await bescheid(page, 1, 'Erfundenes-Formular');
  await wz(page, 'text');
  const s1 = await rect(page, '#seiten > .seite[data-i="0"] .lage');
  await page.mouse.click(s1.l + s1.w * 0.2, s1.t + 60);
  await page.waitForFunction(() => window.__wfpdf.S.doc.fields.length === 1);
  await page.evaluate(() => { const S = window.__wfpdf.S, f0 = S.doc.fields[0]; Object.assign(f0, { label: 'Name', value: 'Erika Musterfrau', x: 10, y: 80, w: 35, h: 3 });
    S.doc.fields.push(Object.assign({}, f0, { id: 'probe-unterschrift', type: 'unterschrift', label: 'Unterschrift', value: '', x: 55, y: 88, w: 35, h: 6 })); });
  const zeile = async () => { if (!(await page.isVisible('#wppUnter[data-gruppe="ausgabe"]'))) await page.click('#wppWzLeiste [data-gruppe="ausgabe"]'); await page.waitForSelector('#wppUnter [data-ausgabe-wahl]'); await page.waitForTimeout(300); };
  await zeile();
  let z = await page.evaluate(() => { const u = document.getElementById('wppUnter'), l = u.querySelector('.wpp-aw-text'); return { fest: u.querySelector('[data-ausgabe-form="fest"]').getAttribute('aria-pressed'), af: u.querySelector('[data-ausgabe-form="ausfuellbar"]').disabled, text: u.querySelector('[data-ausgabe-text]').checked, textAus: u.querySelector('[data-ausgabe-text]').disabled, grund: l.dataset.grund, title: l.title }; });
  assert.equal(z.fest, 'true', 'ab Werk „Fest“'); assert.equal(z.af, false, 'Dokument mit Feldern: „Ausfüllbar“ wählbar');
  assert.ok(z.text && z.textAus && z.grund === 'keine' && /keine eigene Textschicht/.test(z.title), 'PDF mit eigenem Text: „Text durchsuchbar“ fest an, Grund im title');
  await foto(page, 'ausgabe-1280x800');
  // Ausfüllbar teilen
  await page.click('#wppUnter [data-ausgabe-form="ausfuellbar"]');
  const vor = await page.evaluate(() => window.__geteilt);
  await page.click('#wppUnter [data-werkzeug="teilen"]');
  await page.waitForFunction(v => window.__geteilt > v, vor, { timeout: 20000 });
  const pruef = await page.evaluate(async () => {
    const a = window.WPPDokument.letzteAusgabe(), L = PDFLib;
    const pdf = await L.PDFDocument.load(a.bytes), felder = pdf.getForm().getFields().map(f => [f instanceof L.PDFTextField ? 'text' : f instanceof L.PDFSignature ? 'sig' : '?', f.getName()]);
    const name = pdf.getForm().getTextField('Name'), vorher = name.getText();
    // 1) mit pdf-lib ausfüllen, speichern, neu laden
    name.setText('Max Mustermann'); const neu = await L.PDFDocument.load(await pdf.save()), libWert = neu.getForm().getTextField('Name').getText();
    // 2) mit pdf.js ausfüllen (wie eine Anzeige): annotationStorage + saveDocument, mit pdf-lib zurücklesen
    // Schlüssel ist die Kennung des Widgets (so speichert jede pdf.js-Anzeige); Feld und Widget sind zusammengelegt (eine Kennung)
    const doc = await pdfjsLib.getDocument({ data: a.bytes.slice() }).promise, objs = await doc.getFieldObjects(), id = (await (await doc.getPage(1)).getAnnotations()).find(x => x.fieldName === 'Name').id;
    doc.annotationStorage.setValue(id, { value: 'Lotte Beispiel' });
    const gespeichert = await doc.saveDocument(), jsWert = (await L.PDFDocument.load(gespeichert)).getForm().getTextField('Name').getText();
    const sig = pdf.getForm().getFields().find(f => f.getName() === 'Unterschrift'), w = sig && sig.acroField.getWidgets()[0], r = w && w.getRectangle();
    return { felder, vorher, libWert, jsWert, sigTyp: sig instanceof L.PDFSignature ? 'PDFSignature' : String(sig), sigRect: r && [r.width, r.height].map(Math.round), sigAp: !!(w && w.getNormalAppearance()), sigJs: objs.Unterschrift && objs.Unterschrift[0].type,
      hk: window.__hk, hkName: window.__hkName, docId: window.__wfpdf.S.doc.id, form: a.form };
  });
  assert.equal(pruef.form, 'ausfuellbar');
  assert.ok(pruef.felder.some(f => f[1] === 'Name'), 'echtes Textfeld „Name“: ' + JSON.stringify(pruef.felder));
  assert.equal(pruef.vorher, 'Erika Musterfrau', 'Eintrag steht im Feld');
  assert.equal(pruef.libWert, 'Max Mustermann', 'mit pdf-lib ausgefüllt, gespeichert, neu geladen: Wert da');
  assert.equal(pruef.jsWert, 'Lotte Beispiel', 'mit pdf.js ausgefüllt (annotationStorage + saveDocument): Wert da');
  assert.equal(pruef.sigTyp, 'PDFSignature', 'leeres Unterschriftsfeld ist ein echtes /Sig-Feld');
  assert.ok(pruef.sigAp && pruef.sigRect[0] > 100 && pruef.sigRect[1] > 20, 'Unterschriftsfeld sichtbar an der Stelle (' + pruef.sigRect + ')');
  assert.equal(pruef.sigJs, 'signature', 'pdf.js erkennt es als Unterschriftsfeld');
  assert.deepEqual(pruef.hk, [pruef.docId], 'Weitergeben trägt die Herkunft (Dokument) für die Pro-Apps');
  // Weiterleiten = derselbe Weg mit derselben Wahl
  const vor2 = await page.evaluate(() => window.__geteilt);
  await zeile(); await page.click('#wppUnter [data-ausgabe-form="ausfuellbar"]'); await page.click('#wppUnter [data-werkzeug="weiterleiten"]');
  await page.waitForFunction(v => window.__geteilt > v, vor2, { timeout: 20000 });
  assert.equal(await page.evaluate(() => window.WPPDokument.letzteAusgabe().wie + ':' + window.WPPDokument.letzteAusgabe().form), 'weiterleiten:ausfuellbar');
  // Fest = Weg des Kerns (ohne eigene Datei der Hülle)
  await zeile(); await page.click('#wppUnter [data-ausgabe-form="fest"]');
  const vor3 = await page.evaluate(() => [window.__geteilt, window.WPPDokument.letzteAusgabe().wie]);
  await page.click('#wppUnter [data-werkzeug="teilen"]'); await page.waitForFunction(v => window.__geteilt > v, vor3[0], { timeout: 20000 });
  assert.ok(await page.evaluate(() => window.__wfpdfTeilen && window.__wfpdfTeilen.dateien[0].m === 'fest'), 'Fest: Teilen des Kerns, Einträge fest');
  // ohne Textschicht: erfundener Scan → Texterkennung schreibt die Textschicht, die Fassung davor bleibt
  const scanId = await page.evaluate(async () => {
    const { PDFDocument } = PDFLib, pdf = await PDFDocument.create(), c = document.createElement('canvas'); c.width = 1240; c.height = 1754;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.font = '34px serif';
    for (let i = 0; i < 10; i++) x.fillText('Erfundene Zeile ' + (i + 1) + ' Grundsteuer Musterstadt', 100, 160 + i * 100);
    const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.9)), im = await pdf.embedJpg(jpg), p = pdf.addPage([595, 842]); p.drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    const [d] = await window.__wfpdf.importDateien([new File([await pdf.save()], 'Erfundener-Scan-Ausgabe.pdf', { type: 'application/pdf' })], null, { still: true });
    await window.__wfpdf.oeffneDok(d.id); return d.id;
  });
  await page.waitForFunction(id => window.WPPOcr.stand.schichten.some(s => s.id === id), scanId, { timeout: 180000 });
  await page.evaluate(id => window.__wfpdf.oeffneDok(id), scanId); await page.waitForFunction(id => window.__wfpdf.S.doc.id === id && window.__wfpdf.S.doc.wppOcr, scanId); await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => !!document.querySelector('#wppDokKopf .wpp-dok-titel > #wppOcrZeile')), 'Fortschritt der Texterkennung steht im Titel (keine eigene Zeile)');
  await zeile();
  z = await page.evaluate(() => { const u = document.getElementById('wppUnter'); return { text: u.querySelector('[data-ausgabe-text]').checked, aus: u.querySelector('[data-ausgabe-text]').disabled, af: u.querySelector('[data-ausgabe-form="ausfuellbar"]').disabled }; });
  assert.ok(z.text && !z.aus, 'Scan mit Textschicht: „Text durchsuchbar“ an und abwählbar'); assert.ok(z.af, 'ohne Felder: „Ausfüllbar“ ausgegraut');
  await page.uncheck('#wppUnter [data-ausgabe-text]');
  const vor4 = await page.evaluate(() => window.__geteilt);
  await page.click('#wppUnter [data-werkzeug="teilen"]'); await page.waitForFunction(v => window.__geteilt > v, vor4, { timeout: 20000 });
  const ohne = await page.evaluate(async id => {
    const a = window.WPPDokument.letzteAusgabe(), mit = window.__wfpdf.S.bytes;
    const text = async by => { const d = await pdfjsLib.getDocument({ data: by.slice() }).promise, p = await d.getPage(1); return (await p.getTextContent()).items.map(i => i.str).join(' ').trim(); };
    const vor = await window.WFP.DB.get('files', id + '~vorOcr');
    return { ohneText: await text(a.bytes), mitText: await text(mit), gleichVor: !!vor && vor.bytes.length === a.bytes.length, text: a.text };
  }, scanId);
  assert.equal(ohne.text, false); assert.equal(ohne.ohneText, '', 'ohne Textschicht: kein Text im geteilten PDF'); assert.ok(ohne.mitText.length > 20, 'die Bibliothek behält die durchsuchbare Fassung');
  assert.ok(ohne.gleichVor, 'geteilt wird genau die Fassung vor der Textschicht');
  // nach einer Änderung (Markieren) ehrlich ausgegraut
  await page.evaluate(async () => { const S = window.__wfpdf.S; S.bytes = new Uint8Array([...S.bytes, 10]); });
  await page.click('#wppWzLeiste [data-gruppe="ausgabe"]'); await page.waitForTimeout(100); await zeile();
  z = await page.evaluate(() => { const l = document.querySelector('#wppUnter .wpp-aw-text'); return { aus: l.querySelector('input').disabled, grund: l.dataset.grund }; });
  assert.ok(z.aus && z.grund === 'geaendert', 'nach einer Änderung: ohne Textschicht ausgegraut, Grund „geändert“');
  // Löschen nimmt die Fassung vor der Textschicht mit
  await page.evaluate(async id => { await window.WFP.DB.del('files', id); await new Promise(r => setTimeout(r, 300)); }, scanId);
  assert.equal(await page.evaluate(async id => !!(await window.WFP.DB.get('files', id + '~vorOcr')), scanId), false, 'gelöscht: auch die Fassung vor der Textschicht weg');
  assert.deepEqual(fehler, []);
});

test('Q Demo-Modus: Container und Fassung vor der Textschicht getrennt, Lage der Werkzeugleiste gemeinsam', { skip: !teil('Q'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 2, 'Erfundener-Eigener-Bescheid');
  const id = await page.evaluate(async () => {
    const id = window.__wfpdf.S.doc.id;
    await window.WPPDokument.zusammenMit([id]);
    await window.WFP.DB.put('files', { id: id + '~vorOcr', bytes: new Uint8Array([37, 80, 68, 70]) });
    localStorage.setItem('wpp_werkzeugleiste_v1', JSON.stringify({ breit: { seite: 'l', oben: null, stufe: 'schmal' } }));
    return id;
  });
  const stand = () => page.evaluate(async id => ({ demo: !!(window.WFPDemo && window.WFPDemo.aktiv), container: window.WPPDokument.zusammen.liste.length,
    merk: localStorage.getItem('wpp_zusammen_v1'), vor: !!(await window.WFP.DB.get('files', id + '~vorOcr')), leiste: localStorage.getItem('wpp_werkzeugleiste_v1') }), id);
  const vorher = await stand();
  assert.ok(!vorher.demo && vorher.container === 2 && vorher.vor, 'eigener Bestand: Container mit 2 Seiten, Fassung vor der Textschicht da');
  const neu = async an => {
    await page.evaluate(an => { if (an) localStorage.setItem('wpp_demo_v1', '1'); else localStorage.removeItem('wpp_demo_v1'); }, an);
    await page.reload(); await page.waitForFunction(() => window.__wfpdf && window.WPPDokument && window.WFP && window.WFP.DB, null, { timeout: 60000 });
    await page.waitForTimeout(1500);
  };
  await neu(true);
  const demo = await stand();
  assert.ok(demo.demo, 'Demo an');
  assert.equal(demo.container, 0, 'Demo: der Container des eigenen Bestands ist nicht zu sehen');
  assert.equal(demo.merk, null, 'Demo: eigener Container-Schlüssel getrennt');
  assert.equal(demo.vor, false, 'Demo: Fassung vor der Textschicht des eigenen Bestands nicht erreichbar');
  assert.equal(demo.leiste, vorher.leiste, 'Lage der Werkzeugleiste ist eine Einstellung und bleibt gemeinsam');
  await page.evaluate(() => { localStorage.setItem('wpp_zusammen_v1', JSON.stringify({ liste: [], offen: false })); });
  await neu(false);
  const zurueck = await stand();
  assert.ok(!zurueck.demo && zurueck.container === 2 && zurueck.vor, 'zurück im eigenen Bestand: Container und Fassung unverändert');
  assert.deepEqual(fehler, []);
});

test('R Weitergeben mit kyrillischen und arabischen Einträgen: passende Schrift (Noto Sans / Noto Sans Arabic), Text bleibt lesbar', { skip: !teil('R'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  const fall = async (name, wert) => {
    await bescheid(page, 1, name);
    await wz(page, 'text');
    const s1 = await rect(page, '#seiten > .seite[data-i="0"] .lage');
    await page.mouse.click(s1.l + s1.w * 0.2, s1.t + 60);
    await page.waitForFunction(() => window.__wfpdf.S.doc.fields.length === 1);
    await page.evaluate(w => { const f = window.__wfpdf.S.doc.fields[0]; Object.assign(f, { label: 'Name', value: w, x: 10, y: 80, w: 50, h: 4 }); }, wert);
    await page.keyboard.press('Escape');
    const erg = {};
    for (const form of ['ausfuellbar', 'fest']) {
      if (!(await page.isVisible('#wppUnter[data-gruppe="ausgabe"]'))) await page.click('#wppWzLeiste [data-gruppe="ausgabe"]');
      await page.waitForSelector('#wppUnter [data-ausgabe-wahl]'); await page.waitForTimeout(200);
      await page.click('#wppUnter [data-ausgabe-form="' + form + '"]');
      const vor = await page.evaluate(() => window.__geteilt);
      await page.click('#wppUnter [data-werkzeug="teilen"]'); await page.waitForFunction(v => window.__geteilt > v, vor, { timeout: 20000 });
      erg[form] = await page.evaluate(async ({ form, wert }) => {
        const a = window.WPPDokument.letzteAusgabe(); if (!a || a.form !== form) return { kern: true };
        const L = PDFLib, roh = new TextDecoder('latin1').decode(a.bytes);
        const geladen = await L.PDFDocument.load(a.bytes), schrift = geladen.context.enumerateIndirectObjects().map(([, o]) => o instanceof L.PDFDict && o.get(L.PDFName.of('BaseFont')) ? String(o.get(L.PDFName.of('BaseFont'))).replace('/', '') : null).filter(Boolean); void roh;
        let feld = null; if (form === 'ausfuellbar') feld = (await L.PDFDocument.load(a.bytes)).getForm().getTextField('Name').getText();
        const doc = await pdfjsLib.getDocument({ data: a.bytes.slice() }).promise, p = await doc.getPage(1);
        const text = (await p.getTextContent()).items.map(i => i.str).join(' ').normalize('NFKC');
        // gezeichnet: Pixel im Feldbereich (Seite gerendert, ohne Formular-Ebene des Kerns)
        const vp = p.getViewport({ scale: 1.5 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
        await p.render({ canvasContext: c.getContext('2d'), viewport: vp, annotationMode: pdfjsLib.AnnotationMode.ENABLE_FORMS ? pdfjsLib.AnnotationMode.ENABLE : 1 }).promise;
        const x0 = Math.round(c.width * 0.1), y0 = Math.round(c.height * 0.8), px = c.getContext('2d').getImageData(x0, y0, Math.round(c.width * 0.5), Math.round(c.height * 0.04)).data;
        let dunkel = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 0 && px[i] < 120 && px[i + 1] < 120) dunkel++;
        { const z = document.createElement('canvas'); z.width = Math.round(c.width * 0.6); z.height = Math.round(c.height * 0.08); z.getContext('2d').drawImage(c, x0 - 10, y0 - Math.round(c.height * 0.02), z.width, z.height, 0, 0, z.width, z.height); window.__bild = (window.__bild || []).concat([z.toDataURL()]); }
        // Lücken zwischen Tintenspalten (Wortabstand = 1; danebenstehende Punkte eines Buchstabens = eine Lücke mehr)
        const w = Math.round(c.width * 0.5), h = Math.round(c.height * 0.04), spalten = []; for (let x = 0; x < w; x++) { let t = false; for (let y = 0; y < h; y++) { const i = (y * w + x) * 4; if (px[i + 3] > 0 && px[i] < 120 && px[i + 1] < 120) { t = true; break; } } spalten.push(t); }
        const erste = spalten.indexOf(true), letzte = spalten.lastIndexOf(true); let luecken = 0, lauf = 0; for (let x = erste; x <= letzte; x++) { if (!spalten[x]) lauf++; else { if (lauf >= 6) luecken++; lauf = 0; } }
        return { schrift, feld, text, dunkel, luecken, fragezeichen: /\?{2,}/.test(text) };
      }, { form, wert });
    }
    return erg;
  };
  const kyr = await fall('Erfundenes-Formular-Kyrillisch', 'Иван Петров');
  assert.ok(kyr.ausfuellbar.schrift.some(x => /NotoSans/.test(x) && !/Arabic/.test(x)), 'kyrillisch, ausfüllbar: Noto Sans eingebettet ' + kyr.ausfuellbar.schrift);
  assert.equal(kyr.ausfuellbar.feld, 'Иван Петров', 'kyrillisch: Wert im Feld unverändert');
  assert.ok(kyr.ausfuellbar.dunkel > 30, 'kyrillisch: Eintrag sichtbar gezeichnet (' + kyr.ausfuellbar.dunkel + ')');
  assert.ok(kyr.fest.kern, 'kyrillisch, fest: Weg des Kerns (er kann Noto Sans selbst)');
  const ar = await fall('Erfundenes-Formular-Arabisch', 'محمد علي');
  assert.ok(ar.ausfuellbar.schrift.some(x => /NotoSansArabic/.test(x)), 'arabisch, ausfüllbar: Noto Sans Arabic eingebettet ' + ar.ausfuellbar.schrift);
  assert.equal(ar.ausfuellbar.feld, 'محمد علي', 'arabisch: Wert im Feld unverändert');
  assert.ok(ar.ausfuellbar.dunkel > 30, 'arabisch, ausfüllbar: Eintrag sichtbar gezeichnet (' + ar.ausfuellbar.dunkel + ')');
  assert.ok(!ar.fest.kern, 'arabisch, fest: über die Hülle (der Kern hat keine arabische Schrift)');
  assert.ok(ar.fest.schrift.some(x => /NotoSansArabic/.test(x)), 'arabisch, fest: Noto Sans Arabic eingebettet');
  assert.ok(ar.fest.dunkel > 30 && !ar.fest.fragezeichen, 'arabisch, fest: Eintrag gezeichnet, keine Fragezeichen');
  assert.equal(ar.fest.luecken, 1, 'arabisch, fest: zwei Wörter, Punkte am Buchstaben (nicht daneben) – Lücken ' + ar.fest.luecken);
  assert.ok(/[\u0600-\u06FF]/.test(ar.fest.text), 'arabisch, fest: arabischer Text lesbar (' + ar.fest.text.slice(-30) + ')');
  if (process.env.FOTOS) {
    const bilder = await page.evaluate(() => window.__bild);
    const { writeFile } = await import('node:fs/promises');
    await writeFile(join(root, 'docs/vorschau/1.0.30/weitergeben-arabisch-fest.png'), Buffer.from(bilder[bilder.length - 1].split(',')[1], 'base64'));
    await writeFile(join(root, 'docs/vorschau/1.0.30/weitergeben-kyrillisch-ausfuellbar.png'), Buffer.from(bilder[0].split(',')[1], 'base64'));
  }
  assert.deepEqual(fehler, []);
});

/* ---------- Abnahme 21.12.2026 (HS-WPP): Rückgängig am falschen Dokument, Rollen mit dem Finger, Kopfbreiten, lange Namen, „Fertig“ ---------- */
/* Gespeicherter Stand eines Dokuments: Überschrift je Seite („Seite k“), Drehung, Felder */
const gespeichert = (page, id) => page.evaluate(async id => {
  const b = await WFP.DB.getFile(id), d = await WFP.DB.get('docs', id), rec = await WFP.DB.get('texte', id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, seiten = [];
  for (let n = 1; n <= pdf.numPages; n++) { const p = await pdf.getPage(n), t = (await p.getTextContent()).items.map(i => i.str).join(' '); seiten.push((/Seite (\d+)/.exec(t) || [])[1] + (p.rotate ? '/' + p.rotate : '')); }
  pdf.destroy(); return { seiten: seiten.join(','), pages: d.pages.length, felder: d.fields.map(f => f.id + '@' + f.page + ':' + Math.round(f.x) + ',' + Math.round(f.y)).join(' '), text: rec && rec.seiten ? rec.seiten.map(s => (/Seite (\d+)/.exec(s.map(i => i[0]).join(' ')) || [])[1]).join(',') : null };
}, id);
async function dokOeffnen(page, id) { await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(id => window.__wfpdf.S.doc && window.__wfpdf.S.doc.id === id && document.getElementById('sc-ed').classList.contains('on'), id); await page.waitForTimeout(500); }
async function miniZiehen(page, von, vor) {
  const a = await rect(page, '#wppDokMinis [data-dok-mini="' + von + '"]'), z = await rect(page, '#wppDokMinis [data-dok-mini="' + vor + '"]');
  await page.mouse.move(a.l + 20, a.t + 40); await page.mouse.down(); await page.mouse.move(a.l + 24, a.t + 30, { steps: 3 }); await page.mouse.move(z.l + 20, z.t + 6, { steps: 8 }); await page.mouse.up();
}

test('S Rückgängig gilt nur für sein Dokument und seinen Stand; Raster und Hinweis verschwinden beim Wechsel; Kennung ist Pflicht', { skip: !teil('S'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 6, 'Erfundenes-Lang-B'); const B = await page.evaluate(() => window.__wfpdf.S.doc.id);
  await bescheid(page, 3, 'Erfundenes-Kurz-A'); const A = await page.evaluate(() => window.__wfpdf.S.doc.id);
  await miniZiehen(page, 2, 0); await page.waitForSelector('#toast.an [data-rueckgaengig]', { timeout: 20000 });
  assert.equal((await gespeichert(page, A)).seiten, '3,1,2', 'A umgeordnet');
  // Den Tipp festhalten: so trifft ihn auch ein Finger, der im selben Augenblick landet, in dem das Dokument wechselt
  await page.evaluate(() => { window.__rueck = document.querySelector('#toast [data-rueckgaengig]').onclick; });
  await page.click('[data-dok-zurueck]'); await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#toast [data-rueckgaengig]'), false, 'beim Zurück ist „Rückgängig“ weg');
  await dokOeffnen(page, B);
  await page.evaluate(() => window.__rueck()); await page.waitForTimeout(1500);
  assert.equal((await gespeichert(page, B)).seiten, '1,2,3,4,5,6', 'B behält alle sechs Seiten in ihrer Folge');
  assert.equal((await gespeichert(page, A)).seiten, '3,1,2', 'A bleibt, wie es war');
  assert.match(await page.textContent('#toast'), /inzwischen gewechselt oder geändert/, 'Hinweis sagt, warum nichts passiert');
  // gleiches Dokument, aber inzwischen geändert (Feld ausgefüllt): Rückgängig verwirft nichts
  await dokOeffnen(page, A);
  await miniZiehen(page, 2, 0); await page.waitForSelector('#toast.an [data-rueckgaengig]', { timeout: 20000 });
  await page.evaluate(() => window.__wfpdf.S.doc.fields.push({ id: 'spaeter', type: 'text', label: 'Später', page: 0, x: 10, y: 10, w: 20, h: 3, value: 'neu eingetragen' }));
  const vorA = (await gespeichert(page, A)).seiten;
  await page.click('#toast [data-rueckgaengig]'); await page.waitForTimeout(1200);
  assert.equal((await gespeichert(page, A)).seiten, vorA, 'inzwischen geändert: nichts zurückgesetzt');
  assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.fields.some(f => f.id === 'spaeter')), true, 'der neue Eintrag bleibt');
  // offenes Seitenraster von A darf B nicht anfassen
  await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte]');
  await page.evaluate(() => { document.querySelector('#wppSeiten [data-seite-weg]').click(); window.__fertig = document.querySelector('#wppSeiten [data-seiten-ok]').onclick; });
  await dokOeffnen(page, B);
  assert.equal(await page.evaluate(() => !!document.getElementById('wppSeiten')), false, 'Seitenraster des alten Dokuments ist zu');
  await page.evaluate(() => window.__fertig.call(document.createElement('button'))); await page.waitForTimeout(1200);
  assert.equal((await gespeichert(page, B)).seiten, '1,2,3,4,5,6', 'ein verspätetes „Fertig“ lässt B in Ruhe');
  // seitenAnwenden verlangt die passende Kennung
  const k = await page.evaluate(async ([A]) => { const f = async (...a) => { try { await window.WPPDokument.seitenAnwenden(...a); return 'angewendet'; } catch (e) { return e.message; } }; return [await f([{ quelle: 0, dreh: 0 }]), await f([{ quelle: 0, dreh: 0 }], A)]; }, [A]);
  assert.ok(k.every(x => /gewechselt/.test(x)), 'ohne oder mit fremder Kennung abgewiesen: ' + k);
  assert.equal((await gespeichert(page, B)).seiten, '1,2,3,4,5,6');
  // Markieren: Bytes aus einem anderen Dokument landen nicht hier
  const m = await page.evaluate(async A => { const S = window.__wfpdf.S, fremd = await WFP.DB.getFile(A); try { await window.WPPDokument.bytesAblegen(fremd, 'markieren', fremd); return 'abgelegt'; } catch (e) { return e.message; } }, A);
  assert.match(m, /gewechselt/); assert.equal((await gespeichert(page, B)).seiten, '1,2,3,4,5,6');
  assert.deepEqual(fehler, []);
});

test('T Finger (echte Touch-Ereignisse): Seitenraster und Zusammenführen-Liste rollen beim Wischen, langes Drücken ordnet um', { skip: !teil('T'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 360, 740, { touch: true });
  const cdp = await page.context().newCDPSession(page);
  const tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const wischen = async (x, y0, y1) => { await tp('touchStart', x, y0); for (let i = 1; i <= 12; i++) { await tp('touchMove', x, y0 + (y1 - y0) * i / 12); await page.waitForTimeout(16); } await tp('touchEnd'); await page.waitForTimeout(500); };
  const ziehen = async (x0, y0, x1, y1) => { await tp('touchStart', x0, y0); await page.waitForTimeout(650); for (let i = 1; i <= 12; i++) { await tp('touchMove', x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * i / 12); await page.waitForTimeout(16); } await tp('touchEnd'); await page.waitForTimeout(400); };
  await bescheid(page, 12, 'Erfundenes-Zwoelf');
  await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte]');
  const karte = async i => page.evaluate(i => { const r = document.querySelectorAll('#wppSeiten [data-seite-karte]')[i].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: r.top, b: r.bottom, l: r.left, r: r.right }; }, i);
  const roll = () => page.evaluate(() => Math.round(document.querySelector('#wppSeiten [data-seiten-gitter]').scrollTop));
  const folge = () => page.$$eval('#wppSeiten [data-seite-karte]', ks => ks.map(k => k.dataset.seiteKarte).join(','));
  let k0 = await karte(2);
  await wischen(k0.x, k0.y, k0.y - 260);
  assert.ok(await roll() > 100, 'Raster: Wischen auf einer Karte rollt (' + await roll() + ')');
  assert.equal(await folge(), '0,1,2,3,4,5,6,7,8,9,10,11', 'Wischen ordnet nichts um');
  for (let i = 0; i < 8; i++) await wischen(100, 600, 200);
  const letzte = await karte(11); assert.ok(letzte.b <= 740, 'die letzte von 12 Seiten ist erreichbar (' + Math.round(letzte.b) + ')');
  await page.evaluate(() => { document.querySelector('#wppSeiten [data-seiten-gitter]').scrollTop = 0; });
  k0 = await karte(0); const k2 = await karte(2);
  await ziehen(k0.x, k0.y - 30, k2.x, k2.b - 40 > 700 ? 690 : k2.y);
  assert.notEqual(await folge(), '0,1,2,3,4,5,6,7,8,9,10,11', 'langes Drücken und Ziehen ordnet weiter um');
  assert.equal(await roll(), 0, 'beim Ziehen rollt nichts');
  await page.evaluate(() => document.querySelector('#wppSeiten [data-seiten-ab]').click());
  // Liste „Zusammenführen“
  await page.evaluate(() => window.WPPDokument.zusammenMit([window.__wfpdf.S.doc.id])); await page.waitForSelector('#wppZusammen .zf-liste li'); await page.waitForTimeout(400);
  const li = await rect(page, '#wppZusammen .zf-liste'), rl = () => page.evaluate(() => Math.round(document.querySelector('#wppZusammen .zf-liste').scrollTop));
  await wischen(li.l + li.w / 2, li.b - 10, li.t + 5);
  assert.ok(await rl() > 20, 'Liste: Wischen rollt (' + await rl() + ')');
  await page.evaluate(() => { document.querySelector('#wppZusammen .zf-liste').scrollTop = 0; });
  const zf = () => page.evaluate(() => window.WPPDokument.zusammen.liste.map(e => e.seite).join(',')), vor = await zf();
  const z1 = await rect(page, '#wppZusammen .zf-liste li:nth-child(1)'), z3 = await rect(page, '#wppZusammen .zf-liste li:nth-child(3)');
  await ziehen(z1.l + z1.w / 2, z1.t + z1.h / 2, z3.l + z3.w / 2, z3.b - 6);
  assert.notEqual(await zf(), vor, 'Liste: langes Drücken ordnet um');
  assert.deepEqual(fehler, []);
});

test('U Kopf bei 601–1024 px (geteilter Bildschirm): nichts ragt hinaus, nichts überdeckt sich, Titel ≥ 160 px, alles erreichbar', { skip: !teil('U'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const w of [601, 640, 700, 768, 800, 900, 1024]) {
    const { page, fehler } = await appSeite(b, url, w, 800);
    await bescheid(page, 3, 'Erfundener-Bescheid-mit-einem-recht-langen-Namen-2026');
    await page.evaluate(async () => { const S = window.__wfpdf.S, o = { id: 'probe-ordner', name: 'Erfundene Steuerunterlagen', createdAt: new Date().toISOString() };
      await WFP.DB.put('folders', o); S.ordner.push(o); S.doc.folderId = o.id; await WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
    await page.waitForTimeout(600);
    const m = await page.evaluate(() => {
      const k = document.getElementById('wppDokKopf'), sicht = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
      const teile = [...k.children].filter(e => sicht(e) && !e.matches('.wpp-dok-luecke, .wpp-dok-chips')).concat([...k.querySelectorAll('.wpp-dok-pfad > *, .wpp-dok-symbole > *')].filter(sicht));
      const L = teile.map(e => { const r = e.getBoundingClientRect(); return { n: e.className || e.tagName, e, l: r.left, r: r.right, t: r.top, b: r.bottom }; }), deckt = [];
      L.forEach((a, i) => L.slice(i + 1).forEach(q => { if (a.e.contains(q.e) || q.e.contains(a.e)) return; if (a.l < q.r - 1 && q.l < a.r - 1 && a.t < q.b - 1 && q.t < a.b - 1) deckt.push(a.n + ' × ' + q.n); }));
      const trifft = s => { const e = k.querySelector(s), r = e.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!z && e.contains(z); };
      return { rechts: Math.max(...L.map(x => x.r)), quer: k.scrollWidth - k.clientWidth, deckt, titel: Math.round(k.querySelector('.wpp-dok-titel').getBoundingClientRect().width), h: Math.round(k.getBoundingClientRect().height),
        treffer: ['[data-dok-zurueck]', '[data-dok-zustand]', '[data-dok-speichern]', '[data-dok-teilen]', '[data-dok-pdf]'].filter(s => !trifft(s)), lupe: sicht(k.querySelector('[data-dok-such-auf]')) };
    });
    assert.ok(m.rechts <= w && m.quer <= 0, w + ': Kopf ragt nicht hinaus (' + m.rechts + ')'); assert.deepEqual(m.deckt, [], w + ': nichts überdeckt sich');
    assert.deepEqual(m.treffer, [], w + ': jeder Knopf ist antippbar'); assert.ok(m.titel >= 160, w + ': Titel ≥ 160 px (' + m.titel + ')'); assert.ok(m.h <= 60, w + ': eine Zeile (' + m.h + ')');
    if (w <= 900) { assert.ok(m.lupe, w + ': Suche als Lupe'); await page.click('[data-dok-such-auf]'); const f = await rect(page, '#edSuche'); assert.ok(f.w > 100 && f.r <= w, w + ': Lupe klappt die Suche auf'); await page.click('[data-dok-such-auf]'); }
    if (w === 700 || w === 1024) await foto(page, 'dokument-kopf-breite-' + w);
    assert.deepEqual(fehler, []); await page.close();
  }
});

test('V „PDF aus der Bibliothek“ (360): Knopf „＋ ganz“ bleibt bei langen Namen im Bild', { skip: !teil('V'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 360, 740);
  await bescheid(page, 1, 'Erfundener-Bescheid-mit-einem-wirklich-sehr-langen-Namen-ueber-die-Grundsteuer-der-Musterstadt-2026-Anlage-7');
  await page.evaluate(() => window.WPPDokument.zusammenUmschalten(true)); await page.click('#wppZusammen [data-zf-pdf-waehlen]'); await page.waitForSelector('#wppZfWahl [data-zf-wahl-dok]');
  const k = await rect(page, '#wppZfWahl [data-zf-wahl-dok]'), li = await rect(page, '#wppZfWahl [data-zf-wahl]');
  assert.ok(k.l >= li.l && k.r <= li.r + 0.5 && k.r <= 360 && k.w > 40, 'Knopf ganz im Fenster (' + k.l + '–' + k.r + ')');
  await page.click('#wppZfWahl [data-zf-wahl-dok]'); assert.match(await page.textContent('#wppZfWahl [data-zf-wahl-dok]'), /drin/);
  assert.deepEqual(fehler, []);
});

test('W Seitenraster „Fertig“: „Seiten übernommen · Rückgängig“ setzt Seiten, Drehung, Felder und Text genau zurück – auch später über das Raster', { skip: !teil('W'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 4, 'Erfundenes-Vier'); const id = await page.evaluate(() => window.__wfpdf.S.doc.id);
  await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [0, 1, 3].map(p => ({ id: 'f' + p, type: 'text', label: 'Feld ' + p, page: p, x: 10 + p, y: 20, w: 30, h: 4, value: 'Eintrag ' + p })); await WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
  await bis(page, async id => { const r = await WFP.DB.get('texte', id); return !!r && !!r.seiten && r.seiten.length === 4; }, id, 30000); await page.waitForTimeout(400);
  const vor = await gespeichert(page, id), byteVor = await page.evaluate(async id => (await WFP.DB.getFile(id)).length, id);
  const aendern = async () => { await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte]');
    await page.click('#wppSeiten [data-seite-karte="0"] [data-seite-drehen]'); await page.click('#wppSeiten [data-seite-karte="1"] [data-seite-weg]'); await page.focus('#wppSeiten [data-seite-karte="3"]'); await page.keyboard.press('Alt+ArrowLeft');
    await page.click('#wppSeiten [data-seiten-ok]'); await page.waitForFunction(() => !document.getElementById('wppSeiten') && /Seiten übernommen/.test(document.getElementById('toast').textContent), null, { timeout: 20000 }); };
  await aendern();
  const neu = await gespeichert(page, id); assert.equal(neu.seiten, '1/90,4,3', 'gedreht, gelöscht, umsortiert'); assert.notEqual(neu.felder, vor.felder);
  assert.ok(await page.isVisible('#toast [data-rueckgaengig]'), '„Seiten übernommen · Rückgängig“'); await foto(page, 'seiten-uebernommen-1280x800');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => /Seiten zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await gespeichert(page, id), vor, 'Seiten, Drehung, Felder und Seitentext wie vorher');
  assert.equal(await page.evaluate(async id => (await WFP.DB.getFile(id)).length, id), byteVor, 'dieselbe Datei wie vorher');
  // Hinweis verpasst: im Raster steht „Rückgängig“, bis das Dokument wechselt
  await aendern(); await page.waitForFunction(() => !document.getElementById('toast').classList.contains('an'), null, { timeout: 12000 });
  await wz(page, 'seiten'); await page.click('#wppSeiten [data-seiten-rueck]'); await page.waitForFunction(() => /Seiten zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await gespeichert(page, id), vor, 'auch später: genau der Stand davor');
  // „Abbrechen“ nimmt den Hinweis „Seite gelöscht“ mit
  await wz(page, 'seiten'); await page.click('#wppSeiten [data-seite-karte="0"] [data-seite-weg]'); assert.ok(await page.isVisible('#toast [data-rueckgaengig]')); await page.click('#wppSeiten [data-seiten-ab]'); await page.waitForTimeout(300);
  assert.equal(await page.isVisible('#toast [data-rueckgaengig]'), false, 'nach „Abbrechen“ kein „Rückgängig“ mehr');
  assert.deepEqual(await gespeichert(page, id), vor);
  assert.deepEqual(fehler, []);
});

/* Zeile, wie sie am Dokumentanfang (nicht gerollt) steht; trifft = dort liegt die Seite oben auf, nichts darüber */
const zeilenOben = page => page.evaluate(async () => {
  const S = window.__wfpdf.S, p = await S.pdf.getPage(1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent(), el = document.querySelector('#seiten > .seite'), r = el.getBoundingClientRect();
  return tc.items.filter(i => i.str.trim()).slice(0, 4).map(it => { const tr = pdfjsLib.Util.transform(vp.transform, it.transform), y = r.top + (tr[5] - 4) / vp.height * r.height, x0 = r.left + tr[4] / vp.width * r.width, x1 = r.left + (tr[4] + it.width) / vp.width * r.width;
    return { t: it.str.slice(0, 20), x0, x1, y, frei: [0.02, 0.25, 0.5, 0.75, 0.98].every(a => { const z = document.elementFromPoint(x0 + (x1 - x0) * a, y); return !!z && el.contains(z); }) }; });
});
const leisteLage = (seite, stufe) => ({ wpp_werkzeugleiste_v1: JSON.stringify({ breit: { seite, oben: null, stufe: stufe || 'schmal' }, schmal: { seite, oben: null, stufe: stufe || 'schmal' } }) });

/* Je Seite, woran man sie erkennt: gedruckter Text, Anmerkungen (Art, Farbe, Notiztext, Lage), Seitentext, Felder. Aus der gespeicherten Datei. */
const seitenInhalt = (page, id) => page.evaluate(async id => {
  const b = await WFP.DB.getFile(id), d = await WFP.DB.get('docs', id), rec = await WFP.DB.get('texte', id), pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, aus = [], nr = t => +(/Seite (\d+)/.exec(t) || [])[1];
  for (let i = 0; i < pdf.numPages; i++) { const p = await pdf.getPage(i + 1);
    aus.push({ seite: nr((await p.getTextContent()).items.map(x => x.str).join(' ')), dreh: p.rotate, masse: d.pages[i].w + 'x' + d.pages[i].h, text: nr(rec.seiten[i].map(x => x[0]).join(' ')),
      marken: (await p.getAnnotations()).filter(a => /^(Highlight|Text|Underline)$/.test(a.subtype)).map(a => [a.subtype, a.contentsObj?.str || a.contents || '', a.rect.map(Math.round).join()].join('|')).sort(),
      felder: d.fields.filter(f => f.page === i).map(f => [f.id, f.value, f.x, f.y, f.w, f.h].join('|')) }); }
  pdf.destroy(); return aus;
}, id);
test('WF „Reihenfolge umkehren“ im Seitenraster: Text, Markierungen, Notizen und Felder bleiben an ihrer Seite; Rückgängig; vier Sprachen, 360 und 1280', { skip: !teil('WF'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await bescheid(page, 5, 'Erfundenes-Fuenf'); const id = await page.evaluate(() => window.__wfpdf.S.doc.id);
  await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [0, 3].map(p => ({ id: 'f' + p, type: 'text', label: 'Feld ' + p, page: p, x: 10 + p, y: 20, w: 30, h: 4, value: 'Eintrag ' + (p + 1) })); await WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
  await bis(page, async id => { const r = await WFP.DB.get('texte', id); return !!r && !!r.seiten && r.seiten.length === 5; }, id, 30000);
  await page.evaluate(async () => { const m = window.WPPDokument.marker; await m.markieren(1, [{ x: 10, y: 10, w: 30, h: 3 }], 'Highlight', 'Grün'); await m.notieren(4, { x: 20, y: 30 }, 'Erfundene Notiz'); await m.ruhe(); });
  const vor = await seitenInhalt(page, id), roh = await page.evaluate(async id => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await WFP.DB.getFile(id)))).join(), id);
  assert.deepEqual(vor.map(s => [s.seite, s.text, s.marken.length, s.felder.length]), [[1, 1, 0, 1], [2, 2, 1, 0], [3, 3, 0, 0], [4, 4, 0, 1], [5, 5, 1, 0]], 'Ausgangslage: Marke auf 2, Notiz auf 5, Felder auf 1 und 4');
  const folge = () => page.$$eval('#wppSeiten [data-seite-karte]', ks => ks.map(k => +k.dataset.seiteKarte + 1).join());
  await wz(page, 'seiten'); await page.click('#wppSeiten [data-seiten-umkehren]'); assert.equal(await folge(), '5,4,3,2,1', 'im Raster sofort zu sehen');
  assert.deepEqual(await seitenInhalt(page, id), vor, 'geschrieben wird erst mit „Fertig“');
  await foto(page, 'seiten-umkehren-1280x800', '1.0.39');
  await page.click('#wppSeiten [data-seiten-umkehren]'); assert.equal(await folge(), '1,2,3,4,5', 'noch ein Tipp nimmt es zurück');
  await page.click('#wppSeiten [data-seiten-umkehren]'); await page.click('#wppSeiten [data-seiten-ok]');
  await page.waitForFunction(() => !document.getElementById('wppSeiten') && /Seiten übernommen/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await seitenInhalt(page, id), vor.slice().reverse(), 'jede Seite unverändert, nur in umgekehrter Reihenfolge');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => /Seiten zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await seitenInhalt(page, id), vor, 'Rückgängig: wie vorher');
  assert.equal(await page.evaluate(async id => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await WFP.DB.getFile(id)))).join(), id), roh, 'Rückgängig: dieselbe Datei, Byte für Byte');
  // zusammen mit Löschen und Drehen
  await wz(page, 'seiten'); await page.click('#wppSeiten [data-seite-karte="2"] [data-seite-weg]'); await page.click('#wppSeiten [data-seite-karte="0"] [data-seite-drehen]'); await page.click('#wppSeiten [data-seiten-umkehren]'); assert.equal(await folge(), '5,4,2,1');
  await page.click('#wppSeiten [data-seiten-ok]'); await page.waitForFunction(() => !document.getElementById('wppSeiten') && /Seiten übernommen/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  const n = await seitenInhalt(page, id); assert.deepEqual(n.map(s => [s.seite, s.text, s.dreh]), [[5, 5, 0], [4, 4, 0], [2, 2, 0], [1, 1, 90]]); for (const [i, j] of [[0, 4], [1, 3], [2, 1]]) assert.deepEqual(n[i], vor[j]);
  // eine einzige Seite: nichts umzukehren
  await bescheid(page, 1, 'Erfundenes-Eins'); await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seiten-ok]'); assert.equal(await page.locator('#wppSeiten [data-seiten-umkehren]').count(), 0); await page.click('#wppSeiten [data-seiten-ab]');
  assert.deepEqual(fehler, []); await page.close();
  // Lage und Sprache am Handy
  for (const [lang, wort] of [['de', 'Reihenfolge umkehren'], ['en', 'Reverse order'], ['ru', 'Обратный порядок'], ['ar', 'عكس الترتيب']]) {
    const h = await appSeite(b, url, 360, 740, { vorher: { wfpdf_sprache_v1: JSON.stringify({ lang }) } }); await bescheid(h.page, 3, 'Erfundenes-Handy'); await wz(h.page, 'seiten'); await h.page.waitForSelector('#wppSeiten [data-seiten-umkehren]'); await h.page.waitForTimeout(200);
    const l = await h.page.evaluate(() => { const k = document.querySelector('#wppSeiten .wpp-raster-kopf'), b = document.querySelector('#wppSeiten [data-seiten-umkehren]'), r = b.getBoundingClientRect(), o = [...k.querySelectorAll('button')].map(x => x.getBoundingClientRect()); return { text: b.textContent, titel: b.title, quer: k.scrollWidth - k.clientWidth, drin: o.every(q => q.left >= 0 && q.right <= innerWidth && q.height >= 24), oben: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === b, kopf: Math.round(k.getBoundingClientRect().height) }; });
    assert.equal(l.text, wort); if (lang !== 'de') assert.doesNotMatch(l.titel, /Letzte Seite/); assert.ok(l.quer <= 0 && l.drin && l.oben && l.kopf <= 150, lang + ': ' + JSON.stringify(l)); if (lang === 'de') await foto(h.page, 'seiten-umkehren-360x740', '1.0.39');
    await h.page.click('#wppSeiten [data-seiten-ab]'); assert.deepEqual(h.fehler, []); await h.page.close();
  }
});

test('X Werkzeuge „Markieren“: Überschrift und erste Zeilen bleiben frei und lassen sich markieren; das Dokumentende bleibt erreichbar', { skip: !teil('X'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h, seite] of [[360, 740, 'r'], [360, 740, 'l'], [360, 740, 'u'], [700, 800, 'r'], [1024, 768, 'r'], [1280, 800, 'r'], [1280, 800, 'u']]) {
    const wo = w + '/' + seite, { page, fehler } = await appSeite(b, url, w, h, { vorher: leisteLage(seite) });
    await bescheid(page, 2); await page.waitForTimeout(300); const vorher = await rect(page, '#edFlaeche'), drin = w <= 600; await wz(page, 'markieren'); await page.waitForSelector('#wppUnter'); await page.waitForTimeout(600);
    const u = await rect(page, '#wppUnter'), L = await rect(page, '#wppWzLeiste'), fl = await rect(page, '#edFlaeche'), z = await zeilenOben(page);
    assert.equal(await page.evaluate(() => document.getElementById('edFlaeche').scrollTop), 0, wo + ': am Dokumentanfang');
    assert.deepEqual(z.filter(x => !x.frei).map(x => x.t), [], wo + ': Überschrift und Zeilen 1–3 liegen frei');
    assert.ok(!schneiden(u, fl), wo + ': liegen nicht auf der Dokumentfläche');
    if (drin) { assert.ok(u.l >= L.l && u.r <= L.r && u.t >= L.t && u.b <= L.b, wo + ': in der Leiste'); assert.deepEqual([fl.w, fl.h], [vorher.w, vorher.h], wo + ': das Dokument behält seinen Platz'); }
    else { assert.ok(!schneiden(u, L), wo + ': nicht auf der Werkzeugleiste'); if (seite !== 'u') assert.equal(fl.h, vorher.h, wo + ': unten nimmt nichts Platz weg'); }
    assert.ok(u.l >= 0 && u.r <= w && u.b <= h, wo + ': ganz im Bild');
    if (w === 360 && seite === 'r') {
      await foto(page, 'markieren-360x740');
      await page.mouse.move(z[0].x0 + 2, z[0].y); await page.mouse.down(); await page.mouse.move(z[0].x1 - 2, z[0].y, { steps: 8 }); await page.mouse.up();
      await bis(page, async () => { const b = await WFP.DB.getFile(window.__wfpdf.S.doc.id), d = await PDFLib.PDFDocument.load(b), a = d.getPage(0).node.Annots(); return !!a && a.size() > 0; });
      assert.equal((await anmerkungen(page))[0].art, '/Highlight', 'die Überschrift ist markiert');
      // Filter geht darüber auf, nicht über der Unterleiste
      await page.click('#wppUnter [data-werkzeug="filter"]'); const f = await rect(page, '#wppFilter'), u2 = await rect(page, '#wppUnter'); assert.ok(!schneiden(f, u2) && f.t >= 0 && f.b <= h, 'Filter über der Unterleiste, im Bild'); await page.click('[data-filter-zu]');
    }
    // Hinweise stehen über der Unterleiste, nicht auf ihren Knöpfen
    await page.evaluate(() => window.__wfpdf.dlg.toast('Markierung entfernt.', { text: 'Rückgängig', tun: () => {} })); await page.waitForTimeout(400);
    const tt = await rect(page, '#toast'); assert.ok(tt.w > 50 && !schneiden(tt, u) && tt.t > 0, wo + ': Hinweis verdeckt die Unterleiste nicht');
    // ganz unten: die letzte Seite endet über der Unterleiste
    await page.evaluate(() => { const f = document.getElementById('edFlaeche'); f.scrollTop = f.scrollHeight; }); await page.waitForTimeout(200);
    const ende = await page.evaluate(() => [...document.querySelectorAll('#seiten > .seite')].pop().getBoundingClientRect().bottom);
    const grenze = seite === 'u' ? Math.min(u.t, L.t) : h; assert.ok(ende <= grenze + 1, wo + ': Ende der letzten Seite im Bild, über Leiste und Werkzeugen (' + ende + ' / ' + grenze + ')');
    await wz(page, 'markieren'); await page.waitForTimeout(400); const nach = await rect(page, '#edFlaeche'); assert.deepEqual([nach.w, nach.h], [vorher.w, vorher.h], wo + ': zugeklappt bekommt das Dokument den Platz zurück');
    assert.deepEqual(fehler, []); await page.close();
  }
  // geteilter Bildschirm mit Container: beide bleiben bedienbar, × des Containers im Bild
  for (const seite of ['r', 'u']) {
    const { page, fehler } = await appSeite(b, url, 700, 800, { vorher: leisteLage(seite, 'breit') });
    await bescheid(page, 4); await page.evaluate(() => window.WPPDokument.zusammenMit([window.__wfpdf.S.doc.id])); await page.waitForSelector('#wppZusammen .zf-liste li');
    await wz(page, 'markieren'); await page.waitForTimeout(500); const u = await rect(page, '#wppUnter'), c = await rect(page, '#wppZusammen');
    assert.ok(!schneiden(u, c), '700/' + seite + ': Unterleiste nicht über dem Container');
    const x = await rect(page, '#wppZusammen [data-zf-schliessen]'); assert.ok(x.r <= c.r && x.l >= c.l, '700/' + seite + ': × des Containers im Bild'); await page.click('#wppZusammen [data-zf-schliessen]');
    assert.deepEqual(fehler, []); await page.close();
  }
});

test('Y Seitenraster: die Werkzeugleiste verdeckt keine Karte, kein Drehen und keinen Papierkorb', { skip: !teil('Y'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [700, 800], [1280, 800]]) for (const seite of ['r', 'l', 'u']) {
    const wo = w + '/' + seite, { page, fehler } = await appSeite(b, url, w, h, { vorher: leisteLage(seite) });
    await bescheid(page, 9); await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte]'); await page.waitForTimeout(500);
    if (seite === 'r' && w < 1280) await foto(page, 'seiten-raster-' + w);
    const verdeckt = await page.evaluate(async () => { const aus = [];
      for (const k of document.querySelectorAll('#wppSeiten [data-seite-karte]')) { k.scrollIntoView({ block: 'end' }); await new Promise(r => setTimeout(r, 30));
        for (const x of [...k.querySelectorAll('[data-seite-drehen], [data-seite-weg]')]) { const r = x.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!z || !x.contains(z)) aus.push(k.dataset.seiteKarte + ':' + x.getAttribute('aria-label')); }
        const a = k.getBoundingClientRect(), l = document.getElementById('wppWzLeiste').getBoundingClientRect(); if (a.left < l.right - 1 && l.left < a.right - 1 && a.top < l.bottom - 1 && l.top < a.bottom - 1) aus.push('Karte ' + k.dataset.seiteKarte); }
      for (const x of document.querySelectorAll('#wppSeiten .wpp-raster-kopf button')) { const r = x.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (r.width && (!z || !x.contains(z))) aus.push('Kopf ' + x.textContent); }
      return aus; });
    assert.deepEqual(verdeckt, [], wo + ': alles frei');
    assert.deepEqual(fehler, []); await page.close();
  }
});

test('Z Werkzeugleiste: „Markieren“ nur unterlegt, wenn offen; breite Stufe auch unten; jeder Knopf ≥ 24 px', { skip: !teil('Z'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [700, 800], [1280, 800]]) for (const seite of ['r', 'u']) {
    const wo = w + '/' + seite, { page, fehler } = await appSeite(b, url, w, h, { vorher: leisteLage(seite) });
    await bescheid(page, 2); await page.mouse.move(5, 200);
    const grund = () => page.evaluate(() => getComputedStyle(document.querySelector('#wppWzLeiste [data-gruppe="markieren"]')).backgroundColor);
    const klein = () => page.evaluate(() => [...document.querySelectorAll('#wppWzLeiste button, #wppDokKopf button, #wppUnter button, #wppZusammen button, #wppZusammen .zf-griff')].map(e => { const r = e.getBoundingClientRect(); return { n: e.getAttribute('aria-label') || e.textContent, w: r.width, h: r.height }; }).filter(x => x.w && Math.min(x.w, x.h) < 23.9).map(x => x.n + ' ' + Math.round(x.w) + '×' + Math.round(x.h)));
    assert.equal(await grund(), 'rgba(0, 0, 0, 0)', wo + ': zu = nicht unterlegt'); assert.deepEqual(await klein(), [], wo + ': Ziele ≥ 24 px');
    await wz(page, 'markieren'); await page.mouse.move(5, 200); await page.waitForTimeout(150); assert.notEqual(await grund(), 'rgba(0, 0, 0, 0)', wo + ': offen = unterlegt'); assert.deepEqual(await klein(), [], wo + ': Unterleiste ≥ 24 px'); await wz(page, 'markieren');
    // schmal → breit → schmal
    const vor = await rect(page, '#wppWzLeiste'); assert.ok(await page.isVisible('[data-leiste-breiter]'), wo + ': Knopf für die breite Stufe');
    await page.click('[data-leiste-breiter]'); await page.waitForTimeout(400); await page.mouse.move(5, 200);
    const br = await page.evaluate(() => { const l = document.getElementById('wppWzLeiste').getBoundingClientRect(), g = [...document.querySelectorAll('#wppWzLeiste [data-gruppe]')]; return { l: l.left, r: l.right, t: l.top, b: l.bottom, fl: document.getElementById('edFlaeche').getBoundingClientRect().bottom,
      text: g.filter(x => { const b = x.querySelector('[data-wz-beschr]'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 20 && r.left >= l.left && r.right <= l.right + 1 && r.bottom <= l.bottom + 1 && b.scrollWidth <= b.clientWidth + 1; }).length }; });
    assert.equal(br.text, 7, wo + ': sieben Beschreibungen ganz zu sehen'); assert.ok(br.l >= 0 && br.r <= w && br.b <= h, wo + ': breite Stufe im Bild');
    if (seite === 'u') { await foto(page, 'leiste-unten-breit-' + w + 'x' + h); if (w > 600) assert.ok(br.fl <= br.t + 1, wo + ': das Dokument endet über der breiten Leiste'); }
    assert.deepEqual(await klein(), [], wo + ': breite Stufe ≥ 24 px');
    await page.click('[data-leiste-breiter]'); await page.waitForTimeout(400); const wieder = await rect(page, '#wppWzLeiste'); assert.ok(Math.abs(wieder.w - vor.w) < 2 && Math.abs(wieder.h - vor.h) < 2, wo + ': zurück zur schmalen Stufe');
    await page.evaluate(() => window.WPPDokument.zusammenMit([window.__wfpdf.S.doc.id])); await page.waitForSelector('#wppZusammen .zf-liste li'); await page.waitForTimeout(300);
    assert.deepEqual(await klein(), [], wo + ': Container ≥ 24 px'); const bild = await rect(page, '#wppZusammen .zf-liste .zf-bild'); assert.ok(bild.w >= 24 && bild.h >= 24, wo + ': Seitenbild im Container');
    await page.click('[data-leiste-klapp]'); await page.waitForTimeout(300); assert.deepEqual(await klein(), [], wo + ': eingeklappt ≥ 24 px');
    assert.deepEqual(fehler, []); await page.close();
  }
});

/* Bytes einer Datei als kurze Prüfsumme (gespeichert bzw. im Speicher der App) */
const pruefsumme = (page, id) => page.evaluate(async id => { const h = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(b)))).slice(0, 8).join('.'); const S = window.__wfpdf.S; return { datei: await h(await WFP.DB.getFile(id)), offen: S.doc && S.doc.id === id ? await h(S.bytes) : null }; }, id);

test('ZA Wechsel während des Ablegens: B bleibt byte-gleich, A bekommt seine Änderung; Textschicht und Markieren schreiben nacheinander', { skip: !teil('ZA'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  // Das Ablegen an drei Stellen künstlich verzögern: Datei schreiben · Eintrag schreiben (DB.put oder DB.aendern) · neue PDF laden
  for (const stelle of ['datei', 'eintrag', 'pdf']) for (const was of ['markieren', 'seiten']) {
    const { page, fehler } = await appSeite(b, url), wo = stelle + '/' + was;
    await bescheid(page, 5, 'Erfundenes-B'); const B = await page.evaluate(() => window.__wfpdf.S.doc.id), vorB = await pruefsumme(page, B), textB = await gespeichert(page, B);
    await bescheid(page, 3, 'Erfundenes-A'); const A = await page.evaluate(() => window.__wfpdf.S.doc.id), vorA = await pruefsumme(page, A);
    let z; if (was === 'markieren') { await wz(page, 'markieren'); await page.waitForTimeout(300); z = await zeile(page, 0, 'Zeile 4'); }
    await page.evaluate(({ stelle, A }) => {
      const warte = () => { window.__haengt = true; return new Promise(r => { window.__weiter = r; }); }; let einmal = true;
      if (stelle === 'datei') { const f = window.WPPDateiMitText; window.WPPDateiMitText = async (...a) => { if (einmal && a[1] === A) { einmal = false; await warte(); } return f(...a); }; }
      if (stelle === 'eintrag') { const f = WFP.DB.put; let scharf = false; const m = window.WPPDateiMitText; window.WPPDateiMitText = async (...a) => { const r = await m(...a); scharf = a[1] === A; return r; }; WFP.DB.put = async function (st, o) { if (einmal && scharf && st === 'docs' && o.id === A) { einmal = false; await warte(); } return f.apply(this, arguments); }; const ae = WFP.DB.aendern; WFP.DB.aendern = async function (st, id) { if (einmal && scharf && st === 'docs' && id === A) { einmal = false; await warte(); } return ae.apply(this, arguments); }; }
      if (stelle === 'pdf') { const m = window.WPPDateiMitText, g = pdfjsLib.getDocument; let scharf = false; window.WPPDateiMitText = async (...a) => { const r = await m(...a); scharf = a[1] === A; return r; };
        const neu = function (...a) { const x = g.apply(pdfjsLib, a); if (!einmal || !scharf) return x; einmal = false; return { promise: warte().then(() => x.promise) }; };
        try { pdfjsLib.getDocument = neu; } catch (_) {} if (pdfjsLib.getDocument !== neu) window.pdfjsLib = new Proxy(pdfjsLib, { get: (o, k) => k === 'getDocument' ? neu : o[k] }); }
    }, { stelle, A });
    if (was === 'markieren') { await page.mouse.move(z.x0 + 3, z.y); await page.mouse.down(); await page.mouse.move(z.x1 - 3, z.y, { steps: 6 }); await page.mouse.up(); } else await page.evaluate(A => { window.__lauf = window.WPPDokument.seitenMitRueck([{ quelle: 2, dreh: 0 }, { quelle: 0, dreh: 0 }, { quelle: 1, dreh: 0 }], A, 'Probe', 'Probe zurück').catch(e => e.message); }, A);
    await page.waitForFunction(() => window.__haengt, null, { timeout: 20000 });
    await page.evaluate(B => { window.__auf = window.__wfpdf.oeffneDok(B); }, B); await page.waitForFunction(B => window.__wfpdf.S.doc.id === B, B); await page.waitForTimeout(stelle === 'pdf' ? 200 : 600);
    await page.evaluate(() => window.__weiter()); await page.waitForTimeout(1500);
    const nach = await pruefsumme(page, B); assert.equal(nach.offen, vorB.offen, wo + ': im Speicher steht weiter die Datei von B'); assert.equal(nach.datei, vorB.datei, wo + ': gespeichert bleibt B gleich');
    assert.equal(await page.evaluate(() => window.__wfpdf.S.pdf.numPages), 5, wo + ': die offene PDF ist die von B');
    // B speichern (auch mit einer eigenen Änderung an den Seiten), neu laden: B hat nur seine Seiten
    await page.click('[data-dok-speichern]'); await page.waitForTimeout(500);
    assert.notEqual((await pruefsumme(page, A)).datei, vorA.datei, wo + ': die Änderung an A ist gespeichert');
    await page.reload(); await page.waitForFunction(() => window.__wfpdf && window.WPPDokument && window.__wfpdf.S.docs.length === 2); await dokOeffnen(page, B);
    assert.equal((await pruefsumme(page, B)).datei, vorB.datei, wo + ': nach dem Neuladen ist B byte-gleich'); assert.equal((await gespeichert(page, B)).seiten, textB.seiten);
    const a = await gespeichert(page, A); assert.equal(a.seiten, was === 'seiten' ? '3,1,2' : '1,2,3', wo + ': A hat seinen Stand'); assert.equal(a.text, was === 'seiten' ? '3,1,2' : a.text);
    assert.deepEqual(fehler, []); await page.close();
  }
  // Schreiber desselben Dokuments nacheinander: wer auf einem alten Stand rechnete, wird abgewiesen statt den anderen zu überschreiben
  const { page, fehler } = await appSeite(b, url); await bescheid(page, 3, 'Erfundenes-Eins');
  const k = await page.evaluate(async () => {
    const S = window.__wfpdf.S, id = S.doc.id, basis = S.bytes, L = PDFLib, mit = async t => { const d = await L.PDFDocument.load(basis); d.setTitle(t); return d.save(); }, X = await mit('Textschicht'), Y = await mit('Markierung');
    const erster = window.WPPDateiFolge(id, async () => { await new Promise(r => setTimeout(r, 400)); await WFP.DB.put('files', { id, bytes: X }); S.bytes = X; });
    let zweiter = 'abgelegt'; try { await window.WPPDokument.bytesAblegen(Y, 'markieren', basis); } catch (e) { zweiter = e.message; } await erster;
    return { zweiter, titel: (await L.PDFDocument.load(await WFP.DB.getFile(id))).getTitle(), speicher: (await L.PDFDocument.load(S.bytes)).getTitle() };
  });
  assert.match(k.zweiter, /gewechselt oder geändert/, 'der zweite Schreiber merkt den neuen Stand'); assert.equal(k.titel, 'Textschicht'); assert.equal(k.speicher, 'Textschicht');
  // Vermerk der Textschicht: Seitennummern ziehen beim Umordnen und Löschen mit, Rückgängig stellt ihn wieder her
  const v = await page.evaluate(async () => { const S = window.__wfpdf.S, id = S.doc.id; S.doc.wppOcr = { seiten: [0, 2], vorOcr: false }; await WFP.DB.put('docs', S.doc);
    await window.WPPDokument.seitenMitRueck([{ quelle: 2, dreh: 0 }, { quelle: 1, dreh: 0 }], id, 'Probe', 'Probe zurück'); return (await WFP.DB.get('docs', id)).wppOcr.seiten; });
  assert.deepEqual(v, [0], 'Seite 3 (mit Textschicht) steht jetzt vorn, Seite 1 ist gelöscht');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => /Probe zurück/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await page.evaluate(async () => (await WFP.DB.get('docs', window.__wfpdf.S.doc.id)).wppOcr.seiten), [0, 2], 'Rückgängig: Vermerk wie vorher');
  assert.deepEqual(fehler, []);
});

test('ZB Ziehen am Rand rollt mit: Seite 30 nach vorn holen (Raster und Zusammenführen mit dem Finger, Seitenbilder mit der Maus)', { skip: !teil('ZB'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  { const { page, fehler } = await appSeite(b, url, 360, 740, { touch: true });
    const cdp = await page.context().newCDPSession(page), tp = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const nachVorn = async (liste, letzte, erste) => {
      await page.evaluate(l => { const e = document.querySelector(l); e.scrollTop = e.scrollHeight; }, liste); await page.waitForTimeout(300);
      const L = await rect(page, liste), k = await rect(page, letzte), x = k.l + k.w / 3, y0 = k.t + Math.min(30, k.h / 2), oben = L.t + 8;
      await tp('touchStart', x, y0); await page.waitForTimeout(650); for (let i = 1; i <= 10; i++) { await tp('touchMove', x, y0 + (oben - y0) * i / 10); await page.waitForTimeout(16); }
      await page.waitForFunction(l => document.querySelector(l).scrollTop === 0, liste, { timeout: 20000 }).catch(() => {});
      const top = await page.evaluate(l => document.querySelector(l).scrollTop, liste), e = await rect(page, erste);
      await tp('touchMove', e.l + 6, e.t + 6); await page.waitForTimeout(60); await tp('touchEnd'); await page.waitForTimeout(500); return top;
    };
    await bescheid(page, 30, 'Erfundenes-Dreissig'); await wz(page, 'seiten'); await page.waitForSelector('#wppSeiten [data-seite-karte="29"]');
    assert.equal(await nachVorn('#wppSeiten [data-seiten-gitter]', '#wppSeiten [data-seite-karte="29"]', '#wppSeiten [data-seite-karte="0"]'), 0, 'Raster rollt am Rand bis nach oben');
    assert.equal(await page.$$eval('#wppSeiten [data-seite-karte]', ks => ks.slice(0, 3).map(k => +k.dataset.seiteKarte + 1).join(',')), '30,1,2', 'Seite 30 steht vorn');
    // stehen lassen rollt nichts mehr
    await page.waitForTimeout(300); assert.equal(await page.evaluate(() => document.querySelector('#wppSeiten [data-seiten-gitter]').scrollTop), 0);
    await page.click('#wppSeiten [data-seiten-ab]');
    await page.evaluate(() => window.WPPDokument.zusammenMit([window.__wfpdf.S.doc.id])); await page.waitForSelector('#wppZusammen .zf-liste li:nth-child(30)'); await page.waitForTimeout(400);
    assert.equal(await nachVorn('#wppZusammen .zf-liste', '#wppZusammen .zf-liste li:nth-child(30)', '#wppZusammen .zf-liste li:nth-child(1)'), 0, 'Liste rollt am Rand bis nach oben');
    assert.equal(await page.evaluate(() => window.WPPDokument.zusammen.liste.slice(0, 3).map(e => e.seite + 1).join(',')), '30,1,2', 'Zusammenführen: Seite 30 steht vorn');
    assert.deepEqual(fehler, []); await page.close(); }
  { const { page, fehler } = await appSeite(b, url); await bescheid(page, 30, 'Erfundenes-Dreissig');
    // Seitenbilder: Seite 1 ans Ende – am unteren Rand rollt die Spalte
    const roll = '#wppDokMinis', M = await rect(page, roll), a = await rect(page, '#wppDokMinis [data-dok-mini="0"]');
    await page.mouse.move(a.l + 20, a.t + 40); await page.mouse.down(); await page.mouse.move(a.l + 24, a.t + 60, { steps: 3 }); await page.mouse.move(a.l + 20, M.b - 6, { steps: 8 });
    await page.waitForFunction(() => { const e = document.getElementById('wppDokMinis'); return e.scrollTop + e.clientHeight >= e.scrollHeight - 2; }, null, { timeout: 20000 });
    const l = await rect(page, '#wppDokMinis [data-dok-mini="29"]'); await page.mouse.move(l.l + 20, l.b - 8); await page.mouse.up();
    await page.waitForSelector('#toast.an [data-rueckgaengig]', { timeout: 20000 }); const g = (await gespeichert(page, await page.evaluate(() => window.__wfpdf.S.doc.id))).seiten.split(',');
    assert.equal(g[0], '2'); assert.equal(g[29], '1', 'Seite 1 steht am Ende'); assert.deepEqual(fehler, []); }
});

test('ZC „Seite anhängen“ (Datei, Bild, Scan): Wechsel währenddessen lässt B unberührt, A bekommt die Seiten; mit Rückgängig', { skip: !teil('ZC'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const anhangPdf = page => page.evaluate(async () => { const { PDFDocument, StandardFonts } = PDFLib, d = await PDFDocument.create(), f = await d.embedFont(StandardFonts.Helvetica); for (const n of [71, 72]) d.addPage([595, 842]).drawText('Erfundene Anlage Seite ' + n, { x: 60, y: 760, size: 18, font: f }); return Array.from(await d.save()); });
  const halten = page => page.evaluate(() => { let einmal = true; const g = pdfjsLib.getDocument, o = pdfjsLib;
    const neu = (...a) => { const x = g.apply(o, a); if (!einmal) return x; einmal = false; window.__haengt = true; const w = new Promise(r => { window.__weiter = r; }); return { promise: w.then(() => x.promise) }; };
    try { pdfjsLib.getDocument = neu; } catch (_) {} if (pdfjsLib.getDocument !== neu) window.pdfjsLib = new Proxy(o, { get: (q, k) => k === 'getDocument' ? neu : q[k] }); });
  for (const weg of ['datei', 'scan']) {
    const { page, fehler } = await appSeite(b, url);
    await bescheid(page, 5, 'Erfundenes-B'); const B = await page.evaluate(() => window.__wfpdf.S.doc.id), vorB = await pruefsumme(page, B);
    await bescheid(page, 3, 'Erfundenes-A'); const A = await page.evaluate(() => window.__wfpdf.S.doc.id), bytes = await anhangPdf(page);
    // Ein alter Befund am Dokument gilt den neuen Seiten nicht (Kern 1.2.17)
    await page.evaluate(id => window.WPPDocAendern(id, d => { d.pruefung = { stand: 'sauber', art: 'pdf', kern: WFP.Eingang.KERN_STAND, am: '2026-12-01T00:00:00.000Z' }; }), A);
    if (weg === 'scan') await page.evaluate(() => { WFP.Scanner.oeffnen = o => { window.__opt = o; }; WFP.Scanner.__wppAnhang = false; });
    await page.evaluate(() => window.WPPDokument.werkzeug('anhaengen')); await page.waitForSelector('#modals [data-k]'); await halten(page);
    if (weg === 'datei') await page.setInputFiles('#inAnhang', { name: 'Erfundene-Anlage.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) });
    else { await page.click('#modals [data-k]'); await page.waitForFunction(() => window.__opt); await page.evaluate(b => { window.__f = window.__opt.fertig(new Uint8Array(b), { name: 'Scan' }); }, bytes); }
    await page.waitForFunction(() => window.__haengt, null, { timeout: 20000 });
    await page.evaluate(B => { window.__wfpdf.oeffneDok(B); }, B); await page.waitForFunction(B => window.__wfpdf.S.doc.id === B && window.__wfpdf.S.pdf.numPages === 5, B); await page.waitForTimeout(300);
    await page.evaluate(() => window.__weiter()); await page.waitForTimeout(2000);
    assert.deepEqual(await pruefsumme(page, B), vorB, weg + ': B bleibt byte-gleich, gespeichert und im Speicher'); assert.equal((await gespeichert(page, B)).seiten, '1,2,3,4,5');
    const a = await gespeichert(page, A); assert.equal(a.seiten, '1,2,3,71,72', weg + ': A hat die Seiten'); assert.equal(a.pages, 5);
    assert.equal(await page.evaluate(async id => (await WFP.DB.get('docs', id)).pruefung.ueberholt, A), true, weg + ': nach dem Anhängen gilt der alte Befund nicht mehr');
    assert.match(await page.textContent('#toast'), /2 Seiten angehängt an „Erfundenes-A“/); assert.deepEqual(fehler, []); await page.close();
  }
  // Ohne Wechsel: Seitentext, Felder und Rückgängig; danach ein Bild
  const { page, fehler } = await appSeite(b, url); await bescheid(page, 3, 'Erfundenes-A'); const A = await page.evaluate(() => window.__wfpdf.S.doc.id);
  await bis(page, async id => { const r = await WFP.DB.get('texte', id); return !!r && r.seiten.length === 3; }, A); const vor = await gespeichert(page, A), bytes = await anhangPdf(page);
  await page.setInputFiles('#inAnhang', { name: 'Erfundene-Anlage.pdf', mimeType: 'application/pdf', buffer: Buffer.from(bytes) });
  await page.waitForFunction(() => /2 Seiten angehängt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  const n = await gespeichert(page, A); assert.equal(n.seiten, '1,2,3,71,72'); assert.equal(n.text, '1,2,3,71,72', 'Seitentext der neuen Seiten ist gleich dabei');
  await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => /Anhängen zurückgenommen/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(await gespeichert(page, A), vor, 'Rückgängig: genau der Stand davor');
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 600; c.height = 850; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 600, 850); x.fillStyle = '#111'; x.font = '30px sans-serif'; x.fillText('Erfundenes Foto', 80, 120); return c.toDataURL('image/png').split(',')[1]; });
  await page.setInputFiles('#inAnhang', [{ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }, { name: 'kaputt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('kein PDF') }]);
  await page.waitForFunction(() => /1 Seite angehängt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.equal((await gespeichert(page, A)).pages, 4, 'Bild als eine Seite, die unlesbare Datei stört nicht'); assert.equal(await page.evaluate(() => window.__wfpdf.S.pdf.numPages), 4);
  assert.deepEqual(fehler, []);
});

/* Echter Finger über CDP */
async function finger(page) { const cdp = await page.context().newCDPSession(page); return async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(40); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(250); }; }

test('ZE Formular im Modus „Ausfüllen“: Marken mit dem Finger radieren und umfärben; das Feld unter einer Marke bleibt ausfüllbar', { skip: !teil('ZE'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }), tipp = await finger(page);
    await bescheid(page, 1, 'Erfundenes-Formular');
    // zwei Marken: Zeile 2 frei, Zeile 5 mit einem Feld genau darüber
    await wz(page, 'markieren'); for (const n of [2, 5]) { const z = await zeile(page, 0, 'Zeile ' + n), vor = (await anmerkungen(page)).length; await page.mouse.move(z.x0 + 2, z.y); await page.mouse.down(); await page.mouse.move(z.x1 - 2, z.y, { steps: 6 }); await page.mouse.up(); await bis(page, async v => { const d = await PDFLib.PDFDocument.load(await WFP.DB.getFile(window.__wfpdf.S.doc.id)), a = d.getPage(0).node.Annots(); return !!a && a.size() > v; }, vor); }
    await wz(page, 'markieren');
    // Gespeichert ist noch nicht gezeichnet: erst wenn beide Marken echte Marken sind (keine Vorschau mehr), stimmt die Lage für das Feld
    await page.waitForFunction(() => document.querySelectorAll('.pm-marke').length === 2 && !document.querySelector('.pm-vorschau'));
    await page.evaluate(async () => { const S = window.__wfpdf.S, m = [...document.querySelectorAll('.pm-marke')].map(e => ({ e, t: e.getBoundingClientRect().top })).sort((a, b) => a.t - b.t).pop().e, r = m.getBoundingClientRect(), s = document.querySelector('#seiten > .seite').getBoundingClientRect();
      S.doc.fields = [{ id: 'f1', type: 'text', label: 'Erfundenes Feld', geprueft: true, page: 0, x: (r.left - s.left) / s.width * 100, y: (r.top - s.top) / s.height * 100, w: r.width / s.width * 100, h: r.height / s.height * 100 }]; await WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
    await page.waitForFunction(() => document.querySelector('#seiten.ausfuellen .feld input, #seiten.ausfuellen .feld textarea') && document.querySelectorAll('.pm-marke').length === 2); await page.waitForTimeout(500);
    const marke = oben => page.evaluate(oben => { const r = [...document.querySelectorAll('.pm-marke')].map(e => e.getBoundingClientRect()).sort((a, b) => a.top - b.top)[oben ? 0 : 1]; return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, oben);
    // Feld unter der Marke: ein Tipp füllt aus
    let p = await marke(false); await tipp(p.x, p.y);
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('.feld')), w + ': Tipp auf das Feld setzt die Schreibmarke ins Feld'); assert.equal(await page.isVisible('#pmBlatt'), false, w + ': kein Markier-Blatt über dem Feld');
    await page.keyboard.type('erfunden'); assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.fields[0].value), 'erfunden'); await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(200);
    // freie Marke: antippen und umfärben
    p = await marke(true); await tipp(p.x, p.y); await page.waitForSelector('#pmBlatt', { timeout: 5000 }); const g = await rect(page, '#pmBlatt [data-pm-farbe="Grün"]'); await tipp(g.l + g.w / 2, g.t + g.h / 2);
    await bis(page, async () => { const s = window.__wfpdf.S, m = await WFPMarkieren.lesen(await WFP.DB.getFile(s.doc.id), s.doc.pages); return m.some(x => x.farbe === 'Grün'); });
    // Radieren: beide Marken, auch die auf dem Feld
    await page.waitForTimeout(400); await wz(page, 'radieren');
    for (const [oben, rest] of [[true, 1], [true, 0]]) { p = await marke(oben); await tipp(p.x, p.y); await bis(page, async n => { const s = window.__wfpdf.S; return (await WFPMarkieren.lesen(await WFP.DB.getFile(s.doc.id), s.doc.pages)).length === n; }, rest); await page.waitForFunction(n => document.querySelectorAll('.pm-marke').length === n, rest); }
    assert.equal(await page.evaluate(() => window.__wfpdf.S.modus), 'ausfuellen', w + ': weiter im Modus „Ausfüllen“'); assert.deepEqual(fehler, []); await page.close();
  }
});

test('ZF Druckvorschau: „Drucken/Speichern hat nicht geklappt.“ und „Datei gespeichert …“ sind darüber zu sehen', { skip: !teil('ZF'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }), tipp = await finger(page);
    await page.evaluate(() => { const F = Capacitor.Plugins.WorkflowFiles; F.begin = async () => ({ id: 'x' }); F.print = async () => { throw new Error('gestellt'); }; F.save = async () => { if (window.__speichertNicht) throw new Error('gestellt'); return { saved: true }; }; });
    await bescheid(page, 1); await page.evaluate(() => { const u = URL.createObjectURL(new Blob([window.__wfpdf.S.bytes], { type: 'application/pdf' })); window.open(u); }); await page.waitForSelector('.native-pdf-view canvas');
    const knopf = async (n, text) => { await page.evaluate(() => document.getElementById('toast').classList.remove('an')); await page.waitForTimeout(350); const r = await rect(page, '.native-pdf-view nav button:nth-child(' + n + ')'); await tipp(r.l + r.w / 2, r.t + r.h / 2);
      await page.waitForFunction(x => document.getElementById('toast').classList.contains('an') && document.getElementById('toast').textContent.includes(x), text, { timeout: 5000 }); await page.waitForTimeout(400);
      assert.ok(await page.evaluate(() => { const t = document.getElementById('toast'), r = t.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.width > 50 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && t.contains(z); }), w + ': „' + text + '“ liegt oben auf'); };
    await knopf(2, 'Drucken hat nicht geklappt.'); if (w === 360) await foto(page, 'druckvorschau-hinweis-360x740');
    await knopf(3, 'Datei gespeichert und geprüft.'); await page.evaluate(() => { window.__speichertNicht = true; }); await knopf(3, 'Speichern hat nicht geklappt.');
    assert.deepEqual(fehler, []); await page.close();
  }
});

const KOPF_HOEHE = { 360: 56, 1280: 52 }; // gemessen vor der größeren Tippfläche des Namens
test('ZG Dokumentname im Kopf: Tippfläche ≥ 24 px, Kopf nicht höher; Dokumentwechsel ohne Bibliothek schließt die Unterleiste', { skip: !teil('ZG'), timeout: 180000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h, kopf] of [[360, 740, KOPF_HOEHE[360]], [1280, 800, KOPF_HOEHE[1280]]]) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }), tipp = await finger(page);
    await bescheid(page, 1, 'Erfundenes-B'); const B = await page.evaluate(() => window.__wfpdf.S.doc.id); await bescheid(page, 2, 'Erfundenes-A');
    const m = await page.evaluate(() => { const e = document.getElementById('edName'), r = e.getBoundingClientRect(), x = r.left + 20, trifft = y => document.elementFromPoint(x, y) === e; let o = 0, n = Math.floor(r.top) - 6; for (; n < r.bottom + 6; n++) if (trifft(n + 0.5)) o++; return { hoch: o, kopf: Math.round(document.getElementById('wppDokKopf').getBoundingClientRect().height) }; });
    assert.ok(m.hoch >= 24, w + ': Tippfläche ' + m.hoch + ' px'); assert.ok(m.kopf <= kopf, w + ': Kopf ' + m.kopf + ' px, vorher ' + kopf);
    const r = await rect(page, '#edName'); await tipp(r.l + 20, r.t + 1.5); assert.equal(await page.evaluate(() => document.activeElement.id), 'edName', w + ': Tipp am oberen Rand trifft den Namen'); await page.evaluate(() => document.activeElement.blur());
    const g = await rect(page, '#wppWzLeiste [data-gruppe="markieren"]'); await tipp(g.l + g.w / 2, g.t + g.h / 2); await page.waitForSelector('#wppUnter'); await page.waitForTimeout(300); const flVor = await rect(page, '#edFlaeche');
    await dokOeffnen(page, B); await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => !!document.getElementById('wppUnter')), false, w + ': Unterleiste zu'); assert.equal(await page.getAttribute('#wppWzLeiste [data-gruppe="markieren"]', 'aria-expanded'), 'false'); assert.equal(await page.getAttribute('#wppWzLeiste [data-gruppe="markieren"]', 'aria-pressed'), 'false');
    const flNach = await rect(page, '#edFlaeche'); assert.ok(w > 600 ? flNach.w > flVor.w + 40 : flNach.w === flVor.w && flNach.h === flVor.h, w + ': das Dokument bekommt den Platz zurück'); assert.ok(await page.isVisible('#wppWzLeiste [data-gruppe="markieren"]'), w + ': die Gruppen sind wieder da');
    await tipp(g.l + g.w / 2, g.t + g.h / 2); await page.waitForSelector('#wppUnter'); assert.equal(await page.evaluate(() => document.documentElement.dataset.pmModus), 'markieren', w + ': ein Tipp schaltet Markieren wieder ein');
    assert.deepEqual(fehler, []); await page.close();
  }
});

test('ZH Strich und sofort ins Feld: beim Neuzeichnen nach dem Speichern bleiben Cursor, Schreibstelle und Zeichen; ein Tipp mitten im Zeichnen kommt an', { skip: !teil('ZH'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) for (const zoomStufe of [1, 0.4]) {
    const wo = w + '/' + zoomStufe, { page, fehler } = await appSeite(b, url, w, h, { touch: true }), cdp = await page.context().newCDPSession(page);
    if (process.env.DROSSEL) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.DROSSEL });
    const tp = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [p] : [] });
    await bescheid(page, 1, 'Erfundenes-Formular');
    await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [{ id: 'f1', type: 'text', y: 60 }, { id: 'f2', type: 'email', y: 70 }].map(f => ({ label: 'Erfunden ' + f.id, geprueft: true, value: '', page: 0, x: 10, w: 60, h: 4, ...f })); await WFP.DB.put('docs', S.doc); await window.__wfpdf.oeffneDok(S.doc.id); });
    if (zoomStufe < 1) { for (let i = 0; i < 9 && await zoom(page) > zoomStufe + 0.05; i++) await page.evaluate(() => { const S = window.__wfpdf.S; S.zoom = 0.4; window.dispatchEvent(new Event('resize')); }); }
    await page.waitForFunction(() => document.querySelectorAll('#seiten.ausfuellen .feld input').length === 2); await page.waitForTimeout(700);
    // Ablegen anhalten, bis die Probe es freigibt
    await page.evaluate(() => { const m = window.WPPDateiMitText; window.WPPDateiMitText = async (...a) => { window.__haengt = true; await new Promise(r => { window.__weiter = r; }); window.__haengt = false; return m(...a); }; });
    const strich = async n => { await wz(page, 'markieren'); const z = await zeile(page, 0, 'Zeile ' + n); await page.evaluate(() => { document.getElementById('edFlaeche').scrollTop = 0; }); const z2 = await zeile(page, 0, 'Zeile ' + n); await page.mouse.move(z2.x0 + 1, z2.y); await page.mouse.down(); await page.mouse.move(z2.x1 - 1, z2.y, { steps: 5 }); await page.mouse.up(); await wz(page, 'markieren'); await page.waitForFunction(() => window.__haengt); };
    const feld = async id => { await page.evaluate(id => { document.querySelector('.feld[data-id="' + id + '"]').scrollIntoView({ block: 'center' }); }, id); await page.waitForTimeout(100); const r = await rect(page, '.feld[data-id="' + id + '"] input'); return { x: r.l + Math.min(20, r.w / 2), y: r.t + r.h / 2 }; };
    const neuGezeichnet = async alt => { await page.waitForFunction(() => !window.__alteSeite.isConnected && document.querySelectorAll('#seiten .feld input').length === 2 && document.querySelectorAll('.pm-marke').length > 0, null, { timeout: 20000 }); await page.waitForTimeout(450); };
    const merke = () => page.evaluate(() => { window.__alteSeite = document.querySelector('#seiten > .seite'); });
    const stand = () => page.evaluate(() => { const a = document.activeElement, f = a.closest('.feld'); return { feld: f && f.dataset.id, wert: a.value, stelle: a.selectionStart }; });
    // 1. Strich, ins Feld, tippen, Cursor in die Mitte – dann wird gespeichert und neu gezeichnet
    await merke(); await strich(3); let p = await feld('f1'); await tp('touchStart', p); await tp('touchEnd'); await page.waitForFunction(() => document.activeElement.closest && document.activeElement.closest('.feld'));
    await page.keyboard.type('Muster'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await page.evaluate(() => window.__weiter()); await neuGezeichnet();
    assert.deepEqual(await stand(), { feld: 'f1', wert: 'Muster', stelle: 4 }, wo + ': Cursor bleibt an seiner Stelle'); await page.keyboard.type('XY');
    assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.fields[0].value), 'MustXYer', wo + ': weiter getippt, kein Zeichen verloren');
    await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(400);
    // 2. der Finger liegt schon auf dem Feld, während neu gezeichnet wird. Benannte Lücke: unter 50 % zeichnet der Kern in zwei Schritten
    //    (~0,3 s Zwischengröße), ein Tipp genau dann trifft daneben – dort erst nach dem Zeichnen tippen.
    await merke(); await strich(6); p = await feld('f2'); if (zoomStufe >= 0.5) await tp('touchStart', p); await page.evaluate(() => window.__weiter()); await page.waitForFunction(() => !window.__alteSeite.isConnected);
    if (zoomStufe < 0.5) { await neuGezeichnet(); p = await feld('f2'); await tp('touchStart', p); } await tp('touchEnd'); await neuGezeichnet();
    assert.equal((await stand()).feld, 'f2', wo + ': der Tipp kommt im Feld an'); await page.keyboard.type('a@b.de'); assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.fields[1].value), 'a@b.de');
    // 3. nach dem Neuladen steht alles da: Zeichen und beide Markierungen
    await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(700); const id = await page.evaluate(() => window.__wfpdf.S.doc.id);
    await page.reload(); await page.waitForFunction(() => window.__wfpdf && window.WPPDokument && window.__wfpdf.S.docs && window.__wfpdf.S.docs.length); await dokOeffnen(page, id);
    assert.deepEqual(await page.evaluate(() => window.__wfpdf.S.doc.fields.map(f => f.value)), ['MustXYer', 'a@b.de'], wo + ': gespeichert'); assert.equal((await anmerkungen(page)).length, 2, wo + ': beide Striche da');
    assert.deepEqual(fehler, []); await page.close();
  }
});

/* Weitertippen, während die Seiten neu entstehen: echte Tasten, Takt je Zeichen. was = anhaengen · ordnen · rueck · strich; gibt Anzeige, Speicher und Datenbank */
async function weitertippen(page, was, text, takt, frist = 15000) {
  await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [{ id: 'f1', y: 20 }, { id: 'f2', y: 30 }].map(f => ({ label: 'Erfunden ' + f.id, type: 'text', geprueft: true, value: '', page: 0, x: 10, w: 70, h: 4, ...f })); await WFP.DB.put('docs', S.doc); await window.WPPDocNeuOeffnen(S.doc.id); });
  await page.waitForFunction(() => document.querySelectorAll('#seiten.ausfuellen .feld input').length === 2); await page.waitForTimeout(400);
  const id = await page.evaluate(() => window.__wfpdf.S.doc.id), n = await page.evaluate(() => window.__wfpdf.S.doc.pages.length);
  if (was === 'rueck') { await page.evaluate(({ id, n }) => window.WPPDokument.seitenMitRueck([...Array(n).keys()].reverse().map(q => ({ quelle: q, dreh: 0 })), id, 'Probe', 'Probe zurück'), { id, n }); await page.waitForTimeout(500); }
  const anhang = was === 'anhaengen' ? await page.evaluate(async () => { const d = await PDFLib.PDFDocument.create(); d.addPage([595, 842]); return Array.from(await d.save()); }) : null;
  await page.evaluate(() => { const i = document.querySelector('.feld[data-id="f1"] input'); i.scrollIntoView({ block: 'center' }); i.focus(); window.__fertig = false; });
  // „Rückgängig“ gilt nur ohne spätere Eingaben (Stand geändert = abgelehnt): dort beginnt das Tippen erst nach dem Tipp darauf
  let tippen = null; if (was !== 'rueck') { tippen = page.keyboard.type(text, { delay: takt }); await page.waitForTimeout(takt * 2); }
  if (was === 'anhaengen') await page.setInputFiles('#inAnhang', { name: 'Erfundene-Anlage.pdf', mimeType: 'application/pdf', buffer: Buffer.from(anhang) });
  else await page.evaluate(({ was, id, n }) => { const W = window.WPPDokument, fertig = () => { window.__fertig = true; };
    if (was === 'ordnen') W.seitenMitRueck([...Array(n).keys()].reverse().map(q => ({ quelle: q, dreh: 0 })), id, 'Probe', 'Probe zurück').then(fertig);
    if (was === 'rueck') { document.querySelector('#toast [data-rueckgaengig]').onclick(); }
    if (was === 'strich') W.marker.markieren(0, [{ x: 10, y: 60, w: 30, h: 2 }]).then(fertig); }, { was, id, n });
  await (tippen || page.keyboard.type(text, { delay: takt }));
  await page.waitForFunction(({ was, n }) => was === 'anhaengen' ? window.__wfpdf.S.doc.pages.length === n + 1 : was === 'rueck' ? /Probe zurück/.test(document.getElementById('toast').textContent) : window.__fertig, { was, n }, { timeout: 60000 });
  // Nicht nach der Uhr messen: unter Last läuft das Speichern nach 1,1 s noch (Befund B3, 1 von 38). Bis zum Zielstand warten, höchstens die Frist;
  // danach wird unten trotzdem genau verglichen, und 0,5 s später noch einmal gelesen, falls ein später Schreiber etwas zurücknimmt.
  await warteBis(page, async ({ id, text }) => { const w = f => f.find(x => x.id === 'f1').value; return document.querySelector('.feld[data-id="f1"] input').value === text && w(window.__wfpdf.S.doc.fields) === text && w((await WFP.DB.get('docs', id)).fields) === text && !document.querySelector('.wpp-bruecke'); }, { id, text }, { frist }).catch(() => {});
  await page.waitForTimeout(500);
  return page.evaluate(async id => { const w = f => f.find(x => x.id === 'f1').value, a = document.activeElement; return { anzeige: document.querySelector('.feld[data-id="f1"] input').value, speicher: w(window.__wfpdf.S.doc.fields), datenbank: w((await WFP.DB.get('docs', id)).fields), imFeld: !!a.closest('.feld') && a.closest('.feld').dataset.id, stelle: a.selectionStart, bruecke: !!document.querySelector('.wpp-bruecke') }; }, id);
}
/* Zusage: Getipptes ist nach etwa einer Sekunde Ruhe gesichert (der Kern speichert 0,35 s nach der letzten Taste). Ohne Drossel gemessen;
   unter Drossel misst ZI nur, DASS alles ankommt. */
test('ZIa Ohne Last: 1,1 s nach der letzten Taste steht der ganze Text in der Datenbank', { skip: !teil('ZIa') }, async t => {
  const url = await server(t), b = await browser(t), T = 'Mara Testfeld';
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }); await bescheid(page, 1, 'Erfundenes-Tempo');
    await page.evaluate(() => { if (!window.__speichernSpaet) return; const st = window.setTimeout; window.setTimeout = (f, ms, ...x) => st(f, ms === 350 ? 2000 : ms, ...x); }); // nur Gegenprobe
    await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [{ id: 'f1', label: 'Erfunden', type: 'text', geprueft: true, value: '', page: 0, x: 10, y: 20, w: 70, h: 4 }]; await WFP.DB.put('docs', S.doc); await window.WPPDocNeuOeffnen(S.doc.id); });
    await page.waitForFunction(() => document.querySelectorAll('#seiten.ausfuellen .feld input').length === 1); await page.waitForTimeout(400); await page.evaluate(() => { document.querySelector('.feld[data-id="f1"] input').focus(); });
    await page.keyboard.type(T, { delay: 40 }); const ms = await page.evaluate(async T => { const ab = performance.now(), id = window.__wfpdf.S.doc.id; while (performance.now() - ab < 5000) { if ((await WFP.DB.get('docs', id)).fields[0].value === T) return performance.now() - ab; await new Promise(r => setTimeout(r, 20)); } return null; }, T);
    assert.ok(ms != null && ms <= 1100, w + ': gesichert nach ' + ms + ' ms'); assert.deepEqual(fehler, []); await page.close();
  }
});
test('ZI Weitertippen mit echten Tasten beim Anhängen, Ordnen, Rückgängig und nach einem Strich: kein Zeichen fehlt, weder angezeigt noch gespeichert', { skip: !teil('ZI'), timeout: 3000000 }, async t => {
  const url = await server(t), b = await browser(t), T = 'Mara Testfeld wohnt in der Musterstrasse 12', schlecht = [];
  const drosseln = process.env.DROSSEL ? process.env.DROSSEL.split(',').map(Number) : [1, 4], takte = process.env.TAKT ? process.env.TAKT.split(',').map(Number) : [40, 90];
  let laeufe = 0;
  lauf: for (const [w, h] of [[360, 740], [1280, 800]]) for (const dr of drosseln) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }), cdp = await page.context().newCDPSession(page); await bescheid(page, 3, 'Erfundenes-Formular');
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: dr });
    for (const was of ['anhaengen', 'ordnen', 'rueck', 'strich']) for (const takt of was === 'rueck' && !process.env.TAKT ? [...takte, 200] : takte) { const r = await weitertippen(page, was, T, takt, schlecht.length ? 2000 : 15000); laeufe++; // schon rot: nicht jedes Mal die ganze Frist
      const soll = { anzeige: T, speicher: T, datenbank: T, imFeld: 'f1', stelle: T.length, bruecke: false }; if (JSON.stringify(r) !== JSON.stringify(soll)) schlecht.push([w, 'Drossel ' + dr, was, takt + ' ms', JSON.stringify(r)].join(' · ')); if (schlecht.length >= 3 && !process.env.ZAHLEN) break lauf; } // eindeutig rot: nicht noch fünf Minuten weiter
    // Fest, nicht nach der Uhr: „Rückgängig“ ist getippt, die Datei wird noch geschrieben, da kommt der erste Buchstabe. (Auf langsamen Rechnern
    // traf der Takt oben diese Lücke nicht immer, dann blieb die Gegenprobe grün.)
    if (dr === drosseln[0]) {
      await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [{ id: 'f1', label: 'Erfunden', type: 'text', geprueft: true, value: '', page: 0, x: 10, y: 20, w: 70, h: 4 }]; await WFP.DB.put('docs', S.doc); await window.WPPDocNeuOeffnen(S.doc.id); });
      await page.waitForFunction(() => document.querySelectorAll('#seiten.ausfuellen .feld input').length === 1); await page.waitForTimeout(400);
      await page.evaluate(async () => { const S = window.__wfpdf.S, n = S.doc.pages.length; await window.WPPDokument.seitenMitRueck([...Array(n).keys()].reverse().map(q => ({ quelle: q, dreh: 0 })), S.doc.id, 'Probe', 'Probe fest zurück'); }); await page.waitForTimeout(500);
      await page.evaluate(() => { const alt = window.WPPDateiMitText; window.WPPDateiMitText = async function (...a) { window.WPPDateiMitText = alt; window.__haengt = true; await new Promise(r => { window.__weiter = r; }); window.__haengt = false; return alt.apply(this, a); };
        const i = document.querySelector('.feld[data-id="f1"] input'); i.scrollIntoView({ block: 'center' }); i.focus(); document.querySelector('#toast [data-rueckgaengig]').onclick(); });
      await page.waitForFunction(() => window.__haengt); await page.keyboard.type('M'); await page.evaluate(() => window.__weiter());
      // Die nächste Taste erst nach dem Umbau: kommt sie währenddessen, rettet die Brücke den ganzen Text, und der Fehler bliebe unsichtbar
      await page.waitForFunction(() => /Probe fest zurück/.test(document.getElementById('toast').textContent), null, { timeout: 60000 }); await page.waitForTimeout(300); await page.keyboard.type('ara', { delay: 60 });
      await warteBis(page, async () => { const S = window.__wfpdf.S; return document.querySelector('.feld[data-id="f1"] input').value === 'Mara' && (await WFP.DB.get('docs', S.doc.id)).fields[0].value === 'Mara'; }, null, { frist: schlecht.length ? 2000 : 15000 }).catch(() => {}); await page.waitForTimeout(500);
      const r = await page.evaluate(async () => { const S = window.__wfpdf.S; return [document.querySelector('.feld[data-id="f1"] input').value, S.doc.fields[0].value, (await WFP.DB.get('docs', S.doc.id)).fields[0].value]; });
      if (r.some(x => x !== 'Mara')) schlecht.push([w, 'rueck, Buchstabe während des Schreibens', JSON.stringify(r)].join(' · ')); laeufe++;
    }
    assert.deepEqual(fehler, []); await page.close();
  }
  if (process.env.ZAHLEN) console.log('ZI', schlecht.length + ' von ' + laeufe + ' schlecht\n' + schlecht.join('\n'));
  assert.deepEqual(schlecht, [], schlecht.length + ' von ' + laeufe);
});

test('ZJ Brücke beim Weitertippen: Tab und Tipp ins andere Feld, Tipp woanders hin, Dokumentwechsel, zusammensetzende Eingabe, mitten im Wort, Zoom 40 %', { skip: !teil('ZJ'), timeout: 600000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const { page, fehler } = await appSeite(b, url, w, h, { touch: true }), tipp = await finger(page), cdp = await page.context().newCDPSession(page);
    await bescheid(page, 2, 'Erfundenes-B'); const B = await page.evaluate(() => window.__wfpdf.S.doc.id); await bescheid(page, 3, 'Erfundenes-A'); const A = await page.evaluate(() => window.__wfpdf.S.doc.id);
    // jedes Neuöffnen hält, bis die Probe es freigibt (die Lücke ist dann beliebig lang)
    await page.evaluate(() => { const o = window.__wfpdf.oeffneDok, W = window.__wfpdf; window.__halten = false; W.oeffneDok = async (...a) => { if (window.__halten) { window.__halten = false; window.__haengt = true; await new Promise(r => { window.__weiter = r; }); window.__haengt = false; } return o(...a); }; });
    const vorbereiten = async (extra = {}) => { await page.evaluate(async ({ A, extra }) => { const W = window.__wfpdf; await W.oeffneDok(A); const S = W.S; S.doc.fields = [{ id: 'f1', y: 20, ...extra }, { id: 'f2', y: 32 }].map(f => ({ label: 'Erfunden ' + f.id, type: 'text', geprueft: true, value: '', page: 0, x: 10, w: 70, h: 5, ...f })); await WFP.DB.put('docs', S.doc); await W.oeffneDok(A); }, { A, extra }); await page.waitForFunction(() => document.querySelectorAll('#seiten.ausfuellen .feld input, #seiten.ausfuellen .feld textarea').length === 2); await page.waitForTimeout(400); };
    const mitte = sel => page.evaluate(sel => { const e = document.querySelector(sel); if (e.closest('.feld')) e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + Math.min(15, r.width / 2), y: r.top + r.height / 2 }; }, sel);
    const start = async (n = 'f1') => { await page.evaluate(n => { const i = document.querySelector('.feld[data-id="' + n + '"] input, .feld[data-id="' + n + '"] textarea'); i.scrollIntoView({ block: 'center' }); i.focus(); }, n); };
    const oeffnen = async A => { await page.evaluate(A => { window.__halten = true; window.__neu = window.WPPDocNeuOeffnen(A); }, A); await page.waitForFunction(() => window.__haengt); };
    const frei = async () => { await page.evaluate(async () => { window.__weiter(); await window.__neu; }); await page.waitForTimeout(700); };
    const stand = () => page.evaluate(async A => { const a = document.activeElement, f = a.closest('.feld'), w = l => l.map(x => x.value); return { fokus: f ? f.dataset.id : a.id || a.tagName, stelle: f ? a.selectionStart : null, datenbank: w((await WFP.DB.get('docs', A)).fields), anzeige: [...document.querySelectorAll('.feld input, .feld textarea')].map(x => x.value), rest: document.querySelectorAll('.wpp-bruecke').length }; }, A);
    // Tab ins nächste Feld, mitten in der Lücke
    await vorbereiten(); await start(); await page.keyboard.type('Mara'); await oeffnen(A); await page.keyboard.type(' Test'); await page.keyboard.press('Tab'); await page.keyboard.type('Musterstadt'); await frei();
    assert.deepEqual(await stand(), { fokus: 'f2', stelle: 11, datenbank: ['Mara Test', 'Musterstadt'], anzeige: ['Mara Test', 'Musterstadt'], rest: 0 }, w + ': Tab');
    // Tipp ins andere Feld, während die Lücke offen ist
    await vorbereiten(); await start(); await page.keyboard.type('Mara'); await oeffnen(A); await page.keyboard.type('X'); let p = await mitte('.feld[data-id="f2"] input'); await tipp(p.x, p.y); await page.keyboard.type('Musterweg'); await frei();
    assert.deepEqual(await stand(), { fokus: 'f2', stelle: 9, datenbank: ['MaraX', 'Musterweg'], anzeige: ['MaraX', 'Musterweg'], rest: 0 }, w + ': Tipp ins andere Feld');
    // Tipp auf den Namen im Kopf: Text gespeichert, der Fokus bleibt beim Namen
    await vorbereiten(); await start(); await page.keyboard.type('Mara'); await oeffnen(A); await page.keyboard.type(' T'); p = await mitte('#edName'); await tipp(p.x, p.y); await frei();
    assert.deepEqual(await stand(), { fokus: 'edName', stelle: null, datenbank: ['Mara T', ''], anzeige: ['Mara T', ''], rest: 0 }, w + ': woanders hingetippt');
    // der Name im Kopf: mitten beim Tippen neu geöffnet, die Datei von A hängt beim Lesen
    await vorbereiten(); await page.evaluate(() => { const e = document.getElementById('edName'); e.focus(); e.setSelectionRange(e.value.length, e.value.length); });
    await page.evaluate(A => { const D = WFP.DB, g = D.getFile; D.getFile = async function (id) { if (id === A) { D.getFile = g; window.__haengt = true; await new Promise(r => { window.__weiter = r; }); window.__haengt = false;
        // … und danach noch einmal: der Datensatz ist schon gelesen, das Neue aber noch nicht gezeichnet. Hier rettet kein Speichern mehr, nur Nachtragen
        const l = D.get; D.get = async function (fach, k) { const x = await l.apply(D, arguments); if (fach === 'docs' && k === A) { D.get = l; window.__gelesen = true; await new Promise(r => { window.__weiter2 = r; }); } return x; }; } return g.apply(D, arguments); }; window.__gelesen = false; window.__neu = window.WPPDocNeuOeffnen(A); }, A); await page.waitForFunction(() => window.__haengt);
    await page.keyboard.type('-Rech'); await page.evaluate(() => window.__weiter()); await page.waitForFunction(() => window.__gelesen); await page.keyboard.type('nung'); await page.evaluate(() => { window.__weiter2(); return window.__neu; }); await page.waitForTimeout(600);
    // vor der nächsten Taste nachsehen: sie trüge den ganzen Namen aus dem Eingabefeld nach und verdeckte den Verlust
    assert.deepEqual(await page.evaluate(async A => [document.getElementById('edName').value, window.__wfpdf.S.doc.name, (await WFP.DB.get('docs', A)).name], A), Array(3).fill('Erfundenes-A-Rechnung'), w + ': Name im Kopf, ohne weiterzutippen');
    await page.keyboard.type('-2026', { delay: 30 }); await page.waitForTimeout(700); // Pause genau beim Zeichnen: danach muss alles noch dastehen
    assert.deepEqual(await page.evaluate(async A => [document.getElementById('edName').value, window.__wfpdf.S.doc.name, (await WFP.DB.get('docs', A)).name, document.activeElement.id], A), ['Erfundenes-A-Rechnung-2026', 'Erfundenes-A-Rechnung-2026', 'Erfundenes-A-Rechnung-2026', 'edName'], w + ': Name im Kopf');
    await page.evaluate(() => { const e = document.getElementById('edName'); e.value = 'Erfundenes-A'; e.dispatchEvent(new Event('input', { bubbles: true })); e.blur(); }); await page.waitForTimeout(500);
    // Dokumentwechsel in der Lücke: der Text gehört zu A, B bleibt unberührt
    await vorbereiten(); const feldB = await page.evaluate(async B => JSON.stringify((await WFP.DB.get('docs', B)).fields), B); await start(); await page.keyboard.type('Mara');
    // hier hält das Lesen der Datei von A mitten im Öffnen: öffnet der Nutzer jetzt B, gibt der Kern das Öffnen von A auf
    await page.evaluate(A => { const D = WFP.DB, g = D.getFile; D.getFile = async function (id) { if (id === A) { D.getFile = g; window.__haengt = true; await new Promise(r => { window.__weiter = r; }); window.__haengt = false; } return g.apply(D, arguments); }; window.__neu = window.WPPDocNeuOeffnen(A); }, A); await page.waitForFunction(() => window.__haengt);
    await page.keyboard.type(' Testfeld'); await page.evaluate(B => window.__wfpdf.oeffneDok(B), B); await page.evaluate(async () => { window.__weiter(); await window.__neu; }); await page.waitForTimeout(700);
    const r = await stand(); assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.id), B); assert.deepEqual(r.datenbank, ['Mara Testfeld', ''], w + ': Text steht im Datensatz von A'); assert.equal(r.rest, 0);
    assert.equal(await page.evaluate(async B => JSON.stringify((await WFP.DB.get('docs', B)).fields), B), feldB, w + ': B unberührt');
    // mitten im Wort, mehrzeilig
    await vorbereiten({ mehrzeilig: true, h: 10 }); await start(); await page.keyboard.type('Mata'); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await oeffnen(A); await page.keyboard.press('Backspace'); await page.keyboard.type('is'); await page.keyboard.press('Enter'); await frei();
    { const s = await stand(); assert.equal(s.datenbank[0], 'Mis\nta', w + ': mitten im Wort, Umbruch'); assert.equal(s.anzeige[0], 'Mis\nta'); assert.equal(s.stelle, 4); assert.equal(s.fokus, 'f1'); }
    // zusammensetzende Eingabe (Wortvorschläge der Tastatur): Text sofort im neuen Feld, das Wort wird zu Ende geschrieben
    await vorbereiten(); await start(); await page.keyboard.type('Mara '); await oeffnen(A); const komp = x => cdp.send('Input.imeSetComposition', { text: x, selectionStart: x.length, selectionEnd: x.length }); for (const x of ['T', 'Te', 'Tes']) { await komp(x); await page.waitForTimeout(50); }
    await frei(); let k = await stand(); assert.equal(k.anzeige[0], 'Mara Tes', w + ': angefangenes Wort ist schon zu sehen'); assert.equal(k.rest, 1, w + ': solange das Wort entsteht, bleibt die Brücke');
    await komp('Testf'); await page.waitForTimeout(100); assert.equal((await stand()).anzeige[0], 'Mara Testf'); await cdp.send('Input.insertText', { text: 'Testfeld ' }); await page.waitForTimeout(700); await page.keyboard.type('wohnt'); await page.waitForTimeout(600);
    assert.deepEqual(await stand(), { fokus: 'f1', stelle: 19, datenbank: ['Mara Testfeld wohnt', ''], anzeige: ['Mara Testfeld wohnt', ''], rest: 0 }, w + ': zusammensetzende Eingabe');
    // Pause mitten im zusammengesetzten Wort: nach 1,5 s übernimmt das Feld, nichts doppelt
    await vorbereiten(); await start(); await oeffnen(A); await komp('Mus'); await frei(); await page.waitForTimeout(1700); k = await stand(); assert.deepEqual([k.fokus, k.rest, k.anzeige[0]], ['f1', 0, 'Mus'], w + ': Pause'); await page.keyboard.type('ter'); await page.waitForTimeout(600); assert.equal((await stand()).datenbank[0], 'Muster');
    assert.deepEqual(fehler, []); await page.close();
  }
  // unter 50 % Zoom: Strich gespeichert, der Kern zeichnet in zwei Schritten (~0,3 s)
  for (const takt of [40, 90]) { const { page, fehler } = await appSeite(b, url); await bescheid(page, 3, 'Erfundenes-Formular');
    await page.evaluate(() => { const W = window.WPPDokument, z = window.__wfpdf.oeffneDok; window.__klein = () => { window.__wfpdf.S.zoom = 0.4; window.dispatchEvent(new Event('resize')); }; window.__klein(); }); await page.waitForTimeout(600);
    const alt = await page.evaluate(() => { const m = window.WPPDokument.marker.markieren; return !!m; }); assert.ok(alt);
    await page.evaluate(async () => { const S = window.__wfpdf.S; S.doc.fields = [{ id: 'f1', label: 'Erfunden', type: 'text', geprueft: true, value: '', page: 0, x: 10, y: 20, w: 70, h: 5 }]; await WFP.DB.put('docs', S.doc); await window.WPPDocNeuOeffnen(S.doc.id); window.__klein(); }); await page.waitForTimeout(700);
    assert.ok(await zoom(page) < 0.5); await page.evaluate(() => { document.querySelector('.feld input').focus({ preventScroll: true }); });
    const T = 'Mara Testfeld wohnt in der Musterstrasse 12', tippen = page.keyboard.type(T, { delay: takt }); await page.waitForTimeout(takt * 3); await page.evaluate(() => window.WPPDokument.marker.markieren(0, [{ x: 10, y: 60, w: 30, h: 2 }])); await tippen; await page.waitForTimeout(1000);
    assert.deepEqual(await page.evaluate(async () => [document.querySelector('.feld input').value, (await WFP.DB.get('docs', window.__wfpdf.S.doc.id)).fields[0].value, !!document.activeElement.closest('.feld')]), [T, T, true], '40 % Zoom, ' + takt + ' ms'); assert.deepEqual(fehler, []); await page.close(); }
});

test('ZZ Langsames Gerät: Markieren gleich nach dem Öffnen angetippt – das Werkzeug bleibt an und der Strich kommt an', { skip: !teil('ZZ'), timeout: 120000 }, async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await appSeite(b, url); await bescheid(page, 2, 'Erfundenes-Erstes');
  // Bilder kommen erst nach 700 ms (belegtes Gerät)
  await page.evaluate(() => { const raf = window.requestAnimationFrame; window.requestAnimationFrame = f => raf(() => setTimeout(() => f(performance.now()), 700)); }); await bescheid(page, 2, 'Erfundenes-Zweites');
  await wz(page, 'markieren'); await page.waitForTimeout(1800); assert.equal(await page.evaluate(() => window.WPPDokument.marker.aktiv), 'markieren', 'Werkzeug bleibt an');
  const z = await zeile(page, 0, 'Zeile 4'); await page.mouse.move(z.x0 + 3, z.y); await page.mouse.down(); await page.mouse.move(z.x1 - 3, z.y, { steps: 6 }); await page.mouse.up(); await page.waitForFunction(() => window.WPPDokument.marker.stand.markiert === 1, null, { timeout: 15000 });
  assert.deepEqual(fehler, []); await page.close();
});

/* ---------- 1.0.33: drei Lücken aus dem Abgleich aller Wünsche (HS-WPP für Klaus, 22.12.2026) ---------- */
const HANDY_TABLET = [[360, 740, 1], [1333, 745, 1.5]]; // 1333 × 745 mit Faktor 1,5 = Klaus' Tablet
// Teilen und Speichern (begin/append/save der Hülle) mitschreiben; nach einem Neuladen neu ansetzen
const horchen = page => page.evaluate(() => { window.__raus = []; const o = navigator.share; Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { const l = []; for (const f of d.files) l.push({ name: f.name, hk: window.__wfpdf.ausgabeHerkunft(f), bytes: new Uint8Array(await f.arrayBuffer()) }); window.__raus.push(l); return o.call(navigator, d); } }); });
async function restSeite(b, url, [w, h, dpr]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: true }), { page, fehler } = await appSeite({ newPage: () => ctx.newPage() }, url, w, h, { touch: true });
  // Was hinausgeht, samt Herkunft; Bytes werden hier mit pdf-lib gelesen
  await horchen(page);
  return { page, fehler, ctx };
}
const gelesen = page => page.evaluate(async () => { const L = PDFLib, aus = []; for (const f of window.__raus[window.__raus.length - 1]) { const p = await L.PDFDocument.load(f.bytes), felder = p.getForm().getFields(); aus.push({ name: f.name, hk: f.hk, felder: felder.map(x => (x instanceof L.PDFSignature ? 'sig' : x instanceof L.PDFTextField ? 'text' : '?') + ':' + x.getName()).sort(), wert: felder.filter(x => x instanceof L.PDFTextField).map(x => x.getText() || '').join('|'), lage: felder.filter(x => x instanceof L.PDFSignature).map(x => { const r = x.acroField.getWidgets()[0].getRectangle(); return [r.x, r.y, r.width, r.height].map(Math.round); }) }); } return aus; });
const letztes = (page, n) => warteBis(page, n => window.__raus.length >= n, n, { frist: 30000 }).then(() => gelesen(page));
const felderDazu = (page, unterschrift = '') => page.evaluate(async unterschrift => { const S = window.__wfpdf.S, id = S.doc.id, f = [{ id: 'n1', label: 'Name', type: 'text', geprueft: true, value: 'Erika Musterfrau', page: 0, x: 10, y: 80, w: 35, h: 3 }, { id: 'u1', label: 'Unterschrift', type: 'unterschrift', geprueft: true, value: unterschrift, page: 0, x: 55, y: 88, w: 35, h: 6 }]; await window.WPPDocAendern(id, d => { d.fields = JSON.parse(JSON.stringify(f)); }); await window.WPPDocNeuOeffnen(id); return id; }, unterschrift);
const zurBibliothek = async page => { await page.click('[data-dok-zurueck]'); await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on')); await page.waitForTimeout(400); };

test('WA „KI ✦“ in der Werkzeugleiste öffnet den Copilot; kein „kommt bald“, kein zweiter ✦ im Kopf', { skip: !teil('WA'), timeout: 120000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const g of HANDY_TABLET) {
    const { page, fehler, ctx } = await restSeite(b, url, g); await bescheid(page, 1); await page.waitForFunction(() => window.WPPCopilot);
    await page.click('#wppWzLeiste [data-gruppe="ki"]'); await page.waitForFunction(() => window.WPPCopilot.zustand.auf, null, { timeout: 10000 }).catch(() => {});
    assert.equal(await page.evaluate(() => window.WPPCopilot.zustand.auf), true, g[0] + ': Copilot ist offen'); await page.waitForSelector('#cp:not([hidden])');
    assert.equal(await page.locator('#wppDokKopf').getByText('✦').count(), 0, g[0] + ': kein ✦ im Kopf'); assert.ok(!/kommt bald|coming soon/i.test(await page.evaluate(() => document.getElementById('toast').textContent + document.querySelector('#wppWzLeiste [data-gruppe="ki"]').outerHTML)), g[0] + ': kein „kommt bald“');
    await page.waitForTimeout(400); await foto(page, 'ki-knopf-' + g[0] + 'x' + g[1], '1.0.33'); assert.deepEqual(fehler, []); await ctx.close();
  }
});

test('WB Leeres Unterschriftsfeld geht bei JEDER ausfüllbaren Ausgabe mit: PDF ausgeben (Ausfüllbar, Leere Vorlage) und der Exporter selbst, den auch Ordner und Copilot benutzen; unterschrieben bleibt es Bild, in der Vorlage leer', { skip: !teil('WB'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await restSeite(b, url, HANDY_TABLET[1]); await bescheid(page, 1, 'Erfundenes-Formular'); await felderDazu(page); let n = 0;
  const ausgeben = async m => { await page.click('[data-dok-pdf]'); await page.click('.dlg [data-m="' + m + '"]'); await page.waitForSelector('.dlg [data-teilen]', { timeout: 30000 }); await page.click('.dlg [data-teilen]'); const [f] = await letztes(page, ++n); await page.click('.dlg [data-x]'); return f; };
  const a = await ausgeben('ausfuellbar'); assert.deepEqual(a.felder, ['sig:Unterschrift', 'text:Name'], 'Ausfüllbar: mit leerem Unterschriftsfeld'); assert.equal(a.wert, 'Erika Musterfrau');
  // an der Stelle: 55 % von links, Unterkante bei 94 % von oben, 35 % × 6 % der Seite
  const seite = await page.evaluate(() => { const p = window.__wfpdf.S.doc.pages[0]; return [p.w, p.h]; }), soll = [0.55 * seite[0], 0.06 * seite[1], 0.35 * seite[0], 0.06 * seite[1]]; a.lage[0].forEach((x, i) => assert.ok(Math.abs(x - soll[i]) <= 2, 'Lage ' + a.lage[0] + ' statt ' + soll.map(Math.round)));
  const v = await ausgeben('vorlage'); assert.deepEqual(v.felder, ['sig:Unterschrift', 'text:Name'], 'Leere Vorlage: mit Unterschriftsfeld'); assert.equal(v.wert, '', 'Vorlage leer');
  const fest = await ausgeben('fest'); assert.deepEqual(fest.felder, [], 'Fest: keine Felder');
  // Unterschrieben: im Ausfüllbaren bleibt die Unterschrift ein Bild, in der Vorlage steht wieder ein leeres Feld
  const png = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 60; c.height = 20; c.getContext('2d').fillRect(5, 9, 50, 3); return c.toDataURL('image/png'); }); await felderDazu(page, png);
  assert.deepEqual((await ausgeben('ausfuellbar')).felder, ['text:Name'], 'unterschrieben: kein leeres Feld darüber'); assert.deepEqual((await ausgeben('vorlage')).felder, ['sig:Unterschrift', 'text:Name']);
  // Der Exporter selbst: Ordner als ZIP/Teilen rufen genau ihn
  await felderDazu(page); const r = await page.evaluate(async () => { const S = window.__wfpdf.S, b = await WFP.Export.exportieren(S.doc, S.bytes, 'ausfuellbar', {}); return [(await PDFLib.PDFDocument.load(b.bytes)).getForm().getFields().length, b.hinweise]; }); assert.equal(r[0], 2, 'an der einen Stelle, durch die jede Ausgabe geht');
  // Klappt es nicht, wird es gesagt statt still Erfolg zu melden
  await page.evaluate(() => { const A = PDFLib.PDFPage.prototype, s = Object.getOwnPropertyDescriptor(PDFLib.PDFDocument.prototype, 'save'); void A; window.__s = s; let k = 0; const l = PDFLib.PDFDocument.load; PDFLib.PDFDocument.load = async function (...x) { const d = await l.apply(this, x), g = d.getForm.bind(d); d.getForm = () => { const f = g(); f.acroForm.addField = () => { k++; throw new Error('erfunden'); }; return f; }; return d; }; window.__zurueck = () => { PDFLib.PDFDocument.load = l; }; });
  const h = await page.evaluate(async () => { const S = window.__wfpdf.S, x = await WFP.Export.exportieren(Object.assign({}, S.doc, { fields: S.doc.fields.filter(f => f.type === 'unterschrift') }), S.bytes, 'ausfuellbar', {}); window.__zurueck(); return x.hinweise; }); assert.ok(h.some(x => /Unterschriftsfeld ließ sich nicht einsetzen/.test(x)), 'Fehler steht im Hinweis: ' + JSON.stringify(h));
  assert.deepEqual(fehler, []);
});

test('WC Teilen im Kopf fragt bei Feldern „Fest · Ausfüllbar“ und schickt genau das; ohne Felder keine Frage; Esc und Tipp daneben brechen ab', { skip: !teil('WC'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const g of HANDY_TABLET) {
    const { page, fehler, ctx } = await restSeite(b, url, g), was = String(g[0]); let n = 0; await bescheid(page, 1, 'Erfunden-ohne-Felder');
    await page.click('[data-dok-teilen]'); await letztes(page, ++n); assert.equal(await page.locator('#wppFormWahl').count(), 0, was + ': ohne Felder keine Frage');
    await bescheid(page, 1, 'Erfundenes-Formular'); const id = await felderDazu(page);
    await page.click('[data-dok-teilen]'); await page.waitForSelector('#wppFormWahl'); const q = await rect(page, '#wppFormWahl'); assert.ok(q.l >= 0 && q.r <= g[0] && q.t >= 0 && q.b <= g[1], was + ': im Bild ' + JSON.stringify(q));
    assert.deepEqual(await page.$$eval('#wppFormWahl [data-form] b', l => l.map(x => x.textContent)), ['Fest', 'Ausfüllbar']); assert.ok((await page.$$eval('#wppFormWahl [data-form]', l => l.map(x => x.getBoundingClientRect().height))).every(x => x >= 44), was + ': Tippfläche'); await foto(page, 'teilen-frage-' + g[0] + 'x' + g[1], '1.0.33');
    await page.keyboard.press('Escape'); assert.equal(await page.locator('#wppFormWahl').count(), 0); await page.click('[data-dok-teilen]'); await page.mouse.click(g[0] / 2, g[1] - 60); assert.equal(await page.locator('#wppFormWahl').count(), 0, was + ': Tipp daneben'); assert.equal(await page.evaluate(() => window.__raus.length), n, was + ': abgebrochen = nichts geteilt');
    await page.click('[data-dok-teilen]'); await page.click('#wppFormWahl [data-form="ausfuellbar"]'); let [f] = await letztes(page, ++n); assert.deepEqual([f.felder, f.wert, f.hk], [['sig:Unterschrift', 'text:Name'], 'Erika Musterfrau', [id]], was + ': ausfüllbar');
    await page.click('[data-dok-teilen]'); await page.click('#wppFormWahl [data-form="fest"]'); [f] = await letztes(page, ++n); assert.deepEqual([f.felder, f.hk], [[], [id]], was + ': fest'); assert.equal(await page.evaluate(() => window.__wfpdfTeilen.dateien[0].m), 'fest');
    // Verdeckter alter Text unter einem geänderten Feld: der Haken steht dabei, „ohne“ nimmt ihn wirklich heraus
    await page.evaluate(async id => { await window.WPPDocAendern(id, d => { d.fields[0].decken = '#ffffff'; d.fields[0].y = 5; d.fields[0].h = 10; d.fields[0].w = 80; }); await window.WPPDocNeuOeffnen(id); }, id);
    if (await page.evaluate(() => !!WFP.verdeckterText(window.__wfpdf.S.doc, 'ausfuellbar'))) {
      await page.click('[data-dok-teilen]'); await page.check('#wppFormWahl [data-ohne]'); await page.click('#wppFormWahl [data-form="ausfuellbar"]'); [f] = await letztes(page, ++n); assert.deepEqual(f.felder, ['sig:Unterschrift', 'text:Name'], was + ': ohne verdeckten Text weiter ausfüllbar');
      const text = await page.evaluate(async () => { const p = await pdfjsLib.getDocument({ data: window.__raus[window.__raus.length - 1][0].bytes.slice() }).promise; return (await (await p.getPage(1)).getTextContent()).items.map(i => i.str).join(' '); }); assert.ok(!/Bescheid|erfunden/i.test(text), was + ': kein verdeckter Text mehr: ' + text.slice(0, 80));
    } else assert.fail(was + ': Probe ohne verdeckten Text');
    assert.deepEqual(fehler, []); await ctx.close();
  }
});

test('WD Teilen in der Bibliothek (Karte und gewählte Karten) fragt bei Feldern; Ausfüllbar trägt echte Felder, Dokumente ohne Felder gehen unverändert mit', { skip: !teil('WD'), timeout: 240000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const g of HANDY_TABLET) {
    const { page, fehler, ctx } = await restSeite(b, url, g), was = String(g[0]); let n = 0; await bescheid(page, 1, 'Erfunden-ohne-Felder'); const ohne = await page.evaluate(() => window.__wfpdf.S.doc.id); await bescheid(page, 1, 'Erfundenes-Formular'); const mit = await felderDazu(page); await zurBibliothek(page);
const sel = id => '#dokGitter .dok[data-id="' + id + '"]', karte = async id => { await page.waitForSelector(sel(id) + ' .dok-pruefung.ok', { state: 'attached' }); /* erst wenn die Prüfung fertig ist: ihre Zeile (34 px) schiebt den Knopf sonst nach dem Öffnen weiter, der Kasten bleibt mit Absicht stehen */ if (!(await page.isVisible(sel(id) + ' [data-teilen]'))) await page.click(sel(id) + ' > .wpp-dok-mehr'); await page.waitForSelector(sel(id) + ' [data-teilen]', { state: 'visible' }); await page.waitForTimeout(200); await page.click(sel(id) + ' [data-teilen]'); };
    await karte(ohne); let [f] = await letztes(page, ++n); assert.equal(await page.locator('#wppFormWahl').count(), 0, was + ': ohne Felder keine Frage'); assert.deepEqual(f.hk, [ohne]);
    await karte(mit); await page.waitForSelector('#wppFormWahl'); const q = await rect(page, '#wppFormWahl'), kn = await rect(page, sel(mit) + ' [data-teilen]') , k0 = kn && kn.w ? kn : await rect(page, sel(mit)); assert.ok(q.l >= 0 && q.r <= g[0] && q.t >= 0 && q.b <= g[1], was + ': im Bild'); assert.ok(q.t <= k0.b + 12 && q.b >= k0.t - 12 && q.l <= k0.r + 12 && q.r >= k0.l - 12, was + ': am Knopf, nicht in der Ecke ' + JSON.stringify([q, k0]));
    await foto(page, 'teilen-frage-bibliothek-' + g[0] + 'x' + g[1], '1.0.33'); await page.click('#wppFormWahl [data-form="ausfuellbar"]'); [f] = await letztes(page, ++n); assert.deepEqual([f.felder, f.wert, f.hk], [['sig:Unterschrift', 'text:Name'], 'Erika Musterfrau', [mit]], was + ': Karte ausfüllbar');
    await karte(mit); await page.click('#wppFormWahl [data-form="fest"]'); [f] = await letztes(page, ++n); assert.deepEqual(f.felder, [], was + ': Karte fest');
    // zwei gewählt
    await page.evaluate(ids => ids.forEach(id => window.__wfpdf.dlg.wahlUmschalten(id)), [mit, ohne]); await page.click('[data-wahl-teilen]'); await page.waitForSelector('#wppFormWahl'); assert.match(await page.textContent('#wppFormWahl'), /ohne Felder gehen unverändert mit/);
    await page.click('#wppFormWahl [data-form="ausfuellbar"]'); const l = await letztes(page, ++n); assert.deepEqual(l.map(x => [x.hk[0], x.felder.length]).sort(), [[mit, 2], [ohne, 0]].sort(), was + ': beide Dateien');
    assert.deepEqual(fehler, []); await ctx.close();
  }
});

/* „Ordner ausgeben“ wirklich durch den Dialog (HS-WPP, 22.12.2026): Bibliothek → Ordnerwahl → „⋯“ → „Ordner ausgeben“ → Fassung → Weg. Gelesen wird, was hinausgeht:
   die geteilten Dateien und die PDFs IN der ZIP, die über begin/append/save der Hülle geht. */
const ausZip = page => page.evaluate(() => { const b = Uint8Array.from(window.__zip.teile.map(atob).join(''), c => c.charCodeAt(0)), v = new DataView(b.buffer), l = []; let p = 0;
  while (v.getUint32(p, true) === 0x04034b50) { if (v.getUint16(p + 8, true) !== 0) throw new Error('ZIP gepackt, erwartet unverändert abgelegt'); const n = v.getUint16(p + 26, true), x = v.getUint16(p + 28, true), g = v.getUint32(p + 18, true), a = p + 30 + n + x; l.push({ name: new TextDecoder().decode(b.subarray(p + 30, p + 30 + n)), bytes: b.slice(a, a + g) }); p = a + g; }
  window.__raus.push(l); return window.__zip.name; });
test('WE „Ordner ausgeben“ durch den Dialog: Ausfüllbar und Leere Vorlage tragen das leere Unterschriftsfeld, beim Teilen und in der ZIP; Fest und Zusammenfügen ohne Felder', { skip: !teil('WE'), timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const g of HANDY_TABLET) {
    const { page, fehler, ctx } = await restSeite(b, url, g), was = String(g[0]); let n = 0; await bescheid(page, 1, 'Erfunden-ohne-Felder'); const ohne = await page.evaluate(() => window.__wfpdf.S.doc.id); await bescheid(page, 1, 'Erfundenes-Formular'); const mit = await felderDazu(page); await zurBibliothek(page);
    await page.evaluate(async ids => { await WFP.DB.put('folders', { id: 'o-we', name: 'Erfundener Ordner' }); for (const id of ids) await window.WPPDocAendern(id, d => { d.folderId = 'o-we'; }); }, [mit, ohne]);
    await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForFunction(() => window.WPPDokument && window.WPPCopilot); await horchen(page);
    await page.evaluate(() => { const F = Capacitor.Plugins.WorkflowFiles; F.begin = async a => { window.__zip = { name: a.name, teile: [] }; return { id: 'x' }; }; F.append = async a => { window.__zip.teile.push(a.data); return {}; }; F.save = async () => { window.__zip.fertig = true; return { saved: true }; }; });
    await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerBlatt .ordner-chip[data-o="o-we"]'); await page.waitForFunction(() => document.getElementById('wppOrdnerWahl').textContent.includes('Erfundener Ordner'));
    const ausgeben = async (m, weg) => {
      await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerMehr'); await page.click('[data-wpp-om="ordnerAusgeben"]'); await page.waitForSelector('.dlg [data-weg="' + weg + '"]'); assert.match(await page.textContent('.dlg'), /Erfundener Ordner.*2 Dokumente/s);
      await page.evaluate(() => { window.__zip = null; }); await page.selectOption('.dlg [data-m]', m); if (m === 'ausfuellbar' && weg === 'zip') await foto(page, 'ordner-ausgeben-' + g[0] + 'x' + g[1], '1.0.33');
      await page.click('.dlg [data-weg="' + weg + '"]'); await page.waitForSelector('.dlg h2:has-text("' + (weg === 'teilen' ? 'Bereit zum Teilen' : 'Gespeichert') + '")', { timeout: 30000 });
      assert.doesNotMatch(await page.textContent('.dlg'), /ließ sich nicht/, was + ': kein Fehler gemeldet');
      if (weg === 'zip') { await page.waitForFunction(() => window.__zip && window.__zip.fertig, null, { timeout: 20000 }); assert.equal(await ausZip(page), 'Erfundener Ordner.zip'); n++; }
      else { await page.click('.dlg [data-teilen]'); }
      const l = await (weg === 'zip' ? gelesen(page) : letztes(page, ++n)); await page.click('.dlg [data-x]'); await page.waitForSelector('.dlg', { state: 'detached' }); return l.sort((x, y) => x.name < y.name ? 1 : -1);
    };
    for (const weg of ['teilen', 'zip']) {
      const a = await ausgeben('ausfuellbar', weg); assert.deepEqual(a.map(f => [f.name, f.felder, f.wert]), [['Erfundenes-Formular (ausfuellbar).pdf', ['sig:Unterschrift', 'text:Name'], 'Erika Musterfrau'], ['Erfunden-ohne-Felder (ausfuellbar).pdf', [], '']], was + ' ' + weg + ': ausfüllbar');
      const v = await ausgeben('vorlage', weg); assert.deepEqual(v.map(f => [f.name, f.felder, f.wert]), [['Erfundenes-Formular (Vorlage).pdf', ['sig:Unterschrift', 'text:Name'], ''], ['Erfunden-ohne-Felder (Vorlage).pdf', [], '']], was + ' ' + weg + ': leere Vorlage');
      if (weg === 'teilen') assert.deepEqual(a.map(f => f.hk), [[mit], [ohne]], was + ': Herkunft je Datei');
      const f = await ausgeben('fest', weg); assert.deepEqual(f.map(x => x.felder), [[], []], was + ' ' + weg + ': fest ohne Felder');
    }
    const e = await ausgeben('ausfuellbar', 'eins'); assert.deepEqual(e.map(x => [x.name, x.felder]), [['Erfundener Ordner.pdf', []]], was + ': ein PDF, Felder fest');
    // Ausgeben ändert das Dokument nicht
    assert.deepEqual(await page.evaluate(async id => (await WFP.DB.get('docs', id)).fields.map(x => [x.type, x.value]), mit), [['text', 'Erika Musterfrau'], ['unterschrift', '']], was + ': Dokument unverändert');
    assert.deepEqual(fehler, []); await ctx.close();
  }
});
