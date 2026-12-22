// Start ohne Aufblitzen (B6 am Emulator, 22.12.2026): bis der neue Kopf steht, ist nur die Grundfarbe zu sehen, nie die alte Oberfläche des Kerns.
// A: jedes gezeichnete Bild beim Start, auch mit langsam geladenen Skripten. B: kommt der Umbau nicht, zeigt sich die Seite trotzdem. WWW=…, TEIL=AB.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { umgebung } from './bibliothek-umgebung.mjs';
after(() => setTimeout(() => process.exit(), 1500).unref());
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b);
async function start(u, { langsam = 0, ohne = false, breite = 1000 } = {}) {
  const kontext = await u.browser.newContext({ viewport: { width: breite, height: 800 } });
  await kontext.addInitScript(() => { window.__bilder = []; const t0 = performance.now(); const bild = () => { const h = document.documentElement, k = document.querySelector('header.kopf'); window.__bilder.push({ t: Math.round(performance.now() - t0), kopf: !!k && getComputedStyle(k).visibility !== 'hidden' && k.offsetHeight > 0, neu: h.classList.contains('wpp-neu'), grund: getComputedStyle(h).backgroundColor }); if (performance.now() - t0 < 12000) requestAnimationFrame(bild); }; requestAnimationFrame(bild); });
  await kontext.route('**/native/native-bibliothek.js*', async r => { if (ohne) return r.abort(); await new Promise(x => setTimeout(x, langsam)); return r.continue(); });
  const s = await u.seite({ kontext, ohneWarten: ohne }); return { ...s, kontext, bilder: () => s.page.evaluate(() => window.__bilder) };
}
if (teil('A')) test('A Beim Start ist nie die alte Oberfläche zu sehen, nur die Grundfarbe', async t => {
  const u = await umgebung(t);
  for (const breite of [360, 1000]) for (const langsam of [0, 1200]) { const s = await start(u, { langsam, breite }), l = await s.bilder(), wo = breite + ' px, ' + langsam + ' ms';
    assert.ok(l.length > 3, wo); assert.deepEqual(l.filter(b => b.kopf && !b.neu), [], wo + ': alter Kopf sichtbar'); const vor = l.filter(b => !b.neu && b.grund !== 'rgba(0, 0, 0, 0)'); assert.ok(vor.every(b => b.grund === 'rgb(244, 245, 248)'), wo + ': Grundfarbe'); if (langsam) assert.ok(vor.length > 5, wo + ': so lange steht die Grundfarbe da');
    assert.ok(l.at(-1).kopf && l.at(-1).neu, wo + ': danach der neue Kopf'); assert.equal(await s.page.evaluate(() => document.documentElement.hasAttribute('data-wpp-start')), false); assert.deepEqual(s.fehler, []); await s.kontext.close(); }
});
if (teil('B')) test('B Kommt der Umbau nicht, zeigt sich die Seite nach kurzer Zeit trotzdem', async t => {
  const u = await umgebung(t), s = await start(u, { ohne: true }); await s.page.waitForFunction(() => { const k = document.querySelector('header.kopf'); return k && getComputedStyle(k).visibility === 'visible'; }, null, { timeout: 4000 });
  const l = await s.bilder(), erstes = l.find(b => b.kopf); assert.ok(erstes && erstes.t < 6000, 'nach ' + (erstes && erstes.t) + ' ms'); await s.kontext.close();
});
