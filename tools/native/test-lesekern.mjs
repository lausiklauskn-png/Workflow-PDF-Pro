// „Seiten putzen“ vor der Texterkennung (Klaus 09.12.2026). Gemeinsamer Lesekern native/lesekern/seite-putzen.js
// + Anschluss native/native-lesekern.js. Teil A ohne Browser (Pin, Bündel, Hülle mit gestellter Arbeitskraft),
// Teil B im echten Bündel mit ECHTEM Tesseract (tesseract.js 7.0.0 und deu.traineddata des Kerns) an einer
// erfundenen, schrägen Seite mit gelbem Papier, Schatten und grünem Sicherheitsmuster.
// Die Zahlen am Messstand (16 Briefe) misst tools/lesekern-messung/messen.mjs – nicht Teil dieser Probe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, join, extname } from 'node:path';
import { runInNewContext } from 'node:vm';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
const abschnitt=(page,k)=>page.waitForFunction(k=>window.WPPEinstellungen?.oeffnen(k)&&!document.getElementById('wppEsRumpf-'+k).hidden,k);   // Einstellungen neu (WPP-B5): erst den Abschnitt aufklappen

const sha = b => createHash('sha256').update(b).digest('hex');
async function kernLaden() { const c = {}; runInNewContext(await readFile(join(root, 'native/lesekern/seite-putzen.js'), 'utf8'), c); return c.WFPSeitePutzen; }

test('A1 Pin, Bündel und Reihenfolge', async () => {
  const h = JSON.parse(await readFile(join(root, 'native/lesekern/HERKUNFT.json'), 'utf8'));
  const quelle = await readFile(join(root, 'native/lesekern/seite-putzen.js'));
  assert.equal(sha(quelle), h.sha256, 'Lesekern = Pin (node tools/native/lesekern-pins.mjs)');
  assert.equal(sha(await readFile(join(root, 'www/native/lesekern/seite-putzen.js'))), h.sha256, 'Bündel trägt den Lesekern byte-gleich');
  for (const [rel, d] of Object.entries(h.dateien || {})) assert.equal(sha(await readFile(join(root, 'www/native/lesekern', rel))), d.sha256, 'Bündel = Pin: ' + rel);
  for (const rel of ['paddle-leser.js', 'modelle/paddle-det-v4-mobil.onnx', 'modelle/paddle-latin-v5-mobil-rec.onnx', 'modelle/paddle-latin-dict.txt', 'onnxruntime/ort.wasm.min.js', 'onnxruntime/ort-wasm-simd-threaded.mjs', 'onnxruntime/ort-wasm-simd-threaded.wasm', 'modelle/LICENSE-Apache-2.0.txt', 'onnxruntime/LICENSE.txt'])
    assert.ok(h.dateien?.[rel], 'gepinnt: ' + rel);
  assert.ok(Object.keys(h.paddle?.quellen || {}).length >= 4, 'Herkunft der Modelle und von onnxruntime-web');
  assert.ok(h.nachziehen.length >= 6 && h.nachziehen.every(a => a.repo && a.ablage && a.anschluss), 'Liste der nachziehenden Apps mit Pfaden');
  const html = await readFile(join(root, 'www/index.html'), 'utf8');
  const kern = html.indexOf('native/lesekern/seite-putzen.js'), pl = html.indexOf('native/lesekern/paddle-leser.js'), an = html.indexOf('native/native-lesekern.js'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(kern > 0 && pl > kern && an > pl && app > an, 'Lesekern, Paddle-Leser, dann Anschluss, dann app.js');
  // Der Prüfkern holt seine Arbeitskraft in pruefer-anhang.js selbst (darauf beruht das Auslassen)
  assert.match(await readFile(join(root, 'upstream/workflow-pdf/assets/pruefer-anhang.js'), 'utf8'), /return T\.createWorker\(OCR_SPRACHEN/);
});

test('A2 Hülle: PSM 3 ab Werk, eigene PSM bleibt, aus = wie vorher, Rückrechnung', async () => {
  const K = await kernLaden();
  function arbeitskraft() {
    const w = { p: [], gelesen: [], async setParameters(x) { this.p.push(x); }, async recognize(q) { this.gelesen.push(q); return { data: { blocks: [] } }; } };
    return w;
  }
  let an = true;
  const w = K.umhuellen(arbeitskraft(), { an: () => an });
  await w.recognize(new Uint8Array(4)); await w.recognize(new Uint8Array(4));
  const j = o => JSON.parse(JSON.stringify(o));
  assert.deepEqual(j(w.p), [{ tessedit_pageseg_mode: '3' }], 'PSM 3 einmal gesetzt (Bytes werden nicht geputzt, aber automatisch aufgeteilt)');
  an = false; await w.recognize(new Uint8Array(4));
  assert.deepEqual(j(w.p.at(-1)), { tessedit_pageseg_mode: '6' }, 'aus: zurück auf die Vorgabe von tesseract.js');
  const w2 = K.umhuellen(arbeitskraft(), {});
  await w2.setParameters({ tessedit_pageseg_mode: '11' }); await w2.recognize(new Uint8Array(4));
  assert.deepEqual(j(w2.p), [{ tessedit_pageseg_mode: '11' }], 'eine vom Aufrufer gesetzte PSM wird nicht überschrieben');
  // Rückrechnung: Drehung um die Mitte wird aufgehoben (Punkt der geputzten Seite → Punkt des Originals)
  const d = { blocks: [{ bbox: { x0: 900, y0: 1900, x1: 1000, y1: 1920 }, paragraphs: [{ lines: [{ bbox: { x0: 900, y0: 1900, x1: 1000, y1: 1920 }, baseline: { x0: 900, y0: 1918, x1: 1000, y1: 1918 } }] }] }] };
  K.zurueckrechnen(d, 2, 1000, 2000);
  const li = d.blocks[0].paragraphs[0].lines[0], a = 2 * Math.PI / 180;
  assert.ok(Math.abs(li.baseline.x0 - (500 + 400 * Math.cos(a) - 918 * Math.sin(a))) < 1e-6 && Math.abs(li.baseline.y0 - (1000 + 400 * Math.sin(a) + 918 * Math.cos(a))) < 1e-6, 'Grundlinie exakt zurückgedreht');
  assert.ok(li.bbox.x0 < 900 - 30 && li.bbox.y1 > 1920, 'Kasten umschließt die zurückgedrehte Zeile');
  assert.equal(K.PARAMETER.psm, '3'); assert.equal(K.PARAMETER.drehenAb, 0.15); assert.equal(K.PARAMETER.kachel, 16);
});

/* Fassung 3 (Befund Familienbüro): schrift = Winkel, Höhe quer zur Schrift, Ecken – ohne Browser, beide Leser gerechnet */
async function paddleLaden() { const c = {}; runInNewContext(await readFile(join(root, 'native/lesekern/paddle-leser.js'), 'utf8'), c); return c.WFPPaddleLeser; }
test('A3 Schrift je Zeile und Wort: Höhe quer zur Schrift bei 0°, 1,5° und −2°, kurz und lang; bbox und Grundlinie wie bisher', async () => {
  const K = await kernLaden(), PA = await paddleLaden(), W = 1800, H = 2500, nah = (a, b, was) => assert.ok(Math.abs(a - b) < 0.01, was + ': ' + a + ' / ' + b), j = o => JSON.parse(JSON.stringify(o));
  for (const grad of [0, 1.5, -2]) for (const [was, x0, x1] of [['kurz', 200, 420], ['lang', 100, 1700]]) {
    const a = grad * Math.PI / 180, auf = (x, y) => [W / 2 + (x - W / 2) * Math.cos(a) - (y - H / 2) * Math.sin(a), H / 2 + (x - W / 2) * Math.sin(a) + (y - H / 2) * Math.cos(a)];
    const soll = [auf(x0, 300), auf(x1, 300), auf(x1, 340), auf(x0, 340)];
    for (const leser of ['tesseract', 'paddle']) {
      const w = leser + ' ' + grad + '° ' + was;
      const data = leser === 'tesseract' ? { blocks: [{ bbox: { x0, y0: 300, x1, y1: 340 }, paragraphs: [{ lines: [{ text: 'Wort', bbox: { x0, y0: 300, x1, y1: 340 }, baseline: { x0, y0: 332, x1, y1: 332 }, words: [{ text: 'Wort', confidence: 90, bbox: { x0, y0: 300, x1, y1: 340 } }] }] }] }] }
        : PA.alsTesseract([{ text: 'Wort', sicher: 0.9, woerter: [{ text: 'Wort', sicher: 0.9, von: 0, bis: 1 }], k: { cx: (x0 + x1) / 2, cy: 320, L: x1 - x0, H: 40, a: 0 } }]);
      const alt = j(data); if (grad) K.zurueckrechnen(data, grad, W, H); K.woerterAus(data, leser);
      const li = data.blocks[0].paragraphs[0].lines[0];
      for (const [n, o] of [['Zeile', li], ['Wort', li.words[0]], ['woerter', data.woerter[0]]]) {
        nah(o.schrift.winkel, grad, w + ' ' + n + ' Winkel'); nah(o.schrift.hoehe, 40, w + ' ' + n + ' Höhe'); nah(o.schrift.breite, x1 - x0, w + ' ' + n + ' Breite');
        o.schrift.ecken.forEach((e, i) => { nah(e[0], soll[i][0], w + ' ' + n + ' Ecke ' + i); nah(e[1], soll[i][1], w + ' ' + n + ' Ecke ' + i); });
        // Bisherige Felder: der umschließende Kasten wie in Fassung 2
        nah(o.bbox.y1 - o.bbox.y0, 40 * Math.cos(a) + (x1 - x0) * Math.abs(Math.sin(a)), w + ' ' + n + ' bbox unverändert'); nah(o.bbox.x0, Math.min(...soll.map(e => e[0])), w + ' bbox');
      }
      if (leser === 'tesseract') { nah(li.baseline.y1 - li.baseline.y0, (x1 - x0) * Math.sin(a), w + ' Grundlinie'); assert.equal(alt.blocks[0].paragraphs[0].lines[0].schrift, undefined); }
    }
  }
  // PaddleOCR findet auch gedrehte und geteilte Zeilen: zwei Teile auf einer um 1,5° schiefen Zeile = EIN Winkel, wahre Höhe
  const a = 1.5 * Math.PI / 180, teil = (u, L) => ({ text: 'Teil', sicher: 0.9, woerter: [{ text: 'Teil', sicher: 0.9, von: 0, bis: 1 }], k: { cx: 900 + u * Math.cos(a), cy: 600 + u * Math.sin(a), L, H: 40, a } });
  // (die Reihe wird nach der Höhe gebildet: der Abstand der Teile bleibt klein genug für dieselbe Reihe)
  const z = PA.alsTesseract([teil(-300, 500), teil(300, 500)]).blocks[0].paragraphs[0].lines; assert.equal(z.length, 1); nah(z[0].schrift.winkel, 1.5, 'zwei Teile'); nah(z[0].schrift.hoehe, 40, 'zwei Teile'); nah(z[0].schrift.breite, 1100, 'zwei Teile');
});

function server(t, isoliert) {
  const base = join(root, 'www');
  const s = createServer(async (req, res) => { try {
    const path = resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== base && !path.startsWith(base + '/')) throw Error();
    const file = path === base ? join(path, 'index.html') : path;
    // wie die Android-App (Isolation.java): COOP/COEP nur auf HTML-Seiten, COEP „credentialless“
    if (isoliert && file.endsWith('.html')) { res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless'); }
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close());
  return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function appSeite(t, browser, url, breite, plattform) {
  const page = await browser.newPage(breite ? { viewport: { width: breite, height: 800 } } : {}); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript((plattform) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.26' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f }, ...(plattform ? { getPlatform: () => plattform } : {}) };
  }, plattform);
  await page.goto(url);
  await page.waitForFunction(() => window.__wfpdf && window.WFPLesekern && window.WFPPaddleLeser);
  return { page, fehler };
}
// Erfundene schräge Seite (gelbes Papier, Schatten, grünes Muster) – wird in der Seite gebaut
const SEITE = `(() => { const W = 1654, H = 2339, GRAD = 1.5, zeilen = [];
  const woerter = ['Musterstadt', 'Bescheid', 'Grundsteuer', 'Kassenzeichen', 'Fälligkeit', 'Betrag', 'Widerspruch', 'Quartal', 'Zahlung', 'Konto', 'Bearbeiter', 'Rückfragen'];
  for (let i = 0; i < 26; i++) zeilen.push('Zeile ' + (i + 1) + ' ' + woerter[i % 12] + ' Erfunden ' + (1000 + i * 37) + ' Euro am ' + String(i % 28 + 1).padStart(2, '0') + '.10.2026');
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f4ecbc'); g.addColorStop(1, '#bdb07a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.save(); x.translate(W / 2, H / 2); x.rotate(GRAD * Math.PI / 180); x.translate(-W / 2, -H / 2);
  x.strokeStyle = 'rgba(40,170,60,0.45)'; x.lineWidth = 3; for (let k = -H; k < W + H; k += 22) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k - H, H); x.stroke(); x.beginPath(); x.moveTo(k - H, 0); x.lineTo(k, H); x.stroke(); }
  x.fillStyle = '#1d1d1d'; x.font = '34px sans-serif';
  const soll = zeilen.map((t, i) => ({ t, mx: 150 + x.measureText(t).width / 2, my: 260 + i * 72 - 12 }));
  zeilen.forEach((t, i) => x.fillText(t, 150, 260 + i * 72)); x.restore();
  const a = GRAD * Math.PI / 180, dreh = p => [W / 2 + (p.mx - W / 2) * Math.cos(a) - (p.my - H / 2) * Math.sin(a), H / 2 + (p.mx - W / 2) * Math.sin(a) + (p.my - H / 2) * Math.cos(a)];
  return { c, x, W, H, zeilen, soll, dreh }; })()`;

test('C PaddleOCR („Genau“) in der isolierten Seite: liest, Kästen auf dem Original, Ersatz, Kyrillisch, Einstellungen', { timeout: 300000 }, async t => {
  const url = await server(t, true);
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const { page, fehler } = await appSeite(t, browser, url);
  const r = await page.evaluate(async (SEITE) => {
    await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href, opt = { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' };
    const P = eval(SEITE), wahr = P.zeilen.join(' ');
    const pix = () => { const d = P.x.getImageData(0, 0, P.W, P.H).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; };
    const lev = (s, t) => { let p = Array.from({ length: t.length + 1 }, (_, j) => j); for (let i = 1; i <= s.length; i++) { const q = [i]; for (let j = 1; j <= t.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)); p = q; } return p[t.length]; };
    const zeilen = e => { const li = []; for (const b of e.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) li.push(l); return li; };
    const vorgabe = window.WFPLesekern.vorgabe, wahl0 = window.WFPLesekern.wahl(); window.WFPLesekern.waehlen('genau');
    const w = await window.Tesseract.createWorker('deu', 1, opt), vorher = pix();
    const t0 = performance.now(); const e = await w.recognize(P.c, {}, { blocks: true, text: true }); const ms = performance.now() - t0;
    const li = zeilen(e), text = li.map(l => l.text).join(' '), letzte = { ...window.WFPLesekern.stand.letzte };
    // Wortebene: jedes Wort mit Lage und Sicherheit; „Erfunden“ in Zeile 25 liegt in ihrem Zeilenkasten auf dem Original
    const z25 = li.find(l => /Zeile 25\b/.test(l.text)), w25 = (e.data.woerter || []).find(w => w.text === 'Erfunden' && z25 && w.bbox.y0 >= z25.bbox.y0 - 3 && w.bbox.y1 <= z25.bbox.y1 + 3);
    P.x.font = '34px sans-serif'; const t25 = P.zeilen[24], vor25 = t25.slice(0, t25.indexOf('Erfunden'));
    const [sx25, sy25] = P.dreh({ mx: 150 + P.x.measureText(vor25).width + P.x.measureText('Erfunden').width / 2, my: P.soll[24].my });
    const wort = { n: (e.data.woerter || []).length, schwelle: e.data.unsicherSchwelle, leser: e.data.leser, ok: (e.data.woerter || []).every(w => w.sicher >= 0 && w.sicher <= 1 && w.bbox.x1 > w.bbox.x0 && w.bbox.y1 > w.bbox.y0 && w.bbox.x0 > -20 && w.bbox.x1 < P.W + 20),
      teil: (e.data.unsicher || []).every(u => u.sicher < e.data.unsicherSchwelle && e.data.woerter.includes(u)), w25: !!w25, w25dy: w25 ? Math.hypot((w25.bbox.x0 + w25.bbox.x1) / 2 - sx25, (w25.bbox.y0 + w25.bbox.y1) / 2 - sy25) : null };
    const ab = []; for (const l of li) { const m = /Zeile (\d+)/.exec(l.text); if (!m || !P.soll[m[1] - 1]) continue; const [sx, sy] = P.dreh(P.soll[m[1] - 1]); ab.push({ n: +m[1], d: Math.hypot((l.bbox.x0 + l.bbox.x1) / 2 - sx, (l.bbox.y0 + l.bbox.y1) / 2 - sy) }); }
    // Ersatz: PaddleOCR scheitert → Tesseract liest dieselbe Seite
    const echt = window.WFPPaddleLeser.lesen; window.WFPPaddleLeser.lesen = () => Promise.reject(new Error('Probe: Modell fehlt'));
    const e2 = await w.recognize(P.c, {}, { blocks: true, text: true }); const ersatz = { ...window.WFPLesekern.stand.letzte }; window.WFPPaddleLeser.lesen = echt;
    const cer2 = lev(wahr, zeilen(e2).map(l => l.text).join(' ')) / wahr.length;
    await w.terminate();
    // Kyrillisch (rus) bleibt Tesseract
    const wr = await window.Tesseract.createWorker('rus', 1, opt); const c3 = document.createElement('canvas'); c3.width = 500; c3.height = 120; const x3 = c3.getContext('2d'); x3.fillStyle = '#fff'; x3.fillRect(0, 0, 500, 120); x3.fillStyle = '#000'; x3.font = '44px sans-serif'; x3.fillText('Привет мир', 20, 75);
    const e3 = await wr.recognize(c3, {}, { blocks: true, text: true }); const rus = { leser: window.WFPLesekern.stand.letzte.leser, text: e3.data.text }; await wr.terminate();
    return { wort, vorgabe, wahl0, ms, cer: lev(wahr, text) / wahr.length, letzte, ab, vorher, nachher: pix(), ersatz, cer2, rus, isoliert: self.crossOriginIsolated, info: window.WFPPaddleLeser.letzte() };
  }, SEITE);
  console.log(`  PaddleOCR ${(r.ms / 1000).toFixed(1)} s (Fäden ${r.info?.threads}, Zeilen gefunden ${r.info?.kaesten}), Zeichenfehler ${(r.cer * 100).toFixed(1)} %; Ersatz Tesseract ${(r.cer2 * 100).toFixed(1)} %`);
  assert.equal(r.isoliert, true); assert.equal(r.vorgabe, 'schnell', 'nicht Windows (Android, Browser): „Schnell“ ab Werk'); assert.equal(r.wahl0, 'schnell');
  assert.equal(r.letzte.leser, 'paddle', 'PaddleOCR hat gelesen'); assert.ok(!r.letzte.ersatz);
  assert.ok(r.wort.n >= 200 && r.wort.ok && r.wort.teil, 'Wörter mit Lage und Sicherheit 0–1, unsichere = Teilmenge unter der Schwelle: ' + JSON.stringify(r.wort));
  assert.equal(r.wort.schwelle, 0.52); assert.equal(r.wort.leser, 'paddle');
  assert.ok(r.wort.w25 && r.wort.w25dy < 25, 'Wort „Erfunden“ (Zeile 25) sitzt auf dem Original: ' + r.wort.w25dy);
  assert.ok(r.cer < 0.03, 'PaddleOCR liest genau: ' + r.cer);
  assert.equal(r.vorher, r.nachher, 'gespeichertes Bild unverändert');
  const unten = r.ab.filter(z => z.n >= 20); assert.ok(r.ab.length >= 20 && unten.length >= 3, 'Zeilen wiedergefunden: ' + r.ab.length);
  for (const z of unten) assert.ok(z.d < 12, `Zeile ${z.n}: Kasten auf dem Original (${z.d.toFixed(1)} px)`);
  assert.equal(r.ersatz.leser, 'tesseract'); assert.match(r.ersatz.ersatz, /Probe: Modell fehlt/); assert.ok(r.cer2 < 0.15, 'Ersatz liest');
  assert.equal(r.rus.leser, 'tesseract', 'Kyrillisch liest Tesseract'); assert.match(r.rus.text, /Привет/);
  // Einstellungen (Handy-Breite): Kasten „Texterkennung“ mit zwei Wahlen, Wahl wird gemerkt
  const { page: p2, fehler: f2 } = await appSeite(t, browser, url, 360);
  await p2.click('#wppMehr'); await p2.click('#wppFeld [data-wpp-k="einst"]'); await abschnitt(p2, 'texterk');
  const k = await p2.evaluate(() => { const e = document.getElementById('wppTexterkennung'); return { text: e.innerText, wahl: [...e.querySelectorAll('[data-ocr-wahl]')].map(i => i.value + (i.checked ? '*' : '')), breit: document.documentElement.scrollWidth, hoehe: Math.min(...[...e.querySelectorAll('label')].map(l => l.getBoundingClientRect().height)), info: !!(e.closest('[data-wpp-es]') || e).querySelector('.pro-info, [data-pro-info], button[aria-expanded]') }; });
  assert.deepEqual(k.wahl, ['genau', 'schnell*'], 'ab Werk „Schnell“'); assert.match(k.text, /Genau \(PaddleOCR\)/); assert.match(k.text, /Schnell \(Tesseract\)/);
  // Lizenzen stehen hinter ⓘ (22.12.2026): zu = nicht zu sehen, ein Tipp auf ⓘ zeigt sie lesbar, ganz im Bild und nicht abgeschnitten
  const LIZENZ = [/PaddleOCR-Modelle \(Apache-2\.0\)/, /ONNX Runtime Web \(MIT\)/, /Tesseract \(Apache-2\.0\)/];
  assert.doesNotMatch(await p2.evaluate(() => document.querySelector('.dlg.wpp-einst').innerText), /Apache-2\.0/, 'Lizenzen erst hinter ⓘ');
  await p2.locator('[data-wpp-es]:has(#wppTexterkennung) .pro-info').first().click();
  const info = p2.locator('#wppTexterkennung .pro-info-inhalt'); await info.waitFor({ state: 'visible' }); const lizenz = await info.innerText();
  for (const l of LIZENZ) assert.match(lizenz, l, 'Lizenz hinter ⓘ lesbar');
  const lage = await info.evaluate(e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { links: r.left, rechts: r.right, ueber: Math.max(e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth), schrift: parseFloat(s.fontSize) }; });
  assert.ok(lage.links >= 0 && lage.rechts <= 360 && lage.ueber <= 1 && lage.schrift >= 11, 'Lizenztext ganz zu sehen: ' + JSON.stringify(lage));
  assert.ok(k.breit <= 360, 'kein Querlaufen bei 360 px: ' + k.breit); assert.ok(k.hoehe >= 44, 'Tippfläche ≥ 44 px');
  await p2.click('#wppTexterkennung input[value="genau"]');
  assert.equal(await p2.evaluate(() => [localStorage.getItem('wfp_texterkennung_v1'), window.WFPLesekern.wahl()].join()), 'genau,genau');
  assert.deepEqual([...fehler, ...f2], []);
});

test('B echtes Tesseract im Bündel: geputzt, Original unverändert, Kästen auf dem Original, Prüfkern ausgelassen', { timeout: 300000 }, async t => {
  const base = join(root, 'www');
  const server = createServer(async (req, res) => { try {
    const path = resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== base && !path.startsWith(base + '/')) throw Error();
    const file = path === base ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const page = await browser.newPage(); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript(() => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.26' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.waitForFunction(() => window.__wfpdf && window.WFPLesekern);
  assert.equal(await page.evaluate(() => window.Tesseract), undefined, 'Tesseract wird erst bei Bedarf geladen');
  assert.equal(await page.evaluate(() => window.WFPLesekern.vorgabe), 'schnell', 'ohne Isolation (ein Rechenfaden): „Schnell“ ab Werk');

  const r = await page.evaluate(async () => {
    // wie der Kern (scanner.js ocrWorker): Skript laden, Arbeitskraft holen
    await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href;
    const neu = () => window.Tesseract.createWorker('deu', 1, { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' });
    // Erfundene Seite, A4 bei 200 dpi: gelbes Papier mit Schatten, grünes Rautenmuster, 1,5° schräg
    const W = 1654, H = 2339, GRAD = 1.5, zeilen = [];
    const woerter = ['Musterstadt', 'Bescheid', 'Grundsteuer', 'Kassenzeichen', 'Fälligkeit', 'Betrag', 'Widerspruch', 'Quartal', 'Zahlung', 'Konto', 'Bearbeiter', 'Rückfragen'];
    for (let i = 0; i < 26; i++) zeilen.push(`Zeile ${i + 1} ${woerter[i % 12]} Erfunden ${(1000 + i * 37)} Euro am ${String(i % 28 + 1).padStart(2, '0')}.10.2026`);
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f4ecbc'); g.addColorStop(1, '#bdb07a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.save(); x.translate(W / 2, H / 2); x.rotate(GRAD * Math.PI / 180); x.translate(-W / 2, -H / 2);
    x.strokeStyle = 'rgba(40,170,60,0.45)'; x.lineWidth = 3; for (let k = -H; k < W + H; k += 22) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k - H, H); x.stroke(); x.beginPath(); x.moveTo(k - H, 0); x.lineTo(k, H); x.stroke(); }
    x.fillStyle = '#1d1d1d'; x.font = '34px sans-serif'; x.textBaseline = 'alphabetic';
    const soll = zeilen.map((t, i) => { const y = 260 + i * 72, m = x.measureText(t); return { t, mx: 150 + m.width / 2, my: y - 12 }; });
    zeilen.forEach((t, i) => x.fillText(t, 150, 260 + i * 72));
    x.restore();
    // Sollmitten im Original (gedreht wie gezeichnet)
    const a = GRAD * Math.PI / 180, dreh = p => [W / 2 + (p.mx - W / 2) * Math.cos(a) - (p.my - H / 2) * Math.sin(a), H / 2 + (p.mx - W / 2) * Math.sin(a) + (p.my - H / 2) * Math.cos(a)];
    const pix = () => { const d = x.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (h * 31 + d[i]) >>> 0; return h; };
    const vorher = pix();
    // Bild des Lesekerns selbst: dunkle Papierecke (unten rechts, ohne Schrift) muss Papierweiß werden, Schrift dunkel bleiben
    const gpL = window.WFPSeitePutzen.putzen(c).leinwand, gp = gpL.getContext('2d');
    const mittel = (x0, y0, b, h) => { const d = gp.getImageData(x0, y0, b, h).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s / (d.length / 4); };
    const roh = (() => { const d = x.getImageData(W - 120, H - 120, 80, 80).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.max(d[i], d[i + 1], d[i + 2]); return s / (d.length / 4); })();
    const bild = { papierRoh: roh, papier: mittel(W - 120, H - 120, 80, 80), schrift: Math.min(...Array.from(gp.getImageData(150, 230, 400, 40).data.filter((_, i) => i % 4 === 0))) };
    window.WFPSeitePutzen.freigeben(gpL);
    const w = await neu();
    // jede Leinwand, die während des Lesens entsteht, muss danach freigegeben sein (Massenstapel)
    const erzeugt = [], ce = document.createElement.bind(document);
    document.createElement = function (n, o) { const e = ce(n, o); if (String(n).toLowerCase() === 'canvas') erzeugt.push(e); return e; };
    const lev = (s, t) => { let p = Array.from({ length: t.length + 1 }, (_, j) => j); for (let i = 1; i <= s.length; i++) { const q = [i]; for (let j = 1; j <= t.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (s[i - 1] === t[j - 1] ? 0 : 1)); p = q; } return p[t.length]; };
    const wahr = zeilen.join(' ');
    const lesen = async () => { const t0 = performance.now(); const e = await w.recognize(c, {}, { blocks: true, text: true }); const ms = performance.now() - t0; window.__letztesErg = e;
      const li = []; for (const b of e.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) li.push(l);
      const text = li.map(l => l.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ');
      return { ms, li, text, cer: lev(wahr, text) / wahr.length }; };
    const an = await lesen();
    window.__wortT = { n: (window.__letztesErg?.data?.woerter || []).length };
    document.createElement = ce;
    const frei = { erzeugt: erzeugt.length, belegt: erzeugt.filter(e => e.width * e.height > 0).length };
    const stand = JSON.parse(JSON.stringify(window.WFPLesekern.stand));
    // Kästen: Mitte der erkannten Zeile „Zeile n“ gegen die Sollmitte im ORIGINAL
    const ab = [];
    for (const l of an.li) { const m = /Zeile (\d+)/.exec(l.text); if (!m || !soll[m[1] - 1]) continue; const [sx, sy] = dreh(soll[m[1] - 1]);
      const mx = (l.bbox.x0 + l.bbox.x1) / 2, my = (l.bbox.y0 + l.bbox.y1) / 2;
      ab.push({ n: +m[1], d: Math.hypot(mx - sx, my - sy), dGerade: Math.hypot(mx - soll[m[1] - 1].mx, my - soll[m[1] - 1].my) }); }
    // Gegenprobe: Putzen aus → wie vorher (ungeputzt, PSM-Vorgabe)
    localStorage.setItem('wfp_seite_putzen_v1', 'aus');
    const aus = await lesen();
    const standAus = window.WFPLesekern.stand.geputzt;
    localStorage.removeItem('wfp_seite_putzen_v1');
    // Fast leere Seite (Befund L, 09.12.2026): A4 auf 1800 px, nur drei Wörter oben links, Rest weiß.
    // Schrift < 0,3 % der Fläche → vor Fassung 2 wurde das Papier schwarz und es kam „“ heraus.
    const lp = document.createElement('canvas'); lp.width = 1800; lp.height = 2546; const lx = lp.getContext('2d');
    lx.fillStyle = '#fff'; lx.fillRect(0, 0, 1800, 2546); lx.fillStyle = '#000'; lx.font = '33px sans-serif';
    ['Milch', 'Brot', 'Tomaten'].forEach((t, i) => lx.fillText(t, 150, 220 + i * 50));
    const leerAus = window.WFPSeitePutzen.putzen(lp), lg = leerAus.leinwand.getContext('2d').getImageData(900, 1200, 200, 200).data;
    let lsum = 0; for (let i = 0; i < lg.length; i += 4) lsum += lg[i]; window.WFPSeitePutzen.freigeben(leerAus.leinwand);
    const geputztVor = window.WFPLesekern.stand.geputzt;
    const le = await w.recognize(lp, {}, { blocks: true, text: true });
    const leer = { papier: lsum / (lg.length / 4), text: String(le.data.text || '').replace(/\s+/g, ' ').trim(), geputzt: window.WFPLesekern.stand.geputzt - geputztVor };
    await w.terminate();
    const wortT = { n: window.__wortT.n, schwelle: window.__letztesErg.data.unsicherSchwelle };
    return { leer, wortT, vorher, nachher: pix(), bild, frei, stand, standAus, an: { ms: an.ms, cer: an.cer, text: an.text.slice(0, 200) }, aus: { ms: aus.ms, cer: aus.cer }, ab, hatHuelle: window.Tesseract.__seitePutzen };
  });
  console.log(`  Putzen ${r.stand.letzte.ms.toFixed(0)} ms (davon Oberfläche ${r.stand.letzte.msHaupt.toFixed(0)} ms, Rest im Worker; Seite 1654×2339), Winkel ${r.stand.letzte.winkel.toFixed(2)}°; Erkennung an ${(r.an.ms / 1000).toFixed(1)} s, aus ${(r.aus.ms / 1000).toFixed(1)} s; Zeichenfehler an ${(r.an.cer * 100).toFixed(1)} % · aus ${(r.aus.cer * 100).toFixed(1)} %`);
  assert.equal(r.hatHuelle, (await kernLaden()).FASSUNG, 'Tesseract beim Laden angebunden (Fassung des Lesekerns)');
  assert.ok(r.leer.papier > 250, `fast leere Seite: Papier bleibt weiß (geputzt ${r.leer.papier.toFixed(0)})`);
  assert.equal(r.leer.geputzt, 1, 'fast leere Seite wurde geputzt gelesen');
  assert.match(r.leer.text, /Milch.*Brot.*Tomaten/, 'fast leere Seite: alle drei Wörter gelesen, nicht leer');
  assert.equal(r.vorher, r.nachher, 'die gelesene Leinwand (= gespeichertes Bild) bleibt Pixel für Pixel unverändert');
  assert.ok(r.bild.papierRoh < 200 && r.bild.papier > 240, `dunkles Papier wird weiß (vorher ${r.bild.papierRoh.toFixed(0)}, geputzt ${r.bild.papier.toFixed(0)})`);
  assert.ok(r.bild.schrift < 60, 'Schrift bleibt dunkel: ' + r.bild.schrift);
  assert.equal(r.stand.geputzt, 1, 'genau einmal geputzt');
  assert.ok(r.wortT.n >= 150, 'Tesseract: Wörter mit Lage und Sicherheit: ' + r.wortT.n);
  assert.equal(r.stand.letzte.imHintergrund, true, 'gerechnet im Worker (Oberfläche hängt nicht)');
  assert.ok(r.frei.erzeugt >= 1 && r.frei.belegt === 0, `alle Zwischenbilder freigegeben (${r.frei.belegt} von ${r.frei.erzeugt} noch belegt)`);
  assert.ok(r.stand.letzte.gedreht && Math.abs(Math.abs(r.stand.letzte.winkel) - 1.5) < 0.1, 'Schräglage 1,5° erkannt und geradegezogen: ' + r.stand.letzte.winkel);
  assert.equal(r.standAus, 1, 'aus: nicht geputzt');
  assert.ok(r.an.cer < r.aus.cer, `geputzt weniger Fehler (${r.an.cer.toFixed(3)} < ${r.aus.cer.toFixed(3)})`);
  assert.ok(r.an.cer < 0.15, 'geputzt gut lesbar: ' + r.an.text);
  assert.ok(r.ab.length >= 15, 'mindestens 15 Zeilen wiedergefunden: ' + r.ab.length);
  const unten = r.ab.filter(z => z.n >= 20);
  assert.ok(unten.length >= 3, 'Zeilen unten auf der Seite gefunden');
  for (const z of unten) {
    assert.ok(z.d < 8, `Zeile ${z.n}: Kasten sitzt auf dem Original (Abweichung ${z.d.toFixed(1)} px)`);
    assert.ok(z.dGerade > z.d + 8, `Zeile ${z.n}: ohne Rückrechnung läge sie ${z.dGerade.toFixed(1)} px daneben (mit ${z.d.toFixed(1)} px)`);
  }

  // Prüfkern bleibt ungeputzt (Schutzfunktion unverändert)
  const p = await page.evaluate(async () => {
    const vorher = window.WFPLesekern.stand.geputzt;
    await new Promise(ok => { window.__pkFertig = ok; const s = document.createElement('script');
      s.textContent = `(async()=>{const abs=u=>new URL(u,location.href).href;const T=window.Tesseract;const w=await T.createWorker(['deu'],1,{workerPath:abs('vendor/tesseract/worker.min.js'),corePath:abs('vendor/tesseract/'),langPath:abs('vendor/tesseract/lang'),gzip:false,cacheMethod:'none'});const c=document.createElement('canvas');c.width=400;c.height=120;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,400,120);x.fillStyle='#000';x.font='40px sans-serif';x.fillText('Probe Text',20,70);const r=await w.recognize(c,{},{blocks:true,text:true});window.__pk={huelle:!!w.__seitePutzen,text:r.data.text};await w.terminate();window.__pkFertig();})();\n//# sourceURL=${location.origin}/assets/pruefer-anhang.js`;
      document.head.appendChild(s); });
    return { ...window.__pk, geputzt: window.WFPLesekern.stand.geputzt - vorher, ausgelassen: window.WFPLesekern.stand.ausgelassen };
  });
  assert.equal(p.huelle, false, 'Arbeitskraft des Prüfkerns ohne Hülle');
  assert.equal(p.geputzt, 0, 'Prüfkern liest ungeputzt');
  assert.equal(p.ausgelassen, 1, 'als ausgelassen gezählt');
  assert.match(p.text, /Probe/);
  assert.deepEqual(fehler, []);
});

test('D Windows-Lage: COOP/COEP auf allen Antworten + CSP der Tauri-Hülle – mehrere Fäden, Rahmen und fremde Bilder laden', { timeout: 300000 }, async t => {
  const conf = JSON.parse(await readFile(join(root, 'windows/src-tauri/tauri.conf.json'), 'utf8')).app.security;
  assert.equal(conf.headers?.['Cross-Origin-Opener-Policy'], 'same-origin', 'tauri.conf.json: COOP');
  assert.equal(conf.headers?.['Cross-Origin-Embedder-Policy'], 'credentialless', 'tauri.conf.json: COEP credentialless (fremde Inhalte ohne CORP laden weiter)');
  const csp = Object.entries(conf.csp).map(([k, v]) => k + ' ' + v).join('; ');
  // fremder Ursprung ohne CORP-Kopfzeile (wie github.io-Poster/Video): ein kleines PNG
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  const fremd = createServer((req, res) => { res.setHeader('Content-Type', 'image/png'); res.end(png); });
  await new Promise(r => fremd.listen(0, '127.0.0.1', r)); t.after(() => fremd.close());
  const base = join(root, 'www'); let innereDatei = 0;
  const s = createServer(async (req, res) => { try {
    const path = resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== base && !path.startsWith(base + '/')) throw Error();
    const file = path === base ? join(path, 'index.html') : path;
    // WebView2: ein Worker, den ein Worker startet, bekommt keine Datei der App (gemessen am Windows-Rechner der CI, Lauf 51163102557)
    if (file.endsWith('.mjs') && req.headers['sec-fetch-dest'] === 'worker') { innereDatei++; res.destroy(); return; }
    for (const [k, v] of Object.entries(conf.headers)) res.setHeader(k, v);   // wie Tauri: auf JEDER Antwort
    // CSP der Hülle; img-src zusätzlich der Test-Ursprung (steht für https://…github.io – die CSP erlaubt https:, der Testserver ist http)
    if (file.endsWith('.html')) res.setHeader('Content-Security-Policy', csp.replace(/ipc: http:\/\/ipc\.localhost https:\/\/ipc\.localhost/, '').replace('img-src ', 'img-src http://127.0.0.1:' + fremd.address().port + ' '));
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  await new Promise(r => s.listen(0, 'localhost', r)); t.after(() => s.close());
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const { page, fehler } = await appSeite(t, browser, 'http://localhost:' + s.address().port + '/', 0, 'windows');
  // Inline-Skripte des Kerns bereitet der Windows-Bau (windows/tools/build-web.mjs) für seine CSP eigens auf – hier geht es nur um
  // Blockaden durch die Isolation: Worker, blob:, Cross-Origin.
  const cspFehler = []; page.on('console', m => { if (/ERR_BLOCKED|blob:|worker-src|Cross-Origin|COEP/i.test(m.text())) cspFehler.push(m.text().slice(0, 200)); });
  const r = await page.evaluate(async ({ fremdUrl }) => {
    const bild = await new Promise(ok => { const i = new Image(); i.onload = () => ok('geladen'); i.onerror = () => ok('blockiert'); i.src = fremdUrl; });
    const rahmen = async src => { const f = document.createElement('iframe'); f.src = src; document.body.append(f); const r = await new Promise(ok => { f.onload = () => { try { ok(!!f.contentDocument?.body?.innerHTML.length); } catch { ok(false); } }; setTimeout(() => ok(false), 8000); }); f.remove(); return r; };
    const verbund = await rahmen('native/pro-verbund.html'), sicherheit = await rahmen('sicherheit.html');
    await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href;
    const w = await window.Tesseract.createWorker('deu', 1, { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' });
    window.WFPLesekern.waehlen('genau');
    const c = document.createElement('canvas'); c.width = 1654; c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#f4ecbc'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#1d1d1d'; x.font = '34px sans-serif'; for (let i = 0; i < 10; i++) x.fillText('Zeile ' + (i + 1) + ' Erfundene Unterlage Betrag ' + (100 + i) + ' Euro', 150, 120 + i * 90);
    const e = await w.recognize(c, {}, { blocks: true, text: true }); await w.terminate();
    return { isoliert: self.crossOriginIsolated, mehrfaden: WFPPaddleLeser.mehrfaden(), vorgabe: WFPLesekern.vorgabe, leser: WFPLesekern.stand.letzte.leser, ersatz: WFPLesekern.stand.letzte.ersatz || null, threads: WFPPaddleLeser.letzte()?.threads, text: e.data.text.slice(0, 60), bild, verbund, sicherheit };
  }, { fremdUrl: 'http://127.0.0.1:' + fremd.address().port + '/bild.png' });
  console.log('  Windows-Lage:', JSON.stringify(r));
  assert.equal(r.isoliert, true, 'isoliert'); assert.equal(r.mehrfaden, true); assert.equal(r.vorgabe, 'genau', 'Windows: „Genau“ ab Werk (Klaus 09.12.2026)');
  assert.equal(r.leser, 'paddle', 'PaddleOCR las (CSP ohne blob: im script-src): ' + r.ersatz); assert.ok(r.threads > 1, 'mehrere Fäden: ' + r.threads);
  assert.equal(innereDatei, 0, 'die inneren Rechenfäden holen ihre Datei nicht selbst (WebView2 liefert sie ihnen nicht)');
  assert.equal(r.bild, 'geladen', 'fremdes Bild ohne CORP lädt (credentialless)');
  assert.equal(r.verbund, true, 'Rahmen pro-verbund.html lädt'); assert.equal(r.sicherheit, true, 'Rahmen sicherheit.html (Mycel-Hilfe) lädt');
  assert.deepEqual(cspFehler, [], 'keine Blockade durch Isolation (Worker, blob:, Cross-Origin)');
  assert.deepEqual(fehler, []);
});

test('E Schiefe Seiten 0°, 1,5°, −2° mit echtem Leser („Schnell“ und „Genau“): Höhe der Schrift bleibt gleich, Winkel stimmt, Ecken sitzen auf der Zeile', { timeout: 400000 }, async t => {
  const url = await server(t, true), browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const { page, fehler } = await appSeite(t, browser, url);
  const r = await page.evaluate(async () => {
    await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href, opt = { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' };
    const W = 1654, H = 2339, zeilen = []; for (let i = 0; i < 20; i++) zeilen.push(i % 3 === 1 ? 'Zeile ' + (i + 1) + ' Betrag' : 'Zeile ' + (i + 1) + ' Gegen diesen erfundenen Bescheid ist der Widerspruch innerhalb eines Monats zulässig, Musterstadt');
    const seite = grad => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.translate(W / 2, H / 2); x.rotate(grad * Math.PI / 180); x.translate(-W / 2, -H / 2); x.fillStyle = '#111'; x.font = '29px sans-serif';
      const soll = zeilen.map((t, i) => { x.fillText(t, 110, 260 + i * 90); return { b: x.measureText(t).width, y: 260 + i * 90 }; }), a = grad * Math.PI / 180;
      return { c, soll, auf: (px, py) => [W / 2 + (px - W / 2) * Math.cos(a) - (py - H / 2) * Math.sin(a), H / 2 + (px - W / 2) * Math.sin(a) + (py - H / 2) * Math.cos(a)] }; };
    const out = [], w = await window.Tesseract.createWorker('deu', 1, opt);
    for (const leser of ['schnell', 'genau']) { window.WFPLesekern.waehlen(leser); for (const grad of [0, 1.5, -2]) {
      const p = seite(grad), e = await w.recognize(p.c, {}, { blocks: true, text: true }), li = []; for (const b of e.data.blocks) for (const q of b.paragraphs) for (const l of q.lines) li.push(l);
      for (const l of li) { const m = /Zeile (\d+)/.exec(l.text), s = m && p.soll[m[1] - 1]; if (!s) continue; const mitte = p.auf(110 + s.b / 2, s.y - 9), ek = l.schrift.ecken, ist = [0, 1].map(k => ek.reduce((a, q) => a + q[k], 0) / 4);
        const kanten = Math.atan2(ek[1][1] - ek[0][1], ek[1][0] - ek[0][0]) * 180 / Math.PI;
        out.push({ leser: e.data.leser, grad, n: +m[1], lang: s.b > 600, winkel: l.schrift.winkel, kanten, seite: e.data.winkel, hoehe: l.schrift.hoehe, breite: l.schrift.breite, soll: s.b, bbox: l.bbox.y1 - l.bbox.y0, ab: Math.hypot(ist[0] - mitte[0], ist[1] - mitte[1]),
          woerter: l.words.every(o => o.schrift && Math.abs(o.schrift.winkel - grad) < 1.2 && o.schrift.hoehe < 60) }); } } }
    await w.terminate(); return out;
  });
  for (const leser of ['tesseract', 'paddle']) {
    const gerade = Object.fromEntries(r.filter(z => z.leser === leser && z.grad === 0).map(z => [z.n, z])); assert.ok(Object.keys(gerade).length >= 18, leser + ': Zeilen bei 0°');
    for (const grad of [1.5, -2]) {
      const da = r.filter(z => z.leser === leser && z.grad === grad && gerade[z.n]); assert.ok(da.length >= 17 && da.some(z => z.lang) && da.some(z => !z.lang), leser + ' ' + grad + '°: ' + da.length + ' Zeilen');
      const mehr = da.map(z => z.hoehe / gerade[z.n].hoehe); console.log(`  ${leser} ${grad}°: Höhe ${Math.min(...mehr).toFixed(2)}–${Math.max(...mehr).toFixed(2)} × gerade Seite (bbox bis ${Math.max(...da.map(z => z.bbox / gerade[z.n].hoehe)).toFixed(2)} ×), Winkel ${Math.min(...da.map(z => z.winkel)).toFixed(2)}…${Math.max(...da.map(z => z.winkel)).toFixed(2)}, Mitte ≤ ${Math.max(...da.map(z => z.ab)).toFixed(1)} px, Höhe gerade ${gerade[3].hoehe.toFixed(0)} px bei Schrift 29`);
      for (const z of da) {
        const was = `${leser} ${grad}° Zeile ${z.n}`;
        assert.ok(Math.abs(z.hoehe / gerade[z.n].hoehe - 1) < 0.2, was + ': Höhe ' + z.hoehe + ' statt ' + gerade[z.n].hoehe);
        assert.ok(Math.abs(z.winkel - grad) < (z.lang ? 0.3 : 1.2) && Math.abs(z.kanten - z.winkel) < 0.01, was + ': Winkel ' + z.winkel); assert.ok(z.ab < 8, was + ': Mitte ' + z.ab); assert.ok(Math.abs(z.breite - z.soll) < 40, was + ': Breite'); assert.ok(z.woerter, was + ': Wörter');
        if (z.lang) assert.ok(z.bbox > z.hoehe * 1.5, was + ': bbox ist wie bisher der umschließende Kasten');
      }
      assert.ok(Math.abs(da[0].seite - grad) < 0.3, leser + ': data.winkel ' + da[0].seite);
    }
  }
  assert.deepEqual(fehler, []);
});

test('F „Genau“ scheitert oder hängt: danach liest die Sitzung „Schnell“, ein Stapel wartet nur einmal, „Abbrechen“ greift sofort', { timeout: 300000 }, async t => {
  const url = await server(t, true);
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const { page, fehler } = await appSeite(t, browser, url, 0, 'windows');
  await page.waitForFunction(() => window.WPPStapel && window.PDFLib);
  const r = await page.evaluate(async () => {
    const P = window.WFPPaddleLeser, LK = window.WFPLesekern, echt = P.lesen, aus = { vorgabe: LK.vorgabe }; let rufe = 0;
    const pdf = await PDFLib.PDFDocument.create();
    for (let i = 0; i < 4; i++) { const c = document.createElement('canvas'); c.width = 900; c.height = 1270; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 1270); x.fillStyle = '#111'; x.font = '30px sans-serif'; for (let k = 0; k < 8; k++) x.fillText('Seite ' + (i + 1) + ' Erfundene Zeile Betrag ' + (100 + k), 80, 140 + k * 70);
      const b = await new Promise(ok => c.toBlob(ok, 'image/png')); pdf.addPage([595, 842]).drawImage(await pdf.embedPng(await b.arrayBuffer()), { x: 0, y: 0, width: 595, height: 842 }); }
    const bytes = await pdf.save();
    const warte = async (f, s = 60) => { const e = performance.now() + s * 1000; while (!(await f())) { if (performance.now() > e) return false; await new Promise(ok => setTimeout(ok, 50)); } return true; };
    // 1) „Genau“ kommt nicht zurück; „Abbrechen“ im Stapel greift sofort und zählt nicht als Scheitern
    P.lesen = (q, o) => { rufe++; return echt(q, o).then(() => new Promise((ok, nein) => { const b = P.beenden; P.beenden = g => { P.beenden = b; b(g); nein(new Error(g)); }; })); };
    await WPPStapel.einreihen([{ name: 'Stapelprobe.pdf', bytes }]);
    aus.wartet = await warte(() => rufe === 1); await new Promise(ok => setTimeout(ok, 4000)); let t0 = performance.now(); WPPStapel.abbrechen();
    aus.angehalten = await warte(() => document.querySelector('[data-stapel-fortsetzen]'), 30); aus.abbruchMs = Math.round(performance.now() - t0); aus.ausfallNachAbbruch = LK.ausfall();
    // 2) Fortsetzen: die Frist läuft auf der ersten Seite ab, die übrigen warten nicht mehr
    rufe = 0; const w = LK.stand; P.lesen = (q, o) => { rufe++; return echt(q, { ...o, frist: 40 }); };
    const vor = w.geputzt; await WPPStapel.fortsetzen(); await warte(() => document.querySelector('[data-stapel-bereit]') || document.querySelector('[data-stapel-fehler]')); aus.rufe = rufe; aus.seiten = w.geputzt - vor; aus.ausfall = LK.ausfall(); aus.letzte = w.letzte.leser;
    // 3) neu gewählt = neuer Versuch
    LK.waehlen('genau'); aus.neuGewaehlt = LK.ausfall(); P.lesen = echt; return aus;
  });
  console.log('  Ausfall:', JSON.stringify(r));
  assert.equal(r.vorgabe, 'genau'); assert.ok(r.wartet, '„Genau“ hat begonnen');
  assert.ok(r.angehalten && r.abbruchMs < 8000, '„Abbrechen“ greift während des Wartens: ' + r.abbruchMs + ' ms'); assert.equal(r.ausfallNachAbbruch, null, 'Abbrechen ist kein Scheitern');
  assert.equal(r.seiten, 4, 'nach dem Fortsetzen alle vier Seiten gelesen, auch die abgebrochene'); assert.equal(r.rufe, 1, 'nur eine Seite wartet auf „Genau“, nicht jede'); assert.match(r.ausfall, /Zeit abgelaufen/); assert.equal(r.letzte, 'tesseract');
  assert.equal(r.neuGewaehlt, null, '„Genau“ neu gewählt = neuer Versuch');
  // Die Einstellungen sagen es
  const { page: p2, fehler: f2 } = await appSeite(t, browser, url, 360, 'windows');
  await p2.evaluate(async () => { const P = window.WFPPaddleLeser; P.lesen = () => Promise.reject(new Error('Probe: Modell fehlt')); await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href, w = await window.Tesseract.createWorker('deu', 1, { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' }); const c = document.createElement('canvas'); c.width = 400; c.height = 100; c.getContext('2d').fillRect(0, 0, 9, 9); await w.recognize(c, {}, { blocks: true }); await w.terminate(); });
  await p2.click('#wppMehr'); await p2.click('#wppFeld [data-wpp-k="einst"]'); await abschnitt(p2, 'texterk');
  assert.match(await p2.innerText('#wppTexterkennung .wpp-ocr-ausfall'), /liest „Schnell“/); assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth) <= 360);
  assert.deepEqual([...fehler, ...f2], []);
});
