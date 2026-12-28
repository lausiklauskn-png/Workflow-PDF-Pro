// Neue Bibliotheksansicht (Klaus' freigegebener Entwurf 21.12.2026, Stufen 1–4): native/native-bibliothek.js + .css.
// Kopfleiste mit Kacheln, Feld „Lange drücken und nach oben ziehen“ (ziehen, zurücksetzen, gemerkt), Handy höchstens drei Kacheln,
// „Sortieren ▾“ mit Richtungspfeil, Angebot „Auch nach Bedeutung suchen?“ einmal und still danach, Quellen-Chip und „Suchen auch in“,
// Startlage der PDFs < 25 % der Höhe bei 2000×1125 und 1280×800, 360 px ohne Querrollen. Nur erfundene Testdaten.
// WWW=<Ordner> prüft ein anderes Bündel (die Gegenprobe tools/native/gegenprobe-bibliothek-neu.mjs legt sabotierte Kopien an).
// FOTOS=1 legt die Fotos in docs/vorschau/1.0.30/ ab (deviceScaleFactor 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { modellStellen } from './suche-umgebung.mjs';
import { umgebung, dokumenteEinlesen, NAMEN, WWW, VERSION } from './bibliothek-umgebung.mjs';
const abschnitt=(page,k)=>page.waitForFunction(k=>window.WPPEinstellungen?.oeffnen(k)&&!document.getElementById('wppEsRumpf-'+k).hidden,k);   // Einstellungen neu (WPP-B5): erst den Abschnitt aufklappen

const FOTO_ORT = join(root, 'docs/vorschau/1.0.30');
async function foto(page, name) { if (!process.env.FOTOS) return; await mkdir(FOTO_ORT, { recursive: true }); await page.screenshot({ path: join(FOTO_ORT, name + '.png') }); }
const sichtbar = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);
const leisteIds = page => page.evaluate(() => [...document.querySelectorAll('#wppLeiste > [data-wpp-k]')].filter(k => !k.hidden).map(k => k.dataset.wppK));
const feldIds = page => page.evaluate(() => [...document.querySelectorAll('#wppFeld [data-wpp-k]')].map(k => k.dataset.wppK));
async function feldAuf(page) { if (!(await page.evaluate(() => WPPBibliothek.offen()))) await page.click('#wppMehr'); await page.waitForSelector('#wppFeld:not([hidden])'); }
/* Lange drücken (0,6 s), dann in Schritten ziehen – wie ein Finger. */
async function ziehen(page, von, nach, { lang = true } = {}) {
  await page.waitForSelector('#wppLeiste [data-wpp-k="stapel"]'); await page.waitForTimeout(200);   // Kacheln, die später kommen, sind da
  // Kurz nach dem Start zeichnet sich die Leiste noch einmal neu: wer genau dann misst, hält ein ersetztes Element (null, gemessen 25 von 432 unter Last) – neu messen
  const lage = async sel => { for (let i = 0; i < 20; i++) { const r = await page.locator(sel).first().boundingBox(); if (r) return r; await page.waitForTimeout(50); } assert.fail('nicht zu sehen: ' + sel); };
  const a = await lage(von), b = typeof nach === 'string' ? await lage(nach) : nach;
  const x1 = a.x + a.width / 2, y1 = a.y + a.height / 2, x2 = b.x + (b.width ?? 0) * (b.dx ?? 0.5), y2 = b.y + (b.height ?? 0) / 2;
  await page.mouse.move(x1, y1); await page.mouse.down(); if (lang) await page.waitForTimeout(600);
  for (let i = 1; i <= 12; i++) { await page.mouse.move(x1 + (x2 - x1) * i / 12, y1 + (y2 - y1) * i / 12); await page.waitForTimeout(16); }
  await page.mouse.up(); await page.waitForTimeout(250);
}
const startLage = page => page.evaluate(() => { const g = document.querySelector('#dokGitter .dok'); return g ? g.getBoundingClientRect().top / innerHeight : 1; });

test('A Bündel: Modul und Stil nach dem Kopf, vor app.js; Kern unberührt', async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const kopf = html.indexOf('native/native-kopf.js'), bib = html.indexOf('native/native-bibliothek.js'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(kopf > 0 && bib > kopf && app > bib, 'Reihenfolge: native-kopf.js, native-bibliothek.js, app.js');
  assert.match(html, /native\/native-bibliothek\.css\?v=/);
  assert.match(await readFile(join(WWW, 'native/native-ocr.js'), 'utf8'), /wppOcrPlatz/, 'OCR-Knopf kennt seinen Platz in der Leiste');
  const kern = await readFile(join(root, 'upstream/workflow-pdf/assets/app.js'), 'utf8');
  assert.match(kern, /const SORTIERUNG = \{ name:/, 'Sortierung des Kerns wird benutzt');
  assert.match(kern, /bedeutungDialog, sicherungDialog, sicherungErinnerung/, 'der Kern stellt die benutzten Dialoge bereit');
});

test('Kopf, Feld, Ziehen, Handy, Sortieren, Bedeutung, Quellen, Startlage', async t => {
  const u = await umgebung(t);
  // TEIL=CE fährt nur die Teile C und E (Gegenprobe); ohne TEIL alle.
  const teil = process.env.TEIL || '', sub = t.test.bind(t);
  t = { test: (name, fn) => sub(name, { skip: !!teil && !teil.includes(name[0]) }, fn) };

  await t.test('B Kopf 1280×800: „Workflow Pro“, Version darunter, fünf Kacheln mit Wort, alte Kopfknöpfe weg, OCR unverändert', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await page.waitForSelector('#wppLeiste [data-wpp-k="stapel"]');
    const k = await page.evaluate(() => {
      const n = document.getElementById('wppMarkeName').getBoundingClientRect(), v = document.getElementById('wppKopfVersion'), vr = v.getBoundingClientRect(), kopf = document.querySelector('header.kopf').getBoundingClientRect();
      return { name: document.getElementById('wppMarkeName').textContent.replace(/\s+/g, ' ').trim(), version: v.textContent, unter: vr.top >= n.bottom - 2, kopfH: kopf.height,
        kacheln: [...document.querySelectorAll('#wppLeiste > [data-wpp-k]')].map(e => { const r = e.getBoundingClientRect(), w = e.querySelector('.wpp-k-wort, .wpp-ocr-wort'); return { id: e.dataset.wppK, h: r.height, b: r.width, drin: r.right <= innerWidth && r.bottom <= kopf.bottom, wort: w ? w.textContent : '', wortZuSehen: !!w && w.getBoundingClientRect().width > 0, zeichen: !!e.querySelector('svg') }; }) };
    });
    assert.equal(k.name, 'Workflow Pro'); assert.equal(k.version, 'Version ' + VERSION); assert.ok(k.unter, 'Version steht unter dem Namen');
    assert.deepEqual(k.kacheln.map(x => x.id), ['pdf', 'scan', 'foto', 'stapel', 'ocr']);
    assert.deepEqual(k.kacheln.map(x => x.wort), ['PDF/Bild', 'Scannen', 'Foto', 'Stapel', 'OCR']);
    for (const x of k.kacheln) { assert.ok(x.h >= 44, 'Kachel zu niedrig: ' + JSON.stringify(x)); assert.ok(x.drin && x.wortZuSehen && x.zeichen, 'Kachel unvollständig: ' + JSON.stringify(x)); }
    for (const sel of ['#btnEinst', '#btnHilfe', '#btnSprache', '#btnNeu', '#btnVideo', 'header.kopf .pro-schrift', '#lampen', '#siegel-platz', '[data-sbkim-mycel-platz]', '#flohKnopf', '#sc-bib .import-leiste', '#bildZeilen', '#wppUeberall [data-pro-ue-quellen]'])
      assert.equal(await sichtbar(page, sel), false, 'aus der Daueransicht verschwunden: ' + sel);
    // OCR: der Knopf aus native-ocr.js steht in der Kachel, Lampe grün = an; ein Tipp schaltet wie bisher
    assert.equal(await page.evaluate(() => !!document.querySelector('#wppLeiste [data-wpp-k="ocr"] #wppOcrKnopf .wpp-ocr-lampe')), true);
    assert.equal(await page.getAttribute('#wppOcrKnopf', 'aria-pressed'), 'true');
    await page.click('#wppOcrKnopf'); assert.equal(await page.evaluate(() => localStorage.getItem('wpp_ocr_v1')), 'aus'); assert.equal(await page.getAttribute('#wppOcrKnopf', 'aria-pressed'), 'false');
    await page.click('#wppOcrKnopf'); assert.equal(await page.evaluate(() => localStorage.getItem('wpp_ocr_v1')), 'an');
    // PDF/Bild öffnet die Dateiwahl des Kerns (#inDatei)
    const [wahl] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.click('#wppLeiste [data-wpp-k="pdf"]')]);
    assert.ok(wahl.isMultiple(), 'die Dateiwahl des Kerns (mehrere Dateien)');
    await foto(page, 'bibliothek-kopf-1280x800');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Feld: alle weiteren Funktionen, Tipps erreichen die Funktionen des Kerns, Ziehen hinein/heraus/ordnen, gemerkt, zurücksetzen', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await feldAuf(page);
    assert.equal(await page.textContent('#wppFeld .wpp-feld-titel'), 'Lange drücken und nach oben ziehen');
    const ids = await feldIds(page);
    for (const a of ['ordner', 'ueimport', 'pruefen', 'aktiv', 'ki', 'bilder', 'felder', 'ueb', 'drucken', 'tresor', 'sichern', 'sprache', 'schrift', 'hilfe', 'video', 'einst']) assert.ok(ids.includes(a), 'im Feld fehlt ' + a + ': ' + ids);
    for (const a of ['pdf', 'scan', 'foto', 'stapel', 'ocr']) assert.ok(!ids.includes(a), 'in der Leiste zu sehen, nicht doppelt im Feld: ' + a);
    assert.equal(await page.getAttribute('#wppFeld [data-wpp-k="ki"]', 'aria-disabled'), null, '„Mit KI ✦“ ist an den Copilot angeschlossen (WPP-B4)');
    assert.equal(await page.locator('#wppLeisteZurueck').count(), 0, '„Leiste zurücksetzen“ erst nach eigener Änderung');
    const draussen = await page.evaluate(() => { const r = document.getElementById('wppFeld').getBoundingClientRect(); return { ok: r.right <= innerWidth && r.left >= 0 && r.bottom <= innerHeight, r: [r.left, r.top, r.right, r.bottom] }; });
    assert.ok(draussen.ok, 'Feld ganz im Bild: ' + JSON.stringify(draussen));
    await foto(page, 'bibliothek-feld-1280x800');
    // Bereiche im Feld: Aktivität (Lampen des Knotens), A··A (Schriftgröße)
    await page.click('#wppFeld [data-wpp-k="aktiv"]');
    assert.ok(await sichtbar(page, '#wppFeld #netzleiste #lampen'), 'Aktivität zeigt die Lampen im Feld');
    await page.click('#wppFeld [data-wpp-k="schrift"]');
    await page.waitForFunction(() => { const f = document.querySelector('#wppFeld .pro-schrift-feld'); return f && !f.hidden; });
    // Einstellungen, Hilfe, Sprache: die Fenster des Kerns
    await page.click('#wppFeld [data-wpp-k="einst"]'); await page.waitForSelector('#stSicherung', { state: 'attached' });
    assert.equal(await page.evaluate(() => WPPBibliothek.offen()), false, 'das Feld schließt beim Öffnen einer Funktion');
    await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelector('#modals [data-x], #modals .dlg-grund')?.click()); await page.waitForTimeout(300);
    await page.evaluate(() => { for (const g of document.querySelectorAll('#modals .dlg-grund')) g.remove(); });
    await feldAuf(page); await page.click('#wppFeld [data-wpp-k="hilfe"]'); await page.waitForFunction(() => /So geht/.test(document.getElementById('modals').textContent));
    await page.evaluate(() => { for (const g of document.querySelectorAll('#modals .dlg-grund')) g.remove(); });
    // Ziehen: „Ordner“ aus dem Feld auf „Stapel“ in der Leiste
    await feldAuf(page);
    await ziehen(page, '#wppFeld [data-wpp-k="ordner"]', '#wppLeiste [data-wpp-k="stapel"]');
    let r = await leisteIds(page); assert.ok(r.includes('ordner'), 'Ordner liegt in der Leiste: ' + r);
    assert.ok(Math.abs(r.indexOf('ordner') - r.indexOf('stapel')) === 1, 'neben Stapel: ' + r);
    assert.ok(!(await feldIds(page)).includes('ordner'), 'nicht mehr im Feld');
    assert.ok(await page.locator('#wppLeisteZurueck').isVisible(), 'nach eigener Änderung: „Leiste zurücksetzen“');
    // Ordnen in der Leiste: „PDF/Bild“ hinter „Scannen“ (antippen und schieben ordnet gleich)
    await ziehen(page, '#wppLeiste [data-wpp-k="pdf"]', { ...(await page.locator('#wppLeiste [data-wpp-k="scan"]').boundingBox()), dx: 0.85 }, { lang: false });
    r = await leisteIds(page); assert.ok(r.indexOf('pdf') > r.indexOf('scan'), 'PDF/Bild steht hinter Scannen: ' + r);
    // Heraus: „Foto“ aus der Leiste weit nach unten
    await ziehen(page, '#wppLeiste [data-wpp-k="foto"]', { x: 640, y: 600, width: 0, height: 0 });
    r = await leisteIds(page); assert.ok(!r.includes('foto'), 'Foto ist aus der Leiste: ' + r);
    await feldAuf(page); assert.ok((await feldIds(page)).includes('foto'), 'Foto wieder im Feld');
    const gemerkt = JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_leiste_v1')));
    // gemerkt je Gerät: nach dem Neuladen dieselbe Leiste
    await page.reload(); await page.waitForSelector('#wppLeiste [data-wpp-k]');
    await page.waitForFunction(() => document.querySelector('#wppLeiste [data-wpp-k="stapel"]'));
    assert.deepEqual(await leisteIds(page), gemerkt.reihe, 'nach dem Neuladen gleich');
    // zurücksetzen
    await feldAuf(page); await page.click('#wppLeisteZurueck');
    assert.deepEqual(await leisteIds(page), ['pdf', 'scan', 'foto', 'stapel', 'ocr']);
    assert.equal(await page.evaluate(() => localStorage.getItem('wpp_leiste_v1')), null);
    assert.equal(await page.locator('#wppLeisteZurueck').count(), 0);
    // Esc schließt
    await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => WPPBibliothek.offen()), false);
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D Handy 360×740: drei Kacheln 40 px ohne Wort (OCR dabei), die übrigen vorn im Feld, kein Querrollen', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740 });
    await page.waitForSelector('#wppLeiste [data-wpp-k="stapel"]', { state: 'attached' });
    await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
    const r = await leisteIds(page);
    assert.equal(r.length, 3, 'höchstens drei: ' + r); assert.ok(r.includes('ocr'), 'OCR bleibt zu sehen: ' + r);
    const k = await page.evaluate(() => [...document.querySelectorAll('#wppLeiste > [data-wpp-k]:not([hidden]), #wppMehr')].map(e => {
      const b = e.getBoundingClientRect(), w = e.querySelector('.wpp-k-wort, .wpp-ocr-wort'), mx = b.left + b.width / 2;
      const trifft = y => { const z = document.elementFromPoint(mx, y); return !!z && (z === e || e.contains(z)); };
      return { id: e.dataset.wppK || e.id, wort: w ? w.getBoundingClientRect().width : 0, rechts: b.right, tipp: trifft(b.top + 1) && trifft(b.bottom - 1), h: b.height, b: b.width };
    }));
    for (const x of k) { assert.equal(x.wort, 0, 'am Handy ohne Wort: ' + x.id); assert.ok(x.rechts <= 360, 'im Bild: ' + x.id); // Familienakte-Maße (WCAG 2.2, Mindestziel 24): Kachel 40 × 40 (Ausnahme Kachel), ganz antippbar, keine Fangzone darüber hinaus
      assert.ok(x.tipp && x.h >= 38 && x.h <= 42 && x.b <= 42, 'Kachel 40 px: ' + JSON.stringify(x)); }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, 'kein Querrollen');
    await foto(page, 'bibliothek-360x740');
    await feldAuf(page);
    const ueber = await page.evaluate(() => [...document.querySelectorAll('#wppFeld .wpp-feld-ueber [data-wpp-k]')].map(k => k.dataset.wppK));
    assert.deepEqual(ueber.sort(), ['pdf', 'scan', 'foto', 'stapel', 'ocr'].filter(a => !r.includes(a)).sort(), 'was nicht hineinpasst, steht vorn im Feld');
    const f = await page.evaluate(() => { const b = document.getElementById('wppFeld').getBoundingClientRect(); return { l: b.left, r: b.right, quer: document.documentElement.scrollWidth - innerWidth,
      abgeschnitten: [...document.querySelectorAll('#wppFeld .wpp-k-wort')].filter(w => w.scrollWidth > w.clientWidth + 1).map(w => w.textContent) }; });
    assert.ok(f.l >= 0 && f.r <= 360 && f.quer === 0, 'Feld im Bild: ' + JSON.stringify(f));
    assert.deepEqual(f.abgeschnitten, [], 'Wörter der Kacheln ganz zu sehen');
    await foto(page, 'bibliothek-feld-360x740');
    // Klapphandy außen, 280 px (Geräteprobe B6, 22.12.2026): Name und Version nicht unter den Kacheln, OCR und „˄“ bleiben
    await page.keyboard.press('Escape'); await page.setViewportSize({ width: 280, height: 653 }); await page.waitForTimeout(350);
    const kl = await page.evaluate(() => { const re = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, l = document.getElementById('wppLeiste').getBoundingClientRect();
      return { name: re(document.getElementById('wppMarkeName')).right, version: re(document.getElementById('wppKopfVersion')).right, leiste: l.left, mehr: document.getElementById('wppMehr').getBoundingClientRect().right, ids: [...document.querySelectorAll('#wppLeiste > [data-wpp-k]:not([hidden])')].map(e => e.dataset.wppK), quer: document.documentElement.scrollWidth - innerWidth }; });
    assert.ok(kl.name <= kl.leiste + 1 && kl.version <= kl.leiste + 1, '280 px: Name liegt unter der Kachel: ' + JSON.stringify(kl)); assert.ok(kl.mehr <= 280 && kl.quer === 0 && kl.ids.includes('ocr') && kl.ids.length >= 2, '280 px: ' + JSON.stringify(kl));
    await foto(page, 'bibliothek-280x653'); await page.setViewportSize({ width: 360, height: 740 }); await page.waitForTimeout(350);
    assert.equal((await leisteIds(page)).length, 3, 'zurück bei 360 px wieder drei Kacheln');
    // Foto aus dem Feld antippen: der Scanner des Kerns öffnet mit der Kamera
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('E Sortieren ▾: die Wahl des Kerns als Menü unter der Pille, Richtungspfeil dreht um und bleibt gemerkt', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 4)); await page.click('[data-sich-spaeter]').catch(() => {});
    const namen = () => page.evaluate(() => [...document.querySelectorAll('#dokGitter .dok')].map(d => d.querySelector('.dok-name, h3, .dok-titel, [data-name]')?.textContent?.trim() || d.dataset.id));
    await page.waitForSelector('#wppSort');
    const reihe = await page.evaluate(() => { const o = document.getElementById('wppOrdnerWahl').getBoundingClientRect(), s = document.getElementById('wppSort').getBoundingClientRect(); return { gleicheZeile: Math.abs((o.top + o.height / 2) - (s.top + s.height / 2)) < 8, rechts: s.left > o.left }; });
    assert.ok(reihe.gleicheZeile && reihe.rechts, 'Sortieren steht rechts in der Ordner-Zeile');
    assert.match(await page.textContent('#wppSort'), /Sortieren: Name/);
    await page.click('#wppSort');
    const box = await page.evaluate(() => { const b = document.getElementById('wppSortMenue'), c = document.querySelector('.wpp-sort').getBoundingClientRect(), r = b.getBoundingClientRect(); return { offen: !b.hidden, unter: r.top >= c.bottom - 1 && r.top - c.bottom < 16 && Math.abs(r.right - c.right) < 4, arten: b.querySelectorAll('[role=menuitemradio]').length, rechts: r.right <= innerWidth }; });
    assert.ok(box.offen && box.unter && box.rechts, 'Menü unter der Pille: ' + JSON.stringify(box)); assert.equal(box.arten, 6, 'die sechs Arten des Kerns');
    await foto(page, 'sortieren-1280x800');
    await page.click('[data-wpp-sort="seiten"]');
    await page.waitForFunction(() => /Sortieren: Seiten/.test(document.getElementById('wppSort').textContent));
    await page.click('#wppSort'); await page.click('[data-wpp-sort="name"]');
    await page.waitForFunction(() => /Sortieren: Name/.test(document.getElementById('wppSort').textContent));
    await page.click('#wppSort'); await page.mouse.click(640, 700); await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => document.getElementById('wppSortMenue').hidden), true, 'ein Tipp daneben schließt');
    const vorher = await namen();
    await page.click('#wppSortRichtung'); await page.waitForTimeout(200);
    assert.deepEqual(await namen(), [...vorher].reverse(), 'Pfeil dreht die Reihenfolge um');
    await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForTimeout(400);
    assert.deepEqual(await namen(), [...vorher].reverse(), 'umgedreht auch nach dem Neuladen');
    await page.click('#wppSortRichtung'); await page.waitForTimeout(200); assert.deepEqual(await namen(), vorher);
    await page.fill('#bibSuche', 'Musterstadt'); await page.press('#bibSuche', 'Enter'); await page.waitForTimeout(300);
    assert.equal(await sichtbar(page, '#wppSortRichtung'), false, 'bei einer Suche ordnet die Trefferzahl – kein Pfeil');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('F Bedeutung: erst Wörter, dann einmal das Angebot; Später = still bis zur nächsten Suche; eingeschaltet = unsichtbar', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 2)); await page.click('[data-sich-spaeter]').catch(() => {});
    assert.equal(await page.locator('#wppBedAngebot').isVisible(), false, 'ohne Suche kein Angebot');
    await page.fill('#bibSuche', 'Grundsteuer'); await page.press('#bibSuche', 'Enter');
    await page.waitForSelector('#wppBedAngebot:not([hidden])');
    assert.match(await page.textContent('#wppBedAngebot'), /Auch nach Bedeutung suchen\?/);
    assert.equal(await page.locator('#wppBedAngebot button:visible').filter({ hasText: /^(Einschalten · 135 MB|Später)$/ }).count(), 2, 'die Größe steht auf dem Knopf, der lädt');
    assert.equal(await page.locator('#dokGitter .dok').count(), 1, 'die Wortsuche hat schon gefunden');
    await foto(page, 'bedeutung-angebot-360x740');
    await page.click('[data-wpp-bed-spaeter]'); assert.equal(await page.locator('#wppBedAngebot').isVisible(), false);
    await page.press('#bibSuche', 'Enter'); await page.waitForTimeout(300);
    assert.equal(await page.locator('#wppBedAngebot').isVisible(), false, 'nach „Später“ still bei derselben Suche');
    await page.fill('#bibSuche', ''); await page.dispatchEvent('#bibSuche', 'input'); await page.fill('#bibSuche', 'Versicherung'); await page.press('#bibSuche', 'Enter');
    await page.waitForSelector('#wppBedAngebot:not([hidden])', { timeout: 5000 });
    // Einschalten = derselbe Weg wie „Modell laden“ des Kerns (gestellt: ohne Netz kein Modell)
    await page.evaluate(() => { window.__bedGestartet = 0; __wfpdf.bedeutung.bedeutungStarten = () => { window.__bedGestartet++; __wfpdf.bedeutung.BED.zustand = 'laedt'; __wfpdf.bedeutung.bedeutungZeichnen(); }; });
    await page.click('[data-wpp-bed-ja]');
    assert.equal(await page.evaluate(() => [window.__bedGestartet, __wfpdf.EINST.bedeutung]).then(x => x.join()), '1,true');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('bedeutungLeiste')).display !== 'none', null, { timeout: 3000 });
    await page.evaluate(modellStellen, 0);   // „bereit“ heißt: das Modell rechnet. Ohne Modell meldet der Kern (ab 1.2.21) beim Suchen zu Recht einen Fehler
    await page.evaluate(() => { __wfpdf.bedeutung.BED.zustand = 'bereit'; __wfpdf.bedeutung.bedeutungZeichnen(); });
    await page.waitForFunction(() => getComputedStyle(document.getElementById('bedeutungLeiste')).display === 'none', null, { timeout: 3000 });
    await page.fill('#bibSuche', ''); await page.dispatchEvent('#bibSuche', 'input'); await page.fill('#bibSuche', 'Kontoauszug'); await page.press('#bibSuche', 'Enter'); await page.waitForTimeout(1500);
    assert.equal(await page.locator('#wppBedAngebot').isVisible(), false, 'eingeschaltet: kein Angebot mehr');
    assert.equal(await page.locator('#bedeutungLeiste').isVisible(), false, 'eingeschaltet und bereit: unsichtbar');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('G Quellen: eigene Bibliothek immer, Tresor/Netz in den Einstellungen, Chip nur bei mehr als einer Quelle', async () => {
    u.fx.gefragt = {};
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    // Die eigene Bibliothek zeigt der Kern als gefilterte Karten; „Überall suchen“ fragt nur Tresor/Netz (kein Treffer doppelt).
    await page.waitForFunction(() => document.querySelector('#wppUeberall [data-pro-ue-quelle="app"]')?.checked === false);
    assert.equal(await page.locator('#wppQuellenChip').isVisible(), false, 'beim Start wird der Tresor nicht gefragt');
    assert.equal(u.fx.gefragt.tresorZustand || 0, 0, 'kein Aufruf des Tresors beim Start');
    await page.fill('#bibSuche', 'Rechnung'); await page.press('#bibSuche', 'Enter');
    await page.waitForSelector('#wppQuellenChip:not([hidden])', { timeout: 5000 });
    assert.equal(await page.textContent('#wppQuellenChip'), 'auch Tresor', 'nach der Suche: verbundener Tresor ist dabei');
    await page.waitForFunction(() => /Rechnung Muster 2026\.pdf/.test(document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent || ''));
    assert.ok(await page.locator('#wppUeberall [data-pro-ue-liste]').isVisible(), 'Treffer aus dem Tresor stehen unter der Suche');
    assert.equal(await page.locator('#wppUeberall [data-pro-ue-quellen]').isVisible(), false, 'keine Haken-Reihe über den Treffern');
    await page.evaluate(() => document.getElementById('btnEinst').click()); await abschnitt(page, 'quellen');
    const q = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#wppSuchQuellen [data-wpp-quelle]')].map(c => [c.dataset.wppQuelle, c.checked])));
    assert.deepEqual(q, { tresor: true, netz: false }, 'ab Werk Tresor an (verbunden), Netz aus');
    assert.equal(await page.locator('[data-wpp-es="quellen"] .pro-info').count(), 1, 'Erklärung hinter ⓘ (in der Abschnittszeile, Einstellungen neu)');
    await page.click('#wppSuchQuellen [data-wpp-quelle="tresor"]');
    assert.equal(await page.locator('#wppQuellenChip').isVisible(), false, 'nur die eigene Bibliothek: kein Chip');
    await page.click('#wppSuchQuellen [data-wpp-quelle="netz"]');
    assert.equal(await page.textContent('#wppQuellenChip'), 'auch Netz');
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('pro_ueberall_quellen_v1'))), { app: false, tresor: false, netz: true }, 'gemerkt im gemeinsamen Baustein');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('H Bilder und Prüfen: die Kachel zeigt die Leiste des Kerns, sonst nicht in der Daueransicht', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 2)); await page.click('[data-sich-spaeter]').catch(() => {});
    assert.equal(await sichtbar(page, '#pruefAlle'), false); assert.equal(await sichtbar(page, '#bildZeilen'), false);
    await feldAuf(page);
    assert.equal(await page.textContent('#wppFeld [data-wpp-k="pruefen"] .wpp-k-punkt'), '2', 'Zähler-Punkt: zwei ungeprüft');
    await page.click('#wppFeld [data-wpp-k="pruefen"]');
    await page.waitForFunction(() => { const b = document.querySelector('#pruefAlle [data-pruef-alle-los]'); return b && b.getBoundingClientRect().height > 0; });
    await feldAuf(page); await page.click('#wppFeld [data-wpp-k="bilder"]');
    await page.waitForFunction(() => document.querySelector('#bildZeilen [data-bild-filter]')?.getBoundingClientRect().height > 0);
    // „Übersetzen“/„Felder erkennen“ tippen die Knöpfe des Kerns an (Dokumente wählen)
    await feldAuf(page); await page.click('#wppFeld [data-wpp-k="felder"]'); await page.waitForFunction(() => document.querySelector('#modals .dlg-grund'));
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('J Ruhe: in Ruhe baut die Hülle nichts um (keine Schleife zwischen den Beobachtern), mit und ohne offenes Feld', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
    const messen = () => page.evaluate(() => new Promise(r => { let n = 0; const o = new MutationObserver(m => { n += m.length; }); o.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); setTimeout(() => { o.disconnect(); r(n); }, 1500); }));
    await page.waitForTimeout(800); assert.equal(await messen(), 0, 'Änderungen in Ruhe');
    await feldAuf(page); await page.click('#wppFeld [data-wpp-k="aktiv"]'); await page.waitForTimeout(800); assert.equal(await messen(), 0, 'Änderungen in Ruhe mit offenem Feld');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('K Ordnerzeile: genau EINE Zeile auch mit 50 Ordnern, Auswahl über das Blatt, Ziehen in einen Ordner (360/1280, 4/50 Ordner)', async () => {
    const VIER = ['Steuer', 'Versicherung', 'Wohnung', 'Bank'];
    const FUENFZIG = [...VIER, 'Steuer · EN', 'Unterlagen zur Nebenkostenabrechnung der Wohnung Lindenstraße', ...Array.from({ length: 44 }, (_, i) => 'Ablage ' + String(i + 1).padStart(2, '0'))];
    for (const [w, h] of [[360, 740], [1280, 800]]) for (const ordner of [VIER, FUENFZIG]) {
      const fall = w + '/' + ordner.length + ': ';
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.evaluate(async n => { for (const x of n) await WFP.DB.put('folders', { id: 'o-' + x, name: x }); }, ordner);
      await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForSelector('#wppOrdnerWahl'); await page.waitForTimeout(400);
      const zeile = () => page.evaluate(() => { const z = document.getElementById('wppOrdnerZeile').getBoundingClientRect(), kinder = [...document.getElementById('wppOrdnerZeile').querySelectorAll('button')].filter(b => b.getBoundingClientRect().height > 0 && !b.hidden);
        const tops = new Set(kinder.map(b => Math.round(b.getBoundingClientRect().top / 4)));
        return { h: z.height, zeilen: tops.size, abstand: Math.round(document.getElementById('bibForm').getBoundingClientRect().top - z.bottom), liste: (document.querySelector('#dokGitter .dok') || document.getElementById('dokGitter')).getBoundingClientRect().top / innerHeight,
          sichtbareOrdnerKnoepfe: [...document.querySelectorAll('.ordner-chip')].filter(c => { const r = c.getBoundingClientRect(); return r.height > 0 && !c.closest('#wppOrdnerBlatt[hidden]'); }).length,
          wahl: document.getElementById('wppOrdnerWahl').textContent, quer: document.documentElement.scrollWidth - innerWidth,
          zuletzt: [...document.querySelectorAll('.wpp-ow-zuletzt')].filter(b => !b.hidden).map(b => { const r = b.getBoundingClientRect(), o = b.parentElement.getBoundingClientRect(); return r.right <= o.right + 1 && r.left >= o.left - 1; }) }; });
      let z = await zeile();
      assert.ok(z.h <= 32 && z.zeilen === 1, fall + 'Ordnerbereich genau eine Zeile: ' + JSON.stringify(z));
      assert.ok(z.liste <= 0.25, fall + 'Liste beginnt bei ≤ 25 % der Höhe: ' + z.liste.toFixed(3));
      assert.ok(z.abstand >= 5 && z.abstand <= 8, fall + 'Ordnerzeile klebt nicht an der Suche (6 px): ' + z.abstand);
      assert.equal(z.sichtbareOrdnerKnoepfe, 0, fall + 'zu: kein Ordner-Knopf des Kerns in der Zeile');
      assert.match(z.wahl, /📁\s*Alle · 3\s*▾/, fall + 'Chip „📁 Alle · 3 ▾“');
      assert.equal(z.quer, 0, fall + 'kein Querrollen');
      const sch = await page.evaluate(() => ({ schieber: [...document.querySelectorAll('.wfsch')].filter(e => e.getBoundingClientRect().height > 0).length,
        sortText: document.querySelector('#wppSort .wpp-sort-t')?.textContent || '', sortName: document.getElementById('wppSort').getAttribute('aria-label'), sortB: document.getElementById('wppSort').getBoundingClientRect().width }));
      assert.equal(sch.schieber, 0, fall + 'kein roter Schieber-Balken'); assert.match(sch.sortName, /^Sortieren: Name/);
      if (w === 360) { assert.equal(sch.sortText, '', fall + 'am Handy kein Text im Sortier-Chip'); assert.ok(sch.sortB <= 48, fall + 'Zeichen-Chip schmal: ' + sch.sortB); }
      if (process.env.FOTOS && ordner.length === 50) await foto(page, `ordnerzeile-${w}x${h}`);
      // Auswahl über das Blatt
      await page.click('#wppOrdnerWahl');
      await page.waitForSelector('#wppOrdnerBlatt:not([hidden])');
      const b = await page.evaluate(() => { const bl = document.getElementById('wppOrdnerBlatt'), r = bl.getBoundingClientRect(), c = [...bl.querySelectorAll('.ordner-chip')];
        return { suche: !bl.querySelector('.wpp-ordner-suche').hidden, n: c.filter(x => x.dataset.o && x.dataset.o !== 'ohne').length, neu: !!bl.querySelector('.ordner-chip[data-neu]'), zeileH: Math.round(c[1].getBoundingClientRect().height),
          imBild: r.left >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5, ab: c.filter(x => x.classList.contains('wpp-ab')).map(x => x.textContent.trim()), expanded: document.getElementById('wppOrdnerWahl').getAttribute('aria-expanded') }; });
      assert.equal(b.n, ordner.length + 1, fall + 'alle Ordner + „Alle“ im Blatt'); assert.ok(b.neu, fall + '„+ Ordner“ im Blatt');
      assert.equal(b.suche, ordner.length > 8, fall + 'Suchfeld genau ab mehr als 8 Ordnern'); assert.ok(b.zeileH >= 34 && b.zeileH <= 38, fall + 'Zeilen 36 px: ' + b.zeileH);
      assert.ok(b.imBild, fall + 'Blatt ganz im Bild'); assert.equal(b.expanded, 'true');
      const neuDa = () => page.evaluate(() => { const n = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-neu]'), r = n.getBoundingClientRect(), bl = document.getElementById('wppOrdnerBlatt').getBoundingClientRect();
        return r.height > 30 && r.top >= bl.top && r.bottom <= bl.bottom + 0.5 && document.elementFromPoint(r.left + 20, r.top + r.height / 2)?.closest('[data-neu]') === n; });
      assert.ok(await neuDa(), fall + '„+ Ordner“ unten im Blatt zu sehen');
      if (ordner.length === 50) {
        await page.evaluate(() => { document.querySelector('#wppOrdnerBlatt #ordnerLeiste').scrollTop = 400; });
        const r = await page.evaluate(() => ({ liste: document.querySelector('#wppOrdnerBlatt #ordnerLeiste').scrollTop, suche: document.querySelector('#wppOrdnerBlatt .wpp-ordner-suche').getBoundingClientRect().top - document.getElementById('wppOrdnerBlatt').getBoundingClientRect().top }));
        assert.ok(r.liste > 100 && r.suche < 12, fall + 'nur die Liste rollt, Suche bleibt oben: ' + JSON.stringify(r));
        assert.ok(await neuDa(), fall + '„+ Ordner“ bleibt beim Rollen unten stehen');
        await page.evaluate(() => { document.querySelector('#wppOrdnerBlatt #ordnerLeiste').scrollTop = 0; });
      }
      // Schieber des Kerns im Blatt: die Regel direkt messen – die Schiene zeigt sich sonst nur, wenn die Liste quer überläuft (das verhindert der Umbruch),
      // darum kurz „hidden“ abnehmen und den berechneten Stil lesen (CI fand die Sabotage über die Sichtbarkeit nicht)
      const schiene = await page.evaluate(() => [...document.querySelectorAll('#wppOrdnerBlatt .wfsch')].map(e => { const war = e.hidden; e.hidden = false; const d = getComputedStyle(e).display; e.hidden = war; return d; }));
      assert.ok(schiene.length >= 1, fall + 'Probe trifft den Fall: Schiene des Kerns liegt im Blatt');
      assert.ok(schiene.every(d => d === 'none'), fall + 'Blatt ohne Schieber-Balken (Regel): ' + JSON.stringify(schiene));
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('.wfsch')].filter(e => e.getBoundingClientRect().height > 0).length), 0, fall + 'Blatt ohne Schieber-Balken');
      if (ordner.length === 50) {
        assert.ok(b.ab.some(x => /Steuer · EN/.test(x)), fall + 'Ableger eingerückt: ' + JSON.stringify(b.ab));
        if (process.env.FOTOS) await foto(page, `ordnerblatt-${w}x${h}`);
        const quer = await page.evaluate(() => Math.max(...['#wppOrdnerBlatt', '#wppOrdnerBlatt #ordnerLeiste'].map(s => { const b = document.querySelector(s); return b.scrollWidth - b.clientWidth; })));
        assert.ok(quer <= 1, fall + 'Blatt rollt nicht quer (langer Ordnername): ' + quer);
        await page.fill('#wppOrdnerBlatt .wpp-ordner-suche', 'Versich');
        const sicht = await page.evaluate(() => [...document.querySelectorAll('#wppOrdnerBlatt .ordner-chip[data-o]')].filter(c => !c.hidden).map(c => c.dataset.o));
        assert.deepEqual(sicht.sort(), ['alle', 'o-Versicherung'].sort(), fall + 'Suche filtert die Ordner');
      }
      await page.click('#wppOrdnerBlatt .ordner-chip[data-o="o-Versicherung"]');
      await page.waitForSelector('#wppOrdnerBlatt[hidden]', { state: 'attached' });
      await page.waitForFunction(() => /Versicherung · 0/.test(document.getElementById('wppOrdnerWahl').textContent));
      // zurück auf „Alle“, dann ein Dokument in „Wohnung“ ziehen (Kernweg: lang drücken, ziehen, loslassen) – das Blatt klappt beim Ziehen auf
      await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerBlatt .ordner-chip[data-o="alle"]');
      await page.waitForFunction(() => /Alle · 3/.test(document.getElementById('wppOrdnerWahl').textContent));
      const karte = page.locator('#dokGitter > .dok').first(), id = await karte.getAttribute('data-id');
      const kb = await karte.locator('.dok-bild').boundingBox();
      await page.mouse.move(kb.x + kb.width / 2, kb.y + kb.height / 2); await page.mouse.down(); await page.waitForTimeout(600);
      await page.mouse.move(kb.x + kb.width / 2 + 20, kb.y + kb.height / 2 + 20, { steps: 3 });
      await page.waitForSelector('#wppOrdnerBlatt:not([hidden])');
      // 50 Ordner: „Wohnung“ steht weit unten – der Finger hält am unteren Rand des Blatts, das Blatt rollt, bis der Ordner zu sehen ist
      const blattR = await page.locator('#wppOrdnerBlatt').boundingBox();
      if (ordner.length === 50) {
        assert.ok(await page.evaluate(() => { const c = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]').getBoundingClientRect(), b = document.getElementById('wppOrdnerBlatt').getBoundingClientRect(); return c.top > b.bottom; }), fall + 'Probe trifft den Fall: Ziel anfangs unter dem Rand');
        const neuR = await page.locator('#wppOrdnerBlatt .ordner-chip[data-neu]').boundingBox();
        await page.mouse.move(blattR.x + blattR.width / 2, neuR.y - 12, { steps: 6 });
        await page.waitForFunction(() => { const c = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]').getBoundingClientRect(), b = document.querySelector('#wppOrdnerBlatt #ordnerLeiste').getBoundingClientRect(), n = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-neu]').getBoundingClientRect(); return c.top >= b.top + 36 && c.bottom <= n.top - 36; }, null, { timeout: 8000, polling: 20 });
      }
      const ziel = await page.locator('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]').boundingBox();
      await page.mouse.move(ziel.x + ziel.width / 2, ziel.y + ziel.height / 2, { steps: 6 }); await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => document.querySelector('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]').classList.contains('ziel')), fall + 'Ordner im Blatt ist Ablageziel');
      await page.mouse.up();
      await page.waitForTimeout(450); // der Kern sperrt Tipps 400 ms nach dem Loslassen (klickSperre)
      await page.waitForFunction(i => window.__wfpdf.S.docs.find(d => d.id === i)?.folderId === 'o-Wohnung', id, { timeout: 5000 });
      await page.waitForFunction(() => document.querySelector('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"] .anz')?.textContent.trim() === '1' && /Alle · 3/.test(document.getElementById('wppOrdnerWahl').textContent), null, { timeout: 1000 })
        .catch(async () => assert.fail(fall + 'Zahlen nach dem Ziehen nicht sofort richtig: ' + await page.evaluate(() => document.querySelector('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]')?.textContent + ' / ' + document.getElementById('wppOrdnerWahl').textContent)));
      await page.waitForSelector('#wppOrdnerBlatt[hidden]', { state: 'attached' });
      z = await zeile();
      assert.ok(z.h <= 32 && z.zeilen === 1, fall + 'nach dem Ziehen weiter eine Zeile: ' + JSON.stringify(z));
      if (w === 1280) {
        // Tablet: zuletzt benutzte Ordner als kleine Chips, nie umgebrochen und nie abgeschnitten
        // bei 50 Ordnern ist der lange Name dabei: seit die Sortier-Pille kürzer ist (1.0.31), passten fünf kurze auch bei 700 px
        for (const o of ordner.length > 5 ? [ordner[5], ...ordner.slice(0, 4)] : ordner.slice(0, 5)) { await page.click('#wppOrdnerWahl'); await page.waitForSelector('#wppOrdnerBlatt:not([hidden])'); await page.click(`#wppOrdnerBlatt .ordner-chip[data-o="o-${o}"]`); await page.waitForSelector('#wppOrdnerBlatt[hidden]', { state: 'attached' }); }
        z = await zeile();
        assert.ok(z.zuletzt.length >= 1 && z.zuletzt.length <= 5 && z.zuletzt.every(Boolean), fall + 'zuletzt benutzte Ordner passen in die Zeile: ' + JSON.stringify(z.zuletzt));
        assert.ok(z.h <= 32 && z.zeilen === 1, fall + 'mit zuletzt benutzten weiter eine Zeile');
        await page.locator('.wpp-ow-zuletzt').first().click(); await page.waitForTimeout(200);
        assert.ok(!/Alle/.test(await page.textContent('#wppOrdnerWahl')), fall + 'Tipp auf einen zuletzt benutzten wählt ihn');
        await page.setViewportSize({ width: 700, height: 800 }); await page.waitForTimeout(400);
        z = await zeile();
        assert.ok(z.h <= 32 && z.zeilen === 1 && z.zuletzt.every(Boolean) && z.quer === 0, fall + 'geteilt 700 px: eine Zeile, kein Chip abgeschnitten: ' + JSON.stringify(z));
        assert.ok(z.zuletzt.length < 5, fall + '700 px: nicht alle fünf passen (Probe trifft den Fall): ' + z.zuletzt.length);
        if (ordner.length === 50) assert.ok(await page.locator('.wpp-ow-zuletzt[hidden]').count() >= 1, fall + '700 px: mindestens ein Chip tritt zurück (sonst prüft die Probe das Kürzen nicht)');
        if (process.env.FOTOS && ordner.length === 50) { await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForFunction(() => !document.querySelector('#toast.an')); await page.waitForTimeout(300); await foto(page, 'ordnerzeile-zuletzt-1280x800'); }
      } else assert.equal(z.zuletzt.length, 0, fall + 'Handy: keine zuletzt-Chips');
      // Umbenennen/Löschen: keine eigene Zeile in der Bibliothek, sondern „⋯“ unten rechts im Blatt (Kern-Knöpfe, Rückfrage beim Löschen)
      await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(200);
      await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerBlatt .ordner-chip[data-o="alle"]'); await page.waitForFunction(() => /Alle · 3/.test(document.getElementById('wppOrdnerWahl').textContent));
      await page.click('#wppOrdnerWahl'); await page.waitForSelector('#wppOrdnerBlatt:not([hidden])');
      assert.equal(await page.locator('#wppOrdnerMehr').isVisible(), false, fall + '„Alle“ gewählt: kein „⋯“');
      await page.click('#wppOrdnerBlatt .ordner-chip[data-o="o-Wohnung"]'); await page.waitForSelector('#wppOrdnerBlatt[hidden]', { state: 'attached' });
      await page.waitForFunction(() => /Wohnung · 1/.test(document.getElementById('wppOrdnerWahl').textContent));
      const akt = await page.evaluate(() => ({ h: document.getElementById('ordnerAktionen').getBoundingClientRect().height, sicht: [...document.querySelectorAll('#ordnerAktionen > *')].filter(e => e.getBoundingClientRect().height > 0).map(e => e.textContent.trim()) }));
      assert.ok(akt.h <= 1 && !akt.sicht.length, fall + 'keine Zeile für Umbenennen/Löschen in der Bibliothek: ' + JSON.stringify(akt));
      await page.click('#wppOrdnerWahl'); await page.waitForSelector('#wppOrdnerMehr:not([hidden])');
      const mehr = await page.evaluate(() => { const m = document.getElementById('wppOrdnerMehr').getBoundingClientRect(), n = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-neu]').getBoundingClientRect(), b = document.getElementById('wppOrdnerBlatt').getBoundingClientRect();
        return { b: Math.round(m.width), h: Math.round(m.height), zeile: Math.abs((m.top + m.height / 2) - (n.top + n.height / 2)) < 4, rechts: m.left >= n.right - 1 && m.right <= b.right, name: document.getElementById('wppOrdnerMehr').getAttribute('aria-label') }; });
      assert.ok(mehr.b === 28 && mehr.h === 28 && mehr.zeile && mehr.rechts, fall + '„⋯“ 28×28 rechts neben „+ Ordner“: ' + JSON.stringify(mehr)); assert.match(mehr.name, /Wohnung/);
      // Streifen neben „+ Ordner“ (hinter dem „⋯“): keine Anzahl der Liste schaut hervor (zweite Abnahme: eine „0“ bei 360)
      const hinten = await page.evaluate(() => { const n = document.querySelector('#wppOrdnerBlatt .ordner-chip[data-neu]').getBoundingClientRect(), l = document.getElementById('ordnerLeiste'), lr = l.getBoundingClientRect(), funde = [];
        for (let roll = 0; roll <= 40; roll += 8) { l.scrollTop = roll; for (let y = n.top + 1; y < n.bottom - 1; y += 3) for (let x = n.right + 1; x < lr.right - 1; x += 3) { const c = document.elementsFromPoint(x, y).find(e => e.closest('#ordnerLeiste'))?.closest('.ordner-chip'); if (!c || c.hasAttribute('data-neu')) continue; funde.push(c.dataset.o); } }
        l.scrollTop = 0; return { funde: [...new Set(funde)], rollt: l.scrollHeight > l.clientHeight + 40 }; });
      assert.deepEqual(hinten.funde, [], fall + 'hinter dem „⋯“ schaut die Liste hervor'); if (ordner.length === 50) assert.ok(hinten.rollt, fall + 'Probe trifft den Fall: die Liste rollt');
      await page.click('#wppOrdnerMehr');
      const punkte = await page.evaluate(() => [...document.querySelectorAll('#wppOrdnerBlatt .wpp-ordner-menue [data-wpp-om]')].map(b => b.dataset.wppOm));
      assert.deepEqual(punkte, ['ordnerUmbenennen', 'ordnerAusgeben', 'ordnerLoeschen'], fall + 'Menü: Umbenennen, Ausgeben, Löschen');
      assert.ok(await page.evaluate(() => { const m = document.querySelector('#wppOrdnerBlatt .wpp-ordner-menue').getBoundingClientRect(); return m.top >= 0 && m.bottom <= innerHeight && m.left >= 0 && m.right <= innerWidth; }), fall + 'Menü im Bild');
      if (process.env.FOTOS && ordner.length === 4) await foto(page, `ordnermenue-${w}x${h}`);
      await page.click('[data-wpp-om="ordnerUmbenennen"]'); await page.waitForSelector('.dlg [data-e]');
      await page.fill('.dlg [data-e]', 'Wohnung neu'); await page.click('.dlg [data-j]');
      await page.waitForFunction(() => /Wohnung neu · 1/.test(document.getElementById('wppOrdnerWahl').textContent));
      // Löschen fragt nach; „Abbrechen“ lässt den Ordner stehen
      await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerMehr'); await page.click('[data-wpp-om="ordnerLoeschen"]');
      await page.waitForSelector('.dlg [data-j]'); assert.match(await page.textContent('.dlg'), /Ordner löschen\?/);
      await page.click('.dlg [data-n]'); await page.waitForTimeout(200);
      assert.ok(await page.evaluate(() => window.__wfpdf.S.ordner.some(o => o.id === 'o-Wohnung')), fall + 'Abbrechen löscht nicht');
      await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerMehr'); await page.click('[data-wpp-om="ordnerLoeschen"]');
      await page.waitForSelector('.dlg [data-j]'); await page.click('.dlg [data-j]');
      await page.waitForFunction(() => !window.__wfpdf.S.ordner.some(o => o.id === 'o-Wohnung') && /Alle · 3/.test(document.getElementById('wppOrdnerWahl').textContent));
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('L Karten: Handy kompakte Zeilen, Tablet schmale Kacheln so breit wie das Seitenbild (seit 1.0.31, 50 Dokumente: test-karten.mjs), Kartenfuß und Prüfstand erst auf „⋯“', async () => {
    for (const [w, h] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN); await page.click('[data-sich-spaeter]').catch(() => {}); await page.waitForTimeout(300);
      const m = () => page.evaluate(() => { const k = [...document.querySelectorAll('#dokGitter > .dok')], r = k.map(e => e.getBoundingClientRect());
        return { n: k.length, h: Math.max(...r.map(x => x.height)), spalten: new Set(r.map(x => Math.round(x.left))).size, bild: document.querySelector('#dokGitter .dok-bild').getBoundingClientRect().height,
          fuss: k.filter(e => e.querySelector('.dok-akt').getBoundingClientRect().height > 0).length, pruef: k.filter(e => { const p = e.querySelector('.dok-pruefung.offen'); return p && p.getBoundingClientRect().height > 0; }).length,
          mehr: k.filter(e => e.querySelector('.wpp-dok-mehr .wpp-dok-offen')).length }; });
      let x = await m();
      assert.equal(x.fuss, 0, w + ': kein Kartenfuß in der Daueransicht'); assert.equal(x.pruef, 0, w + ': „Noch nicht geprüft“ nicht dauerhaft');
      assert.equal(x.mehr, x.n, w + ': ungeprüft = Punkt am „⋯“');
      if (w === 360) { assert.ok(x.h <= 56, 'Handy: Zeilen ≈ 52 px, nicht ' + x.h); assert.equal(x.spalten, 1); }
      else { assert.equal(x.spalten, 8, '1280: alle acht nebeneinander'); assert.ok(x.h <= 230 && x.bild >= 140, 'Kachel ≈ 200 px hoch, Bild hochkant: ' + JSON.stringify(x)); }
      const erste = page.locator('#dokGitter > .dok').first();
      await erste.locator('.wpp-dok-mehr').click();
      assert.ok(await erste.locator('.dok-akt').isVisible() && await erste.locator('.dok-pruefung').first().isVisible(), w + ': „⋯“ zeigt Kartenfuß und Prüfstand');
      assert.equal(await erste.locator('.wpp-dok-mehr').getAttribute('aria-expanded'), 'true');
      const gr = await erste.locator('.wpp-dok-mehr').boundingBox(); assert.ok(gr.height <= 30 && gr.width <= 30, w + ': „⋯“ ist ein Symbolknopf 28 × 28: ' + JSON.stringify(gr));
      await erste.locator('.dok-akt [data-verschieben]').click(); await page.waitForSelector('#modals .dlg-grund'); // die Knöpfe des Kerns wirken
      await page.evaluate(() => { for (const g of document.querySelectorAll('#modals .dlg-grund')) g.remove(); });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
      await foto(page, 'karten-' + w + 'x' + h);
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('M Suche: Ergebnisse nur einmal – eigene Bibliothek als gefilterte Karten, Tresor als kleine Gruppe darunter', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await dokumenteEinlesen(page, ['Rechnung Garage', ...NAMEN.slice(0, 3)]); await page.click('[data-sich-spaeter]').catch(() => {});
    await page.fill('#bibSuche', 'Rechnung'); await page.press('#bibSuche', 'Enter');
    await page.waitForFunction(() => /Rechnung Muster 2026\.pdf/.test(document.querySelector('#wppUeberall [data-pro-ue-liste]')?.textContent || ''));
    const r = await page.evaluate(() => ({ karten: [...document.querySelectorAll('#dokGitter > .dok .dok-name')].map(e => e.textContent.trim()),
      gruppen: [...document.querySelectorAll('#wppUeberall [data-pro-ue-gruppe]')].map(g => g.dataset.proUeGruppe),
      darunter: !!(document.getElementById('dokGitter').compareDocumentPosition(document.getElementById('wppUeberall')) & Node.DOCUMENT_POSITION_FOLLOWING) }));
    assert.deepEqual(r.karten, ['Rechnung Garage'], 'eigene Bibliothek = gefilterte Karten');
    assert.ok(!r.gruppen.includes('app') && r.gruppen.length >= 1, 'keine Liste der eigenen Bibliothek doppelt: ' + r.gruppen);
    assert.ok(r.darunter, 'Tresor-Treffer unter den Karten');
    await foto(page, 'suche-1280x800');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('N Toast nach dem Einlesen: klein, unten, eine Zeile', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 2));
    await page.waitForSelector('#toast.an');
    const r = await page.evaluate(() => { const b = document.getElementById('toast').getBoundingClientRect(); return { h: b.height, abstand: innerHeight - b.bottom, l: b.left, r: b.right }; });
    assert.ok(r.h <= 44 && r.abstand <= 16 && r.l >= 0 && r.r <= 360, 'Toast: ' + JSON.stringify(r));
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('O Kopf höchstens zwei Zeilen, auch im Dokument: keine OCR-Zeile, keine Pille des Knotens', async () => {
    for (const [w, h] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 2)); await page.click('[data-sich-spaeter]').catch(() => {});
      for (const ort of ['bibliothek', 'dokument']) {
        if (ort === 'dokument') { await page.click('#dokGitter .dok .dok-name'); /* der Name öffnet überall direkt; das Seitenbild macht am Handy erst groß (test-karten L) */ await page.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on')); await page.waitForTimeout(400); }
        const r = await page.evaluate(() => { const k = document.querySelector('header.kopf').getBoundingClientRect(), sicht = id => { const e = document.getElementById(id); return !!e && e.getBoundingClientRect().height > 0; };
          return { kopfH: k.height, z2: document.body.classList.contains('wpp-ocr-z2'), netz: sicht('netzleiste'), lampen: sicht('lampen'), siegel: sicht('siegel-platz'), ocrUnter: document.getElementById('wppOcrKnopf').getBoundingClientRect().top >= k.bottom,
            mycel: [...document.querySelectorAll('[data-sbkim-mycel-platz], .sbkim-widget, [class*="sbkim-float"]')].some(e => e.getBoundingClientRect().height > 0) }; });
        assert.deepEqual({ z2: r.z2, netz: r.netz, lampen: r.lampen, siegel: r.siegel, ocrUnter: r.ocrUnter, mycel: r.mycel }, { z2: false, netz: false, lampen: false, siegel: false, ocrUnter: false, mycel: false }, w + ' ' + ort);
        assert.ok(r.kopfH <= 72, w + ' ' + ort + ': Kopf eine Zeile hoch: ' + r.kopfH);
        if (ort === 'dokument') await foto(page, 'dokument-kopf-' + w + 'x' + h);
      }
      // Mycel und Siegel stehen im Feld (Zustand als Punkt)
      await feldAuf(page); assert.ok((await feldIds(page)).includes('netz'));
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('P Feld „Mit Beschreibung“: Zeilen mit kurzer Beschreibung, gemerkt, Ziehen geht weiter', async () => {
    for (const [w, h] of [[1280, 800], [360, 740]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await feldAuf(page);
      assert.equal(await page.locator('#wppFeld .wpp-k-beschr').first().isVisible(), false, 'ab Werk Kacheln ohne Beschreibung');
      assert.match(await page.getAttribute('#wppFeld [data-wpp-k="netz"], #wppFeld [data-wpp-k="ordner"]', 'aria-description'), /\S/, 'Beschreibung als aria-description');
      await page.check('#wppFeldBeschreibung');
      const r = await page.evaluate(() => [...document.querySelectorAll('#wppFeld .wpp-feld-raster [data-wpp-k]')].map(k => { const b = k.querySelector('.wpp-k-beschr'); const x = k.getBoundingClientRect();
        return { id: k.dataset.wppK, h: x.height, text: b?.textContent || '', zuSehen: !!b && b.getBoundingClientRect().width > 0, ganz: !!b && b.scrollWidth <= b.clientWidth + 1 }; }));
      for (const z of r) { assert.ok(z.zuSehen && z.text.length > 0 && z.text.length <= 30, 'Beschreibung: ' + JSON.stringify(z)); assert.ok(z.h >= 36 && z.h <= 48, 'Zeile ≈ 36 px: ' + JSON.stringify(z)); }
      for (const z of r) assert.ok(z.ganz, w + ': Beschreibung abgeschnitten: ' + z.text);
      await foto(page, 'feld-beschreibung-' + w + 'x' + h);
      await page.reload(); await page.waitForSelector('#wppLeiste .wpp-k'); await feldAuf(page);
      assert.equal(await page.isChecked('#wppFeldBeschreibung'), true, 'gemerkt je Gerät');
      if (w === 1280) {
        await ziehen(page, '#wppFeld [data-wpp-k="hilfe"]', '#wppLeiste [data-wpp-k="scan"]');
        assert.ok((await leisteIds(page)).includes('hilfe'), 'Ziehen aus der Zeilenform in die Kopfleiste');
        await page.evaluate(() => WPPBibliothek.leisteZurueck());
      }
      await page.evaluate(() => localStorage.removeItem('wpp_feld_beschreibung_v1'));
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  // Abnahme von main 447d1cf (21.12.2026): Punkte 1–5
  await t.test('Q Papierkorb der aufgeklappten Karte: mittig getippt fragt er nach (1280, 700, 360) – das „⋯“ liegt nicht darüber', async () => {
    for (const [w, h] of [[1280, 800], [700, 800], [360, 740]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      const k = page.locator('#dokGitter > .dok').first(); await k.locator('.wpp-dok-mehr').click(); await page.waitForTimeout(200);
      const r = await page.evaluate(() => { const k = document.querySelector('#dokGitter > .dok');
        return [...k.querySelectorAll('.dok-akt button')].map(b => { const x = b.getBoundingClientRect(); const top = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2); return { a: [...b.attributes].map(a => a.name).find(n => n.startsWith('data-')), trifft: b === top || b.contains(top) }; }); });
      assert.deepEqual(r.filter(x => !x.trifft), [], w + ': Knopf im Kartenfuß verdeckt: ' + JSON.stringify(r));
      const pk = await k.locator('[data-loeschen]').boundingBox();
      await page.mouse.click(pk.x + pk.width / 2, pk.y + pk.height / 2);
      await page.waitForSelector('.dlg [data-j]', { timeout: 3000 }).catch(() => assert.fail(w + ': Papierkorb mittig getippt – keine Löschfrage'));
      await page.click('.dlg [data-n]');
      assert.equal(await page.locator('#dokGitter > .dok').count(), 3, w + ': Abbrechen löscht nicht');
      if (w === 1280) await foto(page, 'karte-auf-1280x800');
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('R Hinweise: lange umbrechen (höchstens zwei Zeilen, nichts abgeschnitten); im Dokument über dem Fuß, Werkzeuge frei; Knöpfe ≥ 24 px', async () => {
    for (const [w, h] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 1)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.waitForSelector('[data-dok-pdf]', { state: 'visible' });   // ein Dokument: der Kern öffnet es gleich
      await page.click('[data-gruppe]:has-text("Ausfüllen")'); await page.waitForTimeout(300);
      await page.locator('[data-werkzeug]:visible', { hasText: /^Text$/ }).first().click();
      await page.waitForFunction(() => /Text-Feld soll/.test(document.getElementById('toast')?.textContent || '') && document.getElementById('toast').classList.contains('an'));
      await page.waitForTimeout(400);
      const m = await page.evaluate(() => { const t = document.getElementById('toast'), r = t.getBoundingClientRect(), cs = getComputedStyle(t), zeile = parseFloat(cs.lineHeight);
        const innen = r.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        const verdeckt = [...document.querySelectorAll('#edFuss button, #edFuss [data-werkzeug]')].filter(b => { const x = b.getBoundingClientRect(); return x.height > 0 && x.bottom > r.top && x.top < r.bottom && x.right > r.left && x.left < r.right; }).map(b => b.textContent.trim().slice(0, 20));
        return { zeilen: Math.round(innen / zeile), ganz: t.scrollWidth <= t.clientWidth + 1 && r.left >= 0 && r.right <= innerWidth, verdeckt }; });
      assert.ok(m.zeilen <= 2 && m.ganz, w + ': Hinweis höchstens zwei Zeilen, nicht abgeschnitten: ' + JSON.stringify(m));
      assert.deepEqual(m.verdeckt, [], w + ': Hinweis verdeckt Werkzeuge im Fuß');
      if (w === 360) await foto(page, 'hinweis-dokument-360x740');
      // Knopf im Hinweis mindestens 24 px
      await page.evaluate(() => __wfpdf.dlg.toast('Probe', { text: 'Rückgängig', tun() {} }));
      const kb = await page.locator('#toast button').boundingBox();
      assert.ok(kb.height >= 24, w + ': Knopf im Hinweis ' + kb.height + ' px');
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('S Bedeutungs-Angebot: bei Treffern schmale Zeile (≤ 32 px) unter den Treffern, 6 px Abstand; groß nur bei null Treffern', async () => {
    for (const [w, h] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.fill('#bibSuche', 'Grundsteuer'); await page.press('#bibSuche', 'Enter');
      await page.waitForSelector('#wppBedAngebot:not([hidden])'); await page.waitForTimeout(300);
      const m = () => page.evaluate(() => { const a = document.getElementById('wppBedAngebot').getBoundingClientRect(), g = document.getElementById('dokGitter'), k = [...g.querySelectorAll(':scope > .dok')];
        const unten = k.length ? Math.max(...k.map(x => x.getBoundingClientRect().bottom)) : g.getBoundingClientRect().bottom;
        return { n: k.length, h: Math.round(a.height), abstand: Math.round(a.top - unten), knoepfe: [...document.querySelectorAll('#wppBedAngebot button')].filter(b => b.getBoundingClientRect().height > 0).length }; });
      let x = await m();
      assert.equal(x.n, 1, w + ': ein Treffer');
      assert.ok(x.h <= 32 && x.abstand >= 5 && x.abstand <= 8 && x.knoepfe >= 2, w + ': schmale Zeile unter den Treffern: ' + JSON.stringify(x));
      if (w === 360) await foto(page, 'bedeutung-schmal-360x740');
      await page.fill('#bibSuche', ''); await page.dispatchEvent('#bibSuche', 'input'); await page.fill('#bibSuche', 'Zebrastreifen'); await page.press('#bibSuche', 'Enter');
      await page.waitForSelector('#wppBedAngebot:not([hidden])'); await page.waitForTimeout(300);
      x = await m();
      assert.equal(x.n, 0, w + ': keine Treffer'); assert.ok(x.h > 40, w + ': ohne Treffer groß: ' + JSON.stringify(x));
      assert.deepEqual(fehler, []); await page.close();
    }
    /* Die Größe auf dem Knopf braucht Platz: schmal, in vier Sprachen und mit breiter Schrift (auch der breiten Ersatzschrift des CI-Rechners) bleiben Satz, ⓘ und Knöpfe nebeneinander oder untereinander, nie übereinander. */
    for (const w of [280, 360]) for (const lang of ['de', 'en', 'ru', 'ar']) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: 740, lang });
      await page.addStyleTag({ content: '*{letter-spacing:.04em!important;font-family:"DejaVu Sans",sans-serif!important}' });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.fill('#bibSuche', 'Grundsteuer'); await page.press('#bibSuche', 'Enter');
      await page.waitForSelector('#wppBedAngebot.wpp-schmal:not([hidden])'); await page.waitForTimeout(300);
      const x = await page.evaluate(() => { const a = document.getElementById('wppBedAngebot'), da = e => e.getClientRects().length > 0, r = e => e.getBoundingClientRect();
        const teile = [...a.querySelectorAll('button, .wpp-bed-kurz')].filter(da), ueber = [];
        teile.forEach((p, i) => teile.slice(i + 1).forEach(q => { const m = r(p), n = r(q); if (Math.min(m.right, n.right) - Math.max(m.left, n.left) > 1 && Math.min(m.bottom, n.bottom) - Math.max(m.top, n.top) > 1) ueber.push(p.className + ' / ' + q.className); }));
        return { ueber, teile: teile.length, h: Math.round(r(a).height), raus: teile.filter(e => r(e).left < r(a).left - 1 || r(e).right > r(a).right + 1).map(e => e.className), quer: document.documentElement.scrollWidth - innerWidth, mb: /135/.test(a.querySelector('[data-wpp-bed-ja]').textContent) }; });
      assert.deepEqual([x.ueber, x.raus, x.quer, x.mb], [[], [], 0, true], w + ' ' + lang + ': ' + JSON.stringify(x));
      assert.ok(x.teile >= 4 && x.h <= (w === 280 ? 64 : 32), w + ' ' + lang + ': ' + JSON.stringify(x));
      assert.deepEqual(fehler, []); await page.close();
    }
    { // Fetter Text statt dicker Knöpfe in beiden Hinweiszeilen (Klaus 28.12.2026), weiter gut zu treffen
      const { page } = await u.seite({ breite: 360, hoehe: 740 });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.waitForSelector('#sicherungErinnerung:not([hidden])'); await page.fill('#bibSuche', 'Grundsteuer'); await page.press('#bibSuche', 'Enter'); await page.waitForSelector('#wppBedAngebot:not([hidden])');
      const l = await page.evaluate(() => [...document.querySelectorAll('#sicherungErinnerung button, #wppBedAngebot .wpp-bed-knoepfe button')].map(b => { const c = getComputedStyle(b); return { t: b.textContent, flach: c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.borderTopWidth === '0px' && c.boxShadow === 'none', fett: +c.fontWeight >= 600, h: b.getBoundingClientRect().height }; }));
      assert.equal(l.length, 4, JSON.stringify(l)); for (const b of l) assert.ok(b.flach && b.fett && b.h >= 24, 'fetter Text statt Knopf: ' + JSON.stringify(b));
      // Getroffen wird auf 44 px Höhe, auch bei Schriftgröße 130 % und mit breiter Schrift; dann darf die Zeile umbrechen, nichts liegt übereinander oder ragt hinaus
      for (const stil of ['', 'html{font-size:20.8px!important}', 'html{font-size:20.8px!important}*{font-family:"DejaVu Sans",sans-serif!important}']) {
        await page.addStyleTag({ content: stil + '#toast{display:none!important}' }); await page.waitForTimeout(250);
        const t44 = await page.evaluate(() => ['sicherungErinnerung', 'wppBedAngebot'].map(id => { const a = document.getElementById(id); a.scrollIntoView({ block: 'center' }); const k = [...a.querySelectorAll(id === 'wppBedAngebot' ? '.wpp-bed-knoepfe button' : 'button')], r = e => e.getBoundingClientRect();
          return { quer: a.scrollWidth - a.clientWidth, zweimal: r(k[0]).right > r(k[1]).left + 1 && Math.abs(r(k[0]).top - r(k[1]).top) < 4, hoch: k.map(e => { const q = r(e), x = q.left + q.width / 2, m = q.top + q.height / 2; let o = 0, n = 0; while (o < 40 && e.contains(document.elementFromPoint(x, m - o - 1))) o++; while (n < 40 && e.contains(document.elementFromPoint(x, m + n))) n++; return o + n; }) }; }));
        for (const x of t44) assert.ok(x.quer <= 1 && !x.zweimal && Math.min(...x.hoch) >= 43, (stil || 'normal') + ': ' + JSON.stringify(t44));
      }
      await page.close();
    }
  });

  await t.test('T Speichern: nur EIN Hinweis, im neuen Stil (kein gelber Balken)', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740 });
    await dokumenteEinlesen(page, NAMEN.slice(0, 1)); await page.click('[data-sich-spaeter]').catch(() => {});
    await page.evaluate(() => { Capacitor.Plugins.WorkflowFiles.save = async () => ({ saved: true }); });
    await page.waitForSelector('[data-dok-pdf]', { state: 'visible' });
    await page.evaluate(() => { window.__sicht = []; new MutationObserver(() => { for (const e of [document.getElementById('toast'), document.getElementById('nativeFileStatus')]) { if (!e) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.height > 0 && cs.visibility === 'visible' && cs.display !== 'none' && (e.id !== 'toast' || e.classList.contains('an'))) __sicht.push({ id: e.id, t: e.textContent, mit: [document.getElementById('toast')?.classList.contains('an'), !!(document.getElementById('nativeFileStatus') && !document.getElementById('nativeFileStatus').hidden)] }); } })
      .observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }); });
    await page.click('[data-dok-pdf]'); await page.click('.dlg [data-m]');
    await page.waitForFunction(() => __sicht.some(s => /Datei gespeichert/.test(s.t)), null, { timeout: 5000 });
    const s = await page.evaluate(() => __sicht);
    assert.deepEqual(s.filter(x => x.id === 'nativeFileStatus'), [], 'kein gelber Balken: ' + JSON.stringify(s));
    assert.deepEqual(s.filter(x => x.mit[0] && x.mit[1]), [], 'nie zwei Hinweise zugleich');
    assert.equal(await page.textContent('#nativeFileStatus'), 'Datei gespeichert und geprüft.', 'die Statuszeile trägt den Text weiter (für Proben und Vorlesen)');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('U Kleines: Punkt nicht am „⋯“, lange Namen am Handy auf zwei Zeilen, DEMO-Marke ≥ 24 px', async () => {
    const LANG = 'Nebenkostenabrechnung der Wohnungseigentümergemeinschaft Musterstadt';
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740 });
    await dokumenteEinlesen(page, [LANG, ...NAMEN.slice(0, 2)]); await page.click('[data-sich-spaeter]').catch(() => {});
    const m = await page.evaluate(() => { const k = [...document.querySelectorAll('#dokGitter > .dok')], p = k[0].querySelector('.wpp-dok-offen').getBoundingClientRect(), mehr = k[0].querySelector('.wpp-dok-mehr').getBoundingClientRect(), hk = k[0].querySelector('.dok-haken').getBoundingClientRect();
      const n = [...document.querySelectorAll('#dokGitter .dok-name')].map(e => ({ t: e.textContent, zeilen: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), ab: e.scrollHeight > e.clientHeight + 1, karte: Math.round(e.closest('.dok').getBoundingClientRect().height) }));
      return { ueber: Math.round(mehr.top + mehr.height / 2 - p.bottom), kreis: !(p.right <= hk.left || p.left >= hk.right || p.bottom <= hk.top || p.top >= hk.bottom), n }; });
    assert.ok(m.ueber >= 8, 'Handy: Punkt klebt am „⋯“: Luft ' + m.ueber); assert.equal(m.kreis, false, 'Handy: Auswahl-Kreis (auf Touch-Geräten immer da) liegt auf dem Punkt');
    await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(300);
    const luft = await page.evaluate(() => { const k = document.querySelector('#dokGitter > .dok'); return Math.round(k.querySelector('.wpp-dok-mehr').getBoundingClientRect().left - k.querySelector('.wpp-dok-offen').getBoundingClientRect().right); });
    assert.ok(luft >= 3, 'Tablet: Punkt klebt am „⋯“: Luft ' + luft);
    await page.setViewportSize({ width: 360, height: 740 }); await page.waitForTimeout(300);
    const lang = m.n.find(x => x.t.startsWith('Nebenkosten'));
    assert.ok(lang && lang.zeilen === 2, 'langer Name auf zwei Zeilen: ' + JSON.stringify(lang));
    // CI 612f91c: mit der breiteren Schrift dort brach auch „Grundsteuerbescheid 2026“ um, die Zeile war 60 px (Teil L: ≤ 56) – auch zweizeilig ≤ 56
    assert.ok(lang.karte <= 56, 'Zeile mit zweizeiligem Namen ≤ 56 px, nicht ' + lang.karte);
    await foto(page, 'karten-lang-360x740');
    // DEMO-Marke (native-demo.js) – hier gestellt, gemessen wird die Regel der Hülle
    await page.evaluate(() => { const b = document.createElement('button'); b.id = 'wppDemoMarke'; b.textContent = 'DEMO'; b.style.cssText = 'height:22px'; b.removeAttribute('style'); (document.getElementById('wppMarkeZeile') || document.body).append(b);
      const s = document.createElement('style'); s.textContent = '#wppDemoMarke{display:inline-flex;align-items:center;height:22px;border-radius:11px}'; document.head.append(s); });
    assert.ok((await page.locator('#wppDemoMarke').boundingBox()).height >= 24, 'DEMO-Marke mindestens 24 px');
    assert.deepEqual(fehler, []); await page.close();
  });

  // Zweite Abnahme (21.12.2026)
  await t.test('V Bedienflächen im Kopf ≥ 24 px (Name, Version, zuletzt benutzte Ordner), Kopf nicht höher', async () => {
    for (const [w, h, kopfMax] of [[360, 740, 56], [1280, 800, 64]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.evaluate(async () => { for (const n of ['Steuer', 'Bank']) await WFP.DB.put('folders', { id: 'o-' + n, name: n }); localStorage.setItem('wpp_ordner_zuletzt_v1', JSON.stringify(['o-Steuer', 'o-Bank'])); });
      await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForTimeout(400);
      const r = await page.evaluate(() => ({ kopf: document.querySelector('header.kopf').getBoundingClientRect().height, quer: document.documentElement.scrollWidth - innerWidth,
        f: [...document.querySelectorAll('#wppMarkeName, #wppKopfVersion, .wpp-ow-zuletzt:not([hidden])')].map(e => { const x = e.getBoundingClientRect(), m = x.left + Math.min(12, x.width / 2), da = y => { const t = document.elementFromPoint(m, y); return t === e || e.contains(t); };
          return { t: e.textContent.trim(), h: x.height, b: x.width, ganz: da(x.top + 1) && da(x.bottom - 1) }; }) }));
      assert.equal(r.f.length, w === 1280 ? 4 : 2, w + ': alle Flächen gemessen: ' + JSON.stringify(r.f));
      for (const f of r.f) assert.ok(f.h >= 24 && f.b >= 24 && f.ganz, w + ': Fläche unter 24 px oder verdeckt: ' + JSON.stringify(f));
      assert.ok(r.kopf <= kopfMax, w + ': Kopf höher als vorher: ' + r.kopf); assert.equal(r.quer, 0);
      await foto(page, `kopf-flaechen-${w}x${h}`);
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('W Ordner ausgeben: im „⋯“ eines Ordners mit Inhalt, wirksam bis zur ZIP mit beiden PDFs; leerer Ordner ohne den Punkt', async () => {
    for (const [w, h] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN.slice(0, 3)); await page.click('[data-sich-spaeter]').catch(() => {});
      await page.evaluate(async () => { for (const n of ['Steuer', 'Leer']) await WFP.DB.put('folders', { id: 'o-' + n, name: n }); for (const d of (await WFP.DB.all('docs')).slice(0, 2)) { d.folderId = 'o-Steuer'; await WFP.DB.put('docs', d); } });
      await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForTimeout(300);
      await page.evaluate(() => { const f = Capacitor.Plugins.WorkflowFiles, z = window.__aus = { teile: [] }; f.begin = async a => { z.name = a.name; return { id: 'x' }; }; f.append = async a => { z.teile.push(a.data); return {}; }; f.save = async () => { z.gespeichert = true; return { saved: true }; }; });
      const menue = async (o, name) => { await page.click('#wppOrdnerWahl'); await page.click(`#wppOrdnerBlatt .ordner-chip[data-o="${o}"]`); await page.waitForFunction(n => document.getElementById('wppOrdnerWahl').textContent.includes(n), name);
        await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerMehr'); return page.evaluate(() => [...document.querySelectorAll('.wpp-ordner-menue [data-wpp-om]')].map(b => b.dataset.wppOm)); };
      assert.deepEqual(await menue('o-Leer', 'Leer'), ['ordnerUmbenennen', 'ordnerLoeschen'], w + ': leerer Ordner');
      await page.keyboard.press('Escape');
      assert.ok((await menue('o-Steuer', 'Steuer · 2')).includes('ordnerAusgeben'), w + ': „Ordner ausgeben“ fehlt bei einem Ordner mit Inhalt');
      await page.click('[data-wpp-om="ordnerAusgeben"]');
      await page.waitForSelector('.dlg [data-weg="zip"]', { timeout: 3000 }).catch(() => assert.fail(w + ': „Ordner ausgeben“ öffnet nichts'));
      assert.match(await page.textContent('.dlg'), /Steuer.*2 Dokumente/s);
      await page.click('.dlg [data-weg="zip"]'); await page.waitForFunction(() => window.__aus.gespeichert, null, { timeout: 20000 });
      const z = await page.evaluate(() => { const s = window.__aus.teile.map(atob).join(''); return { name: window.__aus.name, pk: s.slice(0, 2), pdfs: (s.match(/PK\x01\x02/g) || []).length }; });
      assert.match(z.name, /Steuer.*\.zip$/); assert.equal(z.pk, 'PK'); assert.equal(z.pdfs, 2, w + ': beide PDFs in der ZIP');
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('I Startlage: die PDFs beginnen oben (< 25 % der Höhe), am Handy ohne Querrollen', async () => {
    for (const [w, h] of [[2000, 1125], [1280, 800], [360, 740]]) {
      const { page, fehler } = await u.seite({ breite: w, hoehe: h });
      await dokumenteEinlesen(page, NAMEN); await page.click('[data-sich-spaeter]').catch(() => {}); await page.waitForTimeout(300);
      const lage = await startLage(page);
      if (w >= 1280) assert.ok(lage < 0.25, w + '×' + h + ': PDFs beginnen bei ' + Math.round(lage * 100) + ' % (vorher ~57 %)');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, w + ': kein Querrollen');
      const ueber = await page.evaluate(() => [...document.querySelectorAll('header.kopf *, #wppOrdnerZeile *, #bibForm *')].filter(e => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.id || e.className));
      assert.deepEqual(ueber, [], w + ': nichts über den Rand');
      if (w === 1280) await foto(page, 'bibliothek-1280x800');
      if (w === 2000) await foto(page, 'bibliothek-2000x1125');
      assert.deepEqual(fehler, []); await page.close();
    }
  });
});
