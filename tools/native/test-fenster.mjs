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
    await ANSICHTEN.dokument(page); await page.waitForTimeout(1200);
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
    // Derselbe Weg, wie Android ihn meldet (Falz.java), ohne viewport.segments
    await stellen(null); await page.evaluate(() => window.WPPFenster.vonAndroid({ art: 'senkrecht', von: 489, bis: 489 })); c = await kasten('#cp'); assert.ok(c.l >= 489 && c.r <= 979, 'Android-Falz: Copilot rechts ' + JSON.stringify(c));
    await page.evaluate(() => window.WPPFenster.vonAndroid(null)); await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.documentElement.hasAttribute('data-wpp-falz')), false); assert.deepEqual(await kasten('#cp'), vorher, 'ohne Falz unverändert');
  } finally { await page.close(); }
}
/* Kurz nach dem Öffnen nimmt die Werkzeugleiste Platz, der Kern zeichnet noch einmal: wer schon rollt oder springt, bleibt, wo er ist. */
export async function oeffnen(u, alt = null) {
  for (const art of ['rollen', 'seitenzahl']) {
    const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
    try {
      if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
      await page.evaluate(() => { window.__gezeichnet = 0; new MutationObserver(() => { if (document.querySelectorAll('#seiten > .seite').length) window.__gezeichnet++; }).observe(document.getElementById('seiten'), { childList: true }); });
      await ANSICHTEN.dokument(page); const vorher = await page.evaluate(() => window.__gezeichnet);
      if (art === 'rollen') { await page.mouse.move(300, 500); await page.mouse.wheel(0, 1400); } else await page.evaluate(() => { const e = document.querySelector('[data-dok-seite]'); e.value = '3'; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
      await page.waitForFunction(() => document.getElementById('edFlaeche').scrollTop > 300, null, { timeout: 1000, polling: 'raf' }).catch(() => {}); const gleich = await page.evaluate(() => document.getElementById('edFlaeche').scrollTop); await page.waitForTimeout(1300);
      const z = await page.evaluate(() => ({ oben: document.getElementById('edFlaeche').scrollTop, n: window.__gezeichnet })); assert.ok(gleich > 300, 'gerollt'); assert.ok(z.n > vorher, 'noch einmal gezeichnet (sonst prüft der Fall nichts)');
      assert.ok(z.oben > 300, `Öffnen, ${art}: Stelle bleibt (${Math.round(gleich)} → ${Math.round(z.oben)})`);
    } finally { await page.close(); }
  }
}
/* Stift (S Pen), Maus und Tastatur: derselbe Weg wie mit dem Finger (Finger: test-markieren-abnahme, test-dokument-neu). Chromium, kein echter Stift. */
export async function bedienung(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    await ANSICHTEN.dokument(page); await page.waitForTimeout(500); const cdp = await page.context().newCDPSession(page);
    if (alt?.keinStift) await page.evaluate(() => document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen') e.stopImmediatePropagation(); }, true));
    const zug = async (pointerType, punkte) => { for (const [i, [x, y]] of punkte.entries()) await cdp.send('Input.dispatchMouseEvent', { type: i === 0 ? 'mousePressed' : 'mouseMoved', x, y, button: 'left', buttons: 1, clickCount: i === 0 ? 1 : 0, pointerType, force: 0.5 });
      const [x, y] = punkte.at(-1); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType }); };
    const marken = () => page.evaluate(() => window.WPPDokument.marker.marken.length);
    const r = await page.evaluate(() => { const r = document.querySelector('#seiten > .seite').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
    const y = r.t + (842 - 764) / 842 * r.h, x = k => r.l + r.w * k; let n = 0; await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.evaluate(f => { window.WPPDokument.marker.farbe(f); }, 'Gelb'); await page.waitForTimeout(400);
    for (const [art, von, bis] of [['pen', 0.105, 0.25], ['mouse', 0.32, 0.5]]) {
      await zug(art, [[x(von), y], [x((von + bis) / 2), y], [x(bis), y]]); n++;
      for (let i = 0; i < 40 && await marken() < n; i++) await page.waitForTimeout(100); assert.equal(await marken(), n, 'Markieren mit ' + art);
    }
    await page.evaluate(() => window.WPPDokument.marker.ruhe?.());
    // Leiste mit dem Stift am Griff nach links ziehen, dann mit der Maus zurück
    for (const [art, ziel] of [['pen', 20], ['mouse', 960]]) {
      const g = await page.evaluate(() => { const r = document.querySelector('[data-leiste-griff]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await zug(art, [g, [(g[0] + ziel) / 2, g[1] + 5], [ziel, g[1] + 8]]); await page.waitForTimeout(300); const l = await page.evaluate(() => document.getElementById('wppWzLeiste').getBoundingClientRect().left);
      assert.ok(ziel < 500 ? l < 300 : l > 700, `Leiste mit ${art} gezogen (${Math.round(l)})`);
    }
    // Tastatur: ✦ mit Tab erreichbar, Enter öffnet, Esc schließt
    await page.focus('#cp-stern'); await page.keyboard.press('Enter'); await page.waitForFunction(() => window.WPPCopilot.zustand.auf); await page.focus('#cp-feld'); await page.keyboard.press('Escape'); assert.equal(await page.evaluate(() => window.WPPCopilot.zustand.auf), false, 'Esc schließt');
    assert.deepEqual(fehler, []);
  } finally { await page.close(); }
}
const FAELLE = { oeffnen, bedienung, lesestelle, tippen, falz };
if (process.env.GEGENPROBE) test('Gegenprobe: ohne Riegel rot', async t => { const u = await umgebung(t);
  await Promise.all([['lesestelle', { ohneStelle: true }, /Lesestelle|Seite nach/], ['tippen', { ohneStelle: true }, /Tippen bei/], ['falz', { ohneFalz: true }, /Falz/], ['oeffnen', { ohnePlatz: true }, /Öffnen, /], ['bedienung', { keinStift: true }, /mit pen/]].map(([n, a, grund]) => assert.rejects(FAELLE[n](u, a), grund, n))); });
else test('Fenster ändert sich im Betrieb', { concurrency: true }, async t => { const u = await umgebung(t); await Promise.all(Object.entries(FAELLE).map(([n, f]) => t.test(n, () => f(u)))); });
