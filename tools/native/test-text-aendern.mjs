// „Text ändern“ (WPP-B4, 22.12.2026): Zeile antippen, schreiben, ✓ – der alte Text ist aus der Datei heraus (nicht abgedeckt), der neue steht an
// derselben Stelle, alles andere ist Bildpunkt für Bildpunkt gleich. Geprüft wird die AUSGEGEBENE Datei, unabhängig von der Eigenprüfung der App:
// neu gezeichnet und gelesen mit pdf.js, dazu jeder Datenstrom der Datei ausgepackt. Prüfdateien (nur Erfundenes): muster-text/erzeugen.py.
// WWW=<Ordner> prüft ein anderes Bündel · TEXT_ALT='{"nurDecken":true}' Gegenprobe-Schalter · NUR_TEIL=A,B · FOTOS=1 → docs/vorschau/1.0.31/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www')), ALT = process.env.TEXT_ALT ? JSON.parse(process.env.TEXT_ALT) : null, FOTOS = process.env.FOTOS ? join(root, 'docs/vorschau/1.0.31') : null;
const teil = (k, name, fn) => test(k + ' ' + name, { skip: !!process.env.NUR_TEIL && !process.env.NUR_TEIL.split(',').includes(k), timeout: 400000 }, fn);
if (FOTOS) await mkdir(FOTOS, { recursive: true });
function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error(); const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close()); return new Promise((r) => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function app(t, breite = 1280, hoehe = 800, o = {}) {
  const url = await server(t), b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close());
  const page = await b.newPage({ viewport: { width: breite, height: hoehe }, hasTouch: !!o.touch, deviceScaleFactor: FOTOS ? 2 : 1 }), fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  await page.addInitScript(({ alt, ocr, lang }) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.31' });
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f } }; if (!sessionStorage.getItem('p')) { sessionStorage.setItem('p', '1'); localStorage.setItem('wpp_ocr_v1', ocr); if (lang) localStorage.setItem('wfpdf_sprache_v1', lang); }
    if (alt) { window.__textAlt = alt; for (const k of Object.keys(alt)) if (k.startsWith('__')) window[k] = true; }
  }, { alt: ALT, ocr: o.ocr || 'aus', lang: o.lang || null });
  await page.goto(url); await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPText && window.WPPDokument && window.WFPTextKern && window.WFPTextBild, null, { timeout: 60000 }); await page.waitForTimeout(300);
  await page.addScriptTag({ content: 'window.PR = ' + PR.toString() + '();' }); return { page, fehler };
}
/* Werkzeug der Probe in der Seite: unabhängig von pro-text-aendern.js. */
function PR() {
  const zeichnen = async (bytes, i, m = 2) => { const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise, p = await pdf.getPage(i + 1), vp = p.getViewport({ scale: m }), c = document.createElement('canvas'); c.width = Math.round(vp.width); c.height = Math.round(vp.height); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: x, viewport: vp }).promise; const tc = await p.getTextContent(); pdf.destroy(); return { d: x.getImageData(0, 0, c.width, c.height).data, b: c.width, h: c.height, items: tc.items.map((t) => { const tr = pdfjsLib.Util.transform(vp.transform, t.transform); return { s: t.str, x: tr[4] / m, y: tr[5] / m, w: t.width, f: t.fontName }; }) }; };
  return {
    zeichnen,
    /* Unterschied zweier Dateien: Rahmen der geänderten Punkte (in Punkt der angezeigten Seite) und Zahl außerhalb von `bereich` */
    async vergleich(a, b, i, bereich) { const A = await zeichnen(a, i), B = await zeichnen(b, i); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, aus = 0; for (let y = 0, o = 0; y < A.h; y++) for (let x = 0; x < A.b; x++, o += 4) { if (Math.abs(A.d[o] - B.d[o]) < 3 && Math.abs(A.d[o + 1] - B.d[o + 1]) < 3 && Math.abs(A.d[o + 2] - B.d[o + 2]) < 3) continue; x0 = Math.min(x0, x / 2); x1 = Math.max(x1, x / 2); y0 = Math.min(y0, y / 2); y1 = Math.max(y1, y / 2); if (bereich && (x / 2 < bereich[0] || x / 2 > bereich[2] || y / 2 < bereich[1] || y / 2 > bereich[3])) aus++; } return { rahmen: x1 < 0 ? null : [x0, y0, x1, y1], aus, groesse: [A.b, A.h, B.b, B.h] }; },
    async text(bytes, i) { return (await zeichnen(bytes, i, 1)).items; },
    /* Alle Datenströme ausgepackt: ein alter Seiteninhalt darf auch als verwaistes Objekt nicht mehr da sein */
    async stroeme(bytes) { const P = PDFLib, dok = await P.PDFDocument.load(bytes, { updateMetadata: false }), aus = []; for (const [, o] of dok.context.enumerateIndirectObjects()) { if (o instanceof P.PDFRawStream && !o.dict.has(P.PDFName.of('Subtype')) && !o.dict.has(P.PDFName.of('Length1'))) { try { aus.push(new TextDecoder('latin1').decode(P.decodePDFRawStream(o).decode())); } catch { /* Bild */ } } else if (o instanceof P.PDFDict) aus.push(o.toString()); } return aus; },
    inhaltsStroeme: async (bytes) => (await window.PR.stroeme(bytes)).filter((x) => /\bBT\b[\s\S]*\bET\b/.test(x)).length,
    datei: async () => new Uint8Array(await WFP.DB.getFile(__wfpdf.S.doc.id)),
  };
}
async function einlesen(page, name) { const b = [...await readFile(join(root, 'tools/native/muster-text', name + '.pdf'))]; return oeffnen(page, b, name); }
async function oeffnen(page, b, name) {
  const id = await page.evaluate(async ({ b, name }) => { const n = await window.__wfpdf.importDateien([new File([new Uint8Array(b)], name + '.pdf', { type: 'application/pdf' })], null, { still: true }); await window.__wfpdf.oeffneDok(n[0].id); window.__vorher = await window.PR.datei(); return n[0].id; }, { b, name });
  await page.waitForFunction((id) => { const e = document.querySelector('.wpp-text-stand'); return e && e.dataset.dok === id && document.querySelectorAll('#seiten > .seite canvas').length; }, id, { timeout: 30000 }); return id;
}
const gelesen = (page, id) => page.waitForFunction((id) => { const e = document.querySelector('.wpp-text-stand'); return e && e.dataset.dok === id && e.dataset.stand === 'gelesen' && document.getElementById('wppOcrZeile').hidden; }, id, { timeout: 120000 });
async function werkzeug(page) { await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]'); await page.click('#wppUnter [data-werkzeug="textaendern"]'); await page.waitForSelector('.wpp-ta-z', { timeout: 15000 }); }
const zeilen = (page) => page.$$eval('.wpp-ta-z', (l) => l.map((x) => x.getAttribute('aria-label').replace(/^[^:]*: /, '')));
async function antippen(page, text, seite = 0) { // echter Tipp auf die Mitte der Zeile
  const sel = `#seiten > .seite[data-i="${seite}"] .wpp-ta-z`; await page.waitForFunction(({ sel, text }) => [...document.querySelectorAll(sel)].some((x) => x.getAttribute('aria-label').endsWith(': ' + text)), { sel, text }, { timeout: 15000 });
  const r = await page.evaluate(({ sel, text }) => { const e = [...document.querySelectorAll(sel)].find((x) => x.getAttribute('aria-label').endsWith(': ' + text)); e.scrollIntoView({ block: 'center' }); const q = e.getBoundingClientRect(); return [q.left + Math.min(q.width / 2, 40), q.top + q.height / 2]; }, { sel, text }); await page.mouse.click(...r); await page.waitForSelector('.wpp-ta-feld');
}
const fertig = (page) => page.waitForFunction(() => !document.querySelector('.wpp-ta-pille') && !document.querySelector('dialog.wpp-ta-frage') && !window.WPPText.laeuft, null, { timeout: 60000 });
async function aendern(page, alt, neu, seite) { await antippen(page, alt, seite); await page.locator('.wpp-ta-feld').fill(neu); await page.click('[data-ta-ok]'); await fertig(page); }
const eng = (t) => t.normalize('NFKC').replace(/\s+/g, '');
/* Ausgegebene Datei prüfen: alter Text weg, neuer an der richtigen Stelle, Rest gleich */
async function pruefeDatei(page, { alt, neu, seite = 0, rest = [], luft = 3, hoch = 16 }) {
  const r = await page.evaluate(async ({ alt, neu, seite, luft, hoch }) => {
    const e = (t) => t.normalize('NFKC').replace(/\s+/g, ''), v = window.__vorher, n = await window.PR.datei(), tv = await window.PR.text(v, seite), tn = await window.PR.text(n, seite); const finde = (l, w) => { const z = l.filter((x) => x.s.trim()); for (let i = 0; i < z.length; i++) { let s = '', j = i; while (j < z.length && s.length < e(w).length) s += e(z[j++].s); if (s.startsWith(e(w)) || e(z[i].s).includes(e(w))) return { x: z[i].x, y: z[i].y }; } return null; };
    const ov = finde(tv, alt), on = neu ? finde(tn, neu) : null, p = ov || on, b = p ? [p.x - 14 - luft, p.y - hoch - luft, 9999, p.y + hoch * 0.45 + luft] : null; return { ganz: tn.map((x) => x.s).join(' '), ov, on, vgl: await window.PR.vergleich(v, n, seite, b), stroeme: [await window.PR.inhaltsStroeme(v), await window.PR.inhaltsStroeme(n)] };
  }, { alt, neu, seite, luft, hoch });
  assert.ok(!eng(r.ganz).includes(eng(alt)), `„${alt}“ ist nicht mehr in der Datei: ${r.ganz}`);
  if (neu) { assert.ok(r.on, `„${neu}“ steht als Text in der Datei: ${r.ganz}`); if (r.ov) { assert.ok(Math.abs(r.on.y - r.ov.y) < 2, `gleiche Grundlinie (${r.ov.y} → ${r.on.y})`); } }
  assert.ok(r.vgl.rahmen, 'die Seite sieht anders aus'); assert.equal(r.vgl.aus, 0, `außerhalb der Zeile ist jeder Bildpunkt gleich (${JSON.stringify(r.vgl)})`); assert.ok(r.stroeme[1] <= r.stroeme[0], `kein alter Seiteninhalt als verwaistes Objekt (${r.stroeme})`);
  for (const t of rest) assert.ok(eng(r.ganz).includes(eng(t)), `„${t}“ ist noch da`); return r;
}

teil('A', 'Bilder verlustfrei: JPEG lesen und wieder packen ändert keinen Bildpunkt; Lizenzen und Prüfsummen der Ersatzschriften', async (t) => {
  const { page, fehler } = await app(t);
  const r = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 333; c.height = 251; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 333, 251); g.addColorStop(0, '#f6e'); g.addColorStop(1, '#0a7'); x.fillStyle = g; x.fillRect(0, 0, 333, 251); x.fillStyle = '#111'; x.font = '30px serif'; x.fillText('Erfunden', 40, 120);
    const punkte = async (b) => { const i = await createImageBitmap(new Blob([b], { type: 'image/jpeg' })); const d = document.createElement('canvas'); d.width = i.width; d.height = i.height; const y = d.getContext('2d'); y.drawImage(i, 0, 0); return y.getImageData(0, 0, i.width, i.height).data; }; const aus = [];
    for (const q of [0.5, 0.92, 1]) { const b = new Uint8Array(await (await new Promise((f) => c.toBlob(f, 'image/jpeg', q))).arrayBuffer()), J = WFPTextBild.jpegBild(b), n = J.fertig(), a = await punkte(b), z = await punkte(n); let ab = 0; for (let i = 0; i < a.length; i++) if (a[i] !== z[i]) ab++; aus.push(ab); } return aus;
  });
  assert.deepEqual(r, [0, 0, 0]); const h = JSON.parse(await readFile(join(root, 'native/schriften/HERKUNFT.json'), 'utf8')); assert.equal(Object.keys(h.dateien).filter((k) => /^(Liberation|Carlito)/.test(k)).length, 16);
  for (const f of ['OFL-Liberation.txt', 'OFL-Carlito.txt']) assert.match(await readFile(join(WWW, 'native/schriften', f), 'utf8'), /SIL OPEN FONT LICENSE/i); assert.deepEqual(fehler, []);
});

teil('B', 'Seiten mit echtem Text: Word-Export, Tabelle, Teilschrift, Farbgrund, gedreht, Kyrillisch – alter Text weg, neuer an der Stelle, Rest gleich', async (t) => {
  const { page, fehler } = await app(t);
  const F = [
    ['word', 'Freundliche Grüße', 'Mit besten Grüßen', ['Hausverwaltung Musterhof', '43,10 Euro'], 'Carlito'], ['word', '41,10 Euro', '39,90 Euro', ['Wasser', '43,10 Euro']], ['word', 'Betreff: Nebenkosten 2026', 'Betreff: Heizkosten 2027', ['Sehr geehrte Frau Testfeld,']],
    ['behoerde', 'Freundliche Grüße', 'Herzliche Grüße, Ihr Žižek', ['Im Auftrag Mara Testfeld']], ['farbe', 'Sommerfest im Musterhof', 'Winterfest im Musterhof', ['Freundliche Grüße vom Festkomitee']], ['farbe', 'Beginn um 14 Uhr, Eintritt frei', 'Beginn um 16 Uhr, Eintritt frei', []],
    ['gedreht', 'Freundliche Grüße aus der Beispielstadt', 'Herzliche Grüße aus Quellendorf', ['Gedrehte Seite mit erfundenem Text']], ['kyrillisch', 'С уважением', 'С наилучшими пожеланиями, Анна', ['Уважаемая госпожа Тестова,']], ['kyrillisch', 'Вымышленная компания', '', ['Уважаемая госпожа Тестова,']],
  ];
  for (const [datei, alt, neu, rest] of F) {
    await einlesen(page, datei); await werkzeug(page); await aendern(page, alt, neu); const r = await pruefeDatei(page, { alt, neu, rest });
    if (FOTOS && (alt === 'Sommerfest im Musterhof' || alt === '41,10 Euro')) await page.screenshot({ path: join(FOTOS, `text-aendern-${datei}-1280x800.png`) });
    assert.equal(await page.evaluate(() => window.WPPText.letzte.art), 'text', datei + ': ohne Notweg'); if (alt === 'Freundliche Grüße' && datei === 'word') assert.match((await page.evaluate(() => window.WPPText.letzte.info.schrift))[0], /^[A-Z]{6}\+Carlito/, 'vorhandene eingebettete Schrift weiterbenutzt');
    if (datei === 'farbe' && neu.startsWith('Winter')) { const f = await page.evaluate(async () => { const z = await window.PR.zeichnen(await window.PR.datei(), 0), n = {}; for (let y = 150 * 2; y < 172 * 2; y++) for (let x = 66 * 2; x < 80 * 2; x++) { const o = (y * z.b + x) * 4; n[z.d[o] > 240 && z.d[o + 1] > 240 ? 'weiss' : z.d[o] < 60 ? 'blau' : 'rand'] = 1 + (n[z.d[o] > 240 && z.d[o + 1] > 240 ? 'weiss' : z.d[o] < 60 ? 'blau' : 'rand'] || 0); } return n; }); assert.ok(f.weiss > 40 && f.blau > 200, 'weiße Schrift auf blauem Kasten wie vorher: ' + JSON.stringify(f)); }
    void r;
  }
  // rechtsbündiges Datum bleibt rechtsbündig
  await einlesen(page, 'behoerde'); await werkzeug(page); await aendern(page, 'Musterstadt, 3. Dezember 2026', 'Musterstadt, 24. Dezember 2026'); const r = await page.evaluate(async () => { const s = (l) => { const x = l.filter((q) => q.y > 90 && q.y < 110 && q.s.trim()); return Math.max(...x.map((q) => q.x + q.w)); }; return [s(await window.PR.text(window.__vorher, 0)), s(await window.PR.text(await window.PR.datei(), 0))]; }); assert.ok(Math.abs(r[0] - r[1]) < 0.6, 'rechter Rand bleibt: ' + r);
  // zu lang für die Tabellenzelle: ehrlich ablehnen, nichts geändert, Eingabe bleibt stehen
  await einlesen(page, 'word'); await werkzeug(page); await antippen(page, '41,10 Euro'); await page.locator('.wpp-ta-feld').fill('neunundneunzig Euro und ein halber Cent dazu'); await page.click('[data-ta-ok]'); await page.waitForFunction(() => /zu lang/.test(document.getElementById('toast').textContent)); assert.equal(await page.inputValue('.wpp-ta-feld'), 'neunundneunzig Euro und ein halber Cent dazu'); assert.ok(await page.evaluate(async () => { const n = await window.PR.datei(); return n.length === window.__vorher.length && n.every((x, i) => x === window.__vorher[i]); }), 'Datei unverändert');
  await page.click('[data-ta-weg]'); assert.deepEqual(fehler, []);
});

teil('C', 'Versteckte Kopien: Vorlesetext, Fettdruck durch Versatz, unsichtbarer Text und ein Formular auf zwei Seiten', async (t) => {
  const { page, fehler } = await app(t);
  const b = await page.evaluate(async () => {
    const P = PDFLib, dok = await P.PDFDocument.create(), f = await dok.embedFont(P.StandardFonts.Helvetica), ctx = dok.context, N = (s) => P.PDFName.of(s); const s1 = dok.addPage([595, 842]), s2 = dok.addPage([595, 842]);
    const form = ctx.register(ctx.stream('BT /F1 12 Tf 60 500 Td (Geheimwort im Kopf) Tj ET 60 490 200 1 re f', { Type: 'XObject', Subtype: 'Form', BBox: [0, 0, 595, 842], Resources: { Font: { F1: f.ref } } }));
    for (const s of [s1, s2]) { s.node.set(N('Resources'), ctx.obj({ Font: { F1: f.ref }, XObject: { Kopf: form } })); }
    s1.node.set(N('Contents'), ctx.register(ctx.stream('/Kopf Do /Span << /ActualText (Altes Wort) >> BDC BT /F1 14 Tf 60 700 Td (Altes Wort) Tj ET EMC BT /F1 14 Tf 60.4 700 Td (Altes Wort) Tj ET BT 3 Tr /F1 14 Tf 60 700 Td (Altes Wort) Tj ET BT 0 Tr /F1 12 Tf 60 650 Td [(Nach) -20 (bar bleibt)] TJ ET BT /F1 12 Tf 60 600 Td [(Linke Spalte) -9000 (Rechte Spalte)] TJ ET'))); s2.node.set(N('Contents'), ctx.register(ctx.stream('/Kopf Do'))); return [...await dok.save()];
  });
  await oeffnen(page, b, 'kopien'); await werkzeug(page); await aendern(page, 'Altes Wort', 'Neues Wort'); await pruefeDatei(page, { alt: 'Altes Wort', neu: 'Neues Wort', rest: ['Nachbar bleibt', 'Geheimwort im Kopf'] });
  await page.evaluate(async () => { window.__v2 = window.__vorher; window.__vorher = await window.PR.datei(); }); await aendern(page, 'Linke Spalte', 'Andere Spalte links'); await pruefeDatei(page, { alt: 'Linke Spalte', neu: 'Andere Spalte links', rest: ['Rechte Spalte'] }); const rx = await page.evaluate(async () => { const f = async (b) => (await window.PR.text(b, 0)).find((x) => /^Rechte/.test(x.s)).x; return [await f(window.__vorher), await f(await window.PR.datei())]; }); assert.ok(Math.abs(rx[0] - rx[1]) < 0.05, 'Text dahinter im selben Befehl bleibt auf seiner Stelle: ' + rx);
  const st = (await page.evaluate(async () => (await window.PR.stroeme(await window.PR.datei())).join('\n'))); assert.ok(!/Altes|416c746573/i.test(st), 'auch Vorlesetext und Rohdaten ohne den alten Wortlaut');
  await aendern(page, 'Geheimwort im Kopf', 'Kopfzeile neu'); const z = await page.evaluate(async () => { const d = await window.PR.datei(); return [await window.PR.text(d, 0), await window.PR.text(d, 1)].map((l) => l.map((x) => x.s).join(' ')); }); assert.match(z[0], /Kopfzeile neu/); assert.doesNotMatch(z[0], /Geheimwort/); assert.match(z[1], /Geheimwort im Kopf/, 'die andere Seite mit demselben Kopf bleibt'); assert.deepEqual(fehler, []);
});

teil('D', 'Prüfkern: nach „Text ändern“ kein Fund „unsichtbarer Text“; Suche findet den neuen Text, nicht den alten', async (t) => {
  const { page, fehler } = await app(t); await einlesen(page, 'behoerde'); await werkzeug(page); await aendern(page, 'Bitte reichen Sie die fehlenden Unterlagen bis zum 15.01.2027 nach.', 'Mit besten Wünschen zum Fest');
  const r = await page.evaluate(async () => { const d = await window.PR.datei(), e = await WFP.Eingang.pruefen('probe.pdf', d, { ocrSeitenMax: 5 }); return JSON.stringify(e); }); assert.doesNotMatch(r, /PDF-VERSTECKTER-TEXT/, r.slice(0, 600)); assert.match(r, /"stand":"sauber"/, r.slice(0, 400));
  const rec = await page.evaluate(async () => (await WFP.DB.get('texte', __wfpdf.S.doc.id)).seiten[0].map((x) => x[0]).join(' ')); assert.match(rec, /Mit besten Wünschen/); assert.doesNotMatch(rec, /fehlenden Unterlagen/); assert.deepEqual(fehler, []);
});

teil('E', 'Bedienung: Tipp auf andere Zeile übernimmt, × und Esc verwerfen, Enter übernimmt, nochmals ändern, Rückgängig, Original zurück, Dokumentwechsel', async (t) => {
  const { page, fehler } = await app(t); const id = await einlesen(page, 'behoerde'); await werkzeug(page); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-zeilen-1280x800.png') });
  const gleich = () => page.evaluate(async () => { const n = await window.PR.datei(); return n.length === window.__vorher.length && n.every((x, i) => x === window.__vorher[i]); }), text = () => page.evaluate(async () => (await window.PR.text(await window.PR.datei(), 0)).map((x) => x.s).join(' '));
  await antippen(page, 'Freundliche Grüße'); assert.ok(await page.evaluate(() => { const b = document.querySelector('.wpp-ta-box').getBoundingClientRect(), z = document.querySelector('.wpp-ta-z.auf').getBoundingClientRect(); return Math.abs(b.left - z.left) < 4 && Math.abs(b.top - z.top) < 4; }), 'schreiben an Ort und Stelle'); await page.locator('.wpp-ta-feld').fill('Verworfen'); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-schreiben-1280x800.png') }); await page.keyboard.press('Escape'); await fertig(page); assert.ok(await gleich(), 'Esc verwirft'); assert.ok(await page.evaluate(() => window.WPPText.an), 'Esc schließt nur die Zeile');
  await antippen(page, 'Freundliche Grüße'); await page.locator('.wpp-ta-feld').fill('Auch verworfen'); await page.click('[data-ta-weg]'); assert.ok(await gleich(), '× verwirft');
  await antippen(page, 'Freundliche Grüße'); await page.locator('.wpp-ta-feld').fill('Viele Grüße'); await antippen(page, 'Im Auftrag Mara Testfeld').catch(() => {}); await page.waitForFunction(() => window.WPPText.schritte === 1, null, { timeout: 20000 }); assert.match(await text(), /Viele Grüße/, 'Tipp auf eine andere Zeile verliert nichts'); await page.waitForFunction(() => document.querySelector('.wpp-ta-feld') && document.querySelector('.wpp-ta-feld').value === 'Im Auftrag Mara Testfeld', null, { timeout: 20000 });
  await page.locator('.wpp-ta-feld').fill('Im Auftrag Lio Beispiel'); await page.keyboard.press('Enter'); await fertig(page); assert.match(await text(), /Lio Beispiel/, 'Enter übernimmt');
  await aendern(page, 'Viele Grüße', 'Schöne Grüße'); assert.match(await text(), /Schöne Grüße/, 'jederzeit nochmals änderbar'); assert.doesNotMatch(await text(), /Viele Grüße/);
  await page.click('#wppTextLeiste [data-ta="rueck"]'); await page.waitForFunction(() => window.WPPText.schritte === 2); await page.waitForTimeout(300); assert.match(await text(), /Viele Grüße/, 'Rückgängig nimmt genau den letzten Schritt zurück'); assert.match(await text(), /Lio Beispiel/);
  await page.click('#wppTextLeiste [data-ta="original"]'); await page.click('dialog [data-nein]'); assert.match(await text(), /Viele Grüße/, 'Abbrechen lässt alles stehen'); await page.click('#wppTextLeiste [data-ta="original"]'); await page.click('dialog [data-ja]'); await page.waitForFunction(() => /Original ist wieder da/.test(document.getElementById('toast').textContent), null, { timeout: 20000 }); assert.ok(await gleich(), 'Original Byte für Byte zurück'); assert.equal(await page.evaluate(async (id) => !!await WFP.DB.get('files', id + '~vorText'), id), false);
  // Rückgängig aus dem Hinweis, Vorschaubild und Seitentext ziehen mit
  await aendern(page, 'Amt für erfundene Angelegenheiten', 'Büro für erfundene Fragen'); const a = await page.evaluate(() => __wfpdf.S.doc.thumb); assert.ok(a); await page.click('#toast button'); await page.waitForFunction(() => window.WPPText.schritte === 0); await page.waitForTimeout(300); assert.ok(await gleich(), 'Rückgängig aus dem Hinweis'); assert.notEqual(await page.evaluate(() => __wfpdf.S.doc.thumb), a, 'Vorschaubild zieht mit');
  // Dokumentwechsel: das andere Dokument bleibt unberührt, das Werkzeug ist aus
  await antippen(page, 'Freundliche Grüße'); await page.locator('.wpp-ta-feld').fill('Falsches Dokument'); await einlesen(page, 'word'); await page.waitForFunction(() => !window.WPPText.an && !document.querySelector('.wpp-ta-pille') && !document.querySelector('.wpp-ta-lage')); assert.ok(await gleich(), 'das zweite Dokument ist unverändert');
  // Löschen nimmt die aufgehobene Fassung mit
  await werkzeug(page); await aendern(page, 'Freundliche Grüße', 'Mit besten Grüßen'); const w = await page.evaluate(async () => { const id = __wfpdf.S.doc.id, da = !!await WFP.DB.get('files', id + '~vorText'); await WFP.DB.del('files', id); await new Promise((r) => setTimeout(r, 300)); return [da, !!await WFP.DB.get('files', id + '~vorText')]; }); assert.deepEqual(w, [true, false], 'Original bleibt aufgehoben und geht beim Löschen mit weg'); assert.deepEqual(fehler, []);
});

teil('F', 'Scan: Schriftpunkte weichen dem Papier (auch im Bild selbst), Linien und Nachbarn bleiben, Schrift und Neigung passen, unsichtbarer alter Text weg', async (t) => {
  const { page, fehler } = await app(t, 1280, 800, { ocr: 'an' });
  /* Dunkle Punkte im BILD der Seite (ohne den neuen Text) in einem Streifen: dort stand der alte Text */
  const imBild = (seite, [x0, y0, x1, y1]) => page.evaluate(async ({ seite, r }) => { const rechne = async (b) => { const dok = await PDFLib.PDFDocument.load(b, { updateMetadata: false }), A = WFPTextKern.seiteLesen(dok, seite), B = WFPTextBild.oeffnen(dok, A.bilder[0].obj), W = A.seite.getWidth(), H = A.seite.getHeight(), px = Math.round(r[0] / W * B.b), py = Math.round(r[1] / H * B.h), w = Math.round((r[2] - r[0]) / W * B.b), h = Math.round((r[3] - r[1]) / H * B.h), d = B.lesen(px, py, w, h); let n = 0; for (let i = 0; i < d.length; i += 3) if (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 < 150) n++; return n; }; return [await rechne(window.__vorher), await rechne(await window.PR.datei())]; }, { seite, r: [x0, y0, x1, y1] });
  let id = await einlesen(page, 'scan'); await gelesen(page, id); await page.evaluate(async () => { window.__vorher = await window.PR.datei(); }); await werkzeug(page); await aendern(page, 'Freundliche Grüße', 'Mit besten Grüßen');
  await pruefeDatei(page, { alt: 'Freundliche Grüße', neu: 'Mit besten Grüßen', rest: ['Im Auftrag Mara Testfeld'], luft: 9 }); let s = await page.evaluate(() => window.WPPText.letzterScan); assert.equal(s.schrift, 'LiberationSans-Regular'); assert.ok(Math.abs(s.groesse - 11) < 0.4, 'Schriftgröße erkannt: ' + s.groesse);
  let n = await imBild(0, [55, 225, 155, 247]); assert.ok(n[0] > 200 && n[1] === 0, 'alte Schrift ist auch im Bild weg, bis zum i-Punkt: ' + n); assert.match(await page.evaluate(async () => (await window.PR.text(await window.PR.datei(), 1)).map((x) => x.s).join(' ')), /Freundliche/, 'Seite 2 bleibt'); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-scan-1280x800.png') });
  // ein Wort in der Mitte: davor und dahinter bleibt der Scan
  await page.evaluate(async () => { window.__vorher = await window.PR.datei(); }); await aendern(page, 'Musterstadt, 3. Dezember 2026', 'Musterstadt, 4. Dezember 2026'); s = await page.evaluate(() => window.WPPText.letzterScan); assert.deepEqual([s.v, s.hi], [1, 2], 'nur das geänderte Wort ersetzt'); const v = await page.evaluate(async () => window.PR.vergleich(window.__vorher, await window.PR.datei(), 0)); assert.ok(v.rahmen[2] - v.rahmen[0] < 32, 'nur dort geändert: ' + v.rahmen);
  // schiefer, farbiger Scan mit Tabellenlinien
  id = await einlesen(page, 'schief'); await gelesen(page, id); await page.evaluate(async () => { window.__vorher = await window.PR.datei(); }); await werkzeug(page); await aendern(page, '120,00 Euro', '135,00 Euro'); await pruefeDatei(page, { alt: '120,00 Euro', neu: '135,00', rest: ['Gartenpflege im Mai', '85,50 Euro'], luft: 9 }); s = await page.evaluate(() => [window.WPPText.letzterScan.schrift, window.WPPText.neigung]); assert.equal(s[0], 'LiberationSerif-Regular'); assert.ok(s[1] > 0.4 && s[1] < 1.1, 'Neigung gemessen: ' + s[1]);
  await page.evaluate(async () => { window.__vorher = await window.PR.datei(); }); await aendern(page, 'Rechnung Nr. 4711 vom Musterbetrieb', 'Angebot Nr. 4712 vom Musterbetrieb'); s = await page.evaluate(() => window.WPPText.letzterScan); assert.equal(s.schrift, 'LiberationSerif-Bold', 'fett erkannt'); assert.ok(s.farbe[2] > 80 && s.farbe[0] < 40, 'Schriftfarbe blau: ' + s.farbe);
  const linie = await page.evaluate(async () => { const f = async (b) => { const z = await window.PR.zeichnen(b, 0); let n = 0; for (let y = 118 * 2; y < 200 * 2; y++) for (let x = 60 * 2; x < 410 * 2; x++) { const o = (y * z.b + x) * 4; if (z.d[o + 1] < 110) n++; } return n; }; return [await f(window.__vorher), await f(await window.PR.datei())]; }); assert.equal(linie[0], linie[1], 'Tabelle mit Linien unverändert');
  await aendern(page, 'Vielen Dank für Ihren Auftrag und freundliche Grüße', 'Besten Dank'); const us = await page.evaluate(async () => { const z = await window.PR.zeichnen(await window.PR.datei(), 0); let n = 0, g = 0; for (let x = 70 * 2; x < 322 * 2; x++) { g++; for (let y = 243 * 2; y < 251 * 2; y++) if (z.d[(y * z.b + x) * 4 + 1] < 130) { n++; break; } } return n / g; }); assert.ok(us > 0.97, 'Unterstreichung bleibt durchgehend: ' + us); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-scan-schief-1280x800.png') }); assert.deepEqual(fehler, []);
});

teil('G', 'Notweg: Bildart nicht einzeln änderbar → fragen; Abbrechen ändert nichts, Ja baut nur diese Seite als Bild neu, durchsuchbar', async (t) => {
  const { page, fehler } = await app(t, 1280, 800, { ocr: 'an' }); const id = await einlesen(page, 'cmyk'); await gelesen(page, id); await page.evaluate(async () => { window.__vorher = await window.PR.datei(); }); await werkzeug(page); await antippen(page, 'Freundliche Grüße'); await page.locator('.wpp-ta-feld').fill('Mit besten Grüßen'); await page.click('[data-ta-ok]'); await page.waitForSelector('dialog.wpp-ta-frage'); const f = await page.textContent('dialog.wpp-ta-frage'); assert.match(f, /unschärfer/); assert.match(f, /Datei wird größer/); assert.match(f, /Original bleibt/); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-notweg-1280x800.png') });
  await page.click('dialog [data-nein]'); assert.ok(await page.evaluate(async () => { const n = await window.PR.datei(); return n.length === window.__vorher.length; }), 'Abbrechen: nichts geändert'); assert.equal(await page.inputValue('.wpp-ta-feld'), 'Mit besten Grüßen', 'Eingabe bleibt stehen');
  await page.click('[data-ta-ok]'); await page.click('dialog [data-ja]'); await fertig(page); const z = await page.evaluate(async () => (await window.PR.text(await window.PR.datei(), 0)).map((x) => x.s).join(' ')); assert.match(eng(z), /MitbestenGrüßen/); assert.doesNotMatch(eng(z), /Freundliche/); assert.match(eng(z), /ImAuftragMaraTestfeld/, 'Seite bleibt durchsuchbar'); assert.equal(await page.evaluate(() => window.WPPText.letzte.art), 'bild');
  const st = await page.evaluate(async () => { const n = await PDFLib.PDFDocument.load(await window.PR.datei()); let b = 0; for (const [, o] of n.context.enumerateIndirectObjects()) if (o instanceof PDFLib.PDFRawStream && String(o.dict.get(PDFLib.PDFName.of('Subtype'))) === '/Image') b++; return b; }); assert.equal(st, 1, 'das alte Seitenbild ist aus der Datei heraus'); assert.deepEqual(fehler, []);
});

teil('H', 'Zustand der Texterkennung im Titel: schon enthalten · noch nicht gelesen (Knopf) · wird gelesen · erkannt ✓ (alle n Seiten); vier Sprachen, 360 px', async (t) => {
  const { page, fehler } = await app(t, 360, 740, { touch: true }); await einlesen(page, 'word'); assert.equal(await page.textContent('.wpp-text-stand'), 'Text schon enthalten'); const id = await einlesen(page, 'scan'); const s = page.locator('.wpp-text-stand'); assert.equal(await s.textContent(), 'Noch nicht gelesen – jetzt lesen'); assert.equal(await s.evaluate((e) => e.tagName), 'BUTTON'); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'ocr-zustand-offen-360x740.png') });
  const passt = () => page.evaluate(() => { const r = document.querySelector('.wpp-text-stand').getBoundingClientRect(), n = document.querySelector('[data-dok-zustand]').getBoundingClientRect(); return r.left >= 0 && (n.width === 0 || r.right <= n.left + 1) && r.bottom <= document.getElementById('wppDokKopf').getBoundingClientRect().bottom; }); assert.ok(await passt(), 'nicht abgeschnitten, nichts überdeckt');
  const lauf = page.waitForFunction(() => { const z = document.getElementById('wppOcrZeile'); return z && !z.hidden && /^Text wird gelesen, Seite \d von 2/.test(z.textContent); }, null, { timeout: 60000 }); await s.click(); await lauf; await gelesen(page, id); assert.equal(await page.textContent('.wpp-text-stand'), 'Text erkannt ✓ (alle 2 Seiten)'); assert.ok(await passt()); assert.equal(await page.evaluate(() => window.WPPOcr.an()), true, 'der Tipp schaltet die Texterkennung ein'); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'ocr-zustand-erkannt-360x740.png') });
  const r = await page.evaluate(() => { const f = window.WPPOcr.textStand, g = { zeichen: 200, erkannt: true }, e = { zeichen: 300, erkannt: false }, o = { zeichen: 0, erkannt: false }, l = { zeichen: 0, erkannt: true }; const de = [f([e, e]), f([g]), f([g, e]), f([g, o, o]), f([l])].map((x) => x.art + ':' + x.text), sp = {}; for (const k of ['en', 'ru', 'ar']) { document.documentElement.lang = k; sp[k] = [f([e]), f([o]), f([g, g])].map((x) => x.text); } document.documentElement.lang = 'de'; return { de, sp }; });
  assert.deepEqual(r.de, ['enthalten:Text schon enthalten', 'gelesen:Text erkannt ✓', 'gelesen:Text erkannt ✓ (1 gelesen, Rest enthalten)', 'offen:2 von 3 nicht gelesen – jetzt lesen', 'leer:Kein Text gefunden']); for (const k of ['en', 'ru', 'ar']) assert.equal(new Set([...r.sp[k], ...r.de]).size, 8, k + ' übersetzt'); assert.deepEqual(fehler, []);
});

teil('I', 'Handy 360 px: Eingabe groß genug, ganz im Bild, richtige Zeile bei winziger Schrift; Werkzeug aus lässt nichts stehen', async (t) => {
  const { page, fehler } = await app(t, 360, 740, { touch: true }); await einlesen(page, 'word'); await werkzeug(page); await page.waitForFunction(() => document.querySelectorAll('.wpp-ta-z').length > 10); const alle = await zeilen(page); assert.ok(alle.includes('Wasser') && alle.includes('41,10 Euro'), 'Tabellenzellen einzeln: ' + alle.join(' | '));
  for (const z of ['Position', 'Wasser', 'Heizung', 'Freundliche Grüße']) { await antippen(page, z); assert.equal(await page.inputValue('.wpp-ta-feld'), z, 'getroffene Zeile'); await page.click('[data-ta-weg]'); }
  await antippen(page, 'Freundliche Grüße'); const m = await page.evaluate(() => { const f = document.querySelector('.wpp-ta-feld'), r = f.getBoundingClientRect(), p = document.querySelector('.wpp-ta-pille').getBoundingClientRect(), k = [...document.querySelectorAll('.wpp-ta-pille button')].map((b) => b.getBoundingClientRect()); return { schrift: parseFloat(getComputedStyle(f).fontSize), im: p.left >= 0 && p.right <= innerWidth && p.bottom <= innerHeight, k: Math.min(...k.map((x) => Math.min(x.width, x.height))), quer: document.documentElement.scrollWidth <= innerWidth }; }); assert.ok(m.schrift >= 16 && m.im && m.k >= 24 && m.quer, JSON.stringify(m));
  await page.locator('.wpp-ta-feld').fill('Mit besten Grüßen'); assert.equal(await page.textContent('.wpp-ta-spiegel'), 'Mit besten Grüßen', 'auf der Seite gleich zu sehen'); if (FOTOS) await page.screenshot({ path: join(FOTOS, 'text-aendern-schreiben-360x740.png') }); await page.click('[data-ta-ok]'); await fertig(page); await pruefeDatei(page, { alt: 'Freundliche Grüße', neu: 'Mit besten Grüßen' });
  const u = await page.evaluate(() => { const l = document.getElementById('wppTextLeiste').getBoundingClientRect(), t = document.getElementById('toast').getBoundingClientRect(); return { im: l.left >= 0 && l.right <= innerWidth && l.bottom <= innerHeight, frei: t.bottom <= l.top + 1 }; }); assert.ok(u.im && u.frei, 'Hinweis liegt nicht auf der Leiste: ' + JSON.stringify(u)); await page.click('[data-ta="fertig"]'); assert.equal(await page.locator('.wpp-ta-lage, .wpp-ta-leiste, .wpp-ta-pille').count(), 0); assert.deepEqual(fehler, []);
});
