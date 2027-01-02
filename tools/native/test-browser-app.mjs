// Browser-App „Workflow PDF“ an der Stelle der einfachen App (Klaus, 28.12.2026; docs/BROWSER-APP.md): Bau und Name, Logo, Dokumente der alten App, Wechsel des
// Dienstes, Rückweg, Übernahme aus der Pro-Web-Version. Echter Chromium unter der echten Adresse (umgelenkt), nur erfundene Dokumente. TEIL=AB… wählt.
import { inDerSeite } from './bibliothek-umgebung.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import * as U from './browser-umgebung.mjs';
import { root, digest } from './prepare-web.mjs';
import { FREI, ARTEN, preparePwa } from './prepare-pwa.mjs';
const TEIL = process.env.TEIL || '', teil = b => !TEIL || TEIL.includes(b), { bis, einlesen, abzug, roh, APP, PROWEB, NACHBAR } = U;
const text = (o, p) => readFile(join(o, p), 'utf8'), pw = 'wpp-web:WorkflohPDF1', aktiv = p => bis(p, () => navigator.serviceWorker.controller?.state === 'activated', null, 'Dienst aktiv');
const namen = p => p.evaluate(() => __wfpdf.S.docs.map(d => d.name).sort());
const laedt = p => bis(p, async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, null, 'neuer Dienst fertig geladen');
/** neue App im Vordergrund. Die Weiche (native/web/tor.js) wartet nur kurz auf den neuen Dienst; auf einem überlasteten Rechner bleibt es dann bei diesem Öffnen noch bei der alten App (CI 02.01.2027). Ob sie rechtzeitig umschaltet, prüfen die eigenen Fälle. */
async function neuOeffnen(u, k) { const p = await u.oeffne(k); let a = await u.art(p); for (let n = 0; a !== 'neu' && n < 3; n++) { if (!n) await laedt(p); await laden(p); a = await u.bereit(p); } assert.equal(a, 'neu'); return p; }
/** Neu laden; übernimmt mittendrin ein neuer Dienst, lädt die Seite selbst noch einmal und bricht dieses Laden ab */
const laden = p => p.reload().catch(e => { if (!/ERR_ABORTED|interrupted|detached/i.test(e.message)) throw e; });
/** Rückweg: 'alt' = die alte App steht da · 'wartet' = noch einmal die neue, aber ganz und unter ihrem eigenen Dienst; der alte ist geladen und kommt beim nächsten Öffnen (docs/BROWSER-APP.md) */
const ALTE = () => !window.WPPWeb && !!window.__wfpdf && !document.querySelector('meta[name="wpdf-dienst"]');
async function zurueck(p) {
  let seit = 0; for (const ende = Date.now() + 25000; Date.now() < ende; await p.waitForTimeout(200)) {
    const s = await p.evaluate(async () => (!window.__wfpdf ? '' : !document.querySelector('meta[name="wpdf-dienst"]') ? 'alt' : window.WPPWebSchicht && window.WPPUebernahme && (await navigator.serviceWorker.getRegistration())?.waiting?.state === 'installed' ? 'wartet' : '')).catch(() => '');
    if (s === 'alt') return s; if (s !== 'wartet') seit = 0; else if (!seit) seit = Date.now(); else if (Date.now() - seit > 5000) return s;
  }
  throw new Error('nicht eingetreten: alte App übernimmt');
}
const uebernommen = p => bis(p, () => window.WPPUebernahme?.fertig, null, 'Übernahme fertig');
const BILD = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
/** Voller Bestand wie von Hand: zwei Ordner, PDFs, Unterschrift, eigene Feldart, Sprache, ein Rest im Notstand des Kerns */
async function voll(p, zeichen) {
  const a = await einlesen(p, ['nebenkosten-2025.pdf', 'praxis-termin.pdf'], 'Wohnung ' + zeichen), b = await einlesen(p, ['formular-musikschule-ausgefuellt.pdf'], 'Schule ' + zeichen);
  await p.evaluate(async ({ b, BILD, zeichen }) => {
    await WFP.dbAendern(WFP.DB, 'docs', b, d => { d.fields = [{ id: 'f1', type: 'text', page: 0, x: 10, y: 10, w: 30, h: 3, label: 'Name', value: 'Mara Testfeld ' + zeichen }, { id: 'f2', type: 'unterschrift', page: 0, x: 10, y: 60, w: 30, h: 5, label: 'Unterschrift', value: BILD }]; });
    __wfpdf.EINST.feldVorlagen = [{ id: 'v-' + zeichen, name: 'Feldart ' + zeichen, type: 'text', b: 100, h: 14 }]; __wfpdf.EINST.sortierung = 'erstellt'; __wfpdf.einstSpeichern(); await __wfpdf.ladeBibliothek();
  }, { b: b[0], BILD, zeichen });
  return { alle: [...a, ...b], brief: a[0], formular: b[0] };
}
const notstand = (k, vor, id) => roh(k, ({ vor, id }) => localStorage.setItem(vor + 'wfpdf_notstand_v1', JSON.stringify({ id, updatedAt: '2999-01-01T00:00:00.000Z', name: 'zuletzt getippt', fields: [{ id: 'n1', type: 'text', page: 0, x: 5, y: 5, w: 20, h: 3, label: '', value: 'letzte Zeichen' }] })), { vor, id });

if (teil('A')) test('A Bau: www/ bleibt gleich, Name ohne „Pro“, geteilte Speichernamen vollständig, Dateien für andere Apps weiter da', async () => {
  // die Namen, die der Kern wirklich benutzt, müssen alle frei sein – ein vergessener stünde in der neuen App leer da
  const alles = (await Promise.all((await readdir(join(U.ALT, 'assets'))).filter(n => n.endsWith('.js')).map(n => text(U.ALT, 'assets/' + n)))).join('\n');
  const benutzt = new Set([...alles.matchAll(/['"`](wfpdf_\w+_v\d+|wfpdf_sicherung_\w+|wfp_\w+_v\d+|WorkflohPDF\w*1)['"`]/g)].map(m => m[1])); assert.ok(benutzt.size >= 14, [...benutzt].join());
  for (const n of [...benutzt, 'sbkim_workflowpdf', 'sbkim_geraetename', 'workfloh-pdf-geteilt', 'workfloh-pdf-modell-v1', 'transformers-cache']) assert.ok(FREI.test(n), 'nicht geteilt: ' + n);
  for (const n of ['WPPStapel1', 'wpp_angaben_v1', 'WPP-Demo-v1:WorkflohPDF1', 'workfloh-pdf-v140', 'sbkim_andereapp', 'sbkim_rdv_pending_andere', 'umzug']) assert.ok(!FREI.test(n), 'zu Unrecht geteilt: ' + n);
  const m = JSON.parse(await text(U.NEU, 'manifest.webmanifest')); assert.deepEqual([m.name, m.short_name, m.id], ['Workflow PDF', 'Workflow PDF', '/Workflow-PDF/']);
  const v = JSON.parse(await text(U.NEU, 'version.json')); assert.deepEqual([v.version, v.stand], [ARTEN.browser.version, JSON.parse(await text(root, 'package.json')).version]); assert.ok(+v.cache.split('-v')[1] > 140, 'höher als die alte App');
  assert.deepEqual(m.icons.map(i => i.purpose + i.sizes).sort(), ['any192x192', 'any512x512', 'maskable192x192', 'maskable512x512']); assert.equal(new Set(m.icons.map(i => i.src)).size, 4);
  // Modul 24 anderer Apps und die WorkFlohs laden diese Dateien von hier; die Karten auf dem Marktplatz das Symbol
  for (const d of ['assets/reinigung.js', 'vendor/pdfjs/pdf.min.js', 'vendor/pdfjs/pdf.worker.min.js', 'vendor/tesseract/tesseract.min.js']) assert.equal(digest(await readFile(join(U.NEU, d))), digest(await readFile(join(U.ALT, d))), d);
  // Nichts trägt noch den alten Namen; „Pro“ steht nur in Texten, die es ohne Tresor (nur Android/Windows) nie zu sehen gibt
  const NUR_APP = /^native\/(native-(pro-verbund|tresorordner|wo-liegt-was|tresor-befund|verbund-karte|vault|sicherung)|native-bundle)\b/;
  for (const d of await readdir(U.NEU, { recursive: true })) { if (!/^(native\/.*\.(js|mjs)|[^/]+\.(html|webmanifest|json))$/.test(d)) continue; const s = await text(U.NEU, d); assert.ok(!s.includes(ARTEN.pro.name), d + ' nennt „Workflow PDF Pro“'); if (NUR_APP.test(d)) continue;
    for (const l of s.matchAll(/(['"])(?:(?!\1|\\|\n).|\\.)*?\bPro\b(?:(?!\1|\\|\n).|\\.)*?\1/g)) if (/[a-zа-яع] /i.test(l[0]) && !/tresor|vault|сейф|папк|خزن|مجلد|android|folder|aplikacj|'Private Brain Pro'/i.test(l[0])) assert.fail(d + ': ' + l[0].slice(0, 160)); }
});

if (teil('S')) test('S Datenschutz: die geänderten Sätze stehen da und stimmen – KI-Übersetzung nur verdeckt, Dokumente unverschlüsselt im Browser, frühere Kopie bleibt', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(), d = await k.newPage(); await d.goto(APP + 'impressum.html'); const s = await d.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  for (const x of ['steht unten unter Weitere Funktionen.', 'was die App über die Punkte oben hinaus tut', 'Was Abschnitt 4a zum Klartext in der Web-Version sagt, gilt hier nicht.', 'Dokumente und noch nicht abgelegte Stapel aus „Stapel prüfen“ liegen unverschlüsselt im Speicher dieses Browsers.', 'Die frühere Kopie bleibt dort liegen.']) assert.ok(s.includes(x), 'fehlt: ' + x);
  assert.equal(await d.locator('h2#pro').innerText(), 'Weitere Funktionen'); await d.close();
  const p = await u.oeffne(k), [id] = await einlesen(p, ['praxis-termin.pdf']); const m = await p.evaluate(async () => { for (let i = 0; i < 100 && !(window.WFP.kiMaske && window.WFP.kiMaske.verdecken); i++) await new Promise(r => setTimeout(r, 100)); return (await WFP.kiMaske.verdecken(['Sehr geehrte Frau Mara Testfeld, Ihre IBAN DE89 3704 0044 0532 0130 00 liegt vor.'], { zweck: 'seite', dok: 'x', von: 'de', nach: 'en' })).texte.join(' '); });
  assert.doesNotMatch(m, /Testfeld|0532/); assert.match(m, /⟦/);
  assert.equal(await roh(k, async id => { const d = await new Promise(r => { const q = indexedDB.open('WorkflohPDF1'); q.onsuccess = () => r(q.result); }), f = await new Promise(r => { const q = d.transaction('files').objectStore('files').get(id); q.onsuccess = () => r(q.result); }); return new TextDecoder().decode(new Uint8Array(f.bytes).slice(0, 5)); }, id), '%PDF-', 'liegt lesbar da, so steht es im Text');
});

if (teil('L')) test('L Logo: Grund weiß bis zum Rand, kein farbiger Punkt außerhalb des Kreises, richtige Größe', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(), p = await k.newPage(); await p.goto(NACHBAR);
  for (const [n, kante, anteil] of [['icon-512.png', 512, .96], ['icon-192.png', 192, .96], ['apple-touch-icon.png', 180, .96], ['favicon-64.png', 64, .96], ['favicon-32.png', 32, .96], ['icon-512-maskable.png', 512, .8], ['icon-192-maskable.png', 192, .8]]) {
    const m = await p.evaluate(async src => { const i = new Image(); i.src = src; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d'); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, i.width, i.height).data, r = i.width / 2; let weit = 0, rand = 255, alpha = 255, rot = 0;
      for (let y = 0; y < i.height; y++) for (let q = 0; q < i.width; q++) { const o = (y * i.width + q) * 4, hell = Math.min(d[o], d[o + 1], d[o + 2]); alpha = Math.min(alpha, d[o + 3]); if (hell < 235) weit = Math.max(weit, Math.hypot(q + .5 - r, y + .5 - r)); if (!q || !y || q === i.width - 1 || y === i.height - 1) rand = Math.min(rand, hell); if (d[o] > 180 && d[o + 1] < 60 && d[o + 2] < 60) rot++; }
      return { b: i.width, h: i.height, weit: weit / i.width * 2, rand, alpha, rot: rot / i.width / i.height }; }, APP + 'icons/' + n);
    assert.deepEqual([m.b, m.h, m.rand, m.alpha], [kante, kante, 255, 255], n + JSON.stringify(m)); assert.ok(m.weit <= anteil + 2 / kante && m.weit > anteil - .05 - 2 / kante, `${n}: Figur reicht bis ${(m.weit * 100).toFixed(1)} % (soll ${anteil * 100})`); assert.ok(m.rot > .015, n + ': kein roter Floh');
    t.diagnostic(`${n}: Durchmesser ${(m.weit * 100).toFixed(1)} % der Kante, Rand ${m.rand}`);
  }
});

const sucheRein = () => { const l = new Set(), R = /\bPro\b|Pro-|PDF Pro/, w = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT); let n; while ((n = w.nextNode())) { if (n.nodeType === 3) { if (!/^(SCRIPT|STYLE)$/.test(n.parentElement.tagName) && R.test(n.nodeValue)) l.add(n.nodeValue.trim().slice(0, 200)); } else for (const a of n.attributes) if (/^(title|aria-label|placeholder|alt|content|value|aria-description)$/.test(a.name) && R.test(a.value)) l.add(a.value.slice(0, 200)); } return [...l]; };
if (teil('N')) test('N Name: in keinem Fenster „Pro“, in vier Sprachen, auch Impressum und Hilfe', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU;
  await Promise.all(['de', 'en', 'ru', 'ar'].map(async lang => {
    const k = await u.profil({ lang }), funde = [], p = await u.oeffne(k); let n = 0; await p.evaluate(l => localStorage.setItem('wfpdf_sprache_v1', JSON.stringify({ lang: l, gewaehlt: true })), lang); await p.reload(); await u.bereit(p); assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const s = async wo => { n++; for (const x of await p.evaluate(sucheRein)) funde.push(wo + ': ' + x); }, zu = () => p.evaluate(() => document.querySelectorAll('#modals .dlg-grund').forEach(x => x.remove()));
    await s('Start'); assert.match(await p.innerText('#wppMarkeName'), /^Workflow\s*PDF$/); assert.match(await p.title(), /^Workflow PDF /); await einlesen(p, ['stapel-3-briefe.pdf']); await p.click('#wppMehr'); await p.waitForTimeout(200); await s('Feld'); await p.keyboard.press('Escape');
    await p.evaluate(() => { __wfpdf.dlg.einstellungen(); }); await p.waitForSelector('.dlg.wpp-einst .wpp-es-liste');
    for (const a of await p.evaluate(() => [...document.querySelectorAll('.wpp-es:not([hidden])')].map(x => x.dataset.wppEs))) { await p.evaluate(a => WPPEinstellungen.oeffnen(a), a); await p.waitForTimeout(120); await p.evaluate(() => document.querySelectorAll('.dlg.wpp-einst .wpp-es-rumpf [aria-expanded="false"]').forEach(b => b.click())); await p.waitForTimeout(60); await s('Einstellungen ' + a); }
    assert.match(await p.evaluate(() => { const e = document.querySelector('[data-einst-version]'); return e.textContent + getComputedStyle(e, '::after').content; }), lang === 'de' ? /2\.\d+\.\d+" · Stand 1\.0\.\d+"/ : /2\.\d+\.\d+" · 1\.0\.\d+"/);
    await zu(); for (const d of ['hilfe', 'erklaervideo', 'sicherungDialog', 'installHinweis', 'spracheWaehlen', 'bedeutungDialog', 'neuerOrdner', 'scanStarten']) { await p.evaluate(d => { void __wfpdf.dlg[d]?.(); }, d); await p.waitForTimeout(250); await s(d); await zu(); }
    await p.reload(); await u.bereit(p); await p.evaluate(() => __wfpdf.oeffneDok(__wfpdf.S.docs[0].id)); await p.waitForSelector('#wppWzLeiste'); await s('Dokument'); await inDerSeite(p, () => WPPCopilot.auf({})); await p.waitForTimeout(900); await s('Copilot');
    for (const h of ['impressum.html', 'sicherheit.html']) { await p.goto(APP + h); await s(h); }
    assert.deepEqual([...new Set(funde)], [], lang); assert.ok(n > 25, n + ' Fenster'); assert.deepEqual(p.__fehler, []); await k.close();
  }));
});

if (teil('B')) test('B Voller Bestand der alten App: nach dem Wechsel ist alles da, Datei für Datei; auch Unterschrift, Feldarten, Sprache und zuletzt Getipptes', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k); assert.equal(await u.art(p), 'alt'); await aktiv(p);
  const b = await voll(p, 'A'); await p.evaluate(() => localStorage.setItem('wfpdf_sprache_v1', JSON.stringify({ lang: 'en', gewaehlt: true }))); await p.close(); await notstand(k, '', b.brief); const vor = await abzug(k, 'WorkflohPDF1');
  u.f.app = U.NEU; p = await neuOeffnen(u, k); assert.equal(await p.evaluate(() => document.documentElement.lang), 'en');
  assert.deepEqual(await namen(p), ['formular-musikschule-ausgefuellt', 'praxis-termin', 'zuletzt getippt']);
  assert.deepEqual(await p.evaluate(() => [__wfpdf.S.ordner.map(f => f.name).sort(), __wfpdf.EINST.feldVorlagen.map(v => v.name), __wfpdf.EINST.sortierung]), [['Schule A', 'Wohnung A'], ['Feldart A'], 'erstellt']);
  await p.evaluate(id => __wfpdf.oeffneDok(id), b.formular); await p.waitForSelector('#seiten img.usbild'); assert.match(await p.innerText('#seiten'), /Mara Testfeld A/); assert.deepEqual(p.__fehler, []); await p.close();
  const nach = await abzug(k, 'WorkflohPDF1'); assert.deepEqual(nach.files, vor.files); assert.deepEqual(nach.folders, vor.folders); assert.equal(nach.docs[b.brief].fields[0].value, 'letzte Zeichen');
  const ohne = ({ updatedAt, ...d }) => d; for (const id of b.alle.slice(1)) for (const f of ['id', 'name', 'folderId', 'fields', 'pages', 'createdAt', 'thumb']) assert.deepEqual(ohne(nach.docs[id])[f], ohne(vor.docs[id])[f], f);
  assert.equal((await roh(k, async () => (await indexedDB.databases()).map(d => d.name))).filter(n => /WorkflohPDF1$/.test(n)).length, 1, 'keine zweite Bibliothek');
});

if (teil('D')) test('D Rückweg: alte App wieder ausgeliefert, sie übernimmt von selbst und zeigt alles, auch in der neuen App Entstandenes; danach wieder vor', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k); await aktiv(p); await voll(p, 'A'); u.f.app = U.NEU; await laedt(p).catch(() => {}); await p.reload(); await u.bereit(p); if (await u.art(p) === 'alt') { await laedt(p); await p.reload(); await u.bereit(p); }
  assert.equal(await u.art(p), 'neu'); const [neu] = await einlesen(p, ['steuerbescheid-2025.pdf']); await p.evaluate(id => __wfpdf.oeffneDok(id), neu); await p.waitForSelector('#wppWzLeiste');
  await p.evaluate(() => { const e = document.getElementById('edName'); e.value = 'In der neuen App'; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(700); await p.evaluate(() => __wfpdf.schliesseEditor?.() ?? document.getElementById('edZurueck').click()); await p.waitForTimeout(300); const vor = await abzug(k, 'WorkflohPDF1');
  u.f.app = U.ALT; await laden(p); if (await zurueck(p) === 'wartet') { await laden(p); await bis(p, ALTE, null, 'alte App spätestens beim nächsten Öffnen'); } assert.equal(await u.bereit(p), 'alt'); assert.deepEqual(await namen(p), ['In der neuen App', 'formular-musikschule-ausgefuellt', 'nebenkosten-2025', 'praxis-termin']);
  await p.evaluate(id => __wfpdf.oeffneDok(id), neu); await p.waitForSelector('#seiten canvas'); assert.deepEqual(p.__fehler, []); assert.deepEqual(Object.keys((await abzug(k, 'WorkflohPDF1')).files).sort(), Object.keys(vor.files).sort());
  await p.evaluate(() => document.getElementById('edZurueck').click()); await p.close(); u.f.app = U.NEU; p = await neuOeffnen(u, k); assert.equal((await namen(p)).length, 4, 'und wieder vor'); await p.close();
  // Der alte Dienst übernimmt, während die Seite noch lädt (langsames Gerät): er kennt ihre Dateien nicht. Sie darf nie als halbe App stehen bleiben.
  // 1 Wechsel nach dem ersten Skript, web-schicht.js kommt nicht mehr an
  u.f.app = U.ALT; p = await k.newPage(); await p.addInitScript(() => { const D = navigator.serviceWorker; if (!D?.controller || localStorage.getItem('probe-spaet')) return; let weg = false; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.tagName === 'SCRIPT' && /web-schicht/.test(n.src)) { n.type = 'fehlt'; weg = true; } }).observe(document, { childList: true, subtree: true });
    D.addEventListener('controllerchange', () => { if (weg) localStorage.setItem('probe-spaet', '1'); }); });
  await p.goto(APP); await bis(p, ALTE, null, 'alte App übernimmt, auch wenn der Wechsel zu früh kam'); assert.equal(await u.bereit(p), 'alt'); assert.equal(await p.evaluate(() => Object.keys(localStorage).some(x => /probe-spaet$/.test(x))), true, 'der frühe Wechsel ist nachgestellt'); assert.equal((await namen(p)).length, 4); await p.close();
  // 2 Wechsel noch vor dem ersten Skript: die neue Seite steht ganz unter dem alten Dienst, schon raum.js fehlt
  p = await u.oeffne(k); await aktiv(p); u.f.einmal = (await text(U.NEU, 'index.html')).replace('<meta name="wpdf-dienst" content="">', '<meta name="wpdf-dienst" content="' + JSON.parse(await text(U.NEU, 'version.json')).fassung + '">');
  await laden(p); await bis(p, ALTE, null, 'keine halbe App unter dem alten Dienst'); assert.equal(u.f.einmal, null, 'die Seite wurde wirklich ausgeliefert'); assert.equal(await u.bereit(p), 'alt'); assert.equal((await namen(p)).length, 4);
});

if (teil('E')) test('E Rückweg mit Arbeit aus der neuen App: Markierung, geänderter Text, Ordner, Felder – die alte App öffnet und speichert, ohne etwas davon wegzuwerfen', async t => {
  const u = await U.umgebung(t), k = await u.profil(); u.f.app = U.NEU; let p = await u.oeffne(k); const [id] = await einlesen(p, ['nebenkosten-2025.pdf'], 'Neu angelegt'); await p.evaluate(id => __wfpdf.oeffneDok(id), id);
  await bis(p, () => window.WPPDokument.marker && document.querySelector('.wpp-text-stand')?.dataset.stand, null, 'Dokument bereit');
  // Text ändern
  await p.click('#wppWzLeiste [data-gruppe="textaendern"]'); await p.waitForSelector('.wpp-ta-z'); const zeile = p.locator('.wpp-ta-z').filter({ has: p.locator(':scope') }).nth(3), alt = (await zeile.getAttribute('aria-label')).replace(/^[^:]*: /, ''); await zeile.scrollIntoViewIfNeeded(); await zeile.click(); await p.locator('.wpp-ta-feld').fill('Geaendert ' + alt.slice(0, 6)); await p.click('[data-ta-ok]'); await bis(p, () => !document.querySelector('.wpp-ta-pille') && !window.WPPText.laeuft, null, 'Text geändert'); await p.keyboard.press('Escape');
  // Markieren mit der Maus, quer über eine Zeile
  await p.evaluate(() => { const m = WPPDokument.marker; m.farbe('Gelb'); m.modus('markieren'); }); await p.waitForTimeout(500); const r = await p.evaluate(async () => { const s = document.querySelector('#seiten .seite').getBoundingClientRect(), z = (await WFP.DB.get('texte', __wfpdf.S.doc.id)).seiten[0].find(x => String(x[0]).length > 25); return { x: s.left + s.width * z[1] / 100, y: s.top + s.height * (z[2] + z[4] / 2) / 100, b: s.width * z[3] / 100 }; });
  await p.mouse.move(r.x + 4, r.y); await p.mouse.down(); await p.mouse.move(r.x + r.b / 2, r.y, { steps: 8 }); await p.mouse.move(r.x + r.b - 4, r.y, { steps: 8 }); await p.mouse.up(); await bis(p, () => WPPDokument.marker.marken.length === 1, null, 'Markierung'); await p.evaluate(() => WPPDokument.marker.ruhe());
  await p.evaluate(async id => { await window.WPPDocAendern(id, d => { d.fields = [{ id: 'f9', type: 'text', page: 0, x: 60, y: 80, w: 20, h: 3, label: 'Neu', value: 'aus der neuen App' }]; }); }, id); await p.waitForTimeout(600); await p.evaluate(() => document.getElementById('edZurueck').click()); await p.waitForTimeout(500); await p.close();
  const vor = await abzug(k, 'WorkflohPDF1'), D = vor.docs[id]; assert.ok(D.wppText && vor.files[id + '~vorText'], 'Fassung vor „Text ändern“ aufgehoben'); const nr = await roh(k, async () => (await indexedDB.databases()).find(d => d.name === 'WorkflohPDF1').version); assert.equal(nr, 3, 'Nummer der Datenbank unverändert, sonst sperrt sich die alte App aus');
  // alte App: öffnen, umbenennen, Feld ändern, speichern
  u.f.app = U.ALT; p = await k.newPage(); await p.goto(APP); await bis(p, () => !window.WPPWeb && !!window.__wfpdf, null, 'alte App übernimmt'); await u.bereit(p); assert.deepEqual(await p.evaluate(() => __wfpdf.S.ordner.map(o => o.name)), ['Neu angelegt']); await p.evaluate(id => __wfpdf.oeffneDok(id), id); await p.waitForSelector('#seiten canvas');
  await p.evaluate(() => { __wfpdf.S.doc.fields[0].value = 'in der alten App'; const e = document.getElementById('edName'); e.value = 'In der alten App umbenannt'; e.dispatchEvent(new Event('input')); }); await p.waitForTimeout(900); await p.evaluate(() => document.getElementById('edZurueck').click()); await p.waitForTimeout(500); assert.deepEqual(p.__fehler ?? [], []); await p.close();
  const nach = await abzug(k, 'WorkflohPDF1'), N = nach.docs[id]; assert.deepEqual([N.name, N.fields[0].value], ['In der alten App umbenannt', 'in der alten App']); assert.deepEqual(nach.files, vor.files, 'jede Datei unverändert'); for (const f of Object.keys(D)) if (!['name', 'updatedAt', 'fields', 'pruefung', 'briefkopf', 'thumb'].includes(f)) assert.deepEqual(N[f], D[f], 'Angabe verloren: ' + f); for (const f of ['pruefung', 'briefkopf', 'thumb']) assert.equal(!!N[f], !!D[f] || !!N[f], f);
  // und wieder in der neuen: alles bearbeitbar
  u.f.app = U.NEU; p = await neuOeffnen(u, k); await p.evaluate(id => __wfpdf.oeffneDok(id), id); await bis(p, () => WPPDokument.marker.marken.length === 1, null, 'Markierung noch da'); assert.match(await p.evaluate(async id => { const d = await pdfjsLib.getDocument({ data: await WFP.DB.getFile(id) }).promise; return (await (await d.getPage(1)).getTextContent()).items.map(x => x.str).join(' '); }, id), /Geaendert/); assert.deepEqual(p.__fehler, []);
});

if (teil('C')) test('C Wechsel: abgerissenes Laden, ohne Netz, zweites Fenster, ⟳ aus der alten App; nie eine halbe App, Nachbarn behalten ihre Vorräte', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k); await aktiv(p); await einlesen(p, ['nebenkosten-2025.pdf']);
  await roh(k, async () => { for (const n of ['nachbar-v1', 'wpp-web:schale-9.9.9-x', 'workfloh-pdf-vorlagen']) await (await caches.open(n)).put('/nachbar/x', new Response('bleibt')); localStorage.setItem('nachbar', 'bleibt'); });
  // 1 Laden reißt ab: einige Dateien kommen nie an
  u.f.app = U.NEU; u.f.stockt = d => /^native\/(native-dokument|pro-copilot)\.js$/.test(d); await p.reload(); assert.equal(await u.bereit(p), 'alt', 'solange nicht alles da ist, läuft die alte App'); assert.equal((await namen(p)).length, 1);
  // Feste 1,5 s reichten unter Last nicht, bis der neue Dienst entschieden hatte (Gegenprobe 1 von 2 durchgerutscht, 29.12.2026): warten, bis er nicht mehr einrichtet, höchstens 8 s
  await p.evaluate(async () => { for (const ende = Date.now() + 8000; Date.now() < ende; await new Promise(r => setTimeout(r, 200))) { const r = await navigator.serviceWorker.getRegistration(); if (r && !r.installing && Date.now() > ende - 6500) break; } });
  await p.reload(); assert.equal(await u.bereit(p), 'alt');
  // 2 danach ohne Netz: die alte App startet ganz, mit Dokumenten
  u.f.aus = true; await p.close(); p = await u.oeffne(k); assert.equal(await u.art(p), 'alt'); await p.evaluate(() => __wfpdf.oeffneDok(__wfpdf.S.docs[0].id)); await p.waitForSelector('#seiten canvas'); assert.deepEqual(p.__fehler, []);
  // 3 Netz wieder da, ein zweites Fenster der alten App offen: kein Wechsel, solange es offen ist
  u.f.aus = false; u.f.stockt = null; const q = await u.oeffne(k); assert.equal(await u.art(q), 'alt'); await laedt(q); await q.reload(); assert.equal(await u.bereit(q), 'alt', 'das andere Fenster arbeitet noch mit der alten Fassung'); assert.equal(await p.evaluate(() => !!__wfpdf.S.doc), true, 'dort bleibt das Dokument offen');
  await p.close(); await q.reload(); assert.equal(await u.bereit(q), 'neu'); assert.deepEqual(await namen(q), ['nebenkosten-2025']); await aktiv(q);
  // 4 sofort ohne Netz weiter
  u.f.aus = true; await q.close(); p = await u.oeffne(k); assert.equal(await u.art(p), 'neu'); assert.equal(await p.evaluate(() => document.querySelector('meta[name="wpdf-dienst"]').content), JSON.parse(await text(U.NEU, 'version.json')).fassung); await p.evaluate(() => __wfpdf.oeffneDok(__wfpdf.S.docs[0].id)); await p.waitForSelector('#seiten canvas'); assert.deepEqual(p.__fehler, []);
  const v = await roh(await neuesNetz(u, k), async () => ({ l: await caches.keys(), n: localStorage.getItem('nachbar') })); for (const n of ['nachbar-v1', 'wpp-web:schale-9.9.9-x', 'workfloh-pdf-vorlagen']) assert.ok(v.l.includes(n), 'fremder Vorrat weg: ' + n); assert.equal(v.n, 'bleibt'); assert.ok(!v.l.some(n => /^workfloh-pdf-v\d+$/.test(n)), 'alte Programmdateien aufgeräumt'); await k.close();
  // 5 ⟳ und Fähnchen aus der alten App führen sofort zur neuen
  u.f.app = U.ALT; const z = await u.profil(); p = await u.oeffne(z); await aktiv(p); await einlesen(p, ['praxis-termin.pdf']); u.f.app = U.NEU; await p.close(); p = await u.oeffne(z); assert.equal(await u.art(p), 'alt'); await p.waitForSelector('[data-update-fahne]:not([hidden])', { timeout: 15000 });
  assert.match(await p.innerText('[data-update-fahne]:not([hidden])'), new RegExp(JSON.parse(await text(U.NEU, 'version.json')).version.replaceAll('.', '\\.'))); await p.evaluate(() => document.getElementById('btnNeu').click()); await bis(p, () => !!window.WPPWeb, null, '⟳ führt zur neuen App'); await u.bereit(p); assert.deepEqual(await namen(p), ['praxis-termin']); assert.deepEqual(p.__fehler, []);
  // 6 erster Besuch ohne alte App
  const e = await u.profil(); p = await u.oeffne(e); assert.equal(await u.art(p), 'neu'); await aktiv(p); await p.reload(); assert.equal(await u.bereit(p), 'neu'); assert.deepEqual(p.__fehler, []);
});
const neuesNetz = async (u, k) => { u.f.aus = false; return k; };

if (teil('P')) test('P Pro-Web-Version: alles kommt herüber, dort bleibt jedes Byte; neben dem Bestand der alten App; Späteres kommt nach, Gelöschtes nicht wieder', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k); const a = await voll(p, 'A'); await p.close();
  p = await u.oeffne(k, PROWEB); assert.equal(await u.art(p), 'pro'); const b = await voll(p, 'P'); await p.evaluate(async id => { const f = await WFP.DB.getFile(id); await WFP.DB.put('files', { id: id + '~vorOcr', bytes: f }); localStorage.setItem('wpp_ocr_v1', 'aus'); localStorage.setItem('wpp_angaben_v1', '"erfunden"'); }, b.brief);
  // dieselbe Kennung wie in der alten App, aber anderer Inhalt
  await p.evaluate(async id => { const d = await WFP.DB.get('docs', id.p), f = await WFP.DB.getFile(id.p); await WFP.DB.put('files', { id: id.a, bytes: f }); await WFP.DB.put('docs', { ...d, id: id.a, name: 'gleiche Kennung' }); }, { p: b.formular, a: a.formular });
  await p.close(); await notstand(k, 'wpp-web:', b.brief); const quelle = await abzug(k, pw), alt = await abzug(k, 'WorkflohPDF1');
  u.f.app = U.NEU; p = await neuOeffnen(u, k); await uebernommen(p); await bis(p, () => /übernommen: 4/.test(document.getElementById('toast').textContent), null, 'Meldung am Ende');
  assert.deepEqual(await namen(p), ['formular-musikschule-ausgefuellt', 'formular-musikschule-ausgefuellt', 'gleiche Kennung (andere Fassung)', 'nebenkosten-2025', 'praxis-termin', 'praxis-termin', 'zuletzt getippt']);
  assert.deepEqual(await p.evaluate(() => [__wfpdf.S.ordner.map(f => f.name).sort(), __wfpdf.EINST.feldVorlagen.map(v => v.name).sort(), localStorage.getItem('wpp_ocr_v1'), localStorage.getItem('wpp_angaben_v1')]), [['Schule A', 'Schule P', 'Wohnung A', 'Wohnung P'], ['Feldart A', 'Feldart P'], 'aus', '"erfunden"']);
  assert.deepEqual(await abzug(k, pw), quelle, 'in der Pro-Web-Version ist nichts verändert');
  const da = await abzug(k, 'WorkflohPDF1'); for (const id of a.alle) { assert.equal(da.files[id].bytes, alt.files[id].bytes, 'Datei der alten App unberührt'); assert.equal(da.docs[id].name, alt.docs[id].name); } for (const n of [...b.alle, b.brief + '~vorOcr']) assert.deepEqual(da.files[n], quelle.files[n], n);
  assert.equal(da.docs[b.brief].fields[0].value, 'letzte Zeichen'); await p.evaluate(id => __wfpdf.oeffneDok(id), b.formular); await p.waitForSelector('#seiten img.usbild'); assert.deepEqual(p.__fehler, []); await p.close();
  // noch einmal öffnen: nichts doppelt. Hier gelöscht bleibt gelöscht, dort Neues kommt dazu
  p = await u.oeffne(k); await uebernommen(p); assert.equal((await namen(p)).length, 7); await p.evaluate(async id => { await WFP.DB.del('docs', id); await WFP.DB.del('files', id); }, b.alle[1]); await p.close();
  p = await u.oeffne(k, PROWEB); await einlesen(p, ['hausrat-beitrag-2027.pdf']); await p.close(); p = await u.oeffne(k); await uebernommen(p); const l = await namen(p); assert.equal(l.length, 7, l.join()); assert.ok(l.includes('hausrat-beitrag-2027')); assert.equal(l.filter(n => n === 'praxis-termin').length, 1);
});

/** In die Datenbanken der Pro-Web-Version schreiben, von der Nachbarseite aus: tun bekommt {fach: id → Datensatz} und ändert ihn */
const dort = (k, liste, db = pw) => roh(k, async ({ liste, db }) => { const d = await new Promise((j, n) => { const q = indexedDB.open(db); q.onsuccess = () => j(q.result); q.onerror = () => n(q.error); });
  for (const [fach, id, dazu] of liste) await new Promise((j, n) => { const x = d.transaction(fach, 'readwrite'), s = x.objectStore(fach); s.get(id).onsuccess = e => { const alt = e.target.result || { [s.keyPath]: id }; if (dazu.bytes) dazu.bytes = new Uint8Array(dazu.bytes); s.put({ ...alt, ...dazu }); }; x.oncomplete = j; x.onabort = () => n(x.error); }); d.close(); }, { liste, db });
const HAND = { v: 1, hand: true, am: '2026-12-01T08:00:00.000Z', datum: null, absender: { wert: 'Muster GmbH' }, nummern: [] }, TERMIN = [{ id: 't1', titel: 'Widerspruch', datum: '2027-01-15' }], FACH = { id: 'o-dort', name: 'Fristen', createdAt: '2026-12-01T08:00:00.000Z' };
/** Übernahme erst auf Zuruf: window.__los() */
const HALT = () => { const L = navigator.locks, r = L.request; L.request = function (n, ...a) { return String(n).endsWith('umzug') ? new Promise(j => { window.__los = j; }).then(() => r.call(L, n, ...a)) : r.call(L, n, ...a); }; };
/** Der Kern speichert 350 ms nach der letzten Eingabe. Hier erst nach window.__speichern(): sonst entschiede das Tempo des Rechners, ob die Probe das Fenster davor trifft */
const LANGSAM = () => { const T = window.setTimeout; window.__gespeichert = false; const wartet = []; window.setTimeout = function (f, ms, ...a) { if (ms !== 350) return T(f, ms, ...a); wartet.push(f); return 0; }; window.__speichern = () => { window.__gespeichert = true; for (const f of wartet.splice(0)) f(); }; };
const satz = async p => { await p.evaluate(() => WPPEinstellungen.zeigen('ablage')); await p.waitForSelector('#wpdfUmzug', { state: 'visible' }); await p.waitForTimeout(700); return p.innerText('#wpdfUmzug'); };

if (teil('G')) test('G Gleiche Kennung in beiden Fassungen: Fehlendes wird ergänzt, Widersprüche kommen daneben, nichts doppelt, und die App sagt, ob alles da ist', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(); let p = await u.oeffne(k); await uebernommen(p); assert.match(await satz(p), /keine Dokumente aus der bisherigen/); await p.close();
  // 1 vier Dokumente mit denselben Kennungen in beiden Fassungen (zurückgeholte Sicherung), dort mit mehr daran; von einem Gelöschten liegt hier noch ein Rest
  p = await u.oeffne(k, PROWEB); await einlesen(p, ['nebenkosten-2025.pdf', 'praxis-termin.pdf', 'steuerbescheid-2025.pdf', 'hausrat-beitrag-2027.pdf']); const [mehr, wider, rest, gleich] = await p.evaluate(() => ['nebenkosten-2025', 'praxis-termin', 'steuerbescheid-2025', 'hausrat-beitrag-2027'].map(n => __wfpdf.S.docs.find(d => d.name === n).id)); await p.close(); const vor = await abzug(k, pw);
  await roh(k, async ids => { const auf = n => new Promise(j => { const q = indexedDB.open(n); q.onsuccess = () => j(q.result); }), a = await auf('wpp-web:WorkflohPDF1'), b = await auf('WorkflohPDF1');
    for (const f of ['docs', 'files', 'texte']) for (const id of ids) { const s = await new Promise(j => { a.transaction(f).objectStore(f).get(id).onsuccess = e => j(e.target.result); }); if (s) await new Promise(j => { const x = b.transaction(f, 'readwrite'); x.objectStore(f).put(s); x.oncomplete = j; }); } a.close(); b.close(); }, [mehr, wider, gleich]);
  await roh(k, async rest => { const b = await new Promise(j => { const q = indexedDB.open('WorkflohPDF1'); q.onsuccess = () => j(q.result); }), x = b.transaction('files', 'readwrite'); x.objectStore('files').put({ id: rest + '~original', bytes: new Uint8Array([7, 7, 7]) }); await new Promise(j => { x.oncomplete = j; }); b.close(); }, rest);
  await dort(k, [['folders', 'o-dort', FACH], ['docs', mehr, { termine: TERMIN, folderId: 'o-dort', briefkopf: HAND }], ['files', mehr + '~vorText', { bytes: [1, 2, 3] }], ['docs', wider, { termine: TERMIN }], ['files', rest + '~original', { bytes: [8, 8] }], ['docs', gleich, { updatedAt: '2027-01-01T00:00:00.000Z', pruefGefragt: 'x' }]]);
  p = await k.newPage(); await p.addInitScript(HALT); p.__fehler = []; p.on('pageerror', e => p.__fehler.push(e.message)); await p.goto(APP); await u.bereit(p);
  await p.evaluate(async id => { await WPPDocAendern(id, d => { d.termine = [{ id: 't9', titel: 'hier gesetzt', datum: '2027-02-02' }]; }); }, wider);
  // das Dokument ist hier gerade offen: sein nächstes Speichern darf das Ergänzte nicht wieder wegnehmen
  await p.evaluate(id => __wfpdf.oeffneDok(id), mehr); await p.waitForSelector('#edName'); await bis(p, () => !!window.__los, null, 'Übernahme bereit'); await p.evaluate(() => window.__los()); await bis(p, () => !!WPPUebernahme.geprueft, null, 'nachgesehen');
  await p.fill('#edName', 'hier umbenannt'); await p.waitForTimeout(1500); await p.evaluate(() => history.back()); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 0);
  assert.deepEqual(await namen(p), ['hausrat-beitrag-2027', 'hier umbenannt', 'praxis-termin', 'praxis-termin (andere Fassung)', 'steuerbescheid-2025']); assert.match(await satz(p), /✓ Alles übernommen.*: 4\. Nachgesehen/s); assert.deepEqual(p.__fehler, []); await p.close();
  let da = await abzug(k, 'WorkflohPDF1'); const q = await abzug(k, pw); assert.deepEqual([da.docs[mehr].termine, da.docs[mehr].folderId, da.docs[mehr].briefkopf, da.folders['o-dort'].name], [TERMIN, 'o-dort', HAND, 'Fristen'], 'Termin, Ordner und Briefkopf ergänzt');
  assert.deepEqual(da.files[mehr + '~vorText'], q.files[mehr + '~vorText'], 'aufgehobene Fassung ergänzt'); assert.equal(da.files[mehr].bytes, vor.files[mehr].bytes);
  assert.equal(da.docs[wider].termine[0].id, 't9', 'hier Gesetztes bleibt'); const andere = Object.keys(da.docs).find(i => i.startsWith(wider + '-')); assert.deepEqual([da.docs[andere].termine, da.files[andere].bytes], [TERMIN, q.files[wider].bytes]);
  assert.deepEqual([da.docs[rest], da.files[rest], da.files[rest + '~original']], [q.docs[rest], q.files[rest], q.files[rest + '~original']], 'trotz Rest ganz da'); const weg = Object.keys(da.files).filter(i => i.startsWith(rest + '-rest-')); assert.equal(weg.length, 1, 'der Rest liegt noch da'); assert.notEqual(da.files[weg[0]].bytes, q.files[rest + '~original'].bytes);
  // 2 schon übernommen: dort kommen Termin und Ordner dazu, hier wurde inzwischen umbenannt; bei einem anderen ändert sich dort nur der erkannte Text; was die App selbst mitschreibt, zählt nicht
  await roh(k, async id => { const b = await new Promise(j => { const q = indexedDB.open('WorkflohPDF1'); q.onsuccess = () => j(q.result); }), x = b.transaction(['docs', 'files', 'texte'], 'readwrite'); for (const f of ['docs', 'files', 'texte']) x.objectStore(f).delete(id); await new Promise(j => { x.oncomplete = j; }); b.close(); }, gleich);
  await dort(k, [['docs', rest, { termine: TERMIN, folderId: 'o-dort' }], ['texte', mehr, { v: 1, seiten: [[['Neu gelesen', 1, 1, 9, 2]]] }], ['docs', gleich, { updatedAt: '2027-02-02T00:00:00.000Z', briefkopf: { v: 1, aus: 'seitentext', am: 'später', datum: null } }], ['docs', wider, { bild: { modell: 'ein Blatt', modellZeit: 'später', sig: 1 }, briefkopf: { v: 1, aus: 'seitentext', am: 'später', datum: null } }], ['vektoren', gleich, { sig: 'x', n: 0 }]]);
  p = await u.oeffne(k); await uebernommen(p); assert.deepEqual(await namen(p), ['hier umbenannt', 'nebenkosten-2025 (andere Fassung)', 'praxis-termin', 'praxis-termin (andere Fassung)', 'steuerbescheid-2025']); await p.close();
  da = await abzug(k, 'WorkflohPDF1'); assert.deepEqual([da.docs[rest].termine, da.docs[rest].folderId], [TERMIN, 'o-dort'], 'später Gesetztes kommt nach'); const neuText = Object.keys(da.docs).find(i => i.startsWith(mehr + '-'));
  assert.equal(da.texte[neuText].seiten[0][0][0], 'Neu gelesen'); assert.equal(da.files[neuText].bytes, vor.files[mehr].bytes); assert.deepEqual(da.texte[mehr].seiten, vor.texte[mehr].seiten, 'der Text hier bleibt');
  // 3 noch zweimal öffnen: nichts doppelt; dort ändert sich nichts von allein
  const stand = await abzug(k, pw); for (let i = 0; i < 2; i++) { p = await u.oeffne(k); await uebernommen(p); assert.equal((await namen(p)).length, 5, 'nichts doppelt'); assert.equal(await p.evaluate(() => WPPUebernahme.neu), 0); await p.close(); } assert.deepEqual(await abzug(k, pw), stand);
});

if (teil('F')) test('F Im offenen Dokument wird gerade das erste Feld gesetzt, während die Übernahme dieselbe Angabe ergänzt: kein falsches „alles übernommen“, beides bleibt; Merkliste alter Bauart', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(); let p = await u.oeffne(k, PROWEB); await einlesen(p, ['nebenkosten-2025.pdf', 'praxis-termin.pdf', 'steuerbescheid-2025.pdf']); const ids = await p.evaluate(() => ['nebenkosten-2025', 'praxis-termin', 'steuerbescheid-2025'].map(n => __wfpdf.S.docs.find(d => d.name === n).id)); await p.close();
  p = await u.oeffne(k); await uebernommen(p); assert.equal((await namen(p)).length, 3); await p.close(); await dort(k, [['stand', 'dok:' + ids[2], { stempel: 'alt', teile: undefined }]], 'wpdf-web:Umzug1');
  for (const [i, ms] of [0, 200].entries()) {
    const id = ids[i], F = [{ id: 'f-dort', type: 'text', page: 0, x: 10, y: 80, w: 30, h: 3, label: 'dort', value: 'Mara Testfeld' }]; await dort(k, [['docs', id, { fields: F }]]);
    p = await k.newPage(); await p.addInitScript(HALT); await p.addInitScript(LANGSAM); await p.goto(APP); await u.bereit(p); await bis(p, () => !!window.__los, null, 'Übernahme bereit'); await p.evaluate(id => __wfpdf.oeffneDok(id), id); await p.waitForSelector('.seite canvas'); await p.waitForTimeout(600);
    await p.evaluate(ms => { const h = setInterval(() => { if (__wfpdf.S.doc.fields.length) { clearInterval(h); setTimeout(window.__los, ms); } }, 2); __wfpdf.dlg.platzierenStart('text'); }, ms); const s = await p.locator('.seite').first().boundingBox(); await p.mouse.click(s.x + s.width * .4, s.y + 160);
    await bis(p, () => !!WPPUebernahme.geprueft, null, 'nachgesehen'); assert.equal(await p.evaluate(() => window.__gespeichert), false, 'die Übernahme lief, bevor der Editor speicherte'); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 1, ms + ' ms: noch nicht alles'); assert.match(await satz(p), /⚠ Noch nicht alles/); await p.evaluate(() => window.__speichern()); await p.waitForTimeout(800); await p.close();
    let da = await abzug(k, 'WorkflohPDF1'); assert.equal(da.docs[id].fields.length, 1); assert.notEqual(da.docs[id].fields[0].id, 'f-dort', 'das eben gesetzte Feld bleibt');
    p = await u.oeffne(k); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 0); assert.match(await satz(p), /✓ Alles übernommen/); await p.close();
    da = await abzug(k, 'WorkflohPDF1'); const andere = Object.keys(da.docs).filter(x => x.startsWith(id + '-')); assert.deepEqual(andere.map(x => da.docs[x].fields), [F], 'die Felder von dort als andere Fassung'); assert.notEqual(da.docs[id].fields[0].id, 'f-dort'); assert.equal(Object.keys(da.docs).length, 4 + i);
  }
});

if (teil('H')) test('H Der Satz in den Einstellungen: ein Stapel ohne Platz und eine wartende Markierung zählen als „noch nicht alles“', async t => {
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(); let p = await u.oeffne(k, PROWEB); await einlesen(p, ['nebenkosten-2025.pdf']); await p.close(); p = await u.oeffne(k); await uebernommen(p); await p.close();
  await dort(k, [['auftraege', 'st-voll', { name: 'Stapel Muster.pdf', stand: 'angehalten' }], ['dateien', 'st-voll', { bytes: [1, 2, 3] }]], 'wpp-web:WPPStapel1');
  p = await k.newPage(); await p.addInitScript(() => { StorageManager.prototype.estimate = async () => ({ quota: 5e6, usage: 4e6 }); }); await p.goto(APP); await u.bereit(p); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 1); assert.match(await p.innerText('#toast'), /reicht nicht.*: 1\./); assert.match(await satz(p), /⚠ Noch nicht alles.*: 1\./); await p.close();
  await dort(k, [['schritte', 1, { op: {} }]], 'wpp-web:WPPStricheNotstand1'); p = await u.oeffne(k); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 0); assert.match(await satz(p), /⚠ Noch nicht alles.*Markierung/); await p.close(); assert.equal((await abzug(k, 'wpdf-web:WPPStapel1')).auftraege['st-voll'].name, 'Stapel Muster.pdf');
  await roh(k, () => new Promise(j => { const q = indexedDB.open('wpp-web:WPPStricheNotstand1'); q.onsuccess = () => { const x = q.result.transaction('schritte', 'readwrite'); x.objectStore('schritte').clear(); x.oncomplete = () => { q.result.close(); j(); }; }; }));
  p = await u.oeffne(k); await uebernommen(p); assert.match(await satz(p), /✓ Alles übernommen.*: 1\. /);
  if (process.env.FOTO) { await p.setViewportSize({ width: 360, height: 740 }); await p.waitForTimeout(600); await p.screenshot({ path: process.env.FOTO }); }
  for (const s of ['en', 'ru', 'ar']) assert.doesNotMatch(await p.evaluate(s => { document.documentElement.lang = s; document.body.append(document.createElement('i')); return new Promise(r => setTimeout(() => r(document.getElementById('wpdfUmzug').textContent), 100)); }, s), /übernommen|undefined|\{/); await p.close();
  // Nachsehen gescheitert: das darf nie wie „alles übernommen“ aussehen
  p = await k.newPage(); await p.addInitScript(() => { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function (n) { if (String(n) === 'wpdf-web:Umzug1') throw new DOMException('gestellt', 'UnknownError'); return o.apply(this, arguments); }; }); await p.goto(APP); await u.bereit(p); await uebernommen(p); assert.match(await satz(p), /ließ sich nicht prüfen/);
});

if (teil('I')) test('I Die Weiche schreibt die Seite erst nach „load“ neu: auch wenn sie früher fertig ist, läuft die App ganz an und übernimmt', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k); await aktiv(p); await p.close(); p = await u.oeffne(k, PROWEB); await einlesen(p, ['nebenkosten-2025.pdf']); await p.close();
  await roh(k, async () => { for (const n of await caches.keys()) if (/^workfloh-pdf-v/.test(n)) await caches.delete(n); });   // Vorrat der alten App geräumt: die Weiche nimmt die neue Seite
  u.f.app = U.NEU; p = await k.newPage(); await k.route('**/langsam.png', async r => { await new Promise(j => setTimeout(j, 2500)); await r.abort().catch(() => {}); });
  await p.addInitScript(() => { if (window.top !== window) return; const b = new Image(); b.src = '/langsam.png'; window.__bild = b; const w = Document.prototype.write; window.__geschrieben = []; Document.prototype.write = function (s) { __geschrieben.push([performance.getEntriesByType('navigation')[0].loadEventEnd > 0, String(s).length]); return w.apply(this, arguments); }; });
  await p.goto(APP); assert.equal(await u.bereit(p), 'neu'); const g = await p.evaluate(() => window.__geschrieben);
  assert.equal(g?.length, 2, 'über die Weiche gekommen: ' + JSON.stringify(g)); assert.equal(g[1][0], true, '„load“ war vorbei'); await uebernommen(p); assert.deepEqual(await namen(p), ['nebenkosten-2025']);
});

if (teil('U')) test('U Update der neuen App: Fähnchen, ein Tipp, dasselbe Dokument ist wieder offen; ⟳ ohne neue Fassung ändert nichts', async t => {
  const out = join(root, 'www-browser-update'); t.after(() => rm(out, { recursive: true, force: true })); await preparePwa({ out, version: '9.9.9', art: 'browser' });
  const u = await U.umgebung(t); u.f.app = U.NEU; const k = await u.profil(); let p = await u.oeffne(k); await aktiv(p); await einlesen(p, ['nebenkosten-2025.pdf']); assert.equal(await p.evaluate(() => WPPWebSchicht.aktualisieren()), false); assert.equal(await u.art(p), 'neu');
  u.f.app = out; await p.reload(); await u.bereit(p); await p.evaluate(() => __wfpdf.oeffneDok(__wfpdf.S.docs[0].id)); await p.waitForSelector('[data-update-fahne]', { state: 'attached' }); await bis(p, () => [...document.querySelectorAll('[data-update-fahne]')].some(e => !e.hidden && /9\.9\.9/.test(e.textContent)), null, 'Fähnchen'); await p.evaluate(() => document.querySelector('[data-update-fahne]').click());
  await bis(p, () => document.querySelector('meta[name="wfp-version"]')?.content === '9.9.9' && !!window.__wfpdf?.S.doc, null, 'neue Fassung mit offenem Dokument'); assert.deepEqual(p.__fehler, []);
});

if (teil('W')) test('W Alte Pro-Adresse leitet weiter: offenes Fenster, Lesezeichen, ohne Netz und Teilen führen zur neuen App, die Dokumente sind da, gelöscht wird nichts', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k, PROWEB); await aktiv(p); await einlesen(p, ['nebenkosten-2025.pdf']); u.f.app = U.NEU; const quelle = await abzug(k, pw);
  u.f.pro = process.env.WEITER || join(root, 'www-weiter'); await laden(p);
  // Selten wartet der neue Dienst noch: dann läuft die alte Fassung ganz weiter, und das nächste Öffnen führt hinüber (docs/BROWSER-APP.md)
  const drueben = async () => { for (const e = Date.now() + 20000; Date.now() < e; await p.waitForTimeout(100)) if (p.url().startsWith(APP)) return true; return false; };
  if (!await drueben()) { assert.deepEqual(await p.evaluate(async () => [!!window.WPPWebSchicht, (await navigator.serviceWorker.getRegistration()).waiting?.state]), [true, 'installed']); await laden(p); assert.ok(await drueben(), 'spätestens beim nächsten Öffnen'); }
  assert.equal(await u.bereit(p), 'neu'); await uebernommen(p); assert.deepEqual(await namen(p), ['nebenkosten-2025']); assert.deepEqual(await abzug(k, pw), quelle);
  // solange activate läuft, hält der Browser jede Seite dieser Adresse an: es muss sofort fertig sein
  const k0 = await u.profil(), ms = await roh(k0, async () => { const r = await navigator.serviceWorker.register('/Workflow-PDF-Pro/sw.js', { scope: '/Workflow-PDF-Pro/' }), w = r.installing || r.waiting || r.active; let ab = 0; return new Promise(ja => { const s = () => { if (w.state === 'activating') ab = performance.now(); if (w.state === 'activated') ja(performance.now() - (ab || performance.now())); }; w.addEventListener('statechange', s); s(); }); }); assert.ok(ms < 5000, 'aktiv nach ' + Math.round(ms) + ' ms'); await k0.close();
  await aktiv(p); u.f.aus = true; await p.goto(PROWEB).catch(() => {}); await p.waitForURL(APP + '**'); assert.equal(await u.bereit(p), 'neu', 'auch ohne Netz'); u.f.aus = false;
  const q = await k.newPage(); await q.goto(NACHBAR); await q.evaluate(async src => { const b = await (await fetch(src)).blob(), x = new DataTransfer(); x.items.add(new File([b], 'Geteilt Muster.pdf', { type: 'application/pdf' })); const o = document.createElement('form'); o.method = 'POST'; o.enctype = 'multipart/form-data'; o.action = '/Workflow-PDF-Pro/teilen-empfang'; const i = document.createElement('input'); i.type = 'file'; i.name = 'dateien'; i.files = x.files; o.append(i); document.body.append(o); o.submit(); }, APP + 'native/demo/praxis-termin.pdf');
  await q.waitForURL(APP + '**'); await u.bereit(q); await bis(q, () => __wfpdf.S.docs.some(d => /Geteilt Muster/.test(d.name)), null, 'Geteiltes angekommen'); assert.ok(!(await roh(k, () => caches.keys())).some(n => n.startsWith('wpp-web:schale-')));
  // Der Dienst übernimmt, während die alte Fassung noch lädt, und web-schicht.js kommt nicht mehr an: das Fenster geht trotzdem weiter
  const k2 = await u.profil(); u.f.pro = U.PRO; let r = await u.oeffne(k2, PROWEB); await aktiv(r); await einlesen(r, ['praxis-termin.pdf']); await r.close(); u.f.pro = process.env.WEITER || join(root, 'www-weiter');
  r = await k2.newPage(); await r.addInitScript(() => new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.tagName === 'SCRIPT' && /web-schicht/.test(n.src)) n.type = 'fehlt'; }).observe(document, { childList: true, subtree: true })); await r.goto(PROWEB); await r.waitForURL(APP + '**', { timeout: 40000 }); assert.equal(await u.bereit(r), 'neu'); await uebernommen(r); assert.deepEqual(await namen(r), ['praxis-termin']);
});

if (teil('R')) test('R Übernahme reißt ab: nur ganze Dokumente, beim nächsten Start geht es weiter; offener Stapel kommt mit; Speicher voll wird gesagt', async t => {
  const u = await U.umgebung(t), k = await u.profil(); let p = await u.oeffne(k, PROWEB); const ids = await einlesen(p, ['nebenkosten-2025.pdf', 'praxis-termin.pdf', 'hausrat-beitrag-2027.pdf', 'steuerbescheid-2025.pdf', 'krankenkasse-gescannt.pdf', 'mietvertrag-6-seiten.pdf'], 'Post');
  await p.evaluate(async () => { const d = await new Promise(r => { const q = indexedDB.open('WPPStapel1'); q.onsuccess = () => r(q.result); }), x = d.transaction(['auftraege', 'dateien', 'seiten'], 'readwrite'); x.objectStore('auftraege').put({ id: 'st-muster', name: 'Stapel Muster.pdf', status: 'halt', seiten: 1, zeit: '2026-12-01T08:00:00.000Z' }); x.objectStore('dateien').put({ id: 'st-muster', bytes: new Uint8Array([1, 2, 3]) }); x.objectStore('seiten').put({ k: 'st-muster:0', text: 'Muster' }); await new Promise(r => { x.oncomplete = r; }); });
  await p.close(); const quelle = await abzug(k, pw), stapel = await abzug(k, 'wpp-web:WPPStapel1');
  // 1 Fenster zu, mitten im dritten Dokument (geschrieben, noch nicht nachgelesen)
  u.f.app = U.NEU; p = await k.newPage(); await p.addInitScript(() => { window.__umzugNach = () => { window.__n = (window.__n || 0) + 1; return window.__n === 3 ? new Promise(() => {}) : null; }; }); await p.goto(APP); await bis(p, () => window.__n === 3, null, 'drittes Dokument'); await p.close();
  const halb = await abzug(k, 'WorkflohPDF1'); assert.equal(Object.keys(halb.docs).length, 3); for (const id of Object.keys(halb.docs)) assert.deepEqual([halb.docs[id], halb.files[id]], [quelle.docs[id], quelle.files[id]], 'nur ganze Dokumente');
  // 2a zu wenig Platz: vorher bemerkt, gesagt, nichts angelegt
  p = await k.newPage(); await p.addInitScript(() => { StorageManager.prototype.estimate = async () => ({ quota: 5e6, usage: 4e6 }); }); await p.goto(APP); await u.bereit(p); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 4, 'drei Dokumente und der Stapel'); assert.match(await p.innerText('#toast'), /reicht nicht.*4/); await p.close(); assert.equal(Object.keys((await abzug(k, 'WorkflohPDF1')).docs).length, 3);
  // 2b Speicher voll beim fünften: gesagt, nichts halb
  p = await k.newPage(); await p.addInitScript(() => { const add = IDBObjectStore.prototype.add; let n = 0; IDBObjectStore.prototype.add = function (s) { if (this.name === 'files' && ++n === 2) throw new DOMException('voll', 'QuotaExceededError'); return add.apply(this, arguments); }; }); await p.goto(APP); await u.bereit(p); await uebernommen(p); assert.equal(await p.evaluate(() => WPPUebernahme.offen), 2); assert.match(await p.innerText('#toast'), /reicht nicht.*2/); await p.close();
  const v = await abzug(k, 'WorkflohPDF1'); for (const id of Object.keys(v.docs)) assert.ok(v.files[id], 'Dokument ohne Datei'); assert.equal(Object.keys(v.docs).length, 4);
  // 3 nächster Start: der Rest, nichts doppelt
  p = await u.oeffne(k); await uebernommen(p); assert.equal((await namen(p)).length, 6); assert.deepEqual(p.__fehler, []); await p.close(); const ende = await abzug(k, 'WorkflohPDF1'); assert.deepEqual(Object.keys(ende.docs).sort(), [...ids].sort()); for (const id of ids) assert.deepEqual(ende.files[id], quelle.files[id]);
  assert.deepEqual(await abzug(k, pw), quelle); const st = await abzug(k, 'wpdf-web:WPPStapel1'); assert.deepEqual([st.dateien, st.seiten], [stapel.dateien, stapel.seiten]); assert.equal(st.auftraege['st-muster'].name, 'Stapel Muster.pdf');
});
