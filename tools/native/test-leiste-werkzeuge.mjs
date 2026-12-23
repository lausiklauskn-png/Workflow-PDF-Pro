// Werkzeuge IN der schwebenden Leiste (Klaus über HS-WPP, 1.0.33: „unten kommt die Bedienung mit den Handy-Tasten in Konflikt“).
// A Handy: Inhalt wechselt in der Leiste, gleich breit, rollt in sich, „‹ Zurück“. B Tablet: zweite schmale Spalte auf der Dokumentseite.
// C Ziehen mit offenen Werkzeugen, alle drei Ränder. D Eingeklappt bleibt das Werkzeug aktiv und steht am Tab. E DE/EN/RU/AR, auch mit 8 % breiterer
// Schrift, Arabisch gespiegelt. F Tastatur offen: das Feld bleibt zu sehen. TEIL=AB, FOTOS=1 → docs/vorschau/1.0.33/.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { umgebung, dokumenteEinlesen } from './bibliothek-umgebung.mjs';
import { root } from './prepare-web.mjs';
after(() => setTimeout(() => process.exit(), 1500).unref());
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b), GROSS = [[360, 740], [800, 1280], [1280, 800]];
const lage = (seite, stufe = 'schmal') => ({ wpp_werkzeugleiste_v1: JSON.stringify({ breit: { seite, oben: seite === 'u' ? 50 : null, stufe }, schmal: { seite, oben: seite === 'u' ? 50 : null, stufe } }) });
const knopf = g => `#wppWzLeiste .wpp-leiste-werkzeuge [data-gruppe="${g}"]`, ruhe = page => page.waitForTimeout(450);
async function foto(page, name) { if (process.env.FOTOS !== '1') return; const d = join(root, 'docs/vorschau/1.0.33'); await mkdir(d, { recursive: true }); await page.screenshot({ path: join(d, name + '.png') }); }
async function auf(u, [b, h], seite, mehr = {}) {
  const s = await u.seite({ breite: b, hoehe: h, vorher: lage(seite, mehr.stufe), lang: mehr.lang || 'de' }); await dokumenteEinlesen(s.page, ['Musterbrief 1']);
  await s.page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await s.page.waitForSelector('#seiten .seite canvas'); await s.page.waitForSelector('#wppWzLeiste:not([hidden])'); await s.page.evaluate(() => document.getElementById('toast').classList.remove('an')); await ruhe(s.page); return s;
}
const mass = page => page.evaluate(() => { const r = e => { if (!e || !e.offsetWidth) return null; const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom, w: q.width, h: q.height }; }, u = document.getElementById('wppUnter'), L = document.getElementById('wppWzLeiste');
  const kn = [...(u ? u.querySelectorAll('button, input') : [])].filter(x => x.offsetWidth).map(x => { const q = x.getBoundingClientRect(); return { n: x.getAttribute('aria-label') || x.textContent.trim(), w: q.width, h: q.height }; });
  return { L: r(L), u: r(u), fl: r(document.getElementById('edFlaeche')), drin: !!u && u.parentElement === L, gruppen: [...L.querySelectorAll('.wpp-leiste-werkzeuge [data-gruppe]')].filter(x => x.offsetWidth).length, klein: kn.filter(k => Math.min(k.w, k.h) < 23.9 && k.n).map(k => k.n + ' ' + k.w + '×' + k.h), ohneName: kn.filter(k => !k.n && k.w > 20).length,
    abgeschnitten: u ? [...u.querySelectorAll('.wpp-uk span, .wpp-unter-zurueck span, .wpp-aw, .wpp-aw-text')].filter(x => x.offsetWidth > 1 && (x.scrollWidth > x.clientWidth + 1 || (!u.classList.contains('reihe') && x.getBoundingClientRect().right > u.getBoundingClientRect().right + 1))).map(x => x.textContent.trim()) : [], quer: document.documentElement.scrollWidth > innerWidth, H: innerHeight, W: innerWidth }; });
const trifft = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

if (teil('A')) test('A Handy: Werkzeuge stehen in der Leiste, gleich breit, „‹“ führt zurück, das Dokument behält unten seinen Platz; wenig Höhe: rollt in sich', async t => {
  const u = await umgebung(t);
  for (const seite of ['r', 'l', 'u']) { const { page, fehler } = await auf(u, GROSS[0], seite), v = await mass(page); assert.equal(v.gruppen, 7);
    for (const g of ['ausfuellen', 'markieren', 'ausgabe']) {
      const wo = seite + ' ' + g; await page.click(knopf(g)); await ruhe(page); const m = await mass(page); await foto(page, g + '-360-' + seite);
      assert.ok(m.drin && m.u && m.gruppen === 0, wo + ': in der Leiste an Stelle der Gruppen'); assert.ok(seite === 'u' ? Math.abs(m.L.h - v.L.h) <= 2 : m.L.w === v.L.w, wo + ': nicht größer als vorher ' + JSON.stringify([v.L, m.L]));
      assert.deepEqual([m.fl.w, m.fl.h, m.fl.t], [v.fl.w, v.fl.h, v.fl.t], wo + ': das Dokument behält seinen Platz'); assert.ok(m.L.t >= 0 && m.L.b <= m.H && m.L.l >= 0 && m.L.r <= m.W && !m.quer, wo + ': im Bild'); assert.deepEqual([m.klein, m.abgeschnitten, m.ohneName], [[], [], 0], wo);
      const z = await page.evaluate(() => { const b = document.querySelector('[data-unter-zurueck]'), l = b.closest('#wppUnter').querySelectorAll('button'); return { erster: l[0] === b, wort: b.textContent, name: b.getAttribute('aria-label') }; }); assert.ok(z.erster && z.wort && /^Zurück zu den Gruppen – /.test(z.name), wo + JSON.stringify(z));
      await page.click('[data-unter-zurueck]'); await ruhe(page); const n = await mass(page); assert.ok(n.gruppen === 7 && !n.u, wo + ': zurück bei den Gruppen'); assert.equal(await page.evaluate(() => document.documentElement.dataset.pmModus || ''), '', wo);
    }
    // „Ausfüllen“ bleibt nach der Wahl offen, das Gewählte ist zu erkennen
    await page.click(knopf('ausfuellen')); await page.click('#wppUnter [data-werkzeug="ausfuellen"]'); await ruhe(page); assert.deepEqual(await page.$$eval('#wppUnter [aria-pressed="true"]', l => l.map(x => x.dataset.werkzeug)), ['ausfuellen'], seite);
    assert.deepEqual(fehler, []); await page.close(); }
  const { page } = await auf(u, [360, 480], 'r'); await page.click(knopf('markieren')); await ruhe(page); const m = await mass(page), r = await page.evaluate(() => { const e = document.getElementById('wppUnter'), z = document.querySelector('[data-unter-zurueck]'), t0 = z.getBoundingClientRect().top; e.scrollTop = 1e4; const l = [...e.querySelectorAll('button')].pop().getBoundingClientRect(), q = e.getBoundingClientRect(); return { rollt: e.scrollTop > 20, letzter: l.bottom <= q.bottom + 1 && l.top >= q.top, zurueckSteht: Math.abs(z.getBoundingClientRect().top - t0) <= 1 }; });
  assert.deepEqual(r, { rollt: true, letzter: true, zurueckSteht: true }); await ruhe(page); assert.equal(await page.getAttribute('#wppUnter', 'data-weiter'), '', 'am Ende kein weicher Rand'); await page.evaluate(() => { document.getElementById('wppUnter').scrollTop = 0; }); await ruhe(page); assert.equal(await page.getAttribute('#wppUnter', 'data-weiter'), 'hoch', 'es geht weiter'); assert.ok(m.L.b <= 480 && m.L.w === 60, 'im Bild, gleich breit'); await page.close();
});
if (teil('B')) test('B Tablet und DeX: zweite schmale Spalte auf der Dokumentseite; Gruppen bleiben zu sehen; das Dokument rückt zur Seite, unten nimmt nichts Platz weg', async t => {
  const u = await umgebung(t);
  for (const g2 of [...GROSS.slice(1), [740, 360]]) for (const seite of ['r', 'l', 'u']) { const { page, fehler } = await auf(u, g2, seite), v = await mass(page);
    for (const g of ['ausfuellen', 'markieren', 'ausgabe']) { const wo = g2[0] + ' ' + seite + ' ' + g; await page.click(knopf(g)); await ruhe(page); const m = await mass(page); await foto(page, g + '-' + g2[0] + '-' + seite);
      assert.ok(!m.drin && m.gruppen === 7, wo + ': Gruppen bleiben'); assert.ok(!trifft(m.u, m.fl) && !trifft(m.u, m.L), wo + ': nicht auf dem Dokument, nicht auf der Leiste ' + JSON.stringify(m)); assert.ok(m.u.t >= 0 && m.u.b <= m.H && m.u.l >= 0 && m.u.r <= m.W && !m.quer, wo + ': im Bild');
      if (seite === 'u') assert.ok(m.L.t - m.u.b >= 0 && m.L.t - m.u.b <= 6, wo + ': Reihe direkt darüber'); else { const luft = seite === 'r' ? m.L.l - m.u.r : m.u.l - m.L.r; assert.ok(luft >= 0 && luft <= 6, wo + ': direkt neben der Leiste (' + luft + ')'); assert.ok(m.u.w <= 72, wo + ': schmal (' + m.u.w + ')'); assert.equal(m.fl.h, v.fl.h, wo + ': Höhe bleibt'); }
      assert.deepEqual([m.klein, m.abgeschnitten, m.ohneName], [[], [], 0], wo); assert.equal(await page.isVisible('[data-unter-zurueck]'), false, wo);
      await page.click(knopf(g)); await ruhe(page); const n = await mass(page); assert.ok(!n.u, wo + ': zweiter Tipp schließt'); assert.deepEqual([n.fl.w, n.fl.h], [v.fl.w, v.fl.h], wo + ': Platz zurück'); }
    assert.deepEqual(fehler, []); await page.close(); }
});
async function ziehen(page, x, y, unterwegs) { const g = await page.locator('[data-leiste-griff]').boundingBox(); await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await page.mouse.down(); await page.mouse.move((g.x + x) / 2, (g.y + y) / 2, { steps: 5 }); if (unterwegs) await unterwegs(); await page.mouse.move(x, y, { steps: 5 }); await page.mouse.up(); await ruhe(page); }
if (teil('C')) test('C Ziehen und Andocken gelten für Leiste und Werkzeuge zusammen (rechts, links, unten)', async t => {
  const u = await umgebung(t);
  for (const [b, h] of GROSS) { const { page, fehler } = await auf(u, [b, h], 'r'); await page.click(knopf('markieren')); await ruhe(page);
    for (const [x, y, seite] of [[20, h / 3, 'l'], [b / 2, h - 6, 'u'], [b - 20, h / 3, 'r']]) { const wo = b + ' → ' + seite;
      await ziehen(page, x, y, async () => { const m = await mass(page); if (!m.drin) { const luft = Math.min(Math.abs(m.L.l - m.u.r), Math.abs(m.u.l - m.L.r), Math.abs(m.L.t - m.u.b)); assert.ok(luft <= 8, wo + ': Spalte geht mit (' + luft + ')'); } });
      const m = await mass(page); assert.equal(await page.evaluate(() => document.getElementById('wppWzLeiste').dataset.leiste), seite, wo); assert.equal(m.drin, b === 360, wo); assert.ok(m.u && !trifft(m.u, m.fl) && m.u.t >= 0 && m.u.b <= m.H && m.u.l >= 0 && m.u.r <= m.W, wo + ': Werkzeuge offen, im Bild, nicht auf dem Dokument ' + JSON.stringify(m)); assert.equal(await page.evaluate(() => document.documentElement.dataset.pmModus), 'markieren', wo + ': Markieren bleibt an'); }
    assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('D')) test('D Eingeklappt bleibt das gewählte Werkzeug aktiv und steht am Tab; aufgeklappt sind die Werkzeuge wieder da', async t => {
  const u = await umgebung(t);
  for (const [b, h] of GROSS) for (const seite of ['r', 'u']) { const wo = b + ' ' + seite, { page, fehler } = await auf(u, [b, h], seite), tab = () => page.evaluate(() => { const k = document.querySelector('[data-leiste-klapp]'), z = k.querySelector('[data-tab-werkzeug]'), q = z && z.getBoundingClientRect(), L = document.getElementById('wppWzLeiste').getBoundingClientRect(); return { w: z ? z.dataset.tabWerkzeug : '', drin: !!q && q.left >= L.left - 1 && q.right <= L.right + 1 && q.top >= L.top && q.bottom <= L.bottom, name: k.getAttribute('aria-label') }; });
    await page.click(knopf('markieren')); await page.click('#wppUnter [data-farbe="Grün"]'); await page.click('[data-leiste-klapp]'); await ruhe(page);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.pmModus), 'markieren', wo + ': Markieren bleibt an'); assert.deepEqual(await tab(), { w: 'markieren', drin: true, name: 'Werkzeugleiste aufklappen – Markieren' }, wo); assert.ok(!(await mass(page)).u, wo + ': Werkzeuge weg'); await foto(page, 'eingeklappt-' + b + '-' + seite);
    const vor = await page.evaluate(() => document.getElementById('edFlaeche').clientWidth);
    await page.keyboard.press('Escape'); await ruhe(page); assert.equal((await tab()).w, '', wo + ': Esc beendet, der Tab ist leer'); assert.ok(vor > 0);
    await page.click('[data-leiste-klapp]'); await ruhe(page); await page.click(knopf('markieren')); await page.click('#wppUnter [data-werkzeug="radieren"]'); await page.click('[data-leiste-klapp]'); await ruhe(page); assert.equal((await tab()).w, 'radieren', wo);
    await page.click('[data-leiste-klapp]'); await ruhe(page); const m = await mass(page); assert.ok(m.u && m.drin === (b === 360), wo + ': Werkzeuge wieder da'); assert.equal(await page.getAttribute('#wppUnter [data-werkzeug="radieren"]', 'aria-pressed'), 'true', wo);
    assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('E')) test('E Deutsch, Englisch, Russisch, Arabisch: nichts abgeschnitten, auch mit 8 % breiterer Schrift; Arabisch gespiegelt', async t => {
  const u = await umgebung(t);
  for (const lang of ['de', 'en', 'ru', 'ar']) for (const [b, h] of GROSS) { const { page, fehler } = await auf(u, [b, h], 'r', { lang });
    for (const g of ['ausfuellen', 'markieren', 'ausgabe']) { const wo = lang + ' ' + b + ' ' + g; await page.click(knopf(g)); await ruhe(page); if (b === 360) await foto(page, g + '-360-' + lang);
      for (const breit of ['', 'body #wppWzLeiste *, body #wppUnter * { letter-spacing: .08em !important }']) { await page.evaluate(c => { let s = document.getElementById('probeBreit'); if (!s) { s = document.createElement('style'); s.id = 'probeBreit'; document.head.append(s); } s.textContent = c; }, breit); const m = await mass(page); assert.deepEqual([m.abgeschnitten, m.klein], [[], []], wo + (breit ? ' · breite Schrift' : '')); assert.ok(m.u.b <= m.H && m.u.r <= m.W); }
      await page.evaluate(() => { document.getElementById('probeBreit').textContent = ''; });
      const s = await page.evaluate(() => { const u = document.getElementById('wppUnter'), z = u.querySelector('[data-unter-zurueck]'); return { dir: getComputedStyle(u).direction, pfeil: getComputedStyle(z.querySelector('svg')).transform, wort: u.textContent }; }); assert.equal(s.dir, lang === 'ar' ? 'rtl' : 'ltr', wo); if (b === 360) assert.equal(/matrix\(-1/.test(s.pfeil), lang === 'ar', wo + ': Pfeil'); if (lang !== 'de') assert.doesNotMatch(s.wort, /Ändern|Kopieren|Unter|Teilen|Drucken|Mehr/, wo); if (lang === 'ru') assert.match(s.wort, /[а-я]/); if (lang === 'ar') assert.match(s.wort, /[؀-ۿ]/);
      await page.click(b === 360 ? '[data-unter-zurueck]' : knopf(g)); await ruhe(page); }
    assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('F')) test('F Tastatur offen (Fenster kleiner): das Feld, in das getippt wird, bleibt frei zu sehen; Leiste und Werkzeuge bleiben im Bild', async t => {
  const u = await umgebung(t);
  for (const seite of ['r', 'u']) { const { page, fehler } = await auf(u, GROSS[0], seite);
    await page.evaluate(() => { const W = window.__wfpdf, d = W.S.doc; d.fields.push({ id: 'probe1', type: 'text', page: 0, x: 12, y: 78, w: 50, h: 4, label: 'Erfundenes Feld', value: '' }); return window.WPPDocAendern(d.id, x => { x.fields = d.fields; }); });
    await page.click(knopf('ausfuellen')); await page.click('#wppUnter [data-werkzeug="ausfuellen"]'); await ruhe(page); const f = page.locator('#seiten input, #seiten textarea').first(); await f.scrollIntoViewIfNeeded(); await f.click(); await page.setViewportSize({ width: 360, height: 420 }); await page.waitForTimeout(900); await page.keyboard.type('Muster');
    const r = await page.evaluate(() => { const e = document.activeElement, q = e.getBoundingClientRect(), z = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2), v = document.getElementById('edFlaeche').getBoundingClientRect(); return { wert: e.value, frei: z === e, im: q.top >= v.top - 1 && q.bottom <= v.bottom + 1 }; }); assert.deepEqual(r, { wert: 'Muster', frei: true, im: true }, seite);
    const m = await mass(page); assert.ok(m.L.b <= 420 && m.L.t >= 0 && m.u, seite + ': Leiste im Bild ' + JSON.stringify(m.L)); await foto(page, 'tastatur-360-' + seite); assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('G')) test('G „Ausfüllen“ beginnt mit „Eintragen“, gemerkt wird die letzte Wahl; ein Tipp ins Dokument ändert kein Feld; ohne Felder bleibt alles; unten: weicher Rand, ✦ steht direkt über der Leiste', async t => {
  const u = await umgebung(t), gedrueckt = page => page.$$eval('#wppUnter [aria-pressed="true"]', l => l.map(x => x.getAttribute('aria-label')));
  for (const [b, h] of [[360, 740], [1280, 800]]) { const { page, fehler } = await auf(u, [b, h], 'u'), zu = () => page.click(b === 360 ? '[data-unter-zurueck]' : knopf('ausfuellen'));
    await page.click(knopf('ausfuellen')); await ruhe(page); assert.deepEqual(await gedrueckt(page), ['Felder bearbeiten'], b + ': ohne Felder unverändert'); await foto(page, 'ausfuellen-' + b + '-u');
    const w = await page.evaluate(() => document.getElementById('wppUnter').dataset.weiter); assert.equal(w, b === 360 ? 'quer' : '', b + ': weicher Rand nur, wo es weitergeht'); await zu(); await ruhe(page);
    const s = await page.evaluate(() => { const q = document.getElementById('cp-stern').getBoundingClientRect(), L = document.getElementById('wppWzLeiste').getBoundingClientRect(); return { luft: L.top - q.bottom, daneben: q.left >= L.right, im: q.right <= innerWidth && q.bottom <= innerHeight, unten: q.top > innerHeight * 0.6 }; }); assert.ok(s.im && s.unten && (s.daneben || s.luft >= 0), b + ': ✦ ' + JSON.stringify(s));
    await page.evaluate(() => { const d = window.__wfpdf.S.doc; d.fields.push({ id: 'probe1', type: 'text', page: 0, x: 20, y: 30, w: 50, h: 4, label: 'Erfundenes Feld', value: '' }); return window.WPPDocAendern(d.id, x => { x.fields = d.fields; }); });
    await page.click(knopf('ausfuellen')); await ruhe(page); assert.deepEqual(await gedrueckt(page), ['Eintragen'], b); await page.click('#wppUnter [data-werkzeug="ausfuellen"]'); await ruhe(page); assert.deepEqual(await gedrueckt(page), ['Eintragen'], b + ': Tipp darauf schaltet nicht aus'); const kopf = await page.textContent(b === 360 ? '[data-unter-zurueck]' : knopf('ausfuellen')); assert.equal(kopf.replace(/\u00ad/g, ''), 'Ausfüllen');
    const f = await page.locator('#seiten .seite').first().boundingBox(), feld = () => page.evaluate(() => { const x = window.__wfpdf.S.doc.fields; return JSON.stringify(x.map(e => [e.id, e.x, e.y, e.w, e.h])); }), vor = await feld();
    await page.mouse.move(f.x + f.width * 0.4, f.y + f.height * 0.32); await page.mouse.down(); await page.mouse.move(f.x + f.width * 0.55, f.y + f.height * 0.4, { steps: 5 }); await page.mouse.up(); await page.mouse.click(f.x + f.width * 0.5, f.y + f.height * 0.5); await ruhe(page); assert.equal(await feld(), vor, b + ': kein Feld verschoben oder neu');
    await page.click('#wppUnter [data-werkzeug="bearbeiten"]'); await zu(); await ruhe(page); await page.click(knopf('ausfuellen')); await ruhe(page); assert.deepEqual(await gedrueckt(page), ['Felder bearbeiten'], b + ': die letzte Wahl gilt');
    assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('H')) test('H Niedriges Fenster: Griff und „Einklappen“ mindestens 24 × 24 px und ganz in der Leiste; die Leiste wird nicht höher', async t => {
  const u = await umgebung(t);
  for (const seite of ['r', 'l', 'u']) { const { page, fehler } = await auf(u, [1280, 800], seite);
    for (const [width, height] of [[653, 280], [740, 360], [751, 475], [882, 344], [360, 740], [360, 400], [360, 300], [280, 400]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(700);
      const m = await page.evaluate(() => { const L = document.getElementById('wppWzLeiste'), l = L.getBoundingClientRect(), r = s => { L.querySelector(s).scrollIntoView({ block: 'nearest', inline: 'nearest' }); /* 280 px, unten: die Leiste rollt mit Absicht in sich */ const q = L.querySelector(s).getBoundingClientRect(), x = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return { w: q.width, h: q.height, innen: q.left >= l.left - .5 && q.right <= l.right + .5 && q.top >= l.top - .5 && q.bottom <= l.bottom + .5, frei: !!x && !!x.closest(s) }; };
        return { niedrig: document.documentElement.classList.contains('wpp-niedrig'), hoch: l.height, griff: r('[data-leiste-griff]'), klapp: r('[data-leiste-klapp]') }; });
      const wo = `${seite} ${width}×${height} ${JSON.stringify(m)}`; for (const k of [m.griff, m.klapp]) assert.ok(k.w >= 24 && k.h >= 24 && k.innen && k.frei, wo);
      if (m.niedrig) assert.ok(m.hoch <= (seite === 'u' ? 34 : 224.5), 'nicht höher: ' + wo); if (height <= 400) assert.ok(m.niedrig, 'niedrig: ' + wo); }
    assert.deepEqual(fehler, []); await page.close(); }
});
