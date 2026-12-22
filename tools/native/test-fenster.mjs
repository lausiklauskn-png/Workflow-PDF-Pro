// Fenster ändert sich im Betrieb (native/native-fenster.js): Lesestelle, Zoom, Getipptes und Cursor bleiben beim Klappen/Drehen/Ziehen;
// am Falz liegen Copilot und Werkzeugleiste auf einer Seite. Chromium mit gestelltem Falz (CDP), kein echtes Klappgerät.
// Der Nachweis in Androids WebView ist NativeGeraeteTest. GEGENPROBE=1: ohne die Riegel muss es rot werden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { umgebung } from './bibliothek-umgebung.mjs';
import { ANSICHTEN } from './test-geraete-layout.mjs';

const FELD = '#seiten input[title="Name1"]';
const lage = page => page.evaluate(() => { const fl = document.getElementById('edFlaeche'), o = fl.getBoundingClientRect(), s = document.querySelector('#seiten > .seite[data-i="1"]').getBoundingClientRect(), y = o.top + Math.min(120, o.height / 3);
  return { seite: document.querySelector('[data-dok-seite]').value, anteil: (y - s.top) / s.height, zoom: window.__wfpdf.S.zoom }; });
const WECHSEL = [[490, 739], [979, 739], [739, 979], [739, 340], [1280, 800], [280, 653], [979, 739]];   // zu, auf, drehen, geteilt, DeX, schmal, zurück

export async function lesestelle(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN.dokument(page); await page.waitForTimeout(400);
    await page.evaluate(() => { const fl = document.getElementById('edFlaeche'), s = document.querySelector('#seiten > .seite[data-i="1"]'); fl.scrollTop += s.getBoundingClientRect().top - fl.getBoundingClientRect().top + s.offsetHeight * 0.3; }); await page.waitForTimeout(300);
    const vor = await lage(page);
    for (const [width, height] of WECHSEL) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(1700); const n = await lage(page);
      assert.equal(n.seite, vor.seite, `Seite nach ${width}×${height}`); assert.equal(n.zoom, vor.zoom, 'Zoom');
      assert.ok(Math.abs(n.anteil - vor.anteil) < 0.06, `Lesestelle nach ${width}×${height}: ${vor.anteil.toFixed(2)} → ${n.anteil.toFixed(2)}`);
    }
    // Wer während der Umstellung selbst rollt, behält seine Stelle.
    await page.setViewportSize({ width: 600, height: 900 }); await page.waitForTimeout(500); await page.mouse.move(200, 500); await page.mouse.wheel(0, 700); await page.waitForTimeout(60);
    const hin = await page.evaluate(() => document.getElementById('edFlaeche').scrollTop); await page.waitForTimeout(1500);
    assert.ok(Math.abs(await page.evaluate(() => document.getElementById('edFlaeche').scrollTop) - hin) < 720 && (await lage(page)).anteil > vor.anteil, 'eigenes Rollen gilt');
    assert.deepEqual(fehler, []);
  } finally { await page.close(); }
}
export async function tippen(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN.dokument(page); await page.evaluate(() => document.querySelector('#seiten > .seite[data-i="1"]').scrollIntoView()); await page.click(FELD); let wert = '';
    for (const [width, height] of WECHSEL) {
      await page.keyboard.type('ab'); await page.setViewportSize({ width, height }); await page.keyboard.type('c'); await page.waitForTimeout(260); await page.keyboard.type('d'); await page.waitForTimeout(1300); wert += 'abcd';
      const z = await page.evaluate(f => { const e = document.querySelector(f), r = e.getBoundingClientRect(), o = document.getElementById('edFlaeche').getBoundingClientRect(); return { wert: e.value, aktiv: document.activeElement === e, imBild: r.top >= o.top - 1 && r.bottom <= Math.min(o.bottom, innerHeight) + 1 }; }, FELD);
      assert.deepEqual(z, { wert, aktiv: true, imBild: true }, `Tippen bei ${width}×${height}`);
    }
  } finally { await page.close(); }
}
export async function falz(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN['dokument+copilot'](page); await page.waitForTimeout(300); const cdp = await page.context().newCDPSession(page);
    const kasten = s => page.evaluate(s => { const e = document.querySelector(s); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, s);
    const vorher = await kasten('#cp');
    const stellen = async (orientation, offset) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width: 979, height: 739, deviceScaleFactor: 1, mobile: false, ...(orientation ? { displayFeature: { orientation, offset, maskLength: 20 }, devicePosture: { type: 'folded' } } : {}) }); await page.waitForTimeout(500); };
    await stellen('vertical', 480); assert.equal(await page.evaluate(() => (window.viewport?.segments || []).length), 2, 'Browser meldet zwei Teile');
    let c = await kasten('#cp'); assert.ok(c.l >= 500 && c.r <= 979, 'Copilot rechts vom Falz ' + JSON.stringify(c));
    let w = await kasten('#wppWzLeiste'); assert.ok(w.l >= 500 || w.r <= 480, 'Werkzeugleiste nicht auf dem Falz ' + JSON.stringify(w));
    await stellen('horizontal', 360); c = await kasten('#cp'); assert.ok(c.t >= 380 && c.b <= 739, 'Copilot unter dem Falz ' + JSON.stringify(c));
    w = await kasten('#wppWzLeiste'); assert.ok(w.b <= 360 || w.t >= 380, 'Werkzeugleiste über dem Falz ' + JSON.stringify(w));
    await stellen(null); assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-wpp-falz')), false); assert.deepEqual(await kasten('#cp'), vorher, 'ohne Falz unverändert');
  } finally { await page.close(); }
}
const FAELLE = { lesestelle, tippen, falz };
if (process.env.GEGENPROBE) test('Gegenprobe: ohne Riegel rot', async t => { const u = await umgebung(t);
  await Promise.all([['lesestelle', { ohneStelle: true }, /Lesestelle|Seite nach/], ['tippen', { ohneStelle: true }, /Tippen bei/], ['falz', { ohneFalz: true }, /Falz/]].map(([n, a, grund]) => assert.rejects(FAELLE[n](u, a), grund, n))); });
else test('Fenster ändert sich im Betrieb', { concurrency: true }, async t => { const u = await umgebung(t); await Promise.all(Object.entries(FAELLE).map(([n, f]) => t.test(n, () => f(u)))); });
