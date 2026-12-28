// Umgebung der Proben zur Web-Version: EINE Adresse wie auf GitHub Pages – /Workflow-PDF-Pro/ (www-pwa), /Workflow-PDF/ (Basic = der Kern,
// byte-gleich) und eine erfundene Nachbar-App. Kein Netz nach draußen. Nur erfundene Testdaten.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.pdf': 'application/pdf', '.webp': 'image/webp' };
export const PWA = resolve(process.env.PWA || join(root, 'www-pwa')), BASIC = resolve(process.env.BASIC || join(root, 'upstream/workflow-pdf'));
export async function webUmgebung(t, { pwa = PWA } = {}) {
  const f = { pwa, holen: [], aus: false, verfaelschen: new Map(), stockt: new Set(), maxAge: 600, spur: [] };   // stockt: Verbindung steht, es kommt nie etwas; spur: was die Probe zuletzt tat   // holen: jede ausgelieferte Adresse; aus: Netz weg; verfaelschen: Pfad → Bytes
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x'), p = decodeURIComponent(u.pathname); f.holen.push({ m: req.method, p, q: u.search });
    if (f.aus) return req.socket.destroy();
    if (f.stockt.has(p.replace('/Workflow-PDF-Pro/', ''))) return;
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end('405 Not Allowed'); }   // wie GitHub Pages
    try {
      if (p === '/nachbar/') { res.setHeader('Content-Type', 'text/html'); return res.end('<!doctype html><title>Nachbar</title>'); }
      if (p === '/nachbar/sw.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('self.addEventListener("fetch",()=>{})'); }
      const [wurzel, rest] = p.startsWith('/Workflow-PDF-Pro/') ? [f.pwa, p.slice(18)] : p.startsWith('/Workflow-PDF/') ? [BASIC, p.slice(14)] : [];
      if (!wurzel) throw Error();
      let d = resolve(wurzel, './' + rest); if (d !== wurzel && !d.startsWith(wurzel + '/')) throw Error(); if ((await stat(d)).isDirectory()) d = join(d, 'index.html');
      const b = f.verfaelschen.has(rest) && wurzel === f.pwa ? f.verfaelschen.get(rest) : await readFile(d);
      res.setHeader('Content-Type', TYP[extname(d)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'max-age=' + f.maxAge); res.end(b);
    } catch { res.statusCode = 404; res.end('404'); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {});
  t?.after?.(() => { browser.close(); server.closeAllConnections?.(); server.close(); });
  const ursprung = 'http://127.0.0.1:' + server.address().port, PRO = ursprung + '/Workflow-PDF-Pro/', BAS = ursprung + '/Workflow-PDF/', NACH = ursprung + '/nachbar/';
  /** Ein Browserprofil. Alles nach draußen ist gesperrt. */
  async function profil({ breite = 1280, hoehe = 800, lang = 'de', skala = 1 } = {}) {
    const k = await browser.newContext({ viewport: { width: breite, height: hoehe }, locale: lang, deviceScaleFactor: skala, acceptDownloads: true });
    await k.route(u => u.origin !== ursprung, r => r.abort()); return k;
  }
  /* Playwright gibt evaluate keine Frist: wartet die Seite auf etwas, das nie kommt, stand die Probe 14 Minuten ohne ein Wort (CI, 28.12.2026). */
  const FRIST = 90000;
  function mitSpur(page) {
    for (const art of ['goto', 'reload', 'evaluate', 'click', 'fill', 'waitForFunction', 'waitForSelector', 'waitForNavigation', 'close']) {
      const echt = page[art].bind(page); page[art] = (...a) => { const was = art + ' ' + String(a[0] ?? '').replace(/\s+/g, ' ').slice(0, 160); f.spur.push(was); if (f.spur.length > 12) f.spur.shift(); const p = echt(...a); if (art !== 'evaluate' && art !== 'close') return p;
        let uhr; return Promise.race([p, new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('keine Antwort nach ' + FRIST / 1000 + ' s: ' + was + ' · zuletzt geholt: ' + JSON.stringify(f.holen.slice(-5)))), FRIST); })]).finally(() => clearTimeout(uhr)); };
    } return page;
  }
  async function oeffne(k, url = PRO, { bereit = true } = {}) {
    const page = mitSpur(await k.newPage()), fehler = []; page.on('pageerror', e => fehler.push(e.message)); page.__fehler = fehler;
    await page.goto(url); if (bereit) await fertig(page, url.startsWith(PRO)); return page;
  }
  async function fertig(page, pro = true) { await page.waitForFunction(() => window.__wfpdf && window.PDFLib, null, { timeout: 30000 }); if (pro) await page.waitForSelector('#wppLeiste .wpp-k', { timeout: 15000 }); await page.waitForTimeout(300); }
  /** Warten, bis der Service Worker der Seite sie bedient und die Schale vollständig liegt. */
  const bedient = page => page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated', null, { timeout: 60000 });
  return { f, browser, server, ursprung, PRO, BAS, NACH, profil, oeffne, fertig, bedient };
}
