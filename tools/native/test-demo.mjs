// Demo-Modus (native/native-demo.js; Klaus 2026-12-21, Vorbild Familienakte docs/DEMO-ARBEITSBEREICH.md).
// A ohne Browser: Bündel (Demo-Schalter als erstes Skript), erzeugte Demo-Dateien, Ausstiege der nicht angeschlossenen Teile.
// B im echten Bündel (Chromium, Capacitor gestellt): eigene Dokumente → Demo an (eigene unsichtbar, 10 erfundene in 4 Ordnern) →
//   Import in der Demo bleibt in der Demo → Neuladen behält die Ebene → Zurücksetzen → Verlassen (eigene byte-gleich und vollständig,
//   Demo-Dokumente weg) → wieder hinein (Demo blieb gespeichert). Eingang (Android Teilen) wartet in der Demo, außerhalb erscheint er.
// C Lage 360×740 und 1280×800 (FOTOS=1 legt die Fotos in docs/vorschau/1.0.30/ ab). WWW=<Ordner> prüft ein anderes Bündel (Gegenprobe).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { pruefen as demoPruefen, DOKUMENTE, ORDNER } from './demo-erzeugen.mjs';

const WWW = resolve(process.env.WWW || join(root, 'www'));
const FOTOS = process.env.FOTOS === '1';

test('A Bündel: Demo-Schalter vor jedem Skript, erzeugte Dateien, Ausstiege', async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const erstes = html.search(/<script\b/);
  assert.ok(erstes > 0, 'Skripte im Kopf');
  assert.match(html.slice(erstes, erstes + 120), /^<script src="native\/native-demo\.js\?v=[0-9a-f]{64}"><\/script>/, 'native-demo.js ist das erste Skript, nicht defer');
  assert.ok(erstes < html.indexOf('</head>'), 'im Kopf');
  await demoPruefen();
  assert.equal(DOKUMENTE.length, 10); assert.equal(ORDNER.length, 4);
  for (const d of DOKUMENTE) assert.ok((await readFile(join(WWW, 'native/demo', d.datei))).length > 1000, 'im Bündel: ' + d.datei);
  for (const f of ['native-vault', 'native-tresorordner', 'native-incoming', 'native-pro-transfers', 'native-pro-verbund', 'native-verbund-karte', 'native-scan-direkt', 'native-netz', 'native-chefcode', 'native-ueberall', 'native-sicherung'])
    assert.match(await readFile(join(WWW, 'native', f + '.js'), 'utf8'), /if \((window|welt)\.WFPDemo\?\.aktiv\) return;/, 'steigt in der Demo aus: ' + f);
  // Nur erfundene Daten: die Liste sagt es, und der Kern bleibt byte-gleich (prepare-web prüft jede Kern-Datei gegen das Manifest)
  assert.match(await readFile(join(root, 'native/demo/demo.json'), 'utf8'), /Erfundene Demo-Dokumente/);
});

function server(t) {
  const s = createServer(async (req, res) => { try {
    const path = resolve(WWW, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname)); if (path !== WWW && !path.startsWith(WWW + '/')) throw Error();
    const file = path === WWW ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.pdf': 'application/pdf' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  t.after(() => s.close());
  return new Promise(r => s.listen(0, '127.0.0.1', () => r('http://127.0.0.1:' + s.address().port + '/')));
}
async function browser(t) { const b = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => b.close()); return b; }

// Gestellte Hülle: Dateien-Brücke und ein Android-Eingang mit EINER wartenden Datei (Quittung in localStorage „probe_ack“ gezählt).
async function hülle(context, pdfB64) {
  await context.addInitScript((pdf) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.29' });
    const bytes = Uint8Array.from(atob(pdf), c => c.charCodeAt(0));
    const sha = crypto.subtle.digest('SHA-256', bytes).then(h => [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''));
    const eingang = {
      async pending() { if (localStorage.getItem('probe_ack')) return { empty: true }; return { id: 'probe-b1', files: [{ id: 'f1', name: 'Geteilt-von-aussen.pdf', mime: 'application/pdf', size: bytes.length, sha256: await sha }] }; },
      async read({ offset }) { return { data: btoa(String.fromCharCode(...bytes.slice(offset))), done: true }; },
      async acknowledge() { localStorage.setItem('probe_ack', '1'); return {}; },
      addListener() { return { remove() {} }; }
    };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f, WorkflowIncoming: eingang } };
  }, pdfB64);
}
async function bereit(page) {
  await page.waitForFunction(() => window.__wfpdf && window.WFP && window.WFP.DB && window.ProBedienung && document.querySelector('#sc-bib'), null, { timeout: 60000 });
  await page.waitForTimeout(400);
}
// Eigene Dokumente: zwei erfundene PDFs im Ordner „Eigene Probe“
async function eigeneEinlesen(page) {
  return page.evaluate(async () => {
    const { PDFDocument, StandardFonts } = PDFLib, dateien = [];
    for (const n of ['Eigenes Dokument Eins', 'Eigenes Dokument Zwei']) {
      const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
      pdf.addPage([595, 842]).drawText(n + ' – erfunden, Probe Demo-Modus', { x: 60, y: 760, size: 14, font: f });
      dateien.push(new File([await pdf.save()], n + '.pdf', { type: 'application/pdf' }));
    }
    await window.__wfpdf.importDateien(dateien, 'Eigene Probe', { still: true });
    return window.__wfpdf.S.docs.length;
  });
}
// Rohstand einer Datenbank (in der Demo nur über den Demo-Namen lesbar): Dokumente, Ordner, Prüfsumme jeder Datei
async function rohstand(page, name) {
  return page.evaluate(async (name) => {
    const db = await new Promise((res, rej) => { const q = indexedDB.open(name); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const alle = s => new Promise((res, rej) => { if (!db.objectStoreNames.contains(s)) return res([]); const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    const docs = await alle('docs'), folders = await alle('folders'), files = await alle('files');
    const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
    const dateien = {}; for (const f of files) dateien[f.id] = f.bytes ? await hex(f.bytes) : null;
    db.close();
    const ohneThumb = d => { const c = { ...d }; return JSON.stringify(c, Object.keys(c).sort()); };
    return { namen: docs.map(d => d.name).sort(), docs: docs.map(ohneThumb).sort(), ordner: folders.map(o => o.name).sort(), dateien };
  }, name);
}
const sichtbar = page => page.evaluate(() => ({ namen: window.__wfpdf.S.docs.map(d => d.name).sort(), ordner: window.__wfpdf.S.ordner.map(o => o.name).sort(),
  demo: document.documentElement.classList.contains('wpp-demo'), marke: !!document.getElementById('wppDemoMarke'), aktiv: window.WFPDemo.aktiv }));
async function einstellungen(page) {
  await page.click('#btnEinst'); await page.waitForSelector('#wppDemo [data-pro-knopf]', { timeout: 15000 });
}
async function tippUndNeu(page, knopf) {
  await Promise.all([page.waitForNavigation({ timeout: 30000 }), page.click('#wppDemo [data-pro-knopf="' + knopf + '"]')]);
  await bereit(page);
}
const demoFertig = page => page.waitForFunction(() => window.__wfpdf.S.docs.length >= 10 && !window.WFPDemo.stand.laeuft, null, { timeout: 90000 });

test('B Demo an/aus: getrennter Bestand, Import bleibt in der Demo, Neuladen, Zurücksetzen, Eingang wartet', async (t) => {
  const url = await server(t), b = await browser(t);
  const eingangPdf = (await readFile(join(root, 'native/demo/praxis-termin.pdf'))).toString('base64');
  const context = await b.newContext({ viewport: { width: 1280, height: 800 } }); await hülle(context, eingangPdf);
  const page = await context.newPage(); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
  await page.goto(url); await bereit(page);

  // 1 Eigene Dokumente; der Eingang erscheint außerhalb der Demo – „Nicht einlesen“ lassen wir stehen (noch nicht quittiert)
  assert.equal(await eigeneEinlesen(page), 2, 'zwei eigene Dokumente');
  await page.waitForSelector('#nativeIncoming', { timeout: 15000 });
  const vorher = await rohstand(page, 'WorkflohPDF1');
  assert.deepEqual(vorher.namen, ['Eigenes Dokument Eins', 'Eigenes Dokument Zwei']);
  assert.ok(!(await sichtbar(page)).demo, 'ohne Demo kein roter Rahmen');
  assert.equal(await page.locator('#wppDemoMarke').count(), 0, 'ohne Demo kein DEMO im Kopf');

  // 2 Demo öffnen: wirkt sofort (Neuladen), eigene unsichtbar, 10 erfundene in 4 Ordnern, DEMO + roter Rahmen
  await einstellungen(page); await tippUndNeu(page, 'demo-oeffnen'); await demoFertig(page);
  let s = await sichtbar(page);
  assert.ok(s.demo && s.marke && s.aktiv, 'DEMO im Kopf, roter Rahmen');
  assert.deepEqual(s.namen, DOKUMENTE.map(d => d.name).sort(), 'genau die 10 Demo-Dokumente');
  assert.deepEqual(s.ordner, [...ORDNER].sort(), 'die 4 Demo-Ordner');
  assert.ok(!s.namen.some(n => n.startsWith('Eigenes')), 'eigene Dokumente in der Demo unsichtbar');
  assert.equal(await page.locator('#nativeIncoming').count(), 0, 'Eingang wird in der Demo nicht angeboten');
  assert.equal(await page.evaluate(() => typeof window.WFPNativeIncoming), 'undefined', 'Eingang in der Demo nicht angeschlossen');
  assert.equal(await page.evaluate(() => typeof window.WPPNetz), 'undefined', 'Netz-Antworten in der Demo nicht angeschlossen');
  assert.equal(await page.evaluate(() => localStorage.getItem('probe_ack')), null, 'Eingang in der Demo nicht quittiert');
  const liste = await page.evaluate(() => indexedDB.databases().then(l => l.map(d => d.name)));
  assert.ok(liste.includes('WorkflohPDF1') && !liste.some(n => n.startsWith('WPP-Demo-v1:')), 'databases() zeigt in der Demo nur den Demo-Bestand unter dem gewohnten Namen: ' + liste);
  const roh = await rohstand(page, 'WPP-Demo-v1:WorkflohPDF1');
  assert.equal(roh.namen.length, 10, 'die Demo liegt in ihrer eigenen Datenbank');
  // Der Scan hat keine Textebene, das Formular leere Felder, das ausgefüllte gefüllte, der Mietvertrag 6 Seiten, der Stapel 4
  const art = await page.evaluate(() => Object.fromEntries(window.__wfpdf.S.docs.map(d => [d.name, { seiten: (d.pages || []).length, felder: (d.fields || []).length, voll: (d.fields || []).filter(f => f.value && f.value !== false).length }])));
  assert.equal(art['Mietvertrag Amselweg 7 (6 Seiten)'].seiten, 6, 'mehrseitig');
  assert.equal(art['Stapel – drei Briefe ungetrennt'].seiten, 4, 'Stapel mit drei Briefen auf 4 Seiten');
  assert.ok(art['Antrag Bewohnerparken (leer)'].felder >= 7 && art['Antrag Bewohnerparken (leer)'].voll === 0, 'Formular mit leeren Feldern');
  assert.ok(art['Anmeldung Musikschule (ausgefüllt)'].voll >= 7, 'Formular mit ausgefüllten Feldern');
  const scanText = await page.evaluate(async () => { const d = window.__wfpdf.S.docs.find(x => x.name.includes('gescannt')); const b = await WFP.DB.getFile(d.id);
    const p = await pdfjsLib.getDocument({ data: b.slice(0) }).promise; const tc = await (await p.getPage(1)).getTextContent(); return tc.items.map(i => i.str).join('').length; });
  assert.equal(scanText, 0, 'gescannter Brief ohne Textebene');

  // 3 Import in der Demo bleibt in der Demo
  await page.evaluate(async () => { const { PDFDocument } = PDFLib; const p = await PDFDocument.create(); p.addPage([300, 300]);
    await window.__wfpdf.importDateien([new File([await p.save()], 'Nur in der Demo.pdf', { type: 'application/pdf' })], null, { still: true }); });
  assert.ok((await sichtbar(page)).namen.includes('Nur in der Demo'));

  // 4 Neuladen behält die Ebene (und den Import)
  await page.reload(); await bereit(page); await demoFertig(page);
  s = await sichtbar(page);
  assert.ok(s.demo && s.aktiv, 'nach dem Neuladen weiter in der Demo');
  assert.equal(s.namen.length, 11, '10 + 1 eingelesen');

  // 5 Zurücksetzen nach Bestätigung: Import weg, 10 Demo-Dokumente neu
  await einstellungen(page);
  await page.click('#wppDemo [data-pro-knopf="demo-zuruecksetzen"]');
  await page.waitForSelector('#wppDemo [data-pro-knopf="demo-ja"]');
  await page.click('#wppDemo [data-pro-knopf="demo-nein"]');
  assert.equal(await page.locator('#wppDemo [data-pro-knopf="demo-ja"]').count(), 0, 'Abbrechen fragt nicht weiter');
  await page.click('#wppDemo [data-pro-knopf="demo-zuruecksetzen"]');
  await tippUndNeu(page, 'demo-ja'); await demoFertig(page);
  s = await sichtbar(page);
  assert.ok(s.aktiv, 'nach dem Zurücksetzen weiter in der Demo');
  assert.deepEqual(s.namen, DOKUMENTE.map(d => d.name).sort(), 'Zurücksetzen: genau die 10 erfundenen, Import weg');

  // 6 Demo verlassen: eigene Dokumente byte-gleich und vollständig, Demo-Dokumente weg, der Eingang erscheint wieder
  await page.evaluate(async () => { const { PDFDocument } = PDFLib; const p = await PDFDocument.create(); p.addPage([300, 300]);
    await window.__wfpdf.importDateien([new File([await p.save()], 'Zweiter Demo-Import.pdf', { type: 'application/pdf' })], null, { still: true }); });
  await einstellungen(page); await tippUndNeu(page, 'demo-verlassen');
  s = await sichtbar(page);
  assert.ok(!s.demo && !s.marke && !s.aktiv, 'kein DEMO, kein roter Rahmen');
  assert.deepEqual(s.namen, ['Eigenes Dokument Eins', 'Eigenes Dokument Zwei'], 'nur die eigenen Dokumente');
  const nachher = await rohstand(page, 'WorkflohPDF1');
  assert.deepEqual(nachher.namen, vorher.namen, 'eigene vollständig');
  assert.deepEqual(nachher.dateien, vorher.dateien, 'eigene Dateien byte-gleich');
  assert.deepEqual(nachher.docs, vorher.docs, 'eigene Einträge unverändert');
  assert.deepEqual(nachher.ordner, vorher.ordner, 'eigene Ordner unverändert');
  await page.waitForSelector('#nativeIncoming', { timeout: 15000 });

  // 7 Wieder hinein: die Demo blieb gespeichert (mit dem zweiten Import)
  await einstellungen(page); await tippUndNeu(page, 'demo-oeffnen'); await demoFertig(page);
  s = await sichtbar(page);
  assert.ok(s.namen.includes('Zweiter Demo-Import') && s.namen.length === 11, 'Demo bleibt nach dem Verlassen gespeichert');
  assert.deepEqual(fehler, [], 'keine Seitenfehler');
});

test('C Lage 360×740 und 1280×800: DEMO im Kopf, Kasten in den Einstellungen, kein Querlaufen', async (t) => {
  const url = await server(t), b = await browser(t);
  for (const [w, h] of [[360, 740], [1280, 800]]) {
    const context = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: FOTOS ? 2 : 1 }); await hülle(context, btoa('x'));
    await context.addInitScript(() => { try { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('probe_ack', '1'); } catch (_) {} });
    const page = await context.newPage(); await page.goto(url); await bereit(page); await demoFertig(page);
    await page.waitForTimeout(500);
    if (FOTOS) await page.waitForFunction(() => !document.querySelector('#toast.an'), null, { timeout: 15000 }).then(() => page.waitForTimeout(400));   // Meldung „… eingelesen“ weg
    const lage = await page.evaluate(() => { const m = document.getElementById('wppDemoMarke').getBoundingClientRect(), k = document.querySelector('header.kopf');
      return { h: m.height, rechts: m.right, breite: innerWidth, quer: document.documentElement.scrollWidth > innerWidth + 1, rahmen: getComputedStyle(k).boxShadow, mycel: [...document.querySelectorAll('.mycel-platz')].every(e => !e.offsetParent) }; });
    assert.ok(lage.h >= 22 && lage.h <= 24, w + ' px: DEMO-Chip 22 px hoch (' + lage.h + ')');
    assert.ok(lage.rechts <= lage.breite, w + ' px: DEMO im Bild');
    assert.ok(!lage.quer, w + ' px: kein Querlaufen');
    assert.ok(lage.mycel, w + ' px: Mycel-Blase in der Demo ausgeblendet');
    assert.match(lage.rahmen, /rgb\(198, 40, 40\)/, w + ' px: roter Rahmen');
    if (FOTOS) { await mkdir(join(root, 'docs/vorschau/1.0.30'), { recursive: true }); await page.screenshot({ path: join(root, `docs/vorschau/1.0.30/demo-bibliothek-${w}x${h}.png`) }); }
    await einstellungen(page);
    await page.locator('#wppDemo').scrollIntoViewIfNeeded();
    const k = await page.evaluate(() => { const r = document.getElementById('wppDemo').getBoundingClientRect(); return { r: r.right, b: innerWidth, knopf: document.querySelector('#wppDemo [data-pro-knopf]').getBoundingClientRect().height }; });
    assert.ok(k.r <= k.b + 1, w + ' px: Kasten passt');
    assert.ok(k.knopf >= 24, w + ' px: Knopf mindestens 24 px');
    assert.equal(await page.locator('#stSicherung').isVisible(), false, w + ' px: Sicherung in der Demo nicht angeboten');
    if (FOTOS) await page.screenshot({ path: join(root, `docs/vorschau/1.0.30/demo-einstellungen-${w}x${h}.png`) });
    await context.close();
  }
});
