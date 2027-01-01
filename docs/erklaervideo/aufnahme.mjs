// Erklärvideo Workflow PDF Pro (Klaus 2027-01-01: „neue Bildschirmfotos … mit dem Finger … im selben Stil“).
// Die ECHTE App (www-Bau dieses Depots) läuft auf der Bühne (buehne.html, aus Workfloh-PDF-Page übernommen), die
// Comic-Hand fährt zu echten Knöpfen, jeder Klick ist ein echter Mausklick. Alle Dokumente sind erfunden
// (native/demo/). Tresor und Gerätefunktionen sind nachgestellt (tools/native/ablage-stellen.mjs), weil im Browser
// kein Android läuft.
//
//   npm run build:web
//   node docs/erklaervideo/foto-bauen.mjs                 einmal: das „Kamera-Foto“ für die Scan-Szene
//   node docs/erklaervideo/aufnahme.mjs                   ganzes Video
//   node docs/erklaervideo/aufnahme.mjs --nur=a,b         einzelne Szenen
//   node docs/erklaervideo/aufnahme.mjs --dev [--nur=…]   ohne Aufnahme: Standbild bei jedem Bandtext (zum Bauen)
// Danach: MUSIK=… node docs/erklaervideo/schnitt.mjs quer
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { starteServer } from './server.mjs';
import { ortStellen } from '../../tools/native/ablage-stellen.mjs';

const HIER = path.dirname(fileURLToPath(import.meta.url));
const WURZEL = path.resolve(HIER, '../..');
const APP = path.resolve(process.env.APP || path.join(WURZEL, 'www'));
const VERSION = JSON.parse(fs.readFileSync(path.join(WURZEL, 'package.json'), 'utf8')).version;
const dev = process.argv.includes('--dev');
const NUR = (process.argv.find(a => a.startsWith('--nur=')) || '').slice(6).split(',').filter(Boolean);
const NAME = dev ? 'dev' : NUR.length ? 'probe' : 'quer';
const W = 1920, H = 1080;
const ZIEL = path.join(HIER, '_roh', NAME);
if (!dev) fs.rmSync(ZIEL, { recursive: true, force: true }); fs.mkdirSync(path.join(ZIEL, 'bilder'), { recursive: true });
const FOTO = path.join(HIER, '_roh/foto.jpg');
const DEMO = path.join(WURZEL, 'native/demo');
const LISTE = JSON.parse(fs.readFileSync(path.join(DEMO, 'demo.json'), 'utf8'));

const { srv, url } = await starteServer(HIER, APP);
const browser = await chromium.launch({ executablePath: process.env.WFP_CHROMIUM || undefined, env: { ...process.env, LANG: 'de_DE.UTF-8', LANGUAGE: 'de', LC_ALL: 'de_DE.UTF-8' },   // Datumsfelder als TT.MM.JJJJ (--lang allein reicht nicht, gemessen)
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'de-DE' });
await ctx.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort());   // nichts geht ins Netz
// Der Copilot baut sich nur im obersten Fenster auf; auf der Bühne läuft die App in einem Rahmen. Nur für die Aufnahme
// fällt diese eine Bedingung weg (die Datei im Bau bleibt unverändert).
await ctx.route('**/app/native/pro-copilot.js*', async r => { const q = fs.readFileSync(path.join(APP, 'native/pro-copilot.js'), 'utf8'); if (!q.includes('|| window !== window.top')) throw new Error('pro-copilot.js: Bedingung für den Rahmen nicht gefunden'); await r.fulfill({ contentType: 'text/javascript', body: q.replace('|| window !== window.top', '') }); });
// Gestellte Android-Hülle, nur im Rahmen der App: Ablage im Tresor (entsperrt), Version, Teilen
await ctx.addInitScript(`if (location.pathname.startsWith('/app/')) {
  (${String(ortStellen).replace("'Erfundene Ablage'", "'Workflow PDF Pro'").replace("'1.0.30'", `'${VERSION}'`)})('tresor');
  const P = window.Capacitor.Plugins;
  P.WorkflowFiles.appInfo = async () => ({ version: '${VERSION}' });
  P.WorkflowUpdates = { check: async () => ({ status: 'current', version: '${VERSION}', installiert: '${VERSION}' }), openDownload: async () => ({}) };
  P.WorkflowVault.tresorZustand = async () => ({ gewaehlt: true, eingezogen: true, vorhanden: true, erreichbar: true, offen: true, pruefung: 'PASST' });
  window.__geteilt = [];
  P.WorkflowFiles.share = async d => { window.__geteilt.push(d && d.name); return {}; };
}`);
// Übersetzer und Spracherkennung gibt es im Test-Browser nicht: die Übersetzungen des Beispielformulars sind von Hand
// geschrieben (uebersetzung.json, wie im bisherigen Video, Klaus 2026-09-28), gesprochen wird über window.__sag.
const UE = JSON.parse(fs.readFileSync(path.join(HIER, 'uebersetzung.json'), 'utf8'));
await ctx.addInitScript(W => {
  if (!location.pathname.startsWith('/app/')) return;
  self.Translator = {
    availability: async ({ sourceLanguage: a, targetLanguage: b }) => a === b ? 'unavailable' : 'available',
    create: async ({ sourceLanguage: a, targetLanguage: b }) => ({
      translate: async t => { await new Promise(r => setTimeout(r, 45)); const w = W[a + '>' + b] || {}; return w[t] != null ? w[t] : t; },
      destroy() {} }) };
  window.__rec = [];
  class Erk { constructor() { window.__rec.push(this); } start() { setTimeout(() => this.onstart && this.onstart({}), 10); } stop() { setTimeout(() => this.onend && this.onend(), 20); } abort() {} }
  window.SpeechRecognition = Erk; window.webkitSpeechRecognition = Erk;
  window.__sag = (t, fertig) => { const r = window.__rec[window.__rec.length - 1]; const a = [{ transcript: t }]; a.isFinal = !!fertig; r.onresult({ resultIndex: 0, results: [a] }); };
  window.__ereignis = n => { const r = window.__rec[window.__rec.length - 1]; r['on' + n] && r['on' + n]({}); };
}, UE);
const page = await ctx.newPage();
page.on('pageerror', e => console.log('  [Seitenfehler]', String((dev && e.stack) || e).slice(0, dev ? 900 : 200)));
page.on('console', m => { if (m.type() === 'error' && !/too small to scale|cannot be recognized|ERR_FAILED|Failed to load resource/.test(m.text())) console.log('  [Konsole]', m.text().slice(0, 200)); });
await page.goto(`${url}/buehne.html?w=${W}&h=${H}&aw=1024&ah=640&z=1.25`);
await page.waitForFunction(() => window.__bereit);
await page.evaluate(u => B.laden(u), `${url}/app/index.html`);
const app = page.frames().find(f => f.url().includes('/app/'));
await app.waitForFunction(() => window.__wfpdf && window.WFPNativeVault && !WFPNativeVault.gate.blocked, null, { timeout: 60000 });
await app.waitForSelector('#wppLeiste .wpp-k', { timeout: 30000 });
await app.waitForFunction(() => window.PDFLib);

// ── Vorbereitung (nicht im Bild): die Demo-Dokumente als gewöhnliche Dokumente in ihre Ordner ──
const inApp = (fn, arg) => app.evaluate(([fn, arg]) => { const p = (0, eval)('(' + fn + ')')(arg); (window.__haelt ??= new Set()).add(p); return p.finally(() => window.__haelt.delete(p)); }, [String(fn), arg]);
async function einlesen(dateien, ordner) {
  const daten = dateien.map(d => ({ name: d.name, b64: fs.readFileSync(path.join(DEMO, d.datei)).toString('base64') }));
  await inApp(async ([daten, o]) => {
    const files = daten.map(d => new File([Uint8Array.from(atob(d.b64), c => c.charCodeAt(0))], d.name + '.pdf', { type: 'application/pdf' }));
    await window.__wfpdf.importDateien(files, o, { still: true });
  }, [daten, ordner]);
}
const SPAETER = ['stapel-3-briefe.pdf', 'formular-bewohnerparken-leer.pdf'];   // kommen erst im Film dazu
for (const o of LISTE.ordner) await einlesen(LISTE.dokumente.filter(d => d.ordner === o && !SPAETER.includes(d.datei)), o);
await page.waitForTimeout(1500);

// ── Aufnahme: CDP-Screencast, jedes Bild mit seinem Zeitstempel ──
const cdp = await ctx.newCDPSession(page);
const bilder = []; let nr = 0, laeuft = false;
cdp.on('Page.screencastFrame', async f => {
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  if (!laeuft) return;
  const datei = `b${String(nr++).padStart(6, '0')}.jpg`;
  fs.writeFileSync(path.join(ZIEL, 'bilder', datei), Buffer.from(f.data, 'base64'));
  bilder.push({ datei, t: f.metadata.timestamp });
});
const start = async () => { if (dev) return; laeuft = true; await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W, maxHeight: H, everyNthFrame: 1 }); };
const stop = async () => { if (dev) return; await cdp.send('Page.stopScreencast'); laeuft = false; };
const t0 = () => page.evaluate(() => performance.timeOrigin + performance.now());

// ── Werkzeuge fürs Drehbuch ──
let szeneJetzt = '', bildNr = 0;
const warte = ms => page.waitForTimeout(dev ? Math.min(ms, 350) : ms >= 1000 ? ms * 0.8 : ms);   // Ruhepausen um ein Fünftel kürzer (Länge um 5 Minuten)
const fest = ms => page.waitForTimeout(ms);   // Wartezeit, die auch beim Bauen gilt (die App braucht sie)
const foto = async n => { if (dev) { await page.waitForTimeout(450); await page.screenshot({ path: path.join(ZIEL, `${szeneJetzt}-${String(++bildNr).padStart(2, '0')}${n ? '-' + n : ''}.jpg`), type: 'jpeg', quality: 70 }); } };
const texte = [];   // wann welcher Bandtext kam (kurz.mjs sucht seine Ausschnitte danach)
const text = async html => { await foto(); texte.push({ t: Date.now() / 1000, szene: szeneJetzt, html }); await page.evaluate(h => B.text(h), html); };
const kapitel = (n, t) => page.evaluate(([n, t]) => B.kapitel(n, t), [n, t]);
const rect = sel => page.evaluate(s => B.rect(s), sel);
async function warteAuf(sel, ms = 30000) { await app.waitForSelector(sel, { state: 'visible', timeout: ms }); }
async function insBild(sel) {
  const bewegt = await app.evaluate(s => {
    const el = document.querySelector(s); const r = el.getBoundingClientRect();
    let p = el.parentElement, aussen = r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth;
    while (p && !aussen) {
      const q = p.getBoundingClientRect();
      if (p.scrollHeight > p.clientHeight + 2 && (r.top < q.top || r.bottom > q.bottom)) aussen = true;
      if (p.scrollWidth > p.clientWidth + 2 && (r.left < q.left || r.right > q.right)) aussen = true;
      p = p.parentElement;
    }
    if (aussen) el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' });
    return aussen;
  }, sel);
  if (bewegt) await fest(900);
}
const handZu = (x, y, ms, haelt) => page.evaluate(a => B.handZu(...a), [x, y, ms, haelt]);
const handWeg = () => page.evaluate(() => B.handWeg());
// Hand fährt hin (Fingerspitze etwas unter die Mitte), drückt, echter Klick
async function tippe(sel, { vorher = 250, nachher = 700, dx = 0, dy = 0, fx = 0.5, fy = 0.62, doppelt = false, rollen = true } = {}) {
  await warteAuf(sel);
  if (rollen) await insBild(sel);
  const r = await rect(sel);
  const x = r.x + r.w * fx + dx, y = r.y + r.h * fy + dy;
  await handZu(x, y);
  await warte(vorher);
  await page.evaluate(() => B.druck());
  if (doppelt) { await page.mouse.dblclick(x, y); } else await page.mouse.click(x, y);
  await warte(nachher);
}
// Nur zeigen (kein Klick): Hand fährt hin und bleibt
async function zeige(sel, { halten = 900, fx = 0.5, fy = 0.62, dx = 0, dy = 0 } = {}) {
  await warteAuf(sel); await insBild(sel);
  const r = await rect(sel);
  await handZu(r.x + r.w * fx + dx, r.y + r.h * fy + dy);
  await warte(halten);
}
// Ziehen in Bühnen-Koordinaten von (x,y) um (ddx,ddy)
async function zieheVon(x, y, ddx, ddy, { n = 24, halt = 500 } = {}) {
  await handZu(x, y); await warte(250);
  await page.evaluate(() => B.druck()); await page.mouse.move(x, y); await page.mouse.down();
  for (let i = 1; i <= n; i++) {
    const nx = x + ddx * i / n, ny = y + ddy * i / n;
    await handZu(nx, ny, 30, true);
    await page.mouse.move(nx, ny);
  }
  await warte(halt); await page.mouse.up(); await warte(500);
}
async function ziehe(sel, ddx, ddy, o) { await warteAuf(sel); await insBild(sel); const r = await rect(sel); await zieheVon(r.x + r.w / 2, r.y + r.h / 2, ddx, ddy, o); }
async function zieheZu(von, nach, o) { const r = await rect(von), z = await rect(nach); await zieheVon(r.x + r.w / 2, r.y + r.h / 2, z.x + z.w / 2 - r.x - r.w / 2, z.y + z.h / 2 - r.y - r.h / 2, { n: 30, halt: 600, ...o }); }
const karte = (html, rein, raus, halten, klasse) => page.evaluate(a => B.karte(...a), [html, rein, raus, dev ? Math.min(halten, 500) : halten, klasse]);
const kartenWeg = raus => page.evaluate(r => B.kartenWeg(r), raus);
const zoom = (r, f) => page.evaluate(a => B.zoom(...a), [r, f]);
const pad = (r, p) => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
async function tippeText(sel, wort, { pause = 45, rollen = true } = {}) {
  if (sel) await tippe(sel, { nachher: 250, rollen });
  for (const z of wort) { await page.keyboard.type(z); await page.waitForTimeout(dev ? 5 : pause); }
  await warte(450);
}
// Karte der Bibliothek nach Name → Selektor
async function dok(re) {
  const id = await app.evaluate(q => { const r = new RegExp(q); const d = [...document.querySelectorAll('#dokGitter .dok')].find(k => r.test(k.querySelector('.dok-name')?.textContent || '')); return d && d.dataset.id; }, re.source);
  if (!id) throw new Error('Karte fehlt: ' + re);
  return `#dokGitter .dok[data-id="${id}"]`;
}
// Knopf nach sichtbarem Text oder aria-label innerhalb eines Bereichs → eindeutige Marke data-film
let marke = 0;
async function knopf(bereich, re, { sichtbar = true } = {}) {
  const m = 'f' + (++marke);
  const ok = await app.evaluate(([b, q, m, sichtbar]) => {
    const r = new RegExp(q, 'i');
    const alle = [...document.querySelectorAll(b)].flatMap(w => [w, ...w.querySelectorAll('button, [role=button], a, label, summary, input, [data-wpp-k], [role=menuitem], [role=menuitemradio], [role=option], [role=tab]')]);
    const el = alle.find(e => (r.test((e.textContent || '').trim()) || r.test(e.getAttribute('aria-label') || '') || r.test(e.title || '')) && (!sichtbar || (e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')) && e !== document.querySelector(b) || false);
    if (!el) return false; el.dataset.film = m; return true;
  }, [bereich, re.source, m, sichtbar]);
  if (!ok) throw new Error(`Knopf fehlt: ${re} in ${bereich}`);
  return `[data-film="${m}"]`;
}
async function zurBibliothek() {
  for (let i = 0; i < 3 && await app.$('#sc-ed.on'); i++) {   // nach dem Scannen nahm die App den ersten Tipp einmal nicht an (Prüfung lief noch)
    await tippe('#wppDokKopf [data-dok-zurueck]', { nachher: 300 });
    await app.waitForSelector('#sc-bib.on', { timeout: 4000 }).catch(() => {});
  }
  await app.waitForSelector('#sc-bib.on');
  await app.evaluate(() => { const f = document.getElementById('bibSuche'); if (f && f.value) { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); f.form.requestSubmit?.(); } window.scrollTo(0, 0); });   // ein alter Suchbegriff filtert sonst die Bibliothek
  await fest(300);
  // zeigt die Bibliothek gerade nur einen Ordner, zurück zu „Alle“
  if (!/^\s*(📁)?\s*Alle/.test(await app.evaluate(() => document.querySelector('#wppOrdnerWahl .wpp-ow-t')?.textContent || 'Alle'))) {
    await tippe('#wppOrdnerWahl', { nachher: 700 }); await tippe(await knopf('body', /^Alle\s*\d*$/), { nachher: 800 });
  }
}
// Beim Bauen: kurze Liste der Elemente eines Bereichs (Kennung, Klasse, Beschriftung)
const liste = async (sel, n = 60) => console.log((await app.evaluate(([s, n]) => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).slice(0, n).map(e => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : ''} ${[...e.attributes].filter(a => /^(data-|aria-label|type|role|name)/.test(a.name) && a.value.length < 50).map(a => a.name + '=' + a.value).join(' ')} „${(e.textContent || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40)}“ @${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; }).join('\n'), [sel, n])) || '(nichts: ' + sel + ')');
// Lage einer Textzeile der offenen Seite in Bühnen-Koordinaten (aus dem Seitentext der App, Angaben in Prozent)
async function zeile(re, seite = 0) {
  const st = await app.evaluate(async ([q, seite]) => { const d = window.__wfpdf.S.doc, t = await window.WFP.DB.get('texte', d.id); const r = new RegExp(q); return ((t && t.seiten && t.seiten[seite]) || []).find(x => r.test(x[0])) || null; }, [re.source, seite]);
  if (!st) throw new Error('Zeile fehlt: ' + re);
  const c = await rect(`#sc-ed .seite:nth-of-type(${seite + 1}) canvas`) || await rect('#sc-ed .seite canvas');
  return { x: c.x + c.w * st[1] / 100, y: c.y + c.h * st[2] / 100, w: c.w * st[3] / 100, h: c.h * st[4] / 100, text: st[0] };
}
// Feld des offenen Formulars nach Bezeichnung → Selektor
async function feld(re, { x } = {}) {
  const id = await app.evaluate(([q, x]) => { const r = new RegExp(q); const fs = window.__wfpdf.S.doc.fields.filter(f => r.test(f.label)); fs.sort((a, b) => x == null ? 0 : Math.abs(a.x - x) - Math.abs(b.x - x)); return fs[0] && fs[0].id; }, [re.source, x]);
  if (!id) throw new Error('Feld fehlt: ' + re);
  return `.feld[data-id="${id}"]`;
}
// Rollt die offene Seite so, dass die Zeile auf Bühnenhöhe zielY steht; liefert die neue Lage
async function zeileInsBild(re, zielY = 430, seite = 0) {
  let z = await zeile(re, seite);
  const d = (z.y - zielY) / 1.25;
  if (Math.abs(d) > 12) { await app.evaluate(d => { let p = document.querySelector('#sc-ed .seite'); while (p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement; (p || document.scrollingElement).scrollBy({ top: d, behavior: 'smooth' }); }, d); await fest(900); z = await zeile(re, seite); }
  return z;
}
// Kästchen nach Lage (in % der Seite): die App benennt ein Kästchen nach dem Text LINKS davon, das Kästchen vor
// „Hauptwohnsitz“ heißt darum „Kästchen 1.5“ und das Feld namens „Hauptwohnsitz“ liegt auf „Nebenwohnsitz“.
async function kaestchen(x, y, seite = 0) {
  const id = await app.evaluate(([x, y, p]) => { const fs = window.__wfpdf.S.doc.fields.filter(f => f.type === 'check' && f.page === p); fs.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y)); const f = fs[0]; return f && Math.hypot(f.x - x, f.y - y) < 2 ? f.id : null; }, [x, y, seite]);
  if (!id) throw new Error(`Kästchen fehlt bei ${x} / ${y}`);
  return `.feld[data-id="${id}"]`;
}
// Sitzt „Familienname“ genau neben „Vorname(n)“? Zweite Feldreihe der ersten Seite: gleiche Oberkante, gleiche Höhe.
// Wirft, wenn nicht – ein schiefes Feld darf nicht noch einmal in den Film (Klaus 2027-01-01).
async function feldMessen(wo) {
  const m = await app.evaluate(() => {
    const d = window.__wfpdf.S.doc, fs = d.fields.filter(f => f.page === 0).slice().sort((a, b) => a.y - b.y || a.x - b.x);
    const reihe = fs.filter(f => Math.abs(f.y - fs[1].y) < 1.2).sort((a, b) => a.x - b.x).slice(0, 2);
    const r = f => { const e = document.querySelector(`.feld[data-id="${f.id}"]`); const q = e && e.getBoundingClientRect(); return { label: f.label, y: f.y, h: f.h, top: q && q.top, hoehe: q && q.height }; };
    return reihe.map(r);
  });
  const [a, b] = m, dy = Math.abs(a.y - b.y), dh = Math.abs(a.h - b.h), dpx = Math.abs((a.top ?? 0) - (b.top ?? 0));
  console.log(`  Feldlage ${wo}: „${a.label}“ gegen „${b.label}“ · Oberkante ${dpx.toFixed(2)} px (${dy.toFixed(3)} %), Höhe ${dh.toFixed(3)} %`);
  if (m.length < 2 || dy > 0.05 || dh > 0.05 || dpx > 0.6) throw new Error(`Feld sitzt nicht auf der Höhe des Nachbarfelds (${wo}): ${JSON.stringify(m)}`);
}
const S = { feldMessen, kaestchen, WURZEL, zeileInsBild, feld, zeile, liste, app, page, tippe, zeige, ziehe, zieheVon, zieheZu, text, kapitel, rect, warte, fest, warteAuf, karte, kartenWeg, zoom, pad, tippeText, dok, knopf, zurBibliothek, handZu, handWeg, foto, inApp, einlesen, insBild, dev, FOTO, DEMO, LISTE, VERSION };

// ── Drehbuch ──
const { SZENEN, VORHER, FOLGE } = await import('./drehbuch.mjs');
if (VORHER) await VORHER(S);
const klickBasis = await t0();
await start();
const beginn = Date.now();
const szenen = [];
try {
  const folge = NUR.length ? NUR : FOLGE;
  for (const n of folge) {
    const t = Date.now(); szenen.push({ n, t: t / 1000 }); szeneJetzt = n; bildNr = 0;
    try { await SZENEN[n](S); await foto('ende'); }
    catch (e) { console.error(`  ${n} ABGEBROCHEN:`, String(e.message || e).split('\n').slice(0, 3).join(' | ')); await page.screenshot({ path: path.join(ZIEL, `${n}-FEHLER.jpg`), type: 'jpeg', quality: 70 }); if (!dev) throw e; }
    console.log(`  ${n}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  }
} catch (e) { console.error('Drehbuch abgebrochen:', e); process.exitCode = 1; }
await page.waitForTimeout(400);
await stop();
const klicks = await page.evaluate(() => (window.__klicks || []).map(k => performance.timeOrigin + k));
fs.writeFileSync(path.join(ZIEL, 'zeiten.json'), JSON.stringify({ W, H, bilder, klicks: klicks.map(k => k / 1000), szenen, texte, tempi: [], beginn: klickBasis / 1000 }, null, 1));
console.log(`${NAME}: ${bilder.length} Bilder in ${((Date.now() - beginn) / 1000).toFixed(1)} s, ${klicks.length} Klicks → ${ZIEL}`);
await browser.close(); srv.close();
