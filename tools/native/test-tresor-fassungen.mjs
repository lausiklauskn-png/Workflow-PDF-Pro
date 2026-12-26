// Fassungswechsel mit dem ECHTEN Bündel 1.0.32 (1.0.33 „Tresor schneller“, HS-WPP 22.12.2026): alter Tresor → neue Fassung, und zurück auf 1.0.32,
// während etwas wartet. Das alte Bündel wird aus dem festen Commit ALT gebaut (git archive; fehlt er, z. B. in der CI, wird genau er geholt).
// Eigener Browser mit bleibendem Profil, hart beendet; gestellte Ablage (ablage-stellen.mjs). Nur erfundene Inhalte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { access, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { root } from './prepare-web.mjs';
import { ortStellen } from './ablage-stellen.mjs';

const { chromium } = createRequire(join(root, 'package.json'))('playwright-core');
const ALT = '73da90e7954b55c24090600debb570372a778862', TEIL = process.env.TEIL || '';
const git = (...a) => execFileSync('git', ['-C', root, ...a], { maxBuffer: 2 ** 31 - 1, stdio: ['ignore', 'pipe', 'pipe'] });
async function altesBuendel() {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-1032-'));
  try { git('cat-file', '-e', ALT + '^{commit}'); } catch { git('fetch', '--quiet', '--depth', '1', 'origin', ALT); }
  await writeFile(join(ziel, 'alt.tar'), git('archive', ALT, 'native', 'upstream', 'tools', 'windows', 'docs/portierung', 'package.json'));
  execFileSync('tar', ['-xf', 'alt.tar'], { cwd: ziel }); await rm(join(ziel, 'alt.tar')); await symlink(join(root, 'node_modules'), join(ziel, 'node_modules'));
  assert.equal(JSON.parse(await readFile(join(ziel, 'package.json'), 'utf8')).version, '1.0.32'); execFileSync(process.execPath, ['tools/native/prepare-web.mjs'], { cwd: ziel, stdio: 'pipe' }); await access(join(ziel, 'www/index.html')); return ziel;
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json' };

test('Fassungswechsel 1.0.32 und neu', async t => {
  const alt = await altesBuendel(), ordnerVon = { alt: join(alt, 'www'), neu: resolve(process.env.WWW || join(root, 'www')) }; let jetzt = ordnerVon.alt;
  const server = createServer(async (req, res) => { try { let f = resolve(jetzt, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (f !== jetzt && !f.startsWith(jetzt + '/')) throw 0; if (f === jetzt) f = join(f, 'index.html'); const b = await readFile(f); res.setHeader('Content-Type', MIME[extname(f)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store'); res.end(b); } catch { res.statusCode = 404; res.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}/`;
  t.after(async () => { server.closeAllConnections(); server.close(); await rm(alt, { recursive: true, force: true }); });
  async function geraet() {
    const ordner = await mkdtemp(join(tmpdir(), 'wpp-fassung-')), fehler = []; let ctx = null, page = null;
    const starten = async fassung => {
      jetzt = ordnerVon[fassung]; ctx = await chromium.launchPersistentContext(ordner, { ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), headless: true, serviceWorkers: 'block', viewport: { width: 1000, height: 800 }, locale: 'de-DE' });
      page = await ctx.newPage(); page.setDefaultTimeout(30000); page.on('pageerror', e => fehler.push(fassung + ': ' + e.message)); await page.addInitScript(ortStellen, 'tresor'); await page.addInitScript(() => localStorage.setItem('wpp_ocr_v1', 'aus'));
      await page.goto(url); await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked, null, { timeout: 60000 });
      assert.equal(await page.evaluate(() => !!window.WFPVaultZwischen), fassung === 'neu', 'wirklich die andere Fassung'); return page;
    };
    const toeten = async () => { const z = execFileSync('ps', ['-eo', 'pid,args'], { encoding: 'utf8' }).split('\n').filter(x => x.includes('--user-data-dir=' + ordner)); process.kill(Number((z.find(x => !x.includes('--type=')) || z[0]).trim().split(/\s+/)[0]), 'SIGKILL'); await ctx.close().catch(() => {}); await new Promise(r => setTimeout(r, 300)); };
    return { starten, toeten, fehler, ende: async () => { await ctx?.close().catch(() => {}); await rm(ordner, { recursive: true, force: true }); } };
  }
  const einlesen = page => page.evaluate(async () => { const p = await PDFLib.PDFDocument.create(), f = await p.embedFont('Helvetica'); for (let i = 0; i < 2; i++) p.addPage([595, 842]).drawText('Erfundene Seite ' + (i + 1), { x: 50, y: 780, size: 14, font: f });
    const n = p.getForm().createTextField('Name'); n.setText('Mustermann'); n.addToPage(p.getPage(0), { x: 50, y: 600 }); const [d] = await window.__wfpdf.importDateien([new File([await p.save()], 'Musterbrief.pdf', { type: 'application/pdf' })], null, { still: true }); return d.id; });
  const oeffnen = async (page, id) => { await page.evaluate(id => (window.__wfpdf.S.doc?.id === id ? null : window.__wfpdf.oeffneDok(id)), id); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('.pm-lage') && !window.__wfpdf.eingang.PRUEF.laufend.size, id); };
  const marke = (y, farbe) => [0, [{ x: 10, y, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', farbe];
  const strich = async (page, id, y, farbe) => { await oeffnen(page, id); await page.evaluate(a => window.WPPDokument.marker.markieren(...a), marke(y, farbe)); };
  // Ein Strich, der nie fertig gerechnet wird: angenommen, aber nur im Notstand
  const haengen = async (page, id, y, farbe) => { await oeffnen(page, id); await page.evaluate(a => { window.PDFLib.PDFDocument.load = () => new Promise(() => {}); void window.WPPDokument.marker.markieren(...a); }, marke(y, farbe)); await bis(async () => (await schritte(page)).length === 1, 'Strich im Notstand'); };
  const flush = page => page.evaluate(() => window.WFPNativeVault.withStorage(s => s.flush()));
  const stand = page => page.evaluate(async () => { const aus = {}; for (const d of await window.WFP.DB.all('docs')) aus[d.name] = [(await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(d.id), d.pages)).map(m => m.farbe).sort().join('+'), (d.fields || []).map(f => f.value).join(), JSON.stringify((await window.WFP.DB.get('texte', d.id))?.seiten || '').includes('Erfundene')]; return aus; });
  const lies = (page, name, fach) => page.evaluate(([name, fach]) => new Promise(ja => { const o = indexedDB.open(name); let neu = false; o.onupgradeneeded = () => { neu = true; }; o.onsuccess = () => { const db = o.result; if (neu || !db.objectStoreNames.contains(fach)) { db.close(); if (neu) indexedDB.deleteDatabase(name); ja([]); return; } const r = db.transaction(fach).objectStore(fach).getAll(); r.onsuccess = () => { db.close(); ja(r.result.map(x => ({ offen: JSON.stringify(x), geheim: !!x.geheim, id: x.id || x.k }))); }; }; }), [name, fach]);
  const wartet = page => lies(page, 'WPPTresorZwischen1', 'dateien'), schritte = page => lies(page, 'WPPStricheNotstand1', 'schritte');
  const bis = async (fn, was) => { for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail(was); };
  const teil = (name, fn) => t.test(name, { skip: !!TEIL && !TEIL.includes(name[0]) }, async () => { const g = await geraet(); try { await fn(g); } finally { await g.ende(); } });

  await teil('A Alter Tresor aus 1.0.32: alles da; auch ein dort mitten im Schreiben abgebrochener Strich und ein nur vorgemerkter kommen an', async g => {
    let page = await g.starten('alt'); const id = await einlesen(page); await strich(page, id, 10, 'Gelb'); await strich(page, id, 20, 'Blau'); await flush(page);
    await page.evaluate(() => { window.__ablage = { halt: 'finish:files', ruf: [] }; }); await oeffnen(page, id); void page.evaluate(a => { void window.WPPDokument.marker.markieren(...a); }, marke(30, 'Rosa')).catch(() => {}); await page.waitForFunction(() => window.__ablage.steht);
    await g.toeten(); page = await g.starten('neu'); await bis(async () => (await stand(page)).Musterbrief[0] === 'Blau+Gelb+Rosa', 'abgebrochener Strich aus 1.0.32'); await bis(async () => !(await schritte(page)).length, 'sein Vormerken ist erledigt'); assert.deepEqual(await stand(page), { Musterbrief: ['Blau+Gelb+Rosa', 'Mustermann', true] }); await flush(page);
    await g.toeten(); page = await g.starten('alt'); assert.deepEqual(await stand(page), { Musterbrief: ['Blau+Gelb+Rosa', 'Mustermann', true] }, '1.0.32 liest, was die neue Fassung geschrieben hat'); await haengen(page, id, 40, 'Orange'); assert.equal((await schritte(page))[0].geheim, false, '1.0.32 merkt unversiegelt vor');
    await g.toeten(); page = await g.starten('neu'); await bis(async () => (await stand(page)).Musterbrief[0] === 'Blau+Gelb+Orange+Rosa', 'vorgemerkter Strich aus 1.0.32'); await bis(async () => !(await schritte(page)).length, 'Notstand leer'); assert.deepEqual(g.fehler, []);
  });

  await teil('B Zurück auf 1.0.32, während eine Datei wartet: 1.0.32 geht auf und arbeitet weiter; danach liegt der wartende Stand als Kopie daneben', async g => {
    let page = await g.starten('alt'); const id = await einlesen(page); await strich(page, id, 10, 'Gelb'); await flush(page); await g.toeten();
    page = await g.starten('neu'); await strich(page, id, 20, 'Rosa'); assert.equal((await wartet(page)).length, 1); await g.toeten();
    page = await g.starten('alt'); assert.deepEqual(await stand(page), { Musterbrief: ['Gelb', 'Mustermann', true] }); assert.equal((await wartet(page)).length, 1, '1.0.32 rührt den Zwischenplatz nicht an'); await strich(page, id, 30, 'Orange'); await flush(page); await g.toeten();
    page = await g.starten('neu'); assert.deepEqual(await stand(page), { Musterbrief: ['Gelb+Orange', 'Mustermann', true], 'Musterbrief (nicht gesicherter Stand)': ['Gelb+Rosa', 'Mustermann', true] }); await bis(async () => !(await wartet(page)).length, 'Zwischenplatz leer'); assert.deepEqual(g.fehler, []);
  });

  await teil('C Zurück auf 1.0.32 ohne Änderung dort: der wartende Stand wird danach einfach eingespielt, keine Kopie', async g => {
    let page = await g.starten('neu'); const id = await einlesen(page); await strich(page, id, 10, 'Gelb'); await flush(page); await strich(page, id, 20, 'Rosa'); assert.equal((await wartet(page)).length, 1); await g.toeten();
    page = await g.starten('alt'); assert.deepEqual(await stand(page), { Musterbrief: ['Gelb', 'Mustermann', true] }); await g.toeten();
    page = await g.starten('neu'); assert.deepEqual(await stand(page), { Musterbrief: ['Gelb+Rosa', 'Mustermann', true] }); assert.deepEqual(g.fehler, []);
  });

  await teil('D Zurück auf 1.0.32 mit einem versiegelten, nur vorgemerkten Strich: 1.0.32 geht auf und markiert weiter; die neue Fassung trägt ihn danach nach', async g => {
    let page = await g.starten('neu'); const id = await einlesen(page); await strich(page, id, 10, 'Gelb'); await flush(page); await haengen(page, id, 20, 'Rosa'); assert.equal((await schritte(page))[0].geheim, true); await g.toeten();
    page = await g.starten('alt'); await page.waitForTimeout(3000); assert.deepEqual(await stand(page), { Musterbrief: ['Gelb', 'Mustermann', true] }); await strich(page, id, 30, 'Orange'); await flush(page); assert.ok((await stand(page)).Musterbrief[0].includes('Orange')); assert.equal((await schritte(page)).filter(x => x.geheim).length, 1, 'bleibt liegen'); await g.toeten();
    page = await g.starten('neu'); await bis(async () => (await stand(page)).Musterbrief[0] === 'Gelb+Orange+Rosa', 'versiegelter Strich nachgetragen'); assert.deepEqual(g.fehler, []);
  });

  await teil('E Zurück auf 1.0.32 mit versiegelten Angaben und einem offenen Stapel: 1.0.32 geht auf, die Bibliothek ist da; danach sind Angabe und Stapel wieder da', async g => {
    let page = await g.starten('neu'); const id = await einlesen(page); await flush(page);
    const st = await page.evaluate(async () => { const p = await PDFLib.PDFDocument.create(), f = await p.embedFont('Helvetica'); for (let i = 0; i < 3; i++) ['Erfundener Absender Musterstadt Seite ' + i, 'Sehr geehrte Damen und Herren, ein Text zur Probe'].forEach((z, k, l) => { if (!k) l.s = p.addPage([595, 842]); l.s.drawText(z, { x: 50, y: 780 - k * 30, size: 12, font: f }); });
      const [x] = await window.WPPStapel.einreihen([{ name: 'Probe.pdf', bytes: await p.save() }]); await window.WPPStapel.lauf(); return x; });
    await page.evaluate(id => window.WPPDocAendern(id, d => { d.name = 'Umbenannt'; d.updatedAt = new Date().toISOString(); }), id); assert.equal((await lies(page, 'WPPTresorNotstand1v', 'docs')).length, 1, 'wartet versiegelt'); await g.toeten();
    page = await g.starten('alt'); assert.deepEqual(Object.keys(await stand(page)), ['Musterbrief'], '1.0.32 geht auf'); await page.waitForTimeout(1500); await g.toeten(); g.fehler.length = 0;   // 1.0.32 kennt versiegelte Stapel nicht und kann sie nicht anzeigen
    page = await g.starten('neu'); assert.deepEqual(Object.keys(await stand(page)), ['Umbenannt']); await bis(async () => page.evaluate(async st => (await window.WPPStapel.auftraege().catch(() => [])).some(a => a.id === st && a.stand === 'bereit' && a.name === 'Probe.pdf' && a.briefe.length > 0), st), 'Stapel wieder da'); assert.deepEqual(g.fehler, []);
  });
});
