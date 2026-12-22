// Dritte Abnahme (22.12.2026): kein deutscher Resttext in EN/RU/AR – Bibliothek, Dokument, Ausgabe, Markieren/Filter, Seitenraster,
// Zusammenführen, Stapel prüfen; sichtbarer Text und Vorlesetexte (aria-label, title, placeholder, aria-description), 360 und 1280.
// Erkennung: jede Ansicht wird erst auf Deutsch gesammelt. Steht in einer anderen Sprache genau derselbe Text, oder kommt ein deutsches
// Wort vor („Page 1 löschen“), ist es Resttext. Namen des Nutzers sind Kunstwörter und werden herausgenommen. Eigene Mitschrift:
// WFP_ZEIGE=1 druckt alle Funde. Einstellungen prüft eine eigene Probe (B3). Aufruf: npm run test:sprachen (braucht WFP_CHROMIUM).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { umgebung, dokumenteEinlesen } from './bibliothek-umgebung.mjs';
import { root } from './prepare-web.mjs';

const DOKS = ['Zqa Vex', 'Zqb Vex'], ORDNER = 'Zqo Vex', STAPEL = 'Zqs Vex.pdf';
// gleich in allen Sprachen: Marken, Kürzel, Fachwörter
const GLEICH = /^(OCR|PDF( …)?|\+ ?PDF|ZIP|HTML|QR(-Code)?|Copilot|Workflow( Pro| PDF Pro)?|Work|flow|Pro|Version [\d.]+|Mycel|SBKIM.*|Google|Android|Tab|DE|EN|RU|AR|Deutsch|English|Русский|العربية|\W*)$/;
const GLEICH_JE = { en: /^(Text|Name|Filter|Zoom|Form|Orange|Stapel|Version|Scan|Foto|Demo|Video|OCR.*|Container|Tools?|Status)$/, ru: /^$/, ar: /^$/ };
const DEUTSCH = /[äöüßÄÖÜ]|(^|[^\p{L}])(der|das|und|nicht|Seiten?|von|für|ist|zum|zur|eine?[nmr]?|auf|aus|löschen|Dokumente?|Ordner|wird|werden|oder|mit|Bibliothek|Datei(en)?|Feld(er|ern)?|Anderen|antworten|geprüft|Breite|Stapel|Briefe?)(?=$|[^\p{L}])/u;

function sammeln() {
  const aus = [], sicht = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const weg = e => e.closest('#seiten, #sbkim-root, [id^="sbkim-"], script, style, noscript, .toast:not(.an)');
  const wo = e => { let s = e.tagName.toLowerCase(); for (let x = e; x; x = x.parentElement) if (x.id) { s = '#' + x.id + ' ' + s; break; } return s + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ')[0] : ''); };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const p = w.currentNode.parentElement, t = w.currentNode.nodeValue.replace(/\s+/g, ' ').trim(); if (/\p{L}{2}|S\. ?\d|\d S\./u.test(t) && p && !weg(p) && sicht(p)) aus.push(['text', t, wo(p)]); }
  for (const e of document.querySelectorAll('[aria-label],[title],[placeholder],[aria-description]')) { if (weg(e) || !sicht(e)) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'aria-description']) { const t = (e.getAttribute(a) || '').replace(/\s+/g, ' ').trim(); if (/\p{L}{2}/u.test(t)) aus.push([a, t, wo(e)]); } }
  return aus;
}
/* „Zuletzt aufgeteilt“: beide Knöpfe ganz zu sehen (bei 360 waren sie abgeschnitten – Text umgebrochen in fester Höhe) */
const abgeschnitten = page => page.evaluate(() => [...document.querySelectorAll('.wpp-stapel-liste button')].filter(b => { const r = b.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth || b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1; }).map(b => b.textContent + ' ' + Math.round(b.getBoundingClientRect().width) + '×' + b.clientHeight + '/' + b.scrollHeight));
const ohneNamen = t => t.replace(/Zq\w Vex(\.pdf)?/g, '').replace(/\s+/g, ' ').trim();

/** Fährt alle Ansichten ab; ruft nach jeder ansicht(name). Nur sprachunabhängige Wege (Kennungen). */
async function rundgang(page, ansicht) {
  const ruhe = (ms = 250) => page.waitForTimeout(ms), js = f => page.evaluate(f);
  await ansicht('Bibliothek');
  await page.locator('#dokGitter > .dok .wpp-dok-mehr').first().click(); await ruhe(); await ansicht('Bibliothek: Karte offen'); await page.locator('#dokGitter > .dok .wpp-dok-mehr').first().click();
  await js(() => { if (!WPPBibliothek.offen()) document.getElementById('wppMehr').click(); }); await ruhe(); await ansicht('Bibliothek: Feld'); await js(() => { if (WPPBibliothek.offen()) document.getElementById('wppMehr').click(); });
  await page.click('#wppOrdnerWahl'); await ruhe(); await ansicht('Bibliothek: Ordner-Blatt'); await page.click('#wppOrdnerBlatt .ordner-chip[data-o="o-1"]'); await ruhe();
  await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerMehr'); await ruhe(); await ansicht('Bibliothek: Ordner-Menü'); await page.keyboard.press('Escape');
  await page.click('#wppSort'); await ruhe(); await ansicht('Bibliothek: Sortieren'); await page.click('#wppSort');
  await page.click('#wppOrdnerWahl'); await page.click('#wppOrdnerBlatt .ordner-chip[data-o="alle"]'); await ruhe();
  // Stapel prüfen: Start mit „Zuletzt aufgeteilt“
  await js(() => document.querySelector('[data-stapel-start]').click()); await page.waitForSelector('#wppStapel [data-stapel-zurueck]'); await ruhe(); await ansicht('Stapel prüfen'); await page.click('[data-stapel-zu]');
  // Dokument (3 Seiten, im Ordner)
  await js(() => __wfpdf.oeffneDok(__wfpdf.S.docs.find(d => d.pages.length === 3).id)); await page.waitForSelector('#wppDokKopf'); await page.waitForSelector('#wppWzLeiste'); await ruhe(900); await ansicht('Dokument');
  await js(() => { const z = document.querySelector('[data-dok-zustand]'); if (z && !z.hidden) z.click(); }); await ruhe(); await ansicht('Dokument: Zustand'); await js(() => { const z = document.querySelector('[data-dok-zustand]'); if (z && !z.hidden) z.click(); });
  await js(() => { document.getElementById('edFlaeche').scrollTop = 500; }); await ruhe(150); await ansicht('Dokument: Blättern');
  await js(() => document.querySelector('[data-leiste-breiter]').click()); await ruhe(); await ansicht('Dokument: Werkzeuge mit Beschreibung'); await js(() => document.querySelector('[data-leiste-breiter]').click());
  for (const g of ['markieren', 'ausfuellen', 'ausgabe']) { await js(`document.querySelector('#wppWzLeiste [data-gruppe="${g}"]').click()`); await page.waitForSelector('#wppUnter'); await ruhe(400); await ansicht('Dokument: Gruppe ' + g);
    if (g === 'markieren') { await js(() => document.querySelector('#wppUnter [data-werkzeug="filter"]').click()); await page.waitForSelector('#wppFilter'); await ruhe(); await ansicht('Dokument: Filter'); await js(() => document.querySelector('#wppUnter [data-werkzeug="radieren"]').click()); await ruhe(); await ansicht('Dokument: Radieren, Meldung'); }
    if (g === 'ausgabe') { await js(() => document.querySelector('[data-ausgabe-info]').click()); await ruhe(); await ansicht('Dokument: Ausgabe, Erklärung'); }
    await js(`document.querySelector('#wppWzLeiste [data-gruppe="${g}"]').click()`); await ruhe(); }
  // Seitenraster, danach Seite vormerken zum Löschen
  await js(() => document.querySelector('#wppWzLeiste [data-gruppe="seiten"]').click()); await page.waitForSelector('#wppSeiten [data-seite-weg]'); await ruhe(400); await ansicht('Seitenraster');
  await js(() => document.querySelector('#wppSeiten [data-seite-weg]').click()); await ruhe(); await ansicht('Seitenraster: Seite gelöscht'); await js(() => document.querySelector('[data-seiten-ab]').click()); await ruhe();
  // Zusammenführen leer und gefüllt, Wahl aus der Bibliothek
  await js(() => WPPDokument.zusammenUmschalten(true)); await page.waitForSelector('.zf-container'); await ruhe(); await ansicht('Zusammenführen: leer');
  await js(() => WPPDokument.zusammenMit([__wfpdf.S.docs.find(d => d.pages.length === 3).id])); await page.waitForSelector('.zf-container [data-zf-weg]'); await ruhe(); await js(() => document.querySelector('[data-zf-info]').click()); await ruhe(); await ansicht('Zusammenführen: gefüllt');
  await js(() => document.querySelector('[data-zf-pdf-waehlen]')?.click()); await page.waitForSelector('#wppZfWahl'); await ruhe(); await ansicht('Zusammenführen: Wahl'); await js(() => document.querySelector('[data-zf-wahl-zu]').click());
}
async function vorbereiten(u, w, h, lang) {
  const { page, fehler } = await u.seite({ breite: w, hoehe: h, lang });
  await dokumenteEinlesen(page, DOKS); await page.click('[data-sich-spaeter]').catch(() => {});
  await page.evaluate(async ([ordner, stapel]) => {
    const L = PDFLib, p = await L.PDFDocument.create(); for (let i = 0; i < 3; i++) p.addPage([595, 842]).drawText('Zq ' + i, { x: 50, y: 700 });
    await WFP.DB.put('folders', { id: 'o-1', name: ordner });
    await __wfpdf.importDateien([new File([await p.save()], 'Zqc Vex.pdf', { type: 'application/pdf' })], null, { still: true });
    const d = __wfpdf.S.docs.find(x => x.pages.length === 3); d.folderId = 'o-1'; await WFP.DB.put('docs', d);
    // ein abgelegter Stapel (erfunden) im Speicher der Stapel-Aufträge → „Zuletzt aufgeteilt“
    const db = await new Promise((ok, nein) => { const r = indexedDB.open('WPPStapel1', 1); r.onupgradeneeded = () => { r.result.createObjectStore('auftraege', { keyPath: 'id' }); r.result.createObjectStore('dateien', { keyPath: 'id' }); r.result.createObjectStore('seiten', { keyPath: 'k' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => nein(r.error); });
    await new Promise(ok => { const x = db.transaction('auftraege', 'readwrite'); x.objectStore('auftraege').put({ id: 'zq1', name: stapel + ' ' + stapel + ' ' + stapel, stand: 'abgelegt', angelegt: '2026-01-01', teileIds: ['a', 'b', 'c'], briefe: [], n: 9 }); x.oncomplete = ok; }); db.close();
  }, [ORDNER, STAPEL]);
  await page.reload(); await page.waitForSelector('#dokGitter .dok'); await page.waitForSelector('#wppOrdnerWahl'); await page.waitForTimeout(500);
  return { page, fehler };
}

test('Sprachen: kein deutscher Resttext außerhalb der Einstellungen', async t => {
  const u = await umgebung(t), nurSprache = process.env.NUR_SPRACHE || '', nurBreite = +(process.env.NUR_BREITE || 0);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    if (nurBreite && nurBreite !== w) continue;
    const deutsch = new Set(), ansichten = [];
    { const { page, fehler } = await vorbereiten(u, w, h, 'de');
      await rundgang(page, async n => { ansichten.push(n); if (n === 'Stapel prüfen') assert.deepEqual(await abgeschnitten(page), [], 'de: Knöpfe abgeschnitten'); for (const [, s] of await page.evaluate(sammeln)) deutsch.add(ohneNamen(s)); });
      assert.deepEqual(fehler, []); await page.close(); }
    assert.ok(deutsch.size > 150 && ansichten.length >= 18, 'Probe trifft den Fall: ' + deutsch.size + ' deutsche Texte in ' + ansichten.length + ' Ansichten');
    for (const lang of ['en', 'ru', 'ar']) {
      if (nurSprache && nurSprache !== lang) continue;
      await t.test(`${lang} ${w}: ${ansichten.length} Ansichten`, async () => {
        const { page, fehler } = await vorbereiten(u, w, h, lang), funde = new Map(), englisch = new Set();
        await rundgang(page, async n => {
          if (n === 'Stapel prüfen') {
            assert.deepEqual(await abgeschnitten(page), [], 'Knöpfe abgeschnitten');
          }
          for (const [art, roh, wo] of await page.evaluate(sammeln)) { const s = ohneNamen(roh); if (!/\p{L}{2}|S\. ?\d|\d S\./u.test(s) || GLEICH.test(s) && !/S\. ?\d/.test(s) || GLEICH_JE[lang].test(s)) continue;
            if (lang !== 'en' && /[A-Za-z]{3}/.test(s) && /\s/.test(s) && !/\p{Script=Cyrillic}|\p{Script=Arabic}/u.test(s)) englisch.add(s);
            if (deutsch.has(s) || DEUTSCH.test(s) || /(^|\s)S\. ?\d|\d S\./.test(s)) { const k = art + ': ' + s; if (!funde.has(k)) funde.set(k, n + ' · ' + wo); } }
          if (process.env.FOTOS && lang !== 'en' && ['Dokument', 'Dokument: Gruppe ausgabe', 'Seitenraster', 'Stapel prüfen'].includes(n)) { await mkdir(join(root, 'docs/vorschau/1.0.30'), { recursive: true }); await page.screenshot({ path: join(root, 'docs/vorschau/1.0.30', `sprache-${lang}-${n.replace(/\W+/g, '-').toLowerCase()}-${w}x${h}.png`) }); }
        });
        const liste = [...funde].map(([k, wo]) => k + '   ← ' + wo);
        if (process.env.WFP_ZEIGE && lang !== 'en') console.log('Englisch in ' + lang + ': ' + [...englisch].join(' | '));
        if (process.env.WFP_ZEIGE) console.log(`\n== ${lang} ${w}: ${liste.length}\n` + liste.join('\n'));
        assert.equal(liste.length, 0, `deutscher Resttext (${lang}, ${w}): ` + liste.slice(0, 12).join(' | '));
        assert.deepEqual([...englisch], [], 'englischer Resttext in ' + lang);
        assert.deepEqual(fehler, []); await page.close();
      });
    }
  }
});
