// Scan-Ansicht im neuen Design (native-scan-ansicht.js, 1.0.31): Bild bekommt die Fläche, Bedienung in der Werkzeugleiste des Dokuments,
// Ausgabe aus dem Originalfoto, gleichmäßiger Untergrund. Nur erfundene Testdaten (scan-foto.mjs). WWW=<Ordner> prüft ein anderes Bündel,
// SCAN_ALT='{"…":true}' setzt Gegenprobe-Schalter, TEIL=BC nur diese Teile, FOTOS=1 legt Fotos in docs/vorschau/1.0.32/ ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung, WWW } from './bibliothek-umgebung.mjs';
import { SCAN_FOTO, SCAN_EINZUG } from './scan-foto.mjs';

const ORT = join(root, 'docs/vorschau/1.0.32'), MASSE = [[360, 740], [1000, 700], [2000, 1125]];
const foto = async (page, name) => { if (!process.env.FOTOS) return; await mkdir(ORT, { recursive: true }); await page.screenshot({ path: join(ORT, name + '.png') }); };
const G = id => `#wppWzLeiste [data-gruppe="${id}"]`, U = '#wppUnter.gast ';
async function start(u, [breite, hoehe], o = {}) {
  const r = await u.seite({ breite, hoehe, locale: 'de-DE', ...o }); await r.page.evaluate(SCAN_FOTO); await r.page.evaluate(SCAN_EINZUG);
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
    assert.match(p.text[0].replace(/\s+/g, ' '), /Rechnung Nr\. 4711/);   // Wort für Wort gesetzt (Kern 1.2.27): dazwischen stehen eigene Leerzeichen
    assert.match(p.text[0], /überweisen/); assert.equal(p.erzeuger, 'Workfloh PDF · Scannen', 'Kennzeichen für BookLedgerPro');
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

  await t.test('K Serie von selbst gerade: 0°, ±1,5°, ±3°, Spalten, Zeichnung, leer; Vorschau und PDF gleich, Textebene passt; unsichere Seiten anspringen', async () => {
    const { page, fehler } = await start(u, MASSE[0]);
    const L = [[0, 'text'], [1.5, 'text'], [-1.5, 'text'], [3, 'text'], [-3, 'text'], [0.8, 'spalten'], [-2.2, 'spalten'], [2, 'zeichnung'], [0, 'leer'], [7, 'text']];
    await page.evaluate(async L => { const l = []; for (let i = 0; i < L.length; i++) l.push(await scanEinzug({ grad: L[i][0], art: L[i][1], nr: i + 1 })); await WFP.Scanner.hinzu(l); }, L); await page.waitForTimeout(400);
    const r = await page.evaluate(() => WFP.Scanner.zustand().seiten.map(s => { const c = WFP.Scanner.seiteRechnen(s, 150, true).canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height), SP = WFPSeitePutzen; const ecke = Math.min(...[[2, 2], [c.width - 3, 2], [2, c.height - 3], [c.width - 3, c.height - 3]].map(([x, y]) => d.data[(y * c.width + x) * 4])); return { grad: WPPScanAnsicht.winkelVon(s), stand: s.wppAuto.stand, ms: s.wppAuto.ms, rest: SP.winkelSchaetzen(SP.hintergrund(SP.grauAus(d, true))), ecke, unsicher: WPPScanAnsicht.unsicher(s), ganz: s.ecken[0].join() === '0,0' }; }));
    L.forEach(([grad, art], i) => { const x = r[i], n = `Seite ${i + 1} (${grad}°, ${art})`; assert.ok(x.ganz, n + ': das Blatt füllt das Bild'); assert.ok(x.ecke > 235, n + ': Rand mit Papierton ' + x.ecke);
      if (art === 'zeichnung' || art === 'leer' || grad === 7) assert.equal(x.grad, 0, n + ' nicht gedreht'); else { assert.ok(Math.abs(x.grad - grad) <= 0.2, n + ' gemessen ' + x.grad); assert.ok(Math.abs(x.rest) <= 0.2, n + ' Restwinkel ' + x.rest); } assert.equal(x.unsicher, grad === 7, n + ' unsicher: ' + x.stand); });
    if (process.env.FOTOS) console.log('# ms je Seite ' + r.map(x => x.ms).join(' '));
    await page.evaluate(() => { WFP.Scanner.zustand().ansicht = 'ergebnis'; WFP.Scanner.zeichne(); }); await page.waitForTimeout(400); assert.match(await page.textContent('[data-scan-befund]'), /Schräg/); await page.evaluate(() => { const z = WFP.Scanner.zustand(); z.akt = 3; z.ansicht = 'ergebnis'; WFP.Scanner.zeichne(); }); await page.waitForTimeout(400); await foto(page, 'scan-gerade-360');
    assert.match(await page.textContent('[data-scan-unsicher]'), /1/); await page.click('[data-scan-unsicher]'); await page.waitForTimeout(400); assert.equal(await page.evaluate(() => WFP.Scanner.zustand().akt), 9, 'springt zur unsicheren Seite'); await foto(page, 'scan-gerade-unsicher-360');
    await page.click('[data-scan-passt]'); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => WFP.Scanner.zustand().seiten.filter(WPPScanAnsicht.unsicher).length), 0, '„Passt“ nimmt den Hinweis weg'); assert.equal(await page.isHidden('[data-scan-unsicher]'), true);
    // Textebene: die Zeilen im PDF laufen waagerecht und liegen auf der Schrift
    const p = await page.evaluate(async () => { const z = WFP.Scanner.zustand(); z.seiten = [z.seiten[3]]; z.akt = 0; z.durchsuchbar = true; const b = await WPPScanAnsicht.pdfBauen(() => {}), d = await pdfjsLib.getDocument({ data: b.slice(0) }).promise, s = await d.getPage(1), v = s.getViewport({ scale: 1 }), t = (await s.getTextContent()).items.filter(x => x.str.trim().length > 2).map(x => ({ w: Math.atan2(x.transform[1], x.transform[0]) * 180 / Math.PI, y: v.height - x.transform[5], x: x.transform[4], b: x.width, s: x.str })); return { t, grad: WPPScanAnsicht.letzte.seiten[0].grad }; });
    assert.ok(Math.abs(p.grad - 3) < 0.2); assert.ok(p.t.length >= 30 && p.t.every(x => Math.abs(x.w) < 0.35), 'Textebene waagerecht ' + JSON.stringify(p.t.map(x => x.w.toFixed(2)))); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('L „Gerade ziehen“: Haken, Feinregler mit Hilfsraster nur beim Ziehen, für alle; Raster an den Ecken; Foto mit Tisch bleibt an seinen Ecken', async () => {
    const { page, fehler } = await start(u, MASSE[1]); await page.evaluate(async () => { await WFP.Scanner.hinzu([await scanEinzug({ grad: 2 }), await scanEinzug({ grad: -1, nr: 2 })]); }); await page.evaluate(() => { const z = WFP.Scanner.zustand(); z.akt = 0; z.ansicht = 'ergebnis'; WFP.Scanner.zeichne(); }); await page.waitForTimeout(400);
    const w = i => page.evaluate(i => WPPScanAnsicht.winkelVon(WFP.Scanner.zustand().seiten[i]), i), R = U + '[data-scan-winkel]', bild = () => page.evaluate(() => document.querySelector('.scan-buehne img[data-ergebnis]').src.length + document.querySelector('.scan-buehne img[data-ergebnis]').src.slice(2000, 2400));
    await auf(page, 'seite'); assert.equal(await page.isChecked(U + '[data-scan-gerade]'), true, 'ab Werk an'); assert.ok(Math.abs(+await page.inputValue(R) + 2) < 0.21, 'Regler zeigt die Korrektur'); const vorher = await bild();
    await page.evaluate(r => { const i = document.querySelector(r); i.value = '-3'; i.dispatchEvent(new Event('input')); }, R); assert.ok(await page.$('.wpp-sa-raster'), 'Raster beim Ziehen'); assert.match(await page.evaluate(() => document.querySelector('.scan-buehne img[data-ergebnis]').style.transform), /rotate\(-(0\.9|1)/); await foto(page, 'scan-raster-winkel'); assert.ok(Math.abs(await w(0) - 2) < 0.2, 'beim Ziehen wird noch nichts gerechnet');
    await page.evaluate(r => document.querySelector(r).dispatchEvent(new Event('change')), R); await page.waitForTimeout(500); assert.equal(await w(0), 3); assert.equal(await page.$('.wpp-sa-raster'), null, 'Raster weg nach dem Loslassen'); assert.notEqual(await bild(), vorher, 'Vorschau neu gerechnet'); assert.ok(Math.abs(await w(1) + 1) < 0.2, 'andere Seite unberührt');
    await page.click(U + '[data-scan="alle"]'); await page.waitForTimeout(500); assert.equal(await w(1), 3, 'für alle'); await page.uncheck(U + '[data-scan-gerade]'); await page.waitForTimeout(400); assert.equal(await w(0), 0, 'Haken aus'); assert.equal(await page.isDisabled(R), true); await page.check(U + '[data-scan-gerade]'); await page.waitForTimeout(400); assert.ok(Math.abs(await w(0) - 2) < 0.2, 'wieder von selbst');
    await hinzu(page, { kante: 2400, name: 'tisch.jpg' }); await page.evaluate(() => WPPDokument.unterZu()); assert.equal(await page.evaluate(() => WFP.Scanner.zustand().seiten[2].ecken[0][0] > 20), true, 'Tisch bleibt draußen'); assert.ok(await page.evaluate(() => { const s = WFP.Scanner.zustand().seiten[2]; s.wppGerade = { grad: 3 }; const c = WFP.Scanner.seiteRechnen(s, 100, true).canvas, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; s.wppGerade = undefined; return Math.min(...[[1, 1], [c.width - 2, c.height - 2], [c.width - 2, 1], [1, c.height - 2]].map(([x, y]) => d[(y * c.width + x) * 4])); }) > 220, 'gedreht: Ecken aus Papierton, kein Tisch');
    const g = await kasten(page, '.scan-griff[data-ecke="0"]'), mx = (g.l + g.r) / 2, my = (g.o + g.u) / 2; await page.mouse.move(mx, my); await page.mouse.down(); await page.mouse.move(mx + 12, my + 8, { steps: 3 }); assert.ok(await page.$('.wpp-sa-linien'), 'Hilfsraster beim Ziehen der Ecke'); await foto(page, 'scan-raster-ecken'); await page.mouse.up(); assert.equal(await page.$('.wpp-sa-linien'), null, 'danach weg'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('M Speicher: Streifen rechnen Punkt für Punkt gleich; nur die gezeigte Seite hält eine große Vorschau; viele große Fotos → gröber und gesagt', async () => {
    const { page, fehler } = await start(u, MASSE[1]); const gleich = await page.evaluate(() => { const o = []; for (const [b, h] of [[1400, 2000], [900, 1290]]) for (const m of ['farbe', 'grau', 'original']) { const mk = () => { const d = new Uint8ClampedArray(b * h * 4); let r = 5; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = 120 + r % 130; } return { data: d, width: b, height: h }; }, op = { schaerfe: 60, hell: 5, kontrast: 10 }, x = mk(), y = mk(), alt = window.__scanAlt; WFP.ScanBild.filtern(x, m, op); window.__scanAlt = { ohneStreifen: true }; WFP.ScanBild.filtern(y, m, op); window.__scanAlt = alt; o.push(x.data.every((v, i) => v === y.data[i])); } return o; }); assert.deepEqual(gleich, [true, true, true, true, true, true]);
    await hinzu(page, { kante: 4032, name: 'a.jpg' }, { kante: 4032, name: 'b.jpg', nr: 2 }, { kante: 2400, name: 'c.jpg', nr: 3 }); await page.waitForTimeout(400); const v = await page.evaluate(() => WFP.Scanner.zustand().seiten.map(s => s._v ? s._v.height : 0)); assert.ok(v[0] <= 200 && v[1] <= 200, 'Vorschaubilder klein: ' + v);
    await page.evaluate(() => { const z = WFP.Scanner.zustand(); z.akt = 0; z.ansicht = 'ergebnis'; WFP.Scanner.zeichne(); }); await page.waitForTimeout(500); assert.ok(await page.evaluate(() => document.querySelector('.scan-buehne img[data-ergebnis]').naturalHeight) > 900, 'gezeigte Seite wieder scharf');
    await page.evaluate(() => { const z = WFP.Scanner.zustand(); z.durchsuchbar = false; Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => 8 }); }); await page.evaluate(() => WPPScanAnsicht.pdfBauen(() => {})); let l = await page.evaluate(() => WPPScanAnsicht.letzte.seiten); assert.deepEqual(l.slice(0, 2).map(x => [x.dpi, x.knapp]), [[300, false], [300, false]]);
    await page.evaluate(() => Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => 2 })); await page.evaluate(() => WPPScanAnsicht.ausgeben('laden')); l = await page.evaluate(() => WPPScanAnsicht.letzte.seiten); assert.ok(l[0].knapp && l[0].dpi >= 150 && l[0].dpi < 300, 'gröber: ' + l[0].dpi); assert.match(await page.textContent('#toast'), /Speicher reicht.*dpi/, 'und gesagt'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('N Fenster ändert sich: die Tafel steht schon im ersten Bild danach neben der Seitenleiste, nie auf ihren Knöpfen – auch wenn das Gerät gerade rechnet', async () => {
    const { page, fehler } = await start(u, [1280, 800]); await hinzu(page, {}); await passt(page); await auf(page, 'seite'); await page.click(U + '[data-scan="folge"]'); await page.waitForTimeout(300);
    const auf_ = () => page.evaluate(() => { const r = e => e.getBoundingClientRect(), p = r(document.getElementById('wppUnter')); return { n: [...document.querySelectorAll('.scan-leiste button')].filter(e => e.getClientRects().length).length, auf: [...document.querySelectorAll('.scan-leiste button')].filter(e => { const q = r(e); return q.width && q.right > p.left + 1 && q.left < p.right - 1 && q.bottom > p.top + 1 && q.top < p.bottom - 1; }).length }; });
    await page.evaluate(() => { window.__erst = []; addEventListener('resize', () => requestAnimationFrame(() => { const r = e => e.getBoundingClientRect(), p = r(document.getElementById('wppUnter')); const n = [...document.querySelectorAll('.scan-leiste button')].filter(e => { const q = r(e); return q.width && q.right > p.left + 1 && q.left < p.right - 1 && q.bottom > p.top + 1 && q.top < p.bottom - 1; }).length; if (n) window.__erst.push(innerWidth + '×' + innerHeight + ': ' + n + ' Knöpfe verdeckt'); })); });
    for (const [width, height] of [[740, 975], [840, 1100], [975, 1280], [840, 1100], [673, 841], [600, 960], [360, 740], [840, 1100]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(600); const m = await auf_(); assert.ok(m.n >= 5, 'Seitenleiste zu sehen'); assert.equal(m.auf, 0, width + '×' + height + ' in Ruhe'); if (width === 840) await foto(page, 'scan-seite-840'); }
    assert.deepEqual(await page.evaluate(() => window.__erst), [], 'gleich nach dem Ändern'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('O Dokument unter dem Scanner wird nicht mitgezeichnet; Rollstelle, offenes Feld und Ausgabe bleiben', async () => {
    const { page, fehler } = await start(u, [1280, 800], { auf: false }), c = await page.context().newCDPSession(page); let ebenen = []; c.on('LayerTree.layerTreeDidChange', e => { if (e.layers) ebenen = e.layers; }); await c.send('LayerTree.enable');
    const flaeche = () => ebenen.filter(l => l.drawsContent).reduce((s, l) => s + l.width * l.height, 0) / 1280 / 800;
    await page.evaluate(async () => { localStorage.setItem('wpp_ocr_v1', 'aus'); const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
      for (let i = 0; i < 8; i++) { const p = pdf.addPage([595, 842]); p.drawText('Erfundene Seite ' + (i + 1), { x: 60, y: 760, size: 18, font: f }); pdf.getForm().createTextField('Name' + i).addToPage(p, { x: 60, y: 400, width: 240, height: 28 }); }
      await __wfpdf.importDateien([new File([await pdf.save()], 'Unterlage.pdf', { type: 'application/pdf' })], null, {}); });
    await page.waitForFunction(() => document.querySelectorAll('#seiten>.seite').length === 8); const feld = '#seiten input[title="Name4"]';
    await page.locator(feld).scrollIntoViewIfNeeded(); await page.click(feld); await page.keyboard.type('Muster'); await page.evaluate(s => document.querySelector(s).setSelectionRange(2, 4), feld); await page.waitForTimeout(1500);
    const lage = () => page.evaluate(s => { const e = document.querySelector(s); return { rolle: document.getElementById('edFlaeche').scrollTop, da: document.activeElement === e, wo: [e.selectionStart, e.selectionEnd], wert: e.value, sicht: getComputedStyle(document.getElementById('sc-ed')).visibility }; }, feld);
    const aus = () => page.evaluate(async () => { const d = __wfpdf.S.doc, r = await WFP.Export.exportieren(d, __wfpdf.S.bytes, 'ausfuellbar', {}), p = await PDFLib.PDFDocument.load(r.bytes); return [p.getPageCount(), p.getForm().getTextField('Name4').getText()]; });
    const vorher = await lage(), viel = flaeche(); assert.ok(vorher.rolle > 1000 && vorher.da, 'Lage der Probe'); assert.ok(viel > 6, 'ohne Scanner viele große Ebenen: ' + viel.toFixed(1));
    await page.evaluate(() => { __wfpdf.dlg.scanStarten('neu'); }); await page.waitForSelector('.scan.wpp-scan'); await hinzu(page, {}); await page.waitForTimeout(1200);
    assert.equal((await lage()).sicht, 'hidden', 'Dokument unter dem Scanner unsichtbar'); assert.ok(flaeche() < 6, 'gezeichnet wird nur der Scanner: ' + flaeche().toFixed(1) + ' statt ' + viel.toFixed(1) + ' Bildschirme');
    assert.deepEqual(await aus(), [8, 'Muster'], 'Ausgabe liest alle Seiten, auch unter dem Scanner');
    await page.evaluate(() => { WFP.Scanner.zustand().el.hidden = true; }); assert.equal((await lage()).sicht, 'visible', 'ist der Scanner beim Fertigstellen weg, steht das Dokument da'); await page.evaluate(() => { WFP.Scanner.zustand().el.hidden = false; });
    await page.evaluate(() => WFP.Scanner.schliessen()); await page.waitForTimeout(400); assert.deepEqual(await lage(), vorher, 'Rollstelle, Feld, Auswahl und Inhalt wie vorher');
    await page.keyboard.type('X'); assert.equal((await lage()).wert, 'MuXer', 'weiterschreiben an derselben Stelle'); assert.deepEqual(fehler, []); await page.close();
  });
});
