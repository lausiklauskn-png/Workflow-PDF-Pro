// Markieren und Radieren nach der Abnahme von main 447d1cf (HS-WPP, 21.12.2026; native/pro-markieren.js Fassung 3).
// R Rückgängig trifft nur das eigene Dokument · W Warteschlange (schnelle Striche/Radieren, Wechsel während des Schritts) ·
// U „Markiert · Rückgängig“ und Strg+Z · N Strich der Notiz · K Kleinigkeiten (Einzahl, Tippziel, Konsole, Notiz bleibt).
// Echte Touch-Ereignisse (CDP Input.dispatchTouchEvent) bei 360×740 und 1280×800, nur erfundene PDFs.
// Gegenprobe: tools/native/gegenprobe-markieren-abnahme.mjs (MARK_ALT='{"__mark…":true}', WWW=<Ordner>, NUR_TEIL=R|W|U|N|K|A|G|L|V|VE).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { warteBis, warteOder } from './warten.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www'));
const ALT = process.env.MARK_ALT ? JSON.parse(process.env.MARK_ALT) : {};
const teil = k => ({ skip: !!process.env.NUR_TEIL && !process.env.NUR_TEIL.split(',').includes(k), timeout: 240000 });
const GROESSEN = [[360, 740], [1280, 800]];

function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error();
    const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close());
  return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function browser(t) { const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close()); return b; }
async function app(b, url, [breite, hoehe]) {
  const ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, hasTouch: true, isMobile: breite < 600, deviceScaleFactor: process.env.FOTOS ? 2 : 1 });
  const page = await ctx.newPage(), fehler = [], warnungen = [];
  page.on('pageerror', e => fehler.push(e.message)); page.on('console', m => { if (/Markierungen lesen|pages/.test(m.text())) warnungen.push(m.text()); });
  await page.addInitScript(alt => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.29' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
    try { localStorage.setItem('wpp_ocr_v1', 'aus'); } catch (_) {}
    for (const k of Object.keys(alt)) window[k] = true;
    // Bremse: hält die ERSTE Rechnung eines Schritts an, bis die Probe weiterlässt (Wechsel mitten im Schritt)
    window.__bremsen = () => { const L = window.PDFLib.PDFDocument, load = L.load; let los; const tor = new Promise(r => { los = r; }); window.__gebremst = 0;
      L.load = async function () { if (/pdf-rein/.test(new Error().stack)) return load.apply(L, arguments); /* die Bereinigung beim Lesen ist kein Schritt */ window.__gebremst++; await tor; return load.apply(L, arguments); }; window.__weiter = () => { L.load = load; los(); }; };
  }, ALT);
  await page.goto(url);
  await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument && window.WFPMarkieren, null, { timeout: 60000 });
  const cdp = await ctx.newCDPSession(page);
  return { page, cdp, fehler, warnungen, ctx };
}
/* Erfundenes PDF; fremd = so viele fremde Markierungen ohne /NM (Zeile 1, 2, …) */
const dokument = (page, name, fremd = 0) => page.evaluate(async ({ name, fremd }) => {
  const L = PDFLib, pdf = await L.PDFDocument.create(), f = await pdf.embedFont(L.StandardFonts.Helvetica);
  for (let s = 0; s < 2; s++) { const p = pdf.addPage([595, 842]); p.drawText(name + ' Seite ' + (s + 1), { x: 60, y: 780, size: 18, font: f }); for (let i = 0; i < 12; i++) p.drawText('Gegen diesen erfundenen Bescheid ist der Widerspruch moeglich Zeile ' + (i + 1), { x: 60, y: 740 - i * 30, size: 12, font: f }); }
  for (let i = 0; i < fremd; i++) { const y = 740 - i * 30; pdf.getPage(0).node.addAnnot(pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Highlight', Rect: [58, y - 3, 460, y + 12], QuadPoints: [58, y + 12, 460, y + 12, 58, y - 3, 460, y - 3], C: [0.55, 0.91, 0.6], F: 4, Contents: L.PDFString.of('fremd ' + (i + 1)) }))); }
  const [d] = await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, { still: true }); return d.id;
}, { name, fremd });
async function oeffnen(page, id) {
  await page.evaluate(id => window.__wfpdf.oeffneDok(id), id);
  await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelectorAll('#seiten > .seite > .pm-lage').length === 2, id, { timeout: 30000 });
  await page.waitForTimeout(400);
}
/* Anmerkungen der GESPEICHERTEN Datei eines Dokuments */
const gespeichert = (page, id) => page.evaluate(async id => (await WFPMarkieren.lesen(await WFP.DB.getFile(id), (await WFP.DB.get('docs', id)).pages)).map(m => ({ id: m.id, art: m.art, farbe: m.farbe, y: m.rahmen[0].y, notiz: m.notiz })), id);
const sha = (page, id) => page.evaluate(async id => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await WFP.DB.getFile(id)))).join(), id);
const modus = (page, m, farbe) => page.evaluate(([m, f]) => { const k = window.WPPDokument.marker; if (f) k.farbe(f); k.modus(m); }, [m, farbe]);
const ruhe = async page => { await page.waitForFunction(() => !document.querySelector('.pm-vorschau, [data-geht]'), null, { timeout: 20000 }); await page.evaluate(() => window.WPPDokument.marker.ruhe()); await page.waitForTimeout(500); };
/* Bildschirmlage der Textzeilen 1…n auf Seite 1 */
/** Was sich nicht speichern ließ, wird gesagt (#wppGeblieben). Ruht die App ohnedies lange, ist es verschwiegen – mit dem, was im Notstand liegt */
const gesagt = page => warteOder(page, 'nicht gespeicherte Markierung wird gemeldet', async () => {
  const f = document.getElementById('wppGeblieben'); if (f && f.getBoundingClientRect().height > 0) return true; if (document.querySelector('.pm-vorschau, [data-geht]')) return false;
  const n = await new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1', 1); o.onupgradeneeded = () => o.result.createObjectStore('schritte', { keyPath: 'nr', autoIncrement: true }); o.onsuccess = () => { const r = o.result.transaction('schritte').objectStore('schritte').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.length); }; }; });
  return 'kein Fenster, vorgemerkt: ' + n + ', Hinweis „' + (document.getElementById('toast') || { textContent: '' }).textContent + '“';
}, null, { mal: 120, frist: 90000 });
const zeilen = page => page.evaluate(async () => {
  document.getElementById('edFlaeche').scrollTop = 0;
  const S = window.__wfpdf.S, p = await S.pdf.getPage(1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent(), r = document.querySelector('#seiten > .seite[data-i="0"]').getBoundingClientRect(), out = {};
  for (const it of tc.items) { const m = /Zeile (\d+)$/.exec(it.str); if (!m) continue; const tr = pdfjsLib.Util.transform(vp.transform, it.transform), fh = Math.hypot(tr[2], tr[3]);
    out[m[1]] = { x0: r.left + tr[4] / vp.width * r.width, x1: r.left + (tr[4] + it.width) / vp.width * r.width, y: r.top + (tr[5] - fh * 0.35) / vp.height * r.height }; }
  return out;
});
const touch = (cdp, type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
const zug = async (cdp, a, b) => { await touch(cdp, 'touchStart', a[0], a[1]); for (let i = 1; i <= 6; i++) await touch(cdp, 'touchMove', a[0] + (b[0] - a[0]) * i / 6, a[1] + (b[1] - a[1]) * i / 6); await touch(cdp, 'touchEnd'); };
async function strich(cdp, z) { await touch(cdp, 'touchStart', z.x0 + 3, z.y); for (const k of [0.3, 0.6, 0.97]) await touch(cdp, 'touchMove', z.x0 + (z.x1 - z.x0) * k, z.y); await touch(cdp, 'touchEnd'); }
async function tipp(cdp, x, y) { await touch(cdp, 'touchStart', x, y); await touch(cdp, 'touchEnd'); }
const mitte = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }; }, sel);
const tippAuf = async (page, cdp, sel) => { await page.waitForSelector(sel, { timeout: 8000 }); const m = await mitte(page, sel); await tipp(cdp, m.x, m.y); };
const toast = page => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('an') ? t.textContent : ''; });
async function foto(page, name) { if (!process.env.FOTOS) return; const z = join(root, 'docs/vorschau/1.0.30'); await mkdir(z, { recursive: true }); await page.screenshot({ path: join(z, name + '.png') }); }

for (const g of GROESSEN) {
  const B = g[0];
  test(`R ${B}: Rückgängig aus A ändert B nicht (Radieren, Ändern, je Farbe, Alle); in A holt Strg+Z es zurück`, teil('R'), async t => {
    const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, g);
    const B0 = await dokument(page, 'Erfunden-B');
    for (const [was, tun] of [
      ['radieren', async z => { await modus(page, 'radieren'); await tipp(cdp, (z[1].x0 + z[1].x1) / 2, z[1].y); }],
      ['aendern', async () => page.evaluate(() => { const k = window.WPPDokument.marker; k.aendern(k.marken[0].id, { farbe: 'Rosa' }); })],
      ['farbe', async () => page.evaluate(() => { window.WPPDokument.marker.farbeLoeschen('Grün'); })],
      ['alle', async () => page.evaluate(() => { window.WPPDokument.marker.alleLoeschen(); })]]) {
      const A = await dokument(page, 'Erfunden-A-' + was, 2); await oeffnen(page, A);
      const vorher = await gespeichert(page, A), shaB = await sha(page, B0); assert.equal(vorher.length, 2);
      await tun(await zeilen(page)); await page.waitForSelector('#toast.an [data-rueckgaengig]', { timeout: 15000 }); await ruhe(page);
      const nachher = await gespeichert(page, A); assert.notDeepEqual(nachher, vorher, was + ': in A geändert');
      await oeffnen(page, B0);
      // Steht der Hinweis noch, genau seinen Knopf antippen. Nimmt ihn die App beim Wechsel weg, ist auch das richtig (die Prüfung selbst misst A2)
      const steht = await page.locator('#toast.an [data-rueckgaengig]').count(); if (steht) await tippAuf(page, cdp, '#toast.an [data-rueckgaengig]'); await page.waitForTimeout(900);
      assert.equal(await sha(page, B0), shaB, was + ': B byte-gleich');
      assert.deepEqual(await gespeichert(page, A), nachher, was + ': A unverändert, solange B offen ist');
      if (steht) assert.match(await toast(page), /anderen Dokument|inzwischen gewechselt/, was + ': ruhiger Hinweis, warum nichts geschah');
      assert.equal(await page.evaluate(async () => { const S = window.__wfpdf.S, f = await WFP.DB.getFile(S.doc.id); return f.length === S.bytes.length; }), true, was + ': B im Speicher = B in der Datei');
      await oeffnen(page, A); await page.keyboard.press('Control+z'); await page.waitForTimeout(300); await ruhe(page);
      const zurueck = await gespeichert(page, A), kern = l => l.map(m => [m.art, m.farbe, m.y, m.notiz].join()).sort();
      assert.deepEqual(kern(zurueck), kern(vorher), was + ': zurück in A holt Strg+Z die Markierung(en) wieder');
      await modus(page, null);
    }
    // Seiten inzwischen anders: Rückgängig passt nicht mehr
    const C = await dokument(page, 'Erfunden-C', 1); await oeffnen(page, C);
    await page.evaluate(() => { window.WPPDokument.marker.alleLoeschen(); }); await page.waitForSelector('#toast.an [data-rueckgaengig]'); await ruhe(page);
    const shaC = await sha(page, C); await page.evaluate(() => { const S = window.__wfpdf.S; S.doc.pages = S.doc.pages.map(p => ({ ...p, w: p.h, h: p.w })); });
    await tippAuf(page, cdp, '#toast.an [data-rueckgaengig]'); await page.waitForTimeout(600);
    assert.equal(await sha(page, C), shaC, 'Seiten geändert: nichts eingesetzt'); assert.match(await toast(page), /Seiten wurden inzwischen geändert/);
    assert.deepEqual(fehler, []);
  });

  test(`W ${B}: schnelle Striche und schnelles Radieren kommen alle an; Dokumentwechsel mitten im Schritt schreibt nur in A`, teil('W'), async t => {
    const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, g);
    for (const abstand of [0, 300]) {
      const A = await dokument(page, 'Erfunden-Schnell-' + abstand); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb');
      const breite = await page.evaluate(() => document.querySelector('#seiten > .seite').getBoundingClientRect().width), z = await zeilen(page), farben = ['Gelb', 'Grün', 'Blau', 'Rosa', 'Orange', 'Gelb'];
      for (let i = 0; i < 6; i++) { await page.evaluate(f => { window.WPPDokument.marker.farbe(f); }, farben[i]); await strich(cdp, z[i + 1]); if (abstand) await page.waitForTimeout(abstand); }
      await ruhe(page);
      assert.ok(Math.abs(await page.evaluate(() => document.querySelector('#seiten > .seite').getBoundingClientRect().width) - breite) < 1, abstand + ' ms: schnelle Striche zoomen die Seite nicht');
      const m = await gespeichert(page, A);
      assert.deepEqual(m.map(x => x.farbe), farben, abstand + ' ms: alle sechs Striche in der Datei, in der Reihenfolge und Farbe');
      assert.ok(m.every((x, i) => !i || x.y > m[i - 1].y), abstand + ' ms: jede an ihrer Zeile');
      assert.equal(await page.evaluate(() => window.WPPDokument.marker.marken.length), 6);
      await modus(page, 'radieren');
      for (const n of [1, 3, 5]) { await tipp(cdp, (z[n].x0 + z[n].x1) / 2, z[n].y); if (abstand) await page.waitForTimeout(abstand); }
      await ruhe(page);
      assert.deepEqual((await gespeichert(page, A)).map(x => x.farbe), ['Grün', 'Rosa', 'Gelb'], abstand + ' ms: genau die drei angetippten weg');
      await modus(page, null);
    }
    // Fremde ohne Kennung: die Stelle in der Liste rutscht nach dem ersten Radieren – es müssen trotzdem die richtigen gehen
    const F = await dokument(page, 'Erfunden-Fremd', 4); await oeffnen(page, F); await modus(page, 'radieren');
    const zf = await zeilen(page); await tipp(cdp, (zf[1].x0 + zf[1].x1) / 2, zf[1].y); await tipp(cdp, (zf[2].x0 + zf[2].x1) / 2, zf[2].y); await ruhe(page);
    assert.deepEqual((await gespeichert(page, F)).map(x => x.notiz), ['fremd 3', 'fremd 4'], 'fremde: die beiden angetippten weg'); await modus(page, null);
    // Sofort sichtbar: die Rechnung steht, der Strich ist schon da
    const S = await dokument(page, 'Erfunden-Sofort'); await oeffnen(page, S); await modus(page, 'markieren', 'Blau'); const zs = await zeilen(page);
    await page.evaluate(() => window.__bremsen()); await strich(cdp, zs[2]); await page.waitForFunction(() => document.querySelector('.pm-vorschau[data-offen]'), null, { timeout: 5000 }).catch(() => {}); // das Speichern steht, also zählt nur, DASS er zu sehen ist
    const da = await page.evaluate(() => [...document.querySelectorAll('.pm-vorschau')].map(v => v.dataset.farbe));
    assert.deepEqual(da, ['Blau'], 'Strich sofort zu sehen, obwohl noch nichts gespeichert ist');
    await foto(page, 'markieren-sofort-' + g.join('x'));
    // … und jetzt mitten im Schritt zu B wechseln, dann noch eine offene Rechnung zu Ende laufen lassen
    await strich(cdp, zs[4]);
    const Bd = await page.evaluate(async () => { window.__pages = window.__wfpdf.S.docs.find(d => /Schnell-0/.test(d.name)).id; return window.__pages; }), shaB = await sha(page, Bd);
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), Bd); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id, Bd);
    await page.evaluate(() => window.__weiter()); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.equal(await sha(page, Bd), shaB, 'B byte-gleich'); assert.equal(await page.evaluate(async () => { const S = window.__wfpdf.S, a = await WFP.DB.getFile(S.doc.id); return a.length === S.bytes.length && a.every((x, i) => x === S.bytes[i]); }), true, 'B im Speicher unverändert');
    assert.deepEqual((await gespeichert(page, S)).map(x => x.farbe), ['Blau', 'Blau'], 'beide Striche von A sind in A gelandet');
    // Zurück in die Bibliothek mitten im Schritt
    const L = await dokument(page, 'Erfunden-Bib'); await oeffnen(page, L); await modus(page, 'markieren', 'Rosa'); const zl = await zeilen(page);
    await page.evaluate(() => window.__bremsen()); await strich(cdp, zl[3]); await page.evaluate(() => { document.getElementById('flohKnopf').click(); });
    await page.waitForFunction(() => window.__wfpdf.S.doc === null); await page.evaluate(() => window.__weiter()); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.deepEqual((await gespeichert(page, L)).map(x => x.farbe), ['Rosa'], 'Strich trotz Zurück in die Bibliothek gespeichert');
    assert.deepEqual(fehler, []);
  });

  test(`U ${B}: nach dem Markieren „Markiert · Rückgängig“; Strg+Z nimmt Schritt für Schritt zurück, im Textfeld nicht`, teil('U'), async t => {
    const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, g);
    const A = await dokument(page, 'Erfunden-Undo'); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page);
    await strich(cdp, z[2]);
    await warteOder(page, 'Hinweis mit „Rückgängig“ nach dem Strich', () => document.querySelector('#toast.an [data-rueckgaengig]') ? true : !document.querySelector('.pm-vorschau, [data-geht]') && window.WPPDokument.marker.marken.length + ' Markierungen, kein Hinweis');
    assert.match(await toast(page), /^Markiert\s*Rückgängig$/); await foto(page, 'markieren-rueckgaengig-' + g.join('x'));
    const kn = await mitte(page, '#toast [data-rueckgaengig]'); assert.ok(kn.h >= 24, 'Tippziel ' + kn.h);
    await ruhe(page); await tippAuf(page, cdp, '#toast.an [data-rueckgaengig]'); await page.waitForTimeout(200); await ruhe(page);
    assert.equal((await gespeichert(page, A)).length, 0, 'Rückgängig nimmt den Strich weg');
    for (const [n, f] of [[1, 'Gelb'], [3, 'Grün'], [5, 'Blau']]) { await page.evaluate(f => { window.WPPDokument.marker.farbe(f); }, f); await strich(cdp, z[n]); }
    await ruhe(page); await modus(page, 'radieren'); await tipp(cdp, (z[1].x0 + z[1].x1) / 2, z[1].y); await page.waitForTimeout(200); await ruhe(page);
    const stand = async () => (await gespeichert(page, A)).map(x => x.farbe).sort().join();
    assert.equal(await stand(), 'Blau,Grün');
    await page.evaluate(() => document.getElementById('edName').focus()); await page.keyboard.press('Control+z'); await page.waitForTimeout(500);
    assert.equal(await stand(), 'Blau,Grün', 'im Textfeld bleibt Strg+Z beim Feld'); await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Control+z'); await page.keyboard.press('Control+z'); await page.waitForTimeout(300); await ruhe(page); assert.equal(await stand(), 'Gelb,Grün', 'zweimal schnell Strg+Z = zwei Schritte');
    for (const soll of ['Gelb', '']) { await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await ruhe(page); assert.equal(await stand(), soll, 'Strg+Z → ' + (soll || 'leer')); }
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300); assert.equal(await stand(), '', 'nichts mehr zurückzunehmen');
    // Ein Strich, der unter dem stehenden Hinweis beginnt, geht nicht verloren
    await modus(page, 'markieren', 'Orange'); await strich(cdp, z[1]); await page.waitForSelector('#toast.an [data-rueckgaengig]', { timeout: 10000 }); await ruhe(page);
    const unter = await page.evaluate(() => { const fl = document.getElementById('edFlaeche'), h = document.querySelector('#toast').getBoundingClientRect(), ziel = h.top + h.height / 2;
      for (let n = 0; n < 12; n++) { const lage = () => { const r = document.querySelector('#seiten > .seite[data-i="1"]').getBoundingClientRect(); return r.top + r.height * (842 - 740 + n * 30 - 4) / 842; };
        fl.scrollTop += lage() - ziel; if (Math.abs(lage() - ziel) < 3) return { x: h.left + 6, x2: Math.max(24, h.left - 60), y: lage() }; } return null; });
    assert.ok(unter, 'eine Zeile liegt unter dem Hinweis'); await page.waitForTimeout(200);
    await strich(cdp, { x0: unter.x - 3, x1: unter.x2, y: unter.y }); // beginnt auf dem Hinweis, zieht nach links hinaus
    await page.waitForTimeout(200); await ruhe(page); assert.equal((await gespeichert(page, A)).length, 2, 'Strich unter dem Hinweis kommt an');
    assert.deepEqual(fehler, []);
    // Der erste Tipp gleich nach dem Strich, ohne jede Pause und während das Speichern steht: er kommt immer an (Chromium schluckt ihn sonst
    // als „Schwung angehalten“). Danach ebenso auf „Rückgängig“, sobald es da ist.
    const T = await dokument(page, 'Erfunden-Tipp'); await oeffnen(page, T); await modus(page, 'markieren', 'Gelb'); const zt = await zeilen(page);
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'probeKnopf'; b.style.cssText = 'position:fixed;left:8px;top:40%;width:48px;height:48px;z-index:99999'; b.onclick = () => { window.__tipps = (window.__tipps || 0) + 1; }; document.body.appendChild(b); window.__bremsen(); });
    const pk = await mitte(page, '#probeKnopf');
    for (let n = 1; n <= 6; n++) { await strich(cdp, zt[n]); await tipp(cdp, pk.x, pk.y); await page.waitForFunction(n => window.__tipps >= n, n, { timeout: 1500 }).catch(() => {}); assert.equal(await page.evaluate(() => window.__tipps || 0), n, 'Tipp ' + n + ' gleich nach dem Strich kommt an'); }
    await page.evaluate(() => { document.getElementById('probeKnopf').remove(); window.__weiter(); }); await ruhe(page); assert.equal((await gespeichert(page, T)).length, 6, 'und alle sechs Striche');
    assert.deepEqual(fehler, []);
  });

  test(`N ${B}: Strich der Notiz bleibt im Rand, Punkt unter dem Wort; Farbe ändern lässt den Notiztext stehen`, teil('N'), async t => {
    const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, g);
    const A = await dokument(page, 'Erfunden-Notiz'); await oeffnen(page, A); const z = await zeilen(page);
    for (const [n, k] of [[3, 0.3], [6, 0.95]]) {
      await modus(page, 'notiz'); await tipp(cdp, z[n].x0 + (z[n].x1 - z[n].x0) * k, z[n].y); await page.waitForSelector('#pmBlatt', { timeout: 10000 });
      await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene Notiz ' + n); await page.click('#pmBlatt [data-pm-zu]'); await page.waitForTimeout(200); await ruhe(page);
    }
    await modus(page, null); await page.waitForTimeout(300); await foto(page, 'notiz-strich-' + g.join('x'));
    const lage = await page.evaluate(async () => {
      const S = window.__wfpdf.S, p = await S.pdf.getPage(1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
      const text = tc.items.filter(i => i.str.trim()).map(i => { const tr = pdfjsLib.Util.transform(vp.transform, i.transform), fh = Math.hypot(tr[2], tr[3]); return { l: tr[4] / vp.width * 100, r: (tr[4] + i.width) / vp.width * 100, t: (tr[5] - fh * 0.75) / vp.height * 100, b: tr[5] / vp.height * 100 }; });
      return [...document.querySelectorAll('.pm-notiz-strich')].map(s => [...s.querySelectorAll('line')].map(l => { const v = ['x1', 'y1', 'x2', 'y2'].map(a => +l.getAttribute(a)), q = { l: Math.min(v[0], v[2]), r: Math.max(v[0], v[2]), y: (v[1] + v[3]) / 2 }; return { punkt: l.classList.contains('pm-notiz-punkt'), lang: q.r - q.l, durch: text.some(w => q.l < w.r && w.l < q.r + 0.01 && q.y > w.t && q.y < w.b) }; }));
    });
    assert.equal(lage.length, 2); for (const n of lage) { assert.equal(n.length, 2); assert.ok(n.every(l => !l.durch), 'weder Strich noch Punkt liegt auf der Schrift: ' + JSON.stringify(n)); assert.ok(n.find(l => !l.punkt).lang > 0.5, 'Strich im Rand zu sehen'); }
    await tippAuf(page, cdp, '.pm-notiz'); await page.waitForSelector('#pmBlatt'); await page.click('#pmBlatt [data-pm-farbe="Blau"]'); await page.waitForTimeout(200); await ruhe(page);
    assert.deepEqual((await gespeichert(page, A)).map(m => m.farbe + ':' + m.notiz).sort(), ['Blau:Erfundene Notiz 3', 'Gelb:Erfundene Notiz 6'], 'Farbe geändert, Notiz bleibt');
    assert.deepEqual(fehler, []);
  });

  test(`K ${B}: Einzahl, × im Filter ≥ 24 px, offene Notiz + zurück in die Bibliothek ohne Warnung und ohne Verlust`, teil('K'), async t => {
    const url = await server(t), b = await browser(t), { page, cdp, fehler, warnungen } = await app(b, url, g);
    const A = await dokument(page, 'Erfunden-Klein', 3); await oeffnen(page, A);
    const text = async f => { await page.evaluate(f => { window.__p = f === 'alle' ? window.WPPDokument.marker.alleLoeschen() : window.WPPDokument.marker.farbeLoeschen(f); return window.__p; }, f); return (await toast(page)).replace('Rückgängig', '').trim(); };
    await modus(page, 'markieren', 'Rosa'); const z = await zeilen(page); await strich(cdp, z[8]); await page.waitForTimeout(200); await ruhe(page);
    assert.equal(await text('Rosa'), '1 Markierung entfernt.'); assert.equal(await text('Grün'), '3 Markierungen entfernt.');
    await strich(cdp, z[8]); await page.waitForTimeout(200); await ruhe(page); assert.equal(await text('alle'), '1 Markierung entfernt.');
    await modus(page, null); await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.click('#wppUnter [data-werkzeug="filter"]'); await page.waitForSelector('#wppFilter');
    const x = await mitte(page, '#wppFilter [data-filter-zu]'); assert.ok(x.w >= 24 && x.h >= 24, `× ${x.w}×${x.h}`); await page.click('#wppFilter [data-filter-zu]'); await page.keyboard.press('Escape');
    await modus(page, 'notiz'); await page.waitForTimeout(300); const z2 = await zeilen(page); await tipp(cdp, (z2[4].x0 + z2[4].x1) / 2, z2[4].y); await page.waitForSelector('#pmBlatt', { timeout: 10000 }); await page.fill('#pmBlatt [data-pm-notiz]', 'Erfunden, nicht verlieren');
    await page.evaluate(() => { history.back(); }); await page.waitForFunction(() => window.__wfpdf.S.doc === null, null, { timeout: 10000 }); await page.waitForTimeout(1200);
    assert.equal(await page.locator('#pmBlatt').count(), 0, 'Blatt zu');
    assert.deepEqual((await gespeichert(page, A)).map(m => m.notiz), ['Erfunden, nicht verlieren'], 'Notiz gespeichert');
    assert.deepEqual(warnungen, [], 'keine Konsolenwarnung'); assert.deepEqual(fehler, []);
  });
}

test('A Abmachung mit der App: speichern bekommt die Ausgangs-Bytes; weist sie ab, landen die Striche in der eigenen Datei, nie im neuen Dokument', teil('A'), async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await app(b, url, [1280, 800]);
  const r = await page.evaluate(async () => {
    const L = PDFLib, neu = async () => { const p = await L.PDFDocument.create(); p.addPage([595, 842]); return p.save(); };
    const datei = { A: await neu(), B: await neu() }, seiten = [{ w: 595, h: 842, t: [1, 0, 0, -1, 0, 842] }], bVorher = datei.B;
    let offen = 'A', bytes = datei.A; const ein = [], meldungen = [];
    const m = WFPMarkieren.binden({ seitenWurzel: '#gibtsnicht', kennung: () => offen, seitenElemente: () => [], seitenInfo: () => seiten, bytes: () => bytes, stuecke: async () => [], meldung: x => meldungen.push(x),
      geschlossen: { lesen: async k => ({ bytes: datei[k], seiten }), schreiben: async (k, by) => { datei[k] = by; } },
      speichern: async (by, was, q) => { ein.push(q === bytes && q === datei.A); offen = 'B'; bytes = datei.B; if (q !== bytes) throw new Error('Das Dokument wurde inzwischen gewechselt oder geändert.'); datei[offen] = by; } });
    const rahmen = y => [{ x: 10, y, w: 30, h: 2 }];
    const ids = await Promise.all([m.markieren(0, rahmen(10)), m.markieren(0, rahmen(20))]);
    return { ein, ids: ids.length, inA: (await WFPMarkieren.lesen(datei.A, seiten)).map(x => ids.indexOf(x.id)), bGleich: datei.B === bVorher && bytes === bVorher, meldungen };
  });
  assert.deepEqual(r, { ein: [true], ids: 2, inA: [0, 1], bGleich: true, meldungen: [] }); assert.deepEqual(fehler, []);
});

test('A2 Rückgängig prüft Dokument und Seiten selbst, ohne Hilfe der App', teil('A'), async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await app(b, url, [1280, 800]);
  const r = await page.evaluate(async () => {
    const L = PDFLib, neu = async () => { const p = await L.PDFDocument.create(); p.addPage([595, 842]); return p.save(); };
    const datei = { A: await neu(), B: await neu() }, seiten = { A: [{ w: 595, h: 842, t: [1, 0, 0, -1, 0, 842] }], B: [{ w: 595, h: 842, t: [1, 0, 0, -1, 0, 842] }] }, bVorher = datei.B;
    let offen = 'A', knopf = null; const saetze = [], zahl = async k => (await WFPMarkieren.lesen(datei[k], seiten[k])).length, aus = {};
    const m = WFPMarkieren.binden({ seitenWurzel: '#gibtsnicht', kennung: () => offen, seitenElemente: () => [], seitenInfo: () => seiten[offen], bytes: () => datei[offen], stuecke: async () => [], meldung: (x, tun) => { if (tun) knopf = tun; else saetze.push(x); },
      geschlossen: { lesen: async k => ({ bytes: datei[k], seiten: seiten[k] }), schreiben: async (k, by) => { datei[k] = by; } }, speichern: async by => { datei[offen] = by; } });
    await m.neu(); const id = await m.markieren(0, [{ x: 10, y: 10, w: 30, h: 2 }]); await m.radieren(id); const rueck = knopf;
    offen = 'B'; await m.neu(); await rueck(); await m.rueckgaengig(); aus.inB = [await zahl('B'), datei.B === bVorher, await zahl('A')];
    offen = 'A'; await m.neu(); const s0 = seiten.A; seiten.A = [{ w: 842, h: 595, t: [0, 1, 1, 0, 0, 0] }]; await rueck(); seiten.A = s0; aus.gedreht = await zahl('A');
    await rueck(); aus.zurueck = await zahl('A'); await rueck(); aus.nochmal = await zahl('A'); return { ...aus, saetze };
  });
  assert.deepEqual([r.inB, r.gedreht, r.zurueck, r.nochmal], [[0, true, 0], 0, 1, 1], JSON.stringify(r));
  assert.match(r.saetze[0], /anderen Dokument/); assert.match(r.saetze[1], /Seiten wurden inzwischen geändert/); assert.deepEqual(fehler, []);
});

test('G Geschlossenes Dokument: der Strich kommt auf den zuletzt gespeicherten Stand; vertauschte Seiten oder gelöscht = nichts schreiben und sagen', teil('G'), async t => {
  const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, [1280, 800]);
  // während der Strich hängt, wird A in der Bibliothek geändert: wie = 'dazu' (Anmerkung), 'tausch' (Seiten vertauscht, gleich groß), 'weg' (gelöscht)
  for (const wie of ['dazu', 'tausch', 'weg']) {
    const A = await dokument(page, 'Erfunden-Zu-' + wie, wie === 'dazu' ? 1 : 0); await oeffnen(page, A);
    await page.evaluate(async ([id, wie]) => { const L = PDFLib, pages = (await WFP.DB.get('docs', id)).pages, by = await WFP.DB.getFile(id);
      if (wie === 'dazu') window.__neu = (await WFPMarkieren.einfuegen(by, pages, { seite: 1, art: 'Underline', farbe: 'Blau', rahmen: [{ x: 10, y: 20, w: 30, h: 2 }] })).bytes;
      if (wie === 'tausch') { const d = await L.PDFDocument.load(by), k = await d.copyPages(d, [1, 0]); d.removePage(1); d.removePage(0); k.forEach(p => d.addPage(p)); window.__neu = await d.save({ useObjectStreams: false }); } }, [A, wie]);
    await modus(page, 'markieren', 'Rosa'); const z = await zeilen(page); await page.evaluate(() => window.__bremsen()); await strich(cdp, z[3]); await page.waitForTimeout(150);
    await page.evaluate(() => { document.getElementById('flohKnopf').click(); }); await page.waitForFunction(() => window.__wfpdf.S.doc === null);
    await page.evaluate(async ([id, wie]) => { if (wie === 'weg') { await WFP.DB.del('docs', id); await WFP.DB.del('files', id); } else await WFP.DB.putFile(id, window.__neu);
      window.__saetze = []; const el = document.getElementById('toast'); new MutationObserver(() => window.__saetze.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); }, [A, wie]);
    const vorher = wie === 'weg' ? null : await sha(page, A); await page.evaluate(() => window.__weiter()); await page.waitForTimeout(1500);
    const saetze = (await page.evaluate(() => window.__saetze)).join(' | ');
    if (wie === 'dazu') assert.deepEqual((await gespeichert(page, A)).map(m => m.art + ':' + m.farbe).sort(), ['Highlight:Grün', 'Highlight:Rosa', 'Underline:Blau'], 'die inzwischen gespeicherte Änderung bleibt, der Strich kommt dazu');
    if (wie === 'tausch') { assert.equal(await sha(page, A), vorher, 'Seiten vertauscht: A byte-gleich'); const box = page.locator('#wppGeblieben'); assert.match(await box.innerText(), /Erfunden-Zu-tausch[\s\S]*Seite 1[\s\S]*Die Seiten wurden inzwischen geändert/, 'Dokument und Seite genannt');
      assert.equal(await notstand(page), 1, 'bleibt vorgemerkt'); await box.locator('[data-gb-nochmal]').click(); await box.waitFor(); assert.equal(await sha(page, A), vorher, 'passt auch beim zweiten Mal nicht'); assert.equal(await notstand(page), 1); await box.locator('[data-gb-weg]').click(); await page.waitForTimeout(300); assert.equal(await notstand(page), 0, 'erst nach „Verwerfen“ weg'); }
    if (wie === 'weg') { assert.deepEqual(await page.evaluate(async id => [await WFP.DB.getFile(id), await WFP.DB.get('docs', id) || null], A), [null, null], 'gelöscht bleibt gelöscht'); assert.match(saetze, /nicht mehr da/); }
    await modus(page, null);
  }
  // Rückgängig im OFFENEN Dokument nach einem Tausch gleich großer Seiten: ebenso nichts einsetzen
  const C = await dokument(page, 'Erfunden-Tausch-offen', 1); await oeffnen(page, C);
  await page.evaluate(async () => { const m = window.WPPDokument.marker; await m.radieren(m.marken[0].id); const S = window.__wfpdf.S, d = await PDFLib.PDFDocument.load(S.bytes), k = await d.copyPages(d, [1, 0]); d.removePage(1); d.removePage(0); k.forEach(p => d.addPage(p)); S.bytes = await d.save({ useObjectStreams: false }); await WFP.DB.putFile(S.doc.id, S.bytes); });
  const shaC = await sha(page, C); await page.keyboard.press('Control+z'); await page.waitForTimeout(900); assert.equal(await sha(page, C), shaC, 'nichts auf der falschen Seite'); assert.match(await toast(page), /Seiten wurden inzwischen geändert/);
  assert.deepEqual(fehler, []);
});

test('T Neue Textschicht (OCR) während des Strichs: gilt nicht als andere Seite, beides bleibt', teil('G'), async t => {
  const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, [1280, 800]);
  const A = await dokument(page, 'Erfunden-Schicht'); await oeffnen(page, A);
  await page.evaluate(async () => { const S = window.__wfpdf.S, d = await PDFLib.PDFDocument.load(S.bytes), f = await d.embedFont(PDFLib.StandardFonts.Helvetica); d.getPage(0).drawText('erfundene Textschicht', { x: 60, y: 100, size: 10, font: f, opacity: 0 }); window.__neu = await d.save(); });
  await modus(page, 'markieren', 'Grün'); const z = await zeilen(page); await page.evaluate(() => window.__bremsen()); await strich(cdp, z[2]); await page.waitForTimeout(150);
  await page.evaluate(async () => { const S = window.__wfpdf.S; await WFP.DB.put('files', { id: S.doc.id, bytes: window.__neu }); S.bytes = window.__neu; window.__weiter(); }); await ruhe(page);
  assert.deepEqual((await gespeichert(page, A)).map(m => m.farbe), ['Grün'], 'Strich da');
  assert.ok(await page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise; return (await (await p.getPage(1)).getTextContent()).items.some(i => /erfundene Textschicht/.test(i.str)); }, A), 'Textschicht nicht überschrieben');
  assert.deepEqual(fehler, []);
});

test('T2 Geschlossenes Dokument, während die Texterkennung ihre Textschicht schreibt: Strich und Textschicht bleiben beide', teil('G'), async t => {
  const url = await server(t), b = await browser(t), { page, cdp, fehler } = await app(b, url, [1280, 800]);
  const A = await dokument(page, 'Erfunden-Folge'); await oeffnen(page, A);
  await modus(page, 'markieren', 'Rosa'); const z = await zeilen(page); await page.evaluate(() => window.__bremsen()); await strich(cdp, z[3]); await page.waitForTimeout(150);
  await page.evaluate(() => { document.getElementById('flohKnopf').click(); }); await page.waitForFunction(() => window.__wfpdf.S.doc === null);
  // wie textschichtSchreiben: liest die Datei, rechnet eine Weile, legt dann ihre Fassung ab
  await page.evaluate(async id => { let los; const gelesen = new Promise(r => { los = r; });
    window.__schicht = window.WPPDateiFolge(id, async () => { const by = await WFP.DB.getFile(id); los(); await new Promise(r => setTimeout(r, 1500));
      const d = await PDFLib.PDFDocument.load(by), f = await d.embedFont(PDFLib.StandardFonts.Helvetica); d.getPage(0).drawText('erfundene Textschicht', { x: 60, y: 100, size: 10, font: f, opacity: 0 }); await window.WPPDateiMitText(WFP.DB, id, await d.save(), await WFP.DB.get('texte', id)); });
    await gelesen; window.__weiter(); await window.__schicht; }, A);
  await warteOder(page, 'Strich neben der Textschicht gespeichert', async id => { await window.WPPDokument.marker.ruhe(); return (await WFPMarkieren.lesen(await WFP.DB.getFile(id), (await WFP.DB.get('docs', id)).pages)).length > 0 || 'Strich fehlt in der Datei, kein Schritt wartet mehr'; }, A); await page.waitForTimeout(500);
  assert.deepEqual((await gespeichert(page, A)).map(m => m.farbe), ['Rosa'], 'Strich nicht überschrieben');
  assert.ok(await page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise; return (await (await p.getPage(1)).getTextContent()).items.some(i => /erfundene Textschicht/.test(i.str)); }, A), 'Textschicht nicht überschrieben');
  assert.deepEqual(fehler, []);
});

test('A3 speichern lehnt im SELBEN Dokument ab (Textschicht gerade geschrieben): neu gerechnet, kein Strich verloren; lehnt es immer ab, nach drei Wiederholungen ein ruhiger Satz', teil('A'), async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await app(b, url, [1280, 800]);
  const r = await page.evaluate(async () => {
    const L = PDFLib, seiten = [{ w: 595, h: 842, t: [1, 0, 0, -1, 0, 842] }], neu = async () => { const p = await L.PDFDocument.create(), f = await p.embedFont(L.StandardFonts.Helvetica); p.addPage([595, 842]).drawText('erfunden', { x: 60, y: 700, size: 12, font: f }); return p.save(); };
    const schicht = async by => { const p = await L.PDFDocument.load(by), f = await p.embedFont(L.StandardFonts.Helvetica); p.getPage(0).drawText('Textschicht', { x: 60, y: 100, size: 10, font: f, opacity: 0 }); return p.save(); };
    const lauf = async immer => {
      let offen = await neu(), datei = offen; const mitText = await schicht(offen), meldungen = []; let n = 0;
      const m = WFPMarkieren.binden({ seitenWurzel: '#gibtsnicht', kennung: () => 'A', seitenElemente: () => [], seitenInfo: () => seiten, bytes: () => offen, stuecke: async () => [], meldung: x => meldungen.push(x),
        speichern: async (by, was, q) => { n++;
          if (n === 1) { datei = mitText; setTimeout(() => { offen = mitText; }, 60); }   // die Datei ist dem offenen Stand kurz voraus
          if (immer || q !== datei) throw new Error('Das Dokument wurde inzwischen gewechselt oder geändert.');
          datei = offen = by; } });
      const ids = await Promise.all([10, 20, 30].map(y => m.markieren(0, [{ x: 10, y, w: 30, h: 2 }])));
      const pdf = await pdfjsLib.getDocument({ data: datei.slice(0) }).promise, text = (await (await pdf.getPage(1)).getTextContent()).items.map(i => i.str).join(' ');
      return { n, in: (await WFPMarkieren.lesen(datei, seiten)).map(x => ids.indexOf(x.id)), text: /Textschicht/.test(text), meldungen, ids: ids.filter(Boolean).length };
    };
    return [await lauf(false), await lauf(true)];
  });
  assert.deepEqual([r[0].in, r[0].text, r[0].ids], [[0, 1, 2], true, 3], 'alle drei Striche auf dem neuen Stand: ' + JSON.stringify(r[0])); assert.ok(r[0].n <= 3, 'Speicherversuche ' + r[0].n);
  assert.equal(r[1].n, 4, 'einmal und höchstens drei Wiederholungen'); assert.deepEqual(r[1].in, []); assert.equal(r[1].meldungen.length, 1, 'genau ein Satz, nicht je Strich: ' + r[1].meldungen); assert.match(r[1].meldungen[0], /ließen sich nicht speichern/);
  assert.deepEqual(fehler, []);
});

/* Befund Datei-Organizer (22.12.2026): Züge, die im Leeren beginnen oder enden. Zeilen enden bei 43 % der Breite. */
test('L Zug ins Leere: bis zum Zeilenende bzw. ab dem Anfang – rechts, links, rückwärts, mehrere Zeilen, unter und über dem Absatz', teil('L'), async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g);
    const r = await page.evaluate(() => {
      const ws = [], zeile = (y, worte, x = 10) => worte.forEach((w, i) => ws.push({ text: w, x: x + i * 11.2, y, w: 10.4, h: 2 }));
      zeile(10, ['a1', 'a2', 'a3']); zeile(13, ['b1', 'b2', 'b3']); zeile(16, ['c1', 'c2']); zeile(40, ['d1', 'd2', 'd3']); // Zeilen bis 42,8 %, Absatz 2 weit darunter
      ws.push({ text: 'links', x: 10, y: 60, w: 8, h: 2 }, { text: 'rechts', x: 80, y: 60, w: 8, h: 2 });
      const z = (x0, y0, x1, y1) => window.WFPMarkieren.auswahl(ws, { x: x0, y: y0 }, { x: x1, y: y1 }).map(q => q.text).join(' / ');
      return { rechts: z(11, 11, 60, 11), weit: z(11, 11, 99, 11.5), mitte: z(23, 11, 60, 11), links: z(40, 11, 2, 11), linksHer: z(2, 11, 30, 11), rueck: z(60, 11, 11, 11), ueberAlles: z(2, 11, 70, 11),
        zwei: z(23, 11, 70, 14), zweiRueck: z(70, 14, 23, 11), kurzeZeile: z(23, 11, 70, 17), drunter: z(23, 14, 30, 28), drunterRueck: z(30, 28, 23, 14), darueber: z(23, 14, 30, 3), absatz: z(30, 28, 23, 41),
        luecke: z(12, 61, 50, 61), lueckeRueck: z(85, 61, 50, 61), nichts: z(60, 25, 80, 30), rand: z(2, 5, 2, 50), tipp: z(70, 11, 70, 11), genau: z(11, 11, 22, 11) };
    });
    assert.deepEqual(r, { rechts: 'a1 a2 a3', weit: 'a1 a2 a3', mitte: 'a2 a3', links: 'a1 a2 a3', linksHer: 'a1 a2', rueck: 'a1 a2 a3', ueberAlles: 'a1 a2 a3',
      zwei: 'a2 a3 / b1 b2 b3', zweiRueck: 'a2 a3 / b1 b2 b3', kurzeZeile: 'a2 a3 / b1 b2 b3 / c1 c2', drunter: 'b2 b3 / c1 c2', drunterRueck: 'b2 b3 / c1 c2', darueber: 'a1 a2 a3 / b1 b2', absatz: 'd1 d2',
      luecke: 'links', lueckeRueck: 'rechts', nichts: '', rand: '', tipp: '', genau: 'a1 a2' });
    // Mit dem Finger im echten Dokument: weit rechts neben dem Zeilenende loslassen, rückwärts, und in den leeren Raum unter dem Text
    const A = await dokument(page, 'Erfunden-Leere'); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb');
    let z = await zeilen(page); const s = await page.evaluate(() => { const q = document.querySelector('#seiten > .seite').getBoundingClientRect(); return { l: q.left, r: q.right }; });
    const lang = async n => page.evaluate(async ([id, n]) => { const d = await WFP.DB.get('docs', id), m = await WFPMarkieren.lesen(await WFP.DB.getFile(id), d.pages); return m.slice(-1)[0].rahmen.slice(n)[0]; }, [A, n]);
    const soll = z[2].x1 - z[2].x0, breit = s.r - s.l;
    await zug(cdp, [z[2].x0 + 3, z[2].y], [s.r - 4, z[2].y]); await ruhe(page); let q = await lang(0); assert.ok(Math.abs(q.w / 100 * breit - soll) < 8, 'rechts neben dem Zeilenende: ganze Zeile (' + q.w / 100 * breit + ' statt ' + soll + ')');
    z = await zeilen(page); await zug(cdp, [s.r - 4, z[5].y], [z[5].x0 + 3, z[5].y]); await ruhe(page); q = await lang(0); assert.ok(Math.abs(q.w / 100 * breit - (z[5].x1 - z[5].x0)) < 8, 'rückwärts');
    z = await zeilen(page); const d = await page.evaluate(() => { const f = document.getElementById('edFlaeche'), v = f.scrollTop; f.scrollTop += Math.max(0, document.querySelector('#seiten > .seite').offsetHeight * 0.35); return f.scrollTop - v; }); await page.waitForTimeout(200); const y12 = z[12].y - d;
    await zug(cdp, [z[12].x0 + 3, y12], [z[12].x0 + 60, y12 + breit * 0.12]); await ruhe(page); q = await lang(0); assert.ok(Math.abs(q.w / 100 * breit - (z[12].x1 - z[12].x0)) < 8, 'in den leeren Raum unter dem Absatz: bis zum Zeilenende');
    assert.equal((await gespeichert(page, A)).length, 3); assert.deepEqual(fehler, []); await ctx.close();
  }
});

/* Befund B6 (22.12.2026): ein Strich ging verloren. Ein altes Tablet ist so langsam wie CPU-Drossel 4–6. */
const drossel = (cdp, rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
const farbenIn = async (page, id) => (await gespeichert(page, id)).map(m => m.farbe);
const FARBEN5 = ['Gelb', 'Grün', 'Blau', 'Rosa', 'Orange'];
async function fuenf(page, cdp, z, abstand) { for (let i = 0; i < 5; i++) { await page.evaluate(f => { window.WPPDokument.marker.farbe(f); }, FARBEN5[i]); await strich(cdp, z[i + 1]); if (abstand) await page.waitForTimeout(abstand); } }
const notstand = page => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1', 1); o.onupgradeneeded = () => o.result.createObjectStore('schritte', { keyPath: 'nr', autoIncrement: true }); o.onsuccess = () => { const r = o.result.transaction('schritte').objectStore('schritte').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.length); }; }; }));
async function abwarten(page, id, soll, ms = 40000) { for (const ende = Date.now() + ms; ;) { const da = await farbenIn(page, id); if (da.length >= soll || Date.now() > ende) return da; await page.waitForTimeout(150); } }
test('V Kein Strich geht verloren: Drossel 1/4/8, Strich auf Strich, dann bleiben, wechseln oder zurück', { ...teil('V'), timeout: 900000 }, async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) for (const rate of [1, 4, 8]) for (const [abstand, wie] of [[0, 'wechsel'], [150, 'bleiben'], [300, 'zurueck']]) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), was = `${g[0]} px, Drossel ${rate}, ${abstand} ms, ${wie}`, B = await dokument(page, 'Erfunden-B'), A = await dokument(page, 'Erfunden-A'); await oeffnen(page, A);
    await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page), shaB = await sha(page, B); await drossel(cdp, rate);
    await fuenf(page, cdp, z, abstand); if (wie === 'wechsel') await page.evaluate(id => { window.__wfpdf.oeffneDok(id); }, B); if (wie === 'zurueck') await page.evaluate(() => { document.getElementById('edZurueck').click(); });
    assert.deepEqual(await abwarten(page, A, 5), FARBEN5, was + ': alle fünf, in Reihenfolge und Farbe'); await drossel(cdp, 1); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.equal(await sha(page, B), shaB, was + ': B unberührt'); assert.equal(await notstand(page), 0, was + ': Notstand leer'); assert.deepEqual(fehler, [], was); await ctx.close();
  }
});
test('V2 Die Lücken einzeln: Seitentext scheitert oder kommt spät, System nimmt den Finger weg, Umfärben/Löschen/Notiz und gleich wechseln, fremde Marke zweimal', teil('VE'), async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), B = await dokument(page, 'Erfunden-B'), auf = async (name, fremd) => { const id = await dokument(page, name, fremd); await oeffnen(page, id); await modus(page, 'markieren', 'Gelb'); return [id, await zeilen(page)]; };
    const wechsel = () => page.evaluate(id => { window.__wfpdf.oeffneDok(id); }, B), meldungen = () => page.evaluate(() => { window.__saetze = window.__saetze || []; const el = document.getElementById('toast'); new MutationObserver(() => window.__saetze.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); });
    await meldungen();
    // 1 Die PDF wird gerade ersetzt: das Lesen des Seitentexts scheitert einmal – kein „kein Text erkannt“, der Strich zählt
    let [A, z] = await auf('Erfunden-Textfehler'); await page.evaluate(id => { const D = WFP.DB, get = D.get; let n = 0; D.get = function (f, k) { if (f === 'texte' && k === id && n++ < 1) return Promise.reject(new Error('erfunden')); return get.apply(D, arguments); }; window.__dbZurueck = () => { D.get = get; }; window.WPPDokument.marker.neu(); }, A);
    await strich(cdp, z[2]); assert.deepEqual(await abwarten(page, A, 1, 15000), ['Gelb'], 'Lesen des Texts scheitert einmal'); await page.evaluate(() => window.__dbZurueck()); assert.ok(!(await page.evaluate(() => window.__saetze.some(x => /noch kein Text/.test(x)))));
    // 2 Der Text kommt erst nach 700 ms, der Nutzer ist da schon im anderen Dokument
    [A, z] = await auf('Erfunden-Textspaet'); await page.evaluate(id => { const D = WFP.DB, get = D.get; D.get = async function (f, k) { if (f === 'texte' && k === id) await new Promise(r => setTimeout(r, 700)); return get.apply(D, arguments); }; window.__dbZurueck = () => { D.get = get; }; window.WPPDokument.marker.neu(); }, A);
    await strich(cdp, z[2]); await wechsel(); assert.deepEqual(await abwarten(page, A, 1, 15000), ['Gelb'], 'Wechsel, bevor der Seitentext da ist'); await page.evaluate(() => window.__dbZurueck()); assert.equal((await gespeichert(page, B)).length, 0);
    // 3 Das System nimmt den Finger weg (Benachrichtigung, App in den Hintergrund): der gezogene Strich gilt; ein bloßes Aufsetzen nicht
    [A, z] = await auf('Erfunden-Abbruch'); await touch(cdp, 'touchStart', z[2].x0 + 3, z[2].y); for (const k of [0.3, 0.7]) await touch(cdp, 'touchMove', z[2].x0 + (z[2].x1 - z[2].x0) * k, z[2].y); await page.waitForTimeout(150); assert.equal(await page.locator('.pm-vorschau').count(), 1); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    assert.deepEqual(await abwarten(page, A, 1, 15000), ['Gelb'], 'abgebrochener Finger'); await ruhe(page); await touch(cdp, 'touchStart', z[7].x0 + 30, z[7].y); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); await page.waitForTimeout(600); assert.equal((await gespeichert(page, A)).length, 1);
    // 4 Umfärben und Löschen in der kleinen Leiste, noch bevor der Strich gespeichert ist, dann gleich wechseln
    [A, z] = await auf('Erfunden-Leiste'); await page.evaluate(() => window.__bremsen()); await strich(cdp, z[2]); await tippAuf(page, cdp, '#pmBlatt [data-pm-farbe="Blau"]'); await page.evaluate(() => { window.WPPDokument.marker.farbe('Gelb'); }); await strich(cdp, z[6]); await page.waitForFunction(() => document.querySelectorAll('.pm-vorschau[data-offen]').length === 2); await tippAuf(page, cdp, '#pmBlatt [data-pm-weg]'); await wechsel(); await page.waitForTimeout(300); await page.evaluate(() => window.__weiter()); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.deepEqual(await farbenIn(page, A), ['Blau'], 'umgefärbt und gelöscht, obwohl gleich gewechselt');
    // 5 Notiztext: Wechsel und Hintergrund mitten im Schreiben
    [A, z] = await auf('Erfunden-Notiz'); await strich(cdp, z[3]); await ruhe(page); await tippAuf(page, cdp, '#pmBlatt [data-pm-notiz-auf]'); await page.fill('#pmBlatt [data-pm-notiz]', 'Erfunden, halb'); await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; }); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.equal((await gespeichert(page, A))[0].notiz, 'Erfunden, halb', 'im Hintergrund gespeichert'); assert.equal(await page.inputValue('#pmBlatt [data-pm-notiz]'), 'Erfunden, halb', 'das Fenster bleibt offen'); 
    // Der Wechsel lädt absichtlich lange (CI 51175200062: nach festen 0,4 s war A noch offen und das Gespeicherte noch „halb“). Bis dahin steht der neue Text im
    // Feld und als Entwurf im Notstand; ist B offen, steht er in der Datei von A und der Notstand ist leer.
    await page.evaluate(() => { const D = WFP.DB, get = D.get; window.__tor = new Promise(r => { window.__torAuf = r; }); D.get = async function (f) { if (f === 'docs') await window.__tor; return get.apply(D, arguments); }; window.__dbZurueck = () => { D.get = get; window.__torAuf(); }; });
    await page.fill('#pmBlatt [data-pm-notiz]', 'Erfunden, fertig'); await wechsel(); for (let i = 0; i < 200 && !await notstand(page); i++) await page.waitForTimeout(50);
    assert.equal(await notstand(page), 1, 'Wechsel lädt noch: der neue Text liegt als Entwurf im Notstand'); assert.deepEqual(await page.evaluate(() => [window.__wfpdf.S.doc.id, document.querySelector('#pmBlatt [data-pm-notiz]').value]), [A, 'Erfunden, fertig'], 'und steht weiter im Feld');
    await page.evaluate(() => window.__dbZurueck()); await warteBis(page, id => window.__wfpdf.S.doc.id === id && !document.getElementById('pmBlatt'), B, { frist: 30000 }); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    assert.equal((await gespeichert(page, A))[0].notiz, 'Erfunden, fertig', 'nach dem Wechsel die letzte Fassung'); assert.equal(await notstand(page), 0, 'Entwurf weg');
    // 6 Fremde Marke ohne Kennung zweimal hintereinander umfärben: die zweite Farbe zählt, Rückgängig geht Schritt für Schritt
    [A, z] = await auf('Erfunden-Fremdfarbe', 2); await modus(page, null); await page.waitForTimeout(200); await tipp(cdp, (z[1].x0 + z[1].x1) / 2, z[1].y); await tippAuf(page, cdp, '#pmBlatt [data-pm-farbe="Blau"]'); await tippAuf(page, cdp, '#pmBlatt [data-pm-farbe="Rosa"]'); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    const f = await farbenIn(page, A); assert.equal(f.length, 2); assert.ok(f.includes('Rosa') && !f.includes('Blau'), 'zweite Farbe: ' + f); await page.evaluate(() => window.WPPDokument.marker.rueckgaengig()); await ruhe(page); assert.ok((await farbenIn(page, A)).includes('Blau'), 'ein Schritt zurück');
    assert.equal(await notstand(page), 0); assert.deepEqual(fehler, []); await ctx.close();
  }
});
test('V3 App beendet, bevor gespeichert ist: Striche, Umfärben, Radieren und Notiz sind beim nächsten Start da, genau einmal; andere Sitzung bleibt unberührt', teil('VE'), async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), A = await dokument(page, 'Erfunden-Ende'), B = await dokument(page, 'Erfunden-Weg'); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page);
    await strich(cdp, z[1]); await strich(cdp, z[2]); await ruhe(page); const erste = (await gespeichert(page, A)).map(m => m.id);
    await page.evaluate(() => { window.__bremsen(); const l = PDFLib.PDFDocument; l.load = () => new Promise(() => {}); }); // ab hier wird nichts mehr fertig
    await page.evaluate(() => { window.WPPDokument.marker.farbe('Rosa'); }); await strich(cdp, z[4]); await strich(cdp, z[5]);
    await page.evaluate(ids => { const m = window.WPPDokument.marker; void m.radieren(ids[0]); void m.aendern(ids[1], { farbe: 'Blau', notiz: 'Erfundene Notiz' }); }, erste);
    for (let i = 0; i < 60 && await notstand(page) < 4; i++) await page.waitForTimeout(50); assert.equal(await notstand(page), 4, 'vier Schritte liegen im Notstand'); assert.equal((await gespeichert2(page, A)), 2);
    // Eine zweite, laufende Sitzung nimmt sie nicht
    const p2 = await ctx.newPage(); await p2.goto(url); await p2.waitForFunction(() => window.WPPDokument?.marker); await p2.waitForFunction(() => window.PDFLib && window.pdfjsLib, null, { timeout: 60000 });
    // Selbst nachtragen lassen statt 1,2 s zu warten: auf einem langsamen Rechner war das zweite Fenster da noch nicht so weit, und die Gegenprobe blieb grün
    assert.deepEqual(await p2.evaluate(() => window.WPPDokument.marker.nachtragen()), { eingetragen: 0, abgelehnt: [] }, 'zweites Fenster trägt nichts nach'); assert.equal(await notstand(p2), 4, 'zweites Fenster lässt sie liegen'); await p2.close();
    await page.reload(); await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument?.marker, null, { timeout: 60000 });
    for (let i = 0; i < 100 && await notstand(page); i++) await page.waitForTimeout(100); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    const soll = m => m.map(x => x.farbe + ':' + (x.farbe === 'Blau' ? x.notiz : '')).sort(); assert.deepEqual(soll(await gespeichert(page, A)), ['Blau:Erfundene Notiz', 'Rosa:', 'Rosa:'], 'alles nachgetragen'); assert.equal(await notstand(page), 0);
    const h = await sha(page, A); await page.reload(); await page.waitForFunction(() => window.WPPDokument?.marker, null, { timeout: 60000 }); await page.waitForTimeout(1500); assert.equal(await sha(page, A), h, 'beim nächsten Start nicht noch einmal'); assert.equal((await gespeichert(page, B)).length, 0);
    assert.deepEqual(fehler, []); await ctx.close();
  }
});
test('V4 Notstand: nie Seitentext, nur der Schritt; sofort nach dem Speichern leer, auch nach Fehler; Dokument gelöscht – Schritte mit weg', teil('VE'), async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), bereit = () => page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument?.marker, null, { timeout: 60000 }), bis = async (n, was) => { for (let i = 0; i < 80 && await notstand(page) !== n; i++) await page.waitForTimeout(50); assert.equal(await notstand(page), n, was); };
    const A = await dokument(page, 'Erfunden-Inhalt'), F = await dokument(page, 'Erfunden-Fremd', 2); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page);
    // 1 Sofort leer: die Datei ist geschrieben, das Neulesen der Markierungen dauert noch
    await page.evaluate(() => { const L = PDFLib.PDFDocument, load = L.load, mit = window.WPPDateiMitText; window.WPPDateiMitText = async function () { const r = await mit.apply(this, arguments); L.load = async function () { await new Promise(r => setTimeout(r, 2500)); return load.apply(L, arguments); }; window.__geschrieben = true; return r; }; window.__normal = () => { L.load = load; window.WPPDateiMitText = mit; }; });
    await strich(cdp, z[1]); await page.waitForFunction(() => window.__geschrieben); await page.waitForTimeout(700); assert.equal(await notstand(page), 0, 'gleich nach dem Schreiben leer'); await page.evaluate(() => window.__normal()); await ruhe(page);
    // 2 Speichern scheitert: vorgemerkt und gesagt (Dokument, Seite); „Später“ lässt es liegen, „Noch einmal“ speichert, danach leer
    await page.evaluate(() => { const L = PDFLib.PDFDocument, load = L.load; L.load = () => Promise.reject(new Error('erfundener Fehler')); window.__normal = () => { L.load = load; }; }); await strich(cdp, z[2]); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    const box = page.locator('#wppGeblieben'); await gesagt(page); assert.match(await box.innerText(), /Erfunden-Inhalt[\s\S]*Seite 1/); const q = await box.boundingBox(); assert.ok(q.x >= 0 && q.x + q.width <= g[0] && q.y >= 0 && q.y + q.height <= g[1], JSON.stringify(q)); assert.equal(await notstand(page), 1, 'nach einem Fehler vorgemerkt');
    if (process.env.FOTOS) await page.screenshot({ path: `docs/vorschau/1.0.31/markierung-nicht-gespeichert-${g[0]}.png` });
    await page.evaluate(() => window.__normal()); await box.locator('[data-gb-nochmal]').click(); await bis(0, 'nach „Noch einmal“ leer'); await page.evaluate(() => window.WPPDokument.marker.ruhe()); assert.equal((await gespeichert(page, A)).length, 2, 'beide Striche gespeichert'); assert.equal(await box.count(), 0);
    fehler.splice(0, fehler.length, ...fehler.filter(x => !/erfundener Fehler/.test(x)));
    // 3 Inhalt: Strich, Umfärben, Radieren, Rückgängig davon, neue Notiz – kein Wort der Seite, nur die eigene Seite, kleiner als 4 KB
    await page.evaluate(() => { window.WPPDokument.marker.neu(); window.__schritte = []; const add = IDBObjectStore.prototype.add, put = IDBObjectStore.prototype.put; for (const [n, f] of [['add', add], ['put', put]]) IDBObjectStore.prototype[n] = function (v) { if (this.name === 'schritte') window.__schritte.push(JSON.stringify(v)); return f.apply(this, arguments); }; }); await page.waitForTimeout(300);
    await strich(cdp, z[3]); await ruhe(page); const id = (await gespeichert(page, A))[0].id;
    await page.evaluate(async id => { const m = window.WPPDokument.marker; await m.aendern(id, { farbe: 'Blau' }); await m.radieren(id); await m.rueckgaengig(); await m.ruhe(); }, id); await modus(page, 'notiz'); await tipp(cdp, (z[6].x0 + z[6].x1) / 2, z[6].y); await page.waitForTimeout(200); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    const woerter = await page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise, w = new Set(); for (let i = 1; i <= p.numPages; i++) (await (await p.getPage(i)).getTextContent()).items.forEach(x => x.str.split(/\s+/).forEach(y => y.length > 3 && w.add(y))); return [...w]; }, A), l = await page.evaluate(() => window.__schritte);
    assert.ok(woerter.length > 5 && l.length >= 5, woerter.length + ' Wörter, ' + l.length + ' Einträge');
    for (const e of l) { const x = JSON.parse(e); assert.deepEqual(woerter.filter(w => e.includes(w) && !/^(Erfunden|Workflow|Highlight|Text)/.test(w)), [], 'Seitentext im Notstand: ' + e.slice(0, 300)); assert.ok(e.length < 4000, 'zu groß: ' + e.length); assert.ok(!/"(text|woerter)":/.test(e), e.slice(0, 300)); assert.deepEqual(x.seiten.map((p, i) => p ? i : -1).filter(i => i >= 0), x.wo); }
    assert.equal(await notstand(page), 0);
    // 4 App beendet: nachgetragen steht der markierte Text wieder in der Markierung
    await modus(page, 'markieren', 'Rosa'); const halt = () => page.evaluate(() => { PDFLib.PDFDocument.load = () => new Promise(() => {}); }); const zt = await zeilen(page); await halt(); await strich(cdp, zt[5]); await bis(1, 'Strich liegt im Notstand');
    await page.addInitScript(() => { if (!sessionStorage.__spaet) return; delete sessionStorage.__spaet; Object.defineProperty(window, 'PDFLib', { configurable: true, get: () => undefined, set: v => { setTimeout(() => Object.defineProperty(window, 'PDFLib', { configurable: true, writable: true, value: v }), 2500); } }); }); await page.evaluate(() => { sessionStorage.__spaet = 1; }); // pdf-lib lädt spät
    await page.reload(); await bereit(); await bis(0, 'nachgetragen, leer'); await page.evaluate(() => window.WPPDokument.marker.ruhe());
    const rosa = (await gespeichert(page, A)).find(m => m.farbe === 'Rosa'), text = await page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise, a = (await (await p.getPage(1)).getAnnotations()); return a.filter(x => x.color && x.color[1] < 200 && x.color[0] > 220).map(x => x.contentsObj?.str || x.contents || ''); }, A); assert.ok(rosa); assert.equal(text.length, 1, 'genau die rosa Markierung'); assert.ok(text.some(x => x.split(' ').filter(w => woerter.includes(w)).length >= 2), 'Text der Markierung wieder da: ' + JSON.stringify(text));
    // 5 Gelöscht: Schritte einer beendeten Sitzung gehen mit; war das Dokument beim Start schon weg, bleibt nichts und es wird nichts behauptet
    const beenden = async id => { await oeffnen(page, id); await modus(page, 'markieren', 'Gelb'); const y = await zeilen(page); await halt(); await strich(cdp, y[4]); await bis(1, 'liegt'); };
    await beenden(A); await page.evaluate(async id => { await WFP.DB.del('docs', id); await WFP.DB.del('files', id); }, A); assert.equal(await notstand(page), 0, 'mit dem Dokument gelöscht');
    await page.reload(); await bereit(); await beenden(F); await page.evaluate(id => new Promise(ja => { const o = indexedDB.open('WorkflohPDF1'); o.onsuccess = () => { const t = o.result.transaction(['docs', 'files'], 'readwrite'); t.objectStore('docs').delete(id); t.objectStore('files').delete(id); t.oncomplete = () => { o.result.close(); ja(); }; }; }), F);
    await page.addInitScript(() => { window.__saetze = []; document.addEventListener('DOMContentLoaded', () => new MutationObserver(l => l.forEach(x => window.__saetze.push(x.target.textContent))).observe(document.body, { childList: true, characterData: true, subtree: true })); });
    await page.reload(); await bereit(); await bis(0, 'Dokument weg, Notstand leer'); await page.waitForTimeout(400); assert.ok(!(await page.evaluate(() => window.__saetze.some(x => /nachgetragen/.test(x)))), 'nichts nachgetragen, nichts behauptet');
    assert.deepEqual(fehler, []); await ctx.close();
  }
});
test('V5 Seitentext lässt sich gar nicht lesen oder lädt beim Beenden noch: der Strich bleibt vorgemerkt; Lesefehler wird nicht gemerkt und heißt nie „kein Text“; passt die Seite beim Nachtragen nicht, bleibt er und wird genannt', teil('VE'), async t => {
  const url = await server(t), b = await browser(t);
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), bereit = () => page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument?.marker, null, { timeout: 60000 }), bis = async (n, was) => { for (let i = 0; i < 100 && await notstand(page) !== n; i++) await page.waitForTimeout(50); assert.equal(await notstand(page), n, was); };
    const lesen = (id, wie) => page.evaluate(([id, wie]) => { const D = WFP.DB, get = D.get; D.get = function (f, k) { if (f === 'texte' && k === id) return wie === 'fehler' ? Promise.reject(new Error('erfunden')) : new Promise(() => {}); return get.apply(D, arguments); }; window.__dbZurueck = () => { D.get = get; }; window.__saetze = []; const el = document.getElementById('toast'); new MutationObserver(() => window.__saetze.push(el.textContent)).observe(el, { childList: true, characterData: true, subtree: true }); window.WPPDokument.marker.neu(); }, [id, wie]);
    const box = page.locator('#wppGeblieben'), B = await dokument(page, 'Erfunden-Anderes'), auf = async name => { const id = await dokument(page, name); await oeffnen(page, id); const z = await zeilen(page); await page.waitForTimeout(400); return [id, z]; };
    // 1 Lesen scheitert dauerhaft (Text noch nie geladen), gleich gewechselt: vorgemerkt, genannt; „Noch einmal“ holt ihn; der nächste Strich geht ohne Neustart
    let [A, z] = await auf('Erfunden-Unlesbar'); await lesen(A, 'fehler'); await modus(page, 'markieren', 'Gelb'); await strich(cdp, z[2]); await page.evaluate(id => { window.__wfpdf.oeffneDok(id); }, B); await gesagt(page);
    assert.match(await box.innerText(), /Erfunden-Unlesbar[\s\S]*Seite 1[\s\S]*nicht lesen/); assert.equal(await notstand(page), 1); assert.ok(!(await page.evaluate(() => window.__saetze.some(x => /noch kein Text/.test(x)))), 'nicht „kein Text“');
    await page.evaluate(() => window.__dbZurueck()); await box.locator('[data-gb-nochmal]').click(); await bis(0, 'nachgeholt'); assert.deepEqual(await farbenIn(page, A), ['Gelb']); assert.equal((await gespeichert(page, B)).length, 0);
    [A, z] = await auf('Erfunden-Danach'); await lesen(A, 'fehler'); await modus(page, 'markieren', 'Gelb'); await strich(cdp, z[2]); await gesagt(page); await page.evaluate(() => window.__dbZurueck()); await box.locator('[data-gb-spaeter]').click();
    await touch(cdp, 'touchStart', z[5].x0 + 3, z[5].y); await touch(cdp, 'touchMove', z[5].x0 + 60, z[5].y); await page.waitForTimeout(400); await touch(cdp, 'touchMove', z[5].x1 - 3, z[5].y); await page.waitForTimeout(200); assert.ok(await page.locator('.pm-vorschau:not([data-offen])').count(), 'Vorschau wieder da: der Lesefehler liegt nicht im Vorrat'); await touch(cdp, 'touchEnd'); assert.deepEqual(await abwarten(page, A, 1, 15000), ['Gelb'], 'Lesefehler bleibt nicht gemerkt'); await bis(1, '„Später“ lässt ihn liegen');
    await page.reload(); await bereit(); await bis(0, 'beim nächsten Start nachgetragen'); assert.deepEqual(await farbenIn(page, A), ['Gelb', 'Gelb']);
    // 2 Der Text lädt noch, die App endet
    [A, z] = await auf('Erfunden-Laedt'); await lesen(A, 'haengt'); await modus(page, 'markieren', 'Rosa'); await strich(cdp, z[3]); await bis(1, 'Zug liegt schon im Notstand'); await page.reload(); await bereit(); await bis(0, 'nachgetragen'); assert.deepEqual(await farbenIn(page, A), ['Rosa']);
    // 3 Beim Nachtragen passt die Seite nicht mehr: nichts geschrieben, vorgemerkt und genannt, nichts Falsches behauptet
    await oeffnen(page, A); await modus(page, 'markieren', 'Blau'); z = await zeilen(page); await page.waitForTimeout(300); await page.evaluate(() => { window.WPPDateiMitText = () => new Promise(() => {}); }); await strich(cdp, z[6]); await bis(1, 'liegt'); await page.waitForTimeout(600);
    await page.evaluate(async id => { const L = PDFLib, d = await L.PDFDocument.load(await WFP.DB.getFile(id)), k = await d.copyPages(d, [1, 0]); d.removePage(1); d.removePage(0); k.forEach(p => d.addPage(p)); await WFP.DB.putFile(id, await d.save({ useObjectStreams: false })); }, A); const vorher = await sha(page, A);
    await page.reload(); await bereit(); await gesagt(page); assert.match(await box.innerText(), /Erfunden-Laedt[\s\S]*Seite 1[\s\S]*Seiten wurden inzwischen geändert/); assert.equal(await sha(page, A), vorher); assert.equal(await notstand(page), 1, 'bleibt vorgemerkt'); assert.ok(!/nachgetragen/.test(await toast(page)));
    await box.locator('[data-gb-weg]').click(); await bis(0, 'verworfen');
    assert.deepEqual(fehler, []); await ctx.close();
  }
});
test('V6 Notiz entfernt, App beendet, nachgetragen: ihr Text steht weder im Notstand noch irgendwo in der Datei; die andere Markierung bleibt', teil('VE'), async t => {
  const url = await server(t), b = await browser(t), { page, fehler } = await app(b, url, [1280, 800]), A = await dokument(page, 'Erfunden-Rest'); await oeffnen(page, A);
  const reste = () => page.evaluate(async id => { const L = PDFLib, d = await L.PDFDocument.load(await WFP.DB.getFile(id)), aus = []; for (const [, o] of d.context.enumerateIndirectObjects()) if (o instanceof L.PDFDict) for (const [, v] of o.entries()) if (v && v.decodeText) try { aus.push(v.decodeText()); } catch (_) {} return aus.filter(x => /Geheimwort/.test(x)).length; }, A);
  const id = await page.evaluate(async () => { const m = window.WPPDokument.marker, a = await m.markieren(0, [{ x: 10, y: 10, w: 30, h: 2 }], 'Highlight', 'Gelb'); await m.markieren(0, [{ x: 10, y: 20, w: 30, h: 2 }], 'Highlight', 'Rosa'); await m.aendern(a, { notiz: 'Geheimwort erfunden' }); await m.ruhe(); return a; });
  assert.ok(await reste() > 0, 'vorher steht sie darin'); await page.evaluate(id => { window.__schritte = []; const add = IDBObjectStore.prototype.add; IDBObjectStore.prototype.add = function (v) { if (this.name === 'schritte') window.__schritte.push(JSON.stringify(v)); return add.apply(this, arguments); }; window.WPPDateiMitText = () => new Promise(() => {}); void window.WPPDokument.marker.radieren(id); }, id);
  for (let i = 0; i < 60 && await notstand(page) < 1; i++) await page.waitForTimeout(50); assert.equal(await notstand(page), 1); assert.ok(!(await page.evaluate(() => window.__schritte.join())).includes('Geheimwort'), 'nicht im Notstand');
  await page.reload(); await page.waitForFunction(() => window.WPPDokument?.marker && window.PDFLib, null, { timeout: 60000 }); for (let i = 0; i < 100 && await notstand(page); i++) await page.waitForTimeout(100);
  assert.equal(await notstand(page), 0); assert.deepEqual(await farbenIn(page, A), ['Rosa']); assert.equal(await reste(), 0, 'Notiztext aus der Datei weg'); assert.deepEqual(fehler, []);
});
test('E Notiz-Entwurf: beim Tippen höchstens alle 2 s im Notstand, EIN Eintrag; Absturz ohne Ereignis – nachgetragen; nach dem Speichern weg; inzwischen geändert – nichts überschrieben, vorgemerkt', teil('E'), async t => {
  const url = await server(t), b = await browser(t), feld = '#pmBlatt [data-pm-notiz]';
  for (const g of GROESSEN) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), bereit = () => page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument?.marker, null, { timeout: 60000 });
    const eintraege = () => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1', 1); o.onsuccess = () => { const r = o.result.transaction('schritte').objectStore('schritte').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.map(e => e.op.aendern ? e.op.aendern.neu.notiz : '?')); }; }; }));
    const bis = async (n, was) => { for (let i = 0; i < 100 && await notstand(page) !== n; i++) await page.waitForTimeout(50); assert.equal(await notstand(page), n, was); }, notiz = async id => (await gespeichert(page, id))[0].notiz;
    const absturz = async () => { await page.evaluate(() => { window.WPPStricheSichern = () => Promise.resolve(); }); await page.reload(); await bereit(); }; // die App endet ohne jedes Ereignis
    const auf = async name => { const id = await dokument(page, name); await oeffnen(page, id); await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page); await strich(cdp, z[3]); await ruhe(page); await tippAuf(page, cdp, '#pmBlatt [data-pm-notiz-auf]'); await page.waitForSelector(feld); await page.focus(feld); assert.equal(await notstand(page), 0, name + ': ohne Eingabe kein Entwurf'); return id; };
    // 1 Tippen ohne Pause: spätestens nach gut 2 s liegt der Stand da, immer nur EIN Eintrag; danach Pause, dann Absturz
    const A = await auf('Erfunden-Entwurf'); let hoechstens = 0, text = '', erster = 0; const t0 = Date.now();
    for (let i = 0; i < 26; i++) { await page.keyboard.type(String.fromCharCode(97 + i)); text += String.fromCharCode(97 + i); await page.waitForTimeout(150); const l = await eintraege(); hoechstens = Math.max(hoechstens, l.length); if (l.length && !erster) erster = Date.now() - t0; }
    assert.ok(erster && erster < 3000, 'beim Weitertippen liegt der Entwurf nach ' + erster + ' ms'); assert.equal(hoechstens, 1, 'ein Entwurf, immer überschrieben');
    await page.waitForTimeout(900); assert.deepEqual(await eintraege(), [text], 'nach einer Pause der ganze Text'); assert.equal(await notiz(A) === text, false, 'noch nicht in der Datei');
    await absturz(); await bis(0, 'nachgetragen und weg'); await page.evaluate(() => window.WPPDokument.marker.ruhe()); assert.equal(await notiz(A), text, 'Notiztext nach dem Absturz da');
    // 2 ✓: der Schritt löst den Entwurf ab, ohne Lücke; nach dem Speichern leer
    const B = await auf('Erfunden-Fertig'); await page.keyboard.type('Erfunden halb'); await page.waitForTimeout(800); assert.deepEqual(await eintraege(), ['Erfunden halb']); await page.keyboard.type(' ganz'); await page.evaluate(() => window.__bremsen());
    await page.evaluate(() => { window.__leer = 0; window.__lauf = (async () => { const o = await new Promise(r => { const q = indexedDB.open('WPPStricheNotstand1', 1); q.onsuccess = () => r(q.result); }); for (let i = 0; i < 60; i++) { const n = await new Promise(r => { const c = o.transaction('schritte').objectStore('schritte').count(); c.onsuccess = () => r(c.result); }); if (!n) window.__leer++; await new Promise(r => setTimeout(r, 5)); } o.close(); })(); });
    await tippAuf(page, cdp, '#pmBlatt [data-pm-fertig]'); await page.evaluate(() => window.__lauf); assert.equal(await page.evaluate(() => window.__leer), 0, 'der Text lag die ganze Zeit im Notstand'); await bis(1, 'nur noch der Schritt'); assert.deepEqual(await eintraege(), ['Erfunden halb ganz']);
    await page.evaluate(() => window.__weiter()); await ruhe(page); assert.equal(await notstand(page), 0, 'nach dem Speichern leer'); assert.equal(await notiz(B), 'Erfunden halb ganz');
    // 3 Zurück auf den alten Text und Löschen: kein Entwurf bleibt
    const C = await auf('Erfunden-Zurueck'); await page.keyboard.type('x'); await bis(1, 'Entwurf'); await page.keyboard.press('Backspace'); await bis(0, 'unverändert: weg'); await page.keyboard.type('weg damit'); await bis(1, 'Entwurf'); await tippAuf(page, cdp, '#pmBlatt [data-pm-weg]'); await ruhe(page); await page.waitForTimeout(900); assert.equal(await notstand(page), 0, 'mit der Markierung weg'); assert.equal((await gespeichert(page, C)).length, 0);
    // 4 Die gespeicherte Notiz ist inzwischen eine andere: nicht überschreiben, nennen, liegen lassen; ebenso eine entfernte Markierung
    for (const wie of ['anders', 'weg']) {
      const D = await auf('Erfunden-' + wie); await page.keyboard.type('Entwurf erfunden'); await bis(1, 'Entwurf'); await page.waitForTimeout(700);
      await page.evaluate(async ([id, wie]) => { const s = (await WFP.DB.get('docs', id)).pages, by = await WFP.DB.getFile(id), m = (await WFPMarkieren.lesen(by, s))[0]; await WFP.DB.putFile(id, wie === 'weg' ? (await WFPMarkieren.entfernen(by, s, m.id)).bytes : (await WFPMarkieren.aendern(by, s, m.id, { notiz: 'Neuer von woanders' })).bytes); }, [D, wie]);
      await absturz(); const box = page.locator('#wppGeblieben'); await gesagt(page); assert.match(await box.innerText(), new RegExp('Erfunden-' + wie + '[\\s\\S]*Seite 1[\\s\\S]*' + (wie === 'weg' ? 'gibt es nicht mehr' : 'inzwischen geändert'))); assert.equal(await notstand(page), 1, 'bleibt vorgemerkt');
      if (wie === 'weg') assert.equal((await gespeichert(page, D)).length, 0); else assert.equal(await notiz(D), 'Neuer von woanders', 'nicht überschrieben'); await box.locator('[data-gb-weg]').click(); await bis(0, 'verworfen');
    }
    assert.deepEqual(fehler, []); await ctx.close();
  }
});
test('B Notizblatt offen, Fenster schmaler, breiter, niedriger, Tastatur: Blatt ganz im Sichtbaren, dasselbe Feld, Fokus, Schreibmarke und Text bleiben; Ebene über --pm-ebene', teil('B'), async t => {
  const url = await server(t), b = await browser(t), feld = '#pmBlatt [data-pm-notiz]';
  for (const g of [[1280, 800], [360, 740]]) {
    const { page, cdp, fehler, ctx } = await app(b, url, g), A = await dokument(page, 'Erfunden-Klappen'); await oeffnen(page, A); await modus(page, 'markieren', 'Gelb'); const z = await zeilen(page); await strich(cdp, z[3]); await ruhe(page); await tippAuf(page, cdp, '#pmBlatt [data-pm-notiz-auf]'); await page.waitForSelector(feld); await page.focus(feld);
    let text = 'Erfundene Notiz'; await page.keyboard.type(text); await page.evaluate(f => { const x = document.querySelector(f); x.setSelectionRange(4, 7); window.__feld = x; }, feld);
    const pruefen = async (was, tasten = 0) => { await page.waitForTimeout(700); /* die App zeichnet die Seiten nach */ const r = await page.evaluate(([f, tasten]) => { const x = document.querySelector(f), q = document.getElementById('pmBlatt').getBoundingClientRect(), v = window.visualViewport; return { im: q.left >= -0.5 && q.right <= innerWidth + 0.5 && q.top >= -0.5 && q.bottom <= innerHeight - tasten + 0.5, q: [q.left, q.top, q.right, q.bottom].map(Math.round), fenster: [innerWidth, innerHeight - tasten], v: [v.width, v.height], selbes: x === window.__feld, fokus: document.activeElement === x, marke: [x.selectionStart, x.selectionEnd], text: x.value }; }, [feld, tasten]);
      assert.ok(r.im, g + ' ' + was + ': Blatt im Sichtbaren ' + JSON.stringify(r)); assert.deepEqual([r.selbes, r.fokus, r.marke, r.text], [true, true, [4, 7], text], g + ' ' + was + ': Feld, Fokus, Schreibmarke, Text'); };
    for (const [breite, hoehe] of [[1280, 800], [360, 740], [740, 360], [1000, 420], [360, 740], [1280, 800], [640, 800], [412, 300], [1280, 800]]) { await page.setViewportSize({ width: breite, height: hoehe }); await pruefen(breite + '×' + hoehe); }
    // Ebene: eine App mit eigener Dokumentebene (80) setzt nur die Variable
    const oben = () => page.evaluate(f => { const q = document.querySelector(f).getBoundingClientRect(); return !!document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2).closest('#pmBlatt'); }, feld);
    assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('pmBlatt')).zIndex), '40', 'ab Werk'); await page.evaluate(() => { const e = document.createElement('div'); e.id = 'ebene80'; e.style.cssText = 'position:fixed;inset:0;z-index:80'; document.body.append(e); }); assert.equal(await oben(), false, 'ohne die Variable darunter');
    await page.evaluate(() => document.documentElement.style.setProperty('--pm-ebene', '90')); assert.equal(await oben(), true, 'mit --pm-ebene: 90 darüber'); await page.evaluate(() => { document.getElementById('ebene80').remove(); document.documentElement.style.removeProperty('--pm-ebene'); });
    // weiterschreiben an derselben Stelle, dann speichern
    await page.keyboard.type('XY'); text = text.slice(0, 4) + 'XY' + text.slice(7); assert.equal(await page.inputValue(feld), text); await tippAuf(page, cdp, '#pmBlatt [data-pm-fertig]'); await ruhe(page); assert.equal((await gespeichert(page, A))[0].notiz, text);
    // Tastatur, die nur den sichtbaren Teil verkleinert (das Fenster selbst meldet nichts): das Blatt liegt vorher dort, wo sie aufgeht
    await page.setViewportSize({ width: g[0], height: g[1] }); const C = await dokument(page, 'Erfunden-Tastatur'); await oeffnen(page, C); await modus(page, 'markieren', 'Gelb'); const zc = await zeilen(page), tief = Object.values(zc).filter(q => q && q.y < g[1] - 130);
    await strich(cdp, g[0] < 600 ? zc[1] : tief[tief.length - 1]); await ruhe(page); await tippAuf(page, cdp, '#pmBlatt [data-pm-notiz-auf]'); await page.waitForSelector(feld); await page.focus(feld); text = 'Erfundene Notiz'; await page.keyboard.type(text); await page.evaluate(f => { const x = document.querySelector(f); x.setSelectionRange(4, 7); window.__feld = x; }, feld);
    const unten = await page.evaluate(() => document.getElementById('pmBlatt').getBoundingClientRect().bottom); assert.ok(unten > g[1] - 320, g + ': Blatt liegt vorher im Bereich der Tastatur: ' + unten);
    await page.evaluate(() => { const v = window.visualViewport; for (const [n, w] of [['height', () => innerHeight - 320], ['width', () => innerWidth], ['offsetTop', () => 0], ['offsetLeft', () => 0]]) Object.defineProperty(v, n, { configurable: true, get: w }); v.dispatchEvent(new Event('resize')); }); await pruefen('Tastatur auf', 320);
    await page.evaluate(() => { const v = window.visualViewport; for (const n of ['height', 'width', 'offsetTop', 'offsetLeft']) delete v[n]; v.dispatchEvent(new Event('resize')); }); await pruefen('Tastatur zu'); await tippAuf(page, cdp, '#pmBlatt [data-pm-fertig]'); await ruhe(page); assert.equal((await gespeichert(page, C))[0].notiz, text); assert.deepEqual(fehler, []); await ctx.close();
  }
});
/* Anmerkungen zählen, auch wenn PDFLib gebremst ist (pdf.js liest) */
async function gespeichert2(page, id) { return page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: (await WFP.DB.getFile(id)).slice(0) }).promise, n = (await (await p.getPage(1)).getAnnotations()).length; p.destroy(); return n; }, id); }
