// Kurzmeldung mit „Rückgängig“ (1.0.41): liegt nie auf einem Knopf, der gerade zu sehen ist (✕ und ⓘ eines Fensters, unterster Knopf der Werkzeugleiste),
// und ist über „Stapel prüfen“ zu treffen. 360, 740 × 360 und 1280 px, große Schrift, Arabisch gespiegelt. Gegenprobe: gegenprobe-kurzmeldung.mjs.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { umgebung, dokumenteEinlesen } from './bibliothek-umgebung.mjs';
after(() => setTimeout(() => process.exit(), 1500).unref());
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b), GROSS = [[360, 740], [740, 360], [1280, 800]];
const lage = (seite, tief, stufe = 'schmal') => ({ wpp_werkzeugleiste_v1: JSON.stringify(Object.fromEntries(['breit', 'schmal'].map(b => [b, { seite, oben: seite === 'u' ? null : tief ? 900 : null, stufe }]))) });
const TEXTE = ['Markiert', 'Dokument eingelesen und in den Ordner Versicherungen gelegt, bitte noch einmal ansehen.'];
const zeigen = async (page, text) => { await page.evaluate(x => { window.__zurueck = 0; window.__wfpdf.dlg.toast(x, { text: 'Rückgängig', tun() { window.__zurueck++; } }); }, text); await page.waitForTimeout(450); };
/** Höhe: der lange Satz neben der Leiste bricht um, bei 130 % und der breiteren Schrift des Prüfrechners auf 235 px; nie über das halbe Fenster. */
/** Knöpfe, die sichtbar sind und unter der Meldung liegen; dazu: im Bild, schmal, Knopf trifft. */
const messen = (page, nur) => page.evaluate(nur => {
  const t = document.getElementById('toast'), r = t.getBoundingClientRect(), k = t.querySelector('button'), kr = k.getBoundingClientRect(), an = t.classList.contains('an');
  t.style.display = 'none';   // visibility würde vom Kern überblendet und läge noch da
  const unter = [...document.querySelectorAll('button, input, select, [role="button"]')].filter(e => { if (t.contains(e) || (nur && !e.closest(nur))) return false; const x = e.getBoundingClientRect(); if (!x.width || !x.height) return false;
    const l = Math.max(x.left, r.left), re = Math.min(x.right, r.right), o = Math.max(x.top, r.top), u = Math.min(x.bottom, r.bottom); if (re - l < 2 || u - o < 2) return false;
    const da = document.elementFromPoint((l + re) / 2, (o + u) / 2); return !!da && (e === da || e.contains(da)); }).map(e => (e.getAttribute('aria-label') || e.title || e.textContent || e.id).trim().slice(0, 40));
  t.style.display = '';
  const da = document.elementFromPoint(kr.left + kr.width / 2, kr.top + kr.height / 2);
  return { an, unter, trifft: da === k || k.contains(da), imBild: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + .5 && r.bottom <= innerHeight + .5, hoch: Math.round(r.height), breit: Math.round(r.width), quer: document.documentElement.scrollWidth > innerWidth, wo: [r.left, r.top, r.right, r.bottom].map(Math.round) };
}, nur);
async function pruefen(page, wo, nur = '') {
  for (const text of TEXTE) { await zeigen(page, text); const m = await messen(page, nur), s = `${wo} „${text.slice(0, 12)}“: ${JSON.stringify(m)}`;
    if (process.env.ZEIGEN) { console.log(s); continue; }
    assert.ok(m.an && m.imBild && !m.quer && m.hoch <= (/schrift|130/.test(wo) ? 290 : 130) && m.breit >= 90, s); assert.ok(m.trifft, 'Knopf nicht zu treffen – ' + s); assert.deepEqual(m.unter, [], 'liegt auf Knöpfen – ' + s);
    const b = await page.locator('#toast button').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); assert.equal(await page.evaluate(() => window.__zurueck), 1, 'Rückgängig ausgelöst – ' + s); }
}
async function dokument(u, [b, h], seite, mehr = {}) {
  const s = await u.seite({ breite: b, hoehe: h, vorher: lage(seite, mehr.tief, mehr.stufe), lang: mehr.lang || 'de' }); if (mehr.schrift) await s.page.addStyleTag({ content: `html{font-size:${mehr.schrift}%!important}` }); await dokumenteEinlesen(s.page, ['Musterbrief 1']);
  await s.page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await s.page.waitForSelector('#seiten .seite canvas'); await s.page.waitForSelector('#wppWzLeiste:not([hidden])'); await s.page.waitForTimeout(400); return s;
}
const zu = page => page.evaluate(() => { for (const g of document.querySelectorAll('#modals > .dlg-grund')) g.remove(); });

if (teil('A')) test('A Im Dokument: neben und über der Werkzeugleiste, nie auf ihrem untersten Knopf (rechts, links, unten; Werkzeuge offen)', async t => {
  const u = await umgebung(t);
  for (const g of GROSS) for (const seite of ['r', 'l', 'u']) { const { page, fehler } = await dokument(u, g, seite); await pruefen(page, `${g} ${seite}`);
    await page.click('#wppWzLeiste .wpp-leiste-werkzeuge [data-gruppe="markieren"]'); await page.waitForTimeout(450); await pruefen(page, `${g} ${seite} Markieren offen`); assert.deepEqual(fehler, []); await page.close(); }
  // tief gezogen, alle Stufen: die Leiste reicht bis an den unteren Rand
  for (const g of GROSS) for (const seite of ['r', 'l']) for (const stufe of ['schmal', 'breit']) { const { page, fehler } = await dokument(u, g, seite, { tief: true, stufe }); await pruefen(page, `${g} ${seite} tief ${stufe}`); assert.deepEqual(fehler, []); await page.close(); }
  for (const mehr of [{ schrift: 130, tief: true }, { lang: 'ar', tief: true }]) { const { page } = await dokument(u, GROSS[0], 'r', mehr); await pruefen(page, JSON.stringify(mehr)); await page.close(); }
});
if (teil('B')) test('B Fenster offen: ‹, ⓘ, ✕ und die Knöpfe im Fuß bleiben frei (am Handy steht die Meldung unter dem Kopf)', async t => {
  const u = await umgebung(t);
  for (const g of GROSS) for (const schrift of g[0] === 360 ? [100, 130] : [100]) { const { page, fehler } = await dokument(u, g, 'r', { schrift });
    for (const [name, auf] of [['PDF ausgeben', () => window.__wfpdf.dlg.exportDialog()], ['Einstellungen', () => window.WPPEinstellungen.zeigen('texterkennung')], ['Sichern', () => window.__wfpdf.dlg.sicherungDialog?.()]]) {
      await page.evaluate(auf); await page.waitForSelector('#modals > .dlg-grund', { timeout: 8000 }); await page.waitForTimeout(500); assert.ok(await page.locator('#modals :is(.fe-kopf, .wpp-es-kopf, .wpp-ub-kopf) button').count(), name + ': Fenster mit Kopf');
      await pruefen(page, `${g} ${schrift} % ${name}`, '.fe-kopf, .wpp-es-kopf, .wpp-ub-kopf, .fe-fuss, .wpp-es-fuss'); await zu(page); await page.waitForTimeout(200); }
    assert.deepEqual(fehler, []); await page.close(); }
});
if (teil('C')) test('C Über „Stapel prüfen“: zu sehen, Knopf zu treffen, liegt auf keinem Knopf', async t => {
  const u = await umgebung(t);
  for (const g of GROSS) { const { page, fehler } = await u.seite({ breite: g[0], hoehe: g[1] }); await dokumenteEinlesen(page, ['Musterbrief 1']); await page.evaluate(() => document.querySelector('#sc-ed.on') && window.__wfpdf.zurueck?.()); await page.waitForSelector('[data-stapel-start]', { state: 'attached' });
    await page.evaluate(() => document.querySelector('[data-stapel-start]').click()); await page.waitForSelector('#wppStapel'); await page.waitForTimeout(500); await pruefen(page, `${g} Stapel prüfen`);
    // mit Fuß („Ablegen“ beim Einordnen): die Meldung steht darüber
    await page.evaluate(() => { const f = document.createElement('div'); f.className = 'wpp-stapel-fuss'; f.innerHTML = '<button type="button" class="wpp-stapel-knopf" style="width:100%;height:2rem">Probe</button>'; document.getElementById('wppStapel').append(f); }); await pruefen(page, `${g} Stapel mit Fuß`); assert.deepEqual(fehler, []); await page.close(); }
});
