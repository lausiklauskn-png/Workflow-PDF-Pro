// Sicherung Fassung 4 (HS-WPP für Klaus, 21.12.2026): die Fassung vor der Textschicht („‹id›~vorOcr“, native-ocr.js) geht mit in die
// Sicherung, damit „Text durchsuchbar: nein“ nach dem Zurückholen weiter geht. Teil A rechnet ohne Browser (Format), Teil B fährt die App
// mit gestellter Brücke (wie test-sicherung.mjs B): erfundener Scan mit Textschicht → sichern → frische App → zurückholen → Fassung da.
// Gegenprobe: SICHERUNG_ALT=1 setzt window.__sicherungOhneVorOcr (Fassung vor der Textschicht wird nicht gesichert) → B rot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { createHash, randomUUID, webcrypto } from 'node:crypto';
import vm from 'node:vm';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

const WWW = process.env.WWW || '';   // Gegenprobe: anderes Bündel (gegenprobe-text-aendern.mjs)
const sha = b => createHash('sha256').update(b).digest('hex');
async function codec() {
  const ctx = { crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob, setTimeout, Blob, Uint8Array, ArrayBuffer, DataView }; ctx.globalThis = ctx;
  vm.runInNewContext(await readFile(join(WWW || root, 'native/native-sicherung.js'), 'utf8'), ctx); return Object.assign({ __welt: ctx }, ctx.WFPSicherung2);
}
function speicher(docs, dateien, vor = {}) {
  return { all: async s => s === 'folders' ? [] : docs.map(d => structuredClone(d)), getFile: async id => dateien[id] || null,
    get: async (s, id) => id.endsWith('~vorOcr') && vor[id.replace('~vorOcr', '')] ? { id, bytes: vor[id.replace('~vorOcr', '')] } : null };
}
async function sichern(S, db) { const teile = []; await S.verschliessen('geheim-123', db, async b => { teile.push(Uint8Array.from(b)); }); return Buffer.concat(teile); }
const lies = d => async (a, b) => new Uint8Array(d.subarray(a, b));

async function buehne(t) {
  const base = WWW || join(root, 'www');
  const server = createServer(async (req, res) => { try {
    const path = resolve(base, '.' + new URL(req.url, 'http://localhost').pathname); if (path !== base && !path.startsWith(base + '/')) throw Error();
    const file = path === base ? join(path, 'index.html') : path;
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream'); res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}); t.after(() => browser.close());
  const tickets = new Map(), gespeichert = [];
  async function files(m, a = {}) {
    if (m === 'begin') { const id = randomUUID(); tickets.set(id, { name: a.name, teile: [] }); return { id }; }
    if (m === 'append') { tickets.get(a.id).teile.push(Buffer.from(a.data, 'base64')); return {}; }
    if (m === 'finish') { const x = tickets.get(a.id); x.daten = Buffer.concat(x.teile); return {}; }
    if (m === 'save') { gespeichert.push(tickets.get(a.id)); return { saved: true }; }
    if (m === 'appInfo') return { version: '1.0.29' };
    return {};
  }
  async function seite() {
    const ctx = await browser.newContext();
    const page = await ctx.newPage({ viewport: { width: 1100, height: 900 } }); const fehler = []; page.on('pageerror', e => fehler.push(e.message));
    await page.exposeFunction('__files', files);
    await page.addInitScript(alt => { const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink', 'appInfo']) f[m] = a => __files(m, a);
      window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: f } }; if (alt) window.__sicherungOhneVorOcr = true; try { localStorage.setItem('wpp_ocr_v1', 'an'); } catch (_) {} }, !!process.env.SICHERUNG_ALT);
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WFPSicherung2 && window.WFPNativeSicherung && window.WPPOcr);
    return { page, fehler };
  }
  return { seite, gespeichert };
}

test('A · Format: Fassung 4 nur mit Fassung vor der Textschicht, sonst unverändert', async () => {
  const S = await codec();
  const pdf = new Uint8Array([37, 80, 68, 70, 1, 2, 3]), vor = new Uint8Array([37, 80, 68, 70, 9, 9]);
  const mit = await sichern(S, speicher([{ id: 'd1', name: 'Erfundener Scan', fields: [], wppOcr: { seiten: [0], vorOcr: true, nachSha: 'x' } }, { id: 'd2', name: 'Ohne', fields: [] }], { d1: pdf, d2: pdf }, { d1: vor }));
  assert.equal(mit.subarray(0, S.MAGIE4.length).toString(), S.MAGIE4, 'mit Fassung vor der Textschicht: Fassung 4');
  const zurueck = []; await S.oeffnen('geheim-123', lies(mit), mit.length, async x => zurueck.push(x), { beiAusgang: async () => {} });
  assert.deepEqual(zurueck.map(x => [x.doc.id, x.vorOcr ? [...x.vorOcr] : null, [...x.bytes]]), [['d1', [...vor], [...pdf]], ['d2', null, [...pdf]]], 'Fassung vor der Textschicht gehört zu ihrem Dokument, das PDF bleibt das PDF');
  const ohne = await sichern(S, speicher([{ id: 'd2', name: 'Ohne', fields: [] }], { d2: pdf }));
  assert.equal(ohne.subarray(0, S.MAGIE.length).toString(), S.MAGIE, 'ohne: Fassung 2 wie bisher (ältere Apps lesen sie)');
  assert.notEqual(S.MAGIE4, S.MAGIE3, 'ältere Apps (Fassung 2/3) erkennen Fassung 4 nicht und lehnen sie ab, statt das Stück als PDF zu lesen');
});

test('A2 · Format: Fassung 5 mit der Fassung vor der ersten Textänderung (Text ändern) – eigene Marke, 1.0.30 lehnt sie ab', async () => {
  const S = await codec(), pdf = new Uint8Array([37, 80, 68, 70, 1, 2, 3]), vor = new Uint8Array([37, 80, 68, 70, 7, 7, 7]), db = speicher([{ id: 'd1', name: 'Erfundener Brief', fields: [], pages: [{}], wppText: { am: 'x' } }], { d1: pdf });
  const get = db.get; db.get = async (s, id) => id === 'd1~vorText' ? { id, bytes: vor } : get(s, id);
  const mit = await sichern(S, db); assert.equal(mit.subarray(0, S.MAGIE5.length).toString(), S.MAGIE5); assert.equal(await S.istGestreamt(lies(mit)), true); assert.ok(new Set([S.MAGIE, S.MAGIE3, S.MAGIE4, S.MAGIE5]).size === 4);
  const zurueck = []; await S.oeffnen('geheim-123', lies(mit), mit.length, async x => zurueck.push(x), { beiAusgang: async () => {} });
  assert.deepEqual(zurueck.map(x => [x.doc.id, [...x.vorText], [...x.bytes]]), [['d1', [...vor], [...pdf]]], 'das geänderte PDF bleibt das PDF, das Original kommt daneben');
});

test('A3 · Format: ohne passendes Original geht auch der Vermerk „wppText“ nicht mit – fehlt es oder trägt es andere Seiten', async () => {
  const S = await codec(), pdf = new Uint8Array([37, 80, 68, 70, 1, 2, 3]), vor = new Uint8Array([37, 80, 68, 70, 7]), doc = { id: 'd1', name: 'Erfundener Brief', fields: [], pages: [{}], wppText: { am: 'x' } };
  const hin = async (welt, daten) => { const db = speicher([doc], { d1: pdf }); db.get = async (s, id) => id === 'd1~vorText' && daten ? { id, bytes: daten } : null; if (welt) S.__welt.WPPPdfRein = welt; else delete S.__welt.WPPPdfRein; const b = await sichern(S, db), z = []; await S.oeffnen('geheim-123', lies(b), b.length, async x => z.push(x), { beiAusgang: async () => {} }); return [!!z[0].doc.wppText, !!z[0].vorText]; };
  assert.deepEqual(await hin(null, null), [false, false], 'fehlt'); assert.deepEqual(await hin({ ausgabe: async (d, b) => ({ bytes: b, grund: '', bereinigt: false }), mehrSeiten: async () => false, vorOcrPasst: async () => false }, vor), [false, false], 'andere Seitenzahl'); assert.deepEqual(await hin({ ausgabe: async (d, b) => ({ bytes: b, grund: '', bereinigt: false }), mehrSeiten: async () => false, vorOcrPasst: async () => true }, vor), [true, true], 'passt: beides'); assert.ok(doc.wppText, 'das Dokument in der App bleibt unverändert');
});

test('C · App: Dokument mit „Text ändern“ sichern und zurückholen – mit Original geht „Original zurück“, ohne wird es nicht angeboten', { timeout: 300000 }, async t => {
  const { seite, gespeichert } = await buehne(t), eins = await seite(), tmp = await mkdtemp(join(tmpdir(), 'wfps-')); t.after(() => rm(tmp, { recursive: true, force: true }));
  const ids = await eins.page.evaluate(async () => { const aus = []; for (const n of ['Mit-Original', 'Ohne-Original']) { const d = await PDFLib.PDFDocument.create(), f = await d.embedFont('Helvetica'); d.addPage([595, 842]).drawText('Neuer erfundener Satz', { x: 60, y: 700, size: 12, font: f }); const [x] = await __wfpdf.importDateien([new File([await d.save()], n + '.pdf', { type: 'application/pdf' })], null, { still: true });
      const v = await PDFLib.PDFDocument.create(), g = await v.embedFont('Helvetica'); v.addPage([595, 842]).drawText('Alter erfundener Satz', { x: 60, y: 700, size: 12, font: g }); if (n[0] === 'M') await WFP.DB.put('files', { id: x.id + '~vorText', bytes: await v.save(), texte: null, seiten: 1 }); await WPPDocAendern(x.id, y => { y.wppText = { am: 'x' }; }); aus.push(x.id); } return aus; });
  await eins.page.evaluate(() => __wfpdf.dlg.sicherungDialog()); await eins.page.fill('#siPw1', 'geheim-123'); await eins.page.fill('#siPw2', 'geheim-123'); await eins.page.click('#siErstellen'); await eins.page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]', { timeout: 120000 }); const pfad = join(tmp, 'sicherung.wfps'); await writeFile(pfad, gespeichert[0].daten);
  const zwei = await seite(); await zwei.page.evaluate(() => __wfpdf.dlg.sicherungDialog()); await zwei.page.setInputFiles('#siDatei', pfad); await zwei.page.fill('#siPwZ', 'geheim-123'); await zwei.page.click('#siZurueck'); await zwei.page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]', { timeout: 120000 }); await zwei.page.waitForFunction(() => window.__wfpdf && __wfpdf.S.docs.length === 2 && window.WPPText && window.WPPDocAendern, null, { timeout: 30000 }); await zwei.page.keyboard.press('Escape');
  for (const [i, soll] of [[0, true], [1, false]]) { await zwei.page.evaluate(async id => { await __wfpdf.oeffneDok(id); WPPText.umschalten(); }, ids[i]); await zwei.page.waitForSelector('.wpp-ta-z', { timeout: 20000 }); await zwei.page.waitForTimeout(300);
    assert.deepEqual(await zwei.page.evaluate(async id => [!!(await WFP.DB.get('docs', id)).wppText, !!document.querySelector('#wppTextLeiste [data-ta="original"]')], ids[i]), [soll, soll], soll ? 'mit Original' : 'ohne Original'); }
  await zwei.page.evaluate(async id => { await __wfpdf.oeffneDok(id); WPPText.umschalten(); }, ids[0]); await zwei.page.waitForSelector('#wppTextLeiste [data-ta="original"]'); await zwei.page.click('#wppTextLeiste [data-ta="original"]'); await zwei.page.click('dialog [data-ja]'); await zwei.page.waitForFunction(() => /Original ist wieder da/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
  assert.match(await zwei.page.evaluate(async id => { const p = await pdfjsLib.getDocument({ data: new Uint8Array(await WFP.DB.getFile(id)).slice() }).promise; return (await (await p.getPage(1)).getTextContent()).items.map(x => x.str).join(' '); }, ids[0]), /Alter erfundener Satz/); assert.deepEqual(eins.fehler.concat(zwei.fehler), []);
});

test('B · App: erfundener Scan mit Textschicht sichern, in frischer App zurückholen – „ohne Textschicht“ geht weiter', { timeout: 300000 }, async t => {
  const { seite, gespeichert } = await buehne(t);
  const { page, fehler } = await seite();
  // erfundener Scan → die Texterkennung schreibt die Textschicht und hebt die Fassung davor auf
  const id = await page.evaluate(async () => {
    const { PDFDocument } = PDFLib, pdf = await PDFDocument.create(), c = document.createElement('canvas'); c.width = 1240; c.height = 1754;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000'; x.font = '34px serif';
    for (let i = 0; i < 8; i++) x.fillText('Erfundene Zeile ' + (i + 1) + ' Grundsteuer Musterstadt', 100, 160 + i * 100);
    const jpg = await new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/jpeg', 0.9)), im = await pdf.embedJpg(jpg), p = pdf.addPage([595, 842]); p.drawImage(im, { x: 0, y: 0, width: 595, height: 842 });
    const [d] = await window.__wfpdf.importDateien([new File([await pdf.save()], 'Erfundener-Scan-Sicherung.pdf', { type: 'application/pdf' })], null, { still: true });
    await window.__wfpdf.oeffneDok(d.id); return d.id;
  });
  await page.waitForFunction(id => window.WPPOcr.stand.schichten.some(s => s.id === id), id, { timeout: 180000 });
  const vorSha = await page.evaluate(async id => { const r = await WFP.DB.get('files', id + '~vorOcr'); const h = await crypto.subtle.digest('SHA-256', r.bytes); return [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''); }, id);
  await page.evaluate(() => __wfpdf.dlg.sicherungDialog());
  await page.fill('#siPw1', 'geheim-123'); await page.fill('#siPw2', 'geheim-123'); await page.click('#siErstellen');
  await page.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"],[data-wfp-sicherung-lauf] [data-pro-fortschritt="fehler"]', { timeout: 120000 });
  assert.match(await page.textContent('[data-wfp-sicherung-lauf]'), /Gesichert: 1 Dokument/);
  const s = gespeichert[0]; assert.ok(s && s.daten, 'Sicherung gespeichert');
  assert.equal(s.daten.subarray(0, 18).toString(), 'WFPDF-SICHERUNG-4\n', 'Sicherung Fassung 4 (mit Fassung vor der Textschicht)');
  const tmp = await mkdtemp(join(tmpdir(), 'wfps-')); t.after(() => rm(tmp, { recursive: true, force: true })); const pfad = join(tmp, s.name); await writeFile(pfad, s.daten);
  // frische App: zurückholen
  const { page: p2, fehler: f2 } = await seite();
  assert.equal(await p2.evaluate(() => __wfpdf.S.docs.length), 0);
  await p2.evaluate(() => __wfpdf.dlg.sicherungDialog());
  await p2.setInputFiles('#siDatei', pfad); await p2.fill('#siPwZ', 'geheim-123'); await p2.click('#siZurueck');
  await p2.waitForSelector('[data-wfp-sicherung-lauf] [data-pro-fortschritt="fertig"]', { timeout: 120000 });
  await p2.waitForFunction(() => window.__wfpdf && __wfpdf.S.docs.length === 1 && window.WPPOcr, null, { timeout: 30000 });
  const nach = await p2.evaluate(async id => {
    const r = await WFP.DB.get('files', id + '~vorOcr'); if (!r) return { da: false };
    const h = await crypto.subtle.digest('SHA-256', r.bytes), d = await WFP.DB.get('docs', id), b = await WFP.DB.getFile(id);
    const o = await window.WPPOcr.ohneTextschicht(d, b instanceof Uint8Array ? b : new Uint8Array(await new Blob([b]).arrayBuffer()));
    return { da: true, sha: [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join(''), ohne: !!o.bytes, grund: o.grund || '' };
  }, id);
  assert.ok(nach.da, 'zurückgeholt: Fassung vor der Textschicht da');
  assert.equal(nach.sha, vorSha, 'Byte für Byte gleich');
  assert.ok(nach.ohne, '„Text durchsuchbar: nein“ geht nach dem Zurückholen weiter (' + nach.grund + ')');
  assert.deepEqual(fehler, []); assert.deepEqual(f2, []);
  void sha;
});
