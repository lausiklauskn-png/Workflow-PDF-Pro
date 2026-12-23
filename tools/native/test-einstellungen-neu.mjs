// Einstellungen im neuen Design (Bausitzung WPP-B5, 21.12.2026): native/native-einstellungen.js + .css.
// EINE Liste von Abschnitten (Zeile ≤ 52 px: Symbol · Titel · Zustand), ein Tipp klappt auf, nur einer offen, gemerkt; innen keine Kästen
// im Kasten, Erklärtexte hinter ⓘ, Knöpfe 28 px, Hauptknopf 32 px, Chips 24 px; Zustände rot „…?“ / grün ✓ (nie grün für Offenes);
// Handy 360 px: Vollbild-Blatt mit ‹ Zurück · Einstellungen · ×, kein Querrollen; jede Funktion bleibt erreichbar und tut etwas.
// Nur erfundene Testdaten. WWW=<Ordner> prüft ein anderes Bündel (Gegenprobe tools/native/gegenprobe-einstellungen-neu.mjs).
// TEIL=BC fährt nur diese Teile. FOTOS=1 legt Fotos in docs/vorschau/1.0.30/ ab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung, dokumenteEinlesen, WWW, VERSION } from './bibliothek-umgebung.mjs';
import { warteBis } from './warten.mjs';

const FOTO_ORT = join(root, 'docs/vorschau/1.0.30');
// Browser auf Deutsch (wie Klaus' Geräte): Datumsfelder zeigen dann tt.mm.jjjj statt mm/dd/yyyy. Chromium nimmt die Sprache der
// Bedienelemente aus LANGUAGE/LANG seines Prozesses (die Option locale stellt nur navigator.language und Intl um).
process.env.LANGUAGE = 'de'; process.env.LANG = 'de_DE.UTF-8';
async function foto(page, name) { if (!process.env.FOTOS) return; await mkdir(FOTO_ORT, { recursive: true }); await page.screenshot({ path: join(FOTO_ORT, name + '.png') }); }
const ALLE = ['ablage', 'angaben', 'sicherung', 'texterk', 'spracherk', 'quellen', 'copilot', 'ki', 'sprache', 'netz', 'erkennung', 'demo', 'updates', 'weiteres'];   // Reihenfolge nach Häufigkeit (HS-WPP)

async function einstAuf(page, { ueberFeld = false } = {}) {
  if (ueberFeld) { if (!(await page.evaluate(() => window.WPPBibliothek?.offen?.()))) await page.click('#wppMehr'); await page.click('#wppFeld [data-wpp-k="einst"]'); }
  else await page.evaluate(() => window.__wfpdf.dlg.einstellungen());
  await page.waitForSelector('.dlg.wpp-einst .wpp-es-liste', { timeout: 10000 });
  await page.waitForFunction(() => document.getElementById('wppSprache') && document.getElementById('wppTexterkennung') && (document.getElementById('stUpdatesKasten') || !window.Capacitor?.isNativePlatform?.()), null, { timeout: 10000 });
  await page.waitForTimeout(400);
}
async function einstZu(page) { await page.click('.dlg.wpp-einst .wpp-es-zu'); await page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst')); }
async function abschnitt(page, k) {
  if (await page.evaluate(k => window.WPPEinstellungen.offen() === k, k)) return;
  await page.click('#wppEs-' + k); await page.waitForFunction(k => !document.getElementById('wppEsRumpf-' + k).hidden, k); await page.waitForTimeout(150);
}
const zustand = (page, k) => page.evaluate(k => window.WPPEinstellungen.zustand(k), k);
/* Der Zustand folgt einer Änderung nach ~0,2 s (gebündelt); auf langsamen Rechnern später: warten, bis er da ist (höchstens 5 s), dann prüfen. */
async function warte(page, k, soll) {
  const quelle = soll instanceof RegExp ? soll.source : '^' + soll.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$';
  await page.waitForFunction(([k, q]) => new RegExp(q).test(window.WPPEinstellungen.zustand(k)?.text || ''), [k, quelle], { timeout: 5000 }).catch(() => {});
  return zustand(page, k);
}
const sichtbar = (page, sel) => page.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; }, sel);

/* Maße und Regeln im geöffneten Dialog (sichtbare Höhe = ohne durchsichtigen Rand der Tippfläche). */
function messen(page) {
  return page.evaluate(() => {
    const d = document.querySelector('.dlg.wpp-einst'), dr = d.getBoundingClientRect();
    const zu = e => { for (let x = e; x && x !== d; x = x.parentElement) { const s = getComputedStyle(x); if (s.display === 'none' || s.visibility === 'hidden' || x.hidden) return true; } return false; };
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !zu(e); };
    const durchsichtig = c => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);
    const sichtH = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); let h = r.height;
      if (durchsichtig(s.borderTopColor)) h -= parseFloat(s.borderTopWidth); if (durchsichtig(s.borderBottomColor)) h -= parseFloat(s.borderBottomWidth); return Math.round(h * 10) / 10; };
    const name = e => (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.split(' ').join('.') : '') + ' „' + (e.textContent || e.value || '').trim().slice(0, 30) + '“';
    const zeilen = [...d.querySelectorAll('.wpp-es:not([hidden]) > .wpp-es-zeile')].map(z => ({ k: z.parentElement.dataset.wppEs, h: z.getBoundingClientRect().height }));
    const steuer = [...d.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]):not([type=range]), .wpp-ocr-wahl label')].filter(vis).filter(e => !e.matches('.wpp-es-tipp'));
    const lang2 = e => { if (e.tagName !== 'BUTTON' || e.getBoundingClientRect().height > 52) return false; const w = e.style.cssText, hoehe = e.getBoundingClientRect().height; e.style.whiteSpace = 'nowrap'; const zuBreit = e.scrollWidth > e.clientWidth + 1, eine = e.getBoundingClientRect().height; e.style.cssText = w; return zuBreit && eine < hoehe; };   // zweizeilig nur, wenn der Text in einer Zeile über die volle Breite nicht passt
    const zuHoch = steuer.filter(e => sichtH(e) > 32.6 && !lang2(e)).map(e => name(e) + ' ' + sichtH(e));
    const normal = [...d.querySelectorAll('.knopf:not(.rot):not([data-wpp-es-haupt]), .pro-knopf:not([data-pro-haupt]):not([role=radio]), .wpp-es-rumpf button:not([data-pro-haupt]):not([data-wpp-es-haupt]):not([role=radio]):not(.pro-info)')]
      .filter(vis).filter(e => sichtH(e) < 26.5 || (sichtH(e) > 29.5 && !lang2(e))).map(e => name(e) + ' ' + sichtH(e));
    const haupt = [...d.querySelectorAll('.knopf.rot, [data-pro-haupt], [data-wpp-es-haupt]')].filter(vis).filter(e => sichtH(e) < 30.5 || (sichtH(e) > 33.5 && !lang2(e))).map(e => name(e) + ' ' + sichtH(e));
    const chips = [...d.querySelectorAll('.wpp-sr-wahl [role=radio], .wpp-ocr-wahl label')].filter(vis).filter(e => sichtH(e) < 24 || sichtH(e) > 25.5).map(e => name(e) + ' ' + sichtH(e));
    const tippZuKlein = [...d.querySelectorAll('.wpp-ocr-wahl label')].filter(vis).filter(e => e.getBoundingClientRect().height < 43.5).map(name);
    const offenErklaert = [...d.querySelectorAll('.pro-info-inhalt, .pro-ue-kurz, p.hinweis')].filter(vis)
      .filter(e => !e.matches('#stSpeicher, #stUpdatesStand, .einst-version') && !(e.children.length === 1 && e.firstElementChild.tagName === 'A') && !e.closest('.pro-info-inhalt:not([hidden])') ).map(name);
    const offenInfo = [...d.querySelectorAll('.pro-info-inhalt')].filter(vis).map(name);
    const ueber = [...d.querySelectorAll('*')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); return r.right > dr.right + 1 || r.left < dr.left - 1; }).map(name).slice(0, 5);
    const liste = d.querySelector('.wpp-es-liste');
    return { zeilen, zuHoch, normal, haupt, chips, tippZuKlein, offenErklaert, offenInfo, ueber, quer: document.documentElement.scrollWidth > innerWidth + 0.5 || liste.scrollWidth > liste.clientWidth + 1,
      offen: [...d.querySelectorAll('.wpp-es[data-offen]')].map(s => s.dataset.wppEs), rumpfOffen: [...d.querySelectorAll('.wpp-es-rumpf')].filter(r => !r.hidden).length,
      dlg: { x: dr.x, y: dr.y, b: dr.width, h: dr.height } };
  });
}
function regeln(m, wo) {
  for (const z of m.zeilen) assert.ok(z.h >= 28 && z.h <= 52.5, `${wo}: Abschnittszeile ${z.k} ${z.h} px (36/52)`);
  assert.deepEqual(m.zuHoch, [], `${wo}: kein Knopf/Feld höher als 32 px`);
  assert.deepEqual(m.normal, [], `${wo}: Knöpfe 28 px`);
  assert.deepEqual(m.haupt, [], `${wo}: Hauptknopf 32 px`);
  assert.deepEqual(m.chips, [], `${wo}: Auswahl als Chips 24 px`);
  assert.deepEqual(m.tippZuKlein, [], `${wo}: Tippfläche der Chips ≥ 44 px`);
  assert.deepEqual(m.ueber, [], `${wo}: nichts ragt aus dem Dialog`);
  assert.equal(m.quer, false, `${wo}: kein Querrollen`);
  assert.ok(m.offen.length <= 1 && m.rumpfOffen <= 1, `${wo}: höchstens ein Abschnitt offen: ${m.offen}`);
}
function zustandRegel(z, k) {
  assert.ok(z, 'Zustand fehlt: ' + k);
  if (z.art === 'gut') assert.ok(z.text.includes('✓') && !z.text.includes('?'), `${k}: grün nur mit ✓: ${z.text}`);
  if (z.art === 'offen') assert.ok(z.text.trim().endsWith('?') && !z.text.includes('✓'), `${k}: offen = rot mit „?“: ${z.text}`);
  if (z.text.includes('✓')) assert.equal(z.art, 'gut', `${k}: ✓ ist grün: ${z.text}`);
  if (z.text.trim().endsWith('?')) assert.equal(z.art, 'offen', `${k}: „?“ ist rot: ${z.text}`);
}
async function farbe(page, k) { return page.evaluate(k => getComputedStyle(document.querySelector(`[data-wpp-es="${k}"] .wpp-es-zustand`)).color, k); }

/* Je Abschnitt: aufklappen und die Funktion darin wirklich bedienen. */
let FOTO_ANGABEN = '';   // Foto des Abschnitts „Meine Angaben“ mit zwei erfundenen Personen (je Teil gesetzt)
async function bedienen(page, u, k) {
  await abschnitt(page, k);
  if (k === 'ablage') {
    assert.equal(await sichtbar(page, '#stSpeicher'), false, 'Ablage: Satz „Speicher“ hinter ⓘ');
    await page.click('[data-wpp-es="ablage"] .wpp-es-info .pro-info'); assert.ok(await sichtbar(page, '#stSpeicher'), 'Ablage: ⓘ zeigt den Satz');
    await page.click('[data-wpp-es="ablage"] .wpp-es-info .pro-info');
    assert.ok(await sichtbar(page, '#stNativeVault'), 'Ablage: der eine Knopf');
    assert.equal(await page.textContent('#stNativeVault'), 'Wo arbeitest du?', 'ohne Ablage: „Wo arbeitest du?“, nicht der Name des Abschnitts');
    await page.click('#stNativeVault'); await page.waitForSelector('.native-vault-dialog', { timeout: 5000 });
    await page.evaluate(() => { const v = document.querySelector('.native-vault-dialog'); v.close?.(); v.remove(); });
    assert.equal(await page.evaluate(() => [...document.getElementById('wppEsRumpf-ablage').children].filter(e => e.getClientRects().length).length), 1, 'Ablage: eine Zeile');
  } else if (k === 'angaben') {
    // Meine Angaben (native-angaben.js): grau „keine“, nach dem Eintragen grün „1 Person ✓“/„2 Personen ✓“, nach dem Entfernen wieder „keine“
    assert.deepEqual(await warte(page, 'angaben', 'keine'), { text: 'keine', art: 'neutral' }, 'Angaben: ohne Personen grau „keine“ (keine Pflicht)');
    const eintragen = async (rolle, vorname) => {
      await page.click('#wppAngaben [data-ang="neu"]'); await page.waitForSelector('#wppAngaben form');
      await page.selectOption('#wppAngaben form [name="rolle"]', rolle); await page.fill('#wppAngaben form [name="vorname"]', vorname); await page.fill('#wppAngaben form [name="name"]', 'Testfeld');
      regeln(await messen(page), 'Angaben: Formular offen');
      assert.equal(await page.evaluate(() => [navigator.language, new Intl.DateTimeFormat().format(new Date(2026, 11, 21))].join(' ')), 'de-DE 21.12.2026', 'Browser auf Deutsch: Datumsfeld tt.mm.jjjj');
      if (FOTO_ANGABEN && rolle === 'kind') await foto(page, FOTO_ANGABEN.replace('angaben', 'angaben-formular'));
      await page.click('#wppAngaben [data-ang="speichern"]'); await page.waitForSelector('#wppAngaben [data-ang-meld]');
    };
    await eintragen('ich', 'Mara');
    assert.deepEqual(await warte(page, 'angaben', '1 Person ✓'), { text: '1 Person ✓', art: 'gut' }, 'Angaben: eine Person');
    assert.equal(await farbe(page, 'angaben'), 'rgb(21, 128, 61)', 'eingetragen ist grün');
    await eintragen('kind', 'Lio');
    assert.deepEqual(await warte(page, 'angaben', '2 Personen ✓'), { text: '2 Personen ✓', art: 'gut' }, 'Angaben: zwei Personen');
    assert.equal(await page.locator('#wppAngaben [data-ang-person]').count(), 2);
    if (FOTO_ANGABEN) await foto(page, FOTO_ANGABEN);
    for (let i = 0; i < 2; i++) { await page.click('#wppAngaben [data-ang="auf"]'); await page.waitForSelector('#wppAngaben form'); await page.click('#wppAngaben [data-ang="entfernen"]'); await page.waitForFunction(n => document.querySelectorAll('#wppAngaben [data-ang-person]').length === n, 1 - i); }
    assert.deepEqual(await warte(page, 'angaben', 'keine'), { text: 'keine', art: 'neutral' }, 'Angaben: nach dem Entfernen wieder „keine“');
  } else if (k === 'sicherung') {
    assert.ok(await sichtbar(page, '#stSicherung'), 'Sicherung: Knopf');
    assert.ok(await sichtbar(page, '[data-wpp-es-zuletzt]'), 'Sicherung: letzte Sicherung genannt');
  } else if (k === 'quellen') {
    const vor = (await zustand(page, 'quellen')).text;
    await page.click('#wppSuchQuellen [data-wpp-quelle="netz"]');
    const nach = (await warte(page, 'quellen', /Netz/)).text; assert.notEqual(nach, vor, 'Quellen: Haken ändert den Zustand'); assert.match(nach, /Netz/);
    await page.click('#wppSuchQuellen [data-wpp-quelle="netz"]'); assert.equal((await warte(page, 'quellen', vor)).text, vor);
  } else if (k === 'spracherk') {
    assert.equal(await page.getAttribute('#wppSprache [data-sr="weg"][data-weg="google"]', 'aria-checked'), 'true');
    assert.equal((await zustand(page, 'spracherk')).text, 'Google');
    await page.click('#wppSprache .wpp-sr-testzeile [data-sr="test"]'); await page.waitForSelector('#wppSprache .wpp-sr-test:not([hidden])');
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]'); await page.waitForSelector('#wppSprache .wpp-sr-test', { state: 'hidden' });
    await page.click('#wppSprache [data-sr="sprech"][data-sp="ru"]');
    assert.equal((await warte(page, 'spracherk', 'Google · RU')).text, 'Google · RU', 'Zustand nennt die feste Sprache');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="auto"]'); assert.equal((await warte(page, 'spracherk', 'Google')).text, 'Google');
  } else if (k === 'texterk') {
    await page.click('#wppTexterkennung input[value="genau"]', { force: true }).catch(() => page.click('#wppTexterkennung label:has(input[value="genau"])'));
    assert.match((await warte(page, 'texterk', /Genau/)).text, /Genau/);
    assert.equal(await page.evaluate(() => localStorage.getItem('wfp_texterkennung_v1')), 'genau', 'Texterkennung: Wahl gemerkt');
    await page.click('#wppTexterkennung label:has(input[value="schnell"])'); await warte(page, 'texterk', /Schnell/);
    assert.equal(await page.evaluate(() => window.WFPLesekern.wahl()), 'schnell');
  } else if (k === 'netz') {
    await page.waitForSelector('#wppChefcode [data-pro-knopf="chefcode-chef"]', { timeout: 5000 }).catch(() => {});   // Modul 23 lädt nach dem Start
    assert.ok(await sichtbar(page, '#wppChefcode [data-pro-knopf="chefcode-chef"]'), 'Chefcode: „Ich bin der Chef“');
    await page.waitForSelector('#wppNetz [data-netz-an]', { state: 'visible', timeout: 5000 }).catch(() => {});
    assert.ok(await sichtbar(page, '#wppNetz [data-netz-an]'), 'Im Netz antworten: Schalter');
  } else if (k === 'ki') {
    await page.fill('#stKey', 'erfundener-probe-schluessel');
    assert.match((await warte(page, 'ki', /Mistral/)).text, /Mistral/);
    await page.fill('#stKey', ''); await warte(page, 'ki', 'aus');
    assert.ok(await sichtbar(page, '#stTest') && await sichtbar(page, '#stAnb') && await sichtbar(page, '#stUebMod'), 'KI: Felder und „Verbindung testen“');
    assert.equal(await sichtbar(page, '[data-wpp-es-ki-info]'), false, 'KI: Hinweise anfangs hinter ⓘ');
    await page.click('[data-wpp-es="ki"] .wpp-es-info .pro-info');
    assert.match(await page.innerText('[data-wpp-es-ki-info]'), /Ohne KI funktionieren/);
    await page.click('[data-wpp-es="ki"] .wpp-es-info .pro-info');
  } else if (k === 'sprache') {
    assert.ok(await sichtbar(page, '#stSprache'), 'Sprache: Knopf');
  } else if (k === 'erkennung') {
    await page.click('#stLin'); assert.match((await warte(page, 'erkennung', /aus/)).text, /aus/);
    await page.click('#stLin'); assert.match((await warte(page, 'erkennung', / an$/)).text, / an$/);
  } else if (k === 'updates') {
    const vor = u.fx.gefragt.check || 0; await page.click('#stUpdates');
    await page.waitForFunction(v => (document.getElementById('stUpdatesStand')?.textContent || '').includes(v), VERSION);
    assert.ok((u.fx.gefragt.check || 0) > vor, 'Updates: Prüfen fragt die Brücke');
    await warte(page, 'updates', 'aktuell'); assert.deepEqual(await zustand(page, 'updates'), { text: 'aktuell', art: 'neutral' }, 'aktuell ist grau, nicht grün');
  } else if (k === 'demo') {
    assert.ok(await sichtbar(page, '#wppDemo [data-pro-knopf="demo-oeffnen"]'), 'Demo: „Demo öffnen“');
    assert.equal((await zustand(page, 'demo')).text, 'aus');
  } else if (k === 'weiteres') {
    assert.ok(await sichtbar(page, '[data-wpp-es="weiteres"] a[href*="impressum"]'), 'Weiteres: Impressum & Datenschutz');
    assert.ok(await sichtbar(page, '[data-wpp-es="weiteres"] .native-verbund-eintrag #stNativeVerbundKarte'), 'Weiteres: Pro-App-Verbund (kleine Zeile)');
  }
}

test('A Bündel: Modul und Stil nach den Pro-Modulen, vor app.js; Kern unberührt', async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const bib = html.indexOf('native/native-bibliothek.js'), es = html.indexOf('native/native-einstellungen.js'), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(bib > 0 && es > bib && app > es, 'Reihenfolge: native-bibliothek.js, native-einstellungen.js, app.js');
  assert.match(html, /native\/native-einstellungen\.css\?v=/);
  const kern = await readFile(join(root, 'upstream/workflow-pdf/assets/app.js'), 'utf8');
  assert.match(kern, /function einstellungen\(\)/, 'der Kern baut den Dialog weiter selbst');
  assert.match(kern, /id="stSicherung"/, 'Anker der Pro-Module unverändert');
});

test('Einstellungen neu', async t => {
  const u = await umgebung(t);
  const teil = process.env.TEIL || '', sub = t.test.bind(t);
  t = { test: (name, fn) => sub(name, { skip: !!teil && !teil.includes(name[0]) }, fn) };

  await t.test('B 1280×800: eine Liste, Zeilen ≤ 52 px, alles zu, Erklärtexte hinter ⓘ, jeder Abschnitt öffnet allein und seine Funktion tut etwas', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800, locale: 'de-DE' });   // deutsche Browsersprache: Datumsfeld tt.mm.jjjj
    await einstAuf(page, { ueberFeld: true });
    const keys = await page.evaluate(() => [...document.querySelectorAll('.wpp-es:not([hidden])')].map(s => s.dataset.wppEs));
    assert.deepEqual(keys, ALLE, 'alle Abschnitte in der Liste');
    assert.equal(await page.evaluate(() => [...document.querySelector('.dlg.wpp-einst').children].filter(e => !e.matches('.wpp-es-kopf, .wpp-es-liste, .wpp-es-fuss, .wpp-es-alt')).length), 0, 'nichts liegt lose im Dialog');
    let m = await messen(page); regeln(m, '1280 zu');
    assert.deepEqual(m.offen, [], 'anfangs ist kein Abschnitt offen');
    assert.deepEqual(m.offenErklaert, [], 'keine offenen Erklärtexte');
    assert.equal(await page.evaluate(() => document.querySelectorAll('.dlg.wpp-einst .wpp-es-rumpf > .pro-kasten').length >= 5), true);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.dlg.wpp-einst .wpp-es-rumpf > .pro-kasten')].every(k => { const s = getComputedStyle(k); return parseFloat(s.borderLeftWidth) === 0 && parseFloat(s.borderRightWidth) === 0 && parseFloat(s.borderBottomWidth) === 0 && parseFloat(s.paddingLeft) === 0 && s.backgroundColor === 'rgba(0, 0, 0, 0)'; })), true, 'keine Kästen im Kasten (nur eine Trennlinie zwischen zwei Teilen)');
    for (const k of ALLE) zustandRegel(await zustand(page, k), k);
    await foto(page, 'einstellungen-liste-1280x800');
    // ⓘ in einer zugeklappten Zeile klappt den Abschnitt mit auf und zeigt die Erklärung
    await page.click('[data-wpp-es="texterk"] .wpp-es-info .pro-info');
    assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'texterk', 'ⓘ öffnet seinen Abschnitt');
    assert.match(await page.innerText('#wppTexterkennung .pro-info-inhalt'), /PaddleOCR/);
    await page.click('[data-wpp-es="texterk"] .wpp-es-info .pro-info'); await page.click('#wppEs-texterk');
    FOTO_ANGABEN = 'einstellungen-angaben-1280x800';
    for (const k of ALLE) {
      await bedienen(page, u, k);
      m = await messen(page); regeln(m, '1280 ' + k);
      assert.deepEqual(m.offen, [k], 'nur „' + k + '“ ist offen');
      assert.deepEqual(m.offenErklaert, [], 'keine offenen Erklärtexte in ' + k + ': ' + m.offenErklaert);
      if (k === 'ablage') await foto(page, 'einstellungen-tresor-1280x800');
      if (k === 'spracherk') await foto(page, 'einstellungen-spracherkennung-1280x800');
    }
    // ein zweiter Tipp klappt zu
    await page.click('#wppEs-weiteres'); assert.deepEqual((await messen(page)).offen, []);
    // Sicherung führt in den Sicherungsdialog (der Kern schließt die Einstellungen)
    await abschnitt(page, 'sicherung'); await page.click('#stSicherung');
    await page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst') && document.querySelector('#modals .dlg'));
    await page.evaluate(() => document.querySelectorAll('#modals .dlg-grund').forEach(g => g.remove()));
    // gemerkt: nach dem Neuladen ist derselbe Abschnitt wieder offen
    await einstAuf(page); await abschnitt(page, 'texterk'); await page.reload(); await page.waitForSelector('#wppLeiste .wpp-k');
    await einstAuf(page); assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'texterk', 'offener Abschnitt gemerkt');
    assert.ok(await sichtbar(page, '#wppTexterkennung [data-ocr-wahl]') || await sichtbar(page, '#wppTexterkennung label'));
    await einstZu(page);
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Handy 360×740: Vollbild-Blatt, Kopfzeile Zurück · Einstellungen · ×, Zurück schließt erst den Abschnitt, kein Querrollen', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740, vorher: { wpp_einst_offen_v1: '' }, locale: 'de-DE' });
    await einstAuf(page, { ueberFeld: true });
    let m = await messen(page); regeln(m, '360 zu');
    assert.ok(m.dlg.x <= 0.5 && m.dlg.y <= 0.5 && m.dlg.b >= 359.5 && m.dlg.h >= 739.5, 'Vollbild-Blatt: ' + JSON.stringify(m.dlg));
    for (const s of ['.wpp-es-zurueck', '.wpp-es-zu', '.wpp-es-kopf .wpp-es-h2']) assert.ok(await sichtbar(page, '.dlg.wpp-einst ' + s), 'Kopfzeile: ' + s);
    assert.match(await page.innerText('.dlg.wpp-einst .wpp-es-h2'), /Einstellungen/);
    assert.ok(await sichtbar(page, '.wpp-es-fuss [data-ok]') && await sichtbar(page, '.wpp-es-fuss [data-x]'), 'Speichern/Abbrechen unten');
    const fussUnten = await page.evaluate(() => document.querySelector('.wpp-es-fuss').getBoundingClientRect().bottom);
    assert.ok(fussUnten >= 739 && fussUnten <= 741, 'Fuß fest unten: ' + fussUnten);
    await foto(page, 'einstellungen-liste-360x740');
    FOTO_ANGABEN = 'einstellungen-angaben-360x740';
    for (const k of ALLE) { await bedienen(page, u, k); m = await messen(page); regeln(m, '360 ' + k); assert.deepEqual(m.offenErklaert, [], 'keine offenen Erklärtexte in ' + k); }
    await abschnitt(page, 'spracherk'); await foto(page, 'einstellungen-spracherkennung-360x740');
    await abschnitt(page, 'ablage'); await foto(page, 'einstellungen-tresor-360x740');
    await page.click('.dlg.wpp-einst .wpp-es-zurueck'); assert.deepEqual((await messen(page)).offen, [], 'Zurück schließt den Abschnitt');
    assert.ok(await page.evaluate(() => !!document.querySelector('.dlg.wpp-einst')), 'das Blatt bleibt offen');
    await page.click('.dlg.wpp-einst .wpp-es-zurueck'); await page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst'));
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D Zustände: Ablage? rot, Sicherung? rot → Gesichert ✓ grün, Update? rot mit Hauptknopf; nie grün für Offenes', async () => {
    u.fx.ueber = { check: () => ({ status: 'available', version: '1.0.30', installiert: '1.0.29' }) };
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    try {
      await dokumenteEinlesen(page, ['Grundsteuerbescheid 2026']);
      await page.evaluate(() => { localStorage.removeItem('wfpdf_sicherung_zuletzt'); localStorage.removeItem('wpp_update_still_v1'); });
      await einstAuf(page);
      const abl = await zustand(page, 'ablage'); assert.equal(abl.art, 'offen', 'ohne gewählte Ablage: offen'); assert.match(abl.text, /\?$/);
      assert.equal(await farbe(page, 'ablage'), 'rgb(179, 38, 30)', 'offen ist rot');
      await abschnitt(page, 'ablage'); assert.ok(await page.evaluate(() => document.getElementById('stNativeVault').hasAttribute('data-wpp-es-haupt')), '„Tresor & Ablage“ ist der Hauptknopf, solange offen');
      regeln(await messen(page), 'D ablage');
      const s1 = await zustand(page, 'sicherung'); assert.equal(s1.art, 'offen', 'Dokumente ohne Sicherung: offen'); assert.equal(s1.text, 'Sicherung?');
      await abschnitt(page, 'updates'); await page.click('#stUpdates'); await page.waitForSelector('#stUpdatesLaden');
      await page.waitForFunction(() => window.WPPEinstellungen.zustand('updates').art === 'offen');
      assert.match((await zustand(page, 'updates')).text, /1\.0\.30\?$/);
      regeln(await messen(page), 'D updates (Hauptknopf „Herunterladen“ 32 px)');
      for (const k of ALLE) zustandRegel(await zustand(page, k), k);
      await einstZu(page);
      await page.evaluate(() => localStorage.setItem('wfpdf_sicherung_zuletzt', new Date().toISOString()));
      await einstAuf(page);
      const s2 = await zustand(page, 'sicherung'); assert.equal(s2.art, 'gut'); assert.equal(s2.text, 'Gesichert ✓');
      assert.equal(await farbe(page, 'sicherung'), 'rgb(21, 128, 61)', 'erledigt ist grün');
      await einstZu(page);
      await page.evaluate(() => localStorage.setItem('wfpdf_sicherung_zuletzt', new Date(Date.now() - 20 * 864e5).toISOString()));
      await einstAuf(page); assert.equal((await zustand(page, 'sicherung')).art, 'offen', 'nach 20 Tagen wieder offen');
      for (const k of ALLE) zustandRegel(await zustand(page, k), k);
      await einstZu(page);
      assert.deepEqual(fehler, []);
    } finally { u.fx.ueber = null; await page.close(); }
  });

  await t.test('E Arabisch 360 px: von rechts nach links, eigene Titel, kein Querrollen, Abschnitte bedienbar', async () => {
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740, lang: 'ar', vorher: { wpp_einst_offen_v1: '' } });
    await einstAuf(page, { ueberFeld: true });
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.dlg.wpp-einst')).direction), 'rtl');
    assert.equal(await page.innerText('#wppEs-ablage .wpp-es-titel'), 'الخزنة والتخزين');
    const lage = await page.evaluate(() => { const z = document.querySelector('#wppEs-ablage'), t = z.querySelector('.wpp-es-titel').getBoundingClientRect(), s = z.querySelector('.wpp-es-zustand').getBoundingClientRect(); return { titel: t.right, zustand: s.right }; });
    assert.ok(lage.titel > lage.zustand, 'Titel rechts, Zustand links');
    regeln(await messen(page), 'AR zu');
    for (const k of ['ablage', 'spracherk', 'texterk', 'ki']) { await abschnitt(page, k); regeln(await messen(page), 'AR ' + k); }
    await foto(page, 'einstellungen-ki-ar-360x740');
    await einstZu(page);
    assert.deepEqual(fehler, []); await page.close();
  });

  /* Unterblätter: was aus den Einstellungen aufgeht, hat dieselben Regeln (Kopfzeile ‹ · Titel · ×, Knöpfe, ⓘ, Handy Vollbild) */
  const einstDa = page => page.evaluate(() => !!document.querySelector('.dlg.wpp-einst'));
  const ganzZu = async (page, wo) => { await page.waitForFunction(() => !document.querySelector('#modals .dlg, dialog[open]'), null, { timeout: 5000 }).catch(() => {}); assert.equal(await page.evaluate(() => document.querySelectorAll('#modals .dlg, dialog[open]').length), 0, wo + ': × schließt die Einstellungen ganz'); };
  const inListe = async (page, k, wo) => { await page.waitForFunction(k => !document.querySelector('.wpp-ub, #wppSprache .wpp-sr-blatt:not([hidden]), #wppSprache .wpp-sr-test:not([hidden])') && window.WPPEinstellungen.offen() === k, k, { timeout: 5000 }).catch(() => {}); assert.ok(await einstDa(page) && await sichtbar(page, '#wppEs-' + k), wo + ': ‹ geht zurück in die Liste'); };
  async function unterblatt(page, sel, breite, name) {
    await page.waitForSelector(sel + '.wpp-ub', { timeout: 10000 }); await page.waitForTimeout(250);
    const m = await page.evaluate(({ sel, breite }) => {
      const d = document.querySelector(sel), dr = d.getBoundingClientRect();
      const vis = e => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; for (let x = e; x && x !== d.parentElement; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return false; } return true; };
      const name = e => (e.id ? '#' + e.id : e.tagName) + ' „' + (e.textContent || '').trim().slice(0, 30) + '“';
      const kopf = d.querySelector(':scope > .wpp-ub-kopf');
      const lang2 = e => { if (e.tagName !== 'BUTTON' || e.getBoundingClientRect().height > 52) return false; const w = e.style.cssText, hoehe = e.getBoundingClientRect().height; e.style.whiteSpace = 'nowrap'; const zuBreit = e.scrollWidth > e.clientWidth + 1, eine = e.getBoundingClientRect().height; e.style.cssText = w; return zuBreit && eine < hoehe; };   // zweizeilig nur, wenn der Text in einer Zeile über die volle Breite nicht passt
      return {
        kopf: !!kopf && vis(kopf), titel: kopf?.querySelector('h2')?.textContent.trim() || '', zu: !!kopf?.querySelector('.wpp-ub-zu') && vis(kopf.querySelector('.wpp-ub-zu')),
        zurueck: !!kopf?.querySelector('.wpp-ub-zurueck') && vis(kopf.querySelector('.wpp-ub-zurueck')),
        hoch: [...d.querySelectorAll('button, select, input:not([type=checkbox]):not([type=radio]):not([type=file])')].filter(vis).filter(e => e.getBoundingClientRect().height > 32.6 && !lang2(e)).map(e => name(e) + ' ' + e.getBoundingClientRect().height),
        saetze: [...d.querySelectorAll('p')].filter(vis).filter(p => p.textContent.trim().length >= 70 && !/^\s*⚠/.test(p.textContent) && !p.id && !p.getAttribute('role') && !p.closest('.pro-info-inhalt, [role=status]') && !Object.keys(p.dataset).some(k => k !== 'keinUe')).map(name),
        kaesten: [...d.querySelectorAll('.pro-kasten')].filter(vis).filter(k => parseFloat(getComputedStyle(k).borderLeftWidth) > 0).length,
        quer: d.scrollWidth > d.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 0.5,
        rect: { x: dr.x, y: dr.y, b: dr.width, h: dr.height } };
    }, { sel, breite });
    const wo = name + ' ' + breite;
    assert.ok(m.kopf && m.titel && m.zu, wo + ': Kopfzeile mit Titel und ×: ' + JSON.stringify(m));
    assert.deepEqual(m.hoch, [], wo + ': kein Knopf/Feld höher als 32 px');
    assert.deepEqual(m.saetze, [], wo + ': lange Erklärsätze hinter ⓘ');
    assert.equal(m.kaesten, 0, wo + ': keine Kästen im Kasten');
    assert.equal(m.quer, false, wo + ': kein Querrollen');
    assert.ok(m.zurueck, wo + ': ‹ Zurück (auch breit, weil × alles schließt)');
    if (breite <= 600) { assert.ok(m.rect.x <= 0.5 && m.rect.b >= breite - 0.5 && m.rect.h >= 739, wo + ': Vollbild-Blatt ' + JSON.stringify(m.rect)); }
    else assert.ok(m.rect.b < breite - 100, wo + ': breit kein Vollbild');
    return m;
  }
  await t.test('G Unterblätter (Bibliothek sichern, Sprache der App, Tresor & Ablage, Wo liegt was?): Kopfzeile, Maße, ⓘ, Handy Vollbild; überall ‹ zurück in die Liste, × schließt die Einstellungen', async () => {
    for (const [breite, hoehe] of [[360, 740], [1280, 800]]) {
      const { page, fehler } = await u.seite({ breite, hoehe, vorher: { wpp_einst_offen_v1: '' } });
      // Bibliothek sichern
      await einstAuf(page); await abschnitt(page, 'sicherung'); await page.click('#stSicherung');
      await unterblatt(page, '#modals .dlg', breite, 'Bibliothek sichern');
      if (breite === 360) await foto(page, 'einstellungen-unterblatt-sichern-360x740');
      assert.equal(await page.evaluate(() => !!document.querySelector('#modals .dlg [data-wpp-ub-info]')), true, 'Einleitung hinter ⓘ');
      // Dateiwahl wie die App: Knopf „Datei wählen …“ + Name, kein Browser-Feld („Choose File“)
      assert.equal(await page.evaluate(() => [...document.querySelectorAll('#modals .dlg input[type=file]')].some(i => i.getBoundingClientRect().width > 2)), false, 'kein sichtbares Dateifeld');
      assert.equal((await page.textContent('#modals .dlg .wpp-ub-datei-knopf')).trim(), 'Datei wählen …');
      const hk = await page.evaluate(() => document.querySelector('#modals .dlg .wpp-ub-datei-knopf').getBoundingClientRect().height); assert.ok(hk >= 26.5 && hk <= 29.5, 'Knopf 28 px: ' + hk);
      assert.equal((await page.textContent('#modals .dlg .wpp-ub-datei-name')).trim(), 'keine Datei gewählt');
      await page.setInputFiles('#siDatei', { name: 'Erfundene-Sicherung.wfps', mimeType: 'application/octet-stream', buffer: Buffer.from('erfunden') });
      assert.equal((await page.textContent('#modals .dlg .wpp-ub-datei-name')).trim(), 'Erfundene-Sicherung.wfps');
      const [wahl] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.click('#modals .dlg .wpp-ub-datei-knopf')]);
      assert.ok(wahl, 'der Knopf öffnet die Dateiwahl');
      await page.click('#modals .dlg .wpp-ub-zurueck'); await inListe(page, 'sicherung', 'Bibliothek sichern ' + breite);
      await page.click('#stSicherung'); await page.waitForSelector('#modals .dlg.wpp-ub .wpp-ub-zu'); await page.click('#modals .dlg.wpp-ub .wpp-ub-zu'); await ganzZu(page, 'Bibliothek sichern ' + breite);
      // Nicht aus den Einstellungen geöffnet (Kachel „Sichern“): ‹/× schließen nur das Blatt, es gehen keine Einstellungen auf
      await page.waitForTimeout(2100); await page.evaluate(() => window.__wfpdf.dlg.sicherungDialog()); await page.waitForSelector('#modals .dlg.wpp-ub');
      assert.equal(await page.evaluate(() => 'wppUbListe' in document.querySelector('#modals .dlg.wpp-ub').dataset), false);
      await page.evaluate(() => document.querySelector('#modals .dlg.wpp-ub .wpp-ub-zurueck').click()); await ganzZu(page, 'Kachel „Sichern“ ' + breite);
      // Sprache der App
      await einstAuf(page); await abschnitt(page, 'sprache'); await page.click('#stSprache');
      await page.waitForFunction(() => document.querySelector('#modals .dlg .sprach-liste'));
      await unterblatt(page, '#modals .dlg-grund:last-child .dlg', breite, 'Sprache der App');
      const chip = await page.evaluate(() => document.querySelector('#modals .dlg .sprach-liste .wahl').getBoundingClientRect().height);
      assert.ok(chip >= 24 && chip <= 25.5, 'Sprachen als Chips 24 px: ' + chip);
      await page.click('#modals .dlg-grund:last-child .wpp-ub-zurueck'); await inListe(page, 'sprache', 'Sprache der App ' + breite);
      await page.click('#stSprache'); await page.waitForSelector('#modals .dlg.wpp-ub'); await page.click('#modals .dlg.wpp-ub .wpp-ub-zu'); await ganzZu(page, 'Sprache der App ' + breite);
      // Spracherkennung: „Modelle auf dem Gerät“ und „Erkennung testen“
      for (const [was, blatt] of [['modelle', '.wpp-sr-modelle'], ['test', '.wpp-sr-test']]) {
        await einstAuf(page); await abschnitt(page, 'spracherk');
        const auf = async () => { await page.click('#wppSprache .wpp-sr-testknopf[data-sr="' + was + '"]'); await page.waitForSelector('#wppSprache ' + blatt + ':not([hidden])'); };
        await auf(); await page.click('#wppSprache ' + blatt + ' .wpp-sr-rund:first-child'); await inListe(page, 'spracherk', was + ' ' + breite);
        await auf(); await page.click('#wppSprache ' + blatt + ' .wpp-sr-rund:last-child'); await ganzZu(page, was + ' ' + breite);
      }
      await einstAuf(page);
      // Tresor & Ablage, daraus „Wo liegt was?“
      await abschnitt(page, 'ablage'); await page.click('#stNativeVault');
      await unterblatt(page, 'dialog.native-vault-dialog[open]', breite, 'Tresor & Ablage');
      if (breite === 360) await foto(page, 'einstellungen-unterblatt-tresor-360x740');
      await page.click('dialog.native-vault-dialog[open] [data-wo-liegt-was]');
      await unterblatt(page, '#nativeWoLiegtWas', breite, 'Wo liegt was?');
      await page.click('#nativeWoLiegtWas .wpp-ub-zurueck'); await page.waitForFunction(() => !document.getElementById('nativeWoLiegtWas'));
      assert.equal(await page.evaluate(() => { const b = document.querySelector('dialog.native-vault-dialog[open] [data-vault="close"]'); return !!b && b.getBoundingClientRect().width === 0; }), true, '„Schließen“ verborgen, × reicht');
      await page.click('dialog.native-vault-dialog[open] .wpp-ub-zurueck'); await page.waitForFunction(() => !document.querySelector('dialog.native-vault-dialog'), null, { timeout: 5000 });   // ‹ tut, was „Schließen“ tat (zu und weg)
      await inListe(page, 'ablage', 'Tresor & Ablage ' + breite);
      // zwei Blätter übereinander: × schließt alles, auch die Einstellungen
      await page.click('#stNativeVault'); await page.waitForSelector('dialog.native-vault-dialog.wpp-ub[open]'); await page.click('dialog.native-vault-dialog[open] [data-wo-liegt-was]'); await page.waitForSelector('#nativeWoLiegtWas.wpp-ub');
      await page.click('#nativeWoLiegtWas .wpp-ub-zu'); await ganzZu(page, 'Wo liegt was? ' + breite);
      // zu ist es sofort; aus der Seite nimmt es erst das (spätere) close-Ereignis – kurz warten, dann gilt die Zusicherung
      await page.waitForFunction(() => !document.querySelector('dialog.native-vault-dialog'), null, { timeout: 5000 }).catch(() => {}); assert.equal(await page.locator('dialog.native-vault-dialog').count(), 0, 'Tresor-Fenster ganz weg');
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('F Unbekannter neuer Kasten (z. B. einer anderen Sitzung) landet in „Weiteres“ und bleibt bedienbar', async () => {
    const { page, fehler } = await u.seite({ breite: 1280, hoehe: 800 });
    await einstAuf(page);
    await page.evaluate(() => {
      const k = window.ProBedienung.kasten('wpp-probe-fremd', 'Probe-Kasten', { erklaerung: 'Erfundene Erklärung' });
      k.element.id = 'wppProbeFremd'; const b = window.ProBedienung.knopf('Probe tippen', { beiTipp: () => { window.__probeGetippt = true; } }); b.id = 'wppProbeKnopf'; k.rumpf.append(b);
      document.getElementById('stSicherung').parentElement.after(k.element);   // so hängen die Pro-Module ihre Kästen an
      const z = document.createElement('button'); z.id = 'wppProbeAnhang'; z.className = 'knopf'; z.textContent = 'Probe-Anhang'; document.getElementById('stSicherung').parentElement.append(z);   // so hängen andere einen Knopf an
    });
    await page.waitForFunction(() => document.getElementById('wppProbeFremd')?.closest('[data-wpp-es]')?.dataset.wppEs === 'weiteres');
    await page.waitForFunction(() => document.getElementById('wppProbeAnhang')?.closest('[data-wpp-es]')?.dataset.wppEs === 'weiteres');
    await abschnitt(page, 'weiteres'); await page.click('#wppProbeKnopf'); assert.equal(await page.evaluate(() => window.__probeGetippt), true);
    regeln(await messen(page), 'F');
    assert.equal(await page.evaluate(() => [...document.querySelector('.dlg.wpp-einst').children].filter(e => !e.matches('.wpp-es-kopf, .wpp-es-liste, .wpp-es-fuss, .wpp-es-alt')).length), 0);
    await einstZu(page);
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [breite, hoehe] of [[360, 740], [1280, 800]]) await t.test(`J Meine Angaben ${breite}×${hoehe}: „Speichern“ unten, ×, ‹, Esc und Abschnittswechsel sichern, „Abbrechen“ fragt, Entfernen mit „Rückgängig“`, async () => {
    const { page, fehler } = await u.seite({ breite, hoehe, vorher: { wpp_einst_offen_v1: '' }, locale: 'de-DE' });
    const F = '#wppAngaben form ', namen = () => page.evaluate(async () => (await window.WPPAngaben.lesen()).personen.map(p => p.vorname));
    const auf = async () => { await einstAuf(page, { ueberFeld: true }); await abschnitt(page, 'angaben'); await page.waitForSelector('#wppAngaben [data-ang="neu"], ' + F); };
    const neu = async v => { await page.click('#wppAngaben [data-ang="neu"]'); await page.waitForSelector(F); await page.fill(F + '[name="vorname"]', v); };
    const weg = () => page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst'), null, { timeout: 5000 });
    const erwarte = async (soll, wie) => { await warteBis(page, async n => (await window.WPPAngaben.lesen()).personen.length === n, soll.length, { frist: 10000 }).catch(() => {}); /* was wirklich da ist, zeigt der Vergleich */ assert.deepEqual(await namen(), soll, wie); };
    // Der Fuß-Knopf „Speichern“ nimmt die Person mit
    await auf(); await neu('Mara'); await page.fill(F + '[name="frei_wert_0"]', 'erfunden 1'); await page.click('.wpp-es-fuss [data-ok]'); await weg(); await erwarte(['Mara'], 'Fuß „Speichern“');
    assert.equal(await page.evaluate(async () => (await window.WPPAngaben.lesen()).personen[0].frei[0]?.wert), 'erfunden 1', 'Inhalt ohne Bezeichnung bleibt');
    // × sichert; Esc und Tipp daneben ebenso
    await auf(); await neu('Lio'); await page.click('.wpp-es-kopf .wpp-es-zu'); await weg(); await erwarte(['Mara', 'Lio'], '×');
    await auf(); await neu('Ida'); await page.keyboard.press('Escape'); await weg(); await erwarte(['Mara', 'Lio', 'Ida'], 'Esc');
    await page.waitForFunction(() => /Meine Angaben gespeichert/.test(document.getElementById('toast').textContent));
    // anderer Abschnitt, andere Person
    await auf(); await neu('Ole'); await page.click('#wppEs-sprache'); await erwarte(['Mara', 'Lio', 'Ida', 'Ole'], 'Abschnittswechsel');
    await abschnitt(page, 'angaben'); await page.click('#wppAngaben [data-ang-person]:nth-child(2) [data-ang="auf"]'); await page.waitForSelector(F); await page.fill(F + '[name="ort"]', 'Musterstadt');
    await page.click('#wppAngaben [data-ang-person]:nth-child(3) [data-ang="auf"]'); await page.waitForFunction(() => document.querySelector('#wppAngaben form [name="vorname"]')?.value === 'Ida');
    assert.equal(await page.evaluate(async () => (await window.WPPAngaben.lesen()).personen[1].ort), 'Musterstadt', 'andere Person angetippt');
    // „Abbrechen“ unten fragt: Verwerfen verwirft, Speichern speichert; ohne Änderung keine Frage
    await page.fill(F + '[name="ort"]', 'Nirgends'); await page.click('.wpp-es-fuss [data-x]'); await page.waitForSelector('.wpp-es-frage'); regeln(await messen(page), 'J Frage'); await foto(page, `einstellungen-angaben-frage-${breite}x${hoehe}`);
    await page.click('[data-wpp-frage="nein"]'); await weg(); assert.equal(await page.evaluate(async () => (await window.WPPAngaben.lesen()).personen[2].ort), '', 'Verwerfen');
    await auf(); await page.evaluate(() => document.querySelector('#wppAngaben [data-ang="abbrechen"]')?.click()); await neu('Uta'); await page.click('.wpp-es-fuss [data-x]'); await page.click('[data-wpp-frage="ja"]'); await weg(); await erwarte(['Mara', 'Lio', 'Ida', 'Ole', 'Uta'], 'Frage: Speichern');
    await auf(); await page.click('#wppAngaben [data-ang="neu"]'); await page.waitForSelector(F); await page.click('.wpp-es-fuss [data-x]'); await weg(); await erwarte(['Mara', 'Lio', 'Ida', 'Ole', 'Uta'], 'leere neue Person: keine Frage, nichts gespeichert');
    // Speichern geht nicht: Einstellungen bleiben offen, der Grund steht da, die Eingaben auch; über Esc geschlossen stehen sie beim nächsten Öffnen noch da
    await auf(); await page.evaluate(() => document.querySelector('#wppAngaben [data-ang="abbrechen"]')?.click()); await neu('Tom');
    await page.evaluate(() => { window.__setzen = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/wpp_angaben_v1/.test(k)) throw new Error('voll'); return window.__setzen.call(this, k, v); }; });
    for (const sel of ['.wpp-es-fuss [data-ok]', '.wpp-es-kopf .wpp-es-zu', '#wppAngaben [data-ang="speichern"]']) {
      await page.click(sel); await page.waitForTimeout(600);
      assert.equal(await page.inputValue(F + '[name="vorname"]').catch(() => ''), 'Tom', sel + ': Eingaben bleiben'); assert.match(await page.textContent('#wppAngaben [data-ang-hinweis]'), /Ließ sich nicht verschlüsselt speichern/, sel);
    }
    await page.keyboard.press('Escape'); await weg(); await page.waitForTimeout(300); await auf(); assert.equal(await page.inputValue(F + '[name="vorname"]').catch(() => ''), 'Tom', 'nach Esc noch da');
    await page.evaluate(() => { Storage.prototype.setItem = window.__setzen; }); await page.click('.wpp-es-fuss [data-ok]'); await weg(); await erwarte(['Mara', 'Lio', 'Ida', 'Ole', 'Uta', 'Tom'], 'danach gespeichert');
    // Entfernen: Hinweis mit „Rückgängig“, an derselben Stelle zurück
    await auf(); await page.click('#wppAngaben [data-ang-person]:nth-child(2) [data-ang="auf"]'); await page.waitForSelector(F); await page.click('#wppAngaben [data-ang="entfernen"]'); await erwarte(['Mara', 'Ida', 'Ole', 'Uta', 'Tom'], 'entfernt');
    assert.match(await page.textContent('#toast.an'), /Person entfernt.*Rückgängig/, 'Hinweis mit Rückgängig'); await page.waitForTimeout(400); if (breite < 600) assert.ok(await page.evaluate(() => document.querySelector('#toast.an').getBoundingClientRect().bottom <= document.querySelector('.wpp-es-fuss').getBoundingClientRect().top + 0.5), 'Hinweis verdeckt den Fuß nicht'); await foto(page, `einstellungen-angaben-rueckgaengig-${breite}x${hoehe}`);
    await page.click('#toast.an button'); await erwarte(['Mara', 'Lio', 'Ida', 'Ole', 'Uta', 'Tom'], 'Rückgängig'); assert.equal(await page.evaluate(async () => (await window.WPPAngaben.lesen()).personen[1].ort), 'Musterstadt');
    await einstZu(page); assert.deepEqual(fehler, []); await page.close();
  });

  /* Deutscher (in RU/AR auch englischer) Resttext über alle Abschnitte und Unterblätter: sichtbar, hinter ⓘ, title, aria-label, Platzhalter */
  const EIGEN = /^(Google|Android|Deutsch|English|Copilot ✦|Whisper|DEMO|EN|RU|AR|[a-z0-9]+(-[a-z0-9]+)+)$/;   // Eigennamen, Modellnamen, Sprachen in ihrer eigenen Sprache
  const DEUTSCH = /[äöüßÄÖÜ]|(^|[^\p{L}])(der|die|das|nicht|und|mit|für|ist|auf|ein|eine|wird|noch|Belegt|Dauerhafte|Antwortet|Anderen|Netz|Einstellungen|Ändern|Speichern|Zurück)($|[^\p{L}])/u;
  const texte = (page, sel) => page.evaluate(sel => {
    const l = new Set(), s = [...document.querySelectorAll(sel)].pop(); if (!s) throw new Error('fehlt: ' + sel);
    const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) { const e = w.currentNode.parentElement, x = w.currentNode.textContent.replace(/\s+/g, ' ').trim(); if (/\p{L}{2}/u.test(x) && !e.closest('style, script, [lang]:not(html)')) l.add(x); }
    for (const e of [s, ...s.querySelectorAll('*')]) for (const a of ['title', 'aria-label', 'aria-description', 'placeholder']) { const x = e.getAttribute(a); if (x && /\p{L}{2}/u.test(x) && !e.closest('[lang]:not(html)')) l.add(a + '=' + x); }
    return [...l]; }, sel);
  const reste = (liste, lang) => liste.filter(x => { const y = x.replace(/^(title|aria-label|aria-description|placeholder)=/, ''); if (EIGEN.test(y)) return false;
    const ohneNamen = y.replace(/[„“«»“”"][^„“«»“”"]*[„“«»“”"]/g, ' '); // Ordner- und Dateinamen in Anführungszeichen dürfen deutsch sein
    return DEUTSCH.test(ohneNamen) || (lang === 'ru' && !/\p{Script=Cyrillic}/u.test(y)) || (lang === 'ar' && !/\p{Script=Arabic}/u.test(y)); });
  await t.test('K Sprachen: kein deutscher Resttext in EN, RU, AR – alle Abschnitte, Unterblätter, im Browser und in der App; Wechsel im offenen Dialog', async () => {
    const TEXTE = (await import('node:vm')).runInNewContext('const window = {};' + await readFile(join(WWW, 'native/native-sprache-texte.js'), 'utf8') + ';window.WPPSpracheTexte'), sprache = await readFile(join(WWW, 'native/native-sprache.mjs'), 'utf8');
    const saetze = [...sprache.matchAll(/\bL\(\s*'((?:[^'\\]|\\.)*)'/g)].map(m => m[1]); assert.ok(saetze.length > 90);
    for (const s of saetze) for (const [l, schrift] of [['ru', /\p{Script=Cyrillic}|^\{0\}|Google/u], ['ar', /\p{Script=Arabic}/u]]) { assert.ok(TEXTE[l][s] && schrift.test(TEXTE[l][s]), `Spracherkennung ${l}: ${s}`); assert.deepEqual([...(TEXTE[l][s].match(/\{\d\}/g) || [])].sort(), [...(s.match(/\{\d\}/g) || [])].sort(), `Platzhalter ${l}: ${s}`); }
    for (const [lang, breite, hoehe] of [['en', 360, 740], ['en', 1280, 800], ['ru', 360, 740], ['ru', 1280, 800], ['ar', 360, 740], ['ar', 1280, 800]]) for (const appDa of [true, false]) {
      const wo = `${lang} ${breite} ${appDa ? 'App' : 'Browser'}`, { page, fehler } = await u.seite({ app: appDa, breite, hoehe, lang, vorher: { wpp_einst_offen_v1: '' } });
      await einstAuf(page); await page.waitForFunction(() => document.querySelector('#wppChefcode [data-pro-cc-lage]')?.dataset.proCcLage !== 'fehlt');
      for (const k of await page.evaluate(() => [...document.querySelectorAll('.wpp-es:not([hidden])')].map(s => s.dataset.wppEs))) { await abschnitt(page, k); assert.deepEqual(reste(await texte(page, `[data-wpp-es="${k}"]`), lang), [], `${wo}: ${k}`); if (!appDa) continue; const m = await messen(page); assert.deepEqual([m.ueber, m.quer], [[], false], `${wo}: ${k} passt in die Breite`); }
      for (const s of ['.wpp-es-kopf', '.wpp-es-fuss']) assert.deepEqual(reste(await texte(page, s), lang), [], `${wo}: ${s}`);
      if (appDa) {
        await abschnitt(page, 'ablage'); await page.click('#stNativeVault'); await page.waitForSelector('.native-vault-dialog.wpp-ub [data-wo-liegt-was]'); assert.deepEqual(reste(await texte(page, '.native-vault-dialog.wpp-ub'), lang), [], wo + ': Tresor & Ablage');
        await page.click('[data-wo-liegt-was]'); await page.waitForSelector('#nativeWoLiegtWas.wpp-ub'); assert.deepEqual(reste(await texte(page, '#nativeWoLiegtWas'), lang), [], wo + ': Wo liegt was?'); await foto(page, `wo-liegt-was-${lang}-${breite}x${hoehe}`);
        await page.click('#nativeWoLiegtWas .wpp-ub-zurueck'); await page.click('.native-vault-dialog.wpp-ub .wpp-ub-zurueck');
      }
      for (const [k, knopf, blatt] of [['sicherung', '#stSicherung', '.dlg.wpp-ub'], ['sprache', '#stSprache', '.dlg.wpp-ub']]) {
        if (!(await page.evaluate(() => !!document.querySelector('.dlg.wpp-einst')))) await einstAuf(page);
        await abschnitt(page, k); await page.click(knopf); await page.waitForSelector(blatt); await page.waitForTimeout(400); assert.deepEqual(reste(await texte(page, blatt), lang), [], `${wo}: ${knopf}`); await page.click(blatt + ' .wpp-ub-zurueck'); await page.waitForTimeout(200);
      }
      assert.deepEqual(fehler, [], wo); await page.close();
    }
    // Breitere Schrift (andere Geräte, größere Laufweite; der CI-Rechner hat eine breitere als hier): nichts rollt seitlich, kein ⓘ und kein Knopf abgeschnitten
    for (const lang of ['de', 'en', 'ru', 'ar']) {
      const { page, fehler } = await u.seite({ breite: 360, hoehe: 740, lang, vorher: { wpp_einst_offen_v1: '' } }); await page.addStyleTag({ content: '* { letter-spacing: .08em !important; }' });
      await einstAuf(page); await page.waitForFunction(() => document.querySelector('#wppChefcode [data-pro-cc-lage]')?.dataset.proCcLage !== 'fehlt');
      const breit = async (sel, wo) => assert.deepEqual(await page.evaluate(sel => { const d = [...document.querySelectorAll(sel)].pop(), r = d.getBoundingClientRect(), n = e => (e.id || e.className?.baseVal || e.className || e.tagName) + ' „' + e.textContent.trim().slice(0, 30) + '“';
        const da = [...d.querySelectorAll('*')].filter(e => e.getClientRects().length && e.getBoundingClientRect().width > 1);
        return [...da.filter(e => { const b = e.getBoundingClientRect(); return b.right > Math.min(r.right, innerWidth) + 1 || b.left < Math.max(r.left, 0) - 1; }).map(e => 'ragt heraus: ' + n(e)), ...da.filter(e => e.matches('button:not(.wpp-es-tipp), label') && e.scrollWidth > e.clientWidth + 1).map(e => 'abgeschnitten: ' + n(e)), ...da.filter(e => /auto|scroll/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1).map(e => 'rollt seitlich: ' + n(e))].slice(0, 6); }, sel), [], `breite Schrift ${lang}: ${wo}`);
      for (const k of await page.evaluate(() => [...document.querySelectorAll('.wpp-es:not([hidden])')].map(s => s.dataset.wppEs))) { await abschnitt(page, k); await breit('.dlg.wpp-einst', k); }
      await page.evaluate(() => window.WPPEinstellungen.oeffnen('angaben')); await page.click('#wppAngaben [data-ang="neu"]'); await page.waitForSelector('#wppAngaben form'); await breit('.dlg.wpp-einst', 'Angaben-Formular'); await page.click('#wppAngaben [data-ang="abbrechen"]');
      await abschnitt(page, 'spracherk'); for (const b of ['modelle', 'test']) { await page.click(`#wppSprache .wpp-sr-testknopf[data-sr="${b}"]`); await page.waitForTimeout(200); await breit('#wppSprache .wpp-sr-blattkopf:not([hidden] *)', 'Spracherkennung ' + b); await breit('.dlg.wpp-einst', 'Spracherkennung ' + b); await page.click(`#wppSprache :not([hidden]) > .wpp-sr-blattkopf [data-sr="${b}"]`); }
      await abschnitt(page, 'ablage'); await page.click('#stNativeVault'); await page.waitForSelector('.native-vault-dialog.wpp-ub [data-wo-liegt-was]'); await breit('.native-vault-dialog.wpp-ub', 'Tresor & Ablage'); await page.click('[data-wo-liegt-was]'); await page.waitForSelector('#nativeWoLiegtWas.wpp-ub'); await breit('#nativeWoLiegtWas', 'Wo liegt was?');
      await page.click('#nativeWoLiegtWas .wpp-ub-zurueck'); await page.click('.native-vault-dialog.wpp-ub .wpp-ub-zurueck');
      for (const [k, knopf] of [['sicherung', '#stSicherung'], ['sprache', '#stSprache']]) { if (!(await page.evaluate(() => !!document.querySelector('.dlg.wpp-einst')))) await einstAuf(page); await abschnitt(page, k); await page.click(knopf); await page.waitForSelector('.dlg.wpp-ub'); await page.waitForTimeout(400); await breit('.dlg.wpp-ub', knopf); await page.click('.dlg.wpp-ub .wpp-ub-zurueck'); await page.waitForTimeout(200); }
      assert.deepEqual(fehler, []); await page.close();
    }
    // Sprache im offenen Dialog wechseln: nach dem Sprachfenster stehen auch die Pro-Kästen in der neuen Sprache
    const { page, fehler } = await u.seite({ breite: 360, hoehe: 740, vorher: { wpp_einst_offen_v1: '' } }); await einstAuf(page); await page.waitForFunction(() => document.querySelector('#wppChefcode [data-pro-cc-lage]')?.dataset.proCcLage !== 'fehlt');
    await abschnitt(page, 'sprache'); await page.click('#stSprache'); await page.click('.sprach-liste [data-sp="ru"]'); await page.click('.dlg.wpp-ub .wpp-ub-zurueck'); await page.waitForTimeout(700);
    assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'sprache', 'derselbe Abschnitt bleibt offen');
    for (const k of ALLE) { await abschnitt(page, k); assert.deepEqual(reste(await texte(page, `[data-wpp-es="${k}"]`), 'ru'), [], 'nach dem Wechsel: ' + k); }
    assert.equal(await page.locator('.dlg.wpp-einst').count(), 1); assert.deepEqual(fehler, []); await page.close();
  });

  for (const [breite, hoehe] of [[360, 740], [1280, 800]]) await t.test(`L Meine Angaben ${breite}×${hoehe}: App geht in den Hintergrund und wird beendet, die Eingabe ist gesichert; Formular bleibt, „Abbrechen“ stellt zurück`, async () => {
    const { page, fehler } = await u.seite({ breite, hoehe, vorher: { wpp_einst_offen_v1: '' }, locale: 'de-DE' });
    const F = '#wppAngaben form ', personen = () => page.evaluate(async () => (await window.WPPAngaben.lesen()).personen.map(p => p.vorname + '/' + p.ort)), roh = () => page.evaluate(() => localStorage.getItem('wpp_angaben_v1'));
    const auf = async () => { await einstAuf(page, { ueberFeld: true }); await abschnitt(page, 'angaben'); };
    const weg = async da => { await page.evaluate(da => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (da ? 'visible' : 'hidden') }); document.dispatchEvent(new Event('visibilitychange')); }, da); await page.waitForTimeout(400); };
    await auf(); await page.click('#wppAngaben [data-ang="neu"]'); await page.waitForSelector(F); await weg(false); assert.equal(await roh(), null, 'leeres Formular: nichts gesichert'); await weg(true);
    await page.fill(F + '[name="vorname"]', 'Mara'); await page.fill(F + '[name="ort"]', 'Musterstadt'); await weg(false);
    assert.deepEqual(await personen(), ['Mara/Musterstadt'], 'im Hintergrund gesichert'); assert.ok(!(await roh()).includes('Mara'), 'verschlüsselt');
    assert.equal(await page.inputValue(F + '[name="vorname"]'), 'Mara', 'Formular bleibt offen'); assert.equal(await page.evaluate(() => document.activeElement?.name), 'ort', 'Schreibstelle bleibt'); assert.ok(!(await page.evaluate(() => document.getElementById('toast').classList.contains('an'))), 'kein Hinweis');
    await weg(true); await page.fill(F + '[name="ort"]', 'Neustadt'); await weg(false); await weg(true); assert.deepEqual(await personen(), ['Mara/Neustadt'], 'weiter getippt: dieselbe Person');
    // „Abbrechen“ im Formular nimmt das im Hintergrund Gesicherte wieder zurück
    await page.click('#wppAngaben [data-ang="abbrechen"]'); await page.waitForSelector(F, { state: 'detached' }); assert.deepEqual(await personen(), [], 'Abbrechen: neue Person wieder weg');
    // beendet: neu laden, ohne etwas zu tippen
    await page.click('#wppAngaben [data-ang="neu"]'); await page.fill(F + '[name="vorname"]', 'Lio'); await weg(false); await page.reload(); await page.waitForSelector('#wppLeiste .wpp-k'); assert.deepEqual(await personen(), ['Lio/'], 'nach dem Neustart da');
    // vorhandene Person: „Verwerfen“ im Fuß stellt den alten Stand her, „Speichern“ behält den neuen
    await auf(); await page.click('#wppAngaben [data-ang="auf"]'); await page.fill(F + '[name="ort"]', 'Irgendwo'); await weg(false); await weg(true); assert.deepEqual(await personen(), ['Lio/Irgendwo']);
    await page.click('.wpp-es-fuss [data-x]'); await page.click('[data-wpp-frage="nein"]'); await page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst')); await page.waitForTimeout(300); assert.deepEqual(await personen(), ['Lio/'], 'Verwerfen: alter Stand');
    await auf(); await page.click('#wppAngaben [data-ang="auf"]'); await page.fill(F + '[name="ort"]', 'Musterstadt'); await weg(false); await weg(true); await page.click('.wpp-es-fuss [data-ok]'); await page.waitForFunction(() => !document.querySelector('.dlg.wpp-einst')); assert.deepEqual(await personen(), ['Lio/Musterstadt'], 'Speichern');
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [breite, hoehe] of [[360, 740], [1280, 800]]) await t.test(`H ${breite}×${hoehe} Einstellungen gleich nach dem Start: der Chefcode-Kasten zeichnet sich nach, sobald Modul 23 da ist`, async () => {
    const { page, fehler } = await u.seite({ breite, hoehe, vorher: { wpp_einst_offen_v1: '' }, locale: 'de-DE' });
    await page.waitForFunction(() => !!window.SbkimRendezvous);
    await page.evaluate(() => { window.__rdv = window.SbkimRendezvous; window.SbkimRendezvous = undefined; });   // Stand kurz nach dem Start
    await einstAuf(page, { ueberFeld: true }); await abschnitt(page, 'netz');
    assert.equal(await page.getAttribute('#wppChefcode [data-pro-cc-lage]', 'data-pro-cc-lage'), 'fehlt', 'noch nicht geladen');
    assert.deepEqual(await zustand(page, 'netz'), { text: '…', art: 'neutral' }, 'solange es lädt: neutral, nicht „eigenes Netz“');
    assert.equal(await sichtbar(page, '#wppChefcode [data-pro-knopf="chefcode-chef"]'), false);
    await page.evaluate(() => { window.SbkimRendezvous = window.__rdv; });
    await page.waitForSelector('#wppChefcode [data-pro-knopf="chefcode-chef"]', { timeout: 5000 }).catch(() => {});
    assert.ok(await sichtbar(page, '#wppChefcode [data-pro-knopf="chefcode-chef"]'), 'Knopf erscheint ohne neues Öffnen');
    assert.equal((await warte(page, 'netz', 'öffentlich')).text, 'öffentlich');
    await page.click('#wppChefcode [data-pro-knopf="chefcode-chef"]'); await page.fill('#wppChefcode [data-pro-cc-pin]', '1234'); await page.waitForTimeout(900);
    assert.equal(await page.inputValue('#wppChefcode [data-pro-cc-pin]'), '1234', 'danach zeichnet nichts mehr über die Eingabe');
    await einstZu(page); assert.deepEqual(fehler, []); await page.close();
  });

  for (const breite of [360, 1000]) await t.test(`N ${breite} px Einstellungen gibt es nur einmal: ein zweiter Aufruf öffnet kein rohes Kern-Fenster, sondern springt zum Abschnitt`, async () => {
    const { page, fehler } = await u.seite({ breite, hoehe: 800, vorher: { wpp_einst_offen_v1: '' }, locale: 'de-DE' });
    // Wächter: in jedem gezeichneten Bild nachsehen, ob ein Fenster des Kerns roh zu sehen ist
    await page.evaluate(() => { window.__roh = 0; const sieh = () => { for (const s of document.querySelectorAll('#modals .dlg #stAnb')) { const g = s.closest('.dlg-grund'); if (!g.classList.contains('wpp-einst-grund') && getComputedStyle(g).visibility !== 'hidden') window.__roh++; } requestAnimationFrame(sieh); }; sieh(); });
    // Auch im Augenblick vor dem Umbau ist es unsichtbar
    assert.equal(await page.evaluate(() => { window.__wfpdf.dlg.einstellungen(); return getComputedStyle(document.querySelector('#modals .dlg-grund')).visibility; }), 'hidden', 'roh nie sichtbar');
    await page.waitForSelector('.dlg.wpp-einst .wpp-es-liste'); await abschnitt(page, 'ki'); await page.fill('#stKey', 'erfunden-123');
    const eins = async (was) => { await page.waitForTimeout(250); assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('#modals .dlg-grund').length, document.querySelectorAll('#stAnb').length, window.__roh]), [1, 1, 0], was); };
    await page.evaluate(() => window.__wfpdf.dlg.einstellungen()); await eins('zweiter Aufruf über den Kern');
    assert.equal(await page.inputValue('#stKey'), 'erfunden-123', 'Eingetipptes bleibt'); assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'ki', 'der offene Abschnitt bleibt');
    await page.evaluate(() => document.getElementById('btnEinst').click()); await eins('zweiter Aufruf über das Zahnrad');
    await page.evaluate(() => window.WPPEinstellungen.zeigen('spracherk')); await eins('zeigen() bei offenen Einstellungen'); assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'spracherk', 'springt zum Abschnitt');
    // Escape schließt genau dieses eine Fenster, danach geht es wieder normal auf
    // Kasten, der erst nach dem Öffnen dazukommt: zeigen() öffnet ihn trotzdem (vorher nur die Liste)
    await einstZu(page); await page.evaluate(() => window.WPPEinstellungen.zeigen('spracherk')); await page.waitForFunction(() => window.WPPEinstellungen.offen() === 'spracherk', null, { timeout: 5000 });
    // Haken samt Beschriftung ≥ 24 px; Lizenzen der Texterkennung nur hinter ⓘ
    for (const k of ['quellen', 'netz', 'erkennung', 'texterk']) { await page.evaluate((k) => window.WPPEinstellungen.oeffnen(k), k); await page.waitForTimeout(250);
      const m = await page.evaluate(() => ({ klein: [...document.querySelectorAll('.wpp-einst input[type=checkbox]')].filter((c) => c.getClientRects().length).map((c) => (c.closest('label') || c).getBoundingClientRect()).filter((r) => Math.min(r.width, r.height) < 24).length, n: [...document.querySelectorAll('.wpp-einst input[type=checkbox]')].filter((c) => c.getClientRects().length).length, liz: /Apache-2\.0/.test(document.querySelector('.wpp-einst').innerText), da: /Apache-2\.0/.test(document.querySelector('.wpp-einst').textContent) }));
      assert.equal(m.klein, 0, k + ': Haken unter 24 px'); if (k === 'texterk') assert.deepEqual([m.liz, m.da], [false, true], 'Lizenzen hinter ⓘ'); else assert.ok(m.n > 0, k + ' ohne Haken'); }
    await einstZu(page); await page.evaluate(() => window.WPPEinstellungen.zeigen('sicherung')); await eins('zeigen() bei geschlossenen Einstellungen');
    assert.equal(await page.evaluate(() => window.WPPEinstellungen.offen()), 'sicherung'); await einstZu(page); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('O Speicher: verständliche Angabe statt „Belegt … darf löschen“ (App mit und ohne Ordner, Browser)', async () => {
    const lies = async (page) => { await einstAuf(page); await abschnitt(page, 'ablage'); if (!(await sichtbar(page, '#stSpeicher'))) await page.click('[data-wpp-es="ablage"] .wpp-es-info .pro-info'); await page.waitForFunction(() => document.getElementById('stSpeicher').textContent.length > 20); await page.waitForTimeout(500); return page.textContent('#stSpeicher'); };
    let { page, fehler } = await u.seite({ breite: 360, hoehe: 740, locale: 'de-DE' });
    const stell = (frei, caches) => page.evaluate(([frei, caches]) => { window.Capacitor.Plugins.WorkflowFiles.speicher = async () => ({ frei }); navigator.storage.estimate = async () => ({ usage: 13.9e6 + caches, quota: 1e10, usageDetails: { indexedDB: 13.9e6, caches } }); }, [frei, caches]);
    await stell(41.2e9, 249e6); let s = await lies(page);
    assert.match(s, /^Deine Dokumente belegen 13,9 MB, frei auf dem Gerät: 41,2 GB\. Dazu Modelle und App-Vorrat: 249 MB\./); assert.match(s, /deinstallierst oder ihre Daten löschst/); assert.match(s, /weniger als etwa 2 GB frei/); assert.match(s, /„Wo arbeitest du\?“/);
    assert.doesNotMatch(s, /Belegt:|Browser|nicht zugesagt/); await einstZu(page);
    await stell(1.4e9, 0); s = await lies(page); assert.match(s, /^⚠ Auf dem Gerät ist wenig Platz frei\./, 'wenig Platz steht zuerst da'); await einstZu(page);
    for (const [l, muster] of [['en', /^⚠ There is little free space/], ['ru', /Ваши документы занимают 13,9 МБ/], ['ar', /تشغل مستنداتك/]]) { await page.evaluate(l => window.WFP.Sprache.setzen ? window.WFP.Sprache.setzen(l) : (document.documentElement.lang = l), l); await page.waitForTimeout(200); s = await lies(page); assert.match(s, muster, l); await einstZu(page); }
    assert.deepEqual(fehler, []); await page.close();
    ({ page, fehler } = await u.seite({ app: false, locale: 'de-DE' })); s = await lies(page);
    assert.match(s, /^Deine Dokumente belegen/); assert.match(s, /Der Browser (hat zugesagt, sie nicht von selbst zu löschen|darf sie löschen, wenn auf dem Gerät kaum noch Platz ist)/); assert.deepEqual(fehler, []); await page.close();
  });

  for (const breite of [360, 1000]) await t.test(`P ${breite} px Speicher fast voll: ruhiger Hinweis über der Bibliothek, einmal je Woche, nur wenn Dokumente nur im App-Speicher liegen`, async () => {
    const auf = async (frei, { doks = true, vorher = {}, state = null } = {}) => { u.fx.ueber = state ? { state } : null; const { page, fehler } = await u.seite({ breite, hoehe: 800, locale: 'de-DE', vorher });
      await page.evaluate((frei) => { window.Capacitor.Plugins.WorkflowFiles.speicher = async () => ({ frei }); }, frei); if (doks) { await dokumenteEinlesen(page, ['Musterbrief']);
        if (await page.evaluate(() => document.getElementById('sc-ed').classList.contains('on'))) { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(1800); assert.equal(await page.evaluate(() => localStorage.getItem('wpp_speicher_hinweis_v1')), vorher.wpp_speicher_hinweis_v1 || null, 'im Dokument: nichts, auch nicht als gezeigt gemerkt'); await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on')); } }
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(2200); return { page, fehler, da: await page.locator('#wppSpeicherHinweis').count() }; };
    try {
      let r = await auf(1.8e9); assert.equal(r.da, 1, 'unter 3 GB: Hinweis'); const h = r.page.locator('#wppSpeicherHinweis');
      assert.match(await h.innerText(), /^Der Gerätespeicher ist fast voll \(noch 1,8 GB frei\)\. Dann kann der Speicher dieser App geräumt werden, auch deine Dokumente\./); assert.ok(await sichtbar(r.page, '#wppSpeicherHinweis'));
      assert.deepEqual(await h.locator('button').allInnerTexts(), ['Jetzt sichern', 'Ablage wählen', '×']);
      await r.page.evaluate(() => window.__wfpdf.dlg.sicherungErinnerung?.()); assert.equal(await sichtbar(r.page, '#sicherungErinnerung'), false, 'kein zweiter Kasten mit „Jetzt sichern“');
      assert.ok(await r.page.evaluate(() => [...document.querySelectorAll('#wppSpeicherHinweis, #wppSpeicherHinweis *')].every(e => { const b = e.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth; })), 'ganz im Bild');
      if (process.env.FOTOS) await r.page.screenshot({ path: join(root, 'docs/vorschau/1.0.32', `speicher-fast-voll-${breite}.png`) });
      await h.locator('button', { hasText: 'Ablage wählen' }).click(); await r.page.waitForSelector('.native-vault-dialog'); assert.equal(await r.page.locator('#wppSpeicherHinweis').count(), 0);
      const wann = Number(await r.page.evaluate(() => localStorage.getItem('wpp_speicher_hinweis_v1'))); assert.ok(Date.now() - wann < 60000, 'gemerkt'); assert.deepEqual(r.fehler, []); await r.page.close();
      r = await auf(1.8e9); await r.page.click('#wppSpeicherHinweis button.rot'); await r.page.waitForSelector('#siErstellen'); await r.page.close();
      for (const [was, frei, opt] of [['genug Platz', 3.5e9, {}], ['vor drei Tagen gezeigt', 1.8e9, { vorher: { wpp_speicher_hinweis_v1: String(Date.now() - 3 * 864e5) } }], ['keine Dokumente', 1.8e9, { doks: false }]]) { r = await auf(frei, opt); assert.equal(r.da, 0, was + ': kein Hinweis'); await r.page.close(); }
      r = await auf(1.8e9, { vorher: { wpp_speicher_hinweis_v1: String(Date.now() - 8 * 864e5) } }); assert.equal(r.da, 1, 'nach acht Tagen wieder'); await r.page.close();
    } finally { u.fx.ueber = null; }
  });
});
