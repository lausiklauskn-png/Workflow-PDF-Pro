// Video-Handbuch in der App (native/native-video-handbuch.js): eine kleine Kamera oben, zur Ansicht passende Kapitel, Hilfe und Kachel „Video“ ohne das alte
// Erklärvideo, kein Netz vor dem Tipp. Die Videoseite ist gestellt. Nur erfundene Dokumente. FOTOS=<Ordner> legt Bilder ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { umgebung, WWW, inDerSeite } from './bibliothek-umgebung.mjs';
import { root } from './prepare-web.mjs';

const KAPITEL = ['titel', 'ueberblick', 'bibliothek', 'scannen', 'lesen', 'pruefen', 'markieren', 'text-aendern', 'ausfuellen', 'seiten', 'stapel-pruefen', 'uebersetzen', 'copilot', 'tresor', 'noch-mehr', 'schluss'];
const LISTE = { videos: [{ id: 'workflow-pdf-pro-erklaervideo', groesse: 20e6, dauer: 160, teile: [{ groesse: 8e6 }, { groesse: 12e6 }], kapitel: KAPITEL.map((id, i) => ({ id, t: i * 10, titel: 'Kapitel ' + id })) }] };
const K = '#wppVideoKamera', foto = async (page, n) => { if (process.env.FOTOS) await page.screenshot({ path: join(process.env.FOTOS, 'video-' + n + '.png') }); };
test('Video-Handbuch in der App', async t => {
  const u = await umgebung(t);
  const start = async (breite, hoehe, o = {}) => { const r = await u.seite({ breite, hoehe, locale: 'de-DE', ...o }), anfragen = [];
    await r.page.route(/^https:\/\/lausiklauskn-png\.github\.io\//, q => { const a = q.request().url(); anfragen.push(a); return a.endsWith('/videos.json') ? q.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify(LISTE) }) : q.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><body style="margin:0;background:#0a1016;color:#fff;font:16px sans-serif;display:grid;place-items:center;height:100vh">Abspieler (gestellt)<script>parent.postMessage({quelle:"fp-video",art:"bereit"},"*")</script>' }); });
    await r.page.waitForSelector(K); return { ...r, anfragen }; };
  /** Kapitel, bei dem das kleine Fenster beginnt; nie nur ein Abschnitt */
  const kapitel = async page => { await page.waitForSelector('.fpv-fenster iframe'); const u = new URL(await page.getAttribute('.fpv-fenster iframe', 'src')); assert.ok(!u.searchParams.has('abschnitt')); return u.searchParams.get('kapitel'); };
  const waehlen = async page => { const k = await page.evaluate(() => WPPVideoHandbuch.ansicht()); await page.click(K); assert.equal(await kapitel(page), k[0]); await page.click('[data-fpv-zu]'); return k; };

  await t.test('A Bündel: Baustein, Anschluss und Aussehen sind da, vor app.js; Windows und Android lassen genau diese eine Seite in den Rahmen', async () => {
    const html = await readFile(join(WWW, 'index.html'), 'utf8'), b = html.indexOf('native/pro-video-handbuch.js'), a = html.indexOf('native/native-video-handbuch.js'); assert.ok(b > 0 && a > b && html.search(/assets\/app\.js\?v=/) > a); assert.match(html, /pro-video-handbuch\.css\?v=/);
    const csp = JSON.parse(await readFile(join(root, 'windows/src-tauri/tauri.conf.json'), 'utf8')).app.security.csp; assert.equal(csp['frame-src'], "'self' blob: https://lausiklauskn-png.github.io");
    const java = await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/MainActivity.java'), 'utf8'); assert.match(java, /VideoRahmen\.erlaubt\(.*isForMainFrame\(\)\)\) return false;/);
    const js = await readFile(join(WWW, 'native/native-video-handbuch.js'), 'utf8') + (await readFile(join(WWW, 'native/native-einstellungen.js'), 'utf8')).match(/WPPVideoHandbuch\?\.knopf\(.*/)[0], fest = [...js.matchAll(/'([a-z]+(?:-[a-z]+)*)'/g)].map(m => m[1]).filter(x => KAPITEL.includes(x)); for (const k of KAPITEL.slice(1, -1)) assert.ok(fest.includes(k), 'Kapitel ' + k + ' ist irgendwo angeschlossen');
  });
  for (const [b, h] of [[280, 653], [360, 740], [1280, 800]]) await t.test(`B Bibliothek ${b}×${h}: eine Kamera neben der Version, nichts verdeckt, kein Netz vor dem Tipp; Kapitel; Android-Zurück schließt`, async () => {
    const { page, fehler, anfragen } = await start(b, h); await page.waitForTimeout(400); assert.deepEqual(anfragen, []);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('[data-fpv-kamera]')].filter(e => e.getClientRects().length).length), 1, 'genau eine Kamera');
    const l = await page.evaluate(k => { const e = document.querySelector(k).getBoundingClientRect(), v = document.querySelector('#wppLeiste').getBoundingClientRect(), x = document.elementFromPoint(e.left + e.width / 2, e.top + e.height / 2); return { b: e.width, h: e.height, frei: e.right <= v.left + 1, obenauf: !!x.closest(k), kopf: document.querySelector('header.kopf').offsetHeight, quer: document.documentElement.scrollWidth > innerWidth }; }, K); assert.ok(l.b >= 24 && l.h >= 24 && l.frei && l.obenauf && !l.quer, JSON.stringify(l)); assert.ok(l.kopf <= (b < 600 ? 58 : 66), 'Kopf nicht höher: ' + l.kopf);
    await foto(page, 'kopf-' + b); await page.click(K); assert.equal(await kapitel(page), 'bibliothek'); await page.waitForFunction(() => document.querySelector('.fpv-rahmen')?.dataset.bereit === ''); await foto(page, 'laeuft-' + b); assert.equal(anfragen.length, 2); assert.match(anfragen[1], /kapitel=bibliothek&rahmen=1/);
    assert.ok(await page.evaluate(() => { const r = document.querySelector('.fpv-fenster').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), 'Fenster ganz im Bild');
    assert.equal(await page.evaluate(() => WFPNativeNavigation.back()), true); assert.equal(await page.$('.fpv-fenster'), null, 'Zurück schließt das Fenster'); assert.deepEqual(fehler, []); await page.close();
  });
  await t.test('B2 Demo-Modus: die Seite lädt fertig, Kamera hinter der Version, DEMO ganz hinten', async () => {
    const c = await u.browser.newContext({ viewport: { width: 360, height: 740 }, locale: 'de-DE' }), page = await c.newPage(); await page.addInitScript(() => { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('WPP-Demo-v1:wpp_demo_bestand_v1', '1'); });
    await page.goto(u.url, { timeout: 20000 }); await page.waitForSelector('#wppDemoMarke'); await page.waitForSelector(K); await page.waitForTimeout(300);
    const r = await page.evaluate(async k => { const z = document.querySelector('#wppMarkeZeile'), namen = () => [...z.children].map(e => e.id); let n = 0; const b = new MutationObserver(l => { n += l.length; }); b.observe(z, { childList: true }); z.append(document.createElement('i')); z.lastElementChild.remove(); await new Promise(f => setTimeout(f, 400)); b.disconnect(); return { namen: namen(), n, da: document.querySelector(k).getClientRects().length }; }, K);
    assert.deepEqual(r.namen.slice(-2), ['wppVideoKamera', 'wppDemoMarke'], 'Reihenfolge ' + r.namen); assert.ok(r.n < 12 && r.da, 'die Zeile kommt zur Ruhe ' + JSON.stringify(r)); await c.close();
  });
  await t.test('C Dokument: das Kapitel folgt dem Werkzeug; Copilot offen → sein Kapitel zuerst', async () => {
    const { page, fehler } = await start(1280, 800);
    await inDerSeite(page, async () => { const d = await PDFLib.PDFDocument.create(); d.addPage([595, 842]); const [x] = await __wfpdf.importDateien([new File([await d.save()], 'Muster.pdf', { type: 'application/pdf' })], null, { still: true }); await __wfpdf.oeffneDok(x.id); }); await page.waitForSelector('#sc-ed.on .seite canvas');
    assert.deepEqual(await waehlen(page), ['lesen', 'markieren', 'text-aendern', 'ausfuellen', 'seiten', 'pruefen', 'uebersetzen']);
    for (const [g, k] of [['ausfuellen', 'ausfuellen'], ['markieren', 'markieren']]) { await page.click(`#wppWzLeiste [data-gruppe="${g}"]`); await page.waitForTimeout(200); assert.deepEqual(await waehlen(page), [k], g); }
    await page.click('#wppWzLeiste [data-gruppe="seiten"]'); await page.waitForSelector('#wppSeiten'); assert.deepEqual(await page.evaluate(() => WPPVideoHandbuch.ansicht()), ['seiten']); await page.evaluate(() => WPPDokument.unterZu()); await page.keyboard.press('Escape');
    await inDerSeite(page, () => WPPCopilot.auf({})); assert.equal((await page.evaluate(() => WPPVideoHandbuch.ansicht()))[0], 'copilot'); assert.deepEqual(fehler, []); await page.close();
  });
  await t.test('D Scanner, „Stapel prüfen“ und Einstellungen tragen ihre eigene Kamera', async () => {
    const { page, fehler } = await start(360, 740); const offen = s => page.$$eval(s + ' [data-fpv-kamera]', l => l.filter(e => !e.hidden && e.getClientRects().length && e.contains(document.elementFromPoint(e.getBoundingClientRect().left + 12, e.getBoundingClientRect().top + 12))).length);
    const pruefe = async (ort, k) => { assert.equal(await offen(ort), 1, ort); await page.click(ort + ' [data-fpv-kamera]'); assert.equal(await kapitel(page), k); await foto(page, k); await page.click('[data-fpv-zu]'); };
    await page.evaluate(() => __wfpdf.dlg.scanStarten('neu')); await page.waitForSelector('.scan.wpp-scan [data-fpv-kamera]'); await pruefe('.scan', 'scannen'); await page.evaluate(() => WFP.Scanner.schliessen());
    await page.evaluate(() => document.querySelector('[data-stapel-start]').click()); await page.waitForSelector('.wpp-stapel [data-fpv-kamera]'); await pruefe('.wpp-stapel', 'stapel-pruefen'); await page.click('[data-stapel-zu]');
    await page.evaluate(() => __wfpdf.dlg.einstellungen()); await page.waitForSelector('.wpp-es-kopf'); await page.evaluate(() => WPPEinstellungen.oeffnen('sicherung')); await pruefe('.wpp-es-kopf', 'tresor'); await page.evaluate(() => WPPEinstellungen.oeffnen('texterk')); await page.waitForTimeout(100); assert.equal(await offen('.wpp-es-kopf'), 0, 'zur Texterkennung gibt es hier kein Kapitel'); assert.deepEqual(fehler, []); await page.close();
  });
  await t.test('E Hilfe und Kachel „Video“: Kapitelliste statt Erklärvideo, kein Netz ohne Tipp', async () => {
    const { page, fehler, anfragen } = await start(360, 740); await page.evaluate(() => document.getElementById('btnHilfe').click()); await page.waitForSelector('#modals [data-fpv-abschnitt]');
    const d = await page.evaluate(() => { const d = document.querySelector('#modals .dlg'); return { alt: !!d.querySelector('[data-video], [data-webseite]'), text: d.innerText, rest: !!d.querySelector('[data-hb]') && !!d.querySelector('[data-test-pdf]') }; }); assert.equal(d.alt, false); assert.ok(!/Erklärvideo/.test(d.text), 'kein Erklärvideo mehr'); assert.match(d.text, /Video-Handbuch/); assert.ok(d.rest, 'der Rest der Hilfe bleibt'); assert.deepEqual(anfragen, []); await foto(page, 'hilfe');
    await page.click('[data-fpv-zeigen]'); await page.waitForSelector('#modals .fpv-zeile'); assert.equal(await page.locator('#modals .fpv-zeile').count(), KAPITEL.length - 2 + 1); await foto(page, 'hilfe-liste'); await page.click('#modals .fpv-zeile >> nth=2'); await page.waitForSelector('.fpv-fenster iframe'); assert.equal(await page.$('#modals .dlg'), null, 'Hilfe ist zu'); assert.match(await page.getAttribute('.fpv-fenster iframe', 'src'), /kapitel=scannen/); await page.click('[data-fpv-zu]');
    await page.click('#wppMehr'); await page.click('#wppFeld [data-wpp-k="video"]'); assert.equal(await kapitel(page), null, 'Kachel: das ganze Video von vorn'); assert.ok(!anfragen.some(a => /Workfloh-PDF-Page/.test(a))); assert.deepEqual(fehler, []); await page.close();
  });
});
