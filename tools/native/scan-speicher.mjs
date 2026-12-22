// Arbeitsspeicher und Zeit der Scan-Ansicht: ANZAHL Fotos mit KANTE px (lange Seite) aufnehmen und als PDF ausgeben. Gemessen wird der
// Renderer (VmRSS alle 100 ms). Kein Teil der CI. ANZAHL=20 KANTE=4032 (12 MP) | 8165 (50 MP); GERAET=4 stellt navigator.deviceMemory; WWW=<Bündel>
import { mkdtemp, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { umgebung } from './bibliothek-umgebung.mjs';
import { SCAN_FOTO } from './scan-foto.mjs';
const N = +(process.env.ANZAHL || 20), KANTE = +(process.env.KANTE || 4032), ordner = await mkdtemp(join(tmpdir(), 'wpp-sp-'));
let u = await umgebung(null, process.env.WWW ? { www: process.env.WWW } : {});
{ const { page } = await u.seite({ breite: 1000, hoehe: 700 }); await page.evaluate(SCAN_FOTO);
  for (let i = 1; i <= Math.min(N, 3); i++) { const b = await page.evaluate(async o => { const f = await scanFoto(o), d = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let k = 0; k < d.length; k += 32768) s += String.fromCharCode.apply(null, d.subarray(k, k + 32768)); return btoa(s); }, { kante: KANTE, nr: i }); await writeFile(join(ordner, i + '.jpg'), Buffer.from(b, 'base64')); } await u.browser.close(); }
for (let i = 4; i <= N; i++) await writeFile(join(ordner, i + '.jpg'), await readFile(join(ordner, ((i - 1) % 3 + 1) + '.jpg')));
u = await umgebung(null, process.env.WWW ? { www: process.env.WWW } : {});
const rss = async () => { let m = 0; for (const p of await readdir('/proc')) if (/^\d+$/.test(p)) try { const c = await readFile(`/proc/${p}/cmdline`, 'utf8'); if (!c.includes('--type=renderer') || !c.includes('playwright')) continue; const v = +(/VmRSS:\s+(\d+)/.exec(await readFile(`/proc/${p}/status`, 'utf8')) || [])[1]; m = Math.max(m, v / 1024); } catch {} return Math.round(m); };
let spitze = 0, an = true; const waechter = (async () => { while (an) { spitze = Math.max(spitze, await rss()); await new Promise(r => setTimeout(r, 100)); } })();
const { page, fehler } = await u.seite({ breite: 1000, hoehe: 700, vorher: { wpp_ocr_v1: process.env.OCR ? 'an' : 'aus' } });
if (process.env.GERAET) await page.evaluate(g => Object.defineProperty(navigator, 'deviceMemory', { get: () => g }), +process.env.GERAET);
await page.evaluate(() => window.__wfpdf.dlg.scanStarten('neu')); await page.waitForSelector('.scan.wpp-scan'); const leer = await rss(); spitze = 0;
let t = Date.now(); await page.setInputFiles('.scan [data-in-galerie]', Array.from({ length: N }, (_, i) => join(ordner, (i + 1) + '.jpg')));
await page.waitForFunction(n => { const s = WFP.Scanner.zustand().seiten; return s.length === n && s.every(x => x.ecken); }, N, { timeout: 600000 }); await page.waitForTimeout(1500);
console.log(JSON.stringify({ N, KANTE, leer, aufnahmeSpitze: spitze, danach: await rss(), sek: (Date.now() - t) / 1000 })); spitze = 0; t = Date.now();
const e = await page.evaluate(async () => { const b = await WPPScanAnsicht.pdfBauen(() => {}); return { mb: +(b.length / 1048576).toFixed(1), dpi: [...new Set(WPPScanAnsicht.letzte.seiten.map(s => s.dpi))] }; });
console.log(JSON.stringify({ ...e, bauenSpitze: spitze || null, danach: await rss(), sek: (Date.now() - t) / 1000, fehler })); an = false; await waechter; await u.browser.close(); await rm(ordner, { recursive: true }); process.exit(0);
