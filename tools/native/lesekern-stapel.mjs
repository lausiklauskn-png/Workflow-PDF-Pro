#!/usr/bin/env node
// Massenstapel „Seiten putzen“ (Hauptsitzung 09.12.2026: alte Ordner, 30+ Dokumente, 100+ Seiten am Stück).
// Im echten Bündel (npm run build:web vorher), echtes Tesseract wie der Kern: EINE Arbeitskraft, Seite für Seite.
// Misst je Seite: Putzen gesamt, davon Oberfläche (Hauptfaden), Erkennung; dazu die längste Blockade der Oberfläche
// während des Lesens, belegte Zwischenbilder und den Speicher der Seite (JS-Heap, Renderer-Prozess) vor/nach.
// Erfundene Seiten (A4, 200 dpi, Papier, Muster, Schräglage). Nicht Teil von test:native-web.
//   WFP_CHROMIUM=… node tools/native/lesekern-stapel.mjs [Seiten=100] [genau|schnell]   (Seite mit COOP/COEP wie die Android-App; ISOLIERT=0 ohne)
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

const SEITEN = Number(process.argv[2] || 100), LESER = process.argv[3] || 'schnell', ISOLIERT = process.env.ISOLIERT !== '0';
const base = join(root, 'www');
const server = createServer(async (req, res) => { try {
  const path = resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== base && !path.startsWith(base + '/')) throw Error();
  const file = path === base ? join(path, 'index.html') : path;
  if (ISOLIERT && file.endsWith('.html')) { res.setHeader('Cross-Origin-Opener-Policy', 'same-origin'); res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless'); } // wie Isolation.java der Android-App
  res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
} catch { res.statusCode = 404; res.end(); } });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
// Speicher aller Renderer-Prozesse (RSS, MB) aus /proc
function rendererMb() {
  let kb = 0;
  for (const pid of readdirSync('/proc').filter(n => /^\d+$/.test(n))) {
    try { const cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); if (!cmd.includes('--type=renderer')) continue;
      kb += Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${pid}/status`, 'utf8'))?.[1] || 0); } catch {}
  }
  return kb / 1024;
}
try {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.26' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
    window.__lang = []; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lang.push([e.startTime, e.duration]); }).observe({ entryTypes: ['longtask'] });
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  await page.waitForFunction(() => window.__wfpdf && window.WFPLesekern);
  await page.evaluate(async (LESER) => {
    window.WFPLesekern.waehlen(LESER);
    await new Promise((ok, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ok; s.onerror = nein; document.head.appendChild(s); });
    const abs = u => new URL(u, location.href).href;
    window.__w = await window.Tesseract.createWorker('deu', 1, { workerPath: abs('vendor/tesseract/worker.min.js'), corePath: abs('vendor/tesseract/'), langPath: abs('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' });
    const ce = document.createElement.bind(document); window.__leinwand = [];
    document.createElement = function (n, o) { const e = ce(n, o); if (String(n).toLowerCase() === 'canvas') window.__leinwand.push(new WeakRef(e)); return e; };
    window.__seite = i => { // erfundene Seite i
      const W = 1654, H = 2339, grad = ((i * 37) % 41) / 10 - 2, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, ['#f4ecbc', '#eeeeee', '#e8f0e0', '#f6e4d8'][i % 4]); g.addColorStop(1, ['#bdb07a', '#a8a8a8', '#a9b89a', '#c4a690'][i % 4]); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W / 2, H / 2); x.rotate(grad * Math.PI / 180); x.translate(-W / 2, -H / 2);
      x.strokeStyle = 'rgba(40,170,60,0.35)'; x.lineWidth = 2; for (let k = -H; k < W + H; k += 26) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k - H, H); x.stroke(); }
      x.fillStyle = '#1d1d1d'; x.font = '30px sans-serif';
      for (let z = 0; z < 28; z++) x.fillText(`Seite ${i + 1} Zeile ${z + 1} Erfundene Unterlage Betrag ${(i * 97 + z * 13) % 9000} Euro`, 140, 220 + z * 70);
      x.restore(); return c; };
    if (LESER === 'genau') await window.WFPPaddleLeser.vorbereiten();
  }, LESER);
  const mb0 = rendererMb(), heap0 = await page.evaluate(() => { window.gc && window.gc(); return performance.memory.usedJSHeapSize / 1048576; });
  const t0 = Date.now(), je = [];
  for (let i = 0; i < SEITEN; i++) {
    je.push(await page.evaluate(async i => {
      const c = window.__seite(i), a = performance.now();
      const r = await window.__w.recognize(c, {}, { blocks: true, text: false });
      const b = performance.now(), l = window.WFPLesekern.stand.letzte;
      const block = Math.max(0, ...window.__lang.filter(([s, d]) => s + d > a && s < b).map(([, d]) => d));
      c.width = 0; c.height = 0; // wie die App: Seite nach dem Lesen weg
      return { gesamt: b - a, leser: l.leser, putzen: l.ms, oberflaeche: l.msHaupt, worker: l.imHintergrund, winkel: l.winkel, block, zeilen: (r.data.blocks || []).length };
    }, i));
    if ((i + 1) % 25 === 0) console.error(`${i + 1}/${SEITEN} · Renderer ${rendererMb().toFixed(0)} MB`);
  }
  const ende = await page.evaluate(() => { window.gc && window.gc(); const lebend = window.__leinwand.map(r => r.deref()).filter(Boolean);
    return { heap: performance.memory.usedJSHeapSize / 1048576, belegt: lebend.filter(c => c.width * c.height > 0).length, geputzt: window.WFPLesekern.stand.geputzt }; });
  const mb1 = rendererMb(), dauer = (Date.now() - t0) / 1000;
  const med = a => { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; }, max = a => Math.max(...a), f = x => (x / 1000).toFixed(2) + ' s';
  console.log(`Massenstapel ${SEITEN} Seiten (A4, 200 dpi, 1654×2339 px), Leser ${LESER} (gelesen von: ${[...new Set(je.map(x => x.leser))].join('/')}, ${je.filter(x => x.leser === 'paddle').length}× PaddleOCR), Seite ${ISOLIERT ? 'isoliert' : 'nicht isoliert'}, Seite für Seite:`);
  console.log(`  gesamt ${dauer.toFixed(0)} s = ${(dauer / SEITEN).toFixed(2)} s je Seite (Putzen + Erkennung)`);
  console.log(`  Putzen je Seite: Median ${f(med(je.map(x => x.putzen)))}, höchstens ${f(max(je.map(x => x.putzen)))}; davon Oberfläche Median ${f(med(je.map(x => x.oberflaeche)))}, höchstens ${f(max(je.map(x => x.oberflaeche)))}; im Worker: ${je.filter(x => x.worker).length}/${SEITEN}`);
  console.log(`  Erkennung je Seite (mit Putzen): Median ${f(med(je.map(x => x.gesamt)))}`);
  console.log(`  längste Blockade der Oberfläche während einer Seite: Median ${f(med(je.map(x => x.block)))}, höchstens ${f(max(je.map(x => x.block)))}`);
  console.log(`  Zwischenbilder noch belegt: ${ende.belegt}; geputzt ${ende.geputzt}`);
  console.log(`  Speicher: JS-Heap ${heap0.toFixed(0)} → ${ende.heap.toFixed(0)} MB; Renderer-Prozesse ${mb0.toFixed(0)} → ${mb1.toFixed(0)} MB`);
} finally { await browser.close(); server.close(); }
