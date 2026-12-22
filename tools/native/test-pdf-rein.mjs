// Datenschutz: gelöschte oder weggelassene Seiten stecken nicht mehr in der Datei (pro-pdf-rein.js, native-pdf-rein.js). Gesucht werden ein erfundenes
// Wort, ein Lesezeichen-Titel und das Bild der Seite in den BYTES der ausgegebenen Datei, auch in entpackten Strömen. WWW=<Bündel>, REIN_ALT, TEIL=AB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { umgebung } from './bibliothek-umgebung.mjs';
/* 4 Seiten; Seite 2 trägt GEHEIMWORT4711 und ein Bild. o: link/name (Seite 1 → 2 und 1 → 3), gliederung, formular, notiz */
const PDF = `window.geheimPdf = async (o = {}) => { const L = PDFLib, p = await L.PDFDocument.create(), h = await p.embedFont(L.StandardFonts.Helvetica), N = L.PDFName.of, X = p.context, c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#123456'; x.fillRect(0, 0, 64, 64); const s = [];
  for (let i = 0; i < 4; i++) { const g = p.addPage([595, 842]); s.push(g); g.drawText('OFFEN' + (i + 1) + 'X erfundener Text', { x: 60, y: 700, size: 14, font: h }); if (i !== 1) continue; g.drawText('GEHEIMWORT4711', { x: 60, y: 600, size: 14, font: h }); g.drawImage(await p.embedJpg(await (await new Promise(r => c.toBlob(r, 'image/jpeg', .9))).arrayBuffer()), { x: 60, y: 300, width: 100, height: 100 }); }
  if (o.link || o.name) { const an = q => X.register(X.obj({ Type: 'Annot', Subtype: 'Link', Rect: [60, 690, 200, 720], Border: [0, 0, 0], ...(o.name ? { A: { S: 'GoTo', D: L.PDFString.of('z' + q) } } : { Dest: [s[q].ref, 'Fit'] }) })); s[0].node.set(N('Annots'), X.obj([an(1), an(2)])); if (o.name) p.catalog.set(N('Names'), X.obj({ Dests: { Names: [L.PDFString.of('z1'), X.obj([s[1].ref, 'Fit']), L.PDFString.of('z2'), X.obj([s[2].ref, 'Fit'])] } })); }
  if (o.gliederung) { const r = X.nextRef(), e = [X.nextRef(), X.nextRef(), X.nextRef()]; X.assign(r, X.obj({ Type: 'Outlines', First: e[0], Last: e[2], Count: 3 })); ['Anfang', 'GEHEIMTITEL', 'Schluss'].forEach((t, i) => X.assign(e[i], X.obj({ Title: L.PDFString.of(t), Parent: r, Dest: [s[i].ref, 'Fit'], ...(i ? { Prev: e[i - 1] } : {}), ...(i < 2 ? { Next: e[i + 1] } : {}) }))); p.catalog.set(N('Outlines'), r); }
  if (o.formular) { const f = p.getForm(); [[0, 'a', 'bleibt'], [1, 'b', 'GEHEIMWORT4711'], [2, 'c', 'auch']].forEach(([q, n, w]) => { const t = f.createTextField('gruppe.' + n); t.setText(w); t.addToPage(s[q], { x: 60, y: 500, width: 200, height: 20 }); }); }
  return new File([await p.save()], (o.titel || 'Vier') + '.pdf', { type: 'application/pdf' }); };`;
export function suche(b) {
  const roh = Buffer.from(b), t = roh.toString('latin1'), teile = [t]; let i = 0, bilder = 0;
  while ((i = t.indexOf('stream', i)) >= 0) { if (t.slice(i - 3, i) === 'end') { i += 6; continue; } let a = i + 6; if (t[a] === '\r') a++; if (t[a] === '\n') a++; const e = t.indexOf('endstream', a); if (/DCTDecode/.test(t.slice(t.lastIndexOf(' obj', i), i))) bilder++; try { teile.push(inflateSync(roh.subarray(a, e), { finishFlush: 2 }).toString('latin1')); } catch { /* nicht gepackt */ } i = e < 0 ? t.length : e + 9; }
  const alles = teile.join('\n'), gross = alles.toUpperCase(), da = s => alles.includes(s) || gross.includes(Buffer.from(s).toString('hex').toUpperCase()) || gross.includes([...s].map(c => '00' + c.charCodeAt(0).toString(16)).join('').toUpperCase()); return { wort: da('GEHEIMWORT4711'), titel: da('GEHEIMTITEL'), bild: bilder, offen: [1, 2, 3, 4].filter(n => da('OFFEN' + n + 'X')).join('') };
}
const SAUBER = { wort: false, titel: false, bild: 0, offen: '134' };
const teilenFangen = page => page.evaluate(() => { window.__raus = []; Object.defineProperty(navigator, 'canShare', { configurable: true, value: () => true }); Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { for (const f of d.files || []) window.__raus.push([...new Uint8Array(await f.arrayBuffer())]); } }); });
async function start(u) {
  const r = await u.seite({ breite: 1000, hoehe: 760, vorher: { wpp_ocr_v1: 'aus' } }); await r.page.evaluate(PDF); await r.page.evaluate(a => { window.__reinAlt = a; }, JSON.parse(process.env.REIN_ALT || '{}')); await teilenFangen(r.page); return r;
}
const neu = async (page, o) => { await page.evaluate(async o => { await __wfpdf.importDateien([await geheimPdf(o)]); }, o); await page.waitForFunction(t => __wfpdf.S.doc?.name.includes(t) && document.querySelector('#seiten .seite canvas'), o.titel || 'Vier'); await page.waitForTimeout(300); return page.evaluate(() => __wfpdf.S.doc.id); };
const datei = (page, id) => page.evaluate(async id => [...(await WFP.DB.get('files', id)).bytes], id);
const loeschen = async (page, id) => { await page.evaluate(id => WPPDokument.seitenAnwenden([0, 2, 3].map(q => ({ quelle: q, dreh: 0 })), id), id); await page.waitForTimeout(500); };
const geteilt = async (page, id) => { await page.evaluate(() => { window.__raus = []; }); await page.evaluate(id => __wfpdf.dlg.teilenDocs([id]), id).catch(() => {}); await page.waitForFunction(() => window.__raus.length, null, { timeout: 8000 }).catch(() => page.click('text=Jetzt teilen')); await page.waitForTimeout(200); return page.evaluate(() => window.__raus[0]); };

test('PDF ohne Reste', async t => {
  const u = await umgebung(t), teil = process.env.TEIL || '', sub = t.test.bind(t); t = { test: (n, f) => sub(n, { skip: !!teil && !teil.includes(n[0]) }, f) };

  await t.test('A Seite löschen, drehen, umordnen: Wort und Bild sind aus Ablage und geteilter Datei weg, die Datei wächst nicht', async () => {
    const { page, fehler } = await start(u); await page.evaluate(() => { window.__reinAlt = { ...window.__reinAlt, alteBleiben: true }; }); /* nur das Speichern messen, nicht die Nachsorge beim Lesen */ const id = await neu(page, {}), vor = await datei(page, id); assert.deepEqual(suche(vor), { wort: true, titel: false, bild: 1, offen: '1234' }, 'Probe sieht das Wort vorher');
    for (let i = 0; i < 3; i++) { await page.evaluate(id => WPPDokument.seitenAnwenden([1, 0, 2, 3].map((q, k) => ({ quelle: q, dreh: k ? 0 : 90 })), id), id); } const gross = (await datei(page, id)).length; assert.ok(gross < vor.length * 2 + 2000, 'dreimal gedreht und umgeordnet: ' + vor.length + ' → ' + gross);
    await page.evaluate(id => WPPDokument.seitenAnwenden([0, 2, 3].map(q => ({ quelle: q, dreh: 0 })), id), id); await page.waitForTimeout(300); // nach dreimal Tauschen steht Seite 2 vorn
    const ab = suche(await datei(page, id)), ge = suche(await geteilt(page, id)); const erwartet = ab.offen === '134' ? SAUBER : null; if (!erwartet) { assert.equal(ab.offen, '234'); await page.evaluate(id => WPPDokument.seitenAnwenden([1, 2].map(q => ({ quelle: q, dreh: 0 })), id), id); await page.waitForTimeout(300); assert.deepEqual(suche(await datei(page, id)), { ...SAUBER, offen: '34' }, 'Ablage'); assert.deepEqual(suche(await geteilt(page, id)), { ...SAUBER, offen: '34' }, 'geteilt'); } else assert.deepEqual([ab, ge], [SAUBER, SAUBER]);
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('B Schon betroffene Datei: beim ersten Lesen sauber – geteilt und in der Ablage; unverändertes Original Byte für Byte gleich, Unterschriebenes unberührt', async () => {
    const { page, fehler } = await start(u); const id = await neu(page, { titel: 'Alt' });
    await page.evaluate(() => { window.__reinAlt = { aus: true, alteBleiben: true }; }); await loeschen(page, id); assert.equal(suche(await datei(page, id)).wort, true, 'wie 1.0.30: betroffen');
    await page.evaluate(() => localStorage.removeItem('wpp_rein_v1')); await page.goto(page.url().split('#')[0].split('?')[0]); await page.waitForFunction(() => window.__wfpdf && window.WPPDokument && window.PDFLib); await teilenFangen(page); await page.waitForTimeout(500);
    assert.equal(suche(await datei(page, id)).wort, true, 'Neustart allein ändert nichts'); assert.deepEqual(suche(await geteilt(page, id)), SAUBER, 'geteilt aus der Bibliothek'); await page.waitForTimeout(500); assert.deepEqual(suche(await datei(page, id)), SAUBER, 'Ablage ersetzt');
    await page.evaluate(PDF); const g = await page.evaluate(async () => { const b = new Uint8Array(await (await geheimPdf({})).arrayBuffer()), r = await WFPPdfRein.bytes(b, PDFLib, { seiten: 4, gepackt: true }), s = new TextEncoder().encode('%PDF-1.7 /Type /Page /Type /Page /Count 1 /ByteRange [0 1 2 3]'), q = await WFPPdfRein.bytes(s, PDFLib, { seiten: 1 }); return [r.geaendert, r.bytes === b, q.geaendert]; }); assert.deepEqual(g, [false, true, false]); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Scheitert das Aufräumen, ist trotzdem gespeichert und es wird gewarnt; je Strich kostet es kaum Zeit', async () => {
    const { page, fehler } = await start(u); const id = await neu(page, { titel: 'Fehler' }); await page.evaluate(() => { window.__reinAlt = { wirft: true }; }); await loeschen(page, id); assert.equal(await page.evaluate(() => __wfpdf.S.doc.pages.length), 3, 'gespeichert'); assert.match(await page.textContent('#toast'), /nicht aufräumen.*nicht weitergeben/); await page.evaluate(() => { window.__reinAlt = {}; });
    const ms = await page.evaluate(async () => { const L = PDFLib, d = await L.PDFDocument.create(), h = await d.embedFont('Helvetica'); for (let i = 0; i < 100; i++) { const p = d.addPage(); for (let k = 0; k < 20; k++) p.drawText('Zeile ' + k, { x: 50, y: 700 - k * 20, size: 11, font: h }); for (let k = 0; k < 30; k++) d.context.register(d.context.obj({ a: k })); const l = []; for (let k = 0; k < 20; k++) l.push(d.context.register(d.context.obj({ Type: 'Annot', Subtype: 'Highlight', Rect: [0, 0, k, k], QuadPoints: [0, 0, 1, 1, 2, 2, 3, 3] }))); p.node.set(L.PDFName.of('Annots'), d.context.obj(l)); } const b = await d.save({ useObjectStreams: false }), q = await L.PDFDocument.load(b); const t0 = performance.now(); WFPPdfRein.reinigen(q, L); const t1 = performance.now(); window.__reinAlt = { aus: true }; await q.save({ useObjectStreams: false }); return [t1 - t0, performance.now() - t1]; });
    console.log('# 100 Seiten, 2000 Markierungen: aufräumen ' + ms[0].toFixed(0) + ' ms, speichern ' + ms[1].toFixed(0) + ' ms'); assert.ok(ms[0] < 250, 'aufräumen ' + ms[0]); assert.deepEqual(fehler, []); await page.close();
  });
});
