// Aufgehobene Fassungen aufräumen (native/native-aufheben.js, 23.12.2026): überholte „~vorOcr“ gehen nach dem Schließen von selbst, brauchbare und
// das Original vor „Text ändern“ nie; Originale und Reste nur auf Tipp nach einer Rückfrage. Nur Erfundenes.
// WWW=<Ordner> anderes Bündel · AUF_ALT='{"textEgal":true}' Gegenprobe-Schalter · NUR_TEIL=A,B · FOTOS=1 → docs/vorschau/1.0.34/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { ortStellen } from './ablage-stellen.mjs';
import { warteOder } from './warten.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www')), ALT = process.env.AUF_ALT ? JSON.parse(process.env.AUF_ALT) : {}, FOTOS = process.env.FOTOS ? join(root, 'docs/vorschau/1.0.34') : null;
const teil = (k, name, fn) => test(k + ' ' + name, { skip: !!process.env.NUR_TEIL && !process.env.NUR_TEIL.split(',').includes(k), timeout: 300000 }, fn);
if (FOTOS) await mkdir(FOTOS, { recursive: true });
async function app(t, { ort = 'browser', breite = 1280, hoehe = 800, lang = 'de' } = {}) {
  const s = createServer(async (req, res) => { try { const p = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (p !== WWW && !p.startsWith(WWW + '/')) throw Error(); const f = p === WWW ? join(p, 'index.html') : p;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(f)] || 'application/octet-stream'); res.end(await readFile(f)); } catch { res.statusCode = 404; res.end(); } });
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close());
  const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close());
  const page = await b.newPage({ viewport: { width: breite, height: hoehe }, deviceScaleFactor: FOTOS ? 2 : 1 }), fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  await page.addInitScript(({ alt, lang }) => { window.__aufhebenAlt = alt; window.__aufhebenStart = 1500; try { localStorage.setItem('wpp_ocr_v1', 'aus'); localStorage.setItem('wfpdf_sprache_v1', JSON.stringify({ lang })); } catch { /* erste leere Seite */ } }, { alt: ALT, lang });
  await page.addInitScript(ortStellen, ort); await page.goto('http://127.0.0.1:' + s.address().port + '/'); const bereit = async () => { await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPAufheben && window.WPPDokument && window.WPPText && document.readyState === 'complete', null, { timeout: 60000 }); await page.waitForTimeout(500); }; await bereit();
  return { page, fehler, neu: async () => { await page.reload(); await bereit(); } };
}
/** Dokument mit zwei Seiten und dem gewünschten Stand. ueberholt: die Datei passt nicht mehr zum Vermerk der Textschicht */
const dokument = (page, name, { vorOcr = true, ueberholt = true, vorText = false } = {}) => page.evaluate(async ({ name, vorOcr, ueberholt, vorText }) => {
  const P = PDFLib, d = await P.PDFDocument.create(), f = await d.embedFont(P.StandardFonts.Helvetica); for (const i of [1, 2]) d.addPage([595, 842]).drawText('Erfundener Brief ' + name + ' Seite ' + i, { x: 60, y: 700, size: 14, font: f });
  const [n] = await __wfpdf.importDateien([new File([await d.save()], name + '.pdf', { type: 'application/pdf' })], null, { still: true }), id = n.id, b = new Uint8Array(await WFP.DB.getFile(id)), sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
  if (vorOcr) await WFP.DB.put('files', { id: id + '~vorOcr', bytes: b.slice() }); if (vorText) await WFP.DB.put('files', { id: id + '~vorText', bytes: b.slice(), texte: null, seiten: 2 });
  await WPPDocAendern(id, (x) => { if (vorOcr) x.wppOcr = { seiten: [0], am: 'x', woerter: 3, vorOcr: true, nachSha: ueberholt ? 'anders' : sha }; if (vorText) x.wppText = { am: 'x' }; }); return id;
}, { name, vorOcr, ueberholt, vorText });
/** frisch geladen: in dieser Sitzung ist nichts geändert */
const stand = (page, id) => page.evaluate(async (id) => { const d = await WFP.DB.get('docs', id), b = await WFP.DB.getFile(id); let h = 7; for (const x of new Uint8Array(b)) h = Math.imul(h ^ x, 16777619); return { vorOcr: !!await WFP.DB.get('files', id + '~vorOcr'), vermerk: !!(d.wppOcr && d.wppOcr.vorOcr), vorText: !!await WFP.DB.get('files', id + '~vorText'), text: !!d.wppText, datei: h }; }, id);
const aufZu = async (page, id, tun) => { await page.evaluate((id) => __wfpdf.oeffneDok(id), id); await page.waitForFunction((id) => __wfpdf.S.doc?.id === id && document.querySelector('#seiten > .seite canvas'), id); await page.waitForTimeout(1300); if (tun) await tun(); await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !__wfpdf.S.doc); };
const ergebnis = async (page, id) => { await warteOder(page, 'das geschlossene Dokument wird angesehen', (id) => WPPAufheben.stand.letzte.some((x) => x[0] === id) || 'kein Versuch, Merkzettel ' + WPPAufheben.zettel().length, id, { mal: 120 }); return page.evaluate((id) => WPPAufheben.stand.letzte.filter((x) => x[0] === id).pop()[1], id); };

for (const ort of ['browser', 'tresor', 'demo']) teil('A', `${ort}: überholte Fassung vor der Textschicht geht nach dem Schließen; brauchbar oder mit Original vor „Text ändern“ bleibt alles; die Datei selbst unberührt`, async (t) => {
  const { page, fehler, neu } = await app(t, { ort }), a = await dokument(page, 'Alt'), b = await dokument(page, 'Brauchbar', { ueberholt: false }), c = await dokument(page, 'Text', { vorText: true }); await neu();
  const vor = {}; for (const id of [a, b, c]) vor[id] = await stand(page, id); assert.deepEqual([vor[a].vorOcr, vor[b].vorOcr, vor[c].vorOcr, vor[c].vorText], [true, true, true, true]);
  for (const id of [a, b, c]) await aufZu(page, id);
  assert.equal(await ergebnis(page, a), '', 'überholt: entfernt'); assert.deepEqual(await stand(page, a), { ...vor[a], vorOcr: false, vermerk: false }, 'nur die Fassung und ihr Vermerk weg');
  assert.equal(await ergebnis(page, b), 'brauchbar'); assert.deepEqual(await stand(page, b), vor[b], 'brauchbar: alles bleibt'); assert.equal(await ergebnis(page, c), 'text'); assert.deepEqual(await stand(page, c), vor[c], 'mit Original vor „Text ändern“: alles bleibt');
  await page.waitForTimeout(300); assert.deepEqual(await page.evaluate(() => WPPAufheben.zettel()), [], 'Merkzettel leer'); await neu(); assert.deepEqual(await stand(page, a), { ...vor[a], vorOcr: false, vermerk: false }, 'auch nach dem Neuladen'); assert.deepEqual(fehler, []);
});

teil('B', 'In dieser Sitzung geändert: bleibt, solange „Rückgängig“ gilt; erst nach dem nächsten Start entfernt', async (t) => {
  const { page, fehler, neu } = await app(t), id = await dokument(page, 'Strich', { ueberholt: false }); await neu();
  await aufZu(page, id, async () => { await page.evaluate(async () => { const m = WPPDokument.marker; await m.markieren(0, [{ x: 10, y: 10, w: 30, h: 2 }], 'Highlight', 'Gelb'); await m.ruhe(); }); });
  assert.equal(await ergebnis(page, id), 'schritte'); assert.equal((await stand(page, id)).vorOcr, true, 'noch da'); await page.waitForTimeout(300); assert.deepEqual(await page.evaluate(() => WPPAufheben.zettel()), [id], 'für den nächsten Start gemerkt');
  await neu(); assert.equal(await ergebnis(page, id), '', 'nach dem Start entfernt'); const n = await stand(page, id); assert.deepEqual([n.vorOcr, n.vermerk], [false, false]); await page.waitForTimeout(300); assert.deepEqual(await page.evaluate(() => WPPAufheben.zettel()), []);
  assert.equal(await page.evaluate(async (id) => (await WFPMarkieren.lesen(await WFP.DB.getFile(id), (await WFP.DB.get('docs', id)).pages)).length, id), 1, 'der Strich ist noch da'); assert.deepEqual(fehler, []);
});

teil('C', 'Im letzten Augenblick geöffnet oder geändert, Datei unlesbar oder mit falscher Seitenzahl, Aufgabe im Hintergrund: nichts entfernt', async (t) => {
  const { page, fehler, neu } = await app(t), ids = {}; for (const k of ['auf', 'neu', 'kaputt', 'seiten', 'lauf']) ids[k] = await dokument(page, k); await neu();
  const versuch = (k, vorher) => page.evaluate(async ({ id, vorher }) => { window.__aufhebenVorher = vorher ? new Function('id', 'return (async () => {' + vorher + '})()') : null; const g = await WPPAufheben.raeumen(id); window.__aufhebenVorher = null; return [g, !!await WFP.DB.get('files', id + '~vorOcr')]; }, { id: ids[k], vorher });
  assert.deepEqual(await versuch('auf', 'await __wfpdf.oeffneDok(id);'), ['offen', true], 'gerade geöffnet'); await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !__wfpdf.S.doc);
  assert.deepEqual(await versuch('neu', "const b = new Uint8Array(await WFP.DB.getFile(id)), d = await PDFLib.PDFDocument.load(b); d.setTitle('Erfunden'); await WFP.DB.put('files', { id, bytes: await d.save() });"), ['geaendert', true], 'gerade geändert');
  await page.evaluate(async ({ kaputt, seiten }) => { await WFP.DB.put('files', { id: kaputt, bytes: new TextEncoder().encode('%PDF-1.7 abgerissen') }); await WPPDocAendern(seiten, (x) => { x.pages = x.pages.concat(x.pages[0]); }); }, ids);
  assert.deepEqual(await versuch('kaputt'), ['unlesbar', true], 'Datei unlesbar'); assert.deepEqual(await versuch('seiten'), ['unlesbar', true], 'Seite fehlt in der Datei');
  await page.evaluate(async () => { window.__hg = await ProHintergrund.beginnen({ art: 'sichern', titel: 'Probe' }); }); assert.deepEqual(await versuch('lauf'), ['laeuft', true], 'während einer Sicherung'); await page.evaluate(() => window.__hg.ende()); assert.deepEqual(await versuch('lauf'), ['', false], 'danach entfernt'); assert.deepEqual(fehler, []);
});

const ablageAuf = async (page) => { await page.evaluate(() => WPPEinstellungen.zeigen('ablage')); await page.waitForFunction(() => document.querySelector('#wppAufgehoben')?.dataset.fertig, null, { timeout: 20000 }); };
const zeilen = (page) => page.evaluate(() => [...document.querySelectorAll('.wpp-aufheben-zeile')].map((z) => [z.dataset.aufheben, z.firstChild.textContent]));
for (const ort of ['browser', 'tresor', 'demo']) teil('D', `${ort}: Zeile „Aufgehobene Originale“, eine Rückfrage, einzeln oder alle; ohne Tipp geht keins weg, Dokument und Datei bleiben`, async (t) => {
  const { page, fehler, neu } = await app(t, { ort }), a = await dokument(page, 'Mietvertrag', { vorOcr: false }), b = await dokument(page, 'Kündigung', { vorOcr: false, vorText: true });
  // echter Weg: „Text ändern“ hebt das Original auf
  await page.evaluate((id) => __wfpdf.oeffneDok(id), a); await page.waitForFunction((id) => __wfpdf.S.doc?.id === id && document.querySelector('#seiten > .seite canvas'), a); await page.waitForTimeout(500); await page.evaluate(() => WPPText.ersetzen(0, 'Mietvertrag', 'Pachtvertrag')); await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !__wfpdf.S.doc); await neu();
  const vor = { a: await stand(page, a), b: await stand(page, b) }; assert.deepEqual([vor.a.vorText, vor.a.text, vor.b.vorText], [true, true, true]); await ablageAuf(page); const z = await zeilen(page); assert.equal(z.length, 1); assert.match(z[0][1], /^Aufgehobene Originale: 2 · \d+\sKB$/);
  const knopf = '[data-aufheben="originale"] .knopf'; await page.click(knopf); await page.waitForSelector('.wpp-aufheben-frage[open]'); assert.match(await page.textContent('.wpp-aufheben-frage p'), /„Original zurück“ .*nicht mehr.*Text, den du ersetzt hast/); assert.equal(await page.textContent('.wpp-aufheben-frage [data-ja]'), '2 entfernen');
  await page.keyboard.press('Escape'); await page.waitForFunction(() => !document.querySelector('.wpp-aufheben-frage')); assert.ok(await page.evaluate(() => !!document.querySelector('.dlg.wpp-einst')), 'Esc schließt nur die Frage'); await page.waitForTimeout(200); assert.deepEqual([await stand(page, a), await stand(page, b)], [vor.a, vor.b], 'Abbrechen: alles bleibt');
  await page.click(knopf); await page.click('.wpp-aufheben-frage [data-alle]'); assert.equal(await page.isDisabled('.wpp-aufheben-frage [data-ja]'), true, 'nichts gewählt'); await page.check(`.wpp-aufheben-frage input[value="${a}~vorText"]`); assert.equal(await page.textContent('.wpp-aufheben-frage [data-ja]'), '1 entfernen'); await page.click('.wpp-aufheben-frage [data-ja]'); await page.waitForFunction(() => /^Entfernt\./.test(document.querySelector('#wppAufgehoben [role="status"]')?.textContent || ''));
  assert.deepEqual(await stand(page, a), { ...vor.a, vorText: false, text: false }, 'nur das Original und sein Vermerk weg'); assert.deepEqual(await stand(page, b), vor.b, 'das andere bleibt'); assert.match((await zeilen(page))[0][1], /: 1 · /);
  await page.click(knopf); await page.click('.wpp-aufheben-frage [data-ja]'); await page.waitForFunction(() => !document.querySelector('.wpp-aufheben-zeile')); assert.equal((await stand(page, b)).vorText, false); assert.deepEqual(fehler, []);
  await neu(); await page.evaluate((id) => __wfpdf.oeffneDok(id), a); await page.waitForFunction((id) => __wfpdf.S.doc?.id === id, a); await page.click('#wppWzLeiste [data-gruppe="textaendern"]'); await page.waitForSelector('#wppTextLeiste [data-ta="fertig"]'); assert.equal(await page.locator('#wppTextLeiste [data-ta="original"]').count(), 0, '„Original zurück“ wird nicht mehr angeboten');
});

for (const ort of ['browser', 'tresor']) teil('E', `${ort}: Reste ohne Dokument: gezählt und gezeigt, nie von selbst weg; angefangene Übernahme, Datei ohne Dokument und Aufgaben im Hintergrund bleiben unberührt`, async (t) => {
  const { page, fehler, neu } = await app(t, { ort }), da = await dokument(page, 'Bleibt', { ueberholt: false, vorText: true });
  const kommt = await page.evaluate(async () => { const by = new Uint8Array(5000).fill(37); for (const k of ['fort1~vorOcr', 'fort1~vorText', 'fort2~original', 'halb~vorOcr', 'halb', 'fort3~anderes', 'ohneAnhang']) await WFP.DB.put('files', { id: k, bytes: by });
    // eine Übernahme aus dem Eingang ist angefangen: Quittung „vorbereitet“, Original schon da, Dokument noch nicht
    return WFPProTransferStore.run(async ({ repo }) => { const id = await WFPProTransferStore.key({ kind: 'native', batch: 'probe', item: 'halb' }), docId = 'pro-' + id.slice('pro-transfer-'.length); await repo.put({ id, kind: 'eingang', stand: 'vorbereitet', docId, source: { kind: 'native', batch: 'probe', item: 'halb' }, sha256: '0'.repeat(64), size: 5000, name: 'erfunden.pdf', at: new Date().toISOString() }); await WFP.DB.put('files', { id: docId + '~original', bytes: by }); return docId; }); });
  await neu(); await page.waitForTimeout(2500); const schluessel = () => page.evaluate(async () => (await WFP.DB.keys('files')).map(String).sort()), vorher = await schluessel(); assert.ok(vorher.includes('fort1~vorText') && vorher.includes(kommt + '~original'), 'von selbst geht nichts');
  await ablageAuf(page); const z = await zeilen(page); assert.deepEqual(z.map((x) => x[0]), ['originale', 'reste']); assert.equal(z[1][1], 'Reste ohne Dokument: 3 · 15\u00a0KB');
  await page.evaluate(async () => { window.__hg = await ProHintergrund.beginnen({ art: 'zurueck', titel: 'Probe' }); }); await page.click('[data-aufheben="reste"] .knopf'); await page.click('.wpp-aufheben-frage [data-ja]'); await page.waitForFunction(() => document.querySelector('#wppAufgehoben [role="status"]')); assert.match(await page.textContent('#wppAufgehoben [role="status"]'), /Hintergrund/, 'während einer Sicherung nichts entfernt'); assert.deepEqual(await schluessel(), vorher); await page.evaluate(() => window.__hg.ende());
  await page.click('[data-aufheben="reste"] .knopf'); await page.waitForSelector('.wpp-aufheben-frage[open]'); await page.evaluate(async () => { const d = await WFP.DB.all('docs'); await WFP.DB.put('docs', { ...d[0], id: 'fort2', name: 'inzwischen da' }); }); await page.click('.wpp-aufheben-frage [data-ja]'); await page.waitForFunction(() => /^Entfernt\./.test(document.querySelector('#wppAufgehoben [role="status"]')?.textContent || ''));
  assert.deepEqual(await schluessel(), vorher.filter((k) => !/^fort1~/.test(k)), 'nur die Reste, und nur, was beim Entfernen noch einer ist'); assert.equal((await stand(page, da)).vorText, true); assert.deepEqual(fehler, []);
});

teil('G', 'Aus dem Eingang: Arbeitsstand und geprüfte, noch aufgehobene PDF zählen mit und gehen nur auf Tipp; das Foto vor der Prüfung zählt nicht', async (t) => {
  const { page, fehler, neu } = await app(t), ids = {}; for (const k of ['Arbeitsstand', 'Eingang', 'Foto', 'Ungeprüft']) ids[k] = await dokument(page, k, { vorOcr: false });
  await page.evaluate(async (ids) => { const by = new Uint8Array(4000).fill(37); for (const [k, name, x] of [['Arbeitsstand', 'antrag.workfloh.json', {}], ['Eingang', 'brief.pdf', { pruefung: { stand: 'sauber', art: 'pdf' } }], ['Foto', 'bild.jpg', { quelle: 'foto' }], ['Ungeprüft', 'neu.pdf', {}]]) { await WFP.DB.put('files', { id: ids[k] + '~original', name, bytes: by }); await WPPDocAendern(ids[k], (d) => { delete d.pruefung; Object.assign(d, x); }); } }, ids); await neu();
  await ablageAuf(page); assert.match((await zeilen(page))[0][1], /^Aufgehobene Originale: 2 · 8\sKB$/); await page.click('[data-aufheben="originale"] .knopf'); assert.deepEqual((await page.$$eval('.wpp-aufheben-frage li span', (l) => l.map((x) => x.textContent))).slice(1).sort(), ['Arbeitsstand · Eingang', 'Eingang · Eingang']); await page.uncheck(`.wpp-aufheben-frage input[value="${ids.Eingang}~original"]`); await page.click('.wpp-aufheben-frage [data-ja]'); await page.waitForFunction(() => /^Entfernt\./.test(document.querySelector('#wppAufgehoben [role="status"]')?.textContent || ''));
  assert.deepEqual(await page.evaluate(async (ids) => { const o = {}; for (const [k, id] of Object.entries(ids)) o[k] = [!!await WFP.DB.get('files', id + '~original'), !!await WFP.DB.getFile(id), !!await WFP.DB.get('docs', id)]; return o; }, ids), { Arbeitsstand: [false, true, true], Eingang: [true, true, true], Foto: [true, true, true], 'Ungeprüft': [true, true, true] }, 'nur die gewählte Urfassung weg'); assert.deepEqual(fehler, []);
});

teil('F', 'Zeile und Rückfrage bei 360 und 1280 px in vier Sprachen: nichts ragt hinaus, Knöpfe ≥ 24 px, Wortlaut übersetzt', async (t) => {
  for (const [breite, hoehe] of [[360, 740], [1280, 800]]) { const worte = new Set(); for (const lang of ['de', 'en', 'ru', 'ar']) {
    const { page, fehler } = await app(t, { breite, hoehe, lang }); for (const n of ['Mietvertrag Musterhof', 'Erfundener Brief mit einem sehr langen Namen, der in keine Zeile passt 2026']) await dokument(page, n, { vorText: true }); await page.evaluate(() => WFP.DB.put('files', { id: 'fort~vorOcr', bytes: new Uint8Array(2400000) }));
    await ablageAuf(page); const m = () => page.evaluate(() => { const f = document.querySelector('.wpp-aufheben-frage[open]') || document.querySelector('#wppAufgehoben'), r = f.getBoundingClientRect(), k = [...f.querySelectorAll('button, label')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect()); return { im: r.left >= 0 && r.right <= innerWidth + 0.5 && k.every((x) => x.left >= r.left - 0.5 && x.right <= r.right + 0.5), klein: Math.min(...k.map((x) => Math.min(x.width, x.height))), quer: [f, f.querySelector('.wpp-aufheben-liste')].every((x) => !x || x.scrollWidth <= x.clientWidth + 1), text: f.textContent }; });
    if (FOTOS && lang === 'de') await page.waitForTimeout(7000); // der Hinweis „eingelesen“ ist dann weg
    await page.evaluate(() => document.querySelector('#wppAufgehoben').scrollIntoView({ block: 'center' })); let x = await m(); assert.ok(x.im && x.quer && x.klein >= 24, `${breite} ${lang} Zeile: ${JSON.stringify(x)}`); worte.add(x.text); if (FOTOS && lang === 'de') await page.screenshot({ path: join(FOTOS, `aufgehobene-originale-${breite}x${hoehe}.png`) });
    await page.click('[data-aufheben="originale"] .knopf'); await page.waitForSelector('.wpp-aufheben-frage[open]'); x = await m(); assert.ok(x.im && x.quer && x.klein >= 24, `${breite} ${lang} Frage: ${JSON.stringify(x)}`); worte.add(x.text); if (FOTOS && lang === 'de') await page.screenshot({ path: join(FOTOS, `aufgehobene-originale-frage-${breite}x${hoehe}.png`) }); assert.deepEqual(fehler, []); await page.close(); }
    assert.equal(worte.size, 8, 'jede Sprache eigener Wortlaut'); }
});
