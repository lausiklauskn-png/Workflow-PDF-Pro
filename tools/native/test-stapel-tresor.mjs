// „Stapel prüfen“ und Notstände mit Tresor (1.0.37, HS-WPP 26.12.2026): im Speicher der App liegt nichts Lesbares mehr, und ein verlorener Schlüssel kostet
// nie die einzige Kopie. Gelesen werden die Datenbanken selbst, nicht, was die App davon erzählt. Abbruch = der Browser wird wirklich beendet (SIGKILL).
// A Lesbares: Stapel, Notstand der Angaben, Schnappschuss des Kerns – offen, im Hintergrund, gesperrt · B Sperren während des Lesens, Fortsetzen an derselben Seite
// C Alte lesbare Stapel: umgestellt; Abbruch mittendrin verliert nichts · D Wo das Original liegt: Bibliothek oder Kopie im Tresor; danach wieder weg
// E Schlüssel verloren: Original neu gelesen, ohne Original gemeldet · F Schlüssel bleibt, solange ein Stapel offen ist · G Umzug gesperrt · H Speichern scheitert vor dem Sperren
// I Angaben: Absturz, alter lesbarer Eintrag, verlorener Schlüssel · J 100 Seiten: Zeit und Arbeitsspeicher mit und ohne Tresor
// K Umstellen scheitert, „Fortsetzen“, Neustart: nichts bleibt still lesbar · L Ein Stück der Datei fehlt: aus dem Tresor geheilt, die anderen laufen weiter
// M Schlüsselspeicher antwortet nur gerade nicht: nichts gilt als verloren, nichts Wartendes wird überschrieben, der Dialog bleibt bedienbar, kein Umzug
// Nur erfundene Inhalte. TEIL=AB fährt nur diese Fälle, WWW=<Ordner> prüft ein anderes Bündel (gegenprobe-stapel-tresor.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';
import { umgebung } from './bibliothek-umgebung.mjs';
import { ortStellen } from './ablage-stellen.mjs';
import { warteBis } from './warten.mjs';
const TEIL = process.env.TEIL || '', W = 'Zwetschge';   // steht in jedem Dateinamen, jeder Seite und jedem Feldwert

test('Stapel und Notstände mit Tresor', async t => {
  const u = await umgebung(t), sub = t.test.bind(t); t = { after: t.after.bind(t), test: (name, fn) => sub(name, { skip: !!TEIL && !TEIL.includes(name[0]) }, fn) };
  async function geraet() {
    const ordner = await mkdtemp(join(tmpdir(), 'wpp-stapel-')), fehler = []; let ctx = null, page = null;
    const starten = async ({ vorher = null, arg = null, tresor = true, vorLaden = null, warten = true } = {}) => {
      ctx = await chromium.launchPersistentContext(ordner, { ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), headless: true, args: ['--site-per-process'] /* J: der Rahmen der gestellten Hülle läuft in einem eigenen Prozess, auch in der kleinen Chromium-Fassung der CI */, viewport: { width: 1000, height: 800 }, locale: 'de-DE' });
      page = await ctx.newPage(); page.on('pageerror', e => fehler.push(e.message)); page.on('dialog', d => d.accept()); page.setDefaultTimeout(20000);
      if (tresor) await page.addInitScript(ortStellen, 'tresor'); await page.addInitScript(() => localStorage.setItem('wpp_ocr_v1', 'aus')); if (vorher) await page.addInitScript(vorher, arg); if (vorLaden) await vorLaden(page);
      await page.goto(u.url); if (!warten) return page; await page.waitForFunction(tresor => window.__wfpdf && window.PDFLib && window.WPPStapel && (!tresor || window.WFPNativeVault?.aktiv() && !WFPNativeVault.gate.blocked), tresor, { timeout: 60000 }); return page;
    };
    const toeten = async () => { const z = execFileSync('ps', ['-eo', 'pid,args'], { encoding: 'utf8' }).split('\n').filter(x => x.includes('--user-data-dir=' + ordner)), pid = Number((z.find(x => !x.includes('--type=')) || z[0]).trim().split(/\s+/)[0]); process.kill(pid, 'SIGKILL'); await ctx.close().catch(() => {}); await new Promise(r => setTimeout(r, 300)); };
    /* MB der Ansicht (der größte Prozess dieser Art); alle: aller Prozesse. Über den Prozessbaum, nicht über die Kommandozeile: manche Chromium-Fassung nennt den
       Ordner nur beim ersten Prozess (CI 26.12.2026: gemessen wurden 0 MB, und die Probe blieb grün) */
    const rss = alle => { const l = execFileSync('ps', ['-eo', 'pid,ppid,rss,args'], { encoding: 'utf8' }).split('\n').slice(1).map(z => z.trim().split(/\s+/)).map(([pid, ppid, kb, ...a]) => ({ pid, ppid, kb: +kb, a: a.join(' ') })), da = new Set(l.filter(x => x.a.includes('--user-data-dir=' + ordner)).map(x => x.pid));
      for (let n = -1; n !== da.size;) { n = da.size; for (const x of l) if (da.has(x.ppid)) da.add(x.pid); } const m = l.filter(x => da.has(x.pid) && (alle || x.a.includes('--type=renderer'))).map(x => x.kb / 1024); return alle ? m.reduce((a, b) => a + b, 0) : Math.max(0, ...m); };
    return { starten, toeten, rss, fehler, zu: () => ctx.close(), ende: async () => { await ctx?.close().catch(() => {}); await rm(ordner, { recursive: true, force: true }); } };
  }
  /* Ein digitales PDF: jede Seite trägt so viel Text, dass sie ohne Texterkennung gelesen wird */
  const pdf = (page, seiten) => page.evaluate(async ([n, W]) => { const { PDFDocument, StandardFonts } = PDFLib, p = await PDFDocument.create(), f = await p.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < n; i++) { const s = p.addPage([595, 842]); [`${W}n-Versand Musterstadt, Seite ${i + 1}`, 'Sehr geehrte Damen und Herren,', 'dies ist ein frei erfundener Text zur Probe.'].forEach((z, k) => s.drawText(z, { x: 50, y: 780 - k * 30, size: 13, font: f })); }
    return Array.from(await p.save({ useObjectStreams: false })); }, [seiten, W]);
  const einreihen = (page, bytes, docId = null) => page.evaluate(async ([b, docId, W]) => (await WPPStapel.einreihen([{ name: W + 'n Scan.pdf', bytes: new Uint8Array(b), docId }]))[0], [bytes, docId, W]);
  const inBibliothek = (page, bytes) => page.evaluate(async ([b, W]) => (await __wfpdf.importDateien([new File([new Uint8Array(b)], W + 'nbrief.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id, [bytes, W]);
  const bereit = (page, id, stand = 'bereit') => warteBis(page, async ([id, stand]) => !WPPStapel.laeuft() && (await WPPStapel.roh()).some(a => a.id === id && a.stand === stand), [id, stand]);
  /* Alles in den genannten Datenbanken, das den Text oder eine PDF lesbar trägt */
  const lesbar = (page, namen = ['WPPStapel1', 'WPPStapelStuecke1', 'WPPTresorNotstand1', 'WPPTresorNotstand1v', 'WPPTresorZwischen1', 'WPPStricheNotstand1']) => page.evaluate(async ([namen, W]) => { const aus = [], da = (await indexedDB.databases()).map(d => d.name);
    const text = v => JSON.stringify(v, (k, x) => x instanceof ArrayBuffer ? new TextDecoder('latin1').decode(x) : ArrayBuffer.isView(x) ? new TextDecoder('latin1').decode(x) : x);
    for (const n of namen.filter(x => da.includes(x))) await new Promise(ja => { const o = indexedDB.open(n); o.onsuccess = async () => { const db = o.result; for (const s of db.objectStoreNames) await new Promise(j => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => { for (const x of r.result) { const z = text(x); if (z.includes(W) || z.includes('%PDF')) aus.push(n + '/' + s); } j(); }; }); db.close(); ja(); }; });
    for (let i = 0; i < localStorage.length; i++) if (localStorage.getItem(localStorage.key(i)).includes(W)) aus.push('localStorage ' + localStorage.key(i)); return aus; }, [namen, W]);
  const rohSchreiben = (page, name, plan) => page.evaluate(([name, plan]) => new Promise((ja, nein) => { const o = indexedDB.open(name); o.onsuccess = () => { const d = o.result, t = d.transaction([...d.objectStoreNames], 'readwrite'); for (const [fach, l] of Object.entries(plan)) for (const x of l) t.objectStore(fach).put(x.bytes ? { ...x, bytes: new Uint8Array(x.bytes) } : x); t.oncomplete = () => { d.close(); ja(); }; t.onabort = () => nein(t.error); }; }), [name, plan]);
  const zahl = (page, fach) => page.evaluate(fach => new Promise(ja => { const o = indexedDB.open('WPPStapel1'); o.onsuccess = () => { const r = o.result.transaction(fach).objectStore(fach).getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.map(x => ({ id: x.id, zu: !!x.geheim, offen: !!(x.bytes || x.seite || x.name) }))); }; }; }), fach);
  /* Stücke der versiegelten Dateien: Schlüssel <Stapel>:<Schreiben>:<Nummer> */
  const stuecke = page => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStapelStuecke1'); o.onsuccess = () => { const db = o.result; if (!db.objectStoreNames.contains('stuecke')) { db.close(); return ja([]); } const r = db.transaction('stuecke').objectStore('stuecke').getAllKeys(); r.onsuccess = () => { db.close(); ja(r.result); }; }; }));
  const ohneStuecke = page => warteBis(page, () => new Promise(ja => { const o = indexedDB.open('WPPStapelStuecke1'); o.onsuccess = () => { const r = o.result.transaction('stuecke').objectStore('stuecke').count(); r.onsuccess = () => { o.result.close(); ja(!r.result); }; }; }));
  const imTresor = page => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const r = o.result.transaction('k').objectStore('k').getAllKeys(); r.onsuccess = () => { o.result.close(); ja(r.result.filter(k => /^(files|settings)\|/.test(k) && !/^settings\|(?!stapel~)/.test(k)).map(k => k.replace(/^\w+\|/, ''))); }; }; }));
  const schluessel = (page, wert) => page.evaluate(wert => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const db = o.result, s = db.transaction('k', wert ? 'readwrite' : 'readonly').objectStore('k'); const r = wert ? s.put(wert, '!zwischen') : s.get('!zwischen'); r.onsuccess = () => { db.close(); ja(!!r.result); }; }; }), wert || null);
  const sicht = (page, v) => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
  const sperren = async page => { await page.evaluate(() => void WFPNativeVault.manage()); await page.click('[data-vault=lock]'); await page.waitForSelector('[data-vault=unlock]', { timeout: 25000 }); };
  const entsperren = async page => { await page.click('[data-vault=unlock]'); await page.waitForFunction(() => !WFPNativeVault.gate.blocked && !document.querySelector('.native-vault-dialog')); };
  const oeffnen = async (page, id) => { await page.evaluate(id => __wfpdf.oeffneDok(id), id); await page.waitForFunction(id => __wfpdf.S.doc?.id === id, id); };
  const tippen = (page, text) => page.evaluate(text => { const d = __wfpdf.S.doc; d.name = text; d.updatedAt = new Date().toISOString(); return window.WFP.DB.put('docs', d); }, text);

  await t.test('A Offen, im Hintergrund, gesperrt: Stapel, Notstand und Schnappschuss tragen nichts Lesbares; nach dem Entsperren ist alles da', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await inBibliothek(page, await pdf(page, 2)), st = await einreihen(page, await pdf(page, 3)); await bereit(page, st); await oeffnen(page, id); await tippen(page, W + 'nmus');
      assert.deepEqual(await lesbar(page), [], 'offen'); assert.ok((await zahl(page, 'seiten')).length === 3 && (await zahl(page, 'dateien')).every(x => x.zu), 'Seiten und Datei liegen versiegelt da');
      assert.match(await page.evaluate(() => WFPNativeVault.klartext()), /Nicht verschlüsselt ist der Suchindex.*Ein Stapel, den du noch nicht abgelegt oder verworfen hast, liegt dort verschlüsselt/, 'der ⓘ-Satz sagt, was gilt');
      assert.deepEqual(await page.evaluate(() => Promise.all(['WPPTresorNotstand1', 'WPPTresorNotstand1v'].map(n => new Promise(ja => { const o = indexedDB.open(n); o.onsuccess = () => { if (!o.result.objectStoreNames.contains('docs')) { ja(-1); return; } const r = o.result.transaction('docs').objectStore('docs').count(); r.onsuccess = () => { o.result.close(); ja(r.result); }; }; })))), [0, 1], 'Versiegeltes in eigener Datenbank: eine ältere Fassung bliebe sonst beim Öffnen stehen');
      const kopf = (await page.evaluate(() => WPPStapel.roh()))[0]; assert.deepEqual(Object.keys(kopf).filter(k => ['name', 'briefe', 'analyse', 'wahl', 'fehler'].includes(k)), [], 'offen sind nur Zustand und Zahlen');
      await sicht(page, 'hidden'); assert.deepEqual(await lesbar(page), [], 'gleich nach dem Hintergrund'); await page.waitForTimeout(1500); await sicht(page, 'visible');
      await sperren(page); assert.deepEqual(await lesbar(page), [], 'gesperrt'); await sicht(page, 'hidden'); await page.waitForTimeout(1500); assert.deepEqual(await lesbar(page), [], 'gesperrt und im Hintergrund'); await sicht(page, 'visible');
      assert.ok(await page.evaluate(() => WPPStapel.auftraege().then(() => false, e => e.zu)), 'gesperrt gibt es nichts zu lesen');
      await entsperren(page); const a = await warteBis(page, async () => (await WPPStapel.auftraege().catch(() => []))[0]); assert.equal(a.name, W + 'n Scan.pdf'); assert.ok(a.briefe.length >= 1); assert.equal((await page.evaluate(id => WPPStapel.seiten(id), st)).length, 3);
      await page.waitForSelector('#wppStapelLeiste [data-stapel-bereit]', { state: 'attached' }); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('B Sperren während des Lesens: angehalten, nichts Lesbares; Fortsetzen liest an derselben Seite weiter, keine Seite doppelt', async () => {
    const g = await geraet(), page = await g.starten(); try {
      // Bildseiten ohne Text: gelesen wird über die (gestellte, langsame) Texterkennung; sie zählt mit und schreibt die Nummer des Aufrufs in den Text
      const b = await page.evaluate(async () => { const { PDFDocument, rgb } = PDFLib, p = await PDFDocument.create(); for (let i = 0; i < 8; i++) p.addPage([595, 842]).drawRectangle({ x: 60, y: 300, width: 400, height: 300, color: rgb(0, 0, 0) }); return Array.from(await p.save()); });
      await page.evaluate(W => { window.__gelesen = 0; window.__wppStapelOcr = async () => { const n = ++window.__gelesen; await new Promise(r => setTimeout(r, 300)); return [{ text: W + ' Aufruf ' + n, y: 10, x: 10, w: 50, h: 2 }]; }; }, W);
      const st = await einreihen(page, b); await page.waitForFunction(() => window.__gelesen >= 4); await sperren(page);
      const fertig = (await zahl(page, 'seiten')).length; assert.ok(fertig >= 3 && fertig < 8, 'mittendrin gesperrt: ' + fertig); assert.deepEqual(await lesbar(page), []);
      assert.equal((await page.evaluate(() => WPPStapel.roh()))[0].stand, 'angehalten'); assert.equal(await page.evaluate(() => WPPStapel.laeuft()), false);
      await page.evaluate(() => { window.__gelesen = 100; }); await entsperren(page); await page.click('#wppStapelLeiste [data-stapel-fortsetzen]'); await bereit(page, st);
      const text = (await page.evaluate(id => WPPStapel.seiten(id), st)).map(s => +s.zeilen[0].text.split(' ').pop());
      assert.deepEqual(text, Array.from({ length: 8 }, (_, i) => (i < fertig ? i + 1 : 101 + i - fertig)), 'gelesene Seiten bleiben, nur die fehlenden kommen dazu, in der richtigen Reihenfolge'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('C Lesbare Stapel aus einer älteren Fassung werden umgestellt; Abbruch mitten darin lässt den alten Stand ganz, der nächste Start macht es fertig', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const b = await pdf(page, 3), s = await page.evaluate(async b => (await WPPStapel.lesen(new Uint8Array(b), {})).map(x => JSON.parse(JSON.stringify(x))), b);
      await rohSchreiben(page, 'WPPStapel1', { auftraege: [{ id: 'st-alt', name: W + 'n Alt.pdf', stand: 'angehalten', angelegt: '2026-12-20', nr: 1, dateien: 1, n0: 3, seitenGesamt: 3, beiSeite: 3 }, { id: 'st-fertig', name: W + 'n Fertig.pdf', stand: 'abgelegt', angelegt: '2026-12-19', abgelegtAm: '2026-12-19', teileIds: ['x'] }],
        dateien: [{ id: 'st-alt', bytes: b }], seiten: [0, 1].map(i => ({ k: 'st-alt:0000' + i, id: 'st-alt', i, seite: s[i] })) });
      assert.ok((await lesbar(page)).length >= 5, 'vorher lesbar'); await g.toeten();
      page = await g.starten({ vorher: () => { if (!sessionStorage.getItem('ohneHalt')) window.__stapelUmstellen = id => { window.__steht = id; return new Promise(() => {}); }; } });
      await page.waitForFunction(() => window.__steht === 'st-alt'); assert.ok((await zahl(page, 'dateien')).every(x => !x.zu && x.offen), 'mitten im Umstellen steht der alte Stand unverändert da'); assert.equal((await stuecke(page)).length, 1); await g.toeten();
      page = await g.starten(); await warteBis(page, async () => (await WPPStapel.roh()).every(a => a.geheim || a.stand === 'abgelegt')); await page.waitForSelector('#wppStapelLeiste [data-stapel-fortsetzen]');
      assert.deepEqual(await lesbar(page), []); assert.deepEqual((await zahl(page, 'seiten')).map(x => x.zu), [true, true], 'gelesene Seiten sind mitgekommen'); await warteBis(page, () => new Promise(ja => { const o = indexedDB.open('WPPStapelStuecke1'); o.onsuccess = () => { const r = o.result.transaction('stuecke').objectStore('stuecke').count(); r.onsuccess = () => { o.result.close(); ja(r.result === 1); }; }; }));   // die Stücke des abgebrochenen Versuchs sind weg
      await page.click('#wppStapelLeiste [data-stapel-fortsetzen]'); await bereit(page, 'st-alt'); const a = (await page.evaluate(() => WPPStapel.auftraege())).find(x => x.id === 'st-alt'); assert.equal(a.name, W + 'n Alt.pdf'); assert.equal(a.n, 3);
      const f = (await page.evaluate(() => WPPStapel.auftraege())).find(x => x.id === 'st-fertig'); assert.deepEqual([f.teileIds, f.name], [['x'], undefined], '„Zurückholen“ bleibt, der Dateiname nicht'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('D Das Original: gewählte Datei bekommt eine Kopie im Tresor, ein Dokument der Bibliothek nicht – erst wenn es gelöscht oder geändert wird; nach dem Verwerfen und Ablegen ist sie weg', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const b = await pdf(page, 3), eins = await einreihen(page, b); await bereit(page, eins); assert.deepEqual((await imTresor(page)).filter(k => k.startsWith('stapel~')), ['stapel~' + eins]);
      // Tresor schreibt nicht (voll, Karte weg): nichts wird angelegt, die Person erfährt es, kein Rest bleibt
      const vorher = await page.evaluate(() => { const V = Capacitor.Plugins.WorkflowVault; window.__begin = V.begin; V.begin = async () => { throw { code: 'VAULT_UNAVAILABLE', message: 'VAULT_UNAVAILABLE' }; }; return WPPStapel.roh().then(l => l.length); });
      assert.ok(await page.evaluate(b => WPPStapel.einreihen([{ name: 'x.pdf', bytes: new Uint8Array(b) }]).then(() => false, () => true), b)); assert.match(await page.locator('#toast').textContent(), /wurde nicht angelegt/); await page.evaluate(() => { Capacitor.Plugins.WorkflowVault.begin = window.__begin; });
      await warteBis(page, async n => (await WPPStapel.roh()).length === n, vorher); assert.equal(await page.evaluate(() => WFPNativeVault.gate.fault), false, 'die Ablage bleibt offen');
      await page.evaluate(id => WPPStapel.verwerfen([id], { fragen: false }), eins); await warteBis(page, async () => !(await WPPStapel.roh()).length); assert.deepEqual(await imTresor(page), [], 'nach dem Verwerfen weg'); await ohneStuecke(page);
      // Der Tresor bestätigt, liest aber etwas anderes zurück: gilt nicht
      await page.evaluate(() => { const V = Capacitor.Plugins.WorkflowVault; window.__read = V.read; V.read = async a => { const r = await window.__read(a); if (!String(a.id).startsWith('stapel~')) return r; const b = atob(r.data), i = b.length - 40; return { data: btoa(b.slice(0, i) + String.fromCharCode(b.charCodeAt(i) ^ 1) + b.slice(i + 1)) }; }; });
      assert.ok(await page.evaluate(b => WPPStapel.einreihen([{ name: 'x.pdf', bytes: new Uint8Array(b) }]).then(() => false, () => true), b), 'nicht bestätigt'); await page.evaluate(() => { Capacitor.Plugins.WorkflowVault.read = window.__read; }); await warteBis(page, async () => !(await WPPStapel.roh()).length); assert.deepEqual(await imTresor(page), []); await ohneStuecke(page);
      const doc = await inBibliothek(page, b), zwei = await einreihen(page, b, doc); await bereit(page, zwei); assert.deepEqual((await imTresor(page)).filter(k => k.startsWith('stapel~')), [], 'steht schon in der Bibliothek');
      await page.evaluate(async id => { await WFP.DB.del('docs', id); await WFP.DB.del('files', id); }, doc); assert.deepEqual((await imTresor(page)).filter(k => !k.endsWith('~original')), ['stapel~' + zwei], 'vor dem Löschen kam die Kopie');
      const drei = await inBibliothek(page, b), st3 = await einreihen(page, b, drei); await bereit(page, st3); await page.evaluate(async ([id, b]) => WFP.DB.putFile(id, new Uint8Array(b)), [drei, await pdf(page, 1)]); assert.ok((await imTresor(page)).includes('stapel~' + st3), 'vor dem Ändern kam die Kopie');
      // Ablegen: beide Briefe stehen in der Bibliothek, die Kopie geht
      await page.evaluate(async id => { const a = (await WPPStapel.auftraege()).find(x => x.id === id), s = await WPPStapel.seiten(id); a.briefe.forEach(b => { b.bestaetigt = true; }); await WPPStapel.pruefen(id); await WPPStapel.ablegen(a, s, new Uint8Array((await WFPNativeVault.stapelSiegel().kopie.holen(id)).bytes), {}, () => {}); document.getElementById('wppStapel')?.zu(); }, zwei);
      await warteBis(page, async id => !(await WPPStapel.roh()).find(a => a.id === id).tresorKopie, zwei); assert.ok(!(await imTresor(page)).includes('stapel~' + zwei), 'nach dem Ablegen weg'); assert.equal((await zahl(page, 'dateien')).length, 1); await warteBis(page, id => new Promise(ja => { const o = indexedDB.open('WPPStapelStuecke1'); o.onsuccess = () => { const r = o.result.transaction('stuecke').objectStore('stuecke').getAllKeys(); r.onsuccess = () => { o.result.close(); ja(r.result.length === 1 && r.result[0].startsWith(id + ':')); }; }; }), st3); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('E Schlüssel verloren: das Original wird neu gelesen und es steht da, warum; ohne Original bleibt eine Meldung bis zum Verwerfen', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const b = await pdf(page, 3), datei = await einreihen(page, b); await bereit(page, datei); const doc = await inBibliothek(page, b), dok = await einreihen(page, b, doc); await bereit(page, dok);
      await rohSchreiben(page, 'WPPStapel1', { auftraege: [{ id: 'st-ohne', stand: 'bereit', angelegt: '2026-12-18', ablage: 'vault-probe', geheim: { iv: Array(12).fill(1), daten: [1, 2, 3] } }] }); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush())); await page.waitForTimeout(300); await g.toeten();
      page = await g.starten({ vorher: () => { const V = window.Capacitor.Plugins.WorkflowVault, f = V.zwischenSchluessel; let erst = !sessionStorage.getItem('schluesselWeg'); sessionStorage.setItem('schluesselWeg', '1'); V.zwischenSchluessel = async a => { if (erst && !a.neu) throw { code: 'VAULT_ZWISCHEN_VERLOREN', message: 'VAULT_ZWISCHEN_VERLOREN' }; erst = false; return f({ ...a, neu: true }); }; } });
      await page.waitForSelector('#wppStapelLeiste [data-stapel-neu-lesen]'); assert.match(await page.locator('#wppStapelLeiste').innerText(), /Das Original ist da und wird neu gelesen/); await page.waitForSelector('#wppStapelLeiste [data-stapel-verloren]');
      assert.deepEqual((await page.evaluate(() => WPPStapel.roh())).map(a => a.stand).sort(), ['angehalten', 'angehalten', 'verloren']); assert.equal((await zahl(page, 'seiten')).length, 0);
      await page.click('#wppStapelLeiste [data-stapel-fortsetzen]'); await bereit(page, datei); await bereit(page, dok); const l = await page.evaluate(() => WPPStapel.auftraege()); assert.equal(l.find(a => a.id === datei).name, W + 'n Scan.pdf', 'Name kommt mit der Kopie'); assert.equal(l.find(a => a.id === dok).n, 3); assert.deepEqual(await lesbar(page), []);
      await page.click('[data-stapel-verloren] ~ .wpp-st-knoepfe [data-stapel-verwerfen]'); await warteBis(page, async () => !(await WPPStapel.roh()).some(a => a.id === 'st-ohne')); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('F Der Schlüssel bleibt, solange ein Stapel offen ist, auch über Hintergrund, Sperren und Neustart; danach geht er weg', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const st = await einreihen(page, await pdf(page, 3)); await bereit(page, st); await sicht(page, 'hidden'); await page.waitForTimeout(800); assert.equal(await schluessel(page), true, 'Hintergrund'); await sicht(page, 'visible'); await sperren(page); assert.equal(await schluessel(page), true, 'gesperrt');
      await g.toeten(); page = await g.starten(); assert.equal((await warteBis(page, async () => (await WPPStapel.auftraege())[0])).name, W + 'n Scan.pdf', 'nach dem Neustart zu öffnen');
      await page.evaluate(id => WPPStapel.verwerfen([id], { fragen: false }), st); await warteBis(page, async () => !(await WPPStapel.roh()).length); await sicht(page, 'hidden'); for (let i = 0; i < 40 && await schluessel(page); i++) await page.waitForTimeout(100); assert.equal(await schluessel(page), false, 'nichts mehr offen'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('G Umzug bei offenem Stapel: gesperrt mit Satz und Knopf zum Stapel; danach geht er', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const st = await einreihen(page, await pdf(page, 3)); await bereit(page, st); const ziel = () => page.evaluate(() => void WFPNativeVault.selectLocation({ location: 'zweite', id: 'vault-zweite', configured: true, folder: 'Zweite Ablage' }));
      await ziel(); await page.waitForSelector('#nativeStapelOffen'); assert.match(await page.locator('#nativeStapelOffen').innerText(), /noch ein Stapel offen/); assert.equal(await page.locator('[data-vault=confirm]').count(), 0);
      await page.click('[data-vault=zumStapel]'); await page.waitForSelector('#wppStapel [data-stapel-pruefen]'); await page.click('[data-stapel-zu]');
      await page.evaluate(id => WPPStapel.verwerfen([id], { fragen: false }), st); await ziel(); await page.waitForSelector('[data-vault=confirm]'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('H Vor dem Sperren wird gespeichert, auch frisch Getipptes; scheitert es, bleibt der Schnappschuss und der Dialog sagt es; beim nächsten Start ist die Eingabe da', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await inBibliothek(page, await pdf(page, 2)); await oeffnen(page, id); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush()));
      // getippt, noch nicht gespeichert (der Kern wartet 0,35 s), gleich gesperrt
      await page.evaluate(W => { const d = __wfpdf.S.doc; d.name = W + 'nkuchen'; d.updatedAt = new Date().toISOString(); }, W); await sperren(page); await sicht(page, 'hidden'); await page.waitForTimeout(500); assert.deepEqual(await lesbar(page), []); await g.toeten();
      page = await g.starten(); assert.equal(await page.evaluate(async id => (await WFP.DB.get('docs', id)).name, id), W + 'nkuchen');
      // nichts lässt sich mehr sichern: weder Schlüssel noch Tresor
      await oeffnen(page, id); await page.evaluate(W => { const V = Capacitor.Plugins.WorkflowVault; V.zwischenSchluessel = async () => { throw { code: 'VAULT_UNAVAILABLE', message: 'VAULT_UNAVAILABLE' }; }; window.__ablage = { fehler: 'begin' }; const d = __wfpdf.S.doc; d.name = W + 'nwein'; d.updatedAt = new Date().toISOString(); }, W);
      await page.evaluate(() => void WFPNativeVault.manage()); await page.click('[data-vault=lock]'); await page.waitForSelector('#nativeNichtGespeichert', { timeout: 25000 }); await sicht(page, 'hidden'); await page.waitForTimeout(8000);   // Chromium schreibt localStorage erst nach einigen Sekunden auf die Platte
      assert.deepEqual(await lesbar(page), ['localStorage wfpdf_notstand_v1'], 'die Eingabe liegt nur noch hier und bleibt'); await g.toeten();
      page = await g.starten(); assert.equal(await warteBis(page, async ([id, n]) => { const d = await WFP.DB.get('docs', id); return d.name === n && d.name; }, [id, W + 'nwein']), W + 'nwein'); await page.waitForFunction(() => localStorage.getItem('wfpdf_notstand_v1') === null);
    } finally { await g.ende(); }
  });

  await t.test('I Notstand der Angaben: Absturz verliert nichts, ein alter lesbarer Eintrag wird eingespielt und geht weg, ein unlesbarer wird genannt', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await inBibliothek(page, await pdf(page, 2)); await oeffnen(page, id); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush())); await tippen(page, W + 'n A'); assert.deepEqual(await lesbar(page), []); await g.toeten();
      page = await g.starten(); assert.equal(await page.evaluate(async id => (await WFP.DB.get('docs', id)).name, id), W + 'n A'); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush()));
      const d = await page.evaluate(id => WFP.DB.get('docs', id), id), basis = await page.evaluate(d => WFPVaultMigration.hash(d), d); await rohSchreiben(page, 'WPPTresorNotstand1', { docs: [{ key: 'vault-probe|' + id, vaultId: 'vault-probe', id, stempel: 'alt-1', basis: [basis], record: { ...d, name: W + 'n B' } }] }); await g.toeten();
      page = await g.starten(); assert.equal(await page.evaluate(async id => (await WFP.DB.get('docs', id)).name, id), W + 'n B', 'Eintrag aus 1.0.36'); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush())); assert.deepEqual(await lesbar(page), []);
      await rohSchreiben(page, 'WPPTresorNotstand1v', { docs: [{ key: 'vault-probe|' + id, vaultId: 'vault-probe', id, stempel: 'kaputt-1', basis: [basis], zeit: Date.now(), geheim: { iv: Array(12).fill(1), daten: [1, 2, 3] } }] }); await g.toeten();
      page = await g.starten({ vorher: () => { const f = crypto.subtle.decrypt.bind(crypto.subtle); crypto.subtle.decrypt = async (a, k, d) => { if (!(d instanceof ArrayBuffer)) throw new DOMException('kaputt', 'OperationError'); return f(a, k, d); }; } }); await page.waitForSelector('#nativeVerloren'); assert.match(await page.locator('#nativeVerloren').innerText(), new RegExp(W + 'n B')); await page.click('[data-vault=verlorenOk]'); await page.waitForSelector('#nativeVerloren', { state: 'detached' });
      assert.equal(await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPTresorNotstand1v'); o.onsuccess = () => { const r = o.result.transaction('docs').objectStore('docs').count(); r.onsuccess = () => ja(r.result); }; })), 0);
    } finally { await g.ende(); }
  });

  await t.test('J 100 Seiten: mit Tresor höchstens gut die Hälfte länger und höchstens rund 100 MB mehr Arbeitsspeicher als ohne, auch beim Umstellen; das Anlegen (Kopie im Tresor) zählt extra', async () => {
    const mb = bytes => bytes / 1048576, z = o => `${o.mb.toFixed(1)} MB, ${o.schritt} ${Math.round(o.ms)} ms${o.lesen ? `, lesen ${Math.round(o.lesen)} ms` : ''}${o.oeffnen ? `, öffnen ${Math.round(o.oeffnen)} ms` : ''}, Spitze der Ansicht ${Math.round(o.spitze)} MB, aller Prozesse ${Math.round(o.alle)} MB`;
    /* Die Kopie im Tresor nimmt wie am Gerät ein anderer Prozess entgegen (ein Rahmen von einer anderen Adresse), sonst zählte ihr Speicher zur Ansicht */
    const huelle = createServer((req, res) => { res.setHeader('Content-Type', 'text/html'); res.end(`<script>const offen = new Map(), da = new Map(); let nr = 0;
      const tun = async (was, a) => { const k = a.location + '|' + a.id, x = da.get(k);
        if (was === 'begin') { const ticket = 'n' + ++nr; offen.set(ticket, []); return { ticket }; } if (was === 'append') { offen.get(a.ticket).push(Uint8Array.from(atob(a.data), c => c.charCodeAt(0))); return { ok: true }; } if (was === 'abort') { offen.delete(a.ticket); return {}; }
        if (was === 'finish') { const data = new Uint8Array(await new Blob(offen.get(a.ticket)).arrayBuffer()), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join(''); offen.delete(a.ticket); da.set(k, { data, hash }); return { saved: true, size: data.length, hash }; }
        if (was === 'info') return x ? { exists: true, size: x.data.length, hash: x.hash } : { exists: false }; if (was === 'read') { let s = ''; for (const b of x.data.subarray(a.offset, a.offset + 262144)) s += String.fromCharCode(b); return { data: btoa(s) }; } if (was === 'zahl') return da.size; da.delete(k); return { saved: true }; };
      onmessage = async e => { let r; try { r = { gut: await tun(...e.data) }; } catch (x) { r = { fehler: String(x) }; } e.ports[0].postMessage(r); }; parent.postMessage('huelle', '*');</script>`); });
    await new Promise(r => huelle.listen(0, 'localhost', r)); t.after(() => { huelle.closeAllConnections(); huelle.close(); });
    const draussen = page => page.addInitScript(url => { if (self !== top) return; const V = Capacitor.Plugins.WorkflowVault, meine = new Set(); let rahmen; const da = new Promise(ja => { addEventListener('message', e => { if (e.data === 'huelle') ja(); }); });
      const auf = () => { rahmen = document.createElement('iframe'); rahmen.hidden = true; rahmen.src = url; document.body.append(rahmen); }; if (document.body) auf(); else document.addEventListener('DOMContentLoaded', auf);
      const ruf = window.__huelle = async (was, a) => { await da; const k = new MessageChannel(); return new Promise((ja, nein) => { k.port1.onmessage = e => { k.port1.close(); if ('fehler' in e.data) nein(new Error(e.data.fehler)); else ja(e.data.gut); }; rahmen.contentWindow.postMessage([was, a], '*', [k.port2]); }); };
      for (const m of ['begin', 'append', 'finish', 'abort', 'info', 'read', 'remove']) { const alt = V[m]; V[m] = async a => { if (!(String(a.id).startsWith('stapel~') || meine.has(a.ticket))) return alt(a); const r = await ruf(m, a); if (m === 'begin') meine.add(r.ticket); return r; }; } }, `http://localhost:${huelle.address().port}/`);
    const kopien = page => page.evaluate(() => window.__huelle('zahl', {}));
    const g = await geraet(); let spitze = 0, alle = 0, uhr = null; const messen = () => { try { spitze = Math.max(spitze, g.rss()); alle = Math.max(alle, g.rss(true)); } catch { /* Browser geht gerade zu */ } };
    const neu = async (opt = {}) => { const page = await g.starten({ ...opt, vorLaden: opt.tresor === false ? null : draussen }); await page.evaluate(W => { window.__wppStapelOcr = async () => Array.from({ length: 50 }, (_, z) => ({ text: W + ' Zeile ' + z + ' mit etwas Text zur Probe', y: 5 + z * 1.6, x: 7, w: 70, h: 1.4 })); }, W); spitze = alle = 0; return page; };
    const drossel = Number(process.env.DROSSEL) || 1, gedrosselt = async page => { if (drossel > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: drossel }); };
    try {
      let page = await neu({ tresor: false });
      const pdf = Buffer.from(await page.evaluate(async () => { const { PDFDocument } = PDFLib, p = await PDFDocument.create(), c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const x = c.getContext('2d'); x.scale(2, 2);
        for (let i = 0; i < 100; i++) { x.fillStyle = '#fff'; x.fillRect(0, 0, 620, 877); x.fillStyle = '#000'; x.font = '12px sans-serif'; for (let z = 0; z < 50; z++) x.fillText('Erfundene Zeile ' + z + ' auf Seite ' + i + ' mit Zahlen ' + (z * 7919 + i), 40, 60 + z * 15); const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); p.addPage([595, 842]).drawImage(await p.embedJpg(await b.arrayBuffer()), { x: 0, y: 0, width: 595, height: 842 }); }
        const b = await p.save(); let s = ''; for (let i = 0; i < b.length; i += 8190) s += btoa(String.fromCharCode(...b.subarray(i, i + 8190))); return s; }), 'base64'); await g.zu();
      const anlegen = async page => page.evaluate(async W => { const bytes = new Uint8Array(await (await fetch('/__stapel.pdf')).arrayBuffer()), mb = bytes.length / 1048576; const t0 = performance.now(), [id] = await WPPStapel.einreihen([{ name: W + '.pdf', bytes }]), t1 = performance.now(); await WPPStapel.lauf(); const t2 = performance.now(), s = await WPPStapel.seiten(id); return { id, mb, ms: t1 - t0, lesen: t2 - t1, oeffnen: performance.now() - t2, n: s.filter(y => y.zeilen.length === 50).length }; }, W);
      const gleich = async (page, id) => assert.equal(await page.evaluate(async id => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await WPPStapel.datei(id)))].map(b => b.toString(16).padStart(2, '0')).join(''), id), createHash('sha256').update(pdf).digest('hex'), 'die Datei kommt Byte für Byte wieder heraus');
      const lauf = async (schritt, opt) => { page = await neu(opt); await page.route('**/__stapel.pdf', r => r.fulfill({ body: pdf, contentType: 'application/octet-stream' })); await gedrosselt(page); await page.waitForTimeout(500); uhr = setInterval(messen, 100); const r = await anlegen(page); clearInterval(uhr); messen(); assert.equal(r.n, 100); await gleich(page, r.id); console.log('# ' + schritt + ': ' + z({ ...r, schritt: 'anlegen', spitze, alle })); return { ...r, spitze, alle }; };
      const ohne = await lauf('100 Seiten ohne Tresor', { tresor: false }); await g.zu();
      // Umstellen: derselbe Stapel, noch lesbar, beim ersten Start mit Tresor
      page = await g.starten({ vorLaden: draussen, warten: false }); spitze = alle = 0; const t0 = Date.now(); await gedrosselt(page); uhr = setInterval(messen, 100);
      await warteBis(page, async () => window.WPPStapel && (await WPPStapel.roh()).some(a => a.geheim), null, { frist: 240000 }); clearInterval(uhr); messen(); const um = { mb: mb(pdf.length), schritt: 'umstellen', ms: Date.now() - t0, spitze, alle }; console.log('# 100 Seiten umstellen: ' + z(um));
      assert.deepEqual(await lesbar(page), []); assert.equal((await page.evaluate(id => WPPStapel.seiten(id), ohne.id)).length, 100); await gleich(page, ohne.id); assert.ok((await stuecke(page)).length > 5, 'in Stücken');
      assert.equal(await kopien(page), 1, 'die Kopie steht im Tresor'); await page.evaluate(id => WPPStapel.verwerfen([id], { fragen: false }), ohne.id); await warteBis(page, async () => !(await WPPStapel.roh()).length); assert.equal(await kopien(page), 0); await g.zu();
      const mit = await lauf('100 Seiten mit Tresor', {}); assert.deepEqual(await lesbar(page), []); assert.deepEqual(g.fehler, []);
      for (const o of [ohne, um, mit]) assert.ok(o.spitze > 100, 'wirklich gemessen: ' + Math.round(o.spitze) + ' MB');
      assert.ok(mit.lesen < ohne.lesen * 1.6 + 3000 * drossel, 'Lesen dauert zu lange'); assert.ok(mit.oeffnen < 3000 * drossel, 'Öffnen dauert zu lange');
      assert.ok(mit.spitze < ohne.spitze + 130, 'Arbeitsspeicher beim Anlegen: ' + Math.round(mit.spitze) + ' statt ' + Math.round(ohne.spitze)); assert.ok(um.spitze < ohne.spitze + 130, 'Arbeitsspeicher beim Umstellen: ' + Math.round(um.spitze) + ' statt ' + Math.round(ohne.spitze));
    } finally { clearInterval(uhr); await g.ende(); }
  });

  /* Ein lesbarer Stapel aus einer älteren Fassung: 3 Seiten, 2 davon gelesen, angehalten */
  const alterStapel = async (page, id) => { const b = await pdf(page, 3), s = await page.evaluate(async b => (await WPPStapel.lesen(new Uint8Array(b), {})).map(x => JSON.parse(JSON.stringify(x))), b);
    await rohSchreiben(page, 'WPPStapel1', { auftraege: [{ id, name: W + 'n Alt.pdf', stand: 'angehalten', angelegt: '2026-12-20', nr: 1, dateien: 1, n0: 3, seitenGesamt: 3, beiSeite: 3 }], dateien: [{ id, bytes: b }], seiten: [0, 1].map(i => ({ k: id + ':0000' + i, id, i, seite: s[i] })) }); };
  const probe = (page, name, wert) => page.evaluate(([name, wert]) => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const t = o.result.transaction('k', 'readwrite'); if (wert == null) t.objectStore('k').delete(name); else t.objectStore('k').put(wert, name); t.oncomplete = () => { o.result.close(); ja(); }; }; }), [name, wert]);

  await t.test('K Umstellen scheitert (Tresor schreibt nicht), dann „Fortsetzen“: es bleibt sichtbar stehen, bis es gelingt – mit dem Knopf oder nach dem Neustart; danach ist nichts mehr lesbar', async () => {
    const voll = an => { window.__voll = an; const V = Capacitor.Plugins.WorkflowVault, b = V.begin; V.begin = async a => { if (window.__voll && String(a.id).startsWith('stapel~')) throw { code: 'VAULT_UNAVAILABLE', message: 'VAULT_UNAVAILABLE' }; return b(a); }; };
    for (const weg of ['knopf', 'neustart']) { const g = await geraet(); let page = await g.starten(); try {
      await alterStapel(page, 'st-alt'); await g.toeten();
      page = await g.starten({ vorher: voll, arg: true }); await page.waitForSelector('#wppStapelLeiste [data-stapel-lesbar]'); assert.match(await page.locator('[data-stapel-lesbar]').innerText(), /noch unverschlüsselt im Speicher der App/); assert.match(await page.evaluate(() => WFPNativeVault.klartext()), /liegt lesbar dort/, 'der ⓘ sagt dasselbe');
      await page.click('#wppStapelLeiste [data-stapel-fortsetzen]'); await bereit(page, 'st-alt'); assert.ok((await page.evaluate(() => WPPStapel.roh()))[0].geheim, 'der Auftrag ist schon versiegelt'); assert.ok((await zahl(page, 'dateien')).some(x => x.offen), 'die Datei noch nicht');
      await page.waitForSelector('#wppStapelLeiste [data-stapel-lesbar]'); assert.match(await page.evaluate(() => WFPNativeVault.klartext()), /liegt lesbar dort/); await g.toeten();
      page = await g.starten({ vorher: voll, arg: true }); await page.waitForSelector('#wppStapelLeiste [data-stapel-lesbar]');
      // Die App sieht beim Start zweimal nach (Ablage offen, dann der Stapel-Teil). Erst danach schreibt der Tresor wieder: sonst heilt sie sich selbst, und der Knopf ist zu Recht weg, bevor die Probe ihn trifft
      await page.evaluate(() => WPPStapel.bereit()); await page.waitForSelector('#wppStapelLeiste [data-stapel-nochmal]'); await page.evaluate(() => { window.__voll = false; });
      if (weg === 'knopf') await page.click('#wppStapelLeiste [data-stapel-nochmal]'); else { await g.toeten(); page = await g.starten(); }
      await warteBis(page, async () => !WPPStapelLesbar() && !document.querySelector('[data-stapel-lesbar]') && !!document.querySelector('[data-stapel-bereit]')); assert.deepEqual(await lesbar(page), [], 'nichts Lesbares mehr'); assert.match(await page.evaluate(() => WFPNativeVault.klartext()), /liegt dort verschlüsselt/);
      const a = (await page.evaluate(() => WPPStapel.auftraege()))[0]; assert.deepEqual([a.stand, a.name, a.n, a.briefe.length > 0, a.tresorKopie], ['bereit', W + 'n Alt.pdf', 3, true, true]); assert.equal((await page.evaluate(() => WPPStapel.seiten('st-alt'))).filter(Boolean).length, 3); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); } }
  });

  await t.test('L Ein Stück der versiegelten Datei fehlt: sie kommt aus dem Tresor zurück, Seiten und Einteilung bleiben; ohne Kopie steht es da – und die anderen Stapel laufen weiter', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const stueckWeg = id => page.evaluate(id => new Promise(ja => { const o = indexedDB.open('WPPStapelStuecke1'); o.onsuccess = () => { const t = o.result.transaction('stuecke', 'readwrite'); t.objectStore('stuecke').delete(IDBKeyRange.bound(id + ':', id + ':\uffff')); t.oncomplete = () => { o.result.close(); ja(); }; }; }), id);
      // Bildseiten: jede gelesene Seite trägt die Nummer ihres Aufrufs, ein zweites Lesen fiele auf
      const b = await page.evaluate(async () => { const { PDFDocument, rgb } = PDFLib, p = await PDFDocument.create(); for (let i = 0; i < 4; i++) p.addPage([595, 842]).drawRectangle({ x: 60, y: 300, width: 400, height: 300, color: rgb(0, 0, 0) }); return Array.from(await p.save()); });
      await page.evaluate(W => { window.__gelesen = 0; window.__wppStapelOcr = async () => [{ text: W + ' Aufruf ' + ++window.__gelesen, y: 10, x: 10, w: 50, h: 2 }]; }, W); const texte = id => page.evaluate(async id => (await WPPStapel.seiten(id)).map(s => s.zeilen[0].text), id);
      const zwei = async () => { const ids = await page.evaluate(([b, W]) => WPPStapel.einreihen([1, 2].map(i => ({ name: W + i + '.pdf', bytes: new Uint8Array(b) }))), [b, W]); for (const id of ids) await bereit(page, id); return ids; };
      const halten = ids => page.evaluate(ids => new Promise(ja => { const o = indexedDB.open('WPPStapel1'); o.onsuccess = () => { const s = o.result.transaction('auftraege', 'readwrite').objectStore('auftraege'); for (const id of ids) s.get(id).onsuccess = e => s.put({ ...e.target.result, stand: 'angehalten' }); s.transaction.oncomplete = () => { o.result.close(); ja(); }; }; }), ids);
      let [eins, andere] = await zwei(); const vorher = await texte(eins); await halten([eins, andere]); await stueckWeg(eins); await page.evaluate(() => WPPStapel.fortsetzen()); await bereit(page, eins); await bereit(page, andere);
      assert.deepEqual(await page.evaluate(async id => Array.from(await WPPStapel.datei(id)), eins), b, 'Byte für Byte dieselbe Datei'); assert.deepEqual(await texte(eins), vorher, 'keine Seite wird neu gelesen');
      // auch beim Prüfen
      await stueckWeg(eins); await page.evaluate(id => WPPStapel.pruefen(id), eins); await page.waitForSelector('#wppStapel [data-stapel-zu]'); await page.click('#wppStapel [data-stapel-zu]');
      // Datei und Kopie weg: gesagt, nicht still; der nächste läuft
      [eins, andere] = await zwei(); await halten([eins, andere]); await stueckWeg(eins); await page.evaluate(id => Capacitor.Plugins.WorkflowVault.remove({ location: 'probe', store: 'settings', id: 'stapel~' + id }), eins);
      await page.evaluate(() => WPPStapel.fortsetzen()); await bereit(page, andere); assert.equal((await page.evaluate(() => WPPStapel.roh())).find(a => a.id === eins).stand, 'verloren'); await page.waitForSelector('#wppStapelLeiste [data-stapel-verloren]'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('M Der Schlüsselspeicher antwortet nur gerade nicht: Stapel, Angaben und Striche bleiben; nichts Wartendes wird überschrieben, und es geht von selbst weiter', async () => {
    const schnell = () => { window.__stapelSpaeterMs = 700; };
    let g = await geraet(), page = await g.starten(); try {   // Stapel: gesagt, danach ist alles da, auch die Einteilung
      const st = await einreihen(page, await pdf(page, 3)); await bereit(page, st); const vorher = (await page.evaluate(() => WPPStapel.auftraege()))[0]; await probe(page, '!spaeter', 1); await g.toeten();
      page = await g.starten({ vorher: schnell }); await page.waitForSelector('#wppStapelLeiste [data-stapel-spaeter]'); assert.match(await page.locator('[data-stapel-spaeter]').innerText(), /Verloren ist nichts/); await page.waitForTimeout(1600); assert.equal((await page.evaluate(() => WPPStapel.roh()))[0].stand, 'bereit', 'nichts verworfen');
      await probe(page, '!spaeter', null); await page.waitForSelector('#wppStapelLeiste [data-stapel-bereit]'); assert.equal(await page.locator('[data-stapel-spaeter]').count(), 0); assert.deepEqual((await page.evaluate(() => WPPStapel.auftraege()))[0].briefe, vorher.briefe); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
    for (const wahl of ['von selbst', 'ohne', 'umzug']) { g = await geraet(); page = await g.starten(); try {   // Angaben, die beim Absturz noch warteten
      const id = await inBibliothek(page, await pdf(page, 1)); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush())); await oeffnen(page, id); await tippen(page, W + 'nmus'); await probe(page, '!spaeter', 1); await g.toeten();
      page = await g.starten({ warten: false }); await page.waitForSelector('#nativeSpaeter'); assert.match(await page.locator('#nativeSpaeter').innerText(), /Verloren ist nichts/); assert.equal(await page.evaluate(() => WFPNativeVault.gate.blocked), true, 'die alte Fassung ist noch nicht zu bearbeiten');
      const namen = () => page.evaluate(async () => (await WFP.DB.all('docs')).map(d => d.name).sort()), auf = () => page.waitForFunction(() => window.WFPNativeVault?.aktiv() && !WFPNativeVault.gate.blocked && !document.querySelector('#nativeSpaeter') && window.WPPDocAendern && window.PDFLib);
      const umzug = () => page.evaluate(() => void WFPNativeVault.selectLocation({ location: 'zweite', id: 'vault-zweite', configured: true, folder: 'Zweite Ablage' }));
      // Die 15-s-Uhr des Öffnens darf ihren Hinweis ohne Knopf nicht darüberlegen, auch nicht nach einem weiteren Versuch
      if (wahl === 'von selbst') { await page.waitForTimeout(20000); assert.equal(await page.locator('#nativeWarten').count(), 0, 'nichts liegt über dem Dialog'); await page.click('[data-vault=spaeterNochmal]', { timeout: 3000 }); await page.waitForTimeout(16000); assert.equal(await page.locator('#nativeWarten').count(), 0); assert.equal(await page.evaluate(() => { const b = document.querySelector('[data-vault=spaeterOhne]'), r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') === b; }), true, 'der Ausweg ist zu tippen');
        await probe(page, '!spaeter', null); await page.click('[data-vault=spaeterNochmal]', { timeout: 3000 }); await auf(); assert.deepEqual(await namen(), [W + 'nmus']); }
      else if (wahl === 'umzug') { await page.click('[data-vault=spaeterOhne]'); await auf(); await umzug(); await page.waitForSelector('#nativeEingabenWarten'); assert.match(await page.locator('#nativeEingabenWarten').innerText(), /gehören zu dieser Ablage/); assert.equal(await page.locator('[data-vault=confirm]').count(), 0, 'kein Umzug');
        await page.click('#nativeEingabenWarten [data-vault=cancel]'); await page.evaluate(() => { window.__gewaehlt = 0; Capacitor.Plugins.WorkflowVault.choose = Capacitor.Plugins.WorkflowVault.tresorEinrichten = async () => { window.__gewaehlt++; return { cancelled: true, abgebrochen: true }; }; void WFPNativeVault.manage(); });
        for (const k of ['einrichten', 'choose']) { await page.click(`[data-vault=${k}]`); await page.waitForSelector('#nativeEingabenWarten'); await page.click('#nativeEingabenWarten [data-vault=cancel]'); await page.evaluate(() => void WFPNativeVault.manage()); } assert.equal(await page.evaluate(() => window.__gewaehlt), 0, 'erst gar keinen Ordner wählen lassen');
        await umzug(); await probe(page, '!spaeter', null); await Promise.all([page.waitForEvent('load'), page.click('#nativeEingabenWarten [data-vault=spaeterNochmal]')]); await auf(); assert.deepEqual(await namen(), [W + 'nmus'], 'nachgetragen'); await umzug(); await page.waitForSelector('[data-vault=confirm]'); }
      else { await page.click('[data-vault=spaeterOhne]'); await auf(); assert.deepEqual(await namen(), [W + 'nbrief']); await probe(page, '!spaeter', null); /* der Schlüssel ist wieder da, während weitergearbeitet wird */ await page.evaluate(id => WPPDocAendern(id, d => { d.name = 'Inzwischen geändert'; d.updatedAt = new Date().toISOString(); }), id); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush())); await g.toeten();
        page = await g.starten(); assert.deepEqual(await namen(), ['Inzwischen geändert', W + 'nmus (nicht gesicherter Stand)'], 'beides ist da'); }
      assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); } }
    g = await geraet(); page = await g.starten(); try {   // Ein nur vorgemerkter Strich
      const id = await inBibliothek(page, await pdf(page, 1)); await oeffnen(page, id); await page.waitForFunction(() => window.WPPDokument.marker && document.querySelector('.pm-lage')); await page.evaluate(() => WFPNativeVault.withStorage(s => s.flush()));
      await page.evaluate(() => { PDFLib.PDFDocument.load = () => new Promise(() => {}); void WPPDokument.marker.markieren(0, [{ x: 10, y: 20, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Gelb'); }); await warteBis(page, async () => await WPPStricheOffen() === 1); await probe(page, '!spaeter', 1); await g.toeten();
      page = await g.starten(); await page.waitForTimeout(2500); assert.equal(await page.locator('#wppGeblieben').count(), 0, 'gilt nicht als verloren');
      const umzug = () => page.evaluate(() => void WFPNativeVault.selectLocation({ location: 'zweite', id: 'vault-zweite', configured: true, folder: 'Zweite Ablage' })); await umzug(); await page.waitForSelector('#nativeEingabenWarten'); await page.click('#nativeEingabenWarten [data-vault=cancel]'); await probe(page, '!spaeter', null);
      await warteBis(page, async id => (await window.WFPMarkieren.lesen(await WFP.DB.getFile(id), (await WFP.DB.get('docs', id)).pages)).length === 1, id); await umzug(); await page.waitForSelector('[data-vault=confirm]'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('N Beim Lesen kommt laufend ein neuer Stand: „Abbrechen“ bleibt derselbe Knopf, und ein langsamer Fingerdruck darauf gilt', async () => {
    const g = await geraet(), page = await g.starten(); try {
      // Jede Seite braucht 0,3 s wie ein Scan; ohne das wäre der Stapel fertig, bevor jemand drücken kann
      await page.evaluate(() => { const L = pdfjsLib, holen = L.getDocument; window.pdfjsLib = new Proxy(L, { get: (t, k) => (k !== 'getDocument' ? t[k] : (...a) => { const l = holen.apply(t, a); return { promise: l.promise.then(d => { const s = d.getPage.bind(d); d.getPage = async n => { await new Promise(r => setTimeout(r, 300)); return s(n); }; return d; }) }; }) }); });
      const id = await einreihen(page, await pdf(page, 40)), knopf = page.locator('#wppStapelLeiste [data-stapel-abbrechen]'), stand = () => page.locator('[data-stapel-stand]').innerText();
      await page.waitForFunction(() => /Seite \d+ von 40/.test(document.querySelector('[data-stapel-stand]')?.textContent || '')); const o = await knopf.boundingBox(); await page.mouse.move(o.x + o.width / 2, o.y + o.height / 2); await knopf.evaluate(b => { window.__knopf = b; });
      const vorher = await stand(), balken = await page.locator('#wppStapelLeiste progress').evaluate(b => b.value); await page.mouse.down(); await page.waitForFunction(v => document.querySelector('[data-stapel-stand]')?.textContent !== v, vorher);
      assert.ok(await page.locator('#wppStapelLeiste progress').evaluate(b => b.value) > balken, 'der Balken geht mit'); assert.equal(await page.locator('#wppStapelLeiste progress').count(), 1); assert.equal(await page.evaluate(() => window.__knopf.isConnected), true, 'derselbe Knopf unter dem Finger');
      await page.mouse.up(); await page.waitForSelector('#wppStapelLeiste [data-stapel-angehalten]'); assert.equal((await page.evaluate(() => WPPStapel.auftraege())).find(a => a.id === id).stand, 'angehalten'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });
});
