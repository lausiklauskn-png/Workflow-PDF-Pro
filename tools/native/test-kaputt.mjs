// Beschädigte Dokumente (Kern ab 1.2.19, HS-WPP 26.12.2026): der Kern legt sie beiseite (S.kaputt statt S.docs). Die Hülle behält sie überall – Sicherung,
// Tresor-Verzeichnis, Umzug, Aufräumen, Kopie nach einem Absturz – und zählt sie nie als gelöscht. Was die Hülle selbst anlegt, ist immer heil.
// A Reihenfolge der Skripte · B alles, was die Hülle anlegt (Eingang, Stapel, Zusammenführen, Seiten, Textschicht, Copilot, Kopie, Demo)
// C alter Bestand aus dem echten Bündel 1.0.27 · D beschädigte in der Bibliothek, danach Stapel ablegen · E Sicherung und Zurückholen · F Verzeichnis, Reste, Einstellungen
// G Umzug · H Absturz: die Ablage geht auf · I Reparieren und Löschen · J ohne Felder oder Seitenangaben ist kein Schaden · K Teilen, bevor die Seitenangaben da sind. Nur erfundene Inhalte. TEIL=AB fährt nur diese Fälle, WWW=<Ordner> prüft ein anderes Bündel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';
import { umgebung, WWW } from './bibliothek-umgebung.mjs';
import { ortStellen } from './ablage-stellen.mjs';
import { warteBis } from './warten.mjs';
const TEIL = process.env.TEIL || '', W = 'Zwetschge', ALT = process.env.ALT || '83eb1f562c4cb29a6f98e0c86e748ad7dff84d5c', ALT_FASSUNG = process.env.ALT_FASSUNG || '1.0.27', FOTOS = process.env.FOTOS || '';

test('Beschädigte Dokumente', async t => {
  const u = await umgebung(t), sub = t.test.bind(t); t = { after: t.after.bind(t), test: (name, fn) => sub(name, { skip: !!TEIL && !TEIL.includes(name[0]) }, fn) };
  /* Ein Gerät: eigener Browser mit bleibendem Speicher. ort = 'tresor' (gestellte Ablage), 'demo' (voller Demo-Bestand) oder '' (nur der Browser) */
  async function geraet({ breite = 1000 } = {}) {
    const ordner = await mkdtemp(join(tmpdir(), 'wpp-kaputt-')), fehler = []; let ctx = null, page = null;
    const starten = async ({ ort = 'tresor', url = u.url, ohneFuellen = false } = {}) => {
      ctx = await chromium.launchPersistentContext(ordner, { ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), headless: true, serviceWorkers: 'block', viewport: { width: breite, height: 800 }, locale: 'de-DE' });
      page = await ctx.newPage(); page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept()); page.setDefaultTimeout(20000);
      // Auch der Kern trägt fehlende Seiten nach (ganzesDok, 1.2.20): hier aus, sonst verdeckte er, was die Hülle selbst ohne schreibt
      if (ohneFuellen) await page.addInitScript(() => { window.__lueckenBleiben = true; let W; Object.defineProperty(window, 'WFP', { configurable: true, get: () => W, set: v => { W = v; let f; Object.defineProperty(W, 'dokSetzen', { configurable: true, get: () => f && ((...a) => (/ganzesDok/.test(new Error().stack) ? Promise.resolve(null) : f(...a))), set: x => { f = x; } }); } }); });
      if (ort === 'tresor') { await page.addInitScript(ortStellen, 'tresor'); await page.addInitScript(() => { Capacitor.Plugins.WorkflowVault.tresorEinziehen = async () => ({}); }); } if (ort === 'demo') await page.addInitScript(() => localStorage.setItem('wpp_demo_v1', '1')); await page.addInitScript(() => localStorage.setItem('wpp_ocr_v1', 'aus'));
      await page.goto(url); await page.waitForFunction(t => window.__wfpdf && window.PDFLib && window.WPPStapel && (!t || window.WFPNativeVault?.aktiv() && !WFPNativeVault.gate.blocked), ort === 'tresor', { timeout: 60000 }); await page.waitForTimeout(400); return page;
    };
    const toeten = async () => { const z = execFileSync('ps', ['-eo', 'pid,args'], { encoding: 'utf8' }).split('\n').filter(x => x.includes('--user-data-dir=' + ordner)), pid = Number((z.find(x => !x.includes('--type=')) || z[0]).trim().split(/\s+/)[0]); process.kill(pid, 'SIGKILL'); await ctx.close().catch(() => {}); };
    return { starten, toeten, fehler, ende: async () => { await ctx?.close().catch(() => {}); await rm(ordner, { recursive: true, force: true }); } };
  }
  /* Drei Briefe an drei Empfänger, je eine Seite, mit Datum, Absender und Frist – ohne Texterkennung zu lesen */
  const pdf = (page, seiten = 3) => page.evaluate(async ([n, W]) => { const { PDFDocument, StandardFonts } = PDFLib, p = await PDFDocument.create(), f = await p.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < n; i++) { const s = p.addPage([595, 842]); [`${W}n-Versand Musterstadt GmbH`, 'Musterweg 1, 12345 Musterstadt', `Musterstadt, 0${i + 1}.12.2026`, `Rechnung ${i + 1}`, 'Sehr geehrte Damen und Herren,', 'bitte zahlen Sie bis zum 20.12.2026.', 'dies ist ein frei erfundener Text zur Probe.'].forEach((z, k) => s.drawText(z, { x: 50, y: 780 - k * 30, size: 12, font: f })); }
    return Array.from(await p.save({ useObjectStreams: false })); }, [seiten, W]);
  const lesen = (page, bytes, name) => page.evaluate(async ([b, n]) => (await __wfpdf.importDateien([new File([new Uint8Array(b)], n + '.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id, [bytes, name]);
  const stapeln = async (page, bytes) => { // einreihen, lesen lassen, bestätigen, ablegen
    const id = await page.evaluate(async ([b, W]) => (await WPPStapel.einreihen([{ name: W + 'n Scan.pdf', bytes: new Uint8Array(b) }]))[0], [bytes, W]);
    await warteBis(page, async id => !WPPStapel.laeuft() && (await WPPStapel.auftraege()).some(a => a.id === id && a.stand === 'bereit'), id, { frist: 60000 });
    return page.evaluate(async ([id, b]) => { const a = (await WPPStapel.auftraege()).find(x => x.id === id), s = await WPPStapel.seiten(id); a.briefe.forEach(b => { b.bestaetigt = true; }); return (await WPPStapel.ablegen(a, s, new Uint8Array(b), {}, () => {})).ids; }, [id, bytes]); };
  /* Jeder Datensatz der Datenbank, gemessen mit der Regel des Kerns */
  const krank = page => page.evaluate(async () => (await WFP.DB.all('docs')).filter(WFP.Stand.schaden).map(d => d.id + ' ' + JSON.stringify(d).slice(0, 200)));
  /* Was die Hülle SELBST schreibt, trägt immer beides; das Nachfüllen aus der PDF (WPPLuecken) ist dabei aus, sonst verdeckte es eine Lücke */
  const lueckig = page => page.evaluate(async () => (await WFP.DB.all('docs')).filter(d => WFP.Stand.schaden(d) || !Array.isArray(d.fields) || !Array.isArray(d.pages) || !d.pages.length).map(d => d.id + ' ' + JSON.stringify(d).slice(0, 200)));
  const liste = page => page.evaluate(() => { __wfpdf.S.aktOrdner = 'alle'; __wfpdf.suche.zeichneBibliothek(); return {  heil: __wfpdf.S.docs.map(d => d.name).sort(), kaputt: __wfpdf.S.kaputt.map(d => d.id).sort(), karten: document.querySelectorAll('#dokGitter > .dok').length, genannt: document.querySelectorAll('#dokKaputt [data-kaputt]').length }; });
  /* Vier Arten von Schaden, wie sie ein fremder Arbeitsstand vor Kern 1.2.19 hinterlassen konnte */
  const beschaedigen = async (page, bytes) => { const ids = {}; for (const art of ['seitenText', 'felderText', 'nameObjekt', 'datumZahl']) ids[art] = await lesen(page, bytes, W + 'n ' + art);
    await page.evaluate(async ids => { const D = WFP.DB, tun = { seitenText: d => { d.pages = 'Zwetschgen statt Seiten'; }, felderText: d => { d.fields = 'Zwetschgen als Text'; }, nameObjekt: d => { d.name = { teil: 'Zwetschgen', rest: ['als', 'Liste'] }; }, datumZahl: d => { d.updatedAt = 20261226; } };
      for (const [art, id] of Object.entries(ids)) { const d = await D.get('docs', id); tun[art](d); await D.put('docs', d); } await __wfpdf.ladeBibliothek(); }, ids); return ids; };
  const roh = page => page.evaluate(async () => Object.fromEntries(await Promise.all((await WFP.DB.all('docs')).map(async d => [d.id, [JSON.stringify(d), (await WFP.DB.getFile(d.id))?.length || 0]]))));
  const flush = page => page.evaluate(() => WFPNativeVault.withStorage(s => s.flush()));

  await t.test('A stand.js steht vor app.js und vor der Hülle, und der Service Worker legt es ab', async () => {
    const html = await readFile(join(WWW, 'index.html'), 'utf8'), sw = await readFile(join(WWW, 'sw.js'), 'utf8'), i = html.indexOf('src="assets/stand.js?v=');
    assert.ok(i > 0 && i < html.indexOf('src="assets/app.js') && i < html.indexOf('native-vault.js') && i < html.indexOf('native-sicherung.js')); assert.match(sw, /assets\/stand\.js\?v=/);
    assert.ok(!/<script(?![^>]*defer)[^>]*src="assets\/stand/.test(html), 'defer wie app.js: die Reihenfolge gilt');
  });

  await t.test('B Alles, was die Hülle anlegt oder umbaut, trägt Seiten und Felder und gilt nie als beschädigt', async () => {
    const g = await geraet(); let page = await g.starten({ ohneFuellen: true }); try {
      const bytes = await pdf(page), eins = await lesen(page, bytes, W + 'nbrief');
      const eingang = await page.evaluate(async ([b, W]) => { const f = (n, x, t) => new File([x], n, { type: t }), aus = [];
        aus.push((await WFPDurableImport.take(f(W + ' Eingang.pdf', new Uint8Array(b), 'application/pdf'), { kind: 'native', batch: 'b1', item: 'i1' })).id);
        // ein Arbeitsstand aus einer anderen App, dessen Angaben die falsche Form haben: der Kern bringt ihn beim Einlesen in Form
        const doc = { id: 'fremd1', name: { x: W }, fields: [{ label: ['a'], value: { b: 'Wert' }, type: 'gibtsnicht', page: 'x' }, 'nur Text'], pages: 'keine', briefkopf: 'x', termine: 'y' }, json = JSON.stringify({ format: 'workfloh-pdf-arbeitsstand', doc, pdf: btoa(String.fromCharCode(...new Uint8Array(b))) });
        aus.push((await WFPDurableImport.take(f(W + '.workfloh.json', json, 'application/json'), { kind: 'native', batch: 'b1', item: 'i2' })).id); return aus; }, [bytes, W]); assert.equal(eingang.length, 2);
      // Was der Kern nicht lesen kann, bleibt am Dokument (d.beiseite), und er sagt es
      const satz = page.locator('.dlg', { hasText: 'Eingelesen, mit einem Hinweis' }); await satz.waitFor(); assert.match(await satz.innerText(), /unbekannte Form/); await satz.locator('[data-x]').click(); const beiseite = () => page.evaluate(id => WFP.DB.get('docs', id).then(d => d.beiseite), eingang[1]); assert.deepEqual(await beiseite(), { briefkopf: 'x', termine: 'y' });
      const briefe = await stapeln(page, bytes); assert.ok(briefe.length >= 2, 'mehrere Briefe');
      await page.evaluate(async ids => { await WPPDokument.zusammenMit(ids); }, [eins, eingang[0]]); const vor = await page.evaluate(() => __wfpdf.S.docs.length); await page.click('[data-zf-los]'); await page.waitForFunction(n => __wfpdf.S.docs.length > n, vor);
      await page.evaluate(id => __wfpdf.oeffneDok(id), eins); await page.waitForFunction(id => __wfpdf.S.doc?.id === id && document.querySelector('.pm-lage'), eins);
      await page.evaluate(async id => { const s = __wfpdf.S.doc.pages.length, p = Array.from({ length: s }, (_, i) => ({ quelle: s - 1 - i, dreh: i ? 0 : 90 })); await WPPDokument.seitenAnwenden(p, id); }, eins);
      await page.evaluate(id => WPPDocAendern(id, d => { d.termine = [{ id: 't1', datum: '2026-12-20', titel: 'Zahlen' }]; }), eins);
      assert.deepEqual(await lueckig(page), []); const n = await page.evaluate(async () => [(await WFP.DB.all('docs')).length, __wfpdf.S.docs.length, __wfpdf.S.kaputt.length]); assert.ok(n[0] >= 6 && n[2] === 0, String(n));
      // Kopie „nicht gesicherter Stand“: im Tresor steht inzwischen etwas anderes
      await flush(page); await page.evaluate(id => WPPDocAendern(id, d => { d.name = 'Hier geändert'; d.updatedAt = new Date().toISOString(); }), eins);
      await page.evaluate(async id => { const r = new WFPVaultRecords(Capacitor.Plugins.WorkflowVault), d = (await r.load('probe', 'docs', id)).record; await r.save('probe', 'docs', { ...d, name: 'Vom zweiten Gerät' }); }, eins);
      await g.toeten(); page = await g.starten({ ohneFuellen: true }); assert.ok((await liste(page)).heil.includes('Hier geändert (nicht gesicherter Stand)')); assert.deepEqual(await lueckig(page), []); assert.deepEqual(g.fehler, []);
      await page.reload(); await page.waitForFunction(() => window.__wfpdf?.S.docs.length); assert.equal(await page.locator('#dokKaputt').count(), 0); assert.deepEqual(await beiseite(), { briefkopf: 'x', termine: 'y' }, 'auch nach Tresor und Neustart');
    } finally { await g.ende(); }
    const d = await geraet(), p = await d.starten({ ort: 'demo', ohneFuellen: true }); try { await p.waitForFunction(() => __wfpdf.S.docs.length >= 10, null, { timeout: 60000 }); assert.deepEqual(await lueckig(p), [], 'Demo'); } finally { await d.ende(); }
  });

  await t.test('C Alter Bestand aus dem echten Bündel ' + ALT_FASSUNG + ' (Einlesen, Foto, Stapel): alles bleibt in der Bibliothek, nichts gilt als beschädigt', async () => {
    const ziel = await mkdtemp(join(tmpdir(), 'wpp-alt-')), git = (...a) => execFileSync('git', ['-C', root, ...a], { maxBuffer: 2 ** 31 - 1, stdio: ['ignore', 'pipe', 'pipe'] }); let alt = null; const g = await geraet();
    try {
      try { git('cat-file', '-e', ALT + '^{commit}'); } catch { git('fetch', '--quiet', '--depth', '1', 'origin', ALT); }
      await writeFile(join(ziel, 'alt.tar'), git('archive', ALT, 'native', 'upstream', 'tools', 'docs/portierung', 'package.json')); execFileSync('tar', ['-xf', 'alt.tar'], { cwd: ziel }); await symlink(join(root, 'node_modules'), join(ziel, 'node_modules'));
      assert.equal(JSON.parse(await readFile(join(ziel, 'package.json'), 'utf8')).version, ALT_FASSUNG); execFileSync(process.execPath, ['tools/native/prepare-web.mjs'], { cwd: ziel, stdio: 'pipe' }); await access(join(ziel, 'www/index.html'));
      // Beide Fassungen unter derselben Adresse, sonst sähe die neue den alten Speicher nicht
      let ordner = join(ziel, 'www'); const { createServer } = await import('node:http'), { extname, resolve } = await import('node:path');
      const server = createServer(async (req, res) => { try { const f = resolve(ordner, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (f !== ordner && !f.startsWith(ordner + '/')) throw 0; const b = await readFile(f === ordner ? join(f, 'index.html') : f); res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' })[extname(f === ordner ? 'x.html' : f)] || 'application/octet-stream'); res.end(b); } catch { res.statusCode = 404; res.end(); } });
      await new Promise(r => server.listen(0, '127.0.0.1', r)); alt = server; const url = `http://127.0.0.1:${server.address().port}/`;
      let page = await g.starten({ ort: '', url }); assert.equal(await page.evaluate(() => !!window.WFP.Stand), false, 'wirklich die alte Fassung');
      const bytes = await pdf(page); await lesen(page, bytes, W + 'nbrief');
      await page.evaluate(async W => { const c = Object.assign(document.createElement('canvas'), { width: 400, height: 560 }); c.getContext('2d').fillText('Erfundenes Foto', 40, 60); const b = await new Promise(r => c.toBlob(r, 'image/png')); await __wfpdf.importDateien([new File([b], W + 'nfoto.png', { type: 'image/png' })], null, { still: true }); }, W);
      const briefe = await stapeln(page, bytes); await page.waitForFunction(() => !__wfpdf.eingang.PRUEF.laufend.size); const da = await page.evaluate(async () => (await WFP.DB.all('docs')).map(d => d.id).sort()); assert.ok(da.length >= 2 + briefe.length && briefe.length >= 2);
      await g.toeten(); ordner = WWW; page = await g.starten({ ort: '', url }); assert.equal(await page.evaluate(() => !!window.WFP.Stand), true);
      assert.deepEqual(await krank(page), []); assert.deepEqual(await page.evaluate(() => __wfpdf.S.docs.map(d => d.id).sort()), da); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); alt?.closeAllConnections(); alt?.close(); await rm(ziel, { recursive: true, force: true }); }
  });

  await t.test('D Vier beschädigte neben heilen: die Bibliothek zeigt die heilen und nennt die anderen; Stapel ablegen und zurückholen ändert daran nichts', async () => {
    for (const breite of [1000, 360]) { const g = await geraet({ breite }), page = await g.starten(); try {
      const bytes = await pdf(page); await lesen(page, bytes, W + ' heil'); const ids = Object.values(await beschaedigen(page, bytes)).sort(); let l = await liste(page); assert.deepEqual([l.heil, l.kaputt, l.karten, l.genannt], [[W + ' heil'], ids, 1, 4]);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, 'nichts ragt hinaus'); const klein = await page.evaluate(() => [...document.querySelectorAll('#dokKaputt button')].map(b => b.getBoundingClientRect()).filter(r => r.height < 24 || r.width < 24 || r.right > innerWidth || r.left < 0).length); assert.equal(klein, 0, 'jeder Knopf ganz im Bild');
      const text = await page.locator('#dokKaputt').innerText(); assert.match(text, /Zwetschgen als Liste/); assert.ok(!/object Object/.test(text)); if (FOTOS) { await mkdir(FOTOS, { recursive: true }); await page.screenshot({ path: join(FOTOS, 'beschaedigte-' + breite + '.png') }); }
      if (breite === 360) continue;
      const briefe = await stapeln(page, bytes); l = await liste(page); assert.deepEqual([l.kaputt, l.karten, l.genannt], [ids, 1 + briefe.length, 4], 'nach dem Ablegen');
      const st = await page.evaluate(async () => (await WPPStapel.auftraege()).find(a => a.stand === 'abgelegt').id); await page.evaluate(id => WPPStapel.zurueckholen(id, { fragen: false }), st); l = await liste(page); assert.deepEqual([l.kaputt, l.karten, l.genannt], [ids, 1, 4], 'nach dem Zurückholen'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); } }
  });

  await t.test('E Die Sicherung nimmt beschädigte mit und bringt sie unverändert zurück; die Frage vorher nennt auch sie', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const bytes = await pdf(page), heil = await lesen(page, bytes, W + ' heil'), ids = Object.values(await beschaedigen(page, bytes)), vorher = await roh(page);
      const nachher = await page.evaluate(async () => { const teile = [], S = WFPSicherung2; const r = await S.verschliessen('geheim-123', WFP.DB, async b => { teile.push(Uint8Array.from(b)); }); const alles = new Uint8Array(await new Blob(teile).arrayBuffer()), aus = {};
        // zurück in eine leere Bibliothek, über denselben Weg wie die App (WFP.Sicherung.zusammenfuehren)
        const fach = { docs: new Map(), files: new Map(), folders: new Map(), texte: new Map() }, db = { all: async s => [...fach[s].values()], keys: async s => [...fach[s].keys()], get: async (s, id) => fach[s].get(id), put: async (s, x) => { fach[s].set(x.id, x); }, putFile: async (id, b) => { fach.files.set(id, { id, bytes: b }); }, getFile: async id => fach.files.get(id)?.bytes, del: async (s, id) => { fach[s].delete(id); } };
        await S.oeffnen('geheim-123', async (a, b) => alles.slice(a, b), alles.length, async ({ doc, bytes }) => { await WFP.Sicherung.zusammenfuehren(db, { ordner: [], docs: [doc], dateien: new Map([[doc.id, bytes]]), originale: new Map() }); });
        for (const [id, d] of fach.docs) aus[id] = [JSON.stringify(d), fach.files.get(id)?.bytes.length || 0]; return { r, aus }; });
      assert.equal(nachher.r.docs, 5); assert.equal(nachher.r.ohneDatei, 0); for (const id of [heil, ...ids]) assert.deepEqual([JSON.parse(nachher.aus[id][0]), nachher.aus[id][1]], [JSON.parse(vorher[id][0]), vorher[id][1]], id);
      // „Hier kann noch etwas stecken“ gilt auch für ein beschädigtes
      await page.evaluate(id => WPPDocAendern(id, d => { d.pdfRest = { grund: 'verschluesselt', zeit: '2026-12-26T10:00:00.000Z' }; }), ids[2]); await page.evaluate(() => __wfpdf.ladeBibliothek());
      await page.evaluate(() => __wfpdf.dlg.sicherungDialog()); await page.fill('#siPw1', 'geheim-123'); await page.fill('#siPw2', 'geheim-123'); await page.click('#siErstellen'); await page.waitForSelector('.wpp-rest-frage'); assert.match(await page.locator('.wpp-rest-frage').innerText(), /Zwetschgen als Liste/); await page.click('.wpp-rest-frage [data-n]'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('F Tresor-Verzeichnis, aufgehobene Fassungen und Einstellungen: beschädigte zählen als vorhanden', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const bytes = await pdf(page), ids = await beschaedigen(page, bytes); assert.equal(await page.evaluate(() => __wfpdf.S.docs.length), 0, 'nur beschädigte');
      const z = await page.evaluate(() => WFPTresorordner.zeilen(WFP.DB, 'probe')); assert.deepEqual(z.map(x => x.id).sort(), Object.values(ids).sort()); assert.equal(z.find(x => x.id === ids.nameObjekt).name, 'Zwetschgen als Liste.pdf');
      await page.evaluate(async id => { await WFP.DB.put('files', { id: id + '~vorText', bytes: new Uint8Array([37, 80, 68, 70]) }); await WFP.DB.put('files', { id: 'gibtEsNicht~vorText', bytes: new Uint8Array([37, 80, 68, 70]) }); }, ids.seitenText);
      assert.deepEqual(await page.evaluate(async () => (await WPPAufheben.uebersicht()).reste.map(r => r.schluessel)), ['gibtEsNicht~vorText'], 'nur der echte Rest');
      await page.evaluate(() => { localStorage.removeItem('wfpdf_sicherung_zuletzt'); return WPPEinstellungen.zeigen('sicherung'); }); await page.waitForFunction(() => WPPEinstellungen.zustand('sicherung')?.art === 'offen' || /\?/.test(WPPEinstellungen.zustand('sicherung')?.text || ''), null, { timeout: 8000 }); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('G Umzug in eine andere Ablage: jedes Dokument kommt mit, Bytes und Angaben gleich', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const bytes = await pdf(page); await lesen(page, bytes, W + ' heil'); const ids = Object.values(await beschaedigen(page, bytes)).sort(); await flush(page); const vorher = await roh(page);
      await page.evaluate(() => void WFPNativeVault.selectLocation({ location: 'zweite', id: 'vault-zweite', configured: true, folder: 'Zweite Ablage' })); await page.click('[data-vault=confirm]');
      await page.waitForFunction(() => window.WFPNativeVault?.aktiv?.()?.location === 'zweite' && !WFPNativeVault.gate.blocked && window.__wfpdf?.S.kaputt.length === 4, null, { timeout: 40000 }); const l = await liste(page); assert.deepEqual([l.heil, l.kaputt, l.genannt], [[W + ' heil'], ids, 4]); assert.deepEqual(await roh(page), vorher);
    } finally { await g.ende(); }
  });

  await t.test('H Absturz mit einem beschädigten Dokument, das anderswo geändert wurde: die Ablage geht auf, beide Stände sind da', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const bytes = await pdf(page), id = await lesen(page, bytes, W + 'nbrief'); await flush(page);
      await page.evaluate(async id => { const d = await WFP.DB.get('docs', id); d.pages = 'Text'; d.fields = 'Text'; await WFP.DB.put('docs', d); }, id);
      await page.evaluate(async id => { const r = new WFPVaultRecords(Capacitor.Plugins.WorkflowVault), d = (await r.load('probe', 'docs', id)).record; d.pages = 'Text'; await r.save('probe', 'docs', { ...d, name: 'Vom zweiten Gerät' }); }, id);
      await g.toeten(); page = await g.starten(); const l = await liste(page); assert.equal(l.genannt, 2, 'beide genannt'); const alle = await page.evaluate(() => WFP.DB.all('docs')); assert.deepEqual(alle.map(d => d.name).sort(), ['Vom zweiten Gerät', W + 'nbrief (nicht gesicherter Stand)'].sort()); assert.equal(alle.find(d => /nicht gesichert/.test(d.name)).fields, 'Text', 'die Einträge bleiben, wie sie waren');
      for (const d of alle) assert.ok(await page.evaluate(async id => (await WFP.DB.getFile(id)).length > 100, d.id)); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('I Reparieren und Löschen gehen auch im Tresor, und gelöscht wird nur das eine', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const bytes = await pdf(page), ids = await beschaedigen(page, bytes), knopf = (id, was) => page.evaluate(([id, was]) => document.querySelector(`#dokKaputt [data-kaputt="${__wfpdf.S.kaputt.findIndex(d => d.id === id)}"] [${was}]`).click(), [id, was]);
      await knopf(ids.felderText, 'data-k-heil'); await page.waitForFunction(() => __wfpdf.S.kaputt.length === 3 && __wfpdf.S.docs.length === 1); const d = await page.evaluate(() => __wfpdf.S.docs[0]); assert.equal(d.fields[0].value, 'Zwetschgen als Text'); assert.equal(d.vonAussen, true); assert.ok(d.pages.length === 3);
      await knopf(ids.datumZahl, 'data-k-weg'); await page.waitForSelector('.dlg'); assert.ok(!/Browser/.test(await page.locator('.dlg').last().innerText()), 'in der App ist vom Browser keine Rede'); await page.locator('.dlg button', { hasText: 'Löschen' }).last().click(); await page.waitForFunction(() => __wfpdf.S.kaputt.length === 2);
      await flush(page); await g.toeten(); page = await g.starten(); const l = await liste(page); assert.deepEqual([l.heil.length, l.kaputt], [1, [ids.nameObjekt, ids.seitenText].sort()]); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('J Ohne Felder oder Seitenangaben ist kein Schaden (Kern 1.2.20): sie stehen in der Bibliothek, die Seiten kommen einmal aus der PDF in den Datensatz, und keine geht beim Anhängen verloren', async () => {
    for (const ort of ['tresor', 'browser']) { const g = await geraet(), page = await g.starten({ ort }); try {
      const bytes = await pdf(page), eins = await pdf(page, 1), ids = {}; for (const art of ['ohneFelder', 'ohneSeiten', 'leer', 'seitenText']) ids[art] = await lesen(page, bytes, W + 'n ' + art);
      const vorher = await page.evaluate(async ids => { window.__lueckenBleiben = true; const D = WFP.DB; for (const [art, id] of Object.entries(ids)) { const d = await D.get('docs', id); if (art === 'ohneFelder') delete d.fields; else if (art === 'ohneSeiten') { delete d.pages; delete d.fields; } else d.pages = art === 'leer' ? [] : 'Zwetschgen statt Seiten'; await D.put('docs', d); } const aus = Object.fromEntries(await Promise.all(Object.values(ids).map(async id => [id, await D.get('docs', id)]))); window.__lueckenBleiben = false; await __wfpdf.ladeBibliothek(); return aus; }, ids);
      const l = await liste(page); assert.deepEqual([l.karten, l.kaputt], [3, [ids.seitenText]], 'nur das wirklich beschädigte wird genannt');
      await warteBis(page, async ids => (await Promise.all([ids.ohneSeiten, ids.leer].map(id => WFP.DB.get('docs', id)))).every(d => d.pages?.length === 3), ids);
      const jetzt = await page.evaluate(async ids => Object.fromEntries(await Promise.all(Object.values(ids).map(async id => [id, await WFP.DB.get('docs', id)]))), ids);
      for (const art of ['ohneSeiten', 'leer']) { const { pages, fields, ...rest } = jetzt[ids[art]], { pages: p0, fields: f0, ...rest0 } = vorher[ids[art]]; assert.deepEqual(rest, rest0, art + ': sonst nichts geändert, auch nicht das Datum'); assert.ok(pages.every(p => p.w > 0 && p.h > 0 && p.t.length === 6)); assert.deepEqual(fields, []); }
      await page.evaluate(id => WPPLuecken(id), ids.seitenText); assert.deepEqual(await page.evaluate(id => WFP.DB.get('docs', id), ids.seitenText), vorher[ids.seitenText], 'Beschädigtes bleibt, wie es ist'); assert.deepEqual(await page.evaluate(ids => [ids.ohneSeiten, ids.leer].map(id => __wfpdf.S.docs.find(d => d.id === id).pages.length), ids), [3, 3], 'auch in der Liste');
      // Öffnen, schließen, dann an das geschlossene Dokument eine Seite anhängen: vier Seiten, nicht eine
      for (const art of ['ohneFelder', 'ohneSeiten']) { await page.evaluate(id => __wfpdf.oeffneDok(id), ids[art]); await page.waitForFunction(id => __wfpdf.S.doc?.id === id && document.querySelectorAll('#seiten > .seite').length === 3, ids[art]); }
      // Nachgeliefert, während es schon offen ist: der Datensatz verliert seine Seitenliste noch einmal, angehängt wird trotzdem hinten
      await page.evaluate(async ([id, b]) => { const d = await WFP.DB.get('docs', id); d.pages = []; await WFP.DB.put('docs', d); window.__fertig = WPPDokument.anhaengen(id, [new Uint8Array(b)]); await window.__fertig; }, [ids.leer, eins]);
      const nach = await page.evaluate(async id => { const d = await WFP.DB.get('docs', id); return [d.pages.length, (await PDFLib.PDFDocument.load(await WFP.DB.getFile(id))).getPageCount()]; }, ids.leer); assert.deepEqual(nach, [4, 4], 'keine Seite verloren');
      // Ein Scan ohne Seitenangaben bekommt seine Textschicht trotzdem
      const schicht = await page.evaluate(async id => { const d = await WFP.DB.get('docs', id), r = await WFP.DB.get('texte', id); d.pages = []; await WFP.DB.put('docs', d); await WFP.DB.put('texte', { ...r, id, v: 1, seiten: r?.seiten || [[['Zwetschge', 10, 10, 20, 2]], [], []], ocr: { erkannt: [0] } }); return (await WPPOcr.textschicht(id))?.seiten; }, ids.ohneSeiten); assert.deepEqual(schicht, [0], 'Textschicht eingefügt'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); } }
  });

  await t.test('K Geteilt, bevor die Seitenangaben da sind: kein Eintrag fehlt; ist die PDF nicht zu lesen, geht nichts hinaus; nachgetragen wird je Dokument nur einmal', async () => {
    const g = await geraet(), page = await g.starten(); try {
      // Kern und Hülle tragen nicht beide nach. Zuerst, solange nur dieses eine Dokument eine Lücke hat
      const bytes = await pdf(page), eins = await lesen(page, bytes, W + 'n eins'); await page.waitForFunction(() => !__wfpdf.eingang.PRUEF.laufend.size);
      await page.evaluate(async id => { const L = window.pdfjsLib; window.__lib = getDocument => { window.pdfjsLib = new Proxy(L, { get: (t, k) => (k === 'getDocument' && getDocument ? getDocument : t[k]) }); };
        const d = await WFP.DB.get('docs', id); delete d.pages; await WFP.DB.put('docs', d); window.__auf = 0; window.__lib((...a) => { window.__auf++; return { promise: new Promise(r => setTimeout(r, 500)).then(() => L.getDocument(...a).promise) }; }); /* langsam, damit ein Zweiter sicher dazwischenkäme */ await __wfpdf.ladeBibliothek(); }, eins);
      await warteBis(page, async id => (await WFP.DB.get('docs', id)).pages?.length === 3, eins); await page.waitForTimeout(800); assert.equal(await page.evaluate(() => window.__auf), 1, 'PDF nur einmal geöffnet'); await page.evaluate(() => { window.__auf = null; window.__lib(null); });
      const id = await lesen(page, bytes, W + 'n Formular');
      const feld = (page, i, wert) => page.evaluate(([id, i, wert]) => WPPDocAendern(id, d => { d.fields = [...d.fields, { id: 'f' + i, type: 'text', page: i, x: 10, y: 60, w: 40, h: 3, label: 'Feld ' + i, value: wert }]; }), [id, i, wert]); await feld(page, 0, 'Erika Musterfrau'); await feld(page, 2, 'Zweitname');
      await page.evaluate(() => { window.__raus = []; const neu = (k, value) => Object.defineProperty(navigator, k, { configurable: true, value }); neu('canShare', () => true); neu('share', async a => { for (const f of a.files) window.__raus.push([...new Uint8Array(await f.arrayBuffer())]); }); });
      // wie gleich nach dem Start: der Kern hat die Lücke im Speicher schon zu [] gemacht, die PDF aber noch nicht geöffnet
      const luecke = () => page.evaluate(async id => { const d = await WFP.DB.get('docs', id); delete d.pages; await WFP.DB.put('docs', d); __wfpdf.S.docs.find(x => x.id === id).pages = []; }, id);
      const teilen = async () => { const k = '#dokGitter .dok[data-id="' + id + '"]'; if (!(await page.isVisible(k + ' [data-teilen]'))) await page.click(k + ' > .wpp-dok-mehr'); await page.waitForSelector(k + ' [data-teilen]', { state: 'visible' }); await page.waitForTimeout(200); await luecke(); await page.click(k + ' [data-teilen]'); await page.click('#wppFormWahl [data-form="ausfuellbar"]'); };
      const werte = () => page.evaluate(async () => { const p = await PDFLib.PDFDocument.load(new Uint8Array(window.__raus.at(-1))); return p.getForm().getFields().map(f => f.getText?.() || '').sort(); });
      await teilen(); await page.waitForFunction(() => window.__raus.length === 1); assert.deepEqual(await werte(), ['Erika Musterfrau', 'Zweitname'], 'alle Einträge in der geteilten Datei'); assert.equal(await page.evaluate(id => WFP.DB.get('docs', id).then(d => d.pages?.length), id), 3, 'und gemerkt');
      // Langsames Lesen, und die Liste der Bibliothek wird inzwischen neu geladen: das alte Objekt ohne Seiten zählt nicht
      await page.evaluate(() => { const L = pdfjsLib; window.__lib((...a) => ({ promise: new Promise(r => { window.__weiter = r; }).then(() => L.getDocument(...a).promise) })); }); await teilen(); await page.waitForFunction(() => window.__weiter); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => window.__raus.length), 1, 'wartet auf die Seiten');
      await page.evaluate(() => { __wfpdf.S.docs = __wfpdf.S.docs.map(d => structuredClone(d)); window.__weiter(); window.__lib(null); }); await page.waitForFunction(() => window.__raus.length === 2); assert.deepEqual(await werte(), ['Erika Musterfrau', 'Zweitname'], 'auch nach langsamem Lesen');
      // Die PDF lässt sich nicht öffnen: ein Fehler, nie ein leeres Formular
      await page.evaluate(() => window.__lib(() => ({ promise: Promise.reject(new Error('gestellt')) }))); await teilen(); await page.waitForFunction(() => /ließen sich nicht lesen/.test(document.getElementById('toast').textContent)); assert.equal(await page.evaluate(() => window.__raus.length), 2, 'nichts geteilt');
      // Falsch gemerkte Seiten (zu wenige, zu viele): was in der Ausgabe fehlt, steht VOR dem Teilen da; Abbrechen teilt nichts
      const frage = page.locator('.wpp-ausgabe-hinweise'), falsch = n => page.evaluate(async ([id, n]) => { window.__lib(null); await WPPDocAendern(id, d => { const p = d.pages?.[0] || { w: 595, h: 842, t: [1, 0, 0, -1, 0, 842], rot: 0 }; d.pages = Array.from({ length: n }, () => ({ ...p })); }); }, [id, n]);
      const karte = async () => { const k = '#dokGitter .dok[data-id="' + id + '"]'; await page.waitForTimeout(300); if (!(await page.isVisible(k + ' [data-teilen]'))) await page.click(k + ' > .wpp-dok-mehr'); await page.click(k + ' [data-teilen]'); await page.click('#wppFormWahl [data-form="ausfuellbar"]'); };
      await falsch(1); await karte(); await frage.waitFor(); assert.match(await frage.innerText(), /1 Eintrag fehlt in der Ausgabe/); await frage.locator('[data-n]').click(); await page.waitForTimeout(300); assert.equal(await page.evaluate(() => window.__raus.length), 2, 'Abbrechen teilt nichts');
      await feld(page, 4, 'Verirrt'); await falsch(6); await karte(); await frage.waitFor(); assert.match(await frage.innerText(), /1 Eintrag fehlt in der Ausgabe/); await frage.locator('[data-ja]').click(); await page.waitForFunction(() => window.__raus.length === 3); assert.deepEqual(await werte(), ['Erika Musterfrau', 'Zweitname']);
      // Derselbe Hinweis im geöffneten Dokument, auch in den anderen Sprachen
      await page.evaluate(async id => { await __wfpdf.oeffneDok(id); }, id); await page.waitForFunction(id => __wfpdf.S.doc?.id === id && document.querySelector('.pm-lage'), id); await page.evaluate(() => void WPPDokument.weitergeben('teilen', { form: 'ausfuellbar' })); await frage.waitFor(); await frage.locator('[data-n]').click();
      for (const [sprache, satz] of [['en', /1 entry is missing/], ['ru', /Записей, которых нет в файле: 1/], ['ar', /مدخلات غير موجودة في الملف: 1/]]) { await page.evaluate(l => WFP.Sprache.setzen(l), sprache); await page.evaluate(() => void WPPDokument.weitergeben('teilen', { form: 'ausfuellbar' })); await frage.waitFor(); await page.waitForTimeout(150); const text = await frage.innerText(); assert.match(text, satz); assert.ok(!/Vor dem|Abbrechen|Trotzdem/.test(text), sprache + ': ' + text); await page.keyboard.press('Escape'); await frage.waitFor({ state: 'detached' }); }
      assert.equal(await page.evaluate(() => window.__raus.length), 3);
      assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });
});
