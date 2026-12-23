// „Gerade ziehen“ im Seitenraster (native-seiten-gerade.js): schiefe Scan-Seiten eines eingelesenen PDFs, ohne neu zu rastern; Textebene, Markierung,
// Notiz und Feld ziehen mit; Rückgängig setzt alles zurück. Nur Erfundenes. WWW=<Bündel>, GERADE_ALT='{"…":true}' Schalter, TEIL=AB, FOTOS=1.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung } from './bibliothek-umgebung.mjs';
import { SCAN_FOTO, SCAN_EINZUG } from './scan-foto.mjs';
const ORT = join(root, 'docs/vorschau/1.0.32'), foto = async (p, n) => { if (!process.env.FOTOS) return; await mkdir(ORT, { recursive: true }); await p.screenshot({ path: join(ORT, n + '.png') }); };
/* PDF aus erfundenen Einzugscans: seiten = [grad, art]; je Textseite eine unsichtbare Zeile auf „Rechnung Nr. 4711 …“, dazu Markierung und Notiz */
const PDF = `window.schiefesPdf = async function (seiten, o) { o = o || {}; const L = PDFLib, pdf = await L.PDFDocument.create(), helv = await pdf.embedFont(L.StandardFonts.Helvetica), B = 595.28, H = 841.89;
  for (let i = 0; i < seiten.length; i++) { const [grad, art] = seiten[i], p = pdf.addPage([B, H]); if (art === 'digital') { for (let k = 0; k < 20; k++) p.drawText('Digitale Zeile ' + k + ' mit erfundenem Text', { x: 60, y: 760 - k * 24, size: 12, font: helv }); continue; }
    const f = await scanEinzug({ grad, art, nr: i + 1 }), j = await pdf.embedJpg(new Uint8Array(await f.arrayBuffer())); p.drawImage(j, { x: 0, y: 0, width: B, height: H }); if (art !== 'text') continue;
    const a = grad * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), pos = (x, y) => { const dx = x - B / 2, dy = y - H / 2; return [B / 2 + dx * c - dy * s, H - (H / 2 + dx * s + dy * c)]; }, k = B / 1654, [x, y] = pos(170 * k, 480 * k);
    p.drawText('Rechnung Nr. 4711 vom 12.11.2026', { x, y, size: 31 * k, font: helv, opacity: 0, rotate: L.degrees(-grad) });
    if (o.ohneMarken) continue; const e = [[170, 448], [600, 448], [170, 492], [600, 492]].map(q => pos(q[0] * k, q[1] * k)), q = e.flat(), xs = q.filter((_, n) => n % 2 === 0), ys = q.filter((_, n) => n % 2), r = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const ap = pdf.context.stream('1 1 0 rg ' + [e[0], e[1], e[3], e[2]].map((z, n) => z.join(' ') + (n ? ' l' : ' m')).join(' ') + ' h f', { Type: 'XObject', Subtype: 'Form', BBox: r }); const an = pdf.context.register(pdf.context.obj({ Type: 'Annot', Subtype: 'Highlight', Rect: r, QuadPoints: q, C: [1, 1, 0], CA: 0.5, NM: L.PDFString.of('erfunden-' + i), F: 4, AP: { N: pdf.context.register(ap) } })); p.node.set(L.PDFName.of('Annots'), pdf.context.obj([an])); }
  if (o.formular) { const t = pdf.getForm().createTextField('feld'); t.addToPage(pdf.getPage(o.formular - 1), { x: 80, y: 90, width: 200, height: 20 }); }
  return new File([await pdf.save()], (o.name || 'Schief') + '.pdf', { type: 'application/pdf' }); };`;
/* Was in der gespeicherten Datei steht: Restwinkel des Bilds, Lage der Textebene, Markierung, Bild-Bytes */
const lesen = page => page.evaluate(async () => { const S = __wfpdf.S, b = await WFP.DB.getFile(S.doc.id), d = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, SP = WFPSeitePutzen, o = [];
  for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 2 }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); await p.render({ canvasContext: x, viewport: v, annotationMode: 0 }).promise; const im = x.getImageData(0, 0, c.width, c.height), t = (await p.getTextContent()).items.filter(z => /4711/.test(z.str)).map(z => Math.atan2(z.transform[1], z.transform[0]) * 180 / Math.PI), a = (await p.getAnnotations()).filter(z => z.subtype === 'Highlight').map(z => ({ q: z.quadPoints.flat().map(n => n.y ?? n), r: z.rect }));
    o.push({ rest: SP.winkelSchaetzen(SP.hintergrund(SP.grauAus(im, true))), text: t, a, ecke: im.data[(3 * c.width + 3) * 4 + 2] }); }
  const L = await PDFLib.PDFDocument.load(b), bilder = L.context.enumerateIndirectObjects().filter(([, z]) => z.dict && String(z.dict.get(PDFLib.PDFName.of('Subtype'))) === '/Image').map(([, z]) => z.contents.length).sort(); const rec = await WFP.DB.get('texte', S.doc.id);
  /* pdf.js richtet /QuadPoints gerade aus, darum hier roh aus der Datei */ const N = PDFLib.PDFName.of, marken = L.getPages().map(p => { const an = p.node.Annots(), d = an && an.size() ? an.lookup(0) : null, q = d && d.lookup(N('QuadPoints')); return q ? q.asArray().map(x => x.asNumber()) : null; }); return { o, marken, bilder, felder: S.doc.fields.map(f => [f.page, +f.x.toFixed(2), +f.y.toFixed(2), f.w, f.h, f.value]), texte: rec && rec.seiten.map(s => s.length), rec: rec && JSON.stringify(rec.seiten) }; });
async function start(u, seiten, o = {}) {
  const r = await u.seite({ breite: 1000, hoehe: 760, vorher: { wpp_ocr_v1: 'aus' }, ...o }); await r.page.evaluate(SCAN_FOTO); await r.page.evaluate(SCAN_EINZUG); await r.page.evaluate(PDF); await r.page.evaluate(a => { window.__geradeAlt = a; }, JSON.parse(process.env.GERADE_ALT || '{}'));
  await r.page.evaluate(async ([s, o]) => { await window.__wfpdf.importDateien([await schiefesPdf(s, o)]); }, [seiten, o]); await r.page.waitForFunction(() => window.__wfpdf.S.doc && document.querySelector('#seiten .seite canvas'), null, { timeout: 30000 }); await r.page.waitForTimeout(500); return r;
}
const raster = async page => { await page.evaluate(() => { if (!document.getElementById('wppSeiten')) document.querySelector('#wppWzLeiste [data-gruppe="seiten"]').click(); }); await page.waitForSelector('#wppSeiten [data-seiten-gerade]'); };
const gemessen = page => page.waitForFunction(() => /gerade gezogen/.test(document.querySelector('[data-seiten-stand]')?.textContent || ''), null, { timeout: 60000 });

test('Gerade ziehen im Dokument', async t => {
  const u = await umgebung(t), teil = process.env.TEIL || '', sub = t.test.bind(t); t = { test: (n, f) => sub(n, { skip: !!teil && !teil.includes(n[0]) }, f) };

  await t.test('A Alle: schiefe Scans gerade, Zeichnung/leer/digital unberührt, Bild bleibt Bit für Bit; Text, Markierung und Feld ziehen mit; Rückgängig', async () => {
    const { page, fehler } = await start(u, [[2, 'text'], [-1.5, 'text'], [0, 'text'], [2, 'zeichnung'], [0, 'leer'], [0, 'digital']]);
    await page.evaluate(() => { const d = __wfpdf.S.doc; d.fields.push({ id: 'f1', type: 'text', page: 0, x: 10, y: 80, w: 30, h: 3, value: 'Mara', label: 'Name' }); return WFP.DB.put('docs', d); });
    const vor = await lesen(page); assert.ok(Math.abs(vor.o[0].rest - 2) < 0.2 && Math.abs(vor.o[0].text[0] + 2) < 0.1);
    await raster(page); await page.click('[data-seiten-gerade]'); await gemessen(page); assert.equal(await page.textContent('[data-seiten-stand]'), '2 gerade gezogen · 1 schon gerade · 2 ohne Zeilen · 1 kein Scan'); await foto(page, 'seiten-gerade-1000');
    assert.deepEqual(JSON.parse(JSON.stringify((await lesen(page)).o[0].text)), vor.o[0].text, 'vor „Fertig“ ist nichts geschrieben');
    await page.click('[data-seiten-ok]'); await page.waitForFunction(() => !document.getElementById('wppSeiten'), null, { timeout: 60000 }); await page.waitForTimeout(400); const n = await lesen(page);
    for (const i of [0, 1]) { assert.ok(Math.abs(n.o[i].rest) <= 0.2, 'Restwinkel ' + n.o[i].rest); assert.ok(Math.abs(n.o[i].text[0]) < 0.25, 'Textebene gerade ' + n.o[i].text[0]); assert.equal(n.o[i].a.length, 1, 'Markierung noch da'); const q0 = vor.marken[i], q = n.marken[i]; assert.ok(Math.abs(q0[1] - q0[3]) > 3, 'Probe sieht die schiefe Markierung ' + q0); assert.ok(Math.abs(q[1] - q[3]) < 1, 'Markierung waagerecht ' + q); assert.ok(n.o[i].ecke > 220 && n.o[i].ecke < 252, 'Rand mit Papierton ' + n.o[i].ecke); }
    for (const i of [2, 3, 4, 5]) assert.deepEqual(n.o[i], vor.o[i], 'Seite ' + (i + 1) + ' unberührt'); assert.deepEqual(n.bilder, vor.bilder, 'Bilder nicht neu gerechnet');
    // Feld: Mitte um 2° gegen den Uhrzeigersinn um die Seitenmitte
    const a = -2 * Math.PI / 180, dx = (25 - 50) * 5.9528, dy = (81.5 - 50) * 8.4189, soll = [50 + (dx * Math.cos(a) - dy * Math.sin(a)) / 5.9528 - 15, 50 + (dx * Math.sin(a) + dy * Math.cos(a)) / 8.4189 - 1.5]; assert.ok(Math.abs(n.felder[0][1] - soll[0]) < 0.15 && Math.abs(n.felder[0][2] - soll[1]) < 0.15, 'Feld zieht mit ' + n.felder[0] + ' soll ' + soll); assert.equal(n.felder[0][5], 'Mara');
    // Markieren und Suchen gehen danach
    assert.equal(await page.evaluate(async () => (await WFPMarkieren.lesen(__wfpdf.S.bytes, __wfpdf.S.doc.pages)).length ?? 1) > 0, true);
    await raster(page); await page.click('[data-seiten-rueck]'); /* der Hinweis selbst steht nur 7 s da */ await page.waitForFunction(() => /zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 60000 }); const z = await lesen(page); assert.deepEqual(z, vor, 'Rückgängig: genau der Stand davor'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('B Einzelne Seite: ein Tipp zieht gerade, der zweite nimmt es zurück; quer gedrehte Seite; Formularfelder in der Datei → ausgelassen; Dokumentwechsel mitten im Messen', async () => {
    const { page, fehler } = await start(u, [[2.5, 'text'], [2, 'text'], [-2, 'text']], { formular: 3 }); await raster(page);
    const karte = i => `[data-seite-karte="${i}"] `; await page.click(karte(0) + '[data-seite-gerade]'); await gemessen(page); assert.equal(await page.getAttribute(karte(0) + '[data-seite-gerade]', 'aria-pressed'), 'true'); assert.match(await page.textContent(karte(0) + 'small'), /−2,[45]°/); await page.click(karte(0) + '[data-seite-gerade]'); await page.waitForTimeout(200); assert.equal(await page.getAttribute(karte(0) + '[data-seite-gerade]', 'aria-pressed'), 'false', 'zurückgenommen');
    await page.click(karte(1) + '[data-seite-drehen]'); await page.click('[data-seiten-gerade]'); await gemessen(page); assert.match(await page.textContent('[data-seiten-stand]'), /2 gerade gezogen · 1 mit Formularfeldern/); await page.click('[data-seiten-ok]'); await page.waitForFunction(() => !document.getElementById('wppSeiten'), null, { timeout: 60000 }); await page.waitForTimeout(300);
    const n = await lesen(page); assert.ok(Math.abs(n.o[0].rest) <= 0.2); assert.ok(Math.abs(Math.abs(n.o[1].text[0]) % 90) < 0.25 || Math.abs(Math.abs(n.o[1].text[0]) - 90) < 0.25, 'gedrehte Seite: ' + n.o[1].text[0]); assert.ok(Math.abs(n.o[2].rest + 2) < 0.2, 'Seite mit Formularfeldern bleibt'); assert.equal(await page.evaluate(() => __wfpdf.S.doc.pages[1].w > __wfpdf.S.doc.pages[1].h), true);
    const id = await page.evaluate(() => __wfpdf.S.doc.id), vorher = await page.evaluate(async id => (await WFP.DB.getFile(id)).length, id); await raster(page); await page.evaluate(() => { document.querySelector('[data-seiten-gerade]').click(); }); await page.evaluate(async () => { await window.__wfpdf.importDateien([await schiefesPdf([[1, 'text']], { name: 'Zweites', ohneMarken: true })]); }); await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(async id => (await WFP.DB.getFile(id)).length, id), vorher, 'erstes Dokument unverändert'); assert.equal(await page.evaluate(() => __wfpdf.S.doc.name.includes('Zweites')), true); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Handy 360: Knopf in der Kopfzeile erreichbar, Knöpfe je Seite im Bild; RU ohne Deutsch; Stücke mit Ecken werden gerade Kästen', async () => {
    const { page, fehler } = await start(u, [[2, 'text']], { breite: 360, hoehe: 740, lang: 'ru' }); await raster(page); await page.click('[data-seiten-gerade]'); await page.waitForFunction(() => /выровнено: 1/.test(document.querySelector('[data-seiten-stand]').textContent), null, { timeout: 60000 }); await foto(page, 'seiten-gerade-360-ru');
    const k = await page.evaluate(() => ['[data-seiten-gerade]', '[data-seite-gerade]', '[data-seite-weg]', '[data-seiten-ok]'].map(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth, r.height >= 24]; })); assert.deepEqual(k, k.map(() => [true, true])); assert.equal(await page.evaluate(() => /[a-zäöü]{4}/i.test(document.querySelector('[data-seiten-gerade]').textContent + document.querySelector('[data-seite-gerade]').title)), false);
    const s = await page.evaluate(() => { const W = 595, H = 842, a = 2 * Math.PI / 180, p = (x, y) => { const dx = x - W / 2, dy = y - H / 2; return [50 + (dx * Math.cos(a) - dy * Math.sin(a)) / W * 100, 50 + (dx * Math.sin(a) + dy * Math.cos(a)) / H * 100]; }, e = [p(60, 100), p(300, 100), p(300, 112), p(60, 112)].flat(); return [WPPSeitenGerade.stueck(['Wort', 0, 0, 0, 0, e], -2, W, H), WPPSeitenGerade.stueck(['Wort', 0, 0, 0, 0, e], -1, W, H).length]; });
    assert.equal(s[0].length, 5, 'gerade: Ecken fallen weg'); assert.ok(Math.abs(s[0][1] - 60 / 5.95) < 0.01 && Math.abs(s[0][4] - 12 / 8.42) < 0.01, 'Kasten ' + s[0]); assert.equal(s[1], 6, 'noch schräg: Ecken bleiben'); assert.deepEqual(fehler, []); await page.close();
  });
});
