// „Stapel prüfen“ (native/native-stapel.mjs, Kern aus der Familienakte unter native/stapel-kern/).
// Teil A ohne Browser: Herkunft (Pin Quelle + Übersetzung, Byte ändern → rot), Trennblatt (QR „FA-TRENNBLATT-1“).
// Teil B im gebündelten App-Stand (Android-Hülle gestellt): erfundene Briefe als Bild-PDF „gescannt“ (ohne Textschicht).
//   B1 Trennblatt erkannt, fremder QR-Code nicht · B2 3-Brief-Stapel mit ECHTER Texterkennung → Vorschlag ·
//   B3 abgewählter Schnitt → weniger Teile, NICHTS ohne Bestätigung, Korrektur landet im Text, lesbare Kopie (Name, durchsuchbar,
//   aus = keine Datei), Zurückholen · C Masse: 31 PDFs mit 120 Seiten, Abbrechen und Fortsetzen, Hintergrund-Dienst.
// In B3/C ist die Texterkennung gestellt (feste Zeilen je Seite), damit die Mechanik genau prüfbar ist; die echte Erkennung prüft B2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join, extname } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { pruefen as kernPruefen } from './stapel-kern-nachziehen.mjs';
import { pruefen as blattPruefen } from './trennblatt-erzeugen.mjs';
import { warteBis } from './warten.mjs';

const sha = b => createHash('sha256').update(b).digest('hex');
// Nur für die Gegenprobe (tools/native/gegenprobe-stapel.mjs): STAPEL_NUR=B3,C führt nur diese Fälle aus. In der CI nie gesetzt.
const NUR = (process.env.STAPEL_NUR || '').split(',').filter(Boolean);
const fall = name => NUR.length && !NUR.some(n => name.startsWith(n + ' ')) ? { skip: 'nur Gegenprobe ' + NUR.join(',') } : {};

test('A1 Herkunft des Stapel-Kerns: Pin, Übersetzung, Bündel; Gegenprobe: ein Byte geändert → rot', fall('A1 Herkunft des Stapel-Kerns: Pin, Übersetzung, Bündel; Gegenprobe: ein Byte geändert → rot'), async () => {
  const pin = await kernPruefen();
  assert.equal(pin.quelle, 'lausiklauskn-png/Meine-Familienakte');
  assert.match(pin.commit || '', /^[0-9a-f]{40}$/, 'Quell-Commit voll festgehalten');
  assert.deepEqual(Object.keys(pin.dateien), ['erkennung.ts', 'lesbar.ts']);
  const html = await readFile(join(root, 'www/index.html'), 'utf8');
  const stapel = await readFile(join(root, 'www/native/native-stapel.mjs'), 'utf8');
  const kern = stapel.match(/from '\.\/(stapel-kern-[0-9a-f]{12})\/erkennung\.mjs'/);
  assert.ok(kern, 'Bündel lädt den Kern aus einem Ordner mit Prüfsumme');
  for (const [, d] of Object.entries(pin.dateien)) assert.equal(sha(await readFile(join(root, 'www/native', kern[1], d.ergebnis))), d.ergebnisSha256, 'Bündel = Pin: ' + d.ergebnis);
  assert.match(html, /<script type="module" src="native\/native-stapel\.mjs\?v=[0-9a-f]{64}"><\/script>/);
  // Kern 1.2.0 bringt eigenes „Stapel prüfen“ und einen Lesekern-Anschluss mit: in der App laufen nur die Pro-Anschlüsse
  for (const kernTag of ['assets/stapel.js', 'assets/lesekern-anschluss.js', 'assets/lesekern/seite-putzen.js', 'assets/lesekern/paddle-leser.js'])
    assert.ok(!html.includes('<script defer src="' + kernTag), 'Kern-Anschluss nicht geladen: ' + kernTag);
  // Gegenproben: ein Byte in der übersetzten Datei bzw. in der Quelle → Prüfung rot
  for (const datei of ['native/stapel-kern/erkennung.mjs', 'native/stapel-kern/quelle/lesbar.ts']) {
    const p = join(root, datei), alt = await readFile(p);
    try {
      const neu = Buffer.from(alt); neu[neu.length - 2] = neu[neu.length - 2] === 0x20 ? 0x21 : 0x20; await writeFile(p, neu);
      await assert.rejects(kernPruefen(), /Stapel-Kern/, 'Byte geändert in ' + datei + ' muss rot werden');
    } finally { await writeFile(p, alt); }
  }
  await kernPruefen();
});

test('A2 Trennblatt: QR „FA-TRENNBLATT-1“ = Muster des Kerns, Datei = erzeugtes Blatt', fall('A2 Trennblatt: QR „FA-TRENNBLATT-1“ = Muster des Kerns, Datei = erzeugtes Blatt'), async () => {
  assert.match(await blattPruefen(), /^[0-9a-f]{64}$/);
  const k = await import(join(root, 'native/stapel-kern/erkennung.mjs'));
  assert.equal(k.TRENNBLATT_INHALT, 'FA-TRENNBLATT-1');
});

// ---------- Browser ----------
const Z = (t, y, x = 120, gr = 30, fett = false) => ({ t, y, x, gr, fett });
const BRIEF = {
  strom: [Z('Stadtwerke Musterstadt GmbH · Postfach 100 · 12345 Musterstadt', 90, 120, 22), Z('Max Mustermann', 270), Z('Hauptstraße 1', 312), Z('12345 Musterstadt', 354),
    Z('Musterstadt, 12.11.2026', 470, 760), Z('Betreff: Jahresabrechnung Strom 2026', 570, 120, 32, true), Z('Sehr geehrter Herr Mustermann,', 670),
    Z('anbei erhalten Sie Ihre Jahresabrechnung für das Jahr 2026.', 730), Z('Bitte zahlen Sie den Betrag bis zum 15.12.2026.', 780),
    Z('Mit freundlichen Grüßen', 900), Z('Ihre Stadtwerke Musterstadt', 950)],
  steuer1: [Z('Finanzamt Beispielhausen · Amtsweg 5 · 54321 Beispielhausen', 90, 120, 22), Z('Max Mustermann', 270), Z('Hauptstraße 1', 312), Z('12345 Musterstadt', 354),
    Z('Beispielhausen, 03.11.2026', 470, 760), Z('Betreff: Bescheid über Einkommensteuer 2025', 570, 120, 32, true), Z('Sehr geehrte Damen und Herren,', 670),
    Z('für das Jahr 2025 wird die Einkommensteuer festgesetzt.', 730), Z('Die Berechnung finden Sie auf der nächsten Seite.', 780), Z('Seite 1 von 2', 1640, 1000, 24)],
  steuer2: [Z('Berechnung der Einkommensteuer 2025', 200, 120, 32, true), Z('Zu versteuerndes Einkommen: 41.250 Euro', 280), Z('Festgesetzte Steuer: 6.912 Euro', 330),
    Z('Gegen diesen Bescheid ist ein Einspruch bis zum 10.01.2027 möglich.', 430), Z('Mit freundlichen Grüßen', 560), Z('Finanzamt Beispielhausen', 610), Z('Seite 2 von 2', 1640, 1000, 24)],
  kasse: [Z('Gesundheitskasse Nordland · Wellenweg 2 · 23456 Nordstadt', 90, 120, 22), Z('Max Mustermann', 270), Z('Hauptstraße 1', 312), Z('12345 Musterstadt', 354),
    Z('Nordstadt, 20.10.2026', 470, 760), Z('Betreff: Mitgliedsbescheinigung', 570, 120, 32, true), Z('Sehr geehrter Herr Mustermann,', 670),
    Z('hiermit bestätigen wir Ihre Mitgliedschaft seit dem 01.01.2020.', 730), Z('Mit freundlichen Grüßen', 860), Z('Ihre Gesundheitskasse Nordland', 910)],
  rechnung: [Z('Fahrradladen Speiche · Ringstraße 9 · 12345 Musterstadt', 90, 120, 22), Z('Rechnung Nr. 4711', 300, 120, 32, true), Z('Fahrradschloss 1 Stück 39,90 Euro', 400),
    Z('Bitte überweisen Sie mit dem QR-Code unten.', 460)],
};
// gestellte Erkennung: dieselben Zeilen in % der Seite (A4 bei 150 dpi: 1240 × 1754)
const zeilenVon = (b, unsicher = {}) => b.map(z => ({ text: z.t, y: Math.round((z.y - z.gr) / 1754 * 10000) / 100, x: Math.round(z.x / 1240 * 10000) / 100, w: Math.round(z.t.length * z.gr * 0.5 / 1240 * 10000) / 100, h: Math.round(z.gr * 1.2 / 1754 * 10000) / 100, ...(unsicher[z.t] ? { unsicher: unsicher[z.t] } : {}) }));

const HELFER = () => {
  const W = 1240, H = 1754;
  window.__probe = {
    leinwand() { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); return [c, x]; },
    async jpg(c) { const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); return new Uint8Array(await b.arrayBuffer()); },
    async brief(zeilen, qrText) {
      const [c, x] = this.leinwand(); x.fillStyle = '#111';
      for (const z of zeilen) { x.font = (z.fett ? 'bold ' : '') + z.gr + 'px Arial, Helvetica, sans-serif'; x.fillText(z.t, z.x, z.y); }
      if (qrText) { const q = qrcode(0, 'M'); q.addData(qrText); q.make(); const n = q.getModuleCount(), f = 10; for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (q.isDark(r, s)) x.fillRect(200 + s * f, 600 + r * f, f, f); }
      return this.jpg(c);
    },
    async trennblatt() {
      const b = new Uint8Array(await (await fetch('native/trennblatt.pdf')).arrayBuffer());
      const pdf = await pdfjsLib.getDocument({ data: b }).promise, s = await pdf.getPage(1), v = s.getViewport({ scale: W / s.getViewport({ scale: 1 }).width });
      const [c, x] = this.leinwand(); await s.render({ canvasContext: x, viewport: v }).promise; await pdf.destroy(); return this.jpg(c);
    },
    async pdf(bilder) {
      const d = await PDFLib.PDFDocument.create();
      for (const b of bilder) { const img = await d.embedJpg(b); const p = d.addPage([595.28, 841.89]); p.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 }); }
      return d.save();
    },
    // digitale Briefe (Textebene) für die Masse: n Seiten, je Brief „Seite x von n“
    async digital(briefe) {
      const d = await PDFLib.PDFDocument.create(), f = await d.embedFont(PDFLib.StandardFonts.Helvetica);
      for (const br of briefe) for (let s = 1; s <= br.seiten; s++) {
        const p = d.addPage([595.28, 841.89]), t = (txt, y, gr = 11) => p.drawText(txt, { x: 60, y: 841.89 - y, size: gr, font: f });
        if (s === 1) { t(br.absender + ' · Postfach 1 · 12345 Musterstadt', 50, 8); t('Max Mustermann', 130); t('Hauptstraße 1', 145); t('12345 Musterstadt', 160); t('Musterstadt, ' + br.datum, 220); t('Betreff: ' + br.betreff, 260, 12); t('Sehr geehrter Herr Mustermann,', 300); }
        t('Dies ist der Text auf Seite ' + s + ' des Schreibens ' + br.betreff + '. Er hat genug Zeichen für die Textebene.', 340);
        if (s === br.seiten) { t('Mit freundlichen Grüßen', 600); t(br.absender, 615); }
        t('Seite ' + s + ' von ' + br.seiten, 800, 9);
      }
      return d.save();
    },
  };
};

async function umgebung(t) {
  const base = resolve(process.env.WWW || join(root, 'www'));
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(base, '.' + new URL(req.url, 'http://localhost').pathname); if (path !== base && !path.startsWith(base + '/')) throw Error();
      const file = path === base ? join(path, 'index.html') : path;
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.pdf': 'application/pdf' })[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {});
  t.after(() => { browser.close(); server.close(); });
  const fx = { records: new Map(), batch: null, tickets: new Map() }; const key = (s, i) => JSON.stringify([s, i]);
  async function call(method, a = {}) {
    const view = () => fx.batch || fx.records;
    if (method === 'state') return { configured: false, internal: true };
    if (method === 'migration') return { location: null };
    if (method === 'beginBatch') { fx.batch = new Map(fx.records); return { started: true }; }
    if (method === 'abortBatch') { fx.batch = null; return { aborted: true }; }
    if (method === 'commitBatch') { fx.records = fx.batch; fx.batch = null; return { saved: true }; }
    if (method === 'begin') { const ticket = randomUUID(); fx.tickets.set(ticket, { store: a.store, id: a.id, data: Buffer.alloc(0) }); return { ticket }; }
    if (method === 'append') { const it = fx.tickets.get(a.ticket); it.data = Buffer.concat([it.data, Buffer.from(a.data, 'base64')]); return { ok: true }; }
    if (method === 'finish') { const it = fx.tickets.get(a.ticket); it.hash = sha(it.data); view().set(key(it.store, it.id), it); fx.tickets.delete(a.ticket); return { saved: true, size: it.data.length, hash: it.hash }; }
    if (method === 'info') { const it = view().get(key(a.store, a.id)); return it ? { exists: true, size: it.data.length, hash: it.hash } : { exists: false }; }
    if (method === 'read') { const it = view().get(key(a.store, a.id)); return { data: it.data.subarray(a.offset, a.offset + 262144).toString('base64') }; }
    if (method === 'list') return { ids: [...view().keys()].map(k => JSON.parse(k)).filter(k => k[0] === a.store).map(k => k[1]) };
    if (method === 'remove') { view().delete(key(a.store, a.id)); return { saved: true }; }
    if (method === 'recoveryInfo') return { exists: false };
    if (method === 'tresorZustand') return { gewaehlt: false, offen: false };
    if (method === 'tresorFach') return { fach: a.fach, eintraege: [] };
    return {};
  }
  const names = ['tresorFach', 'state', 'migration', 'choose', 'unlock', 'lock', 'prepareMigration', 'completeMigration', 'cancelMigration', 'beginBatch', 'abortBatch', 'commitBatch', 'begin', 'append', 'finish', 'abort', 'info', 'read', 'list', 'remove', 'recoveryInfo', 'createRecovery', 'ordnerOeffnen', 'tresorZustand', 'tresorEinziehen', 'tresorVerzeichnis', 'tresorSperren', 'tresorVerbinden'];
  async function seite({ ocr = null, ordnerWahl = false, groesse = { width: 1200, height: 900 }, lang = 'de', faktor = 1 } = {}) {
    const page = await browser.newPage({ viewport: groesse, deviceScaleFactor: faktor }); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    page.dialoge = []; page.ablehnen = false; page.on('dialog', d => { page.dialoge.push(d.message()); return page.ablehnen ? d.dismiss() : d.accept(); });
    if (lang !== 'de') await page.addInitScript(l => { try { localStorage.setItem('wfpdf_sprache_v1', JSON.stringify({ lang: l })); } catch (_) {} }, lang);
    await page.exposeFunction('__vaultCall', call);
    await page.addInitScript(([names, ocr, ordnerWahl]) => {
      const wrap = list => Object.fromEntries(list.map(m => [m, async a => { try { return await __vaultCall(m, a); } catch (e) { throw { code: 'UNKNOWN' }; } }]));
      const files = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) files[m] = async () => ({}); files.appInfo = async () => ({ version: '1.0.27' });
      // Android-Hintergrunddienst gestellt: jede Meldung wird mitgeschrieben
      window.__hg = []; const hg = { aufraeumen: async () => ({}), addListener: () => ({ remove() {} }), beginnen: async a => { __hg.push(['beginnen', a.titel]); return { geschuetzt: true }; }, stand: async a => { __hg.push(['stand', a.text]); return {}; }, ende: async () => { __hg.push(['ende']); return {}; } };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: files, WorkflowVault: wrap(names), WorkflowUpdates: wrap(['check', 'openDownload']), ProHintergrund: hg } };
      if (ocr) { window.__ocrFolge = ocr.slice(); window.__wppStapelOcr = async () => (window.__ocrFolge.shift() || []).map(z => ({ ...z })); }
      window.__wppStapelProbe = true;
      if (ordnerWahl) { window.__ordner = { name: 'Lesbar', dateien: new Map([['2026-11-12_Stadtwerke-Musterstadt_Jahresabrechnung-Strom-2026.pdf', new Uint8Array([1])]]) };
        window.showDirectoryPicker = async () => ({ name: 'Lesbar', async *keys() { yield* __ordner.dateien.keys(); }, async getFileHandle(n) { return { async createWritable() { const teile = []; return { async write(b) { teile.push(b); }, async close() { __ordner.dateien.set(n, teile[0]); } }; } }; } }); }
      else window.showDirectoryPicker = undefined;
    }, [names, ocr, ordnerWahl]);
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    await page.waitForFunction(() => window.__wfpdf && window.WPPStapel && (window.WFPDemo?.aktiv || (window.WFPNativeVault && !WFPNativeVault.gate.blocked)) && document.getElementById('btnStapel'));
    await page.evaluate(HELFER);
    return { page, fehler };
  }
  return { seite };
}
// waitForFunction wartet nicht auf Promises: in Node abfragen
async function warte(page, fn, arg, ms = 600000) { const ende = Date.now() + ms; for (;;) { if (await page.evaluate(fn, arg)) return; if (Date.now() > ende) throw new Error('Zeit abgelaufen: ' + fn); await new Promise(r => setTimeout(r, 200)); } }
const bereit = (page, n = 1) => warte(page, async n => { const l = await window.WPPStapel.auftraege(); return !window.WPPStapel.laeuft() && l.filter(a => a.stand === 'bereit').length >= n; }, n);
async function einreihen(page, pdfs) { return page.evaluate(async l => WPPStapel.einreihen(l.map(([name, b]) => ({ name, bytes: new Uint8Array(b) }))), pdfs); }
const stapelPdf = (page, liste) => page.evaluate(async liste => Array.from(await __probe.pdf(await Promise.all(liste.map(x => x === 'TRENN' ? __probe.trennblatt() : __probe.brief(x.z, x.qr))))), liste);

test('B Stapel prüfen im App-Stand', async t => {
  const { seite } = await umgebung(t);

  await t.test('B0 genau ein „Stapel prüfen“, ein Lesekern-Anschluss; Einstellungen öffnen ohne Fehler', fall('B0 genau'), async () => {
    const { page, fehler } = await seite();
    assert.equal(await page.locator('#btnStapel').count(), 1);
    assert.equal(await page.evaluate(() => !!(window.WFP && window.WFP.Stapel)), false, 'Werkzeug des Kerns nicht geladen');
    await page.click('#wppMehr'); await page.click('#wppFeld [data-wpp-k="einst"]'); await page.waitForTimeout(800);
    assert.equal(await page.locator('[data-ocr-wahl]').count(), 2, 'eine Wahl „Genau/Schnell“ (Kasten der App)');
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B1 Trennblatt erkannt, fremder QR-Code (Rechnung) nicht; Gegenprobe ohne Blatt: kein sicherer Schnitt', fall('B1 Trennblatt erkannt, fremder QR-Code (Rechnung) nicht; Gegenprobe ohne Blatt: kein sicherer Schnitt'), async () => {
    const ocr = [zeilenVon(BRIEF.strom), zeilenVon(BRIEF.steuer1), zeilenVon(BRIEF.steuer2), zeilenVon(BRIEF.rechnung)];
    const { page, fehler } = await seite({ ocr: [...ocr, ...ocr] });
    const mit = await stapelPdf(page, [{ z: BRIEF.strom }, 'TRENN', { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.rechnung, qr: 'BCD\n002\n1\nSCT\n\nFahrradladen Speiche\nDE02120300000000202051\nEUR39.90\n\n\nRechnung 4711' }]);
    const a = await page.evaluate(async b => { const s = await WPPStapel.lesen(new Uint8Array(b)); return { s: s.map(x => ({ t: x.trennblatt, qr: x.qr, leer: x.leer })), v: WPPStapel.auswerten(s) }; }, mit);
    assert.equal(a.s[1].t, true, 'Trennblatt erkannt (QR ' + a.s[1].qr + ')');
    assert.ok(a.s[1].qr >= 0.85);
    assert.equal(a.s[4].t, false, 'fremder QR-Code ist kein Trennblatt (' + a.s[4].qr + ')');
    assert.equal(a.v.mitTrennblatt, true);
    assert.equal(a.v.weg[1], 'Trennblatt', 'Trennblatt wird vorab weggelassen');
    assert.equal(a.v.schnitte[2]?.art, 'sicher', 'sicherer Schnitt nach dem Trennblatt');
    const ohne = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.rechnung, qr: 'https://example.org/rechnung/4711' }]);
    const b = await page.evaluate(async b => WPPStapel.auswerten(await WPPStapel.lesen(new Uint8Array(b))), ohne);
    assert.equal(b.mitTrennblatt, false, 'Gegenprobe: ohne Trennblatt kein sicherer Schnitt');
    assert.ok(Object.values(b.schnitte).every(s => s.art === 'vorschlag'));
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B2 3-Brief-Stapel ohne Trennblatt, ECHTE Texterkennung → Vorschlag mit Datum, Absender, Termin; „3 Briefe bereit zum Prüfen“', fall('B2 3-Brief-Stapel ohne Trennblatt, ECHTE Texterkennung → Vorschlag mit Datum, Absender, Termin; „3 Briefe bereit zum Prüfen“'), async () => {
    const { page, fehler } = await seite();
    const pdf = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.kasse }]);
    const t0 = Date.now();
    await einreihen(page, [['Stapel November.pdf', pdf]]);
    await page.waitForSelector('#wppStapelLeiste [data-stapel-stand]');
    await bereit(page);
    const ms = Date.now() - t0;
    const a = (await page.evaluate(() => WPPStapel.auftraege()))[0];
    assert.equal(a.stand, 'bereit');
    assert.deepEqual(a.briefe.map(b => b.seiten), [[0], [1, 2], [3]], 'drei Briefe: 1 | 2+3 | 4 (Gründe: ' + JSON.stringify(a.analyse.schnitte) + ')');
    assert.ok(Object.values(a.wahl.schnitte).every(s => s === 'vorschlag'), 'ohne Trennblatt nur Vorschläge');
    assert.equal(a.ocr, true, 'Seiten wurden über die Texterkennung gelesen');
    assert.equal(a.briefe[0].datum, '2026-11-12', 'Briefdatum Brief 1');
    assert.match(a.briefe[0].absender, /Stadtwerke/, 'Absender Brief 1');
    assert.ok(a.briefe[0].termine.some(x => x.datum === '2026-12-15'), 'Termin „bis zum 15.12.2026“ erkannt');
    assert.ok(a.briefe[1].termine.some(x => x.datum === '2027-01-10'), 'Einspruchsfrist erkannt');
    assert.equal(await page.locator('#wppStapelLeiste [data-stapel-bereit]').getAttribute('data-stapel-bereit'), '3');
    assert.match(await page.locator('#wppStapelLeiste').innerText(), /3 Briefe bereit zum Prüfen/);
    const hg = await page.evaluate(() => window.__hg);
    assert.ok(hg.some(x => x[0] === 'beginnen' && /Stapel/.test(x[1])) && hg.some(x => x[0] === 'ende'), 'Android-Hintergrunddienst begonnen und beendet');
    assert.deepEqual(fehler, []);
    console.log(`  echte Texterkennung: 4 Seiten in ${(ms / 1000).toFixed(1)} s (Leser ${await page.evaluate(() => window.WFPLesekern?.stand?.letzte?.leser || '?')})`);
    await page.close();
  });

  await t.test('B3 Prüfen: abgewählter Schnitt → weniger Teile; nichts ohne Bestätigung; Korrektur im Text; lesbare Kopie; Zurückholen', fall('B3 Prüfen: abgewählter Schnitt → weniger Teile; nichts ohne Bestätigung; Korrektur im Text; lesbare Kopie; Zurückholen'), async () => {
    const unsicher = { 'Sehr geehrter Herr Mustermamn,': [{ s: 19, l: 10 }] };
    const strom = BRIEF.strom.map(z => z.t === 'Sehr geehrter Herr Mustermann,' ? { ...z, t: 'Sehr geehrter Herr Mustermamn,' } : z);
    const ocr = [zeilenVon(strom, unsicher), zeilenVon(BRIEF.steuer1), zeilenVon(BRIEF.steuer2), zeilenVon(BRIEF.kasse)];
    const { page, fehler } = await seite({ ocr });
    const pdf = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.kasse }]);
    const vorher = await page.evaluate(() => window.__wfpdf.S.docs.length);
    await einreihen(page, [['Stapel.pdf', pdf]]);
    await bereit(page);
    await page.click('[data-stapel-pruefen-oeffnen]');
    await page.waitForSelector('#wppStapel [data-band]');
    assert.equal(await page.getAttribute('[data-stapel-briefe]', 'data-stapel-briefe'), '3');
    assert.equal(await page.locator('.wpp-spalt.vorschlag').count(), 2, 'zwei gestrichelte Vorschläge');
    const bild = n => process.env.WFP_BILD_DIR ? page.screenshot({ path: join(process.env.WFP_BILD_DIR, n + '.png') }) : null;
    await page.waitForTimeout(process.env.WFP_BILD_DIR ? 1500 : 0); await bild('1-trennen');
    assert.equal(await page.getAttribute('[data-woerter-zahl]', 'data-woerter-zahl'), '1');
    // Gegenprobe Wort: × ändert nichts
    await page.click('[data-wort-naechstes]'); await bild('2-wort'); await page.click('[data-wort-weg]');
    assert.equal(await page.getAttribute('[data-woerter-zahl]', 'data-woerter-zahl'), '1', '× lässt das Wort unsicher');
    // Korrektur
    await page.click('.wpp-wort'); await page.fill('[data-wort-eingabe]', 'Mustermann'); await page.click('[data-wort-aendern]');
    await page.waitForSelector('[data-woerter-zahl]', { state: 'detached' });
    assert.equal(await page.locator('.wpp-wort').count(), 0, 'kein unsicheres Wort mehr');
    // Schnitt vor Seite 4 abwählen → 2 Briefe
    await page.click('[data-spalt="3"]');
    assert.equal(await page.getAttribute('[data-stapel-briefe]', 'data-stapel-briefe'), '2', 'abgewählter Schnitt → weniger Teile');
    await page.click('[data-spalt="3"]');
    assert.equal(await page.getAttribute('[data-stapel-briefe]', 'data-stapel-briefe'), '3', 'Tipp in den Spalt setzt den Schnitt wieder');
    assert.equal(await page.locator('.wpp-spalt.sicher[data-spalt="3"]').count(), 1, 'von Hand gesetzt = durchgezogen');
    await page.click('[data-spalt="3"]');
    // Seite weglassen und Rückgängig
    await page.click('[data-weg="2"]'); assert.equal(await page.getAttribute('[data-stapel-weg]', 'data-stapel-weg'), '1');
    await page.click('[data-weg="2"]'); assert.equal(await page.locator('[data-stapel-weg]').count(), 0, 'Rückgängig');
    await page.click('[data-trennung-stimmt]');
    await page.waitForSelector('article[data-brief]');
    assert.equal(await page.locator('article[data-brief]').count(), 2);
    // NICHTS ohne Bestätigung: Knopf gesperrt, Schnittstelle weigert sich, Bibliothek unverändert
    assert.equal(await page.locator('[data-ablegen]').isDisabled(), true);
    const weigert = await page.evaluate(async () => { const a = (await WPPStapel.auftraege()).find(x => x.stand === 'bereit'); try { await WPPStapel.ablegen(a, await WPPStapel.seiten(a.id), new Uint8Array(1)); return 'abgelegt'; } catch (e) { return e.message; } });
    assert.match(weigert, /bestätigt/);
    assert.equal(await page.evaluate(() => window.__wfpdf.S.docs.length), vorher, 'nichts abgelegt ohne Bestätigung');
    await page.click('[data-stimmt="0"]');
    assert.equal(await page.locator('[data-ablegen]').isDisabled(), true, 'ein Brief bestätigt reicht nicht');
    await page.click('[data-alle-bestaetigen]');
    // lesbare Kopie: Schalter an (ohne Ordnerwahl → eine ZIP-Datei)
    await page.check('[data-stapel-kopie]'); await bild('3-einordnen');
    const namen = await page.locator('[data-feld="dateiname"]').evaluateAll(l => l.map(e => e.value));
    assert.deepEqual(namen, ['2026-11-12_Stadtwerke-Musterstadt_Jahresabrechnung-Strom-2026.pdf', '2026-11-03_Finanzamt-Beispielhausen_Bescheid-über-Einkommensteuer-2025.pdf']);
    await page.click('[data-ablegen]');
    await page.waitForSelector('[data-ablage-fertig]');
    assert.equal(await page.getAttribute('[data-ablage-fertig]', 'data-ablage-fertig'), '2'); await bild('4-abgelegt');
    const erg = await page.evaluate(async () => {
      const a = (await WPPStapel.auftraege()).find(x => x.stand === 'abgelegt'), D = WFP.DB;
      const docs = await Promise.all(a.teileIds.map(id => D.get('docs', id))), texte = await Promise.all(a.teileIds.map(id => D.get('texte', id)));
      const z = window.__wppStapelZip, ergZip = [];
      // ZIP (gespeichert, ohne Packen) auslesen: lokale Kopfzeilen 0x04034b50
      const b = z.bytes, dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let o = 0;
      while (o + 30 < b.length && dv.getUint32(o, true) === 0x04034b50) { const gr = dv.getUint32(o + 18, true), nl = dv.getUint16(o + 26, true), el = dv.getUint16(o + 28, true); const name = new TextDecoder().decode(b.subarray(o + 30, o + 30 + nl)); const daten = b.subarray(o + 30 + nl + el, o + 30 + nl + el + gr);
        const pdf = await pdfjsLib.getDocument({ data: daten.slice() }).promise, meta = await pdf.getMetadata(), tc = await (await pdf.getPage(1)).getTextContent(); ergZip.push({ name, titel: meta.info.Title, autor: meta.info.Author, hersteller: meta.info.Producer, text: tc.items.map(i => i.str).join(' ') }); await pdf.destroy(); o += 30 + nl + el + gr; }
      return { docs: docs.map(d => ({ name: d.name, ordner: d.folderId, bk: d.briefkopf, termine: d.termine, stapel: d.stapel })), texte: texte.map(t => t && t.seiten.flat().map(i => i[0]).join(' ')), zip: z.name, ergZip, n: window.__wfpdf.S.docs.length };
    });
    assert.equal(erg.n, vorher + 2, 'zwei Briefe in der Bibliothek');
    assert.match(erg.texte[0], /Herr Mustermann,/, 'Korrektur steht im gespeicherten Text');
    assert.doesNotMatch(erg.texte[0], /Mustermamn/);
    assert.equal(erg.docs[0].bk.datum.wert, '2026-11-12'); assert.match(erg.docs[0].bk.absender.wert, /Stadtwerke/);
    assert.ok(erg.docs[0].termine.some(x => x.datum === '2026-12-15' && x.stand === 'bestaetigt'), 'Termin am Dokument');
    assert.deepEqual(erg.docs[1].stapel.seiten, [2, 3, 4], 'Brief 2 = Seiten 2–4 (nach abgewähltem Schnitt)');
    assert.deepEqual(erg.ergZip.map(x => x.name), namen, 'lesbare Kopie: Namen JJJJ-MM-TT_Absender_Titel.pdf');
    assert.match(erg.ergZip[0].text, /Jahresabrechnung Strom 2026/, 'lesbare Kopie durchsuchbar');
    assert.match(erg.ergZip[0].text, /Herr Mustermann/, 'Korrektur auch in der Textschicht der Kopie');
    assert.equal(erg.ergZip[0].titel, 'Jahresabrechnung Strom 2026'); assert.match(erg.ergZip[0].autor, /Stadtwerke/); assert.equal(erg.ergZip[0].hersteller, 'Workflow PDF Pro');
    // Zurückholen: Briefe wieder weg
    await page.click('[data-stapel-zurueck]');
    await page.waitForFunction(n => window.__wfpdf.S.docs.length === n, vorher);
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B4 lesbare Kopie in einen gewählten Ordner (gleicher Name → _2); Gegenprobe Schalter aus = keine Datei', fall('B4 lesbare Kopie in einen gewählten Ordner (gleicher Name → _2); Gegenprobe Schalter aus = keine Datei'), async () => {
    const ocr = [zeilenVon(BRIEF.strom), zeilenVon(BRIEF.kasse)];
    const { page, fehler } = await seite({ ocr: [...ocr, ...ocr], ordnerWahl: true });
    const pdf = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.kasse }]);
    await einreihen(page, [['A.pdf', pdf]]); await bereit(page);
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.click('[data-trennung-stimmt]');
    await page.check('[data-stapel-kopie]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]');
    await page.waitForSelector('[data-ablage-fertig]');
    const namen = await page.evaluate(() => [...window.__ordner.dateien.keys()]);
    assert.deepEqual(namen, ['2026-11-12_Stadtwerke-Musterstadt_Jahresabrechnung-Strom-2026.pdf', '2026-11-12_Stadtwerke-Musterstadt_Jahresabrechnung-Strom-2026_2.pdf', '2026-10-20_Gesundheitskasse-Nordland_Mitgliedsbescheinigung.pdf']);
    // Gegenprobe: zweiter Stapel mit Schalter aus → keine neue Datei, keine ZIP
    await page.click('[data-stapel-weiter]');
    await einreihen(page, [['B.pdf', pdf]]); await bereit(page);
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.click('[data-trennung-stimmt]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]');
    await page.waitForSelector('[data-ablage-fertig]');
    assert.equal(await page.evaluate(() => window.__ordner.dateien.size), 3, 'aus = keine Datei');
    assert.equal(await page.evaluate(() => window.__wppStapelZip === undefined), true);
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B5 automatisch nach „Übernehmen“ (Eingang) und nach dem Scanner; Einzelbrief still; Original bleibt; Handy 390 px', fall('B5 automatisch nach „Übernehmen“ (Eingang) und nach dem Scanner; Einzelbrief still; Original bleibt; Handy 390 px'), async () => {
    const ocr = [zeilenVon(BRIEF.strom), zeilenVon(BRIEF.steuer1), zeilenVon(BRIEF.steuer2), zeilenVon(BRIEF.kasse)];
    const { page, fehler } = await seite({ ocr: [...ocr, zeilenVon(BRIEF.steuer1), zeilenVon(BRIEF.steuer2), ...ocr], groesse: { width: 390, height: 844 } });
    const stapel = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.kasse }]);
    const einzel = await stapelPdf(page, [{ z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }]);
    // wie native-tresorordner.js nach „Übernehmen“: Dokumente liegen in der Bibliothek, Kennungen kommen als Ereignis
    const ids = await page.evaluate(async l => { const ids = []; for (const [n, b] of l) { const d = await window.__wfpdf.importDateien([new File([new Uint8Array(b)], n, { type: 'application/pdf' })], null, { still: true }); ids.push(d[0].id); }
      document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen', { detail: { ids } })); return ids; }, [['Eingang Stapel.pdf', stapel], ['Eingang Einzel.pdf', einzel]]);
    await bereit(page);
    const l = await page.evaluate(() => WPPStapel.auftraege());
    assert.equal(l.length, 2, 'beide mehrseitigen Eingänge wurden gelesen');
    assert.equal(l.find(a => a.docId === ids[0]).stand, 'bereit');
    assert.equal(l.find(a => a.docId === ids[1]).stand, 'einzeln', 'ein einzelner Brief bleibt still liegen');
    const shaVorher = await page.evaluate(async id => { const b = await WFP.DB.getFile(id); return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).join(','); }, ids[0]);
    await page.click('[data-stapel-pruefen-oeffnen]');
    await page.waitForSelector('[data-band]');
    const quer = await page.evaluate(() => ({ seite: document.documentElement.scrollWidth - innerWidth, panel: document.getElementById('wppStapel').scrollWidth - document.getElementById('wppStapel').clientWidth }));
    assert.deepEqual(quer, { seite: 0, panel: 0 }, 'Handy 390 px: kein seitliches Schieben');
    const spalt = await page.locator('[data-spalt="1"]').boundingBox(); assert.ok(spalt.height >= 44, 'Spalt als Tippfläche ≥ 44 px');
    await page.click('[data-trennung-stimmt]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]'); await page.waitForSelector('[data-ablage-fertig]');
    const nach = await page.evaluate(async id => { const d = await WFP.DB.get('docs', id), b = await WFP.DB.getFile(id), o = (await WFP.DB.all('folders')).find(x => x.id === d.folderId);
      return { ordner: o && o.name, aufgeteilt: d.stapelAufgeteilt && d.stapelAufgeteilt.teile, sha: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).join(',') }; }, ids[0]);
    assert.equal(nach.sha, shaVorher, 'Original unverändert');
    assert.equal(nach.ordner, 'Stapel – Originale'); assert.equal(nach.aufgeteilt, 3);
    await page.click('[data-stapel-zurueck]');
    await warte(page, async id => { const d = await WFP.DB.get('docs', id); return d && !d.folderId && !d.stapelAufgeteilt; }, ids[0], 20000);
    // Pro-Scanner: was der Scanner ablegt, wird nach dem Schließen gelesen
    const scan = await page.evaluate(async b => { const sc = WFP.Scanner; sc.oeffnen({ ablegen: async (bytes, info) => (await window.__wfpdf.importDateien([new File([bytes], info.name + '.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id, toast() {}, dialog() {}, frage: async () => true, fortschritt: () => ({ setze() {}, zu() {} }), laden() {} });
      const id = await sc.zustand().opt.ablegen(new Uint8Array(b), { name: 'Scan Stapel' }); sc.schliessen(); return id; }, stapel);
    await warte(page, async id => (await WPPStapel.auftraege()).some(a => a.docId === id && a.stand === 'bereit'), scan, 120000);
    // Android-Zurück schließt das Werkzeug (statt die App zu verlassen)
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.waitForSelector('[data-band]');
    assert.equal(await page.evaluate(() => window.WFPNativeNavigation.back()), true);
    assert.equal(await page.locator('#wppStapel').count(), 0, 'Android-Zurück schließt „Stapel prüfen“');
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B6 Kern 1.2.1 (Scan-Suche): gescanntes Dokument wird beim Öffnen EINMAL geputzt erkannt; abgelegte Briefe nicht noch einmal', fall('B6 Kern'), async () => {
    const { page, fehler } = await seite({ ocr: [zeilenVon(BRIEF.strom), zeilenVon(BRIEF.kasse)] });
    // 1) abgelegter Brief aus „Stapel prüfen“: Text liegt schon vor → Öffnen löst keine zweite Erkennung aus
    const pdf = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.kasse }]);
    await einreihen(page, [['S.pdf', pdf]]); await bereit(page);
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.click('[data-trennung-stimmt]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]');
    await page.waitForSelector('[data-ablage-fertig]');
    const id = await page.evaluate(async () => (await WPPStapel.auftraege()).find(a => a.stand === 'abgelegt').teileIds[0]);
    await page.click('[data-stapel-weiter]');
    const vorher = await page.evaluate(() => (window.WFPLesekern.stand.geputzt));
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForTimeout(2500);
    assert.equal(await page.evaluate(() => window.__wfpdfScanText ? window.__wfpdfScanText.gelesen : 0), 0, 'Brief aus dem Stapel: keine zweite Texterkennung');
    assert.equal(await page.evaluate(() => window.WFPLesekern.stand.geputzt), vorher);
    // 2) frisch eingelesener Scan ohne Textebene: der Kern erkennt ihn beim Öffnen, der Lesekern putzt genau einmal
    const scan = await stapelPdf(page, [{ z: BRIEF.steuer1 }]);
    const sid = await page.evaluate(async b => (await window.__wfpdf.importDateien([new File([new Uint8Array(b)], 'Scan.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id, scan);
    const g0 = await page.evaluate(() => window.WFPLesekern.stand.geputzt);
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), sid);
    await warte(page, id => window.__wfpdfScanText && window.__wfpdfScanText.id === id && window.__wfpdfScanText.gelesen === 1, sid, 120000);
    assert.equal(await page.evaluate(() => window.WFPLesekern.stand.geputzt) - g0, 1, 'eine Seite, einmal geputzt (Tesseract nicht doppelt umhüllt)');
    // Der Knopf „OCR“ legt danach die Textschicht in die PDF (native-ocr.js): DB.putFile wirft dabei das Fach „texte“ kurz weg und
    // setzt es gleich wieder ein. In diesem Fenster las die Probe ins Leere (CI 21.12.2026: „reading 'seiten'“) – erst nach der
    // Textschicht lesen.
    await warteBis(page, id => window.WPPOcr?.stand?.schichten?.length >= 1 && WFP.DB.get('texte', id).then(r => !!(r && r.seiten)), sid, { frist: 30000 });
    const text = await page.evaluate(async id => ((await WFP.DB.get('texte', id))?.seiten || []).flat().map(i => i[0]).join(' '), sid);
    assert.match(text, /Einkommensteuer/, 'erkannter Text gemerkt');
    assert.deepEqual(fehler, []);
    await page.close();
  });

  await t.test('B7 Kern 1.2.2 (Prüfung beim Öffnen): genau EINE Prüfung, Prüfkern liest ungeputzt, still ohne Hintergrund-Mitteilung; zweites Öffnen prüft nicht neu', fall('B7 Kern'), async () => {
    const { page, fehler } = await seite();
    await page.evaluate(() => { const ur = WFP.Eingang.pruefen; window.__pruefAufrufe = 0; WFP.Eingang.pruefen = (...a) => { window.__pruefAufrufe++; return ur(...a); }; });
    const scan = await stapelPdf(page, [{ z: BRIEF.steuer1 }]);
    const sid = await page.evaluate(async b => (await window.__wfpdf.importDateien([new File([new Uint8Array(b)], 'Scan.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id, scan);
    assert.equal(await page.evaluate(() => window.__pruefAufrufe), 0, 'beim Einlesen keine Prüfung');
    const s0 = await page.evaluate(() => ({ ...window.WFPLesekern.stand }));
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), sid);
    await warte(page, async id => { const d = await WFP.DB.get('docs', id); return !!(d && d.pruefung && d.pruefung.stand); }, sid, 300000);
    const s1 = await page.evaluate(() => ({ ...window.WFPLesekern.stand }));
    assert.equal(await page.evaluate(() => window.__pruefAufrufe), 1, 'genau eine Prüfung beim Öffnen (kein Pro-Anschluss prüft zusätzlich)');
    assert.equal(s1.geputzt - s0.geputzt, 1, 'geputzt nur die Texterkennung der Suche (eine Seite)');
    assert.ok(s1.ausgelassen - s0.ausgelassen >= 1, 'der Prüfkern liest UNGEPUTZT (Lesekern lässt ihn aus): ' + (s1.ausgelassen - s0.ausgelassen));
    assert.equal((await page.evaluate(() => window.__hg)).filter(x => x[0] === 'beginnen').length, 0, 'Prüfung beim Öffnen meldet keine Android-Hintergrundaufgabe');
    await page.evaluate(() => window.__wfpdf.zurBibliothek ? window.__wfpdf.zurBibliothek() : history.back());
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), sid); await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.__pruefAufrufe), 1, 'zweites Öffnen: keine neue Prüfung');
    assert.deepEqual(fehler, []);
    await page.close();
  });

  /* D Verwerfen und Leeren (HS-WPP 22.12.2026): gelesen wird der Zwischenspeicher selbst (IndexedDB), nicht, was das Modul davon erzählt. */
  const roh = page => page.evaluate(() => new Promise((ok, nein) => { const r = indexedDB.open('WPPStapel1'); r.onerror = () => nein(r.error); r.onsuccess = () => {
    const d = r.result, t = d.transaction(['auftraege', 'dateien', 'seiten']), e = {}; t.objectStore('auftraege').getAll().onsuccess = x => { e.auftraege = x.target.result; };
    t.objectStore('dateien').getAllKeys().onsuccess = x => { e.dateien = x.target.result; }; t.objectStore('seiten').getAllKeys().onsuccess = x => { e.seiten = x.target.result; }; t.oncomplete = () => { d.close(); ok(e); }; }; }));
  const rohSchreiben = (page, plan) => page.evaluate(plan => new Promise((ok, nein) => { const r = indexedDB.open('WPPStapel1'); r.onerror = () => nein(r.error); r.onsuccess = () => {
    const d = r.result, t = d.transaction(['auftraege', 'dateien', 'seiten'], 'readwrite'); for (const [fach, l] of Object.entries(plan)) for (const x of l) t.objectStore(fach).put(fach === 'dateien' ? { ...x, bytes: new Uint8Array(x.bytes) } : x);
    t.oncomplete = () => { d.close(); ok(); }; t.onabort = () => nein(t.error); }; }), plan);
  const ZWEI = [{ seiten: 2, absender: 'Stadtwerke Musterstadt', datum: '12.11.2026', betreff: 'Abrechnung Strom' }, { seiten: 1, absender: 'Finanzamt Beispielhausen', datum: '03.11.2026', betreff: 'Bescheid Muster' }];
  const digital = (page, briefe = ZWEI) => page.evaluate(async b => Array.from(await __probe.digital(b)), briefe);
  const inBibliothek = (page, name, b) => page.evaluate(async ([n, b]) => (await window.__wfpdf.importDateien([new File([new Uint8Array(b)], n, { type: 'application/pdf' })], null, { still: true }))[0].id, [name, b]);
  const leer = e => assert.deepEqual([e.auftraege.length, e.dateien.length, e.seiten.length], [0, 0, 0], 'im Zwischenspeicher bleibt nichts: ' + JSON.stringify([e.auftraege.map(a => a.stand), e.dateien, e.seiten.slice(0, 3)]));
  const tippbar = async (page, wahl) => { const b = await page.locator(wahl).first().boundingBox(), w = page.viewportSize(); assert.ok(b && b.height >= 24 && b.width >= 24 && b.x >= 0 && b.x + b.width <= w.width, wahl + ' im Bild und groß genug: ' + JSON.stringify(b)); };

  await t.test('D1 Verwerfen (bereit, 360 px): eine Rückfrage, Nein lässt alles, Ja leert den Zwischenspeicher; das Dokument in der Bibliothek bleibt Byte für Byte', fall('D1 Verwerfen'), async () => {
    const { page, fehler } = await seite({ groesse: { width: 360, height: 740 } }), pdf = await digital(page), id = await inBibliothek(page, 'Probe Eingang.pdf', pdf);
    const abdruck = () => page.evaluate(async id => { const b = await WFP.DB.getFile(id); return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b))).join(','); }, id), vorher = await abdruck();
    await page.evaluate(id => document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen', { detail: { ids: [id] } })), id); await bereit(page);
    const da = await roh(page); assert.equal(da.dateien.length, 1); assert.equal(da.seiten.length, 3, 'drei gelesene Seiten liegen im Zwischenspeicher');
    await page.evaluate(() => WPPStapel.oeffnen()); await tippbar(page, '#wppStapel [data-stapel-verwerfen]');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#wppStapel .knopf')].filter(b => b.getClientRects().length && b.scrollWidth > b.clientWidth + 1).map(b => b.textContent)), [], 'kein Knopf abgeschnitten');
    page.ablehnen = true; await page.click('#wppStapel [data-stapel-verwerfen]'); await page.waitForTimeout(300);
    assert.deepEqual((await roh(page)).seiten, da.seiten, 'Nein: alles bleibt'); assert.equal(page.dialoge.length, 1, 'genau eine Rückfrage');
    assert.match(page.dialoge[0], /^Stapel verwerfen\?\nProbe Eingang\.pdf\n/); assert.match(page.dialoge[0], /Dokumente in der Bibliothek und deine gewählten Dateien bleiben\./); assert.doesNotMatch(page.dialoge[0], /letzte Kopie/);
    page.ablehnen = false; await page.click('#wppStapel [data-stapel-verwerfen]'); await page.waitForSelector('#wppStapel [data-stapel-verwerfen]', { state: 'detached' });
    assert.equal(page.dialoge.length, 2, 'wieder genau eine Rückfrage'); leer(await roh(page));
    await page.click('[data-stapel-zu]'); assert.equal(await page.locator('#wppStapelLeiste').count(), 0, 'keine Leiste mehr');
    assert.equal(await abdruck(), vorher, 'Dokument in der Bibliothek unverändert');
    assert.equal(await page.evaluate(async id => { const d = await WFP.DB.get('docs', id); return !!d && !d.folderId && !d.stapelAufgeteilt; }, id), true);
    // Beim Trennen offen, dann verwerfen: ein später Tipp oder ein noch laufendes Merken holt nichts zurück
    await page.evaluate(id => document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen', { detail: { ids: [id] } })), id); await bereit(page);
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.waitForSelector('[data-band]'); await tippbar(page, '.wpp-stapel-fuss [data-stapel-verwerfen]');
    await page.evaluate(async () => { const a = (await WPPStapel.auftraege())[0]; await WPPStapel.verwerfen([a.id], { fragen: false }); });
    await page.click('[data-spalt="1"]'); await page.waitForTimeout(300); leer(await roh(page));
    await page.click('.wpp-stapel-fuss [data-stapel-verwerfen]'); await page.waitForTimeout(200); assert.equal(page.dialoge.length, 2, 'nichts mehr da: keine Frage');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D2 Verwerfen aus der Leiste: angehalten und nicht lesbar; ist das Dokument gelöscht, nennt die Rückfrage die letzte Kopie; Abgelegtes ist nicht verwerfbar', fall('D2 Verwerfen'), async () => {
    const { page, fehler } = await seite(), pdf = await digital(page), id = await inBibliothek(page, 'Probe Scan.pdf', pdf);
    await einreihen(page, [['Kaputt.pdf', [1, 2, 3, 4]]]); await page.waitForSelector('#wppStapelLeiste [data-stapel-fehler]');
    await page.evaluate(() => WPPStapel.oeffnen()); assert.equal(await page.locator('[data-stapel-fehlerliste] li').count(), 1, 'nicht Lesbares steht in der Liste'); await page.click('[data-stapel-zu]');
    await page.click('#wppStapelLeiste [data-stapel-verwerfen]'); await page.waitForSelector('#wppStapelLeiste', { state: 'detached' }); leer(await roh(page));
    // Angehalten: wie nach einem Absturz mitten im Lesen (Stand „liest“, eine Seite schon da)
    await rohSchreiben(page, { auftraege: [{ id: 'st-halt', name: 'Probe Scan.pdf', docId: id, stand: 'liest', angelegt: '2026-12-01', nr: 1, n0: 3 }], dateien: [{ id: 'st-halt', bytes: pdf }], seiten: [{ k: 'st-halt:00000', id: 'st-halt', i: 0, seite: { zeilen: [] } }] });
    await page.evaluate(async id => { await WFP.DB.del('docs', id); await WFP.DB.del('files', id); }, id); await page.reload();
    await page.waitForSelector('#wppStapelLeiste [data-stapel-angehalten]'); page.dialoge.length = 0; await page.click('#wppStapelLeiste [data-stapel-verwerfen]'); await page.waitForSelector('#wppStapelLeiste', { state: 'detached' });
    assert.equal(page.dialoge.length, 1); assert.match(page.dialoge[0], /das ist die letzte Kopie in der App/); assert.doesNotMatch(page.dialoge[0], /bleiben\./); leer(await roh(page));
    await rohSchreiben(page, { auftraege: [{ id: 'st-fertig', name: 'Fertig.pdf', stand: 'abgelegt', angelegt: '2026-12-01', teileIds: ['a'] }] });
    assert.deepEqual(await page.evaluate(() => WPPStapel.verwerfen(['st-fertig'], { fragen: false })), []); assert.equal((await roh(page)).auftraege.length, 1, 'Abgelegtes behält sein „Zurückholen“');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D3 Nach dem Ablegen leer: keine PDF, keine Seite, kein Text im Auftrag; „Zurückholen“ geht auch nach einem Neustart', fall('D3 Nach'), async () => {
    const { page, fehler } = await seite(), pdf = await digital(page), id = await inBibliothek(page, 'Probe Scan.pdf', pdf), n = await page.evaluate(() => window.__wfpdf.S.docs.length);
    const einzel = await inBibliothek(page, 'Probe Einzel.pdf', await digital(page, [ZWEI[0]]));
    await page.evaluate(ids => document.dispatchEvent(new CustomEvent('wpp:eingang-uebernommen', { detail: { ids } })), [id, einzel]); await bereit(page);
    assert.match(JSON.stringify((await roh(page)).auftraege), /Stadtwerke/, 'vorher steht gelesener Text im Auftrag');
    await page.click('[data-stapel-pruefen-oeffnen]'); await page.click('[data-trennung-stimmt]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]'); await page.waitForSelector('[data-ablage-fertig="2"]');
    const ohneText = async wann => { const e = await roh(page); assert.deepEqual([e.dateien, e.seiten], [[], []], wann + ': keine PDF und keine Seite');
      assert.doesNotMatch(JSON.stringify(e.auftraege), /Stadtwerke|Finanzamt|Abrechnung|Bescheid|briefe|analyse/, wann + ': kein gelesener Text im Auftrag'); return e.auftraege.map(a => a.stand).sort(); };
    assert.deepEqual(await ohneText('nach dem Ablegen'), ['abgelegt', 'einzeln']);
    await page.reload(); await page.waitForFunction(() => window.WPPStapel && document.getElementById('btnStapel') && window.__wfpdf.S.docs.length); await page.evaluate(() => WPPStapel.oeffnen());
    await page.click('[data-stapel-zurueck]'); await page.waitForFunction(n => window.__wfpdf.S.docs.length === n, n + 1); assert.deepEqual(await ohneText('nach dem Zurückholen'), ['einzeln', 'zurueckgeholt']);
    assert.equal(await page.evaluate(async id => { const d = await WFP.DB.get('docs', id); return !d.folderId && !d.stapelAufgeteilt; }, id), true, 'Original wieder an seinem Platz');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D4 Beim Start: Reste früherer Fassungen und verwaiste Teile gehen, ein offener Stapel bleibt ganz', fall('D4 Beim'), async () => {
    const { page, fehler } = await seite(), pdf = await digital(page);
    await rohSchreiben(page, {
      auftraege: [{ id: 'st-alt', name: 'Alt.pdf', stand: 'abgelegt', angelegt: '2026-12-01', teileIds: ['a', 'b'], n: 3, briefe: [{ titel: 'Geheimer Betreff', kopf: { absender: { wert: 'Muster' } } }], analyse: { schnitte: {} } },
        { id: 'st-offen', name: 'Offen.pdf', stand: 'angehalten', angelegt: '2026-12-02', nr: 1, n0: 3, seitenGesamt: 3 }],
      dateien: [{ id: 'st-alt', bytes: [1] }, { id: 'st-weg', bytes: [1] }, { id: 'st-offen', bytes: pdf }],
      seiten: ['st-alt', 'st-weg'].map(id => ({ k: id + ':00000', id, i: 0, seite: { zeilen: [{ text: 'Rest' }] } })) });
    const erste = await page.evaluate(async b => { const s = await WPPStapel.lesen(new Uint8Array(b), {}); return s[0]; }, pdf);
    await rohSchreiben(page, { seiten: [{ k: 'st-offen:00000', id: 'st-offen', i: 0, seite: erste }] });
    await page.reload(); await page.waitForSelector('#wppStapelLeiste [data-stapel-fortsetzen]');
    const e = await roh(page); assert.deepEqual(e.dateien, ['st-offen']); assert.deepEqual(e.seiten, ['st-offen:00000']); assert.doesNotMatch(JSON.stringify(e.auftraege), /Geheimer/); assert.deepEqual(e.auftraege.find(a => a.id === 'st-alt').teileIds, ['a', 'b'], '„Zurückholen“ bleibt möglich');
    await page.click('#wppStapelLeiste [data-stapel-fortsetzen]'); await bereit(page); assert.equal((await roh(page)).seiten.length, 3, 'der offene Stapel liest weiter');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D5 Verwerfen und der ⓘ-Satz in vier Sprachen, ohne deutschen Rest', fall('D5 Verwerfen'), async () => {
    for (const [lang, muster] of [['de', /Auch die PDFs liegen lesbar[^]*Suchindex/], ['en', /the PDFs, too[^]*search index/], ['ru', /PDF тоже лежат[^]*Поисковый индекс/], ['ar', /ملفات PDF أيضًا[^]*فهرس البحث/]]) {
      const { page, fehler } = await seite({ lang, groesse: { width: 360, height: 740 } }), pdf = await digital(page);
      await einreihen(page, [['Zq.pdf', pdf], ['Zr.pdf', [1, 2]]]); await bereit(page); await page.evaluate(() => WPPStapel.oeffnen());
      page.ablehnen = true; await page.locator('#wppStapel [data-stapel-verwerfen]').first().click();
      for (let i = 0; i < 100 && !page.dialoge.length; i++) await page.waitForTimeout(50); assert.equal(page.dialoge.length, 1, lang + ': eine Rückfrage');   // sie kommt erst nach dem Lesen des Zwischenspeichers
      const texte = page.dialoge.join('\n') + '\n' + await page.locator('#wppStapel [data-stapel-verwerfen]').first().getAttribute('aria-label') + '\n' + await page.locator('#wppStapel [data-stapel-verwerfen]').first().innerText() + '\n' + await page.evaluate(() => [...document.querySelectorAll('#wppStapel h3')].map(e => e.textContent).join('\n'));
      if (lang !== 'de') assert.doesNotMatch(texte, /verwerfen|Gelöscht|Dokumente|Nicht lesbar|Verwerfen/, lang + ': deutscher Rest'); if (['ru', 'ar'].includes(lang)) assert.doesNotMatch(texte.replace(/Z[qr]\.pdf/g, ''), /[A-Za-z]{3}/, lang + ': englischer Rest: ' + texte);
      const breit = await page.evaluate(() => document.getElementById('wppStapel').scrollWidth - innerWidth); assert.ok(breit <= 0, lang + ': kein seitliches Schieben');
      await page.click('[data-stapel-zu]');
      // Einstellungen › Tresor & Ablage: erst hinter ⓘ, dann der ganze Satz; derselbe steht im Dialog
      await page.click('#wppMehr'); await page.click('#wppFeld [data-wpp-k="einst"]'); const zeile = page.locator('[data-wpp-es="ablage"]'); await zeile.locator('.wpp-es-zeile, .wpp-es-kopfzeile, button').first().click();
      const satz = page.locator('[data-wpp-es-klartext]'); await satz.waitFor({ state: 'attached' });
      if (await satz.isVisible()) await zeile.locator('.wpp-es-info .pro-info').first().click(); assert.equal(await satz.isVisible(), false, lang + ': Satz nur hinter ⓘ');
      await zeile.locator('.wpp-es-info .pro-info').first().click(); assert.equal(await satz.isVisible(), true, lang + ': ⓘ zeigt den Satz'); assert.match(await satz.innerText(), muster);
      if (process.env.WFP_BILD_DIR) await page.screenshot({ path: join(process.env.WFP_BILD_DIR, 'klartext-' + lang + '.png') });
      await page.evaluate(() => WFPNativeVault.manage()); await page.waitForSelector('.native-vault-dialog'); assert.match(await page.evaluate(() => document.querySelector('.native-vault-dialog').textContent), muster, lang + ': auch im Dialog');
      assert.deepEqual(fehler, []); await page.close();
    }
  });

  /* E Aussehen (HS-WPP 22.12.2026, neues Design). Rundgang durch jede Ansicht mit einem unsicheren Wort, einer Frist und einem vorgeschlagenen Schnitt. */
  const rundgang = async (page, ansicht) => {
    const pdf = await stapelPdf(page, [{ z: BRIEF.strom }, { z: BRIEF.steuer1 }, { z: BRIEF.steuer2 }, { z: BRIEF.kasse }]);
    await inBibliothek(page, 'Probe Vertrag.pdf', await digital(page)); await page.evaluate(() => window.__wfpdf.zeichneBibliothek?.()); await page.click('[data-sich-spaeter]').catch(() => {});
    await einreihen(page, [['Kaputt.pdf', [1, 2, 3]], ['Scan 2026-12-22 Post.pdf', pdf]]); await bereit(page); await page.waitForSelector('#wppStapelLeiste [data-stapel-bereit]'); await ansicht('leiste');
    await page.evaluate(() => WPPStapel.oeffnen()); await page.waitForSelector('[data-stapel-fehlerliste]'); await ansicht('liste');
    await page.click('#wppStapel [data-stapel-pruefen]'); await page.waitForSelector('[data-band]'); await page.waitForTimeout(600); await ansicht('trennen');
    await page.click('[data-wort-naechstes]'); await ansicht('wort'); await page.click('[data-wort-weg]');
    await page.click('[data-trennung-stimmt]'); await page.click('[data-stimmt="0"]'); await ansicht('einordnen');
    await page.check('[data-stapel-kopie]'); await ansicht('kopie'); await page.uncheck('[data-stapel-kopie]');
    await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]'); await page.waitForSelector('[data-ablage-fertig]'); await ansicht('abgelegt'); await page.click('[data-stapel-weiter]');
  };
  const ocrFuerRundgang = () => { const u = { 'Sehr geehrter Herr Mustermann,': [{ s: 19, l: 10 }] }; return [zeilenVon(BRIEF.strom, u), zeilenVon(BRIEF.steuer1), zeilenVon(BRIEF.steuer2), zeilenVon(BRIEF.kasse)]; };

  /* Misst eine Ansicht: Maße, Reihen, Rand. Gibt Sätze zurück, was nicht stimmt. */
  /* Die Schrift ist überall verschieden breit (CI 22.12.2026: „Trennblatt drucken“ ragte bei 280 px hinaus, hier nicht). Darum misst die Probe mit einer
     festen Schrift, die im Bündel liegt (Noto Sans des Kerns) – dort gelten Maße und „eine Reihe“ –, dazu mit der Schrift des Rechners und mit 0,05 und
     0,1 em Laufweite: da darf ein Knopf in die nächste Reihe rutschen, aber nichts ragt hinaus, wird abgeschnitten oder schiebt die Seite. */
  const messenAlle = async page => { const aus = []; for (const [art, css] of [['Noto Sans', 'font-family: ProbeNoto, sans-serif !important'], ['Schrift des Rechners', ''], ['+0,05 em', 'letter-spacing: .05em !important'], ['+0,1 em', 'letter-spacing: .1em !important'], ['Noto Sans +0,1 em', 'font-family: ProbeNoto, sans-serif !important; letter-spacing: .1em !important']]) {
    await page.evaluate(async css => { let s = document.getElementById('probeSchrift'); if (!s) { s = document.createElement('style'); s.id = 'probeSchrift'; document.head.append(s); } s.textContent = `@font-face { font-family: ProbeNoto; src: url(vendor/fonts/NotoSans-Regular.ttf); } ${css ? `#wppStapel, #wppStapel *, #wppStapelLeiste, #wppStapelLeiste * { ${css}; }` : ''}`; await document.fonts.load('13px ProbeNoto'); await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, css);
    aus.push(...(await messen(page, art !== 'Noto Sans')).map(x => art + ': ' + x)); } await page.evaluate(() => document.getElementById('probeSchrift').remove()); return aus; };
  const messen = (page, locker) => page.evaluate(locker => {
    const aus = [], wo = document.getElementById('wppStapel') || document.getElementById('wppStapelLeiste'), sicht = e => e.getClientRects().length > 0, name = e => (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 40), rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    if (!wo) return ['keine Ansicht'];
    for (const b of wo.querySelectorAll('.knopf, .wpp-st-rund, .wpp-stapel-schritte button, .wpp-st-haken, .wpp-termin')) { if (!sicht(b)) continue; const r = b.getBoundingClientRect(), hh = r.height / rem;
      const soll = b.matches('.knopf.rot') ? 32 : b.matches('.knopf, .wpp-st-rund') ? 28 : 0; if (soll && (locker ? hh < soll - 1 : Math.abs(hh - soll) > 1)) aus.push(`${name(b)}: ${hh} px statt ${soll}`); if (r.height < 24 || r.width < 24) aus.push(`${name(b)}: Tippfläche ${r.width}×${r.height}`);
      if (b.scrollWidth > b.clientWidth + 1) aus.push(`${name(b)}: abgeschnitten`); if (r.left < 0 || r.right > innerWidth + .5) aus.push(`${name(b)}: ragt hinaus`); }
    for (const reihe of wo.querySelectorAll('.wpp-st-knoepfe, .wpp-stapel-wahl, .wpp-stapel-fuss, .wpp-stapel-kopf, .wpp-stapel-schritte')) { const m = [...reihe.children].filter(e => sicht(e) && e.matches('.knopf, .wpp-st-rund, li')).map(e => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; }); if (!locker && m.length && Math.max(...m) - Math.min(...m) > 3) aus.push(reihe.className + ': Knöpfe nicht in EINER Reihe'); }
    if (document.documentElement.scrollWidth > innerWidth || wo.scrollWidth > wo.clientWidth) aus.push('seitliches Schieben');
    for (const x of wo.querySelectorAll('.wpp-st-text, .wpp-brief-nr, .wpp-st-haken')) if (sicht(x) && x.scrollWidth > x.clientWidth + 1) aus.push('Text läuft in den Knopf: ' + x.textContent.trim().slice(0, 40));
    for (const x of wo.querySelectorAll('p, span')) if (sicht(x) && !x.children.length && x.textContent.trim().length > 70 && !x.closest('.wpp-termin, .wpp-stapel-erkl')) aus.push('Erklärung offen statt hinter ⓘ: ' + x.textContent.slice(0, 40));
    const l = document.querySelectorAll('[id="wppStapelLeiste"]'); if (l.length > 1) aus.push(l.length + ' Leisten'); if (l[0] && getComputedStyle(l[0]).backgroundColor !== 'rgb(255, 255, 255)') aus.push('Leiste farbig: ' + getComputedStyle(l[0]).backgroundColor);
    const bild = wo.querySelector('.wpp-band .wpp-seite-bild img'), band = wo.querySelector('.wpp-band'); if (bild && innerWidth < 700 && bild.getBoundingClientRect().width < band.clientWidth * .85) aus.push('Seite nicht in voller Breite: ' + bild.getBoundingClientRect().width);
    return aus;
  }, !!locker);
  // Alles, was die App selbst schreibt (sichtbar, title, aria-label); Namen, Titel, Fristen und Feldinhalte sind Daten
  const worte = page => page.evaluate(() => { const wo = document.getElementById('wppStapel') || document.getElementById('wppStapelLeiste'), k = wo.cloneNode(true); k.querySelectorAll('h2, .wpp-termin span, .wpp-brief-felder option, small, .wpp-stapel-wort p, .wpp-stapel-liste .wpp-st-text').forEach(e => e.remove());
    return [k.textContent, wo.getAttribute('aria-label'), ...[...k.querySelectorAll('[title], [aria-label], [data-stapel-info]')].filter(e => !e.matches('.wpp-wort, [data-stapel-fehler]')).flatMap(e => [e.title, e.getAttribute('aria-label'), e.dataset.stapelInfo]), ...[...wo.querySelectorAll('.wpp-stapel-liste .wpp-st-text')].map(e => e.firstChild.textContent)].filter(Boolean).join('\n')
      .replace(/Scan 2026-12-22 Post\.pdf|Kaputt\.pdf|Probe Vertrag|Jahresabrechnung Strom 2026|Bescheid über Einkommensteuer 2025|Mitgliedsbescheinigung/g, '').replace(/\b(PDF|QR|Workflow|Pro|ZIP)\b/g, ''); });

  await t.test('E1 Neues Design: 28/32 px, Knöpfe in einer Reihe (280, 360, 1333 px), keine Farbkästen, Erklärung hinter ⓘ, Seite in voller Breite; Russisch und Arabisch ohne Rest', fall('E1 Neues'), async () => {
    for (const [w, hh, lang] of [[360, 740, 'de'], [1333, 745, 'de'], [280, 653, 'de'], [360, 740, 'en'], [280, 653, 'en'], [360, 740, 'ru'], [280, 653, 'ru'], [360, 740, 'ar'], [280, 653, 'ar']]) {
      const { page, fehler } = await seite({ ocr: ocrFuerRundgang(), groesse: { width: w, height: hh }, lang, faktor: process.env.FOTOS ? 1.5 : 1 }), ansichten = [], wo = `${lang} ${w}`;
      await rundgang(page, async n => { ansichten.push(n);
        if (process.env.FOTOS) { await mkdir(process.env.FOTOS, { recursive: true }); await page.screenshot({ path: join(process.env.FOTOS, `stapel-${n}-${lang}-${w}x${hh}.png`) }); }
        assert.deepEqual(await messenAlle(page), [], `${wo} ${n}`);
        // Ganz nach unten gerollt liegt ✦ auf keiner Zeile (sonst bliebe ihr Ende verdeckt)
        if (!['leiste', 'wort'].includes(n)) { const unter = await page.evaluate(async () => { const r = document.querySelector('#wppStapel :is(.wpp-stapel-rumpf, .wpp-band, .wpp-briefe)'), oben = r.scrollTop, s = document.querySelector('.cp-stern'); r.scrollTop = r.scrollHeight; await new Promise(f => setTimeout(f, 400));
          const l = [...r.querySelectorAll('li, label, figcaption, p')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().bottom), a = { letzte: Math.max(...l), stern: s ? s.getBoundingClientRect().top : null }; r.scrollTop = oben; return a; });
          assert.ok(unter.stern !== null, wo + ' ' + n + ': ✦ gefunden'); assert.ok(unter.letzte <= unter.stern, `${wo} ${n}: letzte Zeile endet bei ${Math.round(unter.letzte)}, ✦ beginnt bei ${Math.round(unter.stern)}`); }
        if (n === 'liste') { await page.click('#wppStapel [data-stapel-info]'); assert.ok(await page.locator('.wpp-stapel-erkl').isVisible(), wo + ': ⓘ zeigt die Erklärung'); assert.deepEqual(await messenAlle(page), [], `${wo} ${n} mit Erklärung`); await page.click('#wppStapel [data-stapel-info]'); assert.equal(await page.locator('.wpp-stapel-erkl').count(), 0); }
        if (lang !== 'de') { const t = await worte(page); assert.doesNotMatch(t, /[äöüÄÖÜß]|\b(Brief|Briefe|Seite|Seiten|Ordner|Stapel|Schnitt|Wort|Datei|von|und)\b/, `${wo} ${n}: deutscher Rest`); if (lang !== 'en') assert.doesNotMatch(t, /[A-Za-z]{3}/, `${wo} ${n}: englischer Rest: ${(t.match(/.{0,30}[A-Za-z]{3}.{0,30}/) || [''])[0]}`); }
      });
      assert.deepEqual(ansichten, ['leiste', 'liste', 'trennen', 'wort', 'einordnen', 'kopie', 'abgelegt']); assert.deepEqual(fehler, []); await page.close();
    }
  });

  await t.test('E2 Leiste: viele gleichzeitige Aufrufe ergeben EINE; nach dem Lesen steht kein „wird vorbereitet“ mehr da', fall('E2 Leiste'), async () => {
    const { page, fehler } = await seite(); const zahl = () => page.evaluate(() => [document.querySelectorAll('[id="wppStapelLeiste"]').length, document.querySelectorAll('[data-stapel-stand]').length, document.querySelectorAll('[data-stapel-bereit]').length]);
    await rohSchreiben(page, { auftraege: [{ id: 'st-r', name: 'R.pdf', stand: 'bereit', angelegt: '2026-12-01', n: 1, briefe: [{ seiten: [0], termine: [] }] }] });
    await page.evaluate(() => Promise.all(Array.from({ length: 6 }, () => WPPStapel.leiste()))); assert.deepEqual(await zahl(), [1, 0, 1], 'sechs Aufrufe zugleich: eine Leiste');
    await page.evaluate(() => WPPStapel.verwerfen(['st-r'], { fragen: false })); assert.deepEqual(await zahl(), [0, 0, 0], 'und eine einzige geht auch ganz weg');
    const pdf = await digital(page); await page.evaluate(async b => { void WPPStapel.leiste(); await WPPStapel.einreihen([{ name: 'S.pdf', bytes: new Uint8Array(b) }]); void WPPStapel.leiste(); }, pdf); await bereit(page); await page.waitForTimeout(400);
    assert.deepEqual(await zahl(), [1, 0, 1], 'nach dem Lesen: nur „bereit“'); assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('C Masse: 31 PDFs mit 120 Seiten, Seite für Seite, Abbrechen bei Seite ~40, Fortsetzen ohne doppeltes Lesen, alles bereit', fall('C Masse: 31 PDFs mit 120 Seiten, Seite für Seite, Abbrechen bei Seite ~40, Fortsetzen ohne doppeltes Lesen, alles bereit'), async () => {
    const { page, fehler } = await seite();
    // 31 PDFs: 30 × 4 Seiten wären 120; hier gemischt 1–7 Seiten, in Summe 120, mit 1–3 Briefen je PDF
    const plan = []; let summe = 0;
    for (let i = 0; i < 31; i++) { const briefe = []; const ziel = i === 30 ? 120 - summe : [3, 4, 5, 2, 6, 3][i % 6]; let rest = ziel; let k = 0;
      while (rest > 0) { const s = Math.min(rest, [1, 2, 3][(i + k) % 3]); briefe.push({ seiten: s, absender: ['Stadtwerke Musterstadt', 'Finanzamt Beispielhausen', 'Gesundheitskasse Nordland'][(i + k) % 3], datum: String(1 + (i + k) % 27).padStart(2, '0') + '.11.2026', betreff: 'Schreiben ' + (i + 1) + '-' + (k + 1) }); rest -= s; k++; }
      plan.push(briefe); summe += ziel; }
    assert.equal(summe, 120); assert.equal(plan.length, 31);
    const pdfs = await page.evaluate(async plan => Promise.all(plan.map(async (b, i) => ['Ordner/Stapel ' + String(i + 1).padStart(2, '0') + '.pdf', Array.from(await __probe.digital(b))])), plan);
    await page.evaluate(() => { window.__staende = []; document.addEventListener('wpp:stapel-stand', e => window.__staende.push(e.detail)); });
    await einreihen(page, pdfs);
    await page.waitForFunction(() => (WPPStapel.stand() || {}).seite >= 40);
    await page.evaluate(() => WPPStapel.abbrechen());
    await page.waitForFunction(() => !WPPStapel.laeuft());
    const halt = await page.locator('#wppStapelLeiste [data-stapel-angehalten]').innerText();
    assert.match(halt, /^Angehalten bei Seite \d+ von 120, Datei \d+ von 31/);
    const leisteText = await page.evaluate(() => window.__staende.map(s => `Seite ${s.seite} von ${s.n}, Datei ${s.datei} von ${s.dateien}`));
    assert.ok(leisteText.every(x => /^Seite \d+ von 120, Datei \d+ von 31$/.test(x)), 'Fortschritt „Seite x von 120, Datei y von 31“');
    const vorAbbruch = (await page.evaluate(() => window.__staende.length));
    assert.ok(vorAbbruch >= 40 && vorAbbruch < 120, 'angehalten mitten im Stapel (' + vorAbbruch + ')');
    await page.click('[data-stapel-fortsetzen]');
    await bereit(page, 31);
    const st = await page.evaluate(() => window.__staende.map(s => s.seite));
    assert.equal(st.length, 120, 'jede Seite genau einmal gelesen (kein doppeltes Lesen nach dem Fortsetzen)');
    assert.deepEqual([...st].sort((a, b) => a - b), Array.from({ length: 120 }, (_, i) => i + 1));
    const auftraege = await page.evaluate(() => WPPStapel.auftraege());
    assert.equal(auftraege.filter(a => a.stand === 'bereit').length, 31);
    const briefe = auftraege.reduce((n, a) => n + a.briefe.length, 0), soll = plan.reduce((n, b) => n + b.length, 0);
    assert.equal(briefe, soll, `alle Briefe getrennt (${briefe} von ${soll})`);
    assert.match(await page.locator('#wppStapelLeiste').innerText(), new RegExp(soll + ' Briefe bereit zum Prüfen'));
    const speicher = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);
    const hg = await page.evaluate(() => window.__hg);
    assert.ok(hg.filter(x => x[0] === 'beginnen').length >= 2 && hg.some(x => x[0] === 'stand' && /Seite \d+ von 120, Datei \d+ von 31/.test(x[1])), 'Hintergrunddienst mit Stand (Bildschirm aus läuft weiter)');
    // Ablegen aller 31 (Bestätigung durch die Probe) → Bibliothek
    const vorher = await page.evaluate(() => window.__wfpdf.S.docs.length);
    let n = 0;
    while (await page.evaluate(async () => (await WPPStapel.auftraege()).some(a => a.stand === 'bereit'))) {
      await page.evaluate(async () => { const a = (await WPPStapel.auftraege()).find(x => x.stand === 'bereit'); await WPPStapel.pruefen(a.id); });
      await page.click('[data-trennung-stimmt]'); await page.click('[data-alle-bestaetigen]'); await page.click('[data-ablegen]'); await page.waitForSelector('[data-ablage-fertig]'); n++;
    }
    assert.equal(n, 31);
    assert.equal(await page.evaluate(() => window.__wfpdf.S.docs.length), vorher + soll, 'alle Briefe abgelegt');
    console.log(`  Masse: 31 PDFs / 120 Seiten, ${soll} Briefe, JS-Speicher danach ${speicher} MB`);
    assert.ok(speicher === null || speicher < 400, 'Speicher begrenzt');
    assert.deepEqual(fehler, []);
    await page.close();
  });
});
