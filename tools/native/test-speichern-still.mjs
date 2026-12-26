// Speichern im Tresor läuft still (Klaus, Gerätetest 1.0.30, 22.12.2026: der gelbe Balken „Wird verschlüsselt gespeichert …“ stand beim Markieren
// ständig da und verdeckte die Farbleiste). Jetzt nur eine kleine Schrift im Dokumentkopf neben „5 Seiten · 100 %“, auf festem Platz; in der
// Bibliothek nichts. Fehler und gesperrte Ablage bleiben deutlich (Dialog der Ablage). Gegenprobe tools/native/gegenprobe-speichern-still.mjs.
// WWW=<Ordner> prüft ein anderes Bündel, TEIL=AB nur diese Teile, FOTOS=<Ordner> legt Fotos ab. Nur erfundene Testdaten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { umgebung } from './bibliothek-umgebung.mjs';

const TRESOR = { configured: true, internal: false, location: 'probe', id: 'vault-probe', folder: 'Erfundene Ablage', unlocked: true, reachable: true };
const GROESSEN = [[360, 740], [412, 800], [1000, 700], [2000, 1125]], FOTOS = process.env.FOTOS;
const teil = k => ({ skip: !!process.env.TEIL && !process.env.TEIL.includes(k), timeout: 240000 });
async function auf(u, breite = 1280, hoehe = 800) {
  u.fx.records.clear(); u.fx.ueber = { state: () => TRESOR };
  const r = await u.seite({ breite, hoehe, ohneWarten: true, vorher: { wpp_ocr_v1: 'aus', wfp_native_preferences_loaded: 'vault-probe' } });
  await r.page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WPPDokument && !window.WFPNativeVault.gate.blocked, null, { timeout: 60000 }); await r.page.waitForTimeout(300); return r;
}
const dokument = (page, seiten = 5, name = 'Muster Bescheid') => page.evaluate(async ([seiten, name]) => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
  for (let s = 0; s < seiten; s++) { const p = pdf.addPage([595, 842]); for (let i = 0; i < 20; i++) p.drawText('Erfundener Bescheid aus Musterstadt, Seite ' + (s + 1) + ' Zeile ' + (i + 1), { x: 60, y: 770 - i * 30, size: 12, font: f }); }
  return (await window.__wfpdf.importDateien([new File([await pdf.save()], name + '.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id; }, [seiten, name]);
async function oeffnen(page, id) { await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('#seiten .seite'), id); await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(600); }
const sichern = page => page.evaluate(() => window.WFPNativeVault.withStorage(s => s.flush()));
// jedes Schreiben eines Datensatzes dauert ms länger (langsames Gerät, langsame Karte)
const langsam = (page, ms) => page.evaluate(ms => { const V = window.Capacitor.Plugins.WorkflowVault; V.__b = V.__b || V.begin; V.begin = async a => { await new Promise(r => setTimeout(r, ms)); return V.__b(a); }; }, ms);
const strich = (page, y) => page.evaluate(y => window.WPPDokument.marker.markieren(0, [{ x: 10, y, w: 40, h: 2, text: 'erfunden' }], 'Highlight', 'Gelb'), y);
/* Schreibt alle 40 ms mit, was zu sehen ist: Wort im Kopf, Lage der festen Teile, jedes sichtbare Element direkt im body
   (der Hinweis „Markiert · Rückgängig“ gehört zum Markieren; er zählt nur, wenn er vom Speichern spricht) */
const mitschreiben = page => page.evaluate(() => { const L = window.__log = [], r = s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(); };
  window.__uhr = setInterval(() => { const w = document.querySelector('[data-dok-speicher]'); L.push({ wort: w ? w.textContent : null, stand: window.WPPSpeicherStand || '',
    lage: ['#wppDokKopf', '.wpp-dok-titel', '#edName', '[data-dok-unter]', '[data-dok-speicher]', '#wppWzLeiste', '#wppUnter', '#edFlaeche', '#seiten > .seite'].map(r).join('|'),
    body: [...document.body.children].filter(e => { const s = getComputedStyle(e), b = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && b.width > 1 && b.height > 1; }).map(e => (e.id === 'toast' ? (/speicher|verschlüsselt/i.test(e.textContent) ? 'toast: ' + e.textContent : '') : e.id || e.className || e.tagName)).filter(Boolean).join(' ') }); }, 40); });
const ende = page => page.evaluate(() => { clearInterval(window.__uhr); return window.__log; });
const bisStand = async (page, w, ms = 15000) => { for (let i = 0; i < ms / 40; i++) { if (await page.evaluate(() => window.WPPSpeicherStand || '') === w) return; await page.waitForTimeout(40); } assert.fail('Stand „' + w + '“ kam nicht'); };

/* Unabhängig von der App gemessen: passt das ganze Wort in den Rest der Zeile hinter der Unterzeile? In der CI ist die Schrift breiter, bei 412 px fehlen
   dort dem langen Wort ein paar Pixel. Die Kurzform gilt nur, wenn es wirklich nicht passt; ±1 px ist Rundung (null = beides recht). */
const passtGanz = (page, wort) => page.evaluate(wort => { const e = document.querySelector('[data-dok-speicher]'), u = document.querySelector('[data-dok-unter]'), z = e.parentElement, s = getComputedStyle(e), m = document.createElement('span'), v = document.createRange();
  m.textContent = wort; m.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + s.font + ';letter-spacing:' + s.letterSpacing; document.body.append(m); const brauch = m.getBoundingClientRect().width + parseFloat(s.paddingInlineStart); m.remove();
  v.selectNodeContents(u); const rest = z.getBoundingClientRect().width - v.getBoundingClientRect().width; return Math.abs(rest - brauch) <= 1 ? null : brauch < rest; }, wort);
const soll = async (page, wort, kurz, text) => { const p = await passtGanz(page, wort); return p === null ? (text === kurz ? kurz : wort) : p ? wort : kurz; };

test('Speichern still', async t => {
  const u = await umgebung(t);
  for (const [b, h] of GROESSEN) await t.test(`A ${b} px: markieren bei langsamem Tresor – „speichert …“, „gespeichert ✓“, nichts; nichts rückt, die Farbleiste bleibt frei`, teil('A'), async () => {
    const { page, fehler } = await auf(u, b, h), id = await dokument(page); await sichern(page); await oeffnen(page, id);
    await page.click('#wppWzLeiste [data-gruppe="markieren"]'); await page.waitForSelector('#wppUnter', { state: 'visible' }); await strich(page, 8); await sichern(page); await page.waitForTimeout(3000);
    await langsam(page, 900); await mitschreiben(page); void strich(page, 14); await bisStand(page, 'laeuft');
    const w = await page.evaluate(() => { const e = document.querySelector('[data-dok-speicher]'), s = getComputedStyle(e), r = e.getBoundingClientRect(), k = document.getElementById('wppDokKopf').getBoundingClientRect(), n = document.querySelector('[data-dok-unter]').getBoundingClientRect();
      // (der Rahmen des Namensfelds ragt immer 2 px in die Unterzeile, sein Text nicht)
      const andere = [...document.querySelectorAll('#wppDokKopf button, #wppDokKopf input, [data-dok-unter]')].filter(x => x.offsetParent && x.id !== 'edName').map(x => x.getBoundingClientRect()).filter(q => q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1).length;
      return { text: e.textContent, grund: s.backgroundColor, rand: s.borderTopWidth, zeiger: s.pointerEvents, groesse: parseFloat(s.fontSize), passt: e.scrollWidth <= e.clientWidth, imKopf: r.left >= k.left && r.right <= k.right && r.top >= k.top && r.bottom <= k.bottom, neben: Math.abs(r.left - n.right) < 2 && Math.abs((r.top + r.bottom) / 2 - (n.top + n.bottom) / 2) < 3, andere, name: document.querySelector('[data-dok-unter]').scrollWidth <= document.querySelector('[data-dok-unter]').clientWidth }; });
    const laeuft = await soll(page, 'speichert …', '…', w.text); if (b >= 1000) assert.equal(laeuft, 'speichert …', b + ' px: hier ist immer Platz');
    assert.deepEqual(w, { text: laeuft, grund: 'rgba(0, 0, 0, 0)', rand: '0px', zeiger: 'none', groesse: 11, passt: true, imKopf: true, neben: true, andere: 0, name: true }, b + ' px: kleine Schrift neben der Unterzeile');
    const frei = await page.evaluate(() => [...document.querySelectorAll('#wppUnter button, #wppWzLeiste button, #wppDokKopf button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === z || e.contains(z) ? null : (e.getAttribute('aria-label') || e.textContent) + ' verdeckt von ' + (z && (z.id || z.className)); }).filter(Boolean));
    assert.deepEqual(frei, [], b + ' px: jeder Knopf ist frei');
    if (FOTOS) { await mkdir(FOTOS, { recursive: true }); await page.screenshot({ path: join(FOTOS, `speichern-still-${b}x${h}.png`) }); }
    await bisStand(page, 'fertig'); const da = await page.textContent('[data-dok-speicher]'), fertig = await soll(page, 'gespeichert ✓', '✓', da); if (b >= 1000) assert.equal(fertig, 'gespeichert ✓', b + ' px: hier ist immer Platz'); assert.equal(da, fertig, b + ' px: das ganze Wort, wenn es passt, sonst nur das Zeichen'); assert.equal(await page.getAttribute('[data-dok-speicher]', 'title'), 'gespeichert ✓');
    if (FOTOS) await page.screenshot({ path: join(FOTOS, `speichern-still-fertig-${b}x${h}.png`) });
    await bisStand(page, ''); await page.waitForTimeout(300); const log = await ende(page);
    assert.deepEqual(log.map(x => x.wort).filter((x, i, a) => x !== a[i - 1]), ['', laeuft, fertig, ''], b + ' px: genau diese Folge, kein Flackern');
    assert.equal(new Set(log.map(x => x.lage)).size, 1, b + ' px: nichts rückt: ' + [...new Set(log.map(x => x.lage))].join('  →  ')); assert.equal(new Set(log.map(x => x.body)).size, 1, b + ' px: nichts legt sich darüber: ' + [...new Set(log.map(x => x.body))].join('  →  '));
    for (const lang of ['en', 'ru', 'ar']) { const p = await page.evaluate(l => { document.documentElement.lang = l; const e = document.querySelector('[data-dok-speicher]'); return ['laeuft', 'fertig', 'fehler'].map(s => { window.WPPSpeicherStand = s; window.dispatchEvent(new CustomEvent('wpp:speichern')); return e.textContent && e.scrollWidth <= e.clientWidth ? '' : e.textContent; }).join(''); }, lang); assert.equal(p, '', `${b} px, ${lang}: Wort passt`); }
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('A2 Kurzform nur, wo das Wort nicht passt: 360 bis 1000 px, normale und breitere Schrift, vier Sprachen', teil('A2'), async () => {
    const { page, fehler } = await auf(u, 412, 915), id = await dokument(page); await sichern(page); await oeffnen(page, id); await page.waitForTimeout(3000);
    const W = { de: ['speichert …', 'gespeichert ✓', 'nicht gespeichert'], en: ['saving …', 'saved ✓', 'not saved'], ru: ['сохранение …', 'сохранено ✓', 'не сохранено'], ar: ['يُحفظ …', 'حُفظ ✓', 'لم يُحفظ'] }, Z = ['…', '✓', '⚠'], arten = { lang: 0, kurz: 0 };
    for (const b of [360, 390, 412, 480, 600, 1000]) { await page.setViewportSize({ width: b, height: 800 }); await page.waitForTimeout(400);
      for (const ls of [0, 0.03, 0.08]) for (const lang of Object.keys(W)) for (const k of [0, 1, 2]) {
        const r = await page.evaluate(([ls, lang, st]) => { document.documentElement.lang = lang; document.getElementById('wppDokKopf').style.letterSpacing = ls ? ls + 'em' : ''; window.WPPSpeicherStand = st; window.dispatchEvent(new CustomEvent('wpp:speichern')); const e = document.querySelector('[data-dok-speicher]'); return [e.textContent, e.title, e.getAttribute('aria-label')]; }, [ls, lang, ['laeuft', 'fertig', 'fehler'][k]]);
        const s = await soll(page, W[lang][k], Z[k], r[0]), wo = `${b} px, Schrift +${ls} em, ${lang}`; arten[s === Z[k] ? 'kurz' : 'lang']++;
        assert.deepEqual(r, [s, W[lang][k], s === Z[k] ? W[lang][k] : null], wo); if (b >= 1000) assert.equal(s, W[lang][k], wo + ': immer Platz');

      } }
    assert.ok(arten.lang > 20 && arten.kurz > 5, 'beide Formen kamen vor: ' + JSON.stringify(arten)); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('B Kurzes Schreiben zeigt nichts; in der Bibliothek erscheint auch bei langem Schreiben nichts', teil('B'), async () => {
    const { page, fehler } = await auf(u), id = await dokument(page); await sichern(page); await oeffnen(page, id); await strich(page, 8); await sichern(page); await page.waitForTimeout(3000);
    await mitschreiben(page); await strich(page, 14); await sichern(page); await page.waitForTimeout(1500); assert.deepEqual([...new Set((await ende(page)).map(x => x.wort))], [''], 'kurzes Schreiben bleibt still');
    await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !window.__wfpdf.S.doc); await sichern(page); await page.waitForTimeout(3000); await langsam(page, 900); await mitschreiben(page);
    await page.evaluate(id => window.WPPDocAendern(id, d => { d.folderId = 'o'; }), id); void sichern(page); await bisStand(page, 'laeuft'); await bisStand(page, 'fertig'); const log = await ende(page);
    assert.equal(new Set(log.map(x => x.body)).size, 1, 'Bibliothek: nichts erscheint: ' + [...new Set(log.map(x => x.body))].join('  →  ')); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Fehler beim Schreiben: Dialog der Ablage sagt „Nicht gespeichert“, alle Knöpfe frei; nach dem Entsperren ist es weg. Gesperrte Ablage ohne Fehler: nur der Sperr-Satz', teil('C'), async () => {
    const { page } = await auf(u, 360, 740), id = await dokument(page); await sichern(page); await oeffnen(page, id);
    await page.evaluate(() => { const V = window.Capacitor.Plugins.WorkflowVault; V.__f = V.finish; V.finish = async () => { throw { code: 'UNKNOWN' }; }; }); void strich(page, 14).catch(() => {});
    await page.waitForSelector('.native-vault-dialog[open] #nativeNichtGespeichert'); assert.match(await page.textContent('#nativeNichtGespeichert'), /^Nicht gespeichert: Die letzte Änderung/); assert.match(await page.textContent('.native-vault-dialog'), /Ablage gesperrt oder nicht erreichbar/);
    const frei = await page.evaluate(() => [...document.querySelectorAll('.native-vault-dialog button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(), z = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === z || e.contains(z) ? '' : e.textContent; }).join('')); assert.equal(frei, '', 'nichts liegt über den Knöpfen');
    if (FOTOS) await page.screenshot({ path: join(FOTOS, 'speichern-still-fehler-360x740.png') });
    await page.evaluate(() => { const V = window.Capacitor.Plugins.WorkflowVault; V.finish = V.__f; return window.WFPNativeVault.boot(); }); assert.equal(await page.locator('.native-vault-dialog[open]').count(), 0); assert.notEqual(await page.evaluate(() => window.WPPSpeicherStand), 'fehler', 'nach dem Entsperren kein Fehler mehr');
    u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; await page.reload(); await page.waitForSelector('.native-vault-dialog[open] [data-vault="unlock"]'); assert.equal(await page.locator('#nativeNichtGespeichert').count(), 0, 'nur gesperrt: kein falscher Fehler'); await page.close();
  });

  await t.test('D „Speichern“: „Im Tresor gespeichert und geprüft“ steht erst da, wenn es im Tresor ist', teil('D'), async () => {
    const { page } = await auf(u), id = await dokument(page); await sichern(page); await oeffnen(page, id); await langsam(page, 700);
    await page.evaluate(async id => { await window.WPPDocAendern(id, d => { d.name = 'Neu benannt'; }); document.getElementById('edSpeichern').click(); }, id); await page.waitForSelector('.dlg [data-dl]'); const satz = () => page.evaluate(() => document.querySelector('.dlg > p').textContent);
    assert.match(await satz(), /^Wird verschlüsselt gespeichert/, 'noch nicht fertig');
    const name = await page.evaluate(async id => { const p = document.querySelector('.dlg > p'); while (!/^Im Tresor gespeichert und geprüft/.test(p.textContent)) await new Promise(r => setTimeout(r, 10)); return (await new window.WFPVaultRecords(window.Capacitor.Plugins.WorkflowVault).load('probe', 'docs', id)).record.name; }, id);
    assert.equal(name, 'Neu benannt', 'fertig gemeldet und wirklich geschrieben'); await page.close();
  });

  await t.test('E Unterbrochene Übernahme beim Start: Dialog mit Stand statt leerer Bibliothek, danach weg', teil('E'), async () => {
    const { page } = await auf(u); u.fx.records.clear(); u.fx.ueber = { state: () => ({ configured: false, internal: true }) }; await page.reload(); await page.waitForFunction(() => window.__wfpdf && !window.WFPNativeVault.gate.blocked); await page.waitForTimeout(300);
    const id = await dokument(page, 2, 'Muster Umzug'); await page.addInitScript(() => { const uhr = setInterval(() => { const V = window.Capacitor?.Plugins?.WorkflowVault; if (!V || V.__b) return; clearInterval(uhr); V.__b = V.begin; V.begin = async a => { await new Promise(r => setTimeout(r, 800)); return V.__b(a); }; }, 1); });
    let fertig = false; u.fx.ueber = { state: a => (a.location === 'probe' ? TRESOR : { configured: false, internal: true }), migration: () => ({ location: fertig ? null : 'probe' }), completeMigration: () => { fertig = true; return TRESOR; } }; await page.reload();
    await page.waitForSelector('#nativeUebernahme[open]', { timeout: 20000 }); assert.match(await page.textContent('#nativeUebernahme'), /Übernahme in die neue Ablage wird fortgesetzt … (\d+ \/ \d+)?/);
    await page.waitForFunction(id => window.__wfpdf?.S.docs.some(d => d.id === id), id, { timeout: 60000 }); assert.equal(await page.locator('#nativeUebernahme').count(), 0, 'danach weg'); await page.close();
  });

  await t.test('F Unterbrochene Übernahme scheitert beim Start sofort: der Dialog mit den Knöpfen bleibt stehen, und es geht damit weiter', teil('F'), async () => {
    const { page } = await auf(u); u.fx.records.clear(); u.fx.ueber = { state: () => ({ configured: false, internal: true }) }; await page.reload(); await page.waitForFunction(() => window.__wfpdf && !window.WFPNativeVault.gate.blocked); await page.waitForTimeout(300);
    const id = await dokument(page, 2, 'Muster Umzug'); await page.addInitScript(() => { const uhr = setInterval(() => { const V = window.Capacitor?.Plugins?.WorkflowVault; if (!V || V.__b) return; clearInterval(uhr); V.__b = V.begin; V.begin = async a => { if (!window.__geht) { window.__gescheitert = (window.__gescheitert || 0) + 1; throw { code: 'UNKNOWN' }; } return V.__b(a); }; }, 1); });
    let fertig = false; u.fx.ueber = { state: a => (a.location === 'probe' ? TRESOR : { configured: false, internal: true }), migration: () => ({ location: fertig ? null : 'probe' }), completeMigration: () => { fertig = true; return TRESOR; } }; await page.reload();
    await page.waitForSelector('.native-vault-dialog[open] [data-vault="unlock"]', { timeout: 20000 }); assert.ok(await page.evaluate(() => window.__gescheitert) > 0, 'die Übernahme ist gescheitert'); await page.waitForTimeout(2500);
    assert.equal(await page.locator('#nativeUebernahme').count(), 0, 'kein Dialog ohne Knopf darüber'); await page.evaluate(() => { window.__geht = true; }); await page.click('.native-vault-dialog[open] [data-vault="unlock"]', { timeout: 3000 });
    await page.waitForFunction(id => window.__wfpdf?.S.docs.some(d => d.id === id) && !document.querySelector('.native-vault-dialog[open]'), id, { timeout: 60000 }); await page.close();
  });
});
