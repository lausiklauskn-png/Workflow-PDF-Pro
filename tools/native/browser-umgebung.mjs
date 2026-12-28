// Umgebung der Proben zur Browser-App „Workflow PDF“: die echte Adresse (https://lausiklauskn-png.github.io), im Browser auf einen Server hier umgelenkt.
// Nur unter https meldet die alte App ihren Service Worker an. Unter /Workflow-PDF/ liegt, was gerade „ausgeliefert“ ist (f.app: alte App = der Kern
// byte-gleich, oder www-browser), unter /Workflow-PDF-Pro/ die Pro-Web-Version (www-pwa), dazu eine erfundene Nachbar-App. Kein Netz nach draußen, nur Erfundenes.
import { createServer } from 'node:https';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.pdf': 'application/pdf', '.webp': 'image/webp' };
export const ALT = join(root, 'upstream/workflow-pdf'), NEU = resolve(process.env.BROWSER_APP || join(root, 'www-browser')), PRO = resolve(process.env.PWA || join(root, 'www-pwa'));
export const URSPRUNG = 'https://lausiklauskn-png.github.io', APP = URSPRUNG + '/Workflow-PDF/', PROWEB = URSPRUNG + '/Workflow-PDF-Pro/', NACHBAR = URSPRUNG + '/nachbar/';
export const DEMO = join(root, 'native/demo');
export async function umgebung(t) {
  // f.app: Ordner unter /Workflow-PDF/; f.aus: Netz weg; f.stockt(pfad): diese Datei kommt nie an; f.geholt: Zahl der Abrufe; f.einmal: diese Seite statt index.html, genau einmal
  const f = { app: ALT, pro: PRO, aus: false, stockt: null, geholt: 0 }, tmp = mkdtempSync(join(tmpdir(), 'wpdf-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=lausiklauskn-png.github.io', '-keyout', join(tmp, 'k'), '-out', join(tmp, 'c')], { stdio: 'ignore' });
  const server = createServer({ key: readFileSync(join(tmp, 'k')), cert: readFileSync(join(tmp, 'c')) }, async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, URSPRUNG).pathname); f.geholt++;
    if (f.aus) return req.socket.destroy();
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.statusCode = 405; return res.end('405 Not Allowed'); }
    try {
      if (p === '/nachbar/') { res.setHeader('Content-Type', 'text/html'); return res.end('<!doctype html><title>Nachbar</title>'); }
      const [w, rest] = p.startsWith('/Workflow-PDF-Pro/') ? [f.pro, p.slice(18)] : p.startsWith('/Workflow-PDF/') ? [f.app, p.slice(14)] : []; if (!w) throw Error();
      if (w === f.app && f.stockt?.(rest)) return req.socket.destroy();
      if (w === f.app && !rest && f.einmal) { const s = f.einmal; f.einmal = null; res.setHeader('Content-Type', 'text/html; charset=utf-8'); return res.end(s); }
      let d = resolve(w, './' + rest); if (d !== w && !d.startsWith(w + '/')) throw Error(); if ((await stat(d)).isDirectory()) d = join(d, 'index.html');
      const b = await readFile(d); res.setHeader('Content-Type', TYP[extname(d)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'max-age=0'); res.end(b);
    } catch { res.statusCode = 404; res.end('404'); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); rmSync(tmp, { recursive: true, force: true }); });
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--ignore-certificate-errors', '--no-proxy-server', '--host-resolver-rules=MAP lausiklauskn-png.github.io:443 127.0.0.1:' + server.address().port + ',MAP * ~NOTFOUND,EXCLUDE 127.0.0.1'] });
  t.after(() => browser.close());
  async function profil({ breite = 1280, hoehe = 800, lang = 'de' } = {}) { return browser.newContext({ viewport: { width: breite, height: hoehe }, locale: lang, ignoreHTTPSErrors: true, acceptDownloads: true }); }
  async function oeffne(k, url = APP) { const p = await k.newPage(); p.__fehler = []; p.on('pageerror', e => p.__fehler.push(e.message)); await p.goto(url); await bereit(p); return p; }
  /** Welche App läuft gerade? 'alt' | 'neu' | 'pro' – wartet, bis sie bedienbar ist und kein Neuladen mehr ansteht */
  async function bereit(p) {
    for (let i = 0; ; i++) {
      try { await p.waitForFunction(() => document.readyState === 'complete' && window.__wfpdf && window.PDFLib && (!window.WPPWeb || document.querySelector('#wppLeiste .wpp-k')), null, { timeout: 25000 }); await p.waitForTimeout(400); return await art(p); }
      catch (e) { if (i > 3 || !/navigat|destroyed|detached/i.test(e.message)) throw e; }
    }
  }
  const art = p => p.evaluate(() => (!window.WPPWeb ? 'alt' : window.WPPWeb.vorsatz === 'wpp-web:' ? 'pro' : 'neu'));
  return { f, browser, server, profil, oeffne, bereit, art };
}
/** Erst warten, bis tun() in der Seite wahr liefert (auch async), sonst Fehler mit was. */
export async function bis(p, tun, arg, was = String(tun).slice(0, 80), frist = 25000) { const ende = Date.now() + frist; for (;;) { let r = false; try { r = await p.evaluate(tun, arg); } catch (e) { if (!/navigat|destroyed/i.test(e.message)) throw e; } if (r) return r; if (Date.now() > ende) throw new Error('nicht eingetreten: ' + was); await p.waitForTimeout(100); } }
/** Erfundene PDFs einlesen wie von Hand, optional in einen Ordner */
export async function einlesen(p, namen, ordner = null) {
  const l = await Promise.all(namen.map(async n => ({ n, b: (await readFile(join(DEMO, n))).toString('base64') })));
  return p.evaluate(async ({ l, ordner }) => {
    const f = l.map(x => new File([Uint8Array.from(atob(x.b), c => c.charCodeAt(0))], x.n, { type: 'application/pdf' }));
    const neu = await __wfpdf.importDateien(f, ordner, { still: true }); await __wfpdf.ladeBibliothek(); return (neu || []).map(d => d.id);
  }, { l, ordner });
}
/** Alles aus einer Datenbank des Browsers, roh (ohne die Trennung der Apps): von der Nachbarseite aus gelesen. Bytes als Prüfsumme. */
export async function abzug(k, db) {
  const p = await k.newPage(); await p.goto(NACHBAR);
  const r = await p.evaluate(async db => {
    if (!(await indexedDB.databases()).some(d => d.name === db)) return null;
    const d = await new Promise((j, n) => { const q = indexedDB.open(db); q.onsuccess = () => j(q.result); q.onerror = () => n(q.error); }), aus = {};
    const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
    const wert = async x => (x instanceof ArrayBuffer || ArrayBuffer.isView(x) ? 'bytes:' + await hex(x) : Array.isArray(x) ? Promise.all(x.map(wert)) : x && typeof x === 'object' ? Object.fromEntries(await Promise.all(Object.entries(x).map(async ([a, b]) => [a, await wert(b)]))) : x);
    for (const f of d.objectStoreNames) { const s = d.transaction(f).objectStore(f), [k, v] = await Promise.all([s.getAllKeys(), s.getAll()].map(q => new Promise(j => { q.onsuccess = () => j(q.result); }))); aus[f] = Object.fromEntries(await Promise.all(k.map(async (x, i) => [String(x), await wert(v[i])]))); }
    d.close(); return aus;
  }, db); await p.close(); return r;
}
export const roh = async (k, tun, arg) => { const p = await k.newPage(); await p.goto(NACHBAR); const r = await p.evaluate(tun, arg); await p.close(); return r; };
