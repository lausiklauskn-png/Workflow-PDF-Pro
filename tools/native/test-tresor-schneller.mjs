// Tresor schneller (1.0.33): eine geänderte Datei liegt sofort verschlüsselt im Zwischenplatz und geht gesammelt in den Tresor (vault-zwischen.js,
// vault-db.js, native-vault.js). Geprüft wird vor allem, was schiefgehen kann: Absturz an jeder Stelle (der Browser wird wirklich getötet), Sperren und
// Ablagewechsel während des Wartens, voller Zwischenplatz, wenig Speicher, verlorener Schlüssel, gelöschte Seiten. Nur erfundene Inhalte.
// TEIL=<Buchstaben> fährt nur diese Teile. WWW=<Ordner> prüft ein anderes Bündel (Gegenprobe gegenprobe-tresor-schneller.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { umgebung } from './bibliothek-umgebung.mjs';
import { ortStellen } from './ablage-stellen.mjs';

/* Seit 1.0.34 öffnet die App eine Ablage nur in EINEM Fenster (Fall 5). Die Fälle V, 3 und 4 prüfen die Sicherungen darunter: dieses zweite Fenster kommt am
   Wächter vorbei, wie auf einem Gerät ohne navigator.locks an dieser Stelle. */
const VORBEI = () => { const L = navigator.locks, f = L.request.bind(L); L.request = (n, ...r) => (String(n).startsWith('WPPAblageOffen1|') ? Promise.resolve(r.at(-1)({ name: n })) : f(n, ...r)); };
/* Jedes Schreiben in die Ablage dauert: zwei Fenster kommen sich beim Einspielen sicher in die Quere */
const LANGSAM = () => { const V = window.Capacitor.Plugins.WorkflowVault, f = V.begin; V.begin = async a => { await new Promise(r => setTimeout(r, 400)); return f(a); }; };
// DROSSEL=<n> rechnet n-mal langsamer (Suche nach Fehlern unter Last), MAL=<n> fährt Teil A mehrmals; in der CI nie gesetzt
const DROSSEL = +(process.env.DROSSEL || 1), MAL = +(process.env.MAL || 1);
const TEIL = process.env.TEIL || '', GEHEIM = 'Zwetschgenknoedel';
test('Tresor schneller', async t => {
  const u = await umgebung(t), sub = t.test.bind(t);
  t = { test: (name, fn) => sub(name, { skip: !!TEIL && !TEIL.includes(name[0]) }, fn) };
  /* Ein eigener Browser mit bleibendem Profil: toeten() beendet ihn mit SIGKILL, starten() öffnet dasselbe Profil wieder */
  async function geraet({ frei: freiAnfang = 4e10 } = {}) {
    const ordner = await mkdtemp(join(tmpdir(), 'wpp-schnell-')); let ctx = null, page = null; const fehler = [];
    // Kommt die App nicht hoch, geht der Browser gleich zu (sonst hinge der ganze Lauf an ihm) und der Fehler nennt, was fehlte
    const starten = async opt => { try { return await hoch(opt); } catch (e) { const wo = await stand(); await ende(); throw new Error('Start gescheitert: ' + e.message.split('\n')[0] + wo); } };
    let fehlt = []; const stand = () => Promise.race([page ? page.evaluate(() => JSON.stringify({ kern: !!window.__wfpdf, pdflib: !!window.PDFLib, ablage: !!window.WFPNativeVault?.aktiv(), zu: window.WFPNativeVault?.gate.blocked })).catch(() => '') : '', new Promise(r => setTimeout(r, 5000, 'antwortet nicht'))]).then(s => ' · ' + s + ' · nicht geladen: ' + (fehlt.slice(0, 6).join(', ') || 'nichts') + ' · Seitenfehler: ' + (fehler.join(' | ') || 'keine'));
    const hoch = async ({ warten = true, frei = freiAnfang, namen = null, umzug = false, still = false, langsam = false, halt = '', bremse = 0 } = {}) => {
      ctx = await chromium.launchPersistentContext(ordner, { ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), headless: true, viewport: { width: 1000, height: 800 }, locale: 'de-DE' });
      page = await ctx.newPage(); page.on('pageerror', e => fehler.push(e.message)); page.setDefaultTimeout(30000 * Math.max(1, DROSSEL / 4)); fehlt = []; page.on('response', r => { if (r.status() >= 400) fehlt.push(r.status() + ' ' + new URL(r.url()).pathname); });
      if (DROSSEL > 1) await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: DROSSEL });
      if (namen) await page.addInitScript(n => { window.WPPSpeicherNamen = n; }, namen);
      await page.addInitScript(ortStellen, 'tresor');
      if (still) await page.addInitScript(() => { let P; Object.defineProperty(window, 'WFPMarkieren', { configurable: true, get: () => P, set: v => { const b = v.binden; P = { ...v, binden: o => ({ ...b(o), nachtragen: async () => ({ eingetragen: 0, abgelehnt: [] }) }) }; } }); });   // nichts von selbst nachtragen
      if (langsam) await page.addInitScript(LANGSAM);
      if (halt) await page.addInitScript(h => { window.__ablage = { halt: h, ruf: [] }; }, halt);
      if (bremse) await page.addInitScript(ms => { const V = window.Capacitor.Plugins.WorkflowVault, f = V.finish; let n = 0; V.finish = async a => { if (!n++) await new Promise(r => setTimeout(r, ms)); return f(a); }; }, bremse);
      if (umzug) await page.addInitScript(() => { const V = window.Capacitor.Plugins.WorkflowVault; V.tresorZustand = async () => ({ gewaehlt: true, vorhanden: true, erreichbar: true, offen: false, pruefung: 'OHNE_TRESOR', ordner: 'Family_Projekt_de' }); V.tresorEinziehen = async () => ({ abgebrochen: true }); V.tresorUmziehen = async () => ({ state: await V.state({ location: 'zwei' }) }); });
      await page.addInitScript(frei => { localStorage.setItem('wpp_ocr_v1', 'aus'); const W = window.Capacitor.Plugins.WorkflowFiles; if (W) W.speicher = async () => ({ frei }); }, frei);
      await page.goto(u.url); if (warten) await bereit(); return page;
    };
    const bereit = async () => { await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked, null, { timeout: 60000 }); };
    const toeten = async () => { const zeilen = execFileSync('ps', ['-eo', 'pid,args'], { encoding: 'utf8' }).split('\n').filter(z => z.includes('--user-data-dir=' + ordner)); const pid = Number((zeilen.find(z => !z.includes('--type=')) || zeilen[0]).trim().split(/\s+/)[0]); process.kill(pid, 'SIGKILL'); await ctx.close().catch(() => {}); await new Promise(r => setTimeout(r, 300)); };
    const ende = async () => { await ctx.close().catch(() => {}); await rm(ordner, { recursive: true, force: true }); };
    return { ordner, starten, toeten, ende, bereit, fehler, get page() { return page; } };
  }
  const einlesen = (page, seiten = 1) => page.evaluate(async ([seiten, GEHEIM]) => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
    for (let i = 0; i < seiten; i++) pdf.addPage([595, 842]).drawText(`Seite ${i + 1} ${GEHEIM}${i + 1} aus Musterstadt`, { x: 50, y: 780, size: 14, font: f });
    const [d] = await window.__wfpdf.importDateien([new File([await pdf.save({ useObjectStreams: false })], 'Musterbrief.pdf', { type: 'application/pdf' })], null, { still: true }); await window.__wfpdf.oeffneDok(d.id); return d.id; }, [seiten, GEHEIM]).then(async id => {
    await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('.pm-lage') && !window.__wfpdf.eingang.PRUEF.laufend.size, id); await flush(page); return id; });
  const flush = page => page.evaluate(() => window.WFPNativeVault.withStorage(s => s.flush()));
  const strich = (page, y = 10, farbe = 'Gelb') => page.evaluate(([y, farbe]) => window.WPPDokument.marker.markieren(0, [{ x: 10, y, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', farbe), [y, farbe]);
  const farben = (page, id) => page.evaluate(async id => { const d = await window.WFP.DB.get('docs', id); return (await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(id), d.pages)).map(m => m.farbe).sort(); }, id);
  const idb = (page, name, store) => page.evaluate(([name, store]) => new Promise(ja => { const o = indexedDB.open(name); o.onsuccess = () => { const db = o.result; if (!db.objectStoreNames.contains(store)) { db.close(); ja([]); return; } const s = db.transaction(store).objectStore(store), k = s.getAllKeys(), v = s.getAll(); v.onsuccess = () => { db.close(); ja(k.result.map((key, i) => { const x = v.result[i], roh = x?.daten || x?.geheim?.daten; return { key, id: x?.id, zeit: x?.zeit, text: typeof x === 'string' ? x : JSON.stringify(x), roh: roh ? Array.from(new Uint8Array(roh)) : null }; })); }; }; }), [name, store]);
  const platz = page => idb(page, 'WPPTresorZwischen1', 'dateien');
  /* Farben der Markierungen in der Datei, wie sie WIRKLICH in der Ablage liegt (nicht über die App gelesen) */
  const imTresor = (page, id, ort = '') => page.evaluate(([id, ort]) => new Promise((ja, nein) => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const r = o.result.transaction('k').objectStore('k').get(ort + 'files|' + id); r.onsuccess = async () => { o.result.close(); if (!r.result) { ja(null); return; } try { const x = await window.WFPVaultCodec.decode(new Blob([r.result.data])), seiten = await new Promise(w => { const d = indexedDB.open('WorkflohPDF1'); d.onsuccess = () => { const q = d.result.transaction('docs').objectStore('docs').get(id); q.onsuccess = () => { d.result.close(); w(q.result.pages); }; }; }); ja((await window.WFPMarkieren.lesen(x.bytes, seiten)).map(m => m.farbe).sort()); } catch (e) { nein(e); } }; }; }), [id, ort]);
  const schluesselDa = page => idb(page, 'ProbeTresor', 'k').then(l => l.some(x => x.key === '!zwischen'));
  const namen = page => page.evaluate(() => window.WFP.DB.all('docs').then(l => l.map(d => d.name).sort()));
  const beiLeer = async page => { for (let i = 0; i < 60; i++) { if (!(await platz(page)).length) return; await page.waitForTimeout(100); } assert.fail('Zwischenplatz wird nicht leer: ' + JSON.stringify((await platz(page)).map(x => x.id))); };

  /* Ein anderes Gerät hat dieselbe Datei im Tresor geändert */
  const anderesGeraet = (page, id) => page.evaluate(id => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = async () => { const db = o.result, hol = () => new Promise(r => { const q = db.transaction('k').objectStore('k').get('files|' + id); q.onsuccess = () => r(q.result); });
        const x = await window.WFPVaultCodec.decode(new Blob([(await hol()).data])), p = await PDFLib.PDFDocument.load(x.bytes); p.setTitle('Vom anderen Geraet'); const data = new Uint8Array(await window.WFPVaultCodec.encode({ id, bytes: await p.save() }).arrayBuffer()), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(b => b.toString(16).padStart(2, '0')).join('');
        const t = db.transaction('k', 'readwrite'); t.objectStore('k').put({ data, hash }, 'files|' + id); t.oncomplete = () => { db.close(); ja(); }; }; }), id);

  for (let mal = 0; mal < MAL; mal++) await t.test('A Ein Strich: sofort verschlüsselt zwischengelegt, kein Lesen und kein Schreiben der Datei im Tresor; nach 10 s Ruhe in einem Zug hinein, Platz leer', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page);
      await page.evaluate(() => { window.__ablage.ruf = []; window.__strichAb = performance.now(); }); await strich(page, 20, 'Rosa');
      assert.deepEqual(await page.evaluate(() => window.__ablage.ruf), [], 'während des Strichs kein einziger Ruf an die Ablage');
      assert.deepEqual(await farben(page, id), ['Gelb', 'Rosa'], 'die App liest den neuen Stand'); assert.deepEqual(await imTresor(page, id), ['Gelb'], 'der Tresor hat ihn noch nicht');
      const [e, ...rest] = await platz(page); assert.equal(rest.length, 0); assert.equal(e.id, id); const roh = Buffer.from(e.roh).toString('latin1');
      for (const x of ['%PDF', 'wpp-mark', GEHEIM, 'Erfundenes']) assert.ok(!roh.includes(x) && !e.text.includes(x), 'nicht lesbar: ' + x);
      // Nach der Ruhe geht er von selbst hinein. Gemessen wird in der Seite, wann das Schreiben beginnt; wie lange es dauert, hängt vom Rechner ab.
      // In jedem Augenblick bis dahin liegt der Strich an wenigstens einer Stelle sicher: im Zwischenplatz oder bestätigt im Tresor.
      await page.evaluate(() => { const P = window.__ablage; let n = 0; P.ruf = []; P.ruf.push = function (x) { if (!n++) P.ab = performance.now() - window.__strichAb; return Array.prototype.push.call(this, x); }; });
      let lange = 0; for (;; lange++) { const l = (await platz(page)).map(x => x.id), da = await imTresor(page, id); if (da.length === 2 && !l.length) break;
        assert.ok(l.includes(id) || da.includes('Rosa'), 'Strich an keiner Stelle gesichert: ' + JSON.stringify([l, da])); if (lange > 600) assert.fail('nach der Ruhe nicht im Tresor: ' + JSON.stringify([l, da, await page.evaluate(() => [window.__ablage.ab, window.__ablage.ruf, window.WFPNativeVault.gate.fault])])); await page.waitForTimeout(100); }
      assert.deepEqual(await imTresor(page, id), ['Gelb', 'Rosa'], 'nach der Ruhe im Tresor'); const ab = await page.evaluate(() => window.__ablage.ab); assert.ok(ab >= 9900 && ab < 30000 * Math.max(1, DROSSEL / 4), 'Schreiben beginnt nach 10 s Ruhe von selbst (unter Last etwas später, gemessen 12,3 s): ' + Math.round(ab) + ' ms');
      await page.waitForFunction(() => window.__ablage.ruf.filter(x => x === 'finish:settings').length >= 2);
      const ruf = await page.evaluate(() => window.__ablage.ruf); assert.equal(ruf.filter(x => x === 'finish:settings').length, 2, 'EIN Journal-Eintrag (Anfang und Ende): ' + ruf); assert.equal(ruf.filter(x => x === 'finish:files').length, 1); assert.equal(ruf.filter(x => x.startsWith('read:')).length, 0);
      assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('B Dauerbetrieb: spätestens nach der Höchstzeit wird geschrieben, auch ohne Ruhe', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const r = await page.evaluate(async () => { const mal = []; const start = performance.now(), leer = { get: async () => null, all: async () => [], keys: async () => [] };
        const db = window.WFPVaultDB.create({ journal: { read: f => Promise.resolve().then(f), mutate: async f => { mal.push([Math.round(performance.now() - start), (await f()).filter(c => c.store === 'files').length]); } }, local: leer, records: {}, sammeln: { ruheMs: 300, hoechstensMs: 900, knapp: () => false, abdruck: async () => 'x', zwischen: { merken: async () => {}, weg: async () => {} } } });
        for (let i = 0; i < 14; i++) { await db.dateiMitText('a', new Uint8Array([i]), null); await new Promise(r => setTimeout(r, 150)); } await new Promise(r => setTimeout(r, 500)); return mal; });
      assert.ok(r.length >= 3 && r[0][0] >= 800 && r[0][0] < 1300, 'erstes Schreiben nach der Höchstzeit: ' + JSON.stringify(r)); assert.ok(r.every(x => x[1] === 1), 'je Schreiben nur der neueste Stand');
    } finally { await g.ende(); }
  });

  await t.test('C Absturz während des Wartens: nach dem Neustart eingespielt; hat sich der Tresor inzwischen geändert, eigene Kopie mit Hinweis und nichts überschrieben', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await strich(page, 20, 'Blau'); assert.deepEqual(await imTresor(page, id), []);
      await g.toeten(); page = await g.starten(); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb'], 'beide Striche wieder da'); await flush(page); assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb']); await beiLeer(page); assert.deepEqual(await namen(page), ['Musterbrief']);
      // anderes Gerät ändert dieselbe Datei im Tresor, während hier etwas wartet
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa');
      await anderesGeraet(page, id);
      await g.toeten(); page = await g.starten();
      assert.deepEqual(await namen(page), ['Musterbrief', 'Musterbrief (nicht gesicherter Stand)']); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb'], 'der Stand vom anderen Gerät bleibt');
      const kopie = await page.evaluate(() => window.WFP.DB.all('docs').then(l => l.find(d => /nicht gesichert/.test(d.name)).id)); assert.deepEqual(await farben(page, kopie), ['Blau', 'Gelb', 'Rosa'], 'der eigene Stand liegt daneben'); await beiLeer(page);
      await page.waitForFunction(() => /eigene Kopie daneben/.test(document.getElementById('toast').textContent)); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('N Eine einzelne nicht lesbare Datei im Zwischenplatz hält nie die ganze Ablage zu', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(id => window.WFP.DB.dateiMitText(id, new TextEncoder().encode('kein PDF'), { id, seiten: [] }), id); assert.equal((await platz(page)).length, 1); await anderesGeraet(page, id);
      await g.toeten(); page = await g.starten(); assert.deepEqual(await namen(page), ['Musterbrief', 'Musterbrief (nicht gesicherter Stand)'], 'die Ablage geht auf, der Stand liegt daneben'); await beiLeer(page);
    } finally { await g.ende(); }
  });

  /* Absturz MITTEN im Schreiben: vor und nach jedem Schritt eines Journal-Eintrags (Journal, Datei, Datensatz, Abschluss) */
  for (const [was, halt] of [['bevor das Journal steht', { halt: 'finish:settings' }], ['Journal steht, Datei noch nicht', { halt: 'begin:files' }], ['Datei halb übertragen', { halt: 'finish:files' }], ['Datei steht, Rest nicht', { haltNach: 'finish:files' }], ['alles steht, Abschluss fehlt', { halt: 'finish:settings', nach: 1 }]]) await t.test('D Absturz beim Schreiben: ' + was, async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await strich(page, 20, 'Orange');
      await page.evaluate(h => { window.__ablage = { ...h, ruf: [] }; void window.WFPNativeVault.withStorage(s => s.flush()); }, halt); await page.waitForFunction(() => window.__ablage.steht);
      assert.equal((await platz(page)).length, 1, 'solange nicht bestätigt, bleibt der Zwischenplatz gültig');
      await g.toeten(); page = await g.starten(); assert.deepEqual(await farben(page, id), ['Gelb', 'Orange']); await flush(page); assert.deepEqual(await imTresor(page, id), ['Gelb', 'Orange']); await beiLeer(page); assert.deepEqual(await namen(page), ['Musterbrief'], 'keine zweite Fassung'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('E Hintergrund: gelöscht wird erst, was bestätigt geschrieben ist; danach ist auch der Schlüssel weg', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); assert.equal(await schluesselDa(page), true);
      const hinten = v => page.evaluate(v => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v }); document.dispatchEvent(new Event('visibilitychange')); }, v);
      await page.evaluate(() => { window.__ablage = { halt: 'finish:files', ruf: [] }; }); await hinten('hidden'); await page.waitForFunction(() => window.__ablage.steht); await page.waitForTimeout(300);
      assert.equal((await platz(page)).length, 1, '„versucht“ zählt nicht'); await g.toeten(); const p2 = await g.starten(); assert.deepEqual(await farben(p2, id), ['Gelb']); await flush(p2);
      await p2.evaluate(id => window.__wfpdf.oeffneDok(id), id); await p2.waitForFunction(() => document.querySelector('.pm-lage')); await strich(p2, 20, 'Blau'); await p2.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
      await beiLeer(p2); assert.deepEqual(await imTresor(p2, id), ['Blau', 'Gelb']); for (let i = 0; i < 40 && await schluesselDa(p2); i++) await p2.waitForTimeout(100); assert.equal(await schluesselDa(p2), false, 'leer: Schlüssel weggeworfen'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  /* Langsamer Rechner: der Strich braucht 4 s, bis er im Tresor steht. So lange gehört der Schlüssel noch zu ihm; danach muss er trotzdem weg, ohne dass
     jemand die App noch einmal versteckt oder sperrt. „rechnen“ = bis die geänderte Datei fertig ist, „schreiben“ = das Schreiben in den Tresor. */
  const schluesselWert = page => idb(page, 'ProbeTresor', 'k').then(l => l.find(x => x.key === '!zwischen')?.text);   // derselbe, nicht nur irgendeiner: mit einem neuen wäre das Wartende unlesbar
  for (const wo of ['rechnen', 'schreiben']) await t.test('9 Hintergrund, ' + wo + ' dauert 4 s: der Schlüssel bleibt, solange etwas wartet, und geht danach von selbst', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); const vorher = await schluesselWert(page); assert.ok(vorher);
      await page.evaluate(wo => { const bremsen = (o, k) => { const f = o[k]; o[k] = async (...a) => { if (window.__los && !window.__gebremst) { window.__gebremst = true; await new Promise(r => { window.__weiter = r; }); } return f.apply(o, a); }; };
        if (wo === 'rechnen') bremsen(window, 'WPPDateiMitText'); else bremsen(window.Capacitor.Plugins.WorkflowVault, 'finish'); window.__los = true; }, wo);
      void strich(page, 20, 'Blau').catch(() => {}); if (wo === 'rechnen') await page.waitForFunction(() => window.__gebremst);   // jetzt liegt er versiegelt im Notstand; geschrieben wird erst hinten
      await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
      await page.waitForFunction(() => window.__gebremst); await page.waitForTimeout(4000);
      assert.equal(await schluesselWert(page), vorher, 'solange der Strich wartet, bleibt der Schlüssel');
      await page.evaluate(() => window.__weiter()); await beiLeer(page); for (let i = 0; i < 100 && await schluesselDa(page); i++) await page.waitForTimeout(100);
      assert.equal(await schluesselDa(page), false, 'nach dem Ende des Wartenden: Schlüssel weggeworfen'); assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb']); assert.deepEqual(g.fehler, []);
      // Noch im Hintergrund ändert etwas ein Dokument, nachdem alles aufgeräumt war: es wird gespeichert, und auch der dafür geholte Schlüssel geht wieder
      const geholt = await page.evaluate(async id => { const V = window.Capacitor.Plugins.WorkflowVault, f = V.zwischenSchluessel; let n = 0; V.zwischenSchluessel = async a => { n++; return f(a); }; window.__geholt = () => n; await window.WPPDocAendern(id, d => { d.name = 'Spät umbenannt'; }); return n; }, id); assert.ok(geholt >= 1, 'die späte Änderung holt den Schlüssel');
      for (let i = 0; i < 100 && await schluesselDa(page); i++) await page.waitForTimeout(100); assert.equal(await schluesselDa(page), false, 'späte Änderung im Hintergrund: auch der neue Schlüssel geht'); assert.deepEqual(await namen(page), ['Spät umbenannt']); await page.waitForTimeout(1500); assert.ok(await page.evaluate(() => window.__geholt()) <= geholt + 2, 'danach ist Ruhe');
      // Wieder vorn: der nächste Strich bekommt einen neuen Schlüssel und kommt an
      await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
      await strich(page, 30, 'Rosa'); assert.equal(await schluesselDa(page), true, 'neuer Schlüssel'); await g.toeten(); const p2 = await g.starten(); assert.deepEqual(await farben(p2, id), ['Blau', 'Gelb', 'Rosa']);
    } finally { await g.ende(); }
  });

  const sperren = async page => { await page.evaluate(() => window.WFPNativeVault.manage()); await page.click('.native-vault-dialog [data-vault="lock"]'); await page.waitForFunction(() => document.documentElement.dataset.wfpVaultLocked !== undefined, null, { timeout: 40000 }); };
  await t.test('F Sperren während des Wartens: erst schreiben, dann nichts mehr da, auch kein Schlüssel; scheitert das Schreiben, wird trotzdem gesperrt, gesagt, was wartet, und nach dem Entsperren nachgetragen', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await sperren(page);
      assert.deepEqual(await platz(page), []); assert.equal(await schluesselDa(page), false); assert.deepEqual(await imTresor(page, id), ['Gelb']); assert.equal(await page.locator('#nativeWartetNoch').count(), 0);
      const entsperren = async () => { await page.click('.native-vault-dialog [data-vault="unlock"]'); await g.bereit(); };
      await entsperren(); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 20, 'Rosa');
      await page.evaluate(() => { window.__ablage.fehler = 'finish:files'; }); await sperren(page); await page.waitForSelector('#nativeWartetNoch');
      assert.match(await page.textContent('#nativeWartetNoch'), /^Noch nicht im Tresor: „Musterbrief“ \(\d+\.\d+\., \d\d:\d\d\)\. Liegt verschlüsselt auf diesem Gerät und wird nach dem Entsperren nachgetragen\.$/);
      assert.equal(await page.evaluate(() => window.Capacitor.Plugins.WorkflowVault.state({}).then(s => s.unlocked)), false, 'Sperren wird nie verweigert');
      const [e] = await platz(page), roh = Buffer.from(e.roh).toString('latin1'); for (const x of ['%PDF', GEHEIM, 'Erfundenes']) assert.ok(!roh.includes(x) && !e.text.includes(x), 'nur Verschlüsseltes: ' + x);
      assert.equal(await page.evaluate(() => window.Capacitor.Plugins.WorkflowVault.zwischenSchluessel({}).then(() => 'offen', f => f.code)), 'VAULT_LOCKED', 'gesperrt gibt es keinen Schlüssel');
      // Falsches Passwort (die Hülle weist ab, auch zweimal): die Ablage bleibt zu, der wartende Stand unberührt
      await page.evaluate(() => { window.__ablage.fehler = ''; const V = window.Capacitor.Plugins.WorkflowVault, recht = V.unlock; let n = 0; window.__falsch = () => n; V.unlock = async a => { if (++n <= 2) throw { code: 'VAULT_PASSWORD', message: 'VAULT_PASSWORD' }; return recht(a); }; });
      for (const n of [1, 2]) { await page.click('.native-vault-dialog [data-vault="unlock"]'); await page.waitForFunction(n => window.__falsch() === n, n); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => window.WFPNativeVault.gate.blocked), true, 'bleibt zu'); assert.deepEqual((await platz(page)).map(x => Buffer.from(x.roh).toString('latin1')), [roh], 'falsches Passwort: nichts angerührt'); }
      await entsperren(); assert.deepEqual(await farben(page, id), ['Gelb', 'Rosa'], 'nachgetragen'); await flush(page); assert.deepEqual(await imTresor(page, id), ['Gelb', 'Rosa']); await beiLeer(page);
    } finally { await g.ende(); }
  });

  await t.test('G Ablagewechsel: nur, wenn alles im alten Tresor steht; danach kein Rest und kein Schlüssel der alten Ablage', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); const wechseln = async () => { await page.evaluate(async () => { await window.WFPNativeVault.selectLocation(await window.Capacitor.Plugins.WorkflowVault.state({ location: 'zwei' })); }); };
      await page.evaluate(() => { window.__ablage.fehler = 'finish:files'; }); await wechseln(); await page.click('.native-vault-dialog [data-vault="confirm"]');
      await page.waitForFunction(() => /Erst muss alles gespeichert sein/.test(document.querySelector('.native-vault-dialog')?.textContent || '')).catch(() => { throw new Error('Umzug nicht abgelehnt: „Erst muss alles gespeichert sein“ fehlt'); }); assert.equal(await imTresor(page, id, 'zwei!'), null, 'nichts umgezogen'); assert.equal((await platz(page)).length, 1, 'der Stand wartet weiter');
      await page.evaluate(() => { window.__ablage.fehler = ''; }); await page.click('.native-vault-dialog [data-vault="unlock"]'); await g.bereit(); assert.deepEqual(await farben(page, id), ['Gelb']);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 20, 'Blau');
      await wechseln(); await Promise.all([page.waitForEvent('load', { timeout: 60000 }), page.click('.native-vault-dialog [data-vault="confirm"]')]);
      await page.waitForTimeout(1500); await g.bereit();   // danach lädt die App einmal für die Einstellungen der neuen Ablage neu
      assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb'], 'alter Tresor vollständig'); assert.deepEqual(await imTresor(page, id, 'zwei!'), ['Blau', 'Gelb'], 'neuer Tresor vollständig'); assert.deepEqual((await platz(page)).filter(x => x.key.startsWith('vault-probe|')), []); assert.equal(await schluesselDa(page), false);
    } finally { await g.ende(); }
  });

  await t.test('H Zwischenplatz voll oder Gerät fast voll: jede Datei geht wie bisher direkt in den Tresor', async () => {
    // Der Browser bricht den Vorgang ab (Speicher voll) oder put wirft gleich (Arbeitsspeicher knapp): beides darf nur zum direkten Weg führen
    for (const art of ['Abbruch', 'Wurf']) { const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(art => { const p = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'dateien' && art === 'Wurf') throw new DOMException('voll', 'QuotaExceededError'); const r = p.apply(this, a); if (this.name === 'dateien') this.transaction.abort(); return r; }; }, art);
      await strich(page, 10, 'Gelb'); assert.deepEqual(await imTresor(page, id), ['Gelb'], 'voll: aufgelöst erst, wenn es im Tresor steht'); assert.deepEqual(await platz(page), []); assert.deepEqual(g.fehler, [], art + ': kein unbehandelter Seitenfehler');
    } finally { await g.ende(); } }
    // Echt: der Browser hat für diese App wirklich keinen Platz mehr
    let g = await geraet(), page = await g.starten(); try {
      const cdp = await page.context().newCDPSession(page), belegt = await page.evaluate(() => navigator.storage.estimate().then(x => x.usage)); await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(u.url).origin, quotaSize: belegt + 1048576 });
      const r = await page.evaluate(async () => { const p = window.WFPVaultZwischen.create({ bridge: window.Capacitor.Plugins.WorkflowVault, location: 'probe', vaultId: 'vault-probe' }); return p.merken('voll', 's', [null], { bytes: new Uint8Array(20 * 1048576), texte: null }).then(() => 'abgelegt', e => e.name); });
      assert.equal(r, 'QuotaExceededError', 'der Browser meldet es als Abbruch'); assert.deepEqual(await platz(page), []); assert.deepEqual(g.fehler, [], 'echt voll: kein Seitenfehler');
    } finally { await g.ende(); }
    g = await geraet({ frei: 1.5e9 }); page = await g.starten(); try { const id = await einlesen(page); await strich(page, 10, 'Rosa'); assert.deepEqual(await imTresor(page, id), ['Rosa'], 'unter 2 GB frei: direkt'); assert.deepEqual(await platz(page), []); } finally { await g.ende(); }
  });

  await t.test('I Geräteschlüssel verloren: der Tresor gilt, Dokument und Uhrzeit werden genannt, gelöscht erst auf Tipp, danach geht es normal weiter', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau');
      await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const t = o.result.transaction('k', 'readwrite'); t.objectStore('k').put('kaputt', '!zwischen'); t.oncomplete = () => { o.result.close(); ja(); }; }; }));
      await g.toeten(); page = await g.starten(); await page.waitForSelector('#nativeVerloren[open]'); const text = await page.textContent('#nativeVerloren');
      assert.match(text, /„Musterbrief“ \(\d+\.\d+\., \d\d:\d\d\)/); assert.equal(text.split('Musterbrief').length, 2, 'einmal genannt, auch wenn Datei und Angaben fehlen'); assert.match(text, /Es gilt der Stand im Tresor, er ist unversehrt/); assert.equal((await platz(page)).length, 1, 'noch nichts gelöscht'); assert.deepEqual(await farben(page, id), ['Gelb']);
      await page.evaluate(async id => { const b = await window.WFP.DB.getFile(id); await window.WFP.DB.dateiMitText(id, b, await window.WFP.DB.get('texte', id)); }, id); assert.equal((await platz(page)).length, 1, 'bis dahin geht jede Änderung direkt in den Tresor, nichts ungefragt ersetzt');
      assert.equal(await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const r = o.result.transaction('k').objectStore('k').get('!zwischen'); r.onsuccess = () => { o.result.close(); ja(r.result); }; }; })), 'kaputt', 'Schlüssel ungefragt ersetzt'); assert.deepEqual(await imTresor(page, id), ['Gelb']);
      await page.click('#nativeVerloren [data-vault="verlorenOk"]'); await page.waitForFunction(() => !document.getElementById('nativeVerloren')); assert.deepEqual(await platz(page), []);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa'); assert.equal((await platz(page)).length, 1, 'mit neuem Schlüssel'); await g.toeten(); page = await g.starten(); assert.deepEqual(await farben(page, id), ['Gelb', 'Rosa']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('J Alle in der App sehen den wartenden Stand: Datei, Text, Listen; Bedeutungs-Vektoren des alten Stands gelten nicht mehr; Löschen räumt auch den Zwischenplatz', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(id => window.WFP.DB.put('vektoren', { id: id + '#0', docId: id, v: [1] }), id); await flush(page); await strich(page, 10, 'Gelb');
      const r = await page.evaluate(async id => { const D = window.WFP.DB, b = await D.getFile(id), gleich = x => x.length === b.length && x.every((v, i) => v === b[i]); const alle = await D.all('files'), t = await D.get('texte', id);
        return { eins: gleich((await D.get('files', id)).bytes), alle: alle.filter(f => f.id === id).length === 1 && gleich(alle.find(f => f.id === id).bytes), keys: (await D.keys('files')).filter(k => k === id).length, text: JSON.stringify(t || null), texte: (await D.all('texte')).filter(x => x.id === id).length, vek: (await D.all('vektoren')).length + (await D.keys('vektoren')).length, stand: await D.istStand(id, b), fremd: await D.istStand(id, new Uint8Array([1])) }; }, id);
      assert.deepEqual({ ...r, text: undefined }, { eins: true, alle: true, keys: 1, text: undefined, texte: r.text === 'null' ? 0 : 1, vek: 0, stand: true, fremd: false }); assert.equal((await platz(page)).length, 1);
      await page.evaluate(async id => { await window.WFP.DB.del('docs', id); await window.WFP.DB.del('files', id); }, id); await beiLeer(page); await flush(page); assert.equal(await imTresor(page, id), null); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('K Gelöschte Seiten überleben nicht im Zwischenplatz: weder im Eintrag noch nach Absturz und Einspielen', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page, 3); await strich(page, 10, 'Gelb'); await page.evaluate(id => window.WPPDokument.seitenAnwenden([{ quelle: 0, dreh: 0 }, { quelle: 2, dreh: 0 }], id), id);
      // Text einer Seite steht in ihrem Inhaltsstrom als Hex; gesucht wird in ALLEN Objekten der Datei, nicht nur in den Seiten
      await page.evaluate(() => { window.__reste = async (bytes, wort) => { const p = await PDFLib.PDFDocument.load(bytes), hex = [...wort].map(c => c.charCodeAt(0).toString(16).padStart(2, '0')).join('').toUpperCase(); let n = 0; for (const [, o] of p.context.enumerateIndirectObjects()) if (o instanceof PDFLib.PDFRawStream) { try { const t = new TextDecoder('latin1').decode(PDFLib.decodePDFRawStream(o).decode()); if (t.includes(hex) || t.includes(wort)) n++; } catch { /* Bild */ } } return n; }; });
      const inhalt = () => page.evaluate(async GEHEIM => { const p = window.WFPVaultZwischen.create({ bridge: window.Capacitor.Plugins.WorkflowVault, location: 'probe', vaultId: 'vault-probe' }), l = await p.lesen(); return Promise.all(l.map(async x => ({ seiten: JSON.stringify(x.inhalt.texte), da: await window.__reste(x.inhalt.bytes, GEHEIM + '1'), weg: await window.__reste(x.inhalt.bytes, GEHEIM + '2') }))); }, GEHEIM);
      const texte = bytes => page.evaluate(async id => { const p = await window.pdfjsLib.getDocument({ data: (await window.WFP.DB.getFile(id)).slice(0) }).promise, aus = []; for (let i = 1; i <= p.numPages; i++) aus.push((await (await p.getPage(i)).getTextContent()).items.map(x => x.str).join('')); return aus; }, id);
      // Eine gelöschte Seite nimmt auch das aufgehobene Original mit (PDF ohne Reste, Fassung 7): alles steht gleich im Tresor. Danach zwei Striche: wieder EIN Eintrag
      await beiLeer(page); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 20, 'Blau'); await strich(page, 30, 'Rosa');
      const e = await inhalt(); assert.equal(e.length, 1, 'ein Eintrag je Dokument, der neueste'); assert.ok(!e[0].seiten.includes(GEHEIM + '2'), 'Text der gelöschten Seite nicht im Eintrag'); assert.deepEqual([e[0].da, e[0].weg], [1, 0], 'auch nicht als Rest in der PDF');
      const t1 = await texte(); assert.equal(t1.length, 2); assert.ok(!t1.join().includes(GEHEIM + '2'));
      await g.toeten(); page = await g.starten(); assert.deepEqual(await texte(), t1); await flush(page); await beiLeer(page);
      assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('O Während der Tresor schreibt, wartet der nächste Strich nicht darauf; steht ein anderes Schreiben an, liest die App erst danach', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb');
      await page.evaluate(() => { window.__ablage = { halt: 'finish:files', ruf: [] }; void window.WFPNativeVault.withStorage(s => s.flush()); }); await page.waitForFunction(() => window.__ablage.steht);
      const fertig = await Promise.race([strich(page, 20, 'Blau').then(() => true), page.waitForTimeout(8000).then(() => false)]); assert.equal(fertig, true, 'der zweite Strich ist gesichert, obwohl der Tresor noch am ersten schreibt');
      assert.deepEqual(await farben(page, id), ['Blau', 'Gelb']); assert.equal((await platz(page)).length, 1);
      await g.toeten(); page = await g.starten(); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb'], 'nach einem Absturz mitten darin beide da'); await flush(page); assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb']);
      // Reihenfolge: gesammelte Datei wird gerade geschrieben, danach ersetzt sie jemand direkt – ein Lesen nach diesem Auftrag sieht den neuen Stand
      const gleich = await page.evaluate(async id => { const DB = window.WFP.DB, b = await DB.getFile(id), t = await DB.get('texte', id), neu = new TextEncoder().encode('%PDF-neu'); await DB.dateiMitText(id, b, t); const f = window.WFPNativeVault.withStorage(s => s.flush()); await new Promise(r => setTimeout(r, 0)); const p = DB.put('files', { id, bytes: neu }); const x = await DB.get('files', id); await p; await f; const y = await DB.get('files', id); await DB.dateiMitText(id, b, t); return [x.bytes.length, y.bytes.length, neu.length]; }, id);
      assert.deepEqual(gleich, [8, 8, 8], 'nach einem anderen Schreiben gilt dessen Stand'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('L Angenommene, noch nicht gespeicherte Striche liegen im Tresor-Betrieb verschlüsselt und kommen nach einem Absturz wieder', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(() => { const L = PDFLib.PDFDocument; L.load = () => new Promise(() => {}); void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 10, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Orange'); });
      let l = []; for (let i = 0; i < 50 && !l.length; i++) { await page.waitForTimeout(100); l = await idb(page, 'WPPStricheNotstand1', 'schritte'); } assert.equal(l.length, 1); assert.ok(l[0].roh, 'versiegelt'); assert.ok(!l[0].text.includes('Erfundenes') && !Buffer.from(l[0].roh).toString('latin1').includes('Erfundenes'));
      await g.toeten(); page = await g.starten(); for (let i = 0; i < 100 && (await farben(page, id)).length < 1; i++) await page.waitForTimeout(100); assert.deepEqual(await farben(page, id), ['Orange']); for (let i = 0; i < 50 && (await idb(page, 'WPPStricheNotstand1', 'schritte')).length; i++) await page.waitForTimeout(100); assert.deepEqual(await idb(page, 'WPPStricheNotstand1', 'schritte'), []); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('P Schlüssel weg: auch ein wartender Strich wird genannt und geht erst mit „Verwerfen“; ein gelöschtes Dokument nimmt seine versiegelten Striche mit', async () => {
    const g = await geraet(); let page = await g.starten(); const schritte = () => idb(page, 'WPPStricheNotstand1', 'schritte'), haengen = async () => { await page.evaluate(() => { PDFLib.PDFDocument.load = () => new Promise(() => {}); void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 10, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Orange'); }); for (let i = 0; i < 50 && !(await schritte()).length; i++) await page.waitForTimeout(100); assert.equal((await schritte()).length, 1); };
    try {
      const id = await einlesen(page); await haengen(); await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const t = o.result.transaction('k', 'readwrite'); t.objectStore('k').put('kaputt', '!zwischen'); t.oncomplete = () => { o.result.close(); ja(); }; }; }));
      await g.toeten(); page = await g.starten(); await page.waitForSelector('#wppGeblieben'); const text = await page.textContent('#wppGeblieben'); assert.match(text, /„Musterbrief“/); assert.match(text, /Der Schlüssel dafür ist nicht mehr da/); assert.equal((await schritte()).length, 1, 'noch nicht gelöscht'); assert.equal(await page.locator('#wppGeblieben [data-gb-nochmal]').isVisible(), false, 'noch einmal versuchen hülfe nicht');
      await page.click('#wppGeblieben [data-gb-weg]'); for (let i = 0; i < 50 && (await schritte()).length; i++) await page.waitForTimeout(100); assert.deepEqual(await schritte(), []);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await haengen(); await page.evaluate(id => window.WFP.DB.del('docs', id), id); for (let i = 0; i < 50 && (await schritte()).length; i++) await page.waitForTimeout(100); assert.deepEqual(await schritte(), [], 'mit dem Dokument weg'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('Q Genanntes Unlesbares löschen: nur genau dieser Stand; ein neuerer bleibt, und ein guter Schlüssel wird nicht ersetzt', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau');
      await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPTresorZwischen1'); o.onsuccess = () => { const t = o.result.transaction('dateien', 'readwrite'), s = t.objectStore('dateien'), r = s.getAll(); r.onsuccess = () => { for (const x of r.result) { new Uint8Array(x.daten)[50] ^= 1; s.put(x); } }; t.oncomplete = () => { o.result.close(); ja(); }; }; }));
      const schluessel = () => idb(page, 'ProbeTresor', 'k').then(l => l.find(x => x.key === '!zwischen')?.text); const vorher = await schluessel(); assert.ok(vorher);
      await g.toeten(); page = await g.starten(); await page.waitForSelector('#nativeVerloren[open]');
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa'); const neu = await platz(page); assert.equal(neu.length, 2, 'der unlesbare Eintrag wird nicht ersetzt, der neue liegt daneben');
      await page.click('#nativeVerloren [data-vault="verlorenOk"]'); await page.waitForFunction(() => !document.getElementById('nativeVerloren')); assert.equal((await platz(page)).length, 1, 'der neuere Stand bleibt'); assert.equal(await schluessel(), vorher, 'der Schlüssel ist gut und bleibt');
      await g.toeten(); page = await g.starten(); assert.equal(await page.locator('#nativeVerloren').count(), 0); assert.deepEqual(await farben(page, id), ['Gelb', 'Rosa']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('R Tresor zu, Entsperren gescheitert: ein Strich steht nie lesbar auf der Platte, die Person erfährt es, nach dem Entsperren ist er da', async () => {
    const g = await geraet(), page = await g.starten(), schritte = () => idb(page, 'WPPStricheNotstand1', 'schritte'); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await sperren(page);
      await page.evaluate(() => { const V = window.Capacitor.Plugins.WorkflowVault, recht = V.unlock; let n = 0; V.unlock = async a => { if (!n++) throw { code: 'VAULT_PASSWORD', message: 'VAULT_PASSWORD' }; return recht(a); }; window.__falsch = () => n; });
      await page.click('.native-vault-dialog [data-vault="unlock"]'); await page.waitForFunction(() => window.__falsch() === 1); await page.waitForTimeout(400);
      await page.evaluate(() => { const P = PDFLib.PDFDocument, f = P.load; window.__weiter = null; const warten = new Promise(r => { window.__weiter = r; }); P.load = async function (...a) { await warten; return f.apply(P, a); }; });
      await page.evaluate(() => { void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 20, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Blau'); }); await page.waitForSelector('#nativeNurImSpeicher');
      assert.match(await page.textContent('#nativeNurImSpeicher'), /^Noch nicht gesichert: 1 Markierung\(en\)\. Sie stehen nur im Arbeitsspeicher, weil die Ablage zu ist\. Bitte entsperren/);
      await page.waitForTimeout(500); assert.deepEqual((await schritte()).map(x => x.text), [], 'nichts lesbar abgelegt');
      // Entsperrt, aber das Speichern hängt: jetzt liegt er versiegelt im Notstand
      await page.click('.native-vault-dialog [data-vault="unlock"]'); await g.bereit(); let l = []; for (let i = 0; i < 60 && !l.length; i++) { await page.waitForTimeout(100); l = await schritte(); } assert.equal(l.length, 1, 'nachversiegelt'); assert.ok(l[0].roh && !l[0].text.includes('Highlight') && !l[0].text.includes('Blau'), 'versiegelt: ' + l[0].text.slice(0, 200));
      await page.evaluate(() => window.__weiter()); for (let i = 0; i < 100 && (await farben(page, id)).length < 2; i++) await page.waitForTimeout(100); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb']); for (let i = 0; i < 50 && (await schritte()).length; i++) await page.waitForTimeout(100); assert.deepEqual(await schritte(), []); assert.equal(await page.locator('#nativeNurImSpeicher').count(), 0);
    } finally { await g.ende(); }
  });

  await t.test('S Eingespielt bei wenig Speicher: der alte Eintrag geht weg, später keine überflüssige Kopie', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau'); assert.equal((await platz(page)).length, 1); await g.toeten();
      page = await g.starten({ frei: 1.5e9 }); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb']); assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb'], 'direkt in den Tresor'); await beiLeer(page);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa'); await flush(page); await g.toeten();
      page = await g.starten(); assert.deepEqual(await namen(page), ['Musterbrief'], 'keine Kopie'); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb', 'Rosa']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('T Die Reihenfolge der Aufrufe zählt: erst groß, sofort danach klein', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page);
      const r = await page.evaluate(async id => { const DB = window.WFP.DB, t = await DB.get('texte', id), gross = new Uint8Array(12 * 1048576).fill(7), klein = new TextEncoder().encode('%PDF klein'), noch = new TextEncoder().encode('%PDF danach!'), lang = async () => (await DB.getFile(id)).length;
        const a = DB.dateiMitText(id, gross, t), b = DB.dateiMitText(id, klein, t); const gleich = await lang(); await Promise.all([a, b]); const nachher = await lang(); await window.WFPNativeVault.withStorage(s => s.flush()); const tresor = await lang();
        const c = DB.dateiMitText(id, gross, t), d = DB.putFile(id, noch); await Promise.all([c, d]); await window.WFPNativeVault.withStorage(s => s.flush()); return [gleich, nachher, tresor, await lang()]; }, id);
      assert.deepEqual(r, [10, 10, 10, 12], 'der spätere Aufruf gilt'); await beiLeer(page);
    } finally { await g.ende(); }
  });

  await t.test('T1 Löschen während eines Strichs lässt keine Datei zurück', async () => {
    const g = await geraet(), page = await g.starten(); try {
      for (const ms of [0, 3, 8, 15, 30, 60, 120]) {
        const neu = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page);
        await page.evaluate(async ([id, ms]) => { void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 30, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Blau').catch(() => {}); await new Promise(r => setTimeout(r, ms)); await window.WFP.DB.del('docs', id); await window.WFP.DB.del('files', id); }, [neu, ms]);
        await page.waitForTimeout(1200); await flush(page); assert.deepEqual((await idb(page, 'ProbeTresor', 'k')).map(x => x.key).filter(k => k.includes(neu)), [], 'nach ' + ms + ' ms gelöscht: nichts bleibt im Tresor'); assert.deepEqual((await platz(page)).filter(x => x.key.includes(neu)), [], 'und nichts im Zwischenplatz');
      }
    } finally { await g.ende(); }
  });

  await t.test('T2 Löschen, während eine Datei in ihrer Folge noch abgelegt wird: danach ist sie trotzdem weg', async () => {
    const g = await geraet(), page = await g.starten(); try {
      const id = await einlesen(page);
      await page.evaluate(async id => { const DB = window.WFP.DB, b = await DB.getFile(id); let weiter; const halt = new Promise(r => { weiter = r; }); const lauf = window.WPPDateiFolge(id, async () => { await halt; await window.WPPDateiMitText(DB, id, b, { id, seiten: [] }); }); await DB.del('docs', id); await DB.del('files', id); weiter(); await lauf; }, id);
      await page.waitForTimeout(800); await flush(page); assert.deepEqual((await idb(page, 'ProbeTresor', 'k')).map(x => x.key).filter(k => k.includes(id)), [], 'keine verwaiste Datei'); assert.deepEqual(await platz(page), []); assert.equal(await page.evaluate(id => window.WFP.DB.getFile(id), id), null);
    } finally { await g.ende(); }
  });

  await t.test('T3 Die aufgehobene Fassung vor der Texterkennung geht beim Löschen mit, auch wenn sie aus einer früheren Sitzung stammt', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(id => window.WFP.DB.put('files', { id: id + '~vorOcr', bytes: new Uint8Array([1, 2, 3]) }), id); await flush(page); await g.toeten();
      page = await g.starten(); await page.waitForTimeout(1000); await page.evaluate(async id => { await window.WFP.DB.del('docs', id); await window.WFP.DB.del('files', id); }, id); await page.waitForTimeout(800); await flush(page);
      assert.deepEqual((await idb(page, 'ProbeTresor', 'k')).map(x => x.key).filter(k => k.includes(id)), [], 'nichts bleibt');
    } finally { await g.ende(); }
  });

  await t.test('U Nur der Seitentext ist neuer (gleiche Datei): auch er wird nach einem Absturz eingespielt', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await page.evaluate(async id => { const DB = window.WFP.DB; await DB.dateiMitText(id, await DB.getFile(id), { id, seiten: [[['Neuer erfundener Text', 1, 1, 9, 2]]] }); }, id); assert.equal((await platz(page)).length, 1);
      await g.toeten(); page = await g.starten(); assert.match(JSON.stringify(await page.evaluate(id => window.WFP.DB.get('texte', id), id)), /Neuer erfundener Text/); await flush(page); await beiLeer(page); assert.deepEqual(await namen(page), ['Musterbrief']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('V Zwei Fenster: das zweite wirft im Hintergrund den Schlüssel nicht weg, solange das erste ihn benutzt', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await beiLeer(page); assert.equal(await schluesselDa(page), true);
      const zwei = await page.context().newPage(); await zwei.addInitScript(ortStellen, 'tresor'); await zwei.addInitScript(VORBEI); await zwei.goto(u.url); await zwei.waitForFunction(() => window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked);
      const hintergrund = p => p.evaluate(async () => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); await new Promise(r => setTimeout(r, 800)); delete document.visibilityState; });
      await hintergrund(zwei); assert.equal(await schluesselDa(page), true, 'Fenster 1 benutzt ihn noch'); await strich(page, 20, 'Blau'); assert.equal((await platz(page)).length, 1);
      await g.toeten(); page = await g.starten(); assert.equal(await page.locator('#nativeVerloren').count(), 0); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb'], 'der bestätigte Strich ist lesbar'); await flush(page); await beiLeer(page); await hintergrund(page); assert.equal(await schluesselDa(page), false, 'allein: weggeworfen'); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('W Zwei Apps am selben Ursprung mit eigenen Namen (WPPSpeicherNamen): keine sieht, was bei der anderen wartet', async () => {
    const g = await geraet(), A = { striche: 'AppA-Striche', zwischen: 'AppA-Zwischen', angaben: 'AppA-Angaben' }; let page = await g.starten({ namen: A }); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await page.evaluate(() => { PDFLib.PDFDocument.load = () => new Promise(() => {}); void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 20, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Orange'); });
      for (let i = 0; i < 50 && !(await idb(page, 'AppA-Striche', 'schritte')).length; i++) await page.waitForTimeout(100); assert.equal((await idb(page, 'AppA-Zwischen', 'dateien')).length, 1);
      const liste = await page.evaluate(() => indexedDB.databases().then(l => l.map(x => x.name))); for (const n of ['WPPStricheNotstand1', 'WPPTresorZwischen1', 'WPPTresorNotstand1']) assert.ok(!liste.includes(n), 'Vorgabe-Name nicht benutzt: ' + n);
      await g.toeten(); page = await g.starten(); await page.waitForTimeout(2500); assert.deepEqual(await farben(page, id), [], 'App B sieht nichts davon'); assert.equal((await idb(page, 'AppA-Zwischen', 'dateien')).length, 1); assert.equal((await idb(page, 'AppA-Striche', 'schritte')).length, 1, 'und löscht nichts');
      await g.toeten(); page = await g.starten({ namen: A }); for (let i = 0; i < 100 && (await farben(page, id)).length < 2; i++) await page.waitForTimeout(100); assert.deepEqual(await farben(page, id), ['Gelb', 'Orange']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('X Abbruch an JEDEM Schritt des Schreibens in den Tresor: nach dem Neustart jeder Strich genau einmal da, keine Kopie, der Tresor vollständig', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 2, 'Gelb'); await page.evaluate(() => { window.__ablage = { ruf: [] }; }); await flush(page); const schritte = await page.evaluate(() => window.__ablage.ruf); assert.ok(schritte.length >= 10, 'Schritte: ' + schritte); let n = 1;
      for (let i = 0; i <= schritte.length; i++) {
        await page.evaluate(id => window.__wfpdf.S.doc?.id === id || window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 2 + 3 * (i + 1), 'Blau'); n++;
        const last = i === schritte.length; await page.evaluate(([i, last]) => { window.__ablage = last ? { haltNach: 'finish:settings', nach: 1, ruf: [] } : { haltBei: i, ruf: [] }; void window.WFPNativeVault.withStorage(s => s.flush()); }, [i, last]); await page.waitForFunction(() => window.__ablage.steht);
        await g.toeten(); page = await g.starten(); assert.equal((await farben(page, id)).length, n, 'Abbruch vor Schritt ' + i + ' (' + (schritte[i] || 'nach dem letzten') + ')'); assert.deepEqual(await namen(page), ['Musterbrief']); await flush(page); assert.equal((await imTresor(page, id)).length, n); await beiLeer(page);
      }
      assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('Y „In den Tresor umziehen …“ mit Wartendem: Datei und Strich ziehen mit, in der alten Ablage bleibt nichts zurück', async () => {
    const g = await geraet(), page = await g.starten({ umzug: true }); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); assert.equal((await platz(page)).length, 1);
      await page.evaluate(() => { void window.WPPDokument.marker.markieren(0, [{ x: 10, y: 20, w: 30, h: 2, text: 'Erfundenes Wort' }], 'Highlight', 'Blau'); window.WFPNativeVault.manage(); });
      await page.locator('#nativeTresorordner button').filter({ hasText: 'In den Tresor umziehen' }).click(); await Promise.all([page.waitForEvent('load', { timeout: 60000 }), page.click('.native-vault-dialog [data-vault="confirm"]')]); await page.waitForTimeout(1500); await g.bereit();
      assert.deepEqual(await imTresor(page, id, 'zwei!'), ['Blau', 'Gelb'], 'neue Ablage vollständig'); assert.deepEqual(await imTresor(page, id), ['Blau', 'Gelb'], 'alte unverändert vollständig'); assert.deepEqual((await platz(page)).filter(x => x.key.startsWith('vault-probe|')), []); assert.equal(await schluesselDa(page), false, 'kein Schlüssel der alten Ablage'); assert.deepEqual(await idb(page, 'WPPStricheNotstand1', 'schritte'), []);
    } finally { await g.ende(); }
  });

  await t.test('Z ersetzen (Notiz beim Tippen): der letzte Entwurf gilt, ganz versiegelt; gelöscht bleibt gelöscht; bei geschlossener Ablage nie lesbar; Offenes aus 1.0.32 wird versiegelt', async () => {
    const g = await geraet(); let page = await g.starten(); const roh = () => idb(page, 'WPPStricheNotstand1', 'schritte'), op = n => ({ aendern: { m: { id: 'erfunden' }, neu: { notiz: 'Geheime Notiz ' + n } } }); try {
      const id = await einlesen(page);
      const nr = await page.evaluate(async ([id, o1, o2, o3]) => { const N = window.WPPStricheNotstand, nr = await N.merken({ k: id, op: o1, wo: [0], seiten: [] }); await N.druck(nr, ['abdruck-erfunden']); void N.ersetzen(nr, { op: o2 }); await N.ersetzen(nr, { op: o3 }); return nr; }, [id, op(1), op(2), op(3)]);
      let l = await roh(); assert.equal(l.length, 1); assert.ok(l[0].roh && !/Geheime|aendern|abdruck-erfunden/.test(l[0].text + Buffer.from(l[0].roh).toString('latin1')), 'ganz versiegelt');
      // Offener Eintrag, wie 1.0.32 ihn schrieb
      await page.evaluate(([id, o]) => new Promise(ja => { const q = indexedDB.open('WPPStricheNotstand1'); q.onsuccess = () => { const t = q.result.transaction('schritte', 'readwrite'); t.objectStore('schritte').add({ ablage: 'vault-probe', sitzung: 'alt', k: id, op: o, wo: [0], seiten: [], druck: ['abdruck-erfunden'] }); t.oncomplete = () => { q.result.close(); ja(); }; }; }), [id, op(9)]);
      const gelesen = await page.evaluate(async () => { const N = window.WPPStricheNotstand; const l = await N.lesen(); return l.map(e => [e.op.aendern.neu.notiz, JSON.stringify(e.druck)]); }); assert.deepEqual(gelesen, [['Geheime Notiz 9', '["abdruck-erfunden"]']], 'eigene Sitzung liest nur Fremdes');
      l = await roh(); assert.equal(l.length, 2); for (const x of l) assert.ok(!/Geheime|aendern|abdruck-erfunden/.test(x.text), 'auch Offenes aus 1.0.32 ist versiegelt: ' + x.text.slice(0, 200));
      // gelöscht bleibt gelöscht, auch wenn ein Entwurf noch unterwegs ist
      await page.evaluate(async ([nr, o]) => { const N = window.WPPStricheNotstand; const p = N.ersetzen(nr, { op: o }); await N.weg([nr]); await p; await N.ersetzen(nr, { op: o }); }, [nr, op(4)]); assert.equal((await roh()).length, 1, 'kein Wiederanlegen');
      await sperren(page); const zu = await page.evaluate(async ([id, o1, o2]) => { const N = window.WPPStricheNotstand, nr = await N.merken({ k: id, op: o1, wo: [0], seiten: [] }); await N.ersetzen(nr, { op: o2 }); return nr; }, [id, op(5), op(6)]); assert.ok(zu < 0); assert.equal((await roh()).length, 1, 'Ablage zu: nichts abgelegt');
      // Ein schon versiegelter Entwurf, bei geschlossener Ablage weitergetippt: zählt im Hinweis, steht nach dem Öffnen versiegelt da
      const fremd = await page.evaluate(() => { window.__fremd = null; return new Promise(ja => { const q = indexedDB.open('WPPStricheNotstand1'); q.onsuccess = () => { const r = q.result.transaction('schritte').objectStore('schritte').getAllKeys(); r.onsuccess = () => { q.result.close(); ja(r.result[0]); }; }; }); });
      await page.evaluate(async ([nr, o1, o2]) => { const N = window.WPPStricheNotstand; void N.ersetzen(nr, { op: o1 }); await N.ersetzen(nr, { op: o2 }); }, [fremd, op(10), op(11)]); await page.waitForFunction(() => /: 2 Markierung/.test(document.getElementById('nativeNurImSpeicher')?.textContent || ''), null, { timeout: 5000 }).catch(() => { throw new Error('Hinweis zählt den wartenden Entwurf nicht mit'); });
      await page.click('.native-vault-dialog [data-vault="unlock"]'); await g.bereit(); for (let i = 0; i < 50 && ((await roh()).length < 2 || await page.locator('#nativeNurImSpeicher').count()); i++) await page.waitForTimeout(100); await page.evaluate(([nr, o]) => window.WPPStricheNotstand.ersetzen(nr, { op: o }), [zu, op(7)]); l = await roh(); assert.equal(l.length, 2); for (const x of l) assert.ok(!/Geheime/.test(x.text));
      await page.evaluate(() => { PDFLib.PDFDocument.load = () => new Promise(() => {}); }); await g.toeten(); page = await g.starten({ still: true }); const danach = await page.evaluate(async () => { const N = window.WPPStricheNotstand; return (await N.lesen()).map(e => e.op.aendern.neu.notiz).sort(); }); assert.deepEqual(danach, ['Geheime Notiz 11', 'Geheime Notiz 7'], 'der letzte Entwurf gilt, auch der bei geschlossener Ablage');
    } finally { await g.ende(); }
  });

  await t.test('2 Offener Strich aus 1.0.32: Schritt und Seiten-Abdruck werden in EINEM Schreibvorgang versiegelt; Absturz direkt danach verliert den Abdruck nicht', async () => {
    const g = await geraet(); let page = await g.starten({ still: true }); try {
      const id = await einlesen(page); await page.evaluate(id => new Promise(ja => { const q = indexedDB.open('WPPStricheNotstand1', 1); q.onupgradeneeded = () => q.result.createObjectStore('schritte', { keyPath: 'nr', autoIncrement: true }); q.onsuccess = () => { const t = q.result.transaction('schritte', 'readwrite'); t.objectStore('schritte').add({ ablage: 'vault-probe', sitzung: 'alt', k: id, op: { rein: [] }, wo: [0], seiten: [], druck: ['abdruck-erfunden'] }); t.oncomplete = () => { q.result.close(); ja(); }; }; }), id);
      const n = await page.evaluate(async () => { let n = 0; const P = IDBObjectStore.prototype, put = P.put; P.put = function (...a) { if (this.name === 'schritte' && ++n > 1) return this.get(1); return put.apply(this, a); }; await window.WPPStricheNotstand.lesen(); return n; }); assert.equal(n, 1, 'genau ein Schreibvorgang');   // jeder weitere ginge verloren (Absturz dazwischen)
      assert.ok(!/abdruck-erfunden|rein/.test((await idb(page, 'WPPStricheNotstand1', 'schritte'))[0].text)); await g.toeten(); page = await g.starten({ still: true });
      assert.deepEqual(await page.evaluate(async () => (await window.WPPStricheNotstand.lesen()).map(e => e.druck)), [['abdruck-erfunden']], 'der Abdruck ist noch da');
      // und bleibt, wenn der Entwurf danach ersetzt wird
      await page.evaluate(async () => { const N = window.WPPStricheNotstand, [e] = await N.lesen(); await N.ersetzen(e.nr, { op: { weg: [] } }); }); assert.deepEqual(await page.evaluate(async () => (await window.WPPStricheNotstand.lesen()).map(e => [Object.keys(e.op), e.druck])), [[['weg'], ['abdruck-erfunden']]]);
    } finally { await g.ende(); }
  });

  /* Zwei Fenster, ein Dokument. „öffnen“: Blau wartet schon, als Fenster 2 aufgeht; „offen“: beide sind offen, bevor jemand malt */
  for (const [wann, wie] of [['wartet beim Öffnen', 'normal'], ['wartet beim Öffnen', 'Absturz'], ['beide offen', 'Absturz']]) await t.test('3 Zwei Fenster, Blau in Fenster 1 (' + wann + '), Rosa in Fenster 2, ' + wie + ': beide bestätigten Striche sind da', async () => {
    const g = await geraet(); let page = await g.starten(); const zweites = async () => { const p = await page.context().newPage(); await p.addInitScript(() => localStorage.setItem('wpp_ocr_v1', 'aus')); await p.addInitScript(VORBEI); await p.addInitScript(ortStellen, 'tresor'); await p.goto(u.url); await p.waitForFunction(() => window.PDFLib && window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked); return p; };
    const auf = async (p, id) => { await p.evaluate(id => window.__wfpdf.oeffneDok(id), id); await p.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('.pm-lage') && !window.__wfpdf.eingang.PRUEF.laufend.size, id); };
    const alle = async p => [...new Set((await p.evaluate(async () => { const aus = []; for (const d of await window.WFP.DB.all('docs')) aus.push(...(await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(d.id), d.pages)).map(m => m.farbe)); return aus; })))].sort(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); let zwei;
      if (wann === 'beide offen') { zwei = await zweites(); await auf(zwei, id); await strich(page, 20, 'Blau'); await strich(zwei, 30, 'Rosa'); } else { await strich(page, 20, 'Blau'); zwei = await zweites(); await auf(zwei, id); assert.deepEqual(await farben(zwei, id), ['Blau', 'Gelb'], 'Fenster 2 zeigt den wartenden Strich'); await strich(zwei, 30, 'Rosa'); }
      if (wie === 'normal') { await flush(page); await flush(zwei); } await g.toeten(); page = await g.starten(); assert.deepEqual(await alle(page), ['Blau', 'Gelb', 'Rosa'], 'nichts still verloren: ' + JSON.stringify(await namen(page))); await flush(page); await beiLeer(page);
    } finally { await g.ende(); }
  });

  await t.test('4 Nach einem Absturz starten zwei Fenster zugleich: jeder Strich einmal da, keine Kopie', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau'); await g.toeten(); page = await g.starten({ warten: false, langsam: true });
      const zwei = await page.context().newPage(); await zwei.addInitScript(ortStellen, 'tresor'); await zwei.addInitScript(VORBEI); // Fenster 2 kennt die Liste schon, bekommt den Schlüssel aber erst nach 8 s; Fenster 1 spielt inzwischen ein und malt weiter
      await zwei.addInitScript(() => { const V = window.Capacitor.Plugins.WorkflowVault, f = V.zwischenSchluessel; V.zwischenSchluessel = async a => { await new Promise(r => setTimeout(r, 8000)); return f(a); }; }); await zwei.goto(u.url); await g.bereit();
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa'); await flush(page); await zwei.waitForFunction(() => window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked);
      await flush(page); await flush(zwei); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb', 'Rosa']); assert.deepEqual(await namen(page), ['Musterbrief'], 'keine Kopie'); assert.deepEqual(await namen(zwei), ['Musterbrief'], 'keine Kopie');
    } finally { await g.ende(); }
  });

  await t.test('5 Nur ein Fenster je Ablage: das zweite wartet mit Hinweis, macht nach dem Schließen von selbst weiter und hat dann jeden Strich', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau');
      const zwei = await page.context().newPage(); await zwei.addInitScript(ortStellen, 'tresor'); await zwei.goto(u.url); await zwei.waitForSelector('#nativeWarten');
      assert.match(await zwei.locator('#nativeWarten').innerText(), /schon in einem anderen Fenster offen\. Schließ das andere Fenster/); assert.equal(await zwei.locator('#nativeWarten button').count(), 0, 'kein „trotzdem öffnen“');
      await zwei.keyboard.press('Escape'); await zwei.waitForTimeout(300); assert.deepEqual(await zwei.evaluate(() => [window.WFPNativeVault.gate.blocked, window.WFPNativeVault.aktiv(), !!document.querySelector('#nativeWarten[open]')]), [true, null, true], 'zu, bis Fenster 1 geht');
      await strich(page, 30, 'Rosa'); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb', 'Rosa'], 'Fenster 1 arbeitet normal weiter');
      await page.close({ runBeforeUnload: false }); await zwei.waitForFunction(() => window.PDFLib && window.WFPNativeVault.aktiv() && !window.WFPNativeVault.gate.blocked);
      assert.equal(await zwei.locator('#nativeWarten').count(), 0, 'Hinweis weg'); assert.deepEqual(await farben(zwei, id), ['Blau', 'Gelb', 'Rosa']); assert.deepEqual(await namen(zwei), ['Musterbrief'], 'keine Kopie'); assert.deepEqual(g.fehler, []);
      /* Neuladen und Sperren geben sie frei: kein Hinweis über sich selbst */
      await zwei.reload(); await zwei.waitForFunction(() => window.WFPNativeVault?.aktiv() && !window.WFPNativeVault.gate.blocked); assert.equal(await zwei.locator('#nativeWarten').count(), 0);
      const haelt = () => zwei.evaluate(async () => (await navigator.locks.query()).held.filter(x => x.name.startsWith('WPPAblageOffen1|')).length); assert.equal(await haelt(), 1);
      await zwei.evaluate(() => { window.WFPNativeVault.manage(); }); await zwei.click('[data-vault=lock]'); await zwei.waitForSelector('[data-vault=unlock]'); assert.equal(await haelt(), 0, 'gesperrt: freigegeben');
      await zwei.click('[data-vault=unlock]'); await zwei.waitForFunction(() => window.WFPNativeVault.aktiv() && !window.WFPNativeVault.gate.blocked); assert.equal(await haelt(), 1);
    } finally { await g.ende(); }
  });

  await t.test('6 Einspielen bricht mehrmals ab: es kommt keine weitere Kopie der PDF dazu; danach alles da und leer', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau'); await g.toeten();
      for (let mal = 1; mal <= 3; mal++) { page = await g.starten({ warten: false, halt: 'finish:files' }); await page.waitForFunction(() => window.__ablage?.steht); assert.equal((await platz(page)).length, 1, mal + '. Abbruch: ein Eintrag, nicht mehr'); await g.toeten(); }
      page = await g.starten(); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb']); await beiLeer(page); assert.deepEqual(await namen(page), ['Musterbrief']);
      /* dasselbe, wenn der Stand als Kopie daneben muss */
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); await strich(page, 30, 'Rosa'); await anderesGeraet(page, id); await g.toeten();
      for (let mal = 1; mal <= 2; mal++) { page = await g.starten({ warten: false, halt: 'finish:files' }); await page.waitForFunction(() => window.__ablage?.steht); assert.equal((await platz(page)).length, 1, 'Kopie, ' + mal + '. Abbruch: ein Eintrag'); await g.toeten(); }
      page = await g.starten(); assert.deepEqual(await namen(page), ['Musterbrief', 'Musterbrief (nicht gesicherter Stand)']); await beiLeer(page); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('7 Einspielen hängt: nach 15 s ein ruhiger Hinweis, die Bibliothek bleibt zu; kommt es doch durch, geht sie auf', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau'); await g.toeten();
      const t0 = Date.now(); page = await g.starten({ warten: false, bremse: 18000 }); await page.waitForSelector('#nativeWarten', { timeout: 40000 }); assert.ok(Date.now() - t0 > 14000, 'nicht früher');
      assert.match(await page.locator('#nativeWarten').innerText(), /Öffnen der Ablage dauert länger.*erst danach geht die Bibliothek auf/); assert.equal(await page.evaluate(() => window.WFPNativeVault.gate.blocked), true, 'ohne Einspielen nie offen'); assert.equal(await page.locator('#nativeWarten button').count(), 0);
      await g.bereit(); assert.equal(await page.locator('#nativeWarten').count(), 0); assert.deepEqual(await farben(page, id), ['Blau', 'Gelb']); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  for (const danach of ['geschrieben', 'Absturz']) await t.test('8 Schreiben scheitert, gesperrt, entsperrt ohne Schlüssel, „Ohne diese Eingaben öffnen“, dasselbe Dokument geändert, ' + danach + ': die wartende Fassung bleibt daneben', async () => {
    const g = await geraet(); let page = await g.starten(); try {
      const spaeter = w => page.evaluate(w => new Promise(ja => { const o = indexedDB.open('ProbeTresor'); o.onsuccess = () => { const t = o.result.transaction('k', 'readwrite'), s = t.objectStore('k'); if (w) s.put(1, '!spaeter'); else s.delete('!spaeter'); t.oncomplete = () => { o.result.close(); ja(); }; }; }), w);
      const id = await einlesen(page); await strich(page, 10, 'Gelb'); await flush(page); await strich(page, 20, 'Blau');
      await page.evaluate(() => { window.__ablage.fehler = 'finish'; }); await sperren(page);   // auch das Journal: steht es, trägt schon sein Aufholen den Stand nach
      await page.waitForSelector('#nativeWartetNoch'); const alt = (await platz(page))[0]; assert.equal((await platz(page)).length, 1);
      await page.evaluate(() => { window.__ablage.fehler = ''; }); await spaeter(true); await page.click('.native-vault-dialog [data-vault="unlock"]'); await page.click('#nativeSpaeter [data-vault="spaeterOhne"]'); await g.bereit(); assert.deepEqual(await farben(page, id), ['Gelb']); await spaeter(false);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(() => document.querySelector('.pm-lage')); const da = async () => { const l = await platz(page); assert.deepEqual(l.find(x => x.key === alt.key)?.roh, alt.roh, 'die wartende Fassung ist unberührt'); return l.length; };
      // Weil auch Angaben dieses Dokuments warten, geht jede Änderung gleich in den Tresor; beim Absturz liegen einen Augenblick lang beide Fassungen da
      if (danach === 'Absturz') { await page.evaluate(() => { window.__ablage = { halt: 'finish:settings', ruf: [] }; }); void strich(page, 30, 'Rosa').catch(() => {}); await page.waitForFunction(() => window.__ablage.steht); assert.equal(await da(), 2, 'die neue daneben'); }
      else { await strich(page, 30, 'Rosa'); await strich(page, 40, 'Orange'); await flush(page); assert.deepEqual(await imTresor(page, id), ['Gelb', 'Orange', 'Rosa']); assert.equal(await da(), 1, 'nur das Geschriebene ist weg'); }
      await g.toeten(); page = await g.starten(); assert.deepEqual(await namen(page), ['Musterbrief', 'Musterbrief (nicht gesicherter Stand)'], 'beide Fassungen da');
      const kopie = await page.evaluate(() => window.WFP.DB.all('docs').then(l => l.find(d => /nicht gesichert/.test(d.name)).id)); assert.deepEqual([await farben(page, id), await farben(page, kopie)].sort(), [['Blau', 'Gelb'], danach === 'Absturz' ? ['Gelb', 'Rosa'] : ['Gelb', 'Orange', 'Rosa']], 'kein Strich fehlt'); await beiLeer(page); assert.deepEqual(g.fehler, []);
    } finally { await g.ende(); }
  });

  await t.test('M Auf dem Datenträger: nach Strich, Sperren und Beenden steht in den Dateien des Zwischenplatzes kein Klartext', async () => {
    const g = await geraet(), page = await g.starten(); try {
      await einlesen(page); await strich(page, 10, 'Gelb'); const e = await platz(page); assert.equal(e.length, 1); const probe = Buffer.from(e[0].roh.slice(100, 140)); await page.waitForTimeout(300);
      // Gegenprobe der Suche selbst: der verschlüsselte Eintrag ist auf der Platte zu finden
      const dateien = async o => { const aus = []; for (const x of await readdir(o, { withFileTypes: true })) { const p = join(o, x.name); if (x.isDirectory()) aus.push(...await dateien(p)); else aus.push(p); } return aus; };
      const suche = async was => { let n = 0; for (const f of (await dateien(g.ordner)).filter(f => /indexeddb/i.test(f))) if ((await readFile(f).catch(() => Buffer.alloc(0))).includes(was)) n++; return n; };
      assert.ok(await suche(probe) > 0, 'die Suche findet den verschlüsselten Eintrag'); assert.equal(await suche(Buffer.from('wpp-mark')), 0, 'die geänderte PDF steht nirgends lesbar auf der Platte');
    } finally { await g.ende(); }
  });
});
