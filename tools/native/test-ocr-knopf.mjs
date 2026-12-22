// Knopf „OCR“ (HS5 für Klaus, 21.12.2026; Vorbild Familienbüro Pro 0.1.13) und Hybrid „Schnell → Genau“ (Familienakte 2.28.130).
// Teil A ohne Browser (Bündel, Reihenfolge, Anker im Kern), Teile B–F im echten Bündel mit ECHTEM Tesseract und PaddleOCR an
// erfundenen Scans (Bilder ohne Textebene, nur erfundene Wörter). Gegenprobe: tools/native/gegenprobe-ocr-knopf.mjs.
// WWW=<Ordner> prüft ein anderes Bündel (die Gegenprobe legt sabotierte Kopien an). FOTOS=1 legt die Fotos in docs/vorschau/1.0.29/ ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www'));

test('A Bündel: native-ocr.js nach dem Lesekern-Anschluss, vor app.js; Anker im Kern; Fassung', async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const an = html.indexOf('native/native-lesekern.js'), ocr = html.indexOf('native/native-ocr.js'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(an > 0 && ocr > an && app > ocr, 'Reihenfolge: Lesekern-Anschluss, Knopf OCR, app.js');
  assert.match(await readFile(join(WWW, 'native/native-lesekern.js'), 'utf8'), /WFPLesekern\.erzwungen/, 'Anschluss lässt den Leser je Seite bestimmen');
  // Die Hülle erkennt die Arbeitskraft des Kerns an ocrWorkerHolen und die gelesene Datei an __wfpdfScanText
  const kern = await readFile(join(root, 'upstream/workflow-pdf/assets/app.js'), 'utf8');
  assert.match(kern, /async function ocrWorkerHolen\(\)/); assert.match(kern, /w = await ocrWorkerHolen\(\)/); assert.match(kern, /window\.__wfpdfScanText = \{ id: d\.id/);
  assert.match(kern, /window\.__wfpdf = \{[^\n]*\bS\b[^\n]*oeffneDok/, 'Kern stellt S und oeffneDok bereit');
  const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, '1.0.30');
  assert.match(await readFile(join(root, 'android/app/build.gradle'), 'utf8'), /versionCode 31\b[\s\S]*versionName "1\.0\.30"/);
});

function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error();
    const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close());
  return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function browser(t) { const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close()); return b; }
async function appSeite(browser, url, breite = 1280, hoehe = 800, vorher) {
  const page = await browser.newPage({ viewport: { width: breite, height: hoehe } }); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript((vorher) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.29' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
    if (vorher) { try { for (const [k, v] of Object.entries(vorher)) localStorage.setItem(k, v); } catch (_) {} }
  }, vorher || null);
  await page.goto(url);
  await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WFPLesekern && window.WFPPaddleLeser, null, { timeout: 60000 });
  await page.waitForTimeout(300);
  return { page, fehler };
}
/* Erfundener Scan: jede Seite ein JPEG ohne Textebene. art: 'gut' | 'unsicher' (blass, unscharf, verrauscht) | 'leer gelesen' (noch blasser) | 'leer'. */
async function scanEinlesen(page, name, arten) {
  return page.evaluate(async ({ name, arten }) => {
    const { PDFDocument } = PDFLib; const pdf = await PDFDocument.create();
    const W = ['Grundsteuer', 'Kassenzeichen', 'Musterstadt', 'Widerspruch', 'Quartal', 'Bearbeiter', 'Rueckfragen', 'Bescheid'];
    const art = { gut: [0, 1, 0, 30], unsicher: [1.2, 0.5, 40, 22], 'leer gelesen': [1.6, 0.35, 60, 20] };
    for (let s = 0; s < arten.length; s++) {
      const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      const a = art[arten[s]];
      if (a) {
        const [blur, kontrast, rausch, gr] = a, g = Math.round(255 - 255 * kontrast);
        x.filter = 'blur(' + blur + 'px)'; x.fillStyle = `rgb(${g},${g},${g})`; x.font = gr + 'px serif';
        for (let i = 0; i < (arten[s] === 'gut' ? 14 : 30); i++) x.fillText('Seite ' + (s + 1) + ' Zeile ' + (i + 1) + ' ' + W[i % 8] + ' erfunden ' + (1000 + i * 37) + ' ' + W[(i + 3) % 8], 100, 140 + i * (arten[s] === 'gut' ? 90 : 52));
        x.filter = 'none';
        if (rausch) { const d = x.getImageData(0, 0, c.width, c.height); let z = 7 + s; for (let i = 0; i < d.data.length; i += 4) { z = (z * 1103515245 + 12345) >>> 0; const n = ((z >>> 16) % (2 * rausch + 1)) - rausch; for (let k = 0; k < 3; k++) d.data[i + k] = Math.max(0, Math.min(255, d.data[i + k] + n)); } x.putImageData(d, 0, 0); }
      }
      const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.9)); const im = await pdf.embedJpg(jpg);
      const p = pdf.addPage([595, 842]); p.drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    }
    const bytes = await pdf.save();
    window.__probeVorher = bytes.slice();
    await window.__wfpdf.importDateien([new File([bytes], name + '.pdf', { type: 'application/pdf' })], null, {});
    return bytes.length;
  }, { name, arten });
}
/* Lauf des Kerns vorbei: n Seiten gelesen und die Zeile wieder zu; danach höchstens 15 s auf die Textschicht. */
async function laufFertig(page, n, frist = 300000) {
  await page.waitForFunction((n) => window.WPPOcr.stand.seiten.length >= n && document.getElementById('wppOcrZeile') && document.getElementById('wppOcrZeile').hidden, n, { timeout: frist });
  await page.waitForFunction(() => window.WPPOcr.stand.schichten.length >= 1, null, { timeout: 15000 }).catch(() => {});
  return page.evaluate(() => window.WPPOcr.stand.schichten.length);
}
const offen = page => page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on') && window.__wfpdf.S.doc, null, { timeout: 30000 });
/* Text der Textebene je Seite in der GESPEICHERTEN Datei */
const textebene = page => page.evaluate(async () => {
  const id = window.__wfpdf.S.doc.id, b = await WFP.DB.getFile(id); const pdf = await pdfjsLib.getDocument({ data: b.slice(0) }).promise; const out = [];
  for (let n = 1; n <= pdf.numPages; n++) { const tc = await (await pdf.getPage(n)).getTextContent(); out.push(tc.items.map(i => i.str).join(' ').replace(/\s+/g, ' ').trim()); }
  pdf.destroy(); return out;
});
async function foto(page, name) {
  if (!process.env.FOTOS) return;
  const ziel = join(root, 'docs/vorschau/1.0.29'); await mkdir(ziel, { recursive: true });
  await page.screenshot({ path: join(ziel, name + '.png') });
}

test('B Knopf als Kachel der Kopfleiste (neue Bibliothek 21.12.2026): Zeichen + „OCR“, Lampe grün = an / rot = aus, ab Werk an, gemerkt', { timeout: 120000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  const m = await page.evaluate(() => {
    const k = document.getElementById('wppOcrKnopf'), l = k && k.querySelector('.wpp-ocr-lampe'); if (!k) return null;
    const r = k.getBoundingClientRect(), lr = l.getBoundingClientRect(), cs = getComputedStyle(k), wort = k.querySelector('.wpp-ocr-wort');
    // Neue Bibliothek: der Knopf ist eine Kachel der Kopfleiste, Rahmen wie die Nachbarkachel „Scannen“.
    const nachbar = getComputedStyle(document.querySelector('#wppLeiste [data-wpp-k="scan"]'));
    return { rahmen: cs.borderTopColor, nachbarRahmen: nachbar.borderTopColor, lampeB: lr.width, schein: getComputedStyle(l).boxShadow, h: r.height, radius: parseFloat(cs.borderTopLeftRadius), schrift: getComputedStyle(wort).fontSize, gewicht: getComputedStyle(wort).fontWeight, text: k.textContent.trim(),
      lampeIn: lr.left >= r.left && lr.right <= r.right && lr.top >= r.top && lr.bottom <= r.bottom, lampe: getComputedStyle(l).getPropertyValue('--farbe').trim(), gedrueckt: k.getAttribute('aria-pressed'),
      vorn: !!document.querySelector('#wppLeiste [data-wpp-k="ocr"] #wppOcr'), zeichen: !!k.querySelector('svg.wpp-ocr-zeichen'), label: k.getAttribute('aria-label'), titel: k.title.split(' – ')[0] };
  });
  // Vorher: runde Pille 28 px, 13 px. Klaus' Entwurf 21.12.2026: Kachel wie ihre Nachbarn (Tippfläche 44 px, Zeichen + Wort 11 px, 600).
  assert.ok(m, 'Knopf da'); assert.equal(m.h, 44, 'Kachel 44 px'); assert.equal(m.radius, 10, 'Ecken wie die Nachbarkacheln'); assert.equal(m.schrift, '11px'); assert.equal(m.gewicht, '600');
  assert.equal(m.text, 'OCR', 'nur das Wort „OCR“'); assert.ok(m.lampeIn, 'Lampe ganz im Knopf'); assert.ok(m.vorn && m.zeichen, 'als Kachel mit Zeichen in der Kopfleiste');
  assert.equal(m.rahmen, m.nachbarRahmen, 'an: Rahmen neutral wie die Nachbarknöpfe (' + m.rahmen + ')');
  assert.ok(m.lampeB >= 10 && m.lampeB <= 12, 'Lampe 10–12 px (' + m.lampeB + ')');
  assert.match(m.schein, /0px 0px 8px 3px/, 'Lampe mit deutlichem Neon-Schein (8 px)');
  assert.equal(m.gedrueckt, 'true', 'ab Werk an'); assert.equal(m.lampe, '#3f9b5a', 'Lampe grün'); assert.equal(m.label, 'Texterkennung ausschalten', 'Name sagt, was der Druck tut'); assert.equal(m.titel, 'Texterkennung ausschalten', 'Hinweis beginnt mit der Handlung');
  await page.click('#wppOcrKnopf');
  const aus = await page.evaluate(() => { const k = document.getElementById('wppOcrKnopf'); return { g: k.getAttribute('aria-pressed'), l: getComputedStyle(k.querySelector('.wpp-ocr-lampe')).getPropertyValue('--farbe').trim(), s: localStorage.getItem('wpp_ocr_v1'), label: k.getAttribute('aria-label'), titel: k.title.split(' – ')[0], text: k.textContent.trim() }; });
  // Regel „Auf dem Knopf steht, was passiert“: Name und Hinweis nennen die Handlung je Zustand, den Zustand trägt nur die Lampe.
  assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('wppOcrKnopf')).borderTopColor), m.rahmen, 'aus: Rahmen unverändert – nur die Lampe wechselt');
  assert.deepEqual(aus, { g: 'false', l: '#c62828', s: 'aus', label: 'Texterkennung einschalten', titel: 'Texterkennung einschalten', text: 'OCR' }, 'Tipp: aus, Lampe rot, gemerkt, Name nennt jetzt „einschalten“, Emblem weiter nur „OCR“');
  await page.reload(); await page.waitForFunction(() => document.getElementById('wppOcrKnopf'));
  assert.equal(await page.getAttribute('#wppOcrKnopf', 'aria-pressed'), 'false', 'nach dem Neuladen weiter aus');
  assert.deepEqual(fehler, []);
});

test('C An: erfundener 4-Seiten-Scan bekommt beim Öffnen eine unsichtbare Textschicht (4/4), Bild unverändert, Zeile mit Punkten', { timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await scanEinlesen(page, 'Erfundener-Scan-vier-Seiten', ['gut', 'gut', 'gut', 'gut']);
  await offen(page);
  // Fortschritt: eine benannte Zeile mit drei Punkten
  await page.waitForFunction(() => { const z = document.getElementById('wppOcrZeile'); return z && !z.hidden && /Texterkennung · Seite \d von 4/.test(z.textContent) && z.querySelectorAll('.wpp-ocr-punkte i').length === 3; }, null, { timeout: 60000 });
  await foto(page, 'ocr-lauf-1280x800');
  assert.equal(await laufFertig(page, 4, 150000), 1, 'Textschicht eingefügt');
  const text = await textebene(page);
  assert.equal(text.length, 4);
  text.forEach((s, i) => assert.ok(new RegExp('Seite ' + (i + 1) + ' Zeile 1 Grundsteuer erfunden').test(s) && /Musterstadt/.test(s), 'Seite ' + (i + 1) + ' hat jetzt Text: ' + s.slice(0, 80)));
  const r = await page.evaluate(async () => {
    const S = window.__wfpdf.S, id = S.doc.id, neu = await WFP.DB.getFile(id), rec = await WFP.DB.get('texte', id), d = await WFP.DB.get('docs', id);
    // Bild unverändert: Seite 1 alt und neu gleich gezeichnet
    const bild = async (bytes) => { const pdf = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise, p = await pdf.getPage(1), vp = p.getViewport({ scale: 0.6 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const px = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; pdf.destroy(); return px; };
    const a = await bild(window.__probeVorher), b = await bild(neu); let diff = 0; for (let i = 0; i < a.length; i++) diff = Math.max(diff, Math.abs(a[i] - b[i]));
    return { diff, gleich: a.length === b.length, seitentext: !!(rec && rec.ocr && rec.ocr.erkannt.length === 4), sbytes: S.bytes.length === neu.length, vermerk: d.wppOcr && d.wppOcr.seiten, pruefung: d.pruefung && d.pruefung.stand, stand: JSON.parse(JSON.stringify(window.WPPOcr.stand)) };
  });
  assert.ok(r.gleich && r.diff <= 2, 'Bild Pixel für Pixel gleich (Abweichung ' + r.diff + ')');
  assert.ok(r.seitentext, 'Seitentext der Suche bleibt (putFile warf ihn weg, Hülle setzt ihn wieder ein)');
  assert.ok(r.sbytes, 'offenes Dokument trägt die neue Datei (Teilen/Ausgabe sofort durchsuchbar)');
  assert.deepEqual(r.vermerk, [0, 1, 2, 3]);
  assert.ok(r.stand.seiten.length === 4 && r.stand.seiten.every(s => s.leser === 'tesseract' && !s.schlecht), 'gute Seiten liest nur „Schnell“');
  // Prüfung auf versteckte Anweisungen hält die Textschicht nicht für versteckten Text
  let pruefung = null;
  for (let i = 0; i < 240 && !pruefung; i++) { pruefung = await page.evaluate(async () => { const d = await WFP.DB.get('docs', window.__wfpdf.S.doc.id); return d.pruefung && d.pruefung.stand !== 'laeuft' ? d.pruefung.stand : null; }); if (!pruefung) await page.waitForTimeout(500); }
  assert.equal(pruefung, 'sauber', 'Prüfbericht sauber');
  await page.waitForFunction(() => document.getElementById('wppOcrZeile').hidden, null, { timeout: 30000 });
  // Nächstes Öffnen: die Datei hat Text – nichts wird neu gelesen
  const vorher = await page.evaluate(() => window.WPPOcr.stand.seiten.length);
  await page.evaluate(async () => { const id = window.__wfpdf.S.doc.id; await WFP.DB.del('texte', id); await window.__wfpdf.oeffneDok(id); });
  await page.waitForTimeout(2500);
  assert.equal(await page.evaluate(() => window.WPPOcr.stand.seiten.length), vorher, 'wieder geöffnet (auch ohne gemerkten Seitentext): keine Seite neu gelesen');
  assert.deepEqual(fehler, []);
});

test('D Aus: nichts wird gelesen · Tipp auf An liest das offene Dokument nachträglich', { timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url, 1280, 800, { wpp_ocr_v1: 'aus' });
  await scanEinlesen(page, 'Erfundener-Scan-aus', ['gut', 'gut']);
  await offen(page); await page.waitForTimeout(3000);
  const aus = await page.evaluate(async () => { const id = window.__wfpdf.S.doc.id, rec = await WFP.DB.get('texte', id); return { abgewiesen: window.WPPOcr.stand.abgewiesen, gelesen: window.WPPOcr.stand.seiten.length, erkannt: (rec && rec.ocr && rec.ocr.erkannt || []).length, scan: window.__wfpdfScanText || null }; });
  assert.ok(aus.abgewiesen >= 1, 'Arbeitskraft des Kerns abgewiesen');
  assert.equal(aus.gelesen, 0, 'keine Seite gelesen'); assert.equal(aus.erkannt, 0, 'nichts als erkannt gemerkt'); assert.equal(aus.scan, null);
  assert.deepEqual(await textebene(page), ['', ''], 'Datei ohne Text');
  const verlauf = await page.evaluate(() => history.length);
  await page.click('#wppOcrKnopf');
  assert.equal(await page.getAttribute('#wppOcrKnopf', 'aria-pressed'), 'true', 'sofort an');
  await page.waitForFunction(() => window.WPPOcr.stand.seiten.length >= 1, null, { timeout: 20000 }).catch(() => {});
  assert.equal(await laufFertig(page, 2, 150000), 1, 'nachträglich gelesen und Textschicht eingefügt');
  const text = await textebene(page);
  assert.ok(text.every((s, i) => new RegExp('Seite ' + (i + 1) + ' Zeile').test(s)), 'nachträglich 2/2 Seiten mit Text');
  assert.equal(await page.evaluate(() => history.length), verlauf, 'kein zusätzlicher Eintrag im Verlauf (Zurück bleibt eins)');
  assert.ok(await page.evaluate(() => document.getElementById('sc-ed').classList.contains('on')), 'Editor bleibt offen');
  assert.deepEqual(fehler, []);
});

test('E Hybrid: gute Seite „Schnell“, schlecht gelesene Seite einmal „Genau“, nach 2 schlechten gleich „Genau“', { timeout: 400000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await scanEinlesen(page, 'Erfundener-Scan-gemischt', ['gut', 'unsicher', 'leer gelesen', 'unsicher', 'leer']);
  await offen(page);
  assert.equal(await laufFertig(page, 5), 1, 'Textschicht eingefügt');
  const st = await page.evaluate(() => JSON.parse(JSON.stringify({ s: window.WPPOcr.stand, lk: window.WFPLesekern.stand })));
  const s = st.s.seiten;
  assert.equal(s.length, 5, 'fünf Seiten gelesen');
  assert.ok(s[0].leser === 'tesseract' && !s[0].schlecht && !s[0].nachgelesen, 'Seite 1 gut: nur „Schnell“');
  // Seiten 2 und 3 sind schlecht gescannt: die eine liest „Schnell“ mit vielen unsicheren Wörtern, die andere gar nicht
  // (gemessen: welche welche ist, hängt am Zeichnen der Seite) – beide Gründe müssen vorkommen, beide einmal „Genau“.
  assert.deepEqual([s[1].schlecht, s[2].schlecht].sort(), ['leer gelesen', 'unsicher'], 'Seite 2/3 schlecht gelesen: unsicher und leer gelesen');
  assert.ok(s[1].nachgelesen && s[1].leser === 'paddle' && s[2].nachgelesen && s[2].leser === 'paddle', 'Seite 2 und 3 einmal „Genau“ nachgelesen');
  assert.ok(s[3].direkt && s[3].leser === 'paddle' && !s[3].nachgelesen, 'Seite 4 nach 2 schlechten in Folge gleich „Genau“');
  assert.ok(s[4].direkt && s[4].leser === 'paddle', 'Seite 5 weiter „Genau“ (erst die 4. Seite in Folge probiert wieder „Schnell“)');
  assert.ok((st.lk.paddle || 0) >= 4, 'PaddleOCR hat wirklich gelesen (' + st.lk.paddle + ')');
  // Regel der Folge (rein): nach 2 schlechten „Genau“, jede 4. Seite wieder „Schnell“
  const regel = await page.evaluate(() => [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [3, 0]].map(([a, b]) => window.WPPOcr.direktGenau(a, b)));
  assert.deepEqual(regel, [false, false, true, true, true, false, true]);
  // Leere Seite kostet kein „Genau“ (Seite 5 war direkt; daher rein geprüft)
  const leer = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 1240, 1754); return window.WPPOcr.schlecht({ woerter: [], unsicher: [] }, window.WPPOcr.tinteAnteil(c)); });
  assert.equal(leer, false, 'leere Seite gilt nicht als schlecht gelesen');
  const text = await textebene(page);
  // gemessen: Seite 3 ist so schlecht, dass auch „Genau“ kaum Wörter findet – Seiten 2 und 4 (Genau) tragen Text
  assert.ok(/Grundsteuer/.test(text[0]) && text[1].length > 40 && text[3].length > 40, 'Textschicht auch auf schlecht gescannten Seiten (Genau)');
  assert.deepEqual(fehler, []);
});

test('F Lage: als Kachel in der Kopfleiste (neue Bibliothek 21.12.2026), 1280 px mit Wort, 360 px eine der drei Kacheln, nichts verdeckt', { timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    const { page, fehler } = await appSeite(b, url, w, h);
    await page.waitForTimeout(800);
    const lage = () => page.evaluate(() => {
      const k = document.getElementById('wppOcrKnopf').getBoundingClientRect(), kopf = document.querySelector('header.kopf').getBoundingClientRect();
      // Seit der neuen Dokumentansicht (1.0.30) ist der Kopf #wppDokKopf die erste Zeile des Editors; die Leiste des Kerns steht hinter „Mehr“.
      const erstes = document.querySelector('#sc-ed.on #wppDokKopf, #sc-ed.on .ed-leiste, #sc-ed.on > *:not([hidden]), #sc-bib.on #wppOrdnerZeile');
      const e = erstes ? erstes.getBoundingClientRect() : null;
      const sichtbar = [...document.querySelectorAll('#wppLeiste > [data-wpp-k]')].filter(x => !x.hidden).map(x => x.dataset.wppK);
      return { k: { l: k.left, r: k.right, t: k.top, b: k.bottom }, kopfOben: kopf.top, kopfUnten: kopf.bottom, erstesOben: e ? e.top : null, breite: innerWidth, quer: document.documentElement.scrollWidth > innerWidth,
        inKachel: !!document.querySelector('#wppLeiste [data-wpp-k="ocr"] #wppOcr'), sichtbar, wort: document.querySelector('#wppOcrKnopf .wpp-ocr-wort').getBoundingClientRect().width };
    });
    let m = await lage();
    assert.ok(m.inKachel && m.k.t >= m.kopfOben && m.k.b <= m.kopfUnten, w + ': als Kachel in der Kopfleiste');
    assert.ok(m.k.r <= m.breite && m.k.l >= 0, w + ': ganz zu sehen');
    assert.ok(m.erstesOben >= m.k.b, w + ': verdeckt nicht die erste Zeile der Bibliothek');
    if (w === 1280) assert.ok(m.wort > 0, '1280: Wort „OCR“ unter dem Zeichen');
    else assert.ok(m.sichtbar.length === 3 && m.sichtbar.includes('ocr') && m.wort === 0, '360: eine der drei Kacheln, ohne Wort: ' + JSON.stringify(m.sichtbar));
    assert.ok(!m.quer, w + ': kein seitliches Rollen');
    await foto(page, 'ocr-bibliothek-' + w + 'x' + h);
    await scanEinlesen(page, 'Erfundener-Scan-Lage', ['gut']);
    await offen(page); await page.waitForTimeout(600);
    m = await lage();
    if (w === 360) assert.ok(m.erstesOben >= m.k.b, '360: verdeckt nicht die erste Zeile des Editors');
    await page.waitForFunction(() => { const z = document.getElementById('wppOcrZeile'); return z && !z.hidden; }, null, { timeout: 60000 }).catch(() => {});
    await foto(page, 'ocr-editor-' + w + 'x' + h);
    await page.waitForFunction(() => window.WPPOcr.stand.schichten.length === 1, null, { timeout: 120000 });
    await page.waitForFunction(() => document.getElementById('wppOcrZeile').hidden, null, { timeout: 60000 });
    if (w === 360) { await page.click('#wppOcrKnopf'); await foto(page, 'ocr-aus-360x740'); }
    assert.deepEqual(fehler, []);
    await page.close();
  }
});

test('G Schiefer Scan (1,5° und −2°): die unsichtbare Textschicht liegt auf der Schrift – Drehung, Lage und Größe je Wort', { timeout: 300000 }, async t => {
  const url = await server(t), b = await browser(t);
  const { page, fehler } = await appSeite(b, url);
  await page.evaluate(async () => {
    const { PDFDocument } = PDFLib, pdf = await PDFDocument.create(), W = 1240, H = 1754; window.__soll = [];
    for (const grad of [0, 1.5, -2]) {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2); x.rotate(grad * Math.PI / 180); x.translate(-W / 2, -H / 2); x.fillStyle = '#111'; x.font = '24px sans-serif';
      const a = grad * Math.PI / 180, soll = {};
      for (let i = 0; i < 14; i++) { let px = 90; for (const w of ['Zeile', 'Nummer' + (i + 11), 'Grundsteuerbescheid', 'Musterstadt', 'Widerspruchsfrist' + (i + 11)]) { x.fillText(w, px, 200 + i * 95); const dx = px - W / 2, dy = 200 + i * 95 - H / 2; if (/\d/.test(w)) soll[w] = { x: (W / 2 + dx * Math.cos(a) - dy * Math.sin(a)) / W, y: (H / 2 + dx * Math.sin(a) + dy * Math.cos(a)) / H, b: x.measureText(w).width / W * 595 }; px += x.measureText(w + ' ').width; } }
      window.__soll.push({ grad, soll });
      const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.92)), im = await pdf.embedJpg(jpg); pdf.addPage([595, 842]).drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    }
    await window.__wfpdf.importDateien([new File([await pdf.save()], 'Erfundener-schiefer-Scan.pdf', { type: 'application/pdf' })], null, {});
  });
  await offen(page); assert.equal(await laufFertig(page, 3, 150000), 1, 'Textschicht eingefügt');
  const r = await page.evaluate(async () => {
    const pdf = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(window.__wfpdf.S.doc.id)).slice(0) }).promise, out = [];
    for (let n = 1; n <= 3; n++) { const p = await pdf.getPage(n), tc = await p.getTextContent(), { grad, soll } = window.__soll[n - 1];
      for (const it of tc.items) { const s = soll[it.str.trim()]; if (!s) continue; const [a, b2, c2, d2, e, f] = it.transform; /* c, d = Höhe; a, b trägt die Laufweite */ out.push({ grad, wort: it.str, winkel: -Math.atan2(b2, a) * 180 / Math.PI, dx: e - s.x * 595, dy: (842 - f) - s.y * 842, breite: it.width - s.b, gr: Math.hypot(c2, d2) }); } }
    return out;
  });
  const gerade = r.filter(w => w.grad === 0); assert.ok(gerade.length >= 24, 'gerade Seite: ' + gerade.length); const gr0 = 24 / 1240 * 595; // Schriftgröße des Bilds in Punkt
  for (const grad of [0, 1.5, -2]) {
    const da = r.filter(w => w.grad === grad), hoch = k => Math.max(...da.map(w => Math.abs(w[k]))); assert.ok(da.length >= 24, grad + '°: ' + da.length + ' Wörter wiedergefunden');
    console.log(`  ${grad}°: ${da.length} Wörter, Winkel ${Math.min(...da.map(w => w.winkel)).toFixed(2)}…${Math.max(...da.map(w => w.winkel)).toFixed(2)}, Abstand x ≤ ${hoch('dx').toFixed(1)} pt, y ≤ ${hoch('dy').toFixed(1)} pt, Breite ± ${hoch('breite').toFixed(1)} pt, Größe ${Math.min(...da.map(w => w.gr)).toFixed(1)}–${Math.max(...da.map(w => w.gr)).toFixed(1)} pt`);
    for (const w of da) {
      assert.ok(Math.abs(w.winkel - grad) < 0.3, `${grad}° ${w.wort}: Winkel ${w.winkel}`);
      assert.ok(Math.abs(w.dx) < 2.5 && Math.abs(w.dy) < 2.5, `${grad}° ${w.wort}: Lage ${w.dx} / ${w.dy} pt`);
      assert.ok(Math.abs(w.breite) < 4 && Math.abs(w.gr - gr0) < gr0 * 0.12, `${grad}° ${w.wort}: Breite ${w.breite}, Größe ${w.gr} statt ${gr0}`);
    }
  }
  assert.deepEqual(fehler, []);
});
