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

const sha = b => createHash('sha256').update(b).digest('hex');
async function kernLaden() { const c = {}; runInNewContext(await readFile(join(root, 'native/lesekern/seite-putzen.js'), 'utf8'), c); return c.WFPSeitePutzen; }

test('A1 Pin, Bündel und Reihenfolge', async () => {
  const h = JSON.parse(await readFile(join(root, 'native/lesekern/HERKUNFT.json'), 'utf8'));
  const quelle = await readFile(join(root, 'native/lesekern/seite-putzen.js'));
  assert.equal(sha(quelle), h.sha256, 'Lesekern = Pin (node tools/native/lesekern-pins.mjs)');
  assert.equal(sha(await readFile(join(root, 'www/native/lesekern/seite-putzen.js'))), h.sha256, 'Bündel trägt den Lesekern byte-gleich');
  assert.ok(h.nachziehen.length >= 6 && h.nachziehen.every(a => a.repo && a.ablage && a.anschluss), 'Liste der nachziehenden Apps mit Pfaden');
  const html = await readFile(join(root, 'www/index.html'), 'utf8');
  const kern = html.indexOf('native/lesekern/seite-putzen.js'), an = html.indexOf('native/native-lesekern.js'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(kern > 0 && an > kern && app > an, 'Lesekern, dann Anschluss, dann app.js');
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
    const lesen = async () => { const t0 = performance.now(); const e = await w.recognize(c, {}, { blocks: true, text: true }); const ms = performance.now() - t0;
      const li = []; for (const b of e.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || []) li.push(l);
      const text = li.map(l => l.text.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ');
      return { ms, li, text, cer: lev(wahr, text) / wahr.length }; };
    const an = await lesen();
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
    await w.terminate();
    return { vorher, nachher: pix(), bild, frei, stand, standAus, an: { ms: an.ms, cer: an.cer, text: an.text.slice(0, 200) }, aus: { ms: aus.ms, cer: aus.cer }, ab, hatHuelle: window.Tesseract.__seitePutzen };
  });
  console.log(`  Putzen ${r.stand.letzte.ms.toFixed(0)} ms (davon Oberfläche ${r.stand.letzte.msHaupt.toFixed(0)} ms, Rest im Worker; Seite 1654×2339), Winkel ${r.stand.letzte.winkel.toFixed(2)}°; Erkennung an ${(r.an.ms / 1000).toFixed(1)} s, aus ${(r.aus.ms / 1000).toFixed(1)} s; Zeichenfehler an ${(r.an.cer * 100).toFixed(1)} % · aus ${(r.aus.cer * 100).toFixed(1)} %`);
  assert.equal(r.hatHuelle, 1, 'Tesseract beim Laden angebunden');
  assert.equal(r.vorher, r.nachher, 'die gelesene Leinwand (= gespeichertes Bild) bleibt Pixel für Pixel unverändert');
  assert.ok(r.bild.papierRoh < 200 && r.bild.papier > 240, `dunkles Papier wird weiß (vorher ${r.bild.papierRoh.toFixed(0)}, geputzt ${r.bild.papier.toFixed(0)})`);
  assert.ok(r.bild.schrift < 60, 'Schrift bleibt dunkel: ' + r.bild.schrift);
  assert.equal(r.stand.geputzt, 1, 'genau einmal geputzt');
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
