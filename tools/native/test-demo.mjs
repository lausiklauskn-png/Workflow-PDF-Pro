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
// Seit dem automatischen Einlesen (21.12.2026, „Wer teilt, will einlesen“) kommt der Eingang erst, wenn „probe_eingang“ gesetzt ist –
// die Probe lässt ihn WÄHREND der Demo ankommen: dort wartet er, nach dem Verlassen wird er in die eigene Bibliothek eingelesen.
async function hülle(context, pdfB64) {
  await context.addInitScript((pdf) => {
    const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.29' });
    const bytes = Uint8Array.from(atob(pdf), c => c.charCodeAt(0));
    const sha = crypto.subtle.digest('SHA-256', bytes).then(h => [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''));
    const eingang = {
      async pending() { if (!localStorage.getItem('probe_eingang') || localStorage.getItem('probe_ack')) return { empty: true }; return { id: 'probe-b1', files: [{ id: 'f1', name: 'Geteilt-von-aussen.pdf', mime: 'application/pdf', size: bytes.length, sha256: await sha }] }; },
      async read({ offset }) { return { data: btoa(String.fromCharCode(...bytes.slice(offset))), done: true }; },
      async acknowledge() { localStorage.setItem('probe_ack', '1'); return {}; },
      addListener() { return { remove() {} }; }
    };
    // Scanner-Direktstart (ProScanDirektPlugin): die Anfrage bleibt im Plugin, bis offen() sie EINMAL abholt (hier in localStorage
    // „probe_scan“ gehalten, weil das Plugin ein Neuladen der Seite überlebt). Gezählt wird jedes offen() in „probe_scan_rufe“.
    const scan = {
      async offen() { localStorage.setItem('probe_scan_rufe', String(+(localStorage.getItem('probe_scan_rufe') || 0) + 1));
        const von = localStorage.getItem('probe_scan'); localStorage.removeItem('probe_scan'); return { scan: !!von, von: von || '' }; },
      addListener() { return { remove() {} }; }
    };
    // Ablage/Tresor (WorkflowVault): jeder Aufruf wird gezählt (window.__vaultRufe), Antwort „keine Ablage eingerichtet“.
    window.__vaultRufe = [];
    const vault = new Proxy({}, { get: (_, name) => name === 'then' ? undefined : (name === 'addListener' ? () => ({ remove() {} })
      : async (...a) => { window.__vaultRufe.push(String(name)); return { configured: false, unlocked: false, ids: [], empty: true }; }) });
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f, WorkflowIncoming: eingang, WorkflowScanDirekt: scan, WorkflowVault: vault } };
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
  // Der neue Kopf (native-bibliothek.js) blendet das Zahnrad des Kerns aus; die Kachel „Einstellungen“ tippt es an.
  await page.evaluate(() => document.getElementById('btnEinst').click());
  // Einstellungen neu (WPP-B5): der Kasten liegt im Abschnitt „Demo“ – erst aufklappen
  await page.waitForFunction(() => window.WPPEinstellungen?.oeffnen('demo') && !document.getElementById('wppEsRumpf-demo').hidden, null, { timeout: 15000 });
  await page.waitForSelector('#wppDemo [data-pro-knopf]', { timeout: 15000 });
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

  // 1 Eigene Dokumente (noch kein Eingang)
  assert.equal(await eigeneEinlesen(page), 2, 'zwei eigene Dokumente');
  const vorher = await rohstand(page, 'WorkflohPDF1');
  assert.ok((await page.evaluate(() => window.__vaultRufe.length)) > 0, 'außerhalb der Demo spricht die Hülle mit der Ablage (Probe sieht Aufrufe)');
  assert.deepEqual(vorher.namen, ['Eigenes Dokument Eins', 'Eigenes Dokument Zwei']);
  assert.ok(!(await sichtbar(page)).demo, 'ohne Demo kein roter Rahmen');
  assert.equal(await page.locator('#wppDemoMarke').count(), 0, 'ohne Demo kein DEMO im Kopf');

  // 2 Demo öffnen: wirkt sofort (Neuladen), eigene unsichtbar, 10 erfundene in 4 Ordnern, DEMO + roter Rahmen
  // Ein Eingang von außen kommt an, während die Demo aufgeht: er wartet im Vorrat (nicht quittiert, nicht in die Demo)
  await page.evaluate(() => localStorage.setItem('probe_eingang', '1'));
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

  assert.deepEqual(await page.evaluate(() => window.__vaultRufe), [], 'in der Demo kein einziger Aufruf an Ablage/Tresor');
  assert.equal(await page.locator('#wppDemo, #stNativeVault').count(), 0, 'Einstellungen noch zu');

  // 2b Scanner-Direktstart aus einer anderen App während der Demo: bleibt liegen, wird nicht in die Demo geholt
  const anzahlVorScan = (await sichtbar(page)).namen.length;
  await page.evaluate(() => { localStorage.removeItem('probe_scan_rufe'); localStorage.setItem('probe_scan', 'BookLedgerPro'); });
  await page.reload(); await bereit(page); await demoFertig(page); await page.waitForTimeout(800);
  assert.equal(await page.evaluate(() => localStorage.getItem('probe_scan_rufe')), null, 'in der Demo wird die Scan-Anfrage nicht abgeholt');
  assert.equal(await page.evaluate(() => localStorage.getItem('probe_scan')), 'BookLedgerPro', 'die Scan-Anfrage wartet');
  assert.equal(await page.locator('.scan').count(), 0, 'in der Demo öffnet kein Scanner');
  assert.equal((await sichtbar(page)).namen.length, anzahlVorScan, 'nichts in die Demo geholt');

  // 2c Läuft etwas im Hintergrund, wird nicht umgeschaltet (und nichts neu geladen)
  await page.evaluate(async () => { window.__probeAufgabe = await window.ProHintergrund.beginnen({ art: 'probe', titel: 'Probe' }); });
  await einstellungen(page);
  await page.click('#wppDemo [data-pro-knopf="demo-verlassen"]');
  await page.waitForSelector('#wppDemo [data-demo-gesperrt]', { timeout: 5000 });
  assert.ok((await sichtbar(page)).aktiv, 'gesperrt: weiter in der Demo');
  assert.equal(await page.evaluate(() => localStorage.getItem('wpp_demo_v1')), '1', 'gesperrt: Ebene unverändert');
  await page.evaluate(() => { window.__probeAufgabe.ende(); document.querySelector('dialog[open] [data-x], dialog[open] .knopf')?.click(); });
  await page.keyboard.press('Escape');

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
  // Außerhalb der Demo wird der wartende Eingang automatisch in die EIGENE Bibliothek eingelesen und erst danach quittiert
  await page.waitForFunction(() => localStorage.getItem('probe_ack') === '1' && window.__wfpdf.S.docs.some(d => d.name === 'Geteilt-von-aussen'), null, { timeout: 30000 });
  s = await sichtbar(page);
  assert.ok(!s.demo && !s.marke && !s.aktiv, 'kein DEMO, kein roter Rahmen');
  assert.deepEqual(s.namen, ['Eigenes Dokument Eins', 'Eigenes Dokument Zwei', 'Geteilt-von-aussen'], 'die eigenen Dokumente und der Eingang');
  const nachher = await rohstand(page, 'WorkflohPDF1');
  assert.deepEqual(nachher.namen.filter(n => n !== 'Geteilt-von-aussen'), vorher.namen, 'eigene vollständig');
  assert.deepEqual(Object.fromEntries(Object.entries(nachher.dateien).filter(([k]) => k in vorher.dateien)), vorher.dateien, 'eigene Dateien byte-gleich');
  assert.deepEqual(nachher.docs.filter(d => !d.includes('Geteilt-von-aussen')), vorher.docs, 'eigene Einträge unverändert');
  assert.deepEqual(nachher.ordner, vorher.ordner, 'eigene Ordner unverändert');
  // Die gewartete Scan-Anfrage wird nach dem Verlassen ausgeführt: der Scanner geht auf (nicht in der Demo)
  await page.waitForSelector('.scan', { timeout: 15000 });
  assert.equal(await page.evaluate(() => localStorage.getItem('probe_scan')), null, 'Scan-Anfrage abgeholt');
  await page.click('.scan [data-schliessen]');
  await page.waitForFunction(() => !document.querySelector('.scan'), null, { timeout: 10000 });

  // 7 Wieder hinein über die Kachel „Demo“ im Feld (˄): die Demo blieb gespeichert (mit dem zweiten Import)
  await page.click('#wppMehr');
  const k = page.locator('[data-wpp-k="demo"]').last(); await k.waitFor({ timeout: 10000 });
  assert.equal(await k.getAttribute('aria-pressed'), null, 'Kachel außerhalb der Demo nicht gedrückt');
  await Promise.all([page.waitForNavigation({ timeout: 30000 }), k.click()]); await bereit(page); await demoFertig(page);
  s = await sichtbar(page);
  assert.ok(s.namen.includes('Zweiter Demo-Import') && s.namen.length === 11, 'Demo bleibt nach dem Verlassen gespeichert');
  await page.click('#wppMehr');
  const kd = page.locator('[data-wpp-k="demo"]').last(); await kd.waitFor({ timeout: 10000 });
  assert.equal(await kd.getAttribute('aria-pressed'), 'true', 'Kachel in der Demo gedrückt');
  assert.equal(await page.locator('[data-wpp-k="tresor"], [data-wpp-k="sichern"], [data-wpp-k="netz"]').count(), 0, 'Tresor, Sichern, Mycel in der Demo nicht im Feld');
  await Promise.all([page.waitForNavigation({ timeout: 30000 }), kd.click()]); await bereit(page);
  assert.ok(!(await sichtbar(page)).aktiv, 'Kachel verlässt die Demo sofort');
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
    assert.equal(await page.evaluate(() => document.getElementById('wppDemoMarke').parentElement.id), 'wppMarkeZeile', w + ' px: DEMO in der Zeile unter dem Namen (neben der Version)');
    const lage = await page.evaluate(() => { const m = document.getElementById('wppDemoMarke').getBoundingClientRect(), k = document.querySelector('header.kopf');
      return { h: m.height, rechts: m.right, breite: innerWidth, quer: document.documentElement.scrollWidth > innerWidth + 1, rahmen: getComputedStyle(k).boxShadow }; });
    assert.ok(lage.h >= 22 && lage.h <= 24, w + ' px: DEMO-Chip 22 px hoch (' + lage.h + ')');
    assert.ok(lage.rechts <= lage.breite, w + ' px: DEMO im Bild');
    assert.ok(!lage.quer, w + ' px: kein Querlaufen');
    assert.match(lage.rahmen, /rgb\(198, 40, 40\)/, w + ' px: roter Rahmen');
    if (FOTOS) { await mkdir(join(root, 'docs/vorschau/1.0.30'), { recursive: true }); await page.screenshot({ path: join(root, `docs/vorschau/1.0.30/demo-bibliothek-${w}x${h}.png`) }); }
    await page.click('#wppMehr'); await page.locator('#wppFeld [data-wpp-k="demo"], [data-wpp-k="demo"]').last().scrollIntoViewIfNeeded();
    assert.equal(await page.locator('[data-wpp-k="demo"]').last().getAttribute('aria-pressed'), 'true', w + ' px: Kachel „Demo“ im Feld, gedrückt');
    if (FOTOS) await page.screenshot({ path: join(root, `docs/vorschau/1.0.30/demo-feld-${w}x${h}.png`) });
    await page.click('#wppMehr');
    // Der DEMO-Chip im Kopf öffnet die Einstellungen mit aufgeklapptem Abschnitt „Demo“ (Einstellungen neu, WPP-B5)
    await page.click('#wppDemoMarke');
    await page.waitForFunction(() => window.WPPEinstellungen?.offen() === 'demo' && !document.getElementById('wppEsRumpf-demo').hidden, null, { timeout: 15000 });
    await page.waitForSelector('#wppDemo [data-pro-knopf]');
    await page.locator('#wppDemo').scrollIntoViewIfNeeded();
    for (const k of ['ablage', 'sicherung']) assert.deepEqual(await page.evaluate(k => window.WPPEinstellungen.zustand(k), k), { text: 'in der Demo aus', art: 'neutral' }, w + ' px: ' + k + ' in der Demo nicht rot');
    const k = await page.evaluate(() => { const r = document.getElementById('wppDemo').getBoundingClientRect(); return { r: r.right, b: innerWidth, knopf: document.querySelector('#wppDemo [data-pro-knopf]').getBoundingClientRect().height }; });
    assert.ok(k.r <= k.b + 1, w + ' px: Kasten passt');
    assert.ok(k.knopf >= 24, w + ' px: Knopf mindestens 24 px');
    // Einstellungen neu (WPP-B5): den Abschnitt „Sicherung“ aufklappen – zugeklappt wäre der Knopf ohnehin unsichtbar
    await page.waitForFunction(() => window.WPPEinstellungen.oeffnen('sicherung') && !document.getElementById('wppEsRumpf-sicherung').hidden);
    assert.equal(await page.locator('#stSicherung').count(), 1, w + ' px: Knopf vorhanden (nur verborgen)');
    assert.equal(await page.locator('#stSicherung').isVisible(), false, w + ' px: Sicherung in der Demo nicht angeboten');
    await page.waitForFunction(() => window.WPPEinstellungen.oeffnen('demo'));
    if (FOTOS) await page.screenshot({ path: join(root, `docs/vorschau/1.0.30/demo-einstellungen-${w}x${h}.png`) });
    await context.close();
  }
});

test('D Ruhig befüllen: beim ersten Öffnen genau EIN Hinweis „Demo bereit“, keine „eingelesen“-Meldungen; danach keiner', async (t) => {
  const url = await server(t), b = await browser(t);
  const context = await b.newContext({ viewport: { width: 1280, height: 800 } }); await hülle(context, btoa('x'));
  await context.addInitScript(() => {
    try { localStorage.setItem('probe_ack', '1'); } catch (_) {}
    // Jede WIRKLICH sichtbare Meldung, Bild für Bild (Fund B1: der Kern blendet #toast mit .25s über, visibility allein blitzt noch auf).
    window.__toasts = [];
    const blick = () => { const el = document.getElementById('toast');
      if (el) { const c = getComputedStyle(el), x = el.textContent.trim(); if (x && c.visibility !== 'hidden' && +c.opacity > 0.01 && window.__toasts[window.__toasts.length - 1] !== x) window.__toasts.push(x); }
      requestAnimationFrame(blick); };
    requestAnimationFrame(blick);
  });
  const page = await context.newPage(); await page.goto(url); await bereit(page);
  await page.evaluate(() => window.WFPDemo.oeffnen()).catch(() => {});
  await page.waitForFunction(() => window.WFPDemo?.aktiv && document.readyState === 'complete', null, { timeout: 30000 }); await bereit(page); await demoFertig(page);
  await page.waitForTimeout(800);
  let toasts = await page.evaluate(() => window.__toasts);
  assert.equal(toasts.filter(x => /eingelesen/.test(x)).length, 0, 'keine Meldung „… eingelesen“ beim Befüllen: ' + JSON.stringify(toasts));
  assert.equal(toasts.filter(x => /Demo bereit/.test(x)).length, 1, 'genau ein Hinweis „Demo bereit“: ' + JSON.stringify(toasts));
  assert.match(toasts.find(x => /Demo bereit/.test(x)), /10 erfundene Dokumente in 4 Ordnern/);
  assert.equal(toasts.length, 1, 'sonst keine Meldung: ' + JSON.stringify(toasts));
  assert.ok(!(await page.evaluate(() => document.documentElement.classList.contains('wpp-demo-fuellt'))), 'Meldungen danach wieder sichtbar');
  // Neuladen: schon befüllt – kein Hinweis mehr
  await page.reload(); await bereit(page); await demoFertig(page); await page.waitForTimeout(1500);
  toasts = await page.evaluate(() => window.__toasts);
  assert.deepEqual(toasts.filter(x => /Demo bereit|eingelesen/.test(x)), [], 'nach dem Neuladen kein Hinweis: ' + JSON.stringify(toasts));
  // Eine gewöhnliche Meldung des Kerns ist in der Demo weiter sichtbar
  await page.evaluate(() => window.__wfpdf.dlg.toast('Probe-Meldung')); await page.waitForTimeout(400);
  assert.ok((await page.evaluate(() => window.__toasts)).includes('Probe-Meldung'), 'Meldungen nicht dauerhaft unterdrückt');
  // Steht beim Beginn des Befüllens schon ein Hinweis, ist er im nächsten Bild weg (kein Ausblenden über .25s)
  const sofort = await page.evaluate(async () => { const el = document.getElementById('toast'), vorher = getComputedStyle(el).visibility; document.documentElement.classList.add('wpp-demo-fuellt');
    const r = getComputedStyle(el).visibility; document.documentElement.classList.remove('wpp-demo-fuellt'); return [vorher, r]; });
  assert.deepEqual(sofort, ['visible', 'hidden'], 'stehender Hinweis verschwindet sofort');
});
