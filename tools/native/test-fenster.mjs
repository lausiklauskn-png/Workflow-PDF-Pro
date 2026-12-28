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
/* Auf das Ende eines Umbaus warten, nicht auf die Uhr: sonst hängt das Ergebnis an der Last des Rechners. */
const ruhe = async page => { await page.evaluate(() => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)))); await page.waitForFunction(() => !window.WPPFenster.imUmbau, null, { timeout: 30000 }); await page.waitForTimeout(50); };
const umbauen = async (page, width, height) => { await page.setViewportSize({ width, height }); await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height]); await ruhe(page); };
const WECHSEL = [[490, 739], [979, 739], [739, 979], [739, 340], [1280, 800], [280, 653], [979, 739]];   // zu, auf, drehen, geteilt, DeX, schmal, zurück

export async function lesestelle(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN.dokument(page); await ruhe(page);
    await page.evaluate(() => { const fl = document.getElementById('edFlaeche'), s = document.querySelector('#seiten > .seite[data-i="1"]'); fl.scrollTop += s.getBoundingClientRect().top - fl.getBoundingClientRect().top + s.offsetHeight * 0.3; }); await page.waitForFunction(() => document.querySelector('[data-dok-seite]').value === '2');
    const vor = await lage(page);
    for (const [width, height] of WECHSEL) {
      await umbauen(page, width, height); const n = await lage(page);
      assert.equal(n.seite, vor.seite, `Seite nach ${width}×${height}`); assert.equal(n.zoom, vor.zoom, 'Zoom');
      assert.ok(Math.abs(n.anteil - vor.anteil) < 0.06, `Lesestelle nach ${width}×${height}: ${vor.anteil.toFixed(2)} → ${n.anteil.toFixed(2)}`);
    }
    // Wer während der Umstellung selbst rollt, behält seine Stelle.
    await page.setViewportSize({ width: 600, height: 900 }); await page.waitForFunction(() => innerWidth === 600 && window.WPPFenster.imUmbau); await page.mouse.move(200, 500);
    const davor = await page.evaluate(() => document.getElementById('edFlaeche').scrollTop); await page.mouse.wheel(0, 700); await page.waitForFunction(a => document.getElementById('edFlaeche').scrollTop > a + 300, davor, { timeout: 20000 }).catch(() => {}); await ruhe(page);
    assert.ok((await lage(page)).anteil > vor.anteil + 0.2 || +(await lage(page)).seite > +vor.seite, 'eigenes Rollen gilt');
    assert.deepEqual(fehler, []);
  } finally { await page.close(); }
}
export async function tippen(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN.dokument(page); await page.evaluate(() => document.querySelector('#seiten > .seite[data-i="1"]').scrollIntoView()); await page.click(FELD); let wert = '';
    for (const [width, height] of WECHSEL) {
      await page.keyboard.type('ab'); await page.setViewportSize({ width, height }); await page.keyboard.type('c'); await page.waitForTimeout(260); await page.keyboard.type('d'); await umbauen(page, width, height); wert += 'abcd';
      const z = await page.evaluate(f => { const e = document.querySelector(f), r = e.getBoundingClientRect(), o = document.getElementById('edFlaeche').getBoundingClientRect(); return { wert: e.value, aktiv: document.activeElement === e, imBild: r.top >= o.top - 1 && r.bottom <= Math.min(o.bottom, innerHeight) + 1 }; }, FELD);
      assert.deepEqual(z, { wert, aktiv: true, imBild: true }, `Tippen bei ${width}×${height}`);
    }
  } finally { await page.close(); }
}
export async function falz(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN['dokument+copilot'](page); await ruhe(page); await page.waitForTimeout(300); const cdp = await page.context().newCDPSession(page);
    const kasten = s => page.evaluate(s => { const e = document.querySelector(s); if (!e || !e.checkVisibility()) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }, s);
    const vorher = await kasten('#cp');
    const stellen = async (orientation, offset) => { await cdp.send('Emulation.setDeviceMetricsOverride', { width: 979, height: 739, deviceScaleFactor: 1, mobile: false, ...(orientation ? { displayFeature: { orientation, offset, maskLength: 20 }, devicePosture: { type: 'folded' } } : {}) }); await page.waitForFunction(n => (window.viewport?.segments || []).length === n || n === 1 && !(window.viewport?.segments || []).length, orientation ? 2 : 1); await page.waitForFunction(o => (document.documentElement.dataset.wppFalz || '') === o || window.__fensterAlt.ohneFalz, orientation === 'vertical' ? 'senkrecht' : orientation ? 'waagerecht' : ''); await ruhe(page); await page.waitForTimeout(150); };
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
/* Kurz nach dem Öffnen nimmt die Werkzeugleiste Platz, der Kern zeichnet noch einmal: wer schon rollt oder springt, bleibt, wo er ist.
   Gerollt wird im Bild nach dem ersten Zeichnen, also immer VOR dem zweiten – auch auf einem langsamen Rechner. */
export async function oeffnen(u, alt = null) {
  for (const art of ['rollen', 'seitenzahl']) {
    const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
    try {
      // Beim Öffnen zeichnet der Kern seit 1.0.33 nur noch einmal (ersterTipp). Der Riegel für ein zweites, spätes Zeichnen bleibt und wird hier mit der alten Reihenfolge geprüft.
      await page.evaluate(a => Object.assign(window.__fensterAlt, { ohneVorab: true }, a), alt || {});
      // Seit Kern 1.2.23 setzt auch der Kern die Stelle wieder (leseStelleSetzen). Die Gegenprobe nimmt beide Riegel weg: Rollen aus dieser Funktion gilt nicht.
      if (alt?.ohneKern) await page.evaluate(() => { const fl = document.getElementById('edFlaeche'), o = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop'); Object.defineProperty(fl, 'scrollTop', { configurable: true, get() { return o.get.call(this); }, set(w) { if (!String(new Error().stack).includes('leseStelleSetzen')) o.set.call(this, w); } }); });
      await page.evaluate(art => { window.__p = { nach: 0, hin: 0 }; const fl = document.getElementById('edFlaeche');
        new MutationObserver(() => { if (window.__p.hin) { window.__p.nach++; return; } if (document.querySelectorAll('#seiten > .seite').length !== 3) return;
          requestAnimationFrame(() => { if (art === 'rollen') fl.scrollTop = 1400; else { const e = document.querySelector('[data-dok-seite]'); e.value = '3'; e.focus(); e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); } window.__p.hin = fl.scrollTop; }); }).observe(document.getElementById('seiten'), { childList: true }); }, art);
      await ANSICHTEN.dokument(page); await page.waitForFunction(() => window.__p.nach > 0, null, { timeout: 30000 }); await ruhe(page);
      const z = await page.evaluate(() => ({ oben: document.getElementById('edFlaeche').scrollTop, hin: window.__p.hin })); assert.ok(z.hin > 300, 'gerollt ' + z.hin);
      assert.ok(z.oben > z.hin * 0.6, `Öffnen, ${art}: Stelle bleibt (${Math.round(z.hin)} → ${Math.round(z.oben)})`);
    } finally { await page.close(); }
  }
}
/* Gerollt und im selben Augenblick geklappt: „resize“ kommt vor „scroll“, der Baustein hat das Rollen noch nicht gesehen (hier fest nachgestellt). */
export async function sofort(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    await ANSICHTEN.dokument(page); await ruhe(page);
    await page.evaluate(() => { window.addEventListener('scroll', e => { if (!window.WPPFenster.imUmbau) e.stopImmediatePropagation(); }, true); const fl = document.getElementById('edFlaeche'), s = document.querySelector('#seiten > .seite[data-i="1"]'); fl.scrollTop += s.getBoundingClientRect().top - fl.getBoundingClientRect().top + s.offsetHeight * 0.3; });
    const vor = await lage(page); await umbauen(page, 490, 739); const n = await lage(page); assert.ok(Math.abs(n.anteil - vor.anteil) < 0.06, `Sofort geklappt: ${vor.anteil.toFixed(2)} → ${n.anteil.toFixed(2)}`);
  } finally { await page.close(); }
}
/* Langsames Gerät (10-fach gedrosselt): das Neuzeichnen kommt erst nach Sekunden, die Stelle muss trotzdem bleiben. */
export async function langsam(u, alt = null) {
  const { page } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    await ANSICHTEN.dokument(page); await ruhe(page);
    await page.evaluate(() => { const fl = document.getElementById('edFlaeche'), s = document.querySelector('#seiten > .seite[data-i="1"]'); fl.scrollTop += s.getBoundingClientRect().top - fl.getBoundingClientRect().top + s.offsetHeight * 0.3; window.__neu = 0; new MutationObserver(() => window.__neu++).observe(document.getElementById('seiten'), { childList: true }); });
    await page.waitForFunction(() => document.querySelector('[data-dok-seite]').value === '2'); await ruhe(page);
    /* Gegenprobe: Riegel erst hier weg. Fehlte er schon beim Öffnen, ging die Rollstelle verloren, sobald die Leisten auf einem langsamen Rechner erst
       nach dem Rollen Platz nehmen (der Kern zeichnet neu, Seite 1): die Probe lief dann oben in die Zeitgrenze statt in den gesuchten Fehler. */
    if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
    const vor = await lage(page), cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 10 });
    await page.setViewportSize({ width: 490, height: 739 }); await page.waitForFunction(() => window.__neu > 0, null, { timeout: 30000 }); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); await ruhe(page); await page.waitForTimeout(400);
    const n = await lage(page); assert.ok(n.seite === vor.seite && Math.abs(n.anteil - vor.anteil) < 0.06, `Langsames Gerät: ${vor.seite}/${vor.anteil.toFixed(2)} → ${n.seite}/${n.anteil.toFixed(2)}`);
  } finally { await page.close(); }
}
/* Handy quer mit offener Tastatur: 914 × 150 px bleiben. Das Feld muss ganz zu sehen sein, danach sind die Kopfzeilen wieder da. */
export async function quer(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 411, hoehe: 578, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    if (alt?.mitKopf) await page.addStyleTag({ content: 'body header.kopf, body #wppDokKopf { display: flex !important; } @media (max-height: 260px) { body:has(#seiten input:focus) :is(header.kopf, #wppDokKopf) { display: flex !important; } }' });
    await ANSICHTEN.dokument(page); await ruhe(page); await page.evaluate(f => { const e = document.querySelector(f); e.scrollIntoView({ block: 'center' }); e.focus(); }, FELD);
    const lage = () => page.evaluate(f => { const e = document.querySelector(f), r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + 5, r.top + r.height / 2); return { ganz: r.top >= 0 && r.bottom <= innerHeight, frei: x === e, cursor: document.activeElement === e,  mass: Math.round(r.top) + '…' + Math.round(r.bottom) + ' von ' + innerHeight }; }, FELD);
    for (const [w, h] of [[914, 150], [748, 190], [914, 240]]) { await umbauen(page, w, h); const l = await lage(); assert.ok(l.ganz && l.frei && l.cursor, `Quer ${w}×${h}: Feld sichtbar, Cursor bleibt ${JSON.stringify(l)}`); }
    /* Unter 420 px bleibt der App-Kopf mit Absicht weg (native-dokument.js, wpp-niedrig): dann muss der Dokumentkopf da sein und „˅“ den App-Kopf holen.
       Auf den Zustand warten und ihn nach dem Umbau noch einmal ansehen – nicht nach fester Zeit messen, er schaltet erst nach dem Tippen um. */
    const kopf = () => page.evaluate(() => { const da = q => !!document.querySelector(q)?.checkVisibility(); return da('#wppDokKopf') && (da('header.kopf') || da('#wppDokKopf .wpp-appkopf')); });
    const kopfDa = async wann => { for (let i = 0; i < 100 && !(await kopf()); i++) await page.waitForTimeout(100); assert.ok(await kopf(), wann); await page.waitForTimeout(600); await ruhe(page); assert.ok(await kopf(), wann + ' (bleibt)'); };
    await umbauen(page, 914, 411); await kopfDa('Tastatur zu: Kopfzeilen wieder da'); await umbauen(page, 914, 150); assert.equal(await kopf(), false, 'beim Tippen treten sie zurück'); await page.evaluate(() => document.activeElement.blur()); await kopfDa('Feld verlassen: Kopfzeilen wieder da');
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'Cursor kommt nicht von selbst ins verlassene Feld zurück');
    await page.click('#wppDokKopf .wpp-appkopf'); assert.ok(await page.evaluate(() => document.querySelector('header.kopf').checkVisibility()), '„˅“ holt den App-Kopf');
    assert.deepEqual(fehler, []);
  } finally { await page.close(); }
}
/* Dasselbe mit offener Leiste „Ausfüllen“ und „Markieren“ (Emulator API 37, 1.0.31: die Unterleiste lag halb auf dem Feld, die Werkzeugleiste
   reichte 24 px unter die Tastatur). Gilt für jede Bauart der Leiste: nichts Schwebendes auf dem Feld, kein erreichbarer Knopf außerhalb. */
export async function querLeiste(u, alt = null) {
  const { page } = await u.seite({ breite: 411, hoehe: 578, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    await ANSICHTEN.dokument(page); await ruhe(page); const maengel = [];
    for (const gruppe of ['ausfuellen', 'markieren']) for (const [w, h] of [[866, 174], [914, 150], [748, 190]]) {
      await umbauen(page, 411, 578); await page.evaluate(g => { if (window.WPPDokument.leisteOffen() !== g) document.querySelector(`#wppWzLeiste [data-gruppe="${g}"]`).click(); }, gruppe); await page.waitForTimeout(300);
      await page.evaluate(() => { if (!document.querySelector('#seiten input')) document.getElementById('mAusfuellen').click(); }); await page.waitForSelector(FELD);
      await page.evaluate(f => { const e = document.querySelector(f); e.scrollIntoView({ block: 'center' }); e.focus(); }, FELD); await umbauen(page, w, h);
      if (alt?.deckel) await page.evaluate(f => { const r = document.querySelector(f).getBoundingClientRect(), d = document.createElement('div'); d.id = 'deckel'; d.style.cssText = `position:fixed;z-index:999;left:${r.left}px;top:${r.top + 4}px;width:${r.width}px;height:40px;background:#fff`; document.body.append(d); }, FELD);
      const z = await page.evaluate(f => { const e = document.querySelector(f), r = e.getBoundingClientRect(), frei = []; for (const k of [0.1, 0.5, 0.9]) for (const q of [0.2, 0.5, 0.8]) { const o = document.elementFromPoint(r.left + r.width * k, r.top + r.height * q); frei.push(!!o && (!!o.closest('#seiten') || o.contains(e))); /* die Markier-Schicht in der Seite ist gewollt, gezählt wird Schwebendes */ }
        const raus = [...document.querySelectorAll('#wppWzLeiste button, #wppUnter button')].filter(b => { if (!b.checkVisibility()) return false; const q = b.getBoundingClientRect(), l = b.closest('#wppWzLeiste,#wppUnter'), k = l.getBoundingClientRect(); return k.bottom > innerHeight + 1 && q.bottom > innerHeight + 1; }).map(b => b.dataset.gruppe || b.dataset.werkzeug || b.title);
        return { ganz: r.top >= 0 && r.bottom <= innerHeight, frei: frei.filter(Boolean).length, cursor: document.activeElement === e, raus, feld: Math.round(r.top) + '…' + Math.round(r.bottom) }; }, FELD);
      if (!z.ganz || z.frei < 9 || !z.cursor || z.raus.length) maengel.push(`${gruppe} ${w}×${h} ${JSON.stringify(z)}`); await page.evaluate(() => document.getElementById('deckel')?.remove());
    }
    assert.deepEqual(maengel, [], 'Quer mit Tastatur und offener Leiste');
  } finally { await page.close(); }
}
/* Stift (S Pen), Maus und Tastatur: derselbe Weg wie mit dem Finger (Finger: test-markieren-abnahme, test-dokument-neu). Chromium, kein echter Stift. */
export async function bedienung(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    await ANSICHTEN.dokument(page); await ruhe(page); const cdp = await page.context().newCDPSession(page);
    if (alt?.keinStift) await page.evaluate(() => document.addEventListener('pointerdown', e => { if (e.pointerType === 'pen') e.stopImmediatePropagation(); }, true));
    const zug = async (pointerType, punkte) => { for (const [i, [x, y]] of punkte.entries()) await cdp.send('Input.dispatchMouseEvent', { type: i === 0 ? 'mousePressed' : 'mouseMoved', x, y, button: 'left', buttons: 1, clickCount: i === 0 ? 1 : 0, pointerType, force: 0.5 });
      const [x, y] = punkte.at(-1); await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', buttons: 0, clickCount: 1, pointerType }); };
    const marken = () => page.evaluate(() => window.WPPDokument.marker.marken.length);
    const r = await page.evaluate(() => { const r = document.querySelector('#seiten > .seite').getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
    const y = r.t + (842 - 764) / 842 * r.h, x = k => r.l + r.w * k; let n = 0; await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.evaluate(f => { window.WPPDokument.marker.farbe(f); }, 'Gelb'); await page.waitForTimeout(400);
    for (const [art, von, bis] of [['pen', 0.105, 0.25], ['mouse', 0.32, 0.5]]) {
      await zug(art, [[x(von), y], [x((von + bis) / 2), y], [x(bis), y]]); n++;
      await page.waitForFunction(n => window.WPPDokument.marker.marken.length >= n, n, { timeout: 20000 }).catch(() => {}); assert.equal(await marken(), n, 'Markieren mit ' + art);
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
/* Speicher: jedes Neuzeichnen (Drehen, Zoom, anderes Dokument) ersetzt die Seiten. Der Kern hielt die alten samt Blatt fest (Map mit dem Element als Schlüssel,
   bis 1.0.32: rund 22 MB je Mal, 300 Drehungen = 7 GB). Nach dem Aufräumen darf höchstens ein Satz alter Seiten und Blätter übrig sein.
   Kern ab 1.2.23: Beim Neuaufbau zieht das alte Blatt in die neue Seite um, bis neu gezeichnet ist. Gezählt werden darum die alten Seiten selbst und jede Leinwand, die je in #seiten hing. */
export async function speicher(u, alt = null) {
  const { page, fehler } = await u.seite({ breite: 979, hoehe: 739, vorher: { wpp_ocr_v1: 'aus' } });
  try {
    await ANSICHTEN.dokument(page); await ruhe(page); const cdp = await page.context().newCDPSession(page);
    await page.evaluate(halten => { window.__alt = []; window.__fest = []; window.__blatt = new Set(); const box = document.getElementById('seiten'), blatt = e => { for (const c of e.nodeName === 'CANVAS' ? [e] : e.querySelectorAll?.('canvas') || []) window.__blatt.add(new WeakRef(c)); }; blatt(box);
      new MutationObserver(l => { for (const m of l) { m.addedNodes.forEach(blatt); for (const n of m.removedNodes) if (n.classList?.contains('seite')) { window.__alt.push(new WeakRef(n)); if (halten) window.__fest.push(n); } } }).observe(box, { childList: true, subtree: true }); }, !!alt?.festhalten);
    const gezeichnet = () => page.waitForFunction(() => { const e = document.querySelector('#seiten > .seite'), c = e && e.querySelector('canvas'); return c && c.width > 300 && Math.abs(c.width - e.clientWidth * Math.min(devicePixelRatio, 2.5)) <= 2 && !document.querySelector('#seiten .blatt-neu'); }, null, { timeout: 30000 });   // im neuen Maß, nicht das alte Blatt gestreckt
    await cdp.send('Performance.enable');
    /* Leinwände abgelöster Seiten, dazu DOM-Knoten und Zuhörer. Das Neuberechnen davor räumt die alte Schiebeleiste des Kerns weg (schieber.js: geht beim nächsten „resize“). */
    const messen = async () => { await page.evaluate(() => dispatchEvent(new Event('resize'))); await page.waitForTimeout(500); for (let i = 0; i < 4; i++) { await cdp.send('HeapProfiler.collectGarbage'); await page.waitForTimeout(50); }
      const o = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value])), b = await page.evaluate(() => { const lebt = l => [...new Set([...l].map(w => w.deref()))].filter(x => x && !x.isConnected), da = lebt(window.__blatt).filter(c => c.width * c.height > 0); return { ersetzt: window.__alt.length, seiten: lebt(window.__alt).length, blaetter: da.length, mb: Math.round(da.reduce((a, c) => a + c.width * c.height * 4, 0) / 1048576) }; });
      return { ...b, knoten: o.Nodes, zuhoerer: o.JSEventListeners }; };
    const pruefe = async (was, tun) => { for (let i = 0; i < 2; i++) await tun(i); const vor = await messen(); for (let i = 2; i < 10; i++) await tun(i); let n = await messen();
      // Unter Last liefen noch Zuhörer einer Meldung mit (+11, einmal); ein Leck bleibt bei jedem Nachmessen stehen, so etwas nicht (48 Wechsel: gleich viele). Grenzen unverändert.
      for (let i = 0; i < 3 && (n.zuhoerer - vor.zuhoerer > 8 || n.knoten - vor.knoten > 30); i++) { await page.waitForTimeout(1500); n = { ...await messen(), ersetzt: n.ersetzt }; }
      const wo = `Speicher, ${was}: alte Seiten bleiben liegen ${JSON.stringify({ vor, n })}`;
      assert.ok(n.ersetzt - vor.ersetzt >= 24, was + ': achtmal wirklich neu gezeichnet ' + wo); assert.ok(n.seiten <= 3 && n.blaetter <= 3, wo); assert.ok(n.knoten - vor.knoten <= 30 && n.zuhoerer - vor.zuhoerer <= 8, wo); await page.evaluate(() => { window.__alt = []; }); };
    const oeffne = async i => { await page.evaluate(i => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[i % 2].id), i); await page.waitForFunction(i => window.__wfpdf.S.doc?.id === window.__wfpdf.S.docs[i % 2].id && document.querySelectorAll('#seiten > .seite').length === 3, i); await gezeichnet(); await ruhe(page); };
    await page.evaluate(() => { void window.WPPCopilot.auf({}); }); await page.waitForFunction(() => window.WPPCopilot.zustand.geladen);
    await pruefe('Fenstergröße', async i => { await umbauen(page, i % 2 ? 979 : 490, 739); await gezeichnet(); }); await page.evaluate(() => window.WPPCopilot.zu());
    await pruefe('Zoom', async i => { await page.evaluate(i => document.getElementById(i % 2 ? 'zMinus' : 'zPlus').click(), i); await gezeichnet(); await page.waitForTimeout(120); });
    await page.evaluate(async () => { const b = await window.WFP.DB.getFile(window.__wfpdf.S.doc.id); await window.__wfpdf.importDateien([new File([b], 'Zweites erfundenes Dokument.pdf', { type: 'application/pdf' })], null, {}); }); await page.waitForFunction(() => window.__wfpdf.S.docs.length === 2);
    await pruefe('Dokument wechseln', oeffne);
    await pruefe('Dokument schließen und öffnen', async i => { await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !window.__wfpdf.S.doc); await page.waitForTimeout(150); await oeffne(i); });
    assert.deepEqual(fehler, []);
  } finally { await page.close(); }
}
/* Erster Tipp nach dem Öffnen: Die Werkzeugleiste nahm ihren Platz erst nach dem ersten Zeichnen, 250 ms später wurden die Seiten schmaler. Ein Tipp in ein Feld ging
   in diesem Augenblick daneben (kein Cursor, keine Tastatur). Jetzt zeichnet der Kern beim Öffnen genau einmal, und jeder Tipp trifft (0–600 ms nach dem Erscheinen). */
const ORTE = [[411, 850, 'r', 1], [411, 850, 'r', 6], [411, 850, 'l', 1], [360, 740, 'u', 1], [850, 330, 'r', 1], [1333, 745, 'r', 1], [1333, 745, 'l', 6], [979, 739, 'u', 1]];
export async function ersterTipp(u, alt = null) {
  let gezaehlt = 0; const offen = ORTE.map((o, i) => [...o, i]);
  const einOrt = async ([breite, hoehe, seite, drossel, nr]) => {
    const lage = { breit: { seite }, schmal: { seite } }, kontext = await u.browser.newContext({ viewport: { width: breite, height: hoehe }, hasTouch: true, isMobile: true });
    const { page, fehler } = await u.seite({ kontext, vorher: { wpp_ocr_v1: 'aus', wpp_werkzeugleiste_v1: JSON.stringify(lage) } }), wo = `${breite}×${hoehe} Leiste ${seite}, Drossel ${drossel}`;
    try {
      if (alt) await page.evaluate(a => Object.assign(window.__fensterAlt, a), alt);
      await ANSICHTEN.dokument(page); await ruhe(page); const cdp = await kontext.newCDPSession(page); if (drossel > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: drossel });
      await page.evaluate(() => { window.__mal = 0; new MutationObserver(l => { if (l.some(m => m.addedNodes.length)) window.__mal++; }).observe(document.getElementById('seiten'), { childList: true }); });
      for (let n = 0; n < 6; n++) {
        const warten = Math.round((nr * 100 / ORTE.length + n * 100) % 601);   // über alle Orte gleichmäßig 0–600 ms
        await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !window.__wfpdf.S.doc); await page.waitForTimeout(150);
        // Das Warten läuft in der Seite: ab dem Bild, in dem das Feld erscheint
        const ziel = await page.evaluate(({ FELD, warten }) => new Promise(fertig => { window.__mal = 0; const bereit = () => { const e = document.querySelector(FELD.replace('Name1', 'Name0')); if (!e || !e.offsetWidth) return requestAnimationFrame(bereit); if (e.getBoundingClientRect().bottom > innerHeight - 70) e.scrollIntoView({ block: 'center' }); /* niedriges Fenster: das Feld steht weiter unten */ setTimeout(() => { const r = e.getBoundingClientRect(); fertig([r.left + r.width * 0.93, r.top + r.height / 2]); }, warten); }; void window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id); bereit(); }), { FELD, warten });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: ziel[0], y: ziel[1] }] }); await page.waitForTimeout(50); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await page.waitForTimeout(900 - Math.min(400, warten)); await ruhe(page);
        const e = await page.evaluate(() => ({ feld: document.activeElement.title || document.activeElement.nodeName, mal: window.__mal })); gezaehlt++;
        assert.equal(e.feld, 'Name0', `Erster Tipp, ${wo}, ${warten} ms: Feld bekommt den Cursor`); assert.equal(e.mal, 1, `Erster Tipp, ${wo}, ${warten} ms: beim Öffnen genau einmal gezeichnet`);
        await page.evaluate(() => document.activeElement.blur());
      }
      assert.deepEqual(fehler, []);
    } finally { await kontext.close(); }
  };
  await Promise.all([1, 2, 3].map(async () => { while (offen.length) await einOrt(offen.shift()); }));
  assert.ok(gezaehlt >= 40, 'Tipps ' + gezaehlt);
}
const FAELLE = { quer, querLeiste, oeffnen, sofort, langsam, bedienung, lesestelle, tippen, falz, speicher, ersterTipp };
if (process.env.GEGENPROBE) test('Gegenprobe: ohne Riegel rot', async t => { const u = await umgebung(t);
  await Promise.all([['lesestelle', { ohneStelle: true }, /Lesestelle|Seite nach/], ['tippen', { ohneStelle: true, ohneFeld: true }, /Tippen bei/], ['falz', { ohneFalz: true }, /Falz/], ['quer', { mitKopf: true }, /Quer |treten sie zurück/], ['querLeiste', { deckel: true }, /offener Leiste/], ['oeffnen', { ohnePlatz: true, ohneKern: true }, /Öffnen, /], ['sofort', { ohneNachsehen: true }, /Sofort geklappt/], ['langsam', { kurzeFrist: true }, /Langsames Gerät/], ['bedienung', { keinStift: true }, /mit pen/], ['speicher', { festhalten: true }, /alte Seiten bleiben liegen/], ['ersterTipp', { ohneVorab: true }, /Erster Tipp, /]].map(([n, a, grund]) => assert.rejects(FAELLE[n](u, a), grund, n))); });
else test('Fenster ändert sich im Betrieb', { concurrency: true }, async t => { const u = await umgebung(t); await Promise.all(Object.entries(FAELLE).map(([n, f]) => t.test(n, () => f(u)))); });
