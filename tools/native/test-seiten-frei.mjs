// Freigegebene Seiten (Kern ab 1.2.23): Was in der Pro-Hülle auf einer Seite geschieht, muss nach dem Weiterblättern (Blatt freigegeben) und Zurückblättern
// wieder da sein – und was ausgelöst wird, während die Seite freigegeben ist, muss sie danach richtig zeigen. 20 erfundene Seiten. WWW=<Ordner> anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung } from './bibliothek-umgebung.mjs';
const N = 20;
async function dokument(u, breite = 1280, hoehe = 800, N = 20) {
  const { page, fehler } = await u.seite({ breite, hoehe, locale: 'de-DE' });
  await page.evaluate(async N => { localStorage.setItem('wpp_ocr_v1', 'aus'); const { PDFDocument, StandardFonts, rgb } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
    for (let s = 0; s < N; s++) { const p = pdf.addPage([595, 842]); p.drawText('Erfundene Seite ' + (s + 1), { x: 60, y: 760, size: 18, font: f }); for (let i = 0; i < 10; i++) p.drawText('Muster Zeile ' + (i + 1) + ' auf Seite ' + (s + 1), { x: 60, y: 690 - i * 34, size: 13, font: f }); if (s === 1) p.drawText('Zebrastreifen', { x: 360, y: 200, size: 13, font: f }); p.drawRectangle({ x: 60 + s * 20, y: 60, width: 18, height: 60, color: rgb(0, 0, 1) }); pdf.getForm().createTextField('Name' + s).addToPage(p, { x: 60, y: 260, width: 240, height: 26 }); }
    await __wfpdf.importDateien([new File([await pdf.save()], 'Lang.pdf', { type: 'application/pdf' })], null, {}); }, N);
  await page.waitForFunction(N => document.querySelectorAll('#seiten>.seite').length === N && window.WPPDokument && WPPDokument.marker, N); await page.waitForTimeout(1200); return { page, fehler };
}
const zu = async (page, i) => { await page.evaluate(i => document.querySelector(`#seiten>.seite[data-i="${i}"]`).scrollIntoView(), i); await page.waitForTimeout(900); };
/** Seite i verlassen, bis ihr Blatt wirklich freigegeben ist (sonst prüfte die Probe nichts) */
const weg = async (page, i) => { await zu(page, 17); await page.waitForFunction(i => document.querySelector(`#seiten>.seite[data-i="${i}"]>canvas`).width <= 140, i, { timeout: 8000 }); };
const zurueck = async (page, i) => { await zu(page, i); await page.waitForFunction(i => { const c = document.querySelector(`#seiten>.seite[data-i="${i}"]>canvas`); return c.width > 300 && !document.querySelector('canvas.blatt-neu'); }, i, { timeout: 8000 }); await page.waitForTimeout(200); };
/** Farbige Punkte im sichtbaren Blatt der Seite: gelb = Markierung, blau = Balken der Seite, links/oben seine Lage in Prozent */
const bild = (page, i) => page.evaluate(i => { const c = document.querySelector(`#seiten>.seite[data-i="${i}"]>canvas`), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let gelb = 0, blau = 0, x0 = 1e9, y0 = 1e9, dunkel = 0; for (let k = 0, p = 0; k < d.length; k += 4, p++) { const [r, g, b] = [d[k], d[k + 1], d[k + 2]]; if (r > 230 && g > 200 && b < 140) gelb++; if (b > 200 && r < 60 && g < 60) { blau++; x0 = Math.min(x0, p % c.width); y0 = Math.min(y0, p / c.width | 0); } if (r < 90 && g < 90 && b < 90) dunkel++; } return { gelb, dunkel, blau, x: Math.round(x0 / c.width * 100), y: Math.round(y0 / c.height * 100) }; }, i);
const zeile = (page, i, text) => page.evaluate(async ({ i, text }) => { const p = await __wfpdf.S.pdf.getPage(i + 1), vp = p.getViewport({ scale: 1 }), it = (await p.getTextContent()).items.find(x => x.str.includes(text)), t = pdfjsLib.Util.transform(vp.transform, it.transform), el = document.querySelector(`#seiten>.seite[data-i="${i}"]`), r = el.getBoundingClientRect(); return { x0: r.left + t[4] / vp.width * r.width, x1: r.left + (t[4] + it.width) / vp.width * r.width, y: r.top + (t[5] - 5) / vp.height * r.height }; }, { i, text });
const marken = page => page.evaluate(() => WPPDokument.marker.marken.length);
async function markieren(page, i, text, farbe = 'Gelb') {
  if (await page.getAttribute('#wppWzLeiste [data-gruppe="markieren"]', 'aria-pressed') !== 'true') await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.click(`#wppUnter [data-farbe="${farbe}"]`);
  const n = await marken(page), z = await zeile(page, i, text); await page.mouse.move(z.x0 + 2, z.y); await page.mouse.down(); await page.mouse.move(z.x1 - 2, z.y, { steps: 5 }); await page.mouse.up(); await page.waitForFunction(n => WPPDokument.marker.marken.length === n + 1, n, { timeout: 10000 }); await page.evaluate(() => WPPDokument.marker.ruhe()); await page.waitForTimeout(500);
}
test('Freigegebene Seiten in der Pro-Hülle', { timeout: 600000 }, async t => {
  const u = await umgebung(t), nur = process.env.TEIL || '', fall = (n, fn) => t.test(n, { skip: !!nur && !nur.includes(n[0]) }, fn);
  await fall('A Markieren: nach dem Zurückblättern da; Rückgängig, während die Seite freigegeben ist, nimmt sie weg', async () => {
    const { page, fehler } = await dokument(u); await zu(page, 1); await markieren(page, 1, 'Muster Zeile 3'); assert.ok((await bild(page, 1)).gelb > 300, 'gleich zu sehen');
    await weg(page, 1); await zurueck(page, 1); const da = await bild(page, 1); assert.ok(da.gelb > 300 && da.dunkel > 200, 'nach dem Zurückblättern ' + JSON.stringify(da)); assert.equal(await page.locator('.seite[data-i="1"] .pm-marke').count() > 0, true);
    await weg(page, 1); await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Control+z'); await page.waitForFunction(() => !WPPDokument.marker.marken.length, null, { timeout: 10000 }); await page.waitForTimeout(500);
    await zurueck(page, 1); assert.ok((await bild(page, 1)).gelb < 30, 'zurückgenommen, auch im Bild'); assert.deepEqual(fehler, []); await page.close();
  });
  await fall('B Filter: ausgeblendete Farbe ist auf der freigegebenen Seite nach dem Zurückblättern weg, eingeblendet wieder da', async () => {
    const { page, fehler } = await dokument(u); await zu(page, 1); await markieren(page, 1, 'Muster Zeile 3'); await page.click('#wppUnter [data-werkzeug="filter"]'); await page.waitForSelector('#wppFilter');
    const um = async () => { await page.click('#wppFilter [data-filter-kat="Gelb"] [data-filter-zeigen]'); await page.waitForTimeout(700); };
    await weg(page, 1); await um(); await zurueck(page, 1); assert.ok((await bild(page, 1)).gelb < 30, 'ausgeblendet'); await um(); await page.waitForTimeout(500); assert.ok((await bild(page, 1)).gelb > 300 || await page.locator('.seite[data-i="1"] .pm-marke').count() > 0, 'wieder gezeigt');
    assert.deepEqual(fehler, []); await page.close();
  });
  await fall('C Seiten: Drehen und Umordnen, während sie freigegeben sind', async () => {
    const { page, fehler } = await dokument(u); const vor1 = await (await zurueck(page, 1), bild(page, 1)), plan = l => page.evaluate(l => WPPDokument.seitenAnwenden(l, __wfpdf.S.doc.id), l); await weg(page, 1);
    const alle = Array.from({ length: N }, (_, i) => ({ quelle: i, dreh: 0 })); await plan([alle[2], { quelle: 1, dreh: 180 }, alle[0], ...alle.slice(3)]); await page.waitForTimeout(800);
    await zurueck(page, 1); const g = await bild(page, 1); assert.ok(g.y < 20 && vor1.y > 80 && g.blau > 100, 'Seite 2 steht kopf ' + JSON.stringify([vor1, g])); await zurueck(page, 0); assert.ok(Math.abs((await bild(page, 0)).x - Math.round(100 / 5.95)) <= 1, 'vorn steht jetzt die dritte Seite');
    assert.deepEqual(fehler, []); await page.close();
  });
  await fall('D Felder und Eingabe: Getipptes bleibt, Schreibmarke bleibt beim Rollen; Fenster ändern (Klappen, Drehen) hält die Lesestelle', async () => {
    const { page, fehler } = await dokument(u); await zu(page, 14); await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]'); await page.waitForTimeout(300); const f = '#seiten input[title="Name14"]'; await page.locator(f).scrollIntoViewIfNeeded(); await page.click(f); await page.keyboard.type('Muster');
    await page.evaluate(() => { document.getElementById('edFlaeche').scrollTop = 0; }); await page.waitForTimeout(900); await page.keyboard.type('X'); assert.equal(await page.inputValue(f), 'MusterX', 'weitergetippt, während die Seite freigegeben ist'); await page.evaluate(() => document.activeElement.blur());
    await zu(page, 14); const oben = () => page.evaluate(() => { const o = document.getElementById('edFlaeche').getBoundingClientRect().top; return +[...document.querySelectorAll('#seiten>.seite')].find(e => e.getBoundingClientRect().bottom > o + 40).dataset.i; });
    for (const [width, height] of [[900, 1100], [1100, 900], [700, 900], [2000, 1125], [1280, 800]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(1100); assert.equal(await oben(), 14, `Lesestelle bei ${width}×${height}`); assert.ok((await bild(page, 14)).dunkel > 100, 'gezeichnet'); }
    assert.deepEqual(fehler, []); await page.close();
  });
  await fall('E Radieren auf einer Seite, die zwischendurch freigegeben war', async () => {
    const { page, fehler } = await dokument(u); await zu(page, 1); await markieren(page, 1, 'Muster Zeile 2'); await weg(page, 1); await zurueck(page, 1);
    await page.click('#wppUnter [data-werkzeug="radieren"]'); await page.waitForTimeout(300); const z = await zeile(page, 1, 'Muster Zeile 2'); await page.mouse.click((z.x0 + z.x1) / 2, z.y); await page.waitForFunction(() => !WPPDokument.marker.marken.length, null, { timeout: 8000 }); await page.evaluate(() => WPPDokument.marker.ruhe()); await page.waitForTimeout(700);
    assert.ok((await bild(page, 1)).gelb < 30, 'radiert'); await weg(page, 1); await zurueck(page, 1); assert.ok((await bild(page, 1)).gelb < 30, 'bleibt radiert'); assert.deepEqual(fehler, []); await page.close();
  });
  await fall('G „Text ändern“ auf einer Seite, die freigegeben war; das Neue steht nach dem Weiterblättern da', async () => {
    const { page, fehler } = await dokument(u); await weg(page, 1); await zurueck(page, 1); const vor = await page.evaluate(() => __wfpdf.S.pdf.numPages), z = await zeile(page, 1, 'Muster Zeile 5'); await page.mouse.dblclick((z.x0 + z.x1) / 2, z.y);
    await page.waitForSelector('.wpp-ta-feld', { timeout: 15000 }); await page.locator('.wpp-ta-feld').fill('Geändert auf Seite 2'); await page.click('[data-ta-ok]'); await page.waitForFunction(() => !document.querySelector('.wpp-ta-pille') && !WPPText.laeuft, null, { timeout: 20000 }); await page.waitForTimeout(600);
    await page.keyboard.press('Escape'); await weg(page, 1); await zurueck(page, 1); const n = await zeile(page, 1, 'Geändert auf Seite 2');
    const punkte = await page.evaluate(({ n }) => { const el = document.querySelector('.seite[data-i="1"]'), c = el.querySelector('canvas'), r = el.getBoundingClientRect(), f = c.width / r.width, d = c.getContext('2d').getImageData(Math.round((n.x0 - r.left) * f), Math.round((n.y - 9 - r.top) * f), Math.round((n.x1 - n.x0) * f), Math.round(16 * f)).data; let k = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 110) k++; return k; }, { n });
    assert.ok(punkte > 80, 'geänderte Zeile gezeichnet: ' + punkte);
    // Der alte Text ist wirklich heraus, in der Ablage und in dem, was hinausgeht (auch in den entpackten Datenströmen)
    const rest = await page.evaluate(async () => { const d = __wfpdf.S.doc, x = await WFP.Export.exportieren(d, __wfpdf.S.bytes, 'fest', {}), aus = []; for (const b of [await WFP.DB.getFile(d.id), x.bytes]) { const p = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, t = (await (await p.getPage(2)).getTextContent()).items.map(q => q.str).join('|'); const k = await PDFLib.PDFDocument.load(b.slice(0)); let roh = 0, gefunden = 0; const hex = [...'Muster Zeile 5 auf Seite 2'].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase(), alt = new RegExp('Muster Zeile 5 auf Seite 2(?!0)|' + hex + '(?!30)', 'i'); /* Seite 20 heißt am Anfang gleich */ for (const [, o] of k.context.enumerateIndirectObjects()) if (o instanceof PDFLib.PDFRawStream) { try { const u = PDFLib.decodePDFRawStream(o).decode(), z = new TextDecoder('latin1').decode(u); if (alt.test(z)) roh++; if (z.toUpperCase().includes(hex + '30') || z.includes('Muster Zeile 5 auf Seite 20')) gefunden++; } catch {} } aus.push([t.includes('Muster Zeile 5'), t.includes('Geändert auf Seite 2'), t.includes('Muster Zeile 4 auf Seite 2'), roh, gefunden]); } return aus; });
    assert.deepEqual(rest, [[false, true, true, 0, 1], [false, true, true, 0, 1]], 'alter Text heraus, neuer drin, Nachbarzeile bleibt; die Suche in den Datenströmen findet Seite 20'); assert.equal(await page.evaluate(() => __wfpdf.S.pdf.numPages), vor); assert.deepEqual(fehler, []); await page.close();
  });
  await fall('H Notiz auf einer Seite, die freigegeben war: Zettel und Text nach dem Zurückblättern da, auch in der Datei', async () => {
    const { page, fehler } = await dokument(u); await weg(page, 1); await zurueck(page, 1); await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.click('#wppUnter [data-werkzeug="notiz"]'); const z = await zeile(page, 1, 'Muster Zeile 4'); await page.mouse.click((z.x0 + z.x1) / 2, z.y);
    await page.waitForSelector('#pmBlatt [data-pm-notiz]', { timeout: 10000 }); await page.fill('#pmBlatt [data-pm-notiz]', 'Erfundene Randnotiz'); await page.click('#pmBlatt [data-pm-zu]'); await page.waitForFunction(() => WPPDokument.marker.marken.some(m => m.notiz === 'Erfundene Randnotiz'), null, { timeout: 10000 }); await page.evaluate(() => WPPDokument.marker.ruhe());
    await weg(page, 1); await zurueck(page, 1); assert.equal(await page.locator('.seite[data-i="1"] .pm-notiz').count(), 1, 'Zettel an der Seite');
    assert.equal(await page.evaluate(async () => { const d = await PDFLib.PDFDocument.load(await WFP.DB.getFile(__wfpdf.S.doc.id)), a = d.getPages()[1].node.Annots(); for (let i = 0; i < a.size(); i++) { const c = a.lookup(i).lookup(PDFLib.PDFName.of('Contents')); if (c && c.decodeText() === 'Erfundene Randnotiz') return true; } return false; }), true, 'in der Datei auf Seite 2'); assert.deepEqual(fehler, []); await page.close();
  });
  await fall('I Ausschnitt (Zuschneiden): bekommt jede Seite ganz, auch die freigegebenen; Dokument danach unverändert', async () => {
    const n = 8, { page, fehler } = await dokument(u, 1280, 800, n); await zu(page, n - 1); await page.waitForFunction(() => document.querySelector('.seite[data-i="1"]>canvas').width <= 140, null, { timeout: 8000 }); await page.evaluate(() => document.getElementById('edZuschneiden').click());
    await page.waitForFunction(n => WFP.Scanner.zustand()?.seiten.length === n, n, { timeout: 60000 }); await page.waitForTimeout(800);
    const l = await page.evaluate(() => WFP.Scanner.zustand().seiten.map(s => { const k = document.createElement('canvas'); k.width = 595; k.height = 842; const x = k.getContext('2d'); x.drawImage(s.foto, 0, 0, 595, 842); const d = x.getImageData(0, 0, 595, 842).data; let blau = 0, x0 = 1e9; for (let i = 0, p = 0; i < d.length; i += 4, p++) if (d[i + 2] > 180 && d[i] < 90 && d[i + 1] < 90) { blau++; x0 = Math.min(x0, p % 595); } return [blau > 500, Math.round((x0 - 60) / 20)]; }));
    assert.deepEqual(l, Array.from({ length: n }, (_, i) => [true, i]), 'jede Seite mit ihrem eigenen Inhalt'); await page.evaluate(() => WFP.Scanner.schliessen()); await page.waitForTimeout(400); await zurueck(page, 1); assert.ok((await bild(page, 1)).blau > 500, 'Dokument danach da'); assert.deepEqual(fehler, []); await page.close();
  });
  for (const [weg_, wie] of [['zurück zur Bibliothek', 'bib'], ['gleich ein anderes Dokument', 'anderes'], ['dasselbe noch einmal', 'selbes'], ['Heranzoomen', 'zoom'], ['Seiten umordnen', 'ordnen']]) await fall(`J Schnell rollen und sofort ${weg_}: danach zeigt jedes Dokument wieder Seiten`, async () => {
    const { page, fehler } = await dokument(u); const a = await page.evaluate(() => __wfpdf.S.doc.id);
    const b = await page.evaluate(async () => { const pdf = await PDFLib.PDFDocument.create(); for (let i = 0; i < 6; i++) pdf.addPage([595, 842]).drawRectangle({ x: 60, y: 60, width: 200, height: 200, color: PDFLib.rgb(0, 0, 1) }); return (await __wfpdf.importDateien([new File([await pdf.save()], 'Zweites.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id; });
    const auf = async id => { await page.evaluate(id => __wfpdf.oeffneDok(id), id); await page.waitForFunction(id => __wfpdf.S.doc?.id === id && document.querySelectorAll('#seiten>.seite').length, id, { timeout: 15000 }); };
    // Seite unter dem oberen Rand wirklich gezeichnet? (blauer Balken auf jeder Seite; die 140er-Vorschau zählt nicht)
    const steht = async was => { let r; for (let k = 0; k < 40; k++) { r = await page.evaluate(() => { const o = document.getElementById('edFlaeche').getBoundingClientRect(), e = [...document.querySelectorAll('#seiten>.seite')].find(x => x.getBoundingClientRect().bottom > o.top + 60), c = e && e.querySelector('canvas'); if (!c || c.width <= 300) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 200 && d[i] < 60) n++; return n; }); if (r > 300) return; await page.waitForTimeout(150); } assert.fail(was + ': Seite bleibt weiß'); };
    for (const [weit, pause] of [[true, 0], [true, 60], [false, 0], [false, 40], [false, 80], [false, 110], [false, 140]]) {
      await auf(a); await steht('Pause ' + pause + ' ms, erstes Dokument'); await page.waitForTimeout(700);   // zur Ruhe gekommen: die Seiten daneben sind schon gezeichnet
      await page.evaluate(async ({ pause, weit, wie, a, b }) => { const f = document.getElementById('edFlaeche'); for (let i = 0; i < (weit ? 6 : 1); i++) { f.scrollTop += weit ? 1900 : 1330; await new Promise(r => requestAnimationFrame(r)); }   // ein kleines Stück: Sichtbares steht schon, nur der Rand wartet noch if (pause) await new Promise(r => setTimeout(r, pause));
        if (wie === 'bib') document.getElementById('edZurueck').click(); if (wie === 'anderes') void __wfpdf.oeffneDok(b); if (wie === 'selbes') void __wfpdf.oeffneDok(a); if (wie === 'zoom') document.querySelector('[data-dok-groesser]').click(); if (wie === 'ordnen') await WPPDokument.seitenAnwenden(Array.from({ length: 20 }, (_, i) => ({ quelle: 19 - i, dreh: 0 })), a); }, { pause, weit, wie, a, b });
      await page.waitForTimeout(500); if (wie !== 'bib') await steht(`Pause ${pause} ms, gleich danach`); await auf(b); await steht(`Pause ${pause} ms, zweites Dokument danach`);
    }
    assert.deepEqual(fehler, []); await page.close();
  });
  await fall('F Ausgabe, Suche und Seitentext lesen alle Seiten, obwohl fast alle freigegeben sind', async () => {
    const { page, fehler } = await dokument(u); await weg(page, 1);
    const r = await page.evaluate(async () => { const d = __wfpdf.S.doc, x = await WFP.Export.exportieren(d, __wfpdf.S.bytes, 'fest', {}), p = await pdfjsLib.getDocument({ data: x.bytes.slice(0) }).promise, t = []; for (let i = 1; i <= p.numPages; i++) t.push((await (await p.getPage(i)).getTextContent()).items.map(q => q.str).join(' ')); return t; }); assert.equal(r.length, N); assert.ok(r.every((s, i) => s.includes('Erfundene Seite ' + (i + 1))), 'jede Seite mit Text');
    await page.fill('#edSuche', 'Zebrastreifen'); await page.keyboard.press('Enter'); await page.waitForTimeout(2500); assert.ok(await page.evaluate(() => { const f = document.querySelector('.fund'); return !!f && f.closest('.seite').dataset.i === '1'; }), 'Fund auf Seite 2'); assert.deepEqual(fehler, []); await page.close();
  });
});
