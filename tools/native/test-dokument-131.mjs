// Dokumentansicht nach Klaus' Gerätetest von 1.0.30 (HS-WPP, 22.12.2026; Bausitzung WPP-B2) – DeX mit Maus, halber Bildschirm 1000 px:
// 1 Farbleiste direkt an der Stelle, Unterleiste einzeilig · 2 Notizzettel mit Stift, Text beim Darüberfahren, ✓ „Notiz fertig“ ·
// 3 Seitenraster: zweiter Tipp auf „Seiten“, Zurück-Geste, Doppeltipp · 4 Feld-Editor kompakt, nie mit der Unterleiste zusammen.
// Maus und echte Touch-Ereignisse (CDP), 360 / 1000 / 2000 px, nur erfundene PDFs. Gegenprobe: gegenprobe-dokument-131.mjs.
// WWW=<Ordner> · DOK_ALT='{"schalter":true}' · NUR_TEIL=1|…|8 · FOTOS=1 → docs/vorschau/1.0.31/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { warteOder } from './warten.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www'));
const ALT = process.env.DOK_ALT ? JSON.parse(process.env.DOK_ALT) : null;
const teil = k => ({ skip: !!process.env.NUR_TEIL && !process.env.NUR_TEIL.split(',').includes(k), timeout: 300000 });
const LAGEN = [[360, 740, 'finger'], [1000, 900, 'maus'], [1000, 900, 'finger'], [2000, 1125, 'maus'], [2000, 1125, 'finger']];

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
async function app(b, url, [breite, hoehe, art]) {
  const finger = art === 'finger', ctx = await b.newContext({ viewport: { width: breite, height: hoehe }, hasTouch: finger, isMobile: breite < 600, deviceScaleFactor: process.env.FOTOS ? 2 : 1 });
  const page = await ctx.newPage(), fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.addInitScript(alt => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.30' });
    window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } };
    try { localStorage.setItem('wpp_ocr_v1', 'aus'); } catch (_) {}
    if (alt) { window.__dokAlt = alt; for (const k of Object.keys(alt)) if (k.startsWith('__')) window[k] = true; }
  }, ALT);
  if (process.env.DROSSEL) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.DROSSEL }); // langsames Gerät
  await page.goto(url);
  await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument && window.WFPMarkieren, null, { timeout: 60000 });
  const cdp = finger ? await ctx.newCDPSession(page) : null;
  const t = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p[0], y: p[1], id: 1 }] : [] });
  const zeiger = {
    tipp: async (x, y) => { if (!finger) return page.mouse.click(x, y); await t('touchStart', [x, y]); await t('touchEnd'); },
    strich: async (x0, y0, x1, y1) => {
      if (!finger) { await page.mouse.move(x0, y0); await page.mouse.down(); await page.mouse.move(x1, y1, { steps: 6 }); await page.mouse.up(); return; }
      await t('touchStart', [x0, y0]); for (let i = 1; i <= 6; i++) await t('touchMove', [x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6]); await t('touchEnd');
    }
  };
  zeiger.auf = async sel => { const r = await rect(page, sel); assert.ok(r, 'nicht da: ' + sel); await zeiger.tipp((r.l + r.r) / 2, (r.t + r.b) / 2); };
  return { page, fehler, zeiger, ctx, was: breite + ' px, ' + art, name: breite + 'x' + hoehe };
}
/* Erfundener Bescheid: n Seiten, Überschrift und 14 Zeilen; rand = linker Abstand der Schrift in Punkt */
async function bescheid(page, n = 2, name = 'Erfundener-Bescheid', rand = 60) {
  await page.evaluate(async ({ n, name, rand }) => {
    const L = PDFLib, pdf = await L.PDFDocument.create(), f = await pdf.embedFont(L.StandardFonts.Helvetica);
    for (let s = 0; s < n; s++) { const p = pdf.addPage([595, 842]); p.drawText('Bescheid Musterstadt Seite ' + (s + 1), { x: rand, y: 800, size: 18, font: f }); for (let i = 0; i < 14; i++) p.drawText('Gegen diesen erfundenen Bescheid ist der Widerspruch moeglich Zeile ' + (i + 1), { x: rand, y: 770 - i * 30, size: 12, font: f }); }
    await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, {});
  }, { n, name, rand });
  await page.waitForFunction(n => document.getElementById('sc-ed').classList.contains('on') && window.__wfpdf.S.doc && document.querySelectorAll('#seiten > .seite').length === n, n, { timeout: 30000 });
  await page.waitForTimeout(500);
}
const rect = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null; }, sel);
const schneiden = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5 && a.t < b.b - 0.5 && b.t < a.b - 0.5;
/* Textzeilen der Seite 1 in Bildschirmpunkten; Schlüssel = Zeilennummer, 0 = Überschrift */
const zeilen = page => page.evaluate(async () => {
  const S = window.__wfpdf.S, p = await S.pdf.getPage(1), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent(), r = document.querySelector('#seiten > .seite[data-i="0"]').getBoundingClientRect(), out = {};
  for (const it of tc.items) { if (!it.str.trim()) continue; const m = /Zeile (\d+)$/.exec(it.str), tr = pdfjsLib.Util.transform(vp.transform, it.transform), fh = Math.hypot(tr[2], tr[3]);
    out[m ? m[1] : 0] = { l: r.left + tr[4] / vp.width * r.width, r: r.left + (tr[4] + it.width) / vp.width * r.width, t: r.top + (tr[5] - fh) / vp.height * r.height, b: r.top + (tr[5] + fh * 0.2) / vp.height * r.height, y: r.top + (tr[5] - fh * 0.35) / vp.height * r.height }; }
  return out;
});
const ruhe = async page => { await page.evaluate(() => window.WPPDokument.marker.ruhe()); await page.waitForFunction(() => !document.querySelector('.pm-vorschau, [data-geht]'), null, { timeout: 20000 }); await page.waitForTimeout(150); };
const gespeichert = page => page.evaluate(async () => { const d = window.__wfpdf.S.doc; return (await WFPMarkieren.lesen(await WFP.DB.getFile(d.id), d.pages)).map(m => ({ id: m.id, art: m.art, farbe: m.farbe, notiz: m.notizGesetzt ? m.notiz : '', x: m.rahmen[0].x, y: m.rahmen[0].y, w: m.rahmen[0].w })); });
async function foto(page, name) { if (!process.env.FOTOS) return; const ziel = join(root, 'docs/vorschau/1.0.31'); await mkdir(ziel, { recursive: true }); await page.waitForTimeout(300); await page.screenshot({ path: join(ziel, name + '.png') }); }
/* Warten, bis nichts mehr rückt (Spalte auf oder zu, Seite neu gezeichnet): Lage der Seite, der Spalte und von sel viermal hintereinander gleich. Feste
   Pausen reichten auf langsamen Rechnern nicht, der Tipp ging dann neben sein Ziel (CI 51224534515). Fehlt sel, wird das gesagt. */
async function steht(page, sel = null) {
  let vor = '', gleich = 0; for (let i = 0; i < 200 && gleich < 4; i++) { const j = await page.evaluate(sel => { const l = ['#seiten > .seite[data-i="0"]', '#wppUnter', '#edFlaeche', sel].map(s => { const e = s && document.querySelector(s), r = e && e.getBoundingClientRect(); return r ? [r.left, r.top, r.width, r.height].map(Math.round).join() : s === sel && sel ? 'fehlt' : '-'; }); return l.join('|') + (document.querySelector('.pm-vorschau, [data-geht]') ? '…' + performance.now() : ''); }, sel); gleich = j === vor && !j.endsWith('fehlt') ? gleich + 1 : 0; vor = j; await page.waitForTimeout(60); }
  assert.ok(gleich >= 4, 'kommt nicht zur Ruhe oder fehlt: ' + (sel || 'Seite') + ' ' + vor);
}
/* „Markieren“ einschalten (Gruppe) */
async function markierenAn(page, z) { await z.auf('#wppWzLeiste [data-gruppe="markieren"]'); await page.waitForSelector('#wppUnter[data-gruppe="markieren"]'); await page.waitForTimeout(400); await steht(page); }

test('1 Farbleiste nach dem Strich: über dem Wort beim Zeiger, nie darauf, stört den nächsten Strich nicht; Werkzeuge in einer schmalen Spalte', teil('1'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of LAGEN) {
    const { page, fehler, zeiger, ctx, was, name } = await app(b, url, lage); await bescheid(page); await markierenAn(page, zeiger);
    if (lage[0] >= 600) for (const gross of ['', '125%']) { // auch mit großer Schrift (A··A): eine schmale Spalte neben der Leiste, kein Wort ragt hinaus, nichts auf dem Dokument (1.0.33)
      await page.evaluate(g => { document.documentElement.style.fontSize = g; window.dispatchEvent(new Event('resize')); }, gross); await page.waitForTimeout(400);
      const h = await page.evaluate(() => { const u = document.getElementById('wppUnter'), q = u.getBoundingClientRect(), L = document.getElementById('wppWzLeiste').getBoundingClientRect(), f = document.getElementById('edFlaeche').getBoundingClientRect(); return { schmal: q.width <= L.width, daneben: q.right <= L.left, frei: f.right <= q.left, im: q.top >= 0 && q.bottom <= innerHeight, worte: u.scrollWidth <= u.clientWidth }; });
      assert.deepEqual(h, { schmal: true, daneben: true, frei: true, im: true, worte: true }, was + ' ' + gross + ': zweite Spalte');
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; window.dispatchEvent(new Event('resize')); }); await page.waitForTimeout(400);
    let z = await zeilen(page); const q = z[6], x0 = q.l + 3, x1 = q.l + (q.r - q.l) * 0.5;
    await zeiger.strich(x0, q.y, x1, q.y); await warteOder(page, 'kurze Leiste nach dem Strich', () => { const b = document.getElementById('pmBlatt'); return b && b.classList.contains('pm-kurz') && b.getBoundingClientRect().width > 0 ? true : !document.querySelector('.pm-vorschau, [data-geht]') && window.WPPDokument.marker.marken.length + ' Markierungen, ' + (b ? 'Blatt „' + b.className + '“' : 'keine Leiste'); }, null, { mal: 50 });
    const pruefen = async wann => { // Leiste über der Marke, beim Zeiger, nicht auf der Marke
      const l = await rect(page, '#pmBlatt'), w = await zeilen(page), marke = { l: w[6].l, r: x1, t: w[6].t, b: w[6].b };
      assert.ok(l, was + wann + ': Leiste steht'); assert.ok(!schneiden(l, marke), was + wann + ': nicht auf der Markierung'); assert.ok(l.b <= marke.t + 1, was + wann + ': über dem Wort (' + l.b + ' / ' + marke.t + ')');
      assert.ok(marke.t - l.b <= 20, was + wann + ': direkt darüber'); assert.ok(l.l <= x1 && l.r >= x1 - 1, was + wann + ': beim Zeiger'); assert.ok(l.l >= 0 && l.r <= lage[0] && l.h <= 44, was + wann + ': im Bild, eine Zeile');
    };
    await pruefen(', sofort'); await ruhe(page); await pruefen(', nach dem Speichern');
    const kn = await page.evaluate(() => [...document.querySelectorAll('#pmBlatt button')].map(k => { const r = k.getBoundingClientRect(); return [k.getAttribute('aria-label'), Math.min(r.width, r.height)]; }));
    assert.deepEqual(kn.map(k => k[0]), ['Gelb', 'Grün', 'Blau', 'Rosa', 'Orange', 'Als Unterstreichung', 'Notiz dazu', 'Entfernen'], was); assert.ok(kn.every(k => k[1] >= 23.9), was + ': Knöpfe ≥ 24 px');
    await foto(page, 'farbleiste-' + name + '-' + lage[2]);
    // Farbe ändern: im PDF, Leiste bleibt, gilt auch für den nächsten Strich
    await zeiger.auf('#pmBlatt [data-pm-farbe="Grün"]'); await ruhe(page); assert.deepEqual((await gespeichert(page)).map(m => m.farbe), ['Grün'], was); assert.ok(await rect(page, '#pmBlatt'), was + ': bleibt nach der Farbwahl');
    assert.equal(await page.evaluate(() => document.querySelector('#wppUnter [data-farbe="Grün"]').getAttribute('aria-pressed')), 'true', was + ': Farbe gilt weiter');
    // Der nächste Strich beginnt AUF der Leiste (Zeile darüber) und gilt dem Blatt darunter
    z = await zeilen(page); const l = await rect(page, '#pmBlatt'), zn = [5, 4, 3, 2].find(n => z[n].y > l.t + 3 && z[n].y < l.b - 3 && l.r - 6 > z[n].l && l.l + 6 < z[n].r); assert.ok(zn, was + ': eine Zeile liegt unter der Leiste');
    const xs = Math.max(l.l + 8, z[zn].l + 3); await zeiger.strich(xs, z[zn].y, z[zn].r - 3, z[zn].y); await ruhe(page);
    let g = await gespeichert(page); assert.equal(g.length, 2, was + ': Strich über die Leiste hinweg zählt'); assert.equal(g[1].farbe, 'Grün');
    // Weiterarbeiten: ein Tipp daneben schließt, nichts wird geändert
    assert.ok(await rect(page, '#pmBlatt'), was); const s = await rect(page, '#edFlaeche'); await zeiger.tipp(s.l + 2, s.b - 6); await page.waitForTimeout(150); assert.equal(await rect(page, '#pmBlatt'), null, was + ': verschwindet beim Weiterarbeiten'); assert.equal((await gespeichert(page)).length, 2);
    // Löschen und Unterstreichen an der Stelle, gleich nach dem Strich (noch nicht gespeichert)
    z = await zeilen(page); await zeiger.strich(z[9].l + 3, z[9].y, z[9].r - 3, z[9].y); await page.waitForSelector('#pmBlatt'); await zeiger.auf('#pmBlatt [data-pm-weg]'); await ruhe(page); assert.equal((await gespeichert(page)).length, 2, was + ': gelöscht');
    z = await zeilen(page); await zeiger.strich(z[9].l + 3, z[9].y, z[9].r - 3, z[9].y); await page.waitForSelector('#pmBlatt'); await zeiger.auf('#pmBlatt [data-pm-art]'); await ruhe(page); g = await gespeichert(page); assert.deepEqual(g.map(m => m.art).sort(), ['Highlight', 'Highlight', 'Underline'], was);
    await zeiger.auf('#wppUnter [data-farbe="Gelb"]'); await page.waitForTimeout(200);
    // Oben kein Platz: daneben, oder über dem Kopf – nie auf dem Wort, nie darunter
    await page.evaluate(() => { document.getElementById('edFlaeche').scrollTop = 0; }); z = await zeilen(page);
    const fl = await rect(page, '#edFlaeche'); await page.evaluate(d => { document.getElementById('edFlaeche').scrollTop = d; }, z[2].t - fl.t - 4); await page.waitForTimeout(200); z = await zeilen(page);
    await zeiger.strich(z[2].l + 3, z[2].y, z[2].l + (z[2].r - z[2].l) * 0.4, z[2].y); await page.waitForSelector('#pmBlatt'); await ruhe(page);
    z = await zeilen(page); const o = await rect(page, '#pmBlatt'), oben = { l: z[2].l, r: z[2].l + (z[2].r - z[2].l) * 0.4, t: z[2].t, b: z[2].b };
    assert.ok(!schneiden(o, oben) && o.t < oben.b, was + ': oben eng → daneben oder darüber ' + JSON.stringify([o, oben])); assert.ok(o.t >= 0 && o.l >= 0 && o.r <= lage[0], was);
    await foto(page, 'farbleiste-oben-eng-' + name + '-' + lage[2]);
    assert.deepEqual(fehler, [], was); await ctx.close();
  }
});

test('2 Notiz: Zettel mit Stift ≥ 24 px links vor der Zeile, verdeckt keinen Text, auch an Markierungen; Maus zeigt den Text; ✓ „Notiz fertig“ speichert und schließt', teil('2'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of LAGEN) for (const rand of [60, 36]) {
    const { page, fehler, zeiger, ctx, was: w0, name } = await app(b, url, lage), was = w0 + ', Rand ' + rand; await bescheid(page, 2, 'Erfundener-Bescheid', rand); await markierenAn(page, zeiger);
    // Marke mit Notiz (über die Leiste an der Stelle), dann freie Notiz rechts in einer Zeile
    let z = await zeilen(page); await zeiger.strich(z[4].l + 3, z[4].y, z[4].l + (z[4].r - z[4].l) * 0.5, z[4].y); await page.waitForSelector('#pmBlatt.pm-kurz'); await zeiger.auf('#pmBlatt [data-pm-notiz-auf]');
    await page.waitForSelector('#pmBlatt [data-pm-notiz]', { timeout: 10000 }); await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene Notiz zur Marke');
    const kn = await page.evaluate(() => { const l = [...document.querySelectorAll('#pmBlatt button')], f = l.findIndex(x => x.matches('[data-pm-fertig]')); return { wort: l[f] && l[f].getAttribute('aria-label'), danach: l[f + 1] && l[f + 1].matches('[data-pm-weg]'), links: l[f] && l[f].getBoundingClientRect().right <= l[f + 1].getBoundingClientRect().left }; });
    assert.deepEqual(kn, { wort: 'Notiz fertig', danach: true, links: true }, was + ': ✓ links neben dem Mülleimer');
    if (rand === 60) await foto(page, 'notizfenster-' + name + '-' + lage[2]);
    await zeiger.auf('#pmBlatt [data-pm-fertig]'); await page.waitForTimeout(100); assert.equal(await rect(page, '#pmBlatt'), null, was + ': ✓ schließt'); await ruhe(page);
    assert.deepEqual((await gespeichert(page)).map(m => m.notiz), ['Erfundene Notiz zur Marke'], was + ': ✓ speichert');
    await zeiger.auf('#wppUnter [data-werkzeug="notiz"]'); await page.waitForTimeout(200); await steht(page); z = await zeilen(page); await zeiger.tipp(z[8].l + (z[8].r - z[8].l) * 0.8, z[8].y);
    await page.waitForSelector('#pmBlatt [data-pm-notiz]', { timeout: 10000 }); await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene freie Notiz'); await zeiger.auf('#pmBlatt [data-pm-fertig]'); await page.waitForTimeout(100); await ruhe(page);
    await page.waitForFunction(() => document.querySelectorAll('.pm-notiz').length === 2, null, { timeout: 5000 }).catch(() => {}); // der Zettel an der Marke braucht den Seitentext und wird unter Last einen Moment später gezeichnet; gezählt wird unten
    z = await zeilen(page); const s = await rect(page, '#seiten > .seite[data-i="0"]');
    const zettel = await page.evaluate(() => [...document.querySelectorAll('.pm-notiz')].map(n => { const r = n.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, stift: n.querySelectorAll('svg path').length >= 4, marke: n.dataset.zuMarke != null }; }).sort((a, b) => a.t - b.t));
    assert.equal(zettel.length, 2, was); assert.deepEqual(zettel.map(n => n.marke), [true, false], was);
    zettel.forEach((n, i) => { const ze = z[i ? 8 : 4]; assert.ok(n.w >= 23.9 && n.h >= 23.9 && n.stift, was + ': Zettel mit Stift ≥ 24 px'); assert.ok(n.r < ze.l - 1, was + ': links vor der Zeile, mit Abstand (' + n.r + ' / ' + ze.l + ')'); assert.ok(ze.l - n.r < s.w * 0.05, was + ': nah an der Zeile'); assert.ok(Math.abs((n.t + n.b) / 2 - (ze.t + ze.b) / 2) < 8, was + ': auf Höhe der Zeile'); assert.ok(Object.values(z).every(q => !schneiden(n, q)), was + ': verdeckt keinen Text'); });
    // Die gespeicherte Notiz im PDF deckt sich mit dem Zettel (kein zweites Symbol daneben)
    const pdfN = (await gespeichert(page)).find(m => m.art === 'Text'); assert.ok(s.l + pdfN.x / 100 * s.w >= zettel[1].l - 1 && s.l + (pdfN.x + pdfN.w) / 100 * s.w <= zettel[1].r + 1, was + ': Symbol im PDF liegt unter dem Zettel');
    if (rand === 60) await foto(page, 'notizzettel-' + name + '-' + lage[2]);
    if (lage[2] === 'maus') { for (const [sel, text] of [['.pm-notiz[data-zu-marke]', 'Erfundene Notiz zur Marke'], ['.pm-notiz:not([data-zu-marke])', 'Erfundene freie Notiz']]) { const r = await rect(page, sel); await page.mouse.move((r.l + r.r) / 2, (r.t + r.b) / 2); await page.waitForTimeout(80); assert.equal(await page.evaluate(() => (document.getElementById('pmHinweis') || {}).textContent), text, was + ': Maus darüber zeigt die Notiz'); }
      if (rand === 60) await foto(page, 'notiz-maus-' + name); await page.mouse.move(s.l + s.w / 2, z[12].y + 40); await page.waitForTimeout(80); assert.equal(await rect(page, '#pmHinweis'), null, was); }
    // Die Seiten werden neu gezeichnet und der Seitentext kommt erst nach 0,8 s: der Zettel bleibt die ganze Zeit an seiner Stelle
    const weg = await page.evaluate(async () => { const D = WFP.DB, get = D.get, lage = () => [...document.querySelectorAll('.pm-notiz')].map(n => { const r = n.getBoundingClientRect(); return [r.left, r.top].map(Math.round).join(); }).sort().join(' '), soll = lage(), aus = new Set(); let gelesen = 0;
      D.get = async function (f) { if (f === 'texte') { gelesen++; await new Promise(r => setTimeout(r, 800)); } return get.apply(D, arguments); }; window.WPPDokument.marker.neu(); const ab = performance.now(); while (performance.now() - ab < 1500) { aus.add(lage()); await new Promise(r => setTimeout(r, 16)); } D.get = get; aus.delete(soll); return { anders: [...aus], gelesen: gelesen > 0 }; });
    assert.deepEqual(weg, { anders: [], gelesen: true }, was + ': Zettel bleibt stehen, während der Seitentext neu gelesen wird');
    // Tipp öffnet zum Bearbeiten – auch im Modus „Markieren“ und ohne Werkzeug
    for (const m of ['markieren', null]) { await page.evaluate(m => window.WPPDokument.marker.modus(m), m); await page.waitForTimeout(450); /* Esc schließt die Spalte, die Seite wird breiter gezeichnet */ await steht(page, '.pm-notiz[data-zu-marke]'); await zeiger.auf('.pm-notiz[data-zu-marke]'); await warteOder(page, 'Tipp auf den Zettel öffnet die Notiz (' + (m || 'ohne Werkzeug') + ')', () => { const f = document.querySelector('#pmBlatt [data-pm-notiz]'), b = document.getElementById('pmBlatt'); return f && f.getBoundingClientRect().width > 0 || (b ? 'Blatt „' + b.className + '“ ohne Notizfeld' : 'nichts geöffnet'); }, null, { mal: 80 }); assert.equal(await page.inputValue('#pmBlatt [data-pm-notiz]'), 'Erfundene Notiz zur Marke', was); await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
    // Radieren auf dem Zettel einer Marke nimmt nur die Notiz, die Marke bleibt
    await page.evaluate(() => window.WPPDokument.marker.modus('radieren')); await page.waitForTimeout(150); await steht(page, '.pm-notiz[data-zu-marke]'); await zeiger.auf('.pm-notiz[data-zu-marke]'); await page.waitForTimeout(200); await ruhe(page);
    const g = await gespeichert(page); assert.deepEqual(g.map(m => m.art + ':' + m.notiz).sort(), ['Highlight:', 'Text:Erfundene freie Notiz'], was);
    assert.deepEqual(fehler, [], was); await ctx.close();
  }
});

test('3 Seitenraster: zweiter Tipp auf „Seiten“, Zurück-Geste und Doppeltipp auf eine Seite führen zur Einzelansicht; Änderungen gehen nicht verloren', teil('3'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of LAGEN) {
    const { page, fehler, zeiger, ctx, was, name } = await app(b, url, lage); await bescheid(page, 5, 'Erfundener-Fuenfseiter');
    const auf = async () => { await zeiger.auf('#wppWzLeiste [data-gruppe="seiten"]'); await page.waitForSelector('#wppSeiten [data-seite-karte="4"]'); await page.waitForTimeout(300); }, zu = () => warteOder(page, 'Seitenraster geht zu', () => !document.getElementById('wppSeiten') || 'Raster steht noch, Hinweis „' + document.getElementById('toast').textContent + '“', null, { mal: 100 });
    const gedrueckt = () => page.evaluate(() => document.querySelector('#wppWzLeiste [data-gruppe="seiten"]').getAttribute('aria-pressed'));
    await auf(); assert.equal(await gedrueckt(), 'true', was); await foto(page, 'raster-' + name + '-' + lage[2]);
    await zeiger.auf('#wppWzLeiste [data-gruppe="seiten"]'); await zu(); assert.equal(await gedrueckt(), 'false', was);
    assert.ok(await page.evaluate(() => document.getElementById('sc-ed').classList.contains('on')), was);
    // Zurück: nur das Raster zu; danach Zurück = Bibliothek
    await auf(); await page.evaluate(() => history.back()); await zu(); await page.waitForTimeout(200);
    assert.deepEqual(await page.evaluate(() => [document.getElementById('sc-ed').classList.contains('on'), !!window.__wfpdf.S.doc, location.hash]), [true, true, '#dok'], was + ': Zurück schließt nur das Raster');
    // Doppeltipp auf Seite 4: springt dorthin
    await auf(); await page.evaluate(() => document.querySelector('[data-seite-karte="3"]').scrollIntoView({ block: 'center' })); await page.waitForTimeout(150);
    const k = await rect(page, '[data-seite-karte="3"] small'); for (let i = 0; i < 2; i++) { await zeiger.tipp(k.l + 20, k.t + k.h / 2); await page.waitForTimeout(60); }
    await zu(); await warteOder(page, 'Doppeltipp auf eine Karte springt zu ihrer Seite', () => window.WPPDokument.jetzt === 3 || 'steht auf Seite ' + (window.WPPDokument.jetzt + 1) + ' statt 4', null, { mal: 50 });
    // Gedreht und gelöscht, dann zweiter Tipp: übernommen, mit Rückgängig
    await auf(); await zeiger.auf('[data-seite-karte="0"] [data-seite-drehen]'); await page.waitForTimeout(100); await zeiger.auf('[data-seite-karte="1"] [data-seite-weg]'); await page.waitForTimeout(100);
    await zeiger.auf('#wppWzLeiste [data-gruppe="seiten"]'); await zu(); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.__wfpdf.S.doc.pages.length), 4, was + ': Änderung übernommen');
    await page.waitForSelector('#toast.an [data-rueckgaengig]'); await zeiger.auf('#toast [data-rueckgaengig]'); await page.waitForFunction(() => window.__wfpdf.S.doc.pages.length === 5, null, { timeout: 15000 });
    await page.waitForTimeout(500); await page.evaluate(() => history.back()); await page.waitForFunction(() => !document.getElementById('sc-ed').classList.contains('on'), null, { timeout: 5000 });
    assert.deepEqual(fehler, [], was); await ctx.close();
  }
});

test('4 Feld-Editor: kompakt (28-px-Zeilen), schmaler Schieber, unten nie mit den Werkzeugen zusammen; Markieren oder Feld, was zuletzt gewählt wurde', teil('4'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of LAGEN) {
    const { page, fehler, zeiger, ctx, was, name } = await app(b, url, lage); await bescheid(page);
    const da = () => page.evaluate(() => { const f = document.getElementById('edFuss'), u = document.getElementById('wppUnter'); const q = f.getBoundingClientRect(), da = getComputedStyle(f).display !== 'none' && q.height > 0, w = u && u.getBoundingClientRect(), fl = document.getElementById('edFlaeche').getBoundingClientRect();
      // unter: die Werkzeuge nehmen dem Dokument unten Platz weg oder liegen auf dem Editor (bis 1.0.32 als Unterleiste)
      return { fuss: da, werkzeuge: u ? u.dataset.gruppe : '', unter: !!w && (parseFloat(getComputedStyle(document.getElementById('sc-ed')).getPropertyValue('--wpp-unter-u')) > 0 || (da && w.bottom > q.top + 1 && w.left < q.right && w.right > q.left) || w.left < fl.right - 1), marke: document.documentElement.dataset.pmModus || '', h: q.height }; });
    // Textfeld aus der offenen Unterleiste „Markieren“ (die blieb bisher stehen) und setzen
    await markierenAn(page, zeiger); await zeiger.auf('#wppUnter [data-werkzeug="text"]'); await page.waitForTimeout(400); let d = await da(); assert.ok(d.fuss && !d.unter && !d.marke && d.werkzeuge === 'markieren', was + ': beim Setzen unten nur der Editor, das Markieren ist aus ' + JSON.stringify(d));
    const z = await zeilen(page); const hinweis = () => page.evaluate(() => { const t = document.getElementById('toast'); return t.classList.contains('an') ? t.textContent : ''; }); assert.match(await hinweis(), /Tippe auf die Stelle/, was);
    await zeiger.tipp(z[5].l + 40, z[5].y); await page.waitForSelector('#eigLabel'); await page.waitForTimeout(400);
    assert.equal(await hinweis(), '', was + ': Feld gesetzt, Hinweis weg');
    d = await da(); assert.ok(d.fuss && !d.unter, was + ': gewähltes Feld: unten nur der Editor'); assert.ok(d.h <= (lage[0] < 600 ? 160 : 100), was + ': kompakt (' + d.h + ')');
    const m = await page.evaluate(() => [...document.querySelectorAll('#edFuss input:not([type=checkbox]), #edFuss select, #edFuss button')].filter(x => x.offsetHeight).map(x => x.offsetHeight)); assert.ok(m.length >= 5 && m.every(h => h >= 24 && h <= 30), was + ': 28-px-Zeilen ' + m);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('#edFuss .eig, #edFuss .eigenschaften button')].every(x => x.getBoundingClientRect().right <= innerWidth + 1)), was + ': nichts ragt hinaus');
    await foto(page, 'feld-editor-' + name + '-' + lage[2]);
    // Markieren gewählt → Editor geht; Markieren beendet → er ist wieder da, das Feld blieb gewählt
    await zeiger.auf('#wppUnter [data-farbe="Gelb"]'); await page.waitForTimeout(400); d = await da(); assert.ok(d.marke === 'markieren' && !d.fuss, was + ': Markieren: kein Editor ' + JSON.stringify(d));
    await zeiger.auf(lage[0] <= 600 ? '[data-unter-zurueck]' : '#wppWzLeiste [data-gruppe="markieren"]'); await page.waitForTimeout(400); d = await da(); assert.ok(!d.werkzeuge && d.fuss, was + ': wieder der Editor');
    // Feld ändern geht: Bezeichnung und Inhalt landen am Feld
    await page.fill('#eigLabel', 'Erfundene Bezeichnung'); await page.fill('#eigWert', 'Erfundener Inhalt'); assert.deepEqual(await page.evaluate(() => window.__wfpdf.S.doc.fields.map(f => [f.label, f.value])), [['Erfundene Bezeichnung', 'Erfundener Inhalt']], was);
    // „Felder setzen“: Feldarten in einer Zeile; der Schieber ist schmal und nicht rot
    await zeiger.auf('#wppWzLeiste [data-gruppe="ausfuellen"]'); await zeiger.auf('#wppUnter [data-werkzeug="felder"]'); await page.waitForTimeout(500); d = await da(); assert.ok(d.fuss && !d.unter && d.werkzeuge === 'ausfuellen', was + ': Felder setzen: unten nur der Editor, die Werkzeuge bleiben in der Leiste ' + JSON.stringify(d));
    const w = await page.evaluate(() => { const r = document.querySelector('#edFuss .werkzeug').getBoundingClientRect(), g = document.querySelector('#edFuss .wfsch:not([hidden]) .wfsch-griff'), c = g && getComputedStyle(g); return { h: r.height, griff: g ? g.offsetHeight : 0, farbe: c ? c.backgroundColor : '' }; });
    assert.ok(w.h <= 34, was + ': Feldarten eine Zeile (' + w.h + ')'); assert.ok(w.griff <= 6 && w.farbe !== 'rgb(224, 35, 27)', was + ': kein dicker roter Schieber ' + JSON.stringify(w));
    await foto(page, 'felder-setzen-' + name + '-' + lage[2]);
    assert.deepEqual(fehler, [], was); await ctx.close();
  }
});

test('5 Name der App in der PDF: ein anderer Name steht so in Zusammengeführtem und an Anmerkungen; Vorgabe „Workflow PDF Pro“', teil('5'), async t => {
  const url = await server(t), b = await browser(t);
  for (const name of [null, 'Erfundene Akte Prüfstück']) {
    const { page, fehler, ctx } = await app(b, url, [1000, 900, 'maus']); await bescheid(page, 1, 'Erfunden-Name');
    if (name) await page.evaluate(n => { window.WPP_PROGRAMM = n; }, name);
    const soll = name || 'Workflow PDF Pro', z = await zeilen(page);
    await page.evaluate(() => window.WPPDokument.marker.modus('markieren')); await page.mouse.move(z[3].l + 3, z[3].y); await page.mouse.down(); await page.mouse.move(z[3].r - 3, z[3].y, { steps: 5 }); await page.mouse.up(); await ruhe(page);
    await page.evaluate(() => window.WPPDokument.marker.modus('notiz')); await page.mouse.click(z[8].l + 60, z[8].y); await page.waitForSelector('#pmBlatt [data-pm-notiz]', { timeout: 10000 }); await page.keyboard.press('Escape'); await ruhe(page);
    const id = await page.evaluate(() => window.__wfpdf.S.doc.id);
    assert.deepEqual(await page.evaluate(async () => { const d = window.__wfpdf.S.doc; return (await WFPMarkieren.lesen(await WFP.DB.getFile(d.id), d.pages)).map(m => m.art + ':' + m.titel).sort(); }), ['Highlight:' + soll, 'Text:' + soll]);
    await page.evaluate(id => window.WPPDokument.zusammenMit([id]), id); await page.waitForSelector('[data-zf-los]:not([disabled])', { timeout: 10000 }); await page.click('[data-zf-los]');
    const neu = await page.waitForFunction(id => { const d = window.__wfpdf.S.docs.find(x => x.id !== id); return d && d.id; }, id, { timeout: 15000 });
    const info = await page.evaluate(async id => { const p = await PDFLib.PDFDocument.load(await WFP.DB.getFile(id), { updateMetadata: false }); return [p.getProducer(), p.getCreator()]; }, await neu.jsonValue());
    assert.deepEqual(info, [soll, soll + ' · zusammengeführt']); assert.deepEqual(fehler, []); await ctx.close();
  }
});

test('6 Niedriges Fenster (unter 420 px): eine schmale Kopfzeile, App-Kopf auf Tipp, Werkzeugleiste ganz im Bild; beim Tippen springt nichts', teil('6'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of [[653, 280, 'finger'], [740, 360, 'finger'], [1000, 300, 'maus']]) {
    const { page, fehler, zeiger, ctx, was, name } = await app(b, url, lage); await bescheid(page);
    const mass = () => page.evaluate(() => { const r = s => { const q = document.querySelector(s).getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom, h: q.height }; }; const L = document.getElementById('wppWzLeiste');
      return { app: r('header.kopf').h, dok: r('#wppDokKopf'), fl: r('#edFlaeche'), leiste: r('#wppWzLeiste'), rollt: L.scrollHeight > L.clientHeight + 1, seite: document.documentElement.scrollHeight - innerHeight,
        gruppen: [...L.querySelectorAll('[data-gruppe]')].map(g => { const q = g.getBoundingClientRect(); return { id: g.dataset.gruppe, name: g.getAttribute('aria-label') || g.textContent.trim(), min: Math.min(q.width, q.height), t: q.top, b: q.bottom }; }),
        kopfKnoepfe: [...document.querySelectorAll('#wppDokKopf button')].filter(x => x.offsetWidth).map(x => { const q = x.getBoundingClientRect(); return { l: q.left, r: q.right, w: q.width, h: q.height }; }) }; });
    let m = await mass();
    assert.ok(m.app === 0 && m.dok.t === 0 && m.dok.h <= 38, was + ': nur eine schmale Zeile (' + m.app + ' + ' + m.dok.h + ')'); assert.ok(Math.abs(m.fl.t - m.dok.b) <= 1 && Math.abs(m.fl.b - lage[1]) <= 1 && m.seite <= 0, was + ': das Dokument füllt den Rest');
    assert.ok(m.leiste.t >= m.dok.b && m.leiste.b <= lage[1] && !m.rollt, was + ': Leiste ganz im Bild ' + JSON.stringify(m.leiste)); assert.equal(m.gruppen.length, 7); assert.ok(m.gruppen.every(g => g.min >= 24 && g.name && g.b <= m.leiste.b), was + ': 6 Werkzeuge ≥ 24 px, mit Namen');
    assert.ok(m.kopfKnoepfe.every((k, i) => k.l >= 0 && k.r <= lage[0] && k.h >= 23.9 && (!i || k.l >= m.kopfKnoepfe[i - 1].r - 0.5)), was + ': Kopf-Knöpfe im Bild, ohne Überdeckung');
    await page.waitForFunction(() => !document.getElementById('toast').classList.contains('an'), null, { timeout: 10000 }).catch(() => {}); await foto(page, 'niedrig-' + name);
    // App-Kopf holen: er liegt darüber, das Dokument rutscht nicht; sein Feld geht auf; ein Tipp ins Dokument klappt ihn weg
    await zeiger.auf('[data-dok-appkopf]'); await page.waitForTimeout(200); let n = await mass(); assert.ok(n.app >= 40 && n.fl.t === m.fl.t, was + ': App-Kopf da, Dokument an seiner Stelle'); await foto(page, 'niedrig-app-kopf-' + name);
    await zeiger.auf('#wppMehr'); await page.waitForTimeout(300); const feld = await rect(page, '#wppFeld'); assert.ok(feld && feld.t < lage[1] && (await page.evaluate(() => { const f = document.querySelector('#wppFeld [data-wpp-k]'), q = f.getBoundingClientRect(); return !!document.elementFromPoint(q.left + q.width / 2, q.top + 8)?.closest('#wppFeld'); })), was + ': Feld des App-Kopfs geht auf');
    await page.keyboard.press('Escape'); await page.waitForTimeout(150); await zeiger.tipp(m.fl.l + 30, lage[1] - 12); await page.waitForTimeout(200); assert.equal((await mass()).app, 0, was + ': Tipp ins Dokument klappt ihn weg');
    // Werkzeuge bleiben benutzbar: Markieren neben dem Dokument, das seine ganze Höhe behält
    await markierenAn(page, zeiger); n = await mass(); const u = await rect(page, '#wppUnter'); assert.ok(u.b <= lage[1] && u.l >= n.fl.r - 1 && Math.abs(n.fl.b - m.fl.b) <= 1 && n.fl.r - n.fl.l >= lage[0] * 0.55, was + ': Werkzeuge im Bild neben dem Dokument, das hoch bleibt'); await foto(page, 'niedrig-markieren-' + name);
    // Hoch genug: alles wie sonst; der App-Kopf ist wieder da
    await page.setViewportSize({ width: lage[0], height: 800 }); await page.waitForTimeout(500); n = await mass(); assert.ok(n.app >= 50 && n.dok.t >= 50 && n.dok.h >= 50, was + ': hohes Fenster wie gewohnt');
    // In der Bibliothek bleibt der App-Kopf auch niedrig
    await page.setViewportSize({ width: lage[0], height: lage[1] }); await page.waitForTimeout(400); assert.equal((await mass()).app, 0); await zeiger.auf('[data-dok-zurueck]'); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => document.querySelector('header.kopf').getBoundingClientRect().height >= 40), was + ': Bibliothek mit App-Kopf');
    assert.deepEqual(fehler, [], was); await ctx.close();
  }
  // Bildschirmtastatur macht das Handy niedrig: solange getippt wird, bleibt der Kopf, wie er ist
  const { page, fehler } = await app(b, url, [360, 740, 'finger']); await bescheid(page);
  await page.focus('#edName'); await page.setViewportSize({ width: 360, height: 330 }); await page.waitForTimeout(500);
  assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.documentElement.classList.contains('wpp-niedrig'), document.querySelector('header.kopf').offsetHeight > 0]), ['edName', false, true], 'beim Tippen springt nichts');
  await page.evaluate(() => document.activeElement.blur()); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => document.documentElement.classList.contains('wpp-niedrig')), true, 'danach die schmale Form');
  assert.deepEqual(fehler, []);
});

test('7 Strich sofort nach dem Öffnen von „Markieren“: die Seite wird dabei schmaler, der Strich geht nicht verloren', teil('7'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of [[1000, 900, 'maus'], [360, 740, 'finger']]) for (const warte of [0, 120, 230, 300]) {
    const { page, fehler, zeiger, ctx, was } = await app(b, url, lage); await bescheid(page);
    await zeiger.auf('#wppWzLeiste [data-gruppe="markieren"]'); await page.waitForTimeout(warte); const z = await zeilen(page);
    await zeiger.strich(z[6].l + 3, z[6].y, z[6].l + (z[6].r - z[6].l) * 0.6, z[6].y); await page.waitForTimeout(900); await ruhe(page);
    assert.equal((await gespeichert(page)).length, 1, was + ', ' + warte + ' ms nach dem Öffnen'); assert.deepEqual(fehler, [], was); await ctx.close();
  }
});

test('8 Zoom mit Maus und Tastatur: Strg + Mausrad auf die Stelle unter dem Zeiger, Strg + / − / 0; die Seite der App zoomt nicht mit, der Kopf wird nicht voller', teil('8'), async t => {
  const url = await server(t), b = await browser(t);
  for (const lage of [[1333, 745, 'maus'], [360, 740, 'maus']]) {
    const { page, fehler, ctx, was } = await app(b, url, lage); await bescheid(page); const mx = lage[0] * 0.52, my = 420;
    const stand = () => page.evaluate(([x, y]) => { const e = [...document.querySelectorAll('#seiten > .seite')].find(q => { const r = q.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }) || document.querySelector('#seiten > .seite:last-child'), r = e.getBoundingClientRect(), p = document.querySelector('[data-dok-prozent]').textContent; return { zoom: window.__wfpdf.S.zoom, i: e.dataset.i, x: (x - r.left) / r.width * 100, y: (y - r.top) / r.height * 100, p, app: [visualViewport.scale, devicePixelRatio, innerWidth] }; }, [mx, my]);
    const gleich = (a, z, wo) => assert.ok(a.i === z.i && Math.abs(a.x - z.x) < 0.5 && Math.abs(a.y - z.y) < 0.5, was + ', ' + wo + ': dieselbe Stelle unter dem Zeiger ' + JSON.stringify([a, z]));
    await page.evaluate(() => { window.__raus = 0; document.addEventListener('wheel', e => { if (e.ctrlKey && !e.defaultPrevented) window.__raus++; }); document.getElementById('edFlaeche').scrollTop = 300; }); await page.waitForTimeout(200); await page.mouse.move(mx, my); const a = await stand(); await page.keyboard.down('Control'); await page.mouse.wheel(0, -100); await page.waitForTimeout(400); const e1 = await stand();
    assert.ok(Math.abs(e1.zoom / a.zoom - 1.25) < 0.02, was + ': eine Raste vergrößert um ein Viertel ' + JSON.stringify([a, e1])); if (lage[0] > 600) gleich(a, e1, 'eine Raste'); for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -4); await page.waitForTimeout(400); const e2 = await stand(); assert.ok(e2.zoom > e1.zoom * 1.03 && e2.zoom < e1.zoom * 1.35, was + ': Touchpad fein ' + e2.zoom); gleich(e1, e2, 'Touchpad');
    assert.equal(e2.p, Math.round(e2.zoom * 100) + ' %', was); for (let k = 0; k < 14; k++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(40); } await page.waitForTimeout(900); assert.equal((await stand()).zoom, 0.25, was + ': kleinste Stufe'); for (let k = 0; k < 16; k++) { await page.mouse.wheel(0, -100); await page.waitForTimeout(40); } await page.waitForTimeout(500); assert.equal((await stand()).zoom, 3, was + ': größte Stufe');
    await page.keyboard.press('0'); await page.waitForTimeout(500); const breit = await page.evaluate(() => { const f = document.getElementById('edFlaeche'); return [document.querySelector('#seiten > .seite').getBoundingClientRect().width, f.clientWidth]; }); assert.ok(breit[0] > breit[1] - 40 && breit[0] <= breit[1], was + ': Strg 0 = Breite ' + breit); const n0 = await stand(); await page.keyboard.press('+'); await page.waitForTimeout(400); const n1 = await stand(); assert.ok(Math.abs(n1.zoom / n0.zoom - 1.25) < 0.02, was + ': Strg +'); await page.keyboard.press('-'); await page.waitForTimeout(400); assert.ok(Math.abs((await stand()).zoom / n0.zoom - 1) < 0.02, was + ': Strg −');
    // auch über dem Kopf zoomt nur das Dokument, nie die App; ohne Strg rollt das Rad wie immer
    await page.mouse.move(mx, 90); await page.mouse.wheel(0, -100); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.__raus), 0, was + ': kein Strg-Rad kommt beim Browser an'); await page.keyboard.up('Control'); const v = await stand(); await page.mouse.move(mx, my); await page.mouse.wheel(0, 120); await page.waitForTimeout(400); const w = await stand(); assert.equal(w.zoom, v.zoom, was + ': ohne Strg kein Zoom'); assert.deepEqual(w.app, a.app, was + ': die App selbst zoomt nicht');
    const k = await page.evaluate(() => { const k = document.getElementById('wppDokKopf'), z = k.querySelector('.wpp-dok-zoom'), r = z.getBoundingClientRect(), zeilen = new Set([...k.children].filter(e => e.getBoundingClientRect().width && e.getBoundingClientRect().height).map(e => { const q = e.getBoundingClientRect(); return Math.round((q.top + q.bottom) / 2 / 14); })); return { quer: k.scrollWidth <= k.clientWidth, da: r.width > 0, lupe: !!z.querySelector('svg') && z.querySelector('svg').getBoundingClientRect().width, breit: r.width, titel: [...z.querySelectorAll('button')].map(b => b.title), zeilen: zeilen.size, hoch: k.offsetHeight }; });
    assert.ok(k.quer, was + ': Kopf läuft nicht über ' + JSON.stringify(k)); if (lage[0] > 600) { assert.ok(k.lupe >= 13 && k.breit <= 200 && k.hoch <= 56 && k.titel.every(x => /Strg/.test(x)), was + ': Lupe vor − 100 % +, Tasten genannt ' + JSON.stringify(k)); } else assert.equal(k.da, false, was + ': am Handy bleibt der Kopf, wie er ist');
    // Fenster offen: das Dokument darunter bleibt, wie es ist
    await page.evaluate(() => window.__wfpdf.dlg.exportDialog()); await page.waitForSelector('#modals > .dlg-grund'); await page.keyboard.down('Control'); await page.mouse.wheel(0, -100); await page.keyboard.press('+'); await page.keyboard.up('Control'); await page.waitForTimeout(300); assert.equal((await page.evaluate(() => window.__wfpdf.S.zoom)), w.zoom, was + ': unter einem Fenster zoomt nichts'); assert.deepEqual(fehler, [], was); await ctx.close();
  }
});
