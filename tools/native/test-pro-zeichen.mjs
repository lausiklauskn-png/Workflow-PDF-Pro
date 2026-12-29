// tools/native/test-pro-zeichen.mjs — Lämpchen, Diskette und Datum der Sicherung (native/pro-zeichen.*) im echten Chromium, ohne die App.
// Byte-gleich in jeder App, die den Baustein übernimmt (Pin native/pro-zeichen-herkunft.json). Rückgabe: 0 grün · 1 ROT · 2 nicht lauffähig.
//   node tools/native/test-pro-zeichen.mjs          BAUSTEIN=<Ordner> nimmt eine andere Kopie (Gegenprobe)
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ORT = process.env.BAUSTEIN || join(resolve(dirname(fileURLToPath(import.meta.url)), '..', '..'), 'native'), require = createRequire(import.meta.url);
let pw; for (const n of ['playwright-core', 'playwright', '@playwright/test']) { try { pw = require(n); break; } catch { /* nächstes */ } } if (!pw) { console.log('nicht lauffähig: playwright(-core) fehlt'); process.exit(2); }
const CHROMIUM = [process.env.WFP_CHROMIUM, process.env.CHROMIUM, '/opt/pw-browsers/chromium'].find(p => p && existsSync(p)), opt = { headless: true, args: ['--no-sandbox'], ...(CHROMIUM ? { executablePath: CHROMIUM } : {}) };
let gruen = 0, rot = 0; const ok = (n, c, i) => { if (c) { gruen++; console.log('  ✓ ' + n); } else { rot++; console.log('  ✗ ROT: ' + n + (i !== undefined ? '  — ' + JSON.stringify(i) : '')); } };
const SEITE = '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="/pro-zeichen.css"><script src="/pro-zeichen.js"></script></head><body><form id="f"></form></body></html>';
const server = createServer(async (q, r) => { const p = q.url.split('?')[0]; try { if (p === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(SEITE); } const b = await readFile(join(ORT, p)); r.setHeader('content-type', p.endsWith('.css') ? 'text/css' : 'text/javascript'); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(g => server.listen(0, '127.0.0.1', g)); const URL_ = `http://127.0.0.1:${server.address().port}/`;
const browser = await pw.chromium.launch(opt);
try {
  for (const lang of ['de', 'en', 'ru', 'ar']) {
    const p = await browser.newPage({ viewport: { width: 280, height: 653 } }), fehler = []; p.on('pageerror', e => fehler.push(e.message)); await p.goto(URL_);
    await p.evaluate(l => { document.documentElement.lang = l; if (l === 'ar') document.documentElement.dir = 'rtl'; const s = window.__s = { art: 'aus', prozent: 0, grund: '' }, tat = window.__tat = [], z = window.__z = {}; window.__da = false;
      const S = (n, a) => (...x) => { tat.push([n, ...x].join(' ')); if (a) s.art = a; z.x?.zeigen(); };
      z.x = ProZeichen.sinn({ stand: () => s, liegtDa: async () => window.__da, einschalten: l => { tat.push('an ' + l); s.art = l ? 'laedt' : 'bereit'; z.x.zeigen(); }, ausschalten: S('aus', 'aus'), anhalten: S('halt', 'bereit'), nochmal: S('nochmal', 'laedt'), toast: t => tat.push('T ' + t), freierPlatz: async () => window.__frei ?? 9e9, ablageZu: () => !!window.__zu, nachsehen: async () => { tat.push('sehen'); return !!window.__zu; } });
      document.getElementById('f').append(z.x.knopf); }, lang);
    const K = '.pz-sinn', art = () => p.getAttribute(K, 'data-sinn'), tat = () => p.evaluate(() => { const x = __tat.filter(t => !t.startsWith('T ')); __tat.length = 0; return x.join('|'); }), wahl = async w => { await p.click(`[data-pz-wahl="${w}"]`); }, setzen = x => p.evaluate(x => { Object.assign(__s, x); __z.x.zeigen(); }, x);
    await p.click(K); const text = await p.locator('.pz-frage').innerText(); ok(lang + ' Frage mit Größe und Herkunft', /135/.test(text) && /family-projekt\.de/.test(text) && /Hugging Face/.test(text), text);
    const lage = await p.evaluate(() => [...document.querySelectorAll('.pz-frage, .pz-frage button')].map(e => { const r = e.getBoundingClientRect(); return { drin: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, h: r.height, k: e.tagName === 'BUTTON' }; }));
    ok(lang + ' Frage bei 280 px ganz im Bild, Knöpfe 44 px', lage.every(x => x.drin && (!x.k || x.h >= 44)), lage);
    await wahl('nein'); ok(lang + ' Nein tut nichts', await tat() === '' && await art() === 'aus'); await p.click(K); await p.keyboard.press('Escape'); await p.waitForSelector('.pz-frage', { state: 'detached' }); ok(lang + ' Esc tut nichts', await tat() === '' && await art() === 'aus');
    await p.click(K); await wahl('ja'); ok(lang + ' Laden erst nach der Zustimmung', await tat() === 'an true' && await art() === 'laedt');
    await setzen({ art: 'fehler', grund: 'Netz weg' }); await p.click(K); { const x = await p.locator('.pz-frage p').innerText(); ok(lang + ' Fehler: kurzer Satz in der Sprache der App, kein Technik-Satz', { de: /ließ sich nicht laden/, en: /could not be loaded/, ru: /Не удалось загрузить/, ar: /تعذّر تحميل/ }[lang].test(x) && !/Netz weg/.test(x) && x.length < 90, x); } await p.keyboard.press('Escape'); await p.waitForSelector('.pz-frage', { state: 'detached' }); await tat(); await setzen({ art: 'laedt' });
    if (lang === 'de') {
      await setzen({ prozent: 45 }); ok('Ring zeigt den Stand', await p.evaluate(() => document.querySelector('.pz-sinn').style.getPropertyValue('--p')) === '45%' && /45 %/.test(await p.getAttribute(K, 'aria-label')));
      await p.click(K); ok('Tippen beim Laden bricht nichts ab', await tat() === '' && await art() === 'laedt'); await setzen({ art: 'bereit' }); await p.click(K); ok('an: Tipp schaltet aus', await tat() === 'aus');
      await p.evaluate(() => { __da = true; }); await p.click(K); ok('Modell da: keine Frage', await tat() === 'an false' && await p.locator('.pz-frage').count() === 0);
      await setzen({ art: 'ordnet', prozent: 25 }); await p.click(K); await wahl('weiter'); ok('Einordnen läuft weiter', await tat() === ''); await p.click(K); await wahl('halt'); ok('Anhalten', await tat() === 'halt');
      await setzen({ art: 'fehler' }); await p.click(K); await wahl('nochmal'); ok('Erneut versuchen', await tat() === 'nochmal');
      await setzen({ art: 'aus' }); await p.evaluate(() => { __da = false; __zu = true; }); await p.click(K); await wahl('sehen'); await p.waitForSelector('.pz-frage'); ok('Ablage weg: nachsehen statt laden', await tat() === 'sehen' && /Immer noch nicht/.test(await p.locator('.pz-frage').innerText()));
      await p.evaluate(() => { __zu = false; __da = true; }); await wahl('sehen'); await p.waitForFunction(() => __s.art === 'bereit'); ok('Ablage wieder da: an, ohne zu laden', await tat() === 'sehen|an false');
      await setzen({ art: 'aus' }); ok('von selbst nur mit dem Modell vom Gerät', await p.evaluate(() => __z.x.einschaltenVonSelbst()) === true && await tat() === 'an false'); await setzen({ art: 'aus' }); await p.evaluate(() => { __da = false; }); ok('ohne Modell nie von selbst', await p.evaluate(() => __z.x.einschaltenVonSelbst()) === false && await tat() === '');
      for (const [n, tun, re] of [['zu wenig Platz', () => { __frei = 200e6; }, /noch 200 MB/], ['kein Netz', () => { __frei = 9e9; Object.defineProperty(navigator, 'onLine', { value: false, configurable: true }); }, /nicht im Internet/], ['wenig Arbeitsspeicher', () => { Object.defineProperty(navigator, 'deviceMemory', { value: 1, configurable: true }); }, /Arbeitsspeicher/]]) {
        await p.evaluate(tun); await p.click(K); const s = await p.locator('.pz-frage').innerText(); ok(n + ': Grund statt Laden', re.test(s) && await p.locator('[data-pz-wahl="ja"]').count() === 0, s); await wahl('ok'); ok(n + ': nichts geladen', await tat() === ''); }
      const d = await p.evaluate(() => { const k = ProZeichen.diskette(null, { faellig: true, tage: 19 }); document.body.append(k); const rot = getComputedStyle(k).color, n = k.getAttribute('aria-label'); ProZeichen.diskette(k, {}); return [rot, n, getComputedStyle(k).color !== rot, k.getAttribute('aria-label'), k.textContent]; });
      ok('Diskette: rot, wenn fällig, sonst grau; kein Text', d.join('|') === 'rgb(209, 31, 23)|Jetzt sichern · Sicherung: 19 Tage alt|true|Sichern|', d);
    }
    ok(lang + ' ohne Fehler', !fehler.length, fehler); await p.close();
  }
} finally { await browser.close(); }

/* Datum der Sicherung: die App endet hart (SIGKILL, wie beim Aktualisieren) – echter Browser mit eigenem Profil */
const profil = await mkdtemp(join(tmpdir(), 'pz-')), N = { datenbank: 'ProbeSicherung1', schluessel: 'probe_zuletzt' }, ALT = '2026-12-09T10:00:00.000Z', NEU = '2026-12-28T19:28:00.000Z';
const auf = async () => { const c = await pw.chromium.launchPersistentContext(profil, opt), p = c.pages()[0] || await c.newPage(); await p.goto(URL_); return { c, p }; }, lies = p => p.evaluate(k => localStorage.getItem(k), N.schluessel), nach = p => p.evaluate(n => ProZeichen.gesichert(n).nachsehen(), N);
// Hauptprozess des Browsers mit genau diesem Profil (Linux). Nicht über SingletonLock: die schlanke Fassung ohne Fenster legt die Datei nicht an
const pidVon = ordner => { for (const n of readdirSync('/proc')) { if (!/^\d+$/.test(n)) continue; try { const a = readFileSync('/proc/' + n + '/cmdline', 'utf8').split('\0'); if (a.includes('--user-data-dir=' + ordner) && !a.some(x => x.startsWith('--type='))) return Number(n); } catch { /* Prozess schon weg */ } } return 0; };
const hart = async c => { const pid = pidVon(profil); if (!pid) throw new Error('Prozess des Browsers nicht gefunden'); process.kill(pid, 'SIGKILL'); await Promise.race([c.close().catch(() => {}), new Promise(r => setTimeout(r, 1500))]); await rm(join(profil, 'SingletonLock'), { force: true }); };
try {
  let { c, p } = await auf(); await p.evaluate(([k, a]) => localStorage.setItem(k, a), [N.schluessel, ALT]); ok('Bestand einer älteren Fassung (nur localStorage) bleibt, wie er ist', await nach(p) === false && await lies(p) === ALT); await c.close();
  ({ c, p } = await auf()); ok('Update: das alte Datum ist da', await lies(p) === ALT); ok('gemerkt, wenn merken() fertig ist', await p.evaluate(([n, x]) => ProZeichen.gesichert(n).merken(x), [N, NEU]) === true); await hart(c);
  ({ c, p } = await auf()); const vorher = await lies(p), geholt = await nach(p); ok('gleich nach dem Sichern hart beendet: das neue Datum steht da (localStorage allein: ' + (vorher === NEU ? 'hatte es' : 'hatte es verloren') + ')', await lies(p) === NEU && geholt === (vorher !== NEU), [vorher, geholt]);
  await p.evaluate(([k, x]) => localStorage.setItem(k, x), [N.schluessel, '2027-01-05T08:00:00.000Z']); ok('ein jüngeres Datum im localStorage wird nie zurückgesetzt', await nach(p) === false && await lies(p) === '2027-01-05T08:00:00.000Z'); await c.close();
} finally { await rm(profil, { recursive: true, force: true }).catch(() => {}); server.close(); }
console.log(`${gruen} grün, ${rot} rot`); process.exit(rot ? 1 : 0);
