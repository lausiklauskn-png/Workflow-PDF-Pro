// Scan-Ansicht im neuen Design (native-scan-ansicht.js, 1.0.31): Bild bekommt die Fläche, Bedienung in der Werkzeugleiste des Dokuments,
// Ausgabe aus dem Originalfoto, gleichmäßiger Untergrund. Nur erfundene Testdaten (scan-foto.mjs). WWW=<Ordner> prüft ein anderes Bündel,
// SCAN_ALT='{"…":true}' setzt Gegenprobe-Schalter, TEIL=BC nur diese Teile, FOTOS=1 legt Fotos in docs/vorschau/1.0.31/ ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung, WWW } from './bibliothek-umgebung.mjs';
import { SCAN_FOTO } from './scan-foto.mjs';

const ORT = join(root, 'docs/vorschau/1.0.31'), MASSE = [[360, 740], [1000, 700], [2000, 1125]];
const foto = async (page, name) => { if (!process.env.FOTOS) return; await mkdir(ORT, { recursive: true }); await page.screenshot({ path: join(ORT, name + '.png') }); };
const G = id => `#wppWzLeiste [data-gruppe="${id}"]`, U = '#wppUnter.gast ';
async function start(u, [breite, hoehe], o = {}) {
  const r = await u.seite({ breite, hoehe, locale: 'de-DE', ...o }); await r.page.evaluate(SCAN_FOTO);
  await r.page.evaluate(s => { window.__scanAlt = s; }, JSON.parse(process.env.SCAN_ALT || '{}'));
  if (o.auf !== false) { await r.page.evaluate(() => window.__wfpdf.dlg.scanStarten('neu')); await r.page.waitForSelector('.scan.wpp-scan', { timeout: 5000 }); } return r;
}
const hinzu = async (page, ...l) => { await page.evaluate(async l => { for (const o of l) await WFP.Scanner.hinzu([await scanFoto(o)]); }, l); await page.waitForTimeout(250); };
const passt = async page => { await page.click('[data-scan-passt]'); await page.waitForSelector('.scan-buehne img[data-ergebnis]'); await page.waitForTimeout(350); };
const auf = async (page, id) => { if (await page.evaluate(id => document.getElementById('wppUnter')?.dataset.gruppe !== id, id)) await page.click(G(id)); await page.waitForSelector(`#wppUnter.gast[data-gruppe="${id}"]`); await page.waitForTimeout(350); };
const kasten = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, o: r.top, u: r.bottom, b: r.width, h: r.height }; }, sel);
const trifft = (a, b) => a && b && a.l < b.r - 1 && a.r > b.l + 1 && a.o < b.u - 1 && a.u > b.o + 1;
const seite0 = page => page.evaluate(() => { const s = WFP.Scanner.zustand().seiten[0]; return { filter: s.filter, hell: s.hell, kontrast: s.kontrast, schaerfe: s.schaerfe, drehung: s.drehung }; });
/** PDF im Browser lesen: je Seite Bildmaße (Punkte) und Text der Textebene. */
const pdfLesen = (page, wie) => page.evaluate(async wie => {
  const bytes = wie === 'bauen' ? await WPPScanAnsicht.pdfBauen(() => {}) : await WFP.DB.getFile(wie); const d = await PDFLib.PDFDocument.load(bytes), bilder = [];
  for (const [, o] of d.context.enumerateIndirectObjects()) if (o.dict && String(o.dict.get(PDFLib.PDFName.of('Subtype'))) === '/Image') bilder.push([o.dict.get(PDFLib.PDFName.of('Width')).asNumber(), o.dict.get(PDFLib.PDFName.of('Height')).asNumber()]);
  const p = await pdfjsLib.getDocument({ data: bytes.slice(0) }).promise, text = []; for (let i = 1; i <= p.numPages; i++) text.push((await (await p.getPage(i)).getTextContent()).items.map(x => x.str).join(' '));
  return { n: p.numPages, bilder, text, bytes: bytes.length, erzeuger: d.getCreator(), dpi: WPPScanAnsicht.letzte && WPPScanAnsicht.letzte.seiten.map(s => s.dpi) }; }, wie);

test('Scan-Ansicht', async t => {
  const u = await umgebung(t), teil = process.env.TEIL || '', sub = t.test.bind(t); t = { test: (name, fn) => sub(name, { skip: !!teil && !teil.includes(name[0]) }, fn) };

  await t.test('A Bündel: nach der Dokumentansicht, vor app.js; Leiste des Dokuments benutzt, nicht nachgebaut', async () => {
    const html = await readFile(join(WWW, 'index.html'), 'utf8'), d = html.indexOf('native/native-dokument.js'), s = html.indexOf('native/native-scan-ansicht.js');
    assert.ok(d > 0 && s > d && html.search(/assets\/app\.js\?v=/) > s); assert.match(html, /native-scan-ansicht\.css\?v=/);
    const js = await readFile(join(WWW, 'native/native-scan-ansicht.js'), 'utf8'); assert.match(js, /WPPDokument\.leisteGast\(/); assert.ok(!/wpp_werkzeugleiste/.test(js), 'keine eigene Leiste');
  });

  for (const m of MASSE) await t.test(`B Aufbau ${m.join('×')}: Bild bekommt die Fläche, keine Tafel verdeckt es, Bild-Werkzeuge ohne Seite ausgegraut, ✦ aus`, async () => {
    const { page, fehler } = await start(u, m), W = m[0];
    const knoepfe = await page.evaluate(() => [...document.querySelectorAll('.scan-leer .zeile .knopf')].map(b => { const r = b.getBoundingClientRect(); return [r.left, r.top, r.width, r.bottom, r.right]; }));
    assert.equal(knoepfe.length, 2); const [a, b] = knoepfe; assert.ok(Math.abs(a[2] - b[2]) < 1, 'Kamera und Galerie gleich breit'); const luft = Math.abs(a[1] - b[1]) < 2 ? b[0] - a[4] : b[1] - a[3]; assert.ok(Math.abs(luft - 8) < 1, 'Abstand 8 px: ' + luft);
    await auf(page, 'bild'); const leer = await page.evaluate(u => [...document.querySelectorAll(u + 'button, ' + u + 'input')].map(e => e.disabled), U); assert.ok(leer.length >= 8 && leer.every(Boolean), 'ohne Seite alles zu sehen und ausgegraut'); assert.equal(await page.locator(U + '[data-scan-filter]').count(), 5);
    await foto(page, 'scan-leer-' + W); await hinzu(page, {});
    await page.evaluate(() => WPPDokument.unterZu()); await page.waitForTimeout(300);
    const fl = await kasten(page, '.scan-buehne'); assert.ok(fl.b * fl.h > m[0] * m[1] * (W < 600 ? 0.72 : 0.8), `Fläche fürs Bild ${Math.round(fl.b * fl.h / m[0] / m[1] * 100)} %`);
    for (const s of ['.scan-fuss', '.scan-werkzeug', '.scan-leiste', '#cp-stern', '[data-ablegen-hinweis]']) assert.equal(await kasten(page, s), null, s + ' ist nicht zu sehen');
    const griff = await page.evaluate(() => { const g = document.querySelector('.scan-griff'), r = g.getBoundingClientRect(), v = getComputedStyle(g, '::before'); return [r.width, parseFloat(v.width), getComputedStyle(g).backgroundColor]; }); assert.deepEqual(griff, [36, 14, 'rgba(0, 0, 0, 0)'], 'Griff: Tippfläche 36, gezeichnet 14');
    await foto(page, 'scan-ecken-' + W); await passt(page);
    const L = await kasten(page, '#wppWzLeiste');
    for (const id of ['aufnahme', 'seite', 'bild', 'ausgabe']) { await auf(page, id); const bild = await kasten(page, '.scan-bild'), tafel = await kasten(page, '#wppUnter'); assert.ok(!trifft(bild, tafel), `${id}: Tafel verdeckt das Bild nicht ${JSON.stringify([bild, tafel])}`); assert.ok(!trifft(bild, L), 'Leiste verdeckt das Bild nicht'); assert.ok(tafel.l >= 0 && tafel.r <= m[0] && tafel.u <= m[1], id + ': Tafel ganz im Bild'); if (id === 'bild' || id === 'ausgabe') await foto(page, `scan-${id}-${W}`); }
    const q = await page.evaluate(u => [...document.querySelectorAll(u + '[data-scan-dpi]')].map(e => Math.round(e.getBoundingClientRect().top)), U); assert.equal(q.length, 3); assert.equal(new Set(q).size, 1, 'drei Qualitäten in einer Zeile');
    const r = await page.evaluate(u => [...document.querySelectorAll(['fertig', 'teilen', 'laden', 'zip'].map(k => `${u}[data-scan="${k}"]`).join())].map(e => { const b = e.getBoundingClientRect(); return Math.round((b.top + b.bottom) / 2 / 6); }), U); assert.equal(r.length, 4); assert.ok(new Set(r).size <= 2, 'Knöpfe in höchstens zwei Reihen');
    await page.waitForFunction(u => [...document.querySelectorAll(u + '[data-scan-groesse]')].every(e => /≈ [\d,]+ (MB|KB)/.test(e.textContent)), U, { timeout: 8000 }); const gr = await page.evaluate(u => [...document.querySelectorAll(u + '[data-scan-groesse]')].map(e => parseFloat(e.textContent.replace(/[≈ ]/g, '').replace(',', '.')) * (/MB/.test(e.textContent) ? 1024 : 1)), U); assert.ok(gr[0] > gr[1] * 1.3 && gr[1] > gr[2] * 1.2, 'Größe je Stufe verschieden: ' + gr); await foto(page, `scan-ausgabe-${W}`);
    await page.click(G('text')); await page.waitForTimeout(300); assert.ok(await kasten(page, '.scan-werkzeug [data-ocr]'), 'Text: Erkennen des Kerns erreichbar'); assert.ok(await kasten(page, '.scan-werkzeug [data-kopie]')); assert.equal(await kasten(page, '.scan-werkzeug [data-filter]'), null, 'im Textfenster nur Text');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Bild: Filter und Regler wirken über den Kern; Untergrund gleichmäßig weiß, blauer Stempel bleibt blau', async () => {
    const { page, fehler } = await start(u, MASSE[1]); await hinzu(page, {}); await passt(page); await auf(page, 'bild');
    const messen = () => page.evaluate(async () => { const s = WFP.Scanner.zustand().seiten[0], c = WFP.Scanner.seiteRechnen(s, 150, true).canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height; const hell = (x, y) => { const i = (Math.round(y * H) * W + Math.round(x * W)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const papier = []; for (let x = .1; x < .92; x += .004) for (const y of [.195, .33, .36, .5, .7, .84, .945]) papier.push(Math.min(...hell(x, y))); papier.sort((a, b) => a - b); return { p5: papier[Math.floor(papier.length * .05)], stempel: hell(.835, .125) }; });
    const e = await messen(); assert.ok(e.p5 >= 247, 'Untergrund neben Schrift und Rahmen weiß: 5 % dunkelste ' + e.p5); assert.ok(e.stempel[2] - e.stempel[0] > 70 && e.stempel[2] < 220, 'Stempel bleibt blau: ' + e.stempel);
    for (const f of ['grau', 'dokument', 'sw', 'original', 'farbe']) { await page.click(`${U}[data-scan-filter="${f}"]`); await page.waitForTimeout(350); assert.equal((await seite0(page)).filter, f); assert.equal(await page.getAttribute(`${U}[data-scan-filter="${f}"]`, 'aria-checked'), 'true'); }
    for (const [k, v] of [['hell', 20], ['kontrast', -15], ['schaerfe', 75]]) { await page.locator(`${U}[data-scan-regler="${k}"]`).fill(String(v)); await page.waitForTimeout(350); assert.equal((await seite0(page))[k], v, k); }
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('wfpdf_scan_v1')).filter), 'farbe', 'der Kern merkt sich den Filter wie bisher'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D Zoom: − 100 % +, Doppeltipp, Spreizen; vergrößert zeigt die Ansicht das Ausgabebild (300 dpi)', async () => {
    const { page, fehler } = await start(u, MASSE[0]); await hinzu(page, {}); await passt(page); const z = () => page.evaluate(() => WPPScanAnsicht.zoom);
    const b0 = (await kasten(page, '.scan-bild')).b; await page.click('[data-scan-groesser]'); assert.equal(await z(), 1.25); assert.equal((await page.textContent('[data-scan-prozent]')).trim(), '125 %'); assert.ok(Math.abs((await kasten(page, '.scan-bild')).b / b0 - 1.25) < 0.02);
    await page.waitForFunction(() => document.querySelector('.scan-buehne img[data-ergebnis]')?.naturalWidth >= 2470, null, { timeout: 20000 }).catch(() => {}); assert.deepEqual(await page.evaluate(() => { const i = document.querySelector('.scan-buehne img[data-ergebnis]'); return [i.naturalWidth >= 2470 && i.naturalWidth <= 2485, i.dataset.scharf]; }), [true, '300'], 'wirkliches Ausgabebild');
    await page.click('[data-scan-prozent]'); assert.equal(await z(), 1);
    const cdp = await page.context().newCDPSession(page), k = await kasten(page, '.scan-buehne'), mx = (k.l + k.r) / 2, my = (k.o + k.u) / 2, T = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
    await T('touchStart', [mx - 30, my], [mx + 30, my]); for (const d of [45, 60, 90]) await T('touchMove', [mx - d, my], [mx + d, my]); await T('touchEnd'); assert.ok(Math.abs(await z() - 3) < 0.15, 'Spreizen auf das Dreifache: ' + await z()); assert.ok(await page.evaluate(() => { const b = document.querySelector('.scan-buehne'); return b.scrollWidth > b.clientWidth * 1.5; }), 'rollbar');
    await page.waitForTimeout(500); for (let i = 0; i < 2; i++) { await T('touchStart', [mx, my]); await T('touchEnd'); await page.waitForTimeout(60); } assert.equal(await z(), 1, 'Doppeltipp: ganze Seite');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('E Ausgabe: 300 dpi aus dem Originalfoto, nie hochgerechnet, 200/150 wählbar und gemerkt, durchsuchbar nach dem OCR-Schalter', async () => {
    let { page, fehler } = await start(u, MASSE[1]); await hinzu(page, { kante: 4032, name: 'gross.jpg' }, { kante: 1500, name: 'klein.jpg', nr: 2 });
    assert.equal(await page.evaluate(() => WFP.Scanner.zustand().durchsuchbar), true, 'OCR-Schalter an: durchsuchbar ab Werk');
    let p = await pdfLesen(page, 'bauen'); assert.equal(p.n, 2); assert.equal(p.dpi[0], 300); assert.ok(p.dpi[1] >= 105 && p.dpi[1] <= 120, 'kleines Foto nicht hochgerechnet: ' + p.dpi[1]); const br = p.bilder.map(b => b[0]).sort((a, b) => b - a); assert.ok(br[0] >= 2470 && br[1] < 1000, JSON.stringify(p.bilder));
    assert.match(p.text[0], /Rechnung Nr\. 4711/); assert.match(p.text[0], /überweisen/); assert.equal(p.erzeuger, 'Workfloh PDF · Scannen', 'Kennzeichen für BookLedgerPro');
    await auf(page, 'ausgabe'); await page.click(U + '[data-scan-dpi="150"]'); await page.click(U + '[data-scan-durch]'); p = await pdfLesen(page, 'bauen'); assert.equal(p.dpi[0], 150); assert.equal(p.text[0].trim(), '', 'Haken aus: ohne Textebene');
    await page.evaluate(() => WFP.Scanner.schliessen()); await page.evaluate(() => window.__wfpdf.dlg.scanStarten('neu')); assert.deepEqual(await page.evaluate(() => [WPPScanAnsicht.dpi(), WFP.Scanner.zustand().durchsuchbar]), [150, false], 'gemerkt'); assert.deepEqual(fehler, []); await page.close();
    ({ page, fehler } = await start(u, MASSE[1], { vorher: { wpp_ocr_v1: 'aus' } })); assert.equal(await page.evaluate(() => WFP.Scanner.zustand().durchsuchbar), false, 'OCR-Schalter aus: nicht durchsuchbar'); await page.close();
  });

  await t.test('F Fertig: „PDF erstellen“ legt ab und öffnet, Leiste gehört wieder dem Dokument; mehrere Seiten gehen in „Stapel prüfen“; scheitert es, bleibt der Scan', async () => {
    const { page, fehler } = await start(u, MASSE[1]); await page.evaluate(() => { window.__stapel = 0; document.addEventListener('wpp:stapel-stand', () => window.__stapel++); }); await hinzu(page, { nr: 1 }, { nr: 2, name: 'b.jpg' });
    await page.evaluate(() => { const o = WFP.Scanner.zustand().opt, f = o.fertig; o.fertig = async () => { o.fertig = f; throw new Error('erfundener Fehler'); }; });
    await auf(page, 'ausgabe'); await page.fill(U + '[data-scan-name]', 'Erfunden-Scan'); await page.click(U + '[data-scan="fertig"]'); await page.waitForFunction(() => /erfundener Fehler/.test(document.getElementById('toast').textContent), null, { timeout: 60000 });
    assert.deepEqual(await page.evaluate(() => [WFP.Scanner.zustand()?.seiten.length, document.querySelector('.scan').hidden, document.querySelector('#wppWzLeiste').classList.contains('gast')]), [2, false, true], 'Scan bleibt offen');
    await auf(page, 'ausgabe'); await page.click(U + '[data-scan="fertig"]'); await page.waitForFunction(() => window.__wfpdf.S.doc && !document.querySelector('.scan'), null, { timeout: 60000 });
    const d = await page.evaluate(async () => { const a = (await WFP.DB.all('docs')).filter(x => /Erfunden-Scan/.test(x.name)); return { n: a.length, seiten: a[0].pages.length, offen: window.__wfpdf.S.doc.id === a[0].id, gruppen: [...document.querySelectorAll('#wppWzLeiste [data-gruppe]')].map(b => b.dataset.gruppe) }; });
    assert.deepEqual([d.n, d.seiten, d.offen], [1, 2, true], 'ein Dokument, nicht doppelt'); assert.ok(d.gruppen.includes('markieren') && !d.gruppen.includes('aufnahme'), 'Werkzeuge des Dokuments zurück');
    await page.waitForFunction(() => window.__stapel > 0, null, { timeout: 20000 }).catch(() => {}); assert.ok(await page.evaluate(() => window.__stapel) > 0, '„Stapel prüfen“ liest den mehrseitigen Scan nach dem Schließen');
    assert.deepEqual(fehler.filter(x => !/erfundener Fehler/.test(x)), []); await page.close();
  });

  await t.test('G Herunterladen legt einmal ab, danach schließt × ohne Frage; ungespeichert fragt ×; Direktstart setzt „durchsuchbar“', async () => {
    const { page, fehler } = await start(u, MASSE[1]); await hinzu(page, {}); await page.click('.scan [data-schliessen]'); await page.waitForSelector('#modals [data-j]'); assert.match(await page.textContent('#modals .dlg'), /noch nicht gespeichert/); await page.click('#modals [data-n]');
    await auf(page, 'bild'); assert.deepEqual(await page.evaluate(() => [WFPNativeNavigation.back(), !!document.getElementById('wppUnter')]), [true, false], 'Zurück: erst die Tafel'); await page.evaluate(() => WFPNativeNavigation.back()); await page.waitForSelector('#modals [data-j]'); await page.evaluate(() => WFPNativeNavigation.back()); await page.waitForTimeout(100); assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('#modals .dlg').length, WFP.Scanner.zustand().seiten.length]), [0, 1], 'Zurück fragt, der Scan bleibt');
    await auf(page, 'ausgabe'); for (let i = 0; i < 2; i++) { await page.evaluate(() => WPPScanAnsicht.ausgeben('laden')); } assert.equal(await page.evaluate(async () => (await WFP.DB.all('docs')).filter(d => /^Scan /.test(d.name)).length), 1, 'zweimal laden: ein Dokument');
    await page.click('.scan [data-schliessen]'); await page.waitForFunction(() => !document.querySelector('.scan'), null, { timeout: 3000 }); assert.equal(await page.locator('#modals .dlg').count(), 0); assert.ok(!(await page.evaluate(() => document.getElementById('wppWzLeiste')?.classList.contains('gast'))));
    await page.evaluate(() => { localStorage.setItem('wpp_scan_v1', '{"durch":false}'); history.replaceState(null, '', location.pathname + '?scan=1&von=BookLedgerPro'); window.__wfpdf.scanDirektstart(); }); await page.waitForSelector('.scan.wpp-scan'); await auf(page, 'ausgabe');
    assert.deepEqual(await page.evaluate(u => [WFP.Scanner.zustand().durchsuchbar, document.querySelector(u + '[data-scan-durch]').checked, JSON.parse(localStorage.getItem('wpp_scan_v1')).durch], U), [true, true, false], 'Direktstart: nur für diesen Scan'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('H Leiste wie im Dokument: links, unten, einklappen; Lage gemeinsam gemerkt; Bild rückt mit', async () => {
    for (const m of [MASSE[0], MASSE[1]]) { const { page, fehler } = await start(u, m); await hinzu(page, {}); await passt(page);
      if (m[0] > 600) { await page.hover(G('bild')); await page.waitForTimeout(250); const s = await page.evaluate(g => { const r = document.querySelector(g + ' svg').getBoundingClientRect(), k = document.querySelector(g).getBoundingClientRect(); return [r.width, r.top >= k.top && r.bottom <= k.bottom]; }, G('bild')); assert.ok(s[0] > 23 && s[1], 'mit der Maus darüber größer, im eigenen Knopf: ' + s); }
      const ziehen = async (x, y) => { const g = await kasten(page, '#wppWzLeiste [data-leiste-griff]'); await page.mouse.move((g.l + g.r) / 2, (g.o + g.u) / 2); await page.mouse.down(); await page.mouse.move(m[0] / 2, m[1] / 2, { steps: 4 }); await page.mouse.move(x, y, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(450); };
      for (const [x, y, seite] of [[12, 300, 'l'], [m[0] / 2, m[1] - 8, 'u']]) { await ziehen(x, y); assert.equal(await page.evaluate(() => document.getElementById('wppWzLeiste').dataset.leiste), seite); const b = await kasten(page, '.scan-bild'), l = await kasten(page, '#wppWzLeiste'); assert.ok(!trifft(b, l), `${m[0]} ${seite}: nichts verdeckt`); await auf(page, 'bild'); assert.ok(!trifft(await kasten(page, '.scan-bild'), await kasten(page, '#wppUnter')), `${m[0]} ${seite}: Tafel verdeckt nichts`); await page.evaluate(() => WPPDokument.unterZu()); }
      assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem('wpp_werkzeugleiste_v1'))[k].seite, m[0] < 600 ? 'schmal' : 'breit'), 'u'); const vor = (await kasten(page, '.scan-buehne')).h; await page.click('#wppWzLeiste [data-leiste-klapp]'); await page.waitForTimeout(400); assert.ok((await kasten(page, '.scan-buehne')).h > vor + 15, 'eingeklappt: mehr Bild'); assert.deepEqual(fehler, []); await page.close(); }
  });

  await t.test('I Seite: drehen, Ecken, Reihenfolge, entfernen; Kopf blättert; Texte in RU ohne Deutsch', async () => {
    const { page, fehler } = await start(u, MASSE[1]); await hinzu(page, { name: 'a.jpg' }, { name: 'b.jpg', nr: 2 }); const namen = () => page.evaluate(() => WFP.Scanner.zustand().seiten.map(s => s.name)); assert.equal((await page.textContent('[data-scan-seite]')).trim(), '2 / 2');
    await page.click('[data-scan-vor]'); assert.equal((await page.textContent('[data-scan-seite]')).trim(), '1 / 2'); await auf(page, 'seite'); await page.click(U + '[data-scan="rechts"]'); await page.waitForTimeout(400); assert.equal((await seite0(page)).drehung, 1);
    await page.click(U + '[data-scan="folge"]'); await page.waitForTimeout(300); await page.click('.scan-leiste [data-rechts="0"]'); await page.waitForTimeout(300); assert.deepEqual(await namen(), ['b.jpg', 'a.jpg'], 'umgeordnet');
    await auf(page, 'seite'); await page.click(U + '[data-scan="ecken"]'); await page.waitForSelector('.scan-griff'); await page.click(U + '[data-scan="ganz"]'); await page.waitForTimeout(200); assert.ok(await page.evaluate(() => { const s = WFP.Scanner.zustand(), p = s.seiten[s.akt]; return p.ecken[0][0] === 0 && p.manuell; })); await page.click(U + '[data-scan="weg"]'); await page.waitForTimeout(300); assert.deepEqual(await namen(), ['b.jpg']); assert.deepEqual(fehler, []); await page.close();
    const r = await start(u, MASSE[0], { lang: 'ru' }); await hinzu(r.page, {}); for (const id of ['aufnahme', 'seite', 'bild', 'ausgabe']) { await auf(r.page, id); const l = await r.page.evaluate(() => [...document.querySelectorAll('#wppUnter button, #wppUnter label > span, #wppWzLeiste [data-gruppe]')].map(e => e.innerText.replace(/\s+/g, ' ').trim()).filter(x => /[a-zäöü]{4}/i.test(x))); assert.deepEqual(l, [], id); const o = await kasten(r.page, '#wppUnter'); assert.ok(o.l >= 0 && o.r <= 360); } await r.page.close();
  });

  await t.test('J Kleine Fenster: Pfeile und „Durchsuchbar“ ab 24 px, Format in eigener Zeile, 653×280 und 280×653 alles erreichbar', async () => {
    const { page, fehler } = await start(u, MASSE[0]); await hinzu(page, { kante: 1000 }); await passt(page); // kleines Foto: „Das Foto gibt n dpi her“ kommt als Zeile dazu
    for (const [width, height] of [[360, 740], [653, 280], [280, 653]]) { const m = width + '×' + height; await page.setViewportSize({ width, height }); await page.waitForTimeout(600);
      for (const id of ['aufnahme', 'seite', 'bild', 'text', 'ausgabe']) { const k = await kasten(page, G(id)); assert.ok(k && k.o >= 0 && k.u <= height && k.h >= 24, m + ' Gruppe ' + id + ' ganz im Fenster'); }
      await auf(page, 'ausgabe'); await page.waitForFunction(x => /KB|MB/.test(document.querySelector(x).textContent), U + '[data-scan-groesse="300"]'); await page.waitForTimeout(250);
      const [h, f, i] = await page.evaluate(u => ['.wpp-sa-haken', 'select[data-scan-format]', '[data-scan-format-ist]'].map(x => { const r = document.querySelector(u + x).getBoundingClientRect(); return { o: r.top, u: r.bottom, b: r.width, h: r.height }; }), U); // in einem Zug: die Tafel kann nachrücken
      assert.ok(h.h >= 24, m + ' Durchsuchbar ' + h.h);
      assert.ok(i.o >= f.u - 5 && i.b > 100, m + ' Format in eigener Zeile unter dem Feld'); assert.match(await page.textContent(U + '[data-scan-format-ist]'), /→ A4.*A5/); assert.equal(await page.isHidden(U + '[data-scan-grenze]'), false, 'Hinweis auf kleines Foto'); const tafel = await kasten(page, '#wppUnter'); assert.ok(tafel.o >= 0 && tafel.u <= height + 1, m + ' Tafel ganz im Fenster ' + tafel.u);
      await page.locator(U + '[data-scan="zip"]').scrollIntoViewIfNeeded(); const z = await kasten(page, U + '[data-scan="zip"]'); assert.ok(z.u <= height && z.r <= width, m + ' letzter Knopf erreichbar');
      await auf(page, 'bild'); assert.equal(await page.evaluate(() => { const e = document.getElementById('wppUnter'); return e.scrollWidth > e.clientWidth + 1; }), false, m + ' Bild-Tafel nicht seitlich abgeschnitten');
      await auf(page, 'seite'); await page.click(U + '[data-scan="folge"]'); await page.waitForTimeout(500);
      const u0 = await kasten(page, '#wppUnter'); for (const s of ['data-links', 'data-rechts']) { const p = await kasten(page, `.scan-leiste [${s}="0"]`); assert.ok(p.h >= 24 && p.b >= 24, m + ' Pfeil ' + p.b + '×' + p.h); assert.ok(p.u <= height && (p.u <= u0.o + 1 || p.r <= u0.l + 1), m + ' Pfeil nicht verdeckt'); }
      const b = await kasten(page, '.scan-buehne'), r = await kasten(page, '.scan-bild'); assert.ok(r.o >= b.o - 1 && r.u <= b.u + 1, m + ' Blatt ganz zu sehen: ' + [r.o, r.u, b.o, b.u]);
      await page.click(U + '[data-scan="folge"]'); await page.evaluate(() => WPPDokument.unterZu()); }
    assert.deepEqual(fehler, []); await page.close();
  });
});
