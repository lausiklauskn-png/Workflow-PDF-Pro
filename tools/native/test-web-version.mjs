// Web-Version (WPP-B7, 22.12.2026; docs/WEB-VERSION.md): Bau, Trennung von Workflow PDF Basic auf derselben Adresse, Offline, Modelle bei Bedarf, Update, Bedienung.
// Basic ist der echte Kern unter /Workflow-PDF/, dazu eine erfundene Nachbar-App. TEIL=AB… wählt Teile, PWA=… misst einen anderen Bau (Gegenprobe).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, cp, rm, writeFile, mkdtemp } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { webUmgebung, PWA } from './web-umgebung.mjs';
import { dokumenteEinlesen, umgebung, inDerSeite } from './bibliothek-umgebung.mjs';
import { warteBis } from './warten.mjs';
import { root, digest } from './prepare-web.mjs';
import { preparePwa, VORSATZ, vorratsZahl } from './prepare-pwa.mjs';
after(() => setTimeout(() => process.exit(), 1500).unref());
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b);
const VERSION = JSON.parse(await readFile(join(root, 'package.json'), 'utf8')).version;
const liste = async d => (await readdir(d, { recursive: true, withFileTypes: true })).filter(e => e.isFile()).map(e => join(e.parentPath, e.name)).sort();
const abdruck = async d => { const o = {}; for (const f of await liste(d)) o[f.slice(d.length + 1)] = digest(await readFile(f)); return o; };
const swListen = async d => { const s = await readFile(join(d, 'sw.js'), 'utf8'), z = /SCHALE = (\{.*?\}), MODELLE = (\{.*?\});/.exec(s); return { schale: JSON.parse(z[1]), modelle: JSON.parse(z[2]) }; };

/** Roher Blick auf alles, was die Adresse gespeichert hat – von der Nachbar-Seite aus, dort ist nichts umbenannt. */
async function abzug(u, k, wahl = () => true) {
  const p = await k.newPage(); await p.goto(u.NACH);
  const r = await p.evaluate(async () => {
    const hash = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)), x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
    const wert = async v => v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? 'bytes ' + await hash(v) : v instanceof Blob ? 'blob ' + await hash(await v.arrayBuffer()) : v instanceof CryptoKey ? 'CryptoKey' : Array.isArray(v) ? Promise.all(v.map(wert)) : v && typeof v === 'object' ? Object.fromEntries(await Promise.all(Object.entries(v).map(async ([a, b]) => [a, await wert(b)]))) : v;
    const o = {};
    for (const { name } of await indexedDB.databases()) {
      const db = await new Promise((ja, nein) => { const q = indexedDB.open(name); q.onsuccess = () => ja(q.result); q.onerror = () => nein(q.error); });
      const inhalt = {}; for (const s of db.objectStoreNames) { const st = db.transaction(s).objectStore(s), hol = m => new Promise(ja => { const q = st[m](); q.onsuccess = () => ja(q.result); }); const [a, b] = await Promise.all([hol('getAllKeys'), hol('getAll')]); inhalt[s] = Object.fromEntries(await Promise.all(a.map(async (x, i) => [JSON.stringify(x), JSON.stringify(await wert(b[i]))]))); }
      db.close(); o['db ' + name] = inhalt;
    }
    for (let i = 0; i < localStorage.length; i++) o['ls ' + localStorage.key(i)] = localStorage.getItem(localStorage.key(i));
    for (const n of await caches.keys()) o['vorrat ' + n] = (await (await caches.open(n)).keys()).length;
    for (const r of await navigator.serviceWorker.getRegistrations()) o['dienst ' + new URL(r.scope).pathname] = true;
    return o;
  });
  await p.close(); return Object.fromEntries(Object.entries(r).filter(([n]) => wahl(n)));
}
const istPro = n => n.includes(' ' + VORSATZ) || n === 'dienst /Workflow-PDF-Pro/';
const namen = page => page.evaluate(() => window.__wfpdf.S.docs.map(d => d.name).sort());
const basicWorker = (page) => page.evaluate(async () => { await navigator.serviceWorker.register('sw.js'); await navigator.serviceWorker.ready; });   // auf https meldet Basic ihn selbst an

if (teil('A')) test('A Bau: www bleibt byte-gleich, die Web-Version ist vollständig und trennt zuerst', async () => {
  const www = join(root, 'www'), vorher = await abdruck(www); process.env.WPP_PWA_FREI = '1';
  const dort = await mkdtemp(join(tmpdir(), 'wpp-pwa-')), r = await preparePwa({ out: dort }); delete process.env.WPP_PWA_FREI;
  assert.deepEqual(await abdruck(www), vorher, 'www (Android, Windows) unverändert'); await rm(dort, { recursive: true });
  assert.ok(!Object.keys(vorher).some(p => p.startsWith('native/web/')) && !(await readFile(join(www, 'index.html'), 'utf8')).includes('raum.js'), 'nichts aus native/web in der App');
  const html = await readFile(join(PWA, 'index.html'), 'utf8'), skripte = [...html.matchAll(/<script[^>]*>/g)].map(m => m[0]);
  assert.match(skripte[0], /src="native\/web\/raum\.js\?v=/, 'die Trennung ist das erste Skript'); assert.doesNotMatch(skripte[0], /defer|async|module/); assert.match(skripte[1], /native-demo\.js/);
  assert.match((await readFile(join(PWA, 'sicherheit.html'), 'utf8')).match(/<script[^>]*>/)[0], /raum\.js/, 'auch die Nebenseite mit localStorage');
  const da = await abdruck(PWA), { schale, modelle } = await swListen(PWA), alle = { ...schale, ...modelle };
  for (const [p, h] of Object.entries(alle)) assert.equal(da[p], h, 'Prüfsumme in sw.js: ' + p);
  assert.deepEqual(Object.keys(da).filter(p => !(p in alle)).sort(), ['.nojekyll', 'sw.js', 'version.json'], 'jede Datei steht in einer der Listen');
  for (const [, a] of html.matchAll(/(?:src|href)="((?!https?:|#|data:)[^"?]+)/g)) if (a !== 'impressum.html') assert.ok(a in schale, 'die Seite braucht es sofort, also in der Schale: ' + a);
  const groesse = async l => { let n = 0; for (const p of Object.keys(l)) n += (await readFile(join(PWA, p))).length; return n; };
  assert.ok(await groesse(schale) < 12e6, 'die Schale bleibt klein'); assert.ok(Object.keys(modelle).some(p => p.endsWith('.onnx')) && !Object.keys(schale).some(p => /\.(onnx|traineddata)$/.test(p)), 'Modelle nur bei Bedarf');
  const summen = Object.entries(modelle).filter(([p]) => /onnx|wasm$/.test(p)).map(([, h]) => h); assert.equal(new Set(summen).size, summen.length, 'kein Modell doppelt');
  const m = JSON.parse(await readFile(join(PWA, 'manifest.webmanifest'), 'utf8')), b = JSON.parse(await readFile(join(root, 'upstream/workflow-pdf/manifest.webmanifest'), 'utf8'));
  assert.equal(m.id, '/Workflow-PDF-Pro/'); assert.notEqual(m.id, b.id); assert.notEqual(m.name, b.name); assert.equal(m.start_url, './'); assert.equal(m.scope, './');
  assert.notEqual(da['icons/icon-512.png'], digest(await readFile(join(root, 'upstream/workflow-pdf/icons/icon-512.png'))), 'eigenes Symbol neben Basic');
  const v = JSON.parse(await readFile(join(PWA, 'version.json'), 'utf8')); assert.equal(v.version, VERSION); assert.ok(html.includes(`content="${VERSION}" data-cache="${v.cache}"`)); assert.equal(v.cache, 'wpp-web-v' + vorratsZahl(VERSION));
  assert.ok(vorratsZahl('1.0.33') > vorratsZahl('1.0.32') && vorratsZahl('1.1.0') > vorratsZahl('1.0.999') && r.version === VERSION);
});

if (teil('B')) test('B Basic und Nachbar bleiben unberührt, was Pro auch tut – und umgekehrt', async t => {
  const u = await webUmgebung(t), k = await u.profil();
  const n = await k.newPage(); await n.goto(u.NACH);
  await n.evaluate(async () => { localStorage.setItem('nachbar_v1', 'bleibt'); await (await caches.open('private-brain-v91')).put('./x', new Response('bleibt')); await (await caches.open('transformers-cache')).put('./modell', new Response('bleibt')); await navigator.serviceWorker.register('sw.js'); await new Promise(r => { const q = indexedDB.open('Nachbar', 1); q.onupgradeneeded = () => q.result.createObjectStore('a').put('bleibt', 1); q.onsuccess = () => { q.result.close(); r(); }; }); });
  await n.close();
  const b = await u.oeffne(k, u.BAS); await basicWorker(b); await dokumenteEinlesen(b, ['Basic Muster A', 'Basic Muster B']);
  await b.waitForFunction(() => window.SbkimStorage || document.querySelector('#siegel-platz')?.firstElementChild, null, { timeout: 20000 }).catch(() => {});
  await b.evaluate(() => { const w = window.__wfpdf; w.EINST.schluessel = { mistral: 'erfunden-basic' }; w.einstSpeichern(); }); await b.waitForTimeout(1500); await b.close();
  const vorher = await abzug(u, k); assert.ok(Object.keys(vorher['db WorkflohPDF1'].docs).length === 2 && vorher['ls wfpdf_einst_v1'].includes('erfunden-basic') && !Object.keys(vorher).some(istPro), 'Ausgangslage');

  const p = await u.oeffne(k); await u.bedient(p);
  assert.deepEqual(await namen(p), [], 'Pro beginnt leer, sieht Basic nicht'); assert.deepEqual(await p.evaluate(() => [JSON.stringify(localStorage).includes('basic'), JSON.stringify(window.__wfpdf.EINST).includes('basic'), localStorage.getItem('nachbar_v1'), localStorage.nachbar_v1 ?? null, 'nachbar_v1' in localStorage, Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)).filter(n => n === 'nachbar_v1' || localStorage.getItem(n) === null)]), [false, false, null, null, false, []], 'localStorage: nichts Fremdes zu lesen');
  await dokumenteEinlesen(p, ['Pro Muster A', 'Pro Muster B', 'Pro Muster C']);
  await p.evaluate(async () => { const w = window.__wfpdf; w.EINST.sortierung = 'name'; w.einstSpeichern(); await window.WPPDocAendern(w.S.docs[0].id, d => { d.name = 'Pro umbenannt'; }); });
  // Aufräumer des Kerns („alles“) und der Demo: treffen nur Eigenes
  assert.deepEqual(await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistrations(); return [r.map(x => new URL(x.scope).pathname), (await caches.keys()).filter(n => !n.startsWith('schale-')), (await indexedDB.databases()).filter(d => /Nachbar|:/.test(d.name)).length, await caches.has('private-brain-v91'), await caches.match(new URL('/nachbar/x', location.href)).then(x => x === undefined)]; }), [['/Workflow-PDF-Pro/'], [], 0, false, true]);
  await p.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const d of ['WorkflohPDFStapel1', 'Nachbar']) await new Promise(r => { const q = indexedDB.deleteDatabase(d); q.onsuccess = q.onerror = q.onblocked = r; }); sessionStorage.clear(); });
  await Promise.all([p.waitForNavigation(), p.evaluate(() => window.WFPDemo.oeffnen())]); await u.fertig(p); await warteBis(p, () => window.__wfpdf.S.docs.length >= 10, null, { frist: 60000 });
  await Promise.all([p.waitForNavigation(), p.evaluate(() => window.WFPDemo.verlassen())]); await u.fertig(p);
  assert.deepEqual((await namen(p)).length, 3); assert.deepEqual(p.__fehler, []); await p.waitForTimeout(800); await p.close();
  const danach = await abzug(u, k);
  assert.deepEqual(Object.fromEntries(Object.entries(danach).filter(([x]) => !istPro(x))), vorher, 'Basic und Nachbar: jeder Eintrag wie vorher, nichts dazu');
  const pro = Object.keys(danach).filter(istPro); for (const x of ['db wpp-web:WorkflohPDF1', 'db wpp-web:WPP-Demo-v1:WorkflohPDF1', 'ls wpp-web:wfpdf_einst_v1']) assert.ok(pro.includes(x), 'liegt im eigenen Raum: ' + x);

  // Umgekehrt: Basic arbeitet und lädt sich mit ⟳ neu. Seit Kern 1.2.14 räumt es dabei nur Eigenes weg (vorher alle Vorräte und Worker der Adresse).
  const vorratPro = await k.newPage(); await vorratPro.goto(u.PRO); await u.fertig(vorratPro); await u.bedient(vorratPro); await vorratPro.close();
  const doks = a => Object.fromEntries(Object.entries(a).filter(([x]) => istPro(x) && /^(db|ls) /.test(x))), proVor = doks(danach);
  const b2 = await u.oeffne(k, u.BAS); assert.deepEqual(await namen(b2), ['Basic Muster A', 'Basic Muster B']); await dokumenteEinlesen(b2, ['Basic Muster D']);
  await Promise.all([b2.waitForNavigation(), b2.evaluate(() => document.getElementById('btnNeu').click())]); await u.fertig(b2, false); await b2.close();
  const nach2 = await abzug(u, k); assert.deepEqual(doks(nach2), proVor, 'Pro-Daten unberührt von Basic');
  const dienste = a => Object.keys(a).filter(x => /^(vorrat|dienst) /.test(x) && !/workfloh-pdf-v|\/Workflow-PDF\/$/.test(x)).sort(), erwartet = ['dienst /Workflow-PDF-Pro/', 'dienst /nachbar/', 'vorrat private-brain-v91', 'vorrat transformers-cache'];
  assert.deepEqual(dienste(nach2).filter(x => !x.startsWith('vorrat ' + VORSATZ)), erwartet, '⟳ von Basic lässt Worker und Vorräte von Pro und Nachbar stehen'); assert.equal(dienste(nach2).filter(x => x.startsWith('vorrat ' + VORSATZ + 'schale-')).length, 1, 'die Schale von Pro liegt noch da');
  { u.f.aus = true; const q = await u.oeffne(k); assert.equal((await namen(q)).length, 3, 'Pro startet gleich danach ohne Netz'); await q.close(); u.f.aus = false; }
  // Ein fremder Aufräumer (so war Basic bis 1.2.13): alle Vorräte und Worker der Adresse weg – die Dokumente bleiben, Pro füllt sich wieder.
  { const q = await k.newPage(); await q.goto(u.NACH); await q.evaluate(async () => { for (const n of await caches.keys()) await caches.delete(n); for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); }); await q.close(); }
  assert.deepEqual(doks(await abzug(u, k)), proVor, 'auch dann bleiben die Pro-Daten');
  const p2 = await u.oeffne(k); assert.deepEqual((await namen(p2)).length, 3); await u.bedient(p2); u.f.aus = true; await p2.reload(); await u.fertig(p2); assert.equal((await namen(p2)).length, 3, 'nach einem fremden Aufräumer wieder offline'); u.f.aus = false; await k.close();
});

if (teil('C')) test('C Lässt sich der Speicher nicht trennen, startet die App nicht', async t => {
  const u = await webUmgebung(t);
  for (const [was, sperre] of [['Datenbank', () => Object.freeze(IDBFactory.prototype)], ['localStorage', () => Object.defineProperty(window, 'localStorage', { value: window.localStorage, configurable: false, writable: false })], ['Vorräte', () => Object.freeze(CacheStorage.prototype)]]) {
    const k = await u.profil(); await k.addInitScript(sperre); const p = await k.newPage(); await p.goto(u.PRO, { waitUntil: 'commit' }); await p.waitForTimeout(1500);   // die Seite hält das Laden an, „load“ kommt nie
    assert.match(await p.evaluate(() => document.body.innerText), /nicht sicher von anderen Apps trennen/, was); assert.equal(await p.evaluate(() => typeof window.__wfpdf + typeof window.WFPDemo), 'undefinedundefined', was + ': kein Skript der App läuft');
    assert.deepEqual(Object.keys(await abzug(u, k)), [], was + ': nichts angelegt'); await k.close();
  }
});

if (teil('D')) test('D Offline-Start; Modelle erst bei Bedarf, geprüft, danach ohne Netz', async t => {
  const u = await webUmgebung(t), k = await u.profil(), { modelle } = await swListen(PWA);
  const p = await u.oeffne(k); await u.bedient(p); await p.waitForTimeout(1500);
  const geholt = () => u.f.holen.map(x => x.p.replace('/Workflow-PDF-Pro/', '')).filter(x => x in modelle);
  assert.deepEqual(geholt(), [], 'beim ersten Start kein Modell geladen');   // vor dem Einlesen: danach holt die Prüfung auf versteckte Anweisungen mit Absicht die Texterkennung
  await dokumenteEinlesen(p, ['Offline Muster']); assert.deepEqual(geholt().filter(x => !x.startsWith('vendor/tesseract/')), [], 'nach dem Einlesen höchstens die Texterkennung');
  u.f.aus = true; await p.reload(); await u.fertig(p); assert.deepEqual(await namen(p), ['Offline Muster']);
  await p.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await p.waitForSelector('#seiten canvas'); assert.deepEqual(p.__fehler, []);
  const neu = await u.oeffne(k); assert.equal(await neu.evaluate(() => document.querySelector('meta[name=wfp-version]').content), VERSION, 'auch ein neues Fenster startet ohne Netz'); await neu.close(); u.f.aus = false;
  // Verfälschtes Modell: abgelehnt und nicht abgelegt
  const M = 'vendor/tesseract/lang/deu.traineddata', hol = m => p.evaluate(async m => { const r = await fetch(m); return { s: r.status, n: (await r.arrayBuffer()).byteLength }; }, m), echt = await readFile(join(PWA, M));
  u.f.verfaelschen.set(M, Buffer.concat([echt.subarray(1), Buffer.from('x')])); assert.equal((await hol(M)).s, 502, 'falsche Prüfsumme');
  const liegt = async () => { const q = await k.newPage(); await q.goto(u.NACH); const n = await q.evaluate(async ([v, m]) => (await (await caches.open(v)).keys()).filter(r => r.url.includes(m)).length, [VORSATZ + 'modelle-v1', M]); await q.close(); return n; };   // nur dieses Modell: die Prüfung beim Öffnen darf ihre eigenen schon geholt haben
  assert.equal(await liegt(), 0); u.f.verfaelschen.clear();
  assert.deepEqual(await hol(M), { s: 200, n: echt.length }); assert.equal(await liegt(), 1);
  const lesen = () => p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 900; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 900, 200); x.fillStyle = '#000'; x.font = '48px Arial'; x.fillText('Musterstadt 2026', 60, 120);
    if (!window.Tesseract) await new Promise((ja, nein) => { const s = document.createElement('script'); s.src = 'vendor/tesseract/tesseract.min.js'; s.onload = ja; s.onerror = nein; document.head.append(s); }); const a = q => new URL(q, document.baseURI).href;
    const w = await Tesseract.createWorker('deu', 1, { workerPath: a('vendor/tesseract/worker.min.js'), corePath: a('vendor/tesseract/'), langPath: a('vendor/tesseract/lang'), gzip: false, cacheMethod: 'none' }); const r = await w.recognize(c); await w.terminate(); return r.data.text.trim(); });
  assert.match(await lesen(), /Musterstadt 2026/); u.f.aus = true; await p.reload(); await u.fertig(p); assert.match(await lesen(), /Musterstadt 2026/, 'einmal geladen, danach ohne Netz'); await k.close();
});

/** Eine spätere Fassung aus dem fertigen Bau: höhere Version, eine geänderte Datei. */
async function spaeter(t, version = '9.9.9', aendern = null) {
  const dort = await mkdtemp(join(tmpdir(), 'wpp-www-')), out = await mkdtemp(join(tmpdir(), 'wpp-pwa-')); t.after(async () => { await rm(dort, { recursive: true, force: true }); await rm(out, { recursive: true, force: true }); });
  await cp(join(root, 'www'), dort, { recursive: true }); await writeFile(join(dort, 'native/native.css'), await readFile(join(dort, 'native/native.css'), 'utf8') + '\n/* später */\n'); if (aendern) await aendern(dort);
  process.env.WPP_PWA_FREI = '1'; try { await preparePwa({ www: dort, out, version }); } finally { delete process.env.WPP_PWA_FREI; }
  // Gegenprobe: dieselbe Sabotage auch im Worker der späteren Fassung (Aufräumen und Wiederverwenden laufen dort)
  if (process.env.SABOTAGE_SW) { const [a, b] = JSON.parse(process.env.SABOTAGE_SW), f = join(out, 'sw.js'); await writeFile(f, (await readFile(f, 'utf8')).replace(a, () => b)); }
  return out;
}
/* Eigene Frist mit Auskunft: was die Probe zuletzt tat und was der Server zuletzt auslieferte */
const mitFrist = (ms, fn) => async t => { let u = null, uhr; const wache = new Promise((_, nein) => { uhr = setTimeout(() => nein(new Error('steht nach ' + ms / 1000 + ' s. Zuletzt: ' + (u?.f.spur.join(' → ') || 'noch keine Seite') + ' · geholt: ' + JSON.stringify(u?.f.holen.slice(-6)))), ms); }); wache.catch(() => {});
  try { await Promise.race([fn(t, x => (u = x)), wache]); } finally { clearTimeout(uhr); } };
if (teil('E')) test('E Update: Fähnchen, erst ganz geladen, dann umgeschaltet; Dokument, Eingabe und Modelle bleiben', mitFrist(240000, async (t, merke) => {
  const u = merke(await webUmgebung(t)), k = await u.profil(), ver = p => p.evaluate(() => document.querySelector('meta[name=wfp-version]').content);
  u.f.maxAge = 0;   // ohne den Zwischenspeicher des Browsers: jede Datei, die der Worker nicht wiederverwendet, kommt sichtbar vom Server
  let p = await u.oeffne(k); await dokumenteEinlesen(p, ['Update Muster', 'Zweites Muster']); await u.bedient(p); await p.evaluate(() => fetch('vendor/tesseract/lang/deu.traineddata').then(r => r.arrayBuffer()).then(() => 1));
  assert.equal(await p.locator('#updateFahne').isVisible(), false, 'aktuell: kein Fähnchen');
  const neu = await spaeter(t);
  // Kaputte Auslieferung: alte Fassung läuft weiter, auch nach Neuladen
  const pfade = () => [...new Set(u.f.holen.map(x => x.p.replace('/Workflow-PDF-Pro/', '')))].sort(), { modelle } = await swListen(PWA), modelleVorher = pfade().filter(x => x in modelle);
  assert.ok(modelleVorher.includes('vendor/tesseract/lang/deu.traineddata')); u.f.pwa = neu; u.f.holen.length = 0; u.f.verfaelschen.set('assets/db.js', Buffer.from('kaputt')); u.f.verfaelschen.set('native/native.css', Buffer.from('kaputt'));
  await p.evaluate(() => { document.getElementById('btnNeu').click(); }); await p.waitForFunction(() => /ließ sich nicht laden/.test(document.getElementById('toast').textContent), null, { timeout: 30000 });
  assert.equal(await ver(p), VERSION); await p.reload(); await u.fertig(p); assert.equal(await ver(p), VERSION, 'nie halb neu'); u.f.verfaelschen.clear();
  // Fähnchen kommt von selbst (kurz nach dem Start) und führt um
  await p.waitForSelector('#updateFahne:not([hidden])', { timeout: 10000 }); assert.equal((await p.locator('#updateFahne').innerText()).trim(), 'Update 9.9.9');
  const zweit = await u.oeffne(k);
  await p.evaluate(() => { const w = window.__wfpdf; return w.oeffneDok(w.S.docs.find(d => d.name === 'Update Muster').id); }); await p.waitForSelector('#seiten canvas'); await p.locator('#edName').fill('Update Muster getippt');
  const weg = p.waitForNavigation({ timeout: 40000 }), weg2 = zweit.waitForNavigation({ timeout: 40000 }); await p.evaluate(() => document.getElementById('updateFahne').click());
  // Bleibt das Umschalten aus (einmal in der CI, Lauf 51312754536), sagt die Probe, woran es hing.
  const lage = async (x, w) => { try { return w + ' ' + JSON.stringify(await x.evaluate(async () => { const r = (await navigator.serviceWorker.getRegistrations())[0]; return { toast: document.getElementById('toast')?.textContent, laedt: r?.installing?.state, wartet: r?.waiting?.state, aktiv: r?.active?.state, hintergrund: window.ProHintergrund?.aktiv?.(), fassung: document.querySelector('meta[name=wfp-version]').content }; })); } catch (e) { return w + ' ' + e.message; } };
  await Promise.all([weg, weg2]).catch(async e => { throw new Error(e.message + ' · ' + await lage(p, 'Fenster 1') + ' · ' + await lage(zweit, 'Fenster 2') + ' · zuletzt geholt: ' + JSON.stringify(u.f.holen.slice(-5))); }); await u.fertig(p); await u.fertig(zweit);
  assert.equal(await ver(p), '9.9.9'); assert.equal(await ver(zweit), '9.9.9', 'das zweite Fenster zieht mit');
  await p.waitForFunction(() => window.__wfpdf.S.doc?.name === 'Update Muster getippt', null, { timeout: 10000 });
  assert.deepEqual((await namen(p)), ['Update Muster getippt', 'Zweites Muster']);
  const geholt = pfade().filter(x => !(x in modelle));
  assert.deepEqual(geholt.filter(x => !['index.html', 'native/native.css', 'sw.js', 'version.json'].includes(x)), [], 'nur Geändertes geladen'); assert.ok(geholt.includes('native/native.css'));
  // Modelle dürfen dazukommen (die Prüfung beim Öffnen liest das Dokument zum ersten Mal), ein schon geladenes nie ein zweites Mal
  assert.deepEqual(pfade().filter(x => modelleVorher.includes(x)), [], 'kein Modell zweimal geladen');
  u.f.aus = true; await p.reload(); await u.fertig(p); assert.equal(await ver(p), '9.9.9'); assert.equal((await p.evaluate(() => fetch('vendor/tesseract/lang/deu.traineddata').then(r => r.status))), 200, 'das Modell liegt noch da'); u.f.aus = false;
  const a = await abzug(u, k); u.f.aus = true; assert.equal(Object.keys(a).filter(x => x.startsWith('vorrat ' + VORSATZ + 'schale-')).length, 1, 'alte Schale weg');
  // ohne Netz: ⟳ sagt es und lässt alles, wie es ist
  await p.evaluate(() => { document.getElementById('btnNeu').click(); }); await p.waitForFunction(() => /ließ sich nicht laden/.test(document.getElementById('toast').textContent)); await p.waitForTimeout(500); assert.equal(await ver(p), '9.9.9'); assert.deepEqual(p.__fehler, []); await k.close();
}));
if (teil('X')) test('X Update auf einer Leitung, die steht: nach der Frist sagt die App es, die alte Fassung läuft weiter, und der nächste Tipp lädt', mitFrist(180000, async (t, merke) => {
  const u = merke(await webUmgebung(t)), k = await u.profil(), ver = p => p.evaluate(() => document.querySelector('meta[name=wfp-version]').content); u.f.maxAge = 0;
  const p = await u.oeffne(k); await u.bedient(p); const neu = await spaeter(t), sw = await readFile(join(neu, 'sw.js'), 'utf8'); assert.equal(sw.split('const STILLE = 30000;').length, 2); await writeFile(join(neu, 'sw.js'), sw.replace('const STILLE = 30000;', 'const STILLE = 1000;'));
  u.f.pwa = neu; u.f.stockt.add('native/native.css'); await p.evaluate(() => document.getElementById('btnNeu').click());
  await p.waitForFunction(() => /ließ sich nicht laden/.test(document.getElementById('toast').textContent), null, { timeout: 30000 }); assert.equal(await ver(p), VERSION); assert.ok(u.f.holen.filter(x => x.p.endsWith('native/native.css')).length >= 3, 'mehrmals versucht');
  u.f.stockt.clear(); const weg = p.waitForNavigation({ timeout: 40000 }); await p.evaluate(() => document.getElementById('btnNeu').click()); await weg; await u.fertig(p); assert.equal(await ver(p), '9.9.9'); assert.deepEqual(p.__fehler, []); await k.close();
}));

if (teil('F')) test('F Bedienung: keine App-Stellen, keine toten Knöpfe, ehrliche Texte in vier Sprachen', async t => {
  const u = await webUmgebung(t);
  for (const [lang, breite] of [['de', 360], ['de', 1280], ['en', 360], ['ru', 360], ['ar', 360]]) {
    const k = await u.profil({ breite, hoehe: 740 }), wo = lang + ' ' + breite; const s = await k.newPage(); await s.goto(u.NACH); await s.evaluate(([v, l]) => localStorage.setItem(v + 'wfpdf_sprache_v1', JSON.stringify({ lang: l })), [VORSATZ, lang]); await s.close();
    const p = await u.oeffne(k); await p.click('#wppMehr'); await p.waitForTimeout(200); let alles = await p.evaluate(() => document.body.innerText + [...document.querySelectorAll('[title],[aria-label]')].filter(e => e.offsetWidth).map(e => ' ' + e.title + ' ' + e.ariaLabel).join('\n')); await p.keyboard.press('Escape');
    for (const a of await p.evaluate(() => window.WPPEinstellungen.abschnitte())) {
      await p.evaluate(a => window.WPPEinstellungen.zeigen(a), a); await p.waitForTimeout(150);
      await p.evaluate(() => document.querySelectorAll('#modals .dlg [data-pro-info][aria-expanded="false"], #modals .dlg .pro-info[aria-expanded="false"]').forEach(b => b.click())); await p.waitForTimeout(60);
      alles += '\n' + await p.evaluate(() => document.querySelector('#modals .dlg').innerText);
      assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('#modals .dlg [data-wpp-zustand="offen"]')].filter(e => e.offsetWidth).map(e => e.innerText)), [], wo + ': kein roter Pflicht-Schritt, den es im Web nicht gibt (' + a + ')');
    }
    const funde = alles.match(/.{0,60}(Tresor|[Vv]ault|[Сс]ейф|الخزنة|Android|APK|Workfloh).{0,40}/g); assert.deepEqual([...new Set(funde || [])], [], wo + ': App-Stellen'); assert.match(alles, { de: /im Speicher dieses Browsers/, en: /this browser’s storage/, ru: /памяти этого браузера/, ar: /تخزين هذا المتصفح/ }[lang], wo);
    if (lang === 'de') { assert.match(alles, /verschleiert abgelegt/); assert.match(alles, /In der Sicherung der Web-Version sind sie nicht enthalten/); assert.match(alles, /Ton geht an den Hersteller des Browsers/); }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, wo + ': kein Querrollen'); assert.deepEqual(p.__fehler, []); await k.close();
  }
  // Kacheln: jede tut etwas; Tresor gibt es nicht; „Installieren“ nennt die richtige App
  const k = await u.profil({ breite: 1000 }), p = await u.oeffne(k); await p.click('#wppMehr'); const ids = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-wpp-k]')].map(e => e.dataset.wppK))]);
  assert.ok(!ids.includes('tresor')); for (const i of ['install', 'neu', 'sichern', 'demo', 'einst', 'stapel', 'scan']) assert.ok(ids.includes(i), i);
  await p.locator('[data-wpp-k="install"]:visible').first().click(); await p.waitForTimeout(300); const inst = await p.evaluate(() => document.querySelector('#modals .dlg').innerText); assert.match(inst, /Workflow PDF Pro öffnen/); assert.doesNotMatch(inst, /Workfloh/);
  await k.close();
  // Copilot: der Schlüssel liegt im Web nirgends
  const k2 = await u.profil(), q = await u.oeffne(k2); await inDerSeite(q, () => window.WPPCopilot.auf({ tafel: 'schluessel' })); await q.waitForSelector('[data-tafel="schluessel"]'); await q.click('[data-c="anleitung"]'); assert.match(await q.locator('[data-anleitung]').innerText(), /nirgends abgelegt/);
  await q.fill('[name="schluessel"]', 'sk-' + 'ant-' + 'erfunden-0000000000000000000000000000000000000000'); const eu = q.locator('[name="eu"]'); if (await eu.count()) await eu.check(); await q.locator('[data-cform="schluessel"] [type="submit"]').click(); await q.waitForTimeout(600);
  assert.ok(!JSON.stringify(await abzug(u, k2)).includes('erfunden-0000') && !('ls ' + VORSATZ + 'wpp_ki_schluessel_v1' in await abzug(u, k2)), 'kein Schlüssel im Speicher'); await k2.close();
});

// Was der Datenschutz-Text über die Maske sagt, am laufenden Stand geprüft: „Mit KI übersetzen“ verdeckt wirklich, und eine Sprache ohne Regeln geht ohne Ja nicht hinaus
const MASKE_SAETZE = ['auch in den Namen von Dokumenten und Ordnern', 'Ohne Zustimmung geht dieser Text nicht hinaus', 'Angaben zu Gesundheit, Pflegegrad oder Religion können lesbar mitgehen', 'Mit KI übersetzen: Auch hier', 'Die App fragt vor jedem Auftrag', 'Lässt sich die Maske nicht laden, geht nichts hinaus'];
async function maskeWirkt(p, text) {
  for (const x of MASKE_SAETZE) assert.ok(text.includes(x), 'fehlt: ' + x); assert.doesNotMatch(text, /beim ersten Mal je Anbieter/, 'Felderkennung fragt bei jedem Auftrag');
  const kern = await readFile(join(root, 'upstream/workflow-pdf/assets/app.js'), 'utf8'); assert.match(kern, /'Seiten als Bild an die KI senden\?'[\s\S]{0,420}\$\{JE_AUFTRAG\}/); assert.match(kern, /schluessel: EINST\.schluessel\[EINST\.anbieter\], modell: EINST\.uebModell\[EINST\.anbieter\], maske \}/, 'Übersetzen bekommt die Maske');
  const { spracheMitRegeln } = await import('../../native/pro-copilot-fremd.mjs'), namen = { en: 'Englisch', ru: 'Russisch', uk: 'Ukrainisch', pl: 'Polnisch', tr: 'Türkisch', fr: 'Französisch', es: 'Spanisch', it: 'Italienisch' }, regeln = /MIT_REGELN = new Set\(\[([^\]]+)\]/.exec(await readFile(join(root, 'native/pro-copilot-fremd.mjs'), 'utf8'))[1].match(/[a-z]{2}/g).filter(x => x !== 'de');
  assert.equal(typeof spracheMitRegeln, 'function'); assert.deepEqual([...regeln].sort(), Object.keys(namen).sort(), 'Sprachen mit Regeln'); assert.ok(text.includes('für Deutsch, ' + 'Englisch, Russisch, Ukrainisch, Polnisch, Türkisch, Französisch, Spanisch und Italienisch'));
  const namenVon = await p.evaluate(async () => { const r = await WFP.kiMaske.verdecken(['Ordner „Berit Osterloh“, Dokument „Osterloh Steuer 2026“, Ordner „Strom“'], { zweck: 'seiten', von: 'de', nach: 'en' }); return r.sperre ? 'Sperre: ' + r.sperre : r.texte.join(' '); });
  assert.doesNotMatch(namenVon, /Berit|Osterloh/, 'Namen von Ordnern und Dokumenten gehen durch die Maske: ' + namenVon); assert.match(namenVon, /Steuer 2026“, Ordner „Strom“/, 'nur der Name ist verdeckt: ' + namenVon);
  const deutsch = await p.evaluate(async () => { if (!WFP.kiMaske) return ['ohne Maske']; const r = await WFP.kiMaske.verdecken(['Sehr geehrte Frau Mara Testfeld,', 'Ihre Kundennummer 4711998877 bei der Stadtwerke Musterstadt GmbH. Zahlen Sie bitte 84,20 EUR bis zum 15.01.2027.'], { zweck: 'seiten', von: 'de', nach: 'en' }); return r.sperre ? ['Sperre: ' + r.sperre] : r.texte; });
  assert.doesNotMatch(deutsch.join(' '), /Testfeld|4711998877|ohne Maske|Sperre/, deutsch.join(' ')); assert.match(deutsch.join(' '), /84,20 EUR/);
  const fremd = p.evaluate(async () => { const r = await WFP.kiMaske.verdecken(['Geachte mevrouw Testveld, wij hebben uw brief ontvangen en wij zullen u zo snel mogelijk een antwoord sturen. Met vriendelijke groet, de gemeente.'], { zweck: 'seiten', von: 'nl', nach: 'de' }); return [r.texte.length, !!r.sperre]; });
  await p.locator('[data-sprache="nein"]').click({ timeout: 10000 }); assert.deepEqual(await fremd, [0, true], 'ohne Ja geht nichts hinaus');
}
/* „Im Netz antworten“ nur im eigenen Netz: derselbe Satz in App und Web-Version, belegt an native-netz.js (Verhalten: test-netz.mjs) */
const NETZ_SAETZE = ['nur im eigenen Netz des Nutzers', 'Im öffentlichen Netz antwortet die App nie, auch nicht mit Dateinamen', 'Wie in Abschnitt 4f', 'Stellt der Nutzer dort selbst eine Frage, ist deren Text für alle lesbar'];
if (teil('V')) test('V Datenschutz: der Pro-Abschnitt steht auf der Seite und stimmt mit dem Code überein; Vorlesen nur mit Stimmen vom Gerät', async t => {
  const u = await webUmgebung(t), k = await u.profil({ breite: 360 }), d = await k.newPage(); await d.goto(u.PRO + 'impressum.html'); const text = await d.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  for (const x of ['api.anthropic.com', 'Anthropic PBC (USA)', 'Bilder werden nicht verdeckt', 'Grenzen der Maske', 'jsDelivr', 'Hugging Face', 'bei Chrome an Google', 'nur im Arbeitsspeicher', 'auch der Copilot benutzt ihn dann', 'eine technische Sperre zwischen diesen Apps ist das nicht', ...NETZ_SAETZE]) assert.ok(text.includes(x), 'fehlt: ' + x);
  assert.equal(await d.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); assert.equal(await d.locator('#pro').count(), 1); assert.doesNotMatch(text, /als App \(Android und Windows\)|api\.github\.com|ML Kit/, 'nichts aus der App'); await d.close();
  assert.match(text, /Klartext in der Web-Version sagt, gilt für Workflow PDF Pro nicht/); assert.match(text, /noch nicht abgelegte Stapel .{0,30}liegen unverschlüsselt/);
  const m = await u.oeffne(k); await maskeWirkt(m, text); await m.close();
  // Zahlen und Adressen aus dem Code
  const S = await import('../../native/sprachkern/spracherkennung.mjs'), ki = await readFile(join(root, 'native/pro-copilot-ki.mjs'), 'utf8');
  assert.ok(text.includes(S.STUFEN_FOLGE.map(x => S.mb(S.ladeGroesse(x))).join(', ').replace(/, (\d+)$/, ' oder $1') + ' MB'), 'Modellgrößen'); assert.equal(S.QUELLE.host, 'https://huggingface.co/'); assert.match(S.TRANSFORMERS_URL, /^https:\/\/cdn\.jsdelivr\.net\//); assert.deepEqual([...S.GOOGLE_VORZUG], ['ps']);
  assert.deepEqual([...new Set([...ki.matchAll(/https:\/\/[a-z.]+/g)].map(m => m[0]))], ['https://api.anthropic.com'], 'ein einziges Ziel');
  // „Auf dem Gerät“ gewählt, aber kein Modell geladen: nichts geht von selbst an den Browser-Hersteller, erst der Tipp auf „Diesmal Browser“
  assert.match(text, /wechselt nicht von selbst zur Spracherkennung des Browsers.{0,40}„Diesmal Browser“/); assert.doesNotMatch(text, /hört wieder die Spracherkennung/);
  const kd = await u.profil(); await kd.addInitScript(() => { window.__hoert = 0; window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { window.__hoert++; } stop() { this.onend?.(); } abort() { this.onend?.(); } }; });
  const pd = await u.oeffne(kd); await pd.evaluate(() => { localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify({ weg: 'geraet', stufe: 'klein', jeSprache: {} })); }); await pd.reload(); await pd.waitForFunction(() => window.WPPSprache && window.WPPSprache.E().weg === 'geraet'); await pd.locator('#bibMic').click();
  const wahl = pd.getByRole('button', { name: 'Diesmal Browser' }); await wahl.waitFor({ timeout: 10000 }); assert.equal(await pd.evaluate(() => window.__hoert), 0, 'nicht von selbst'); await wahl.click(); await pd.waitForFunction(() => window.__hoert === 1, null, { timeout: 5000 }); await kd.close();
  // Netz-Stimmen (localService false) werden nie benutzt
  await k.addInitScript(() => { const s = [{ name: 'Google Deutsch', lang: 'de-DE', voiceURI: 'netz', localService: false, default: true }, { name: 'Gerät Deutsch', lang: 'de-DE', voiceURI: 'geraet', localService: true, default: true }]; window.__s = s; window.__g = []; Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => window.__s, speak: x => window.__g.push(x.voice && x.voice.voiceURI), cancel() {}, addEventListener() {} } }); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; });
  const p = await u.oeffne(k); assert.deepEqual(await p.evaluate(() => [WPPVorlesen.stimmen().map(v => v.voiceURI), WPPVorlesen.lesen('Guten Tag', 1), window.__g]), [['geraet'], true, ['geraet']]);
  assert.deepEqual(await p.evaluate(() => { window.__s = window.__s.filter(v => !v.localService); return [WPPVorlesen.moeglich(), WPPVorlesen.lesen('Guten Tag', 2), window.__g.length]; }), [false, false, 1], 'nur Netz-Stimmen: nichts wird vorgelesen'); await k.close();
});

if (teil('W')) test('W Datenschutz in der App: je Plattform nur, was dort stimmt, belegt am Code; der Text des Kerns bleibt', async t => {
  const u = await umgebung(t), lies = async (ua, breite = 360) => { const k = await u.browser.newContext({ userAgent: ua, viewport: { width: breite, height: 740 } }), p = await k.newPage(), f = []; p.on('pageerror', e => f.push(e.message)); await p.goto(u.url + 'impressum.html'); const x = await p.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true); assert.deepEqual(f, []); await k.close(); return x; };
  const A = await lies('Mozilla/5.0 (Linux; Android 14; SM-T860; wv) Chrome/140'), W = await lies('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Edg/140', 1280), X = await lies('Probe');
  const beide = [...NETZ_SAETZE, 'höchstens einmal je Stunde', 'Anthropic PBC (USA)', 'Bilder werden nicht verdeckt', 'Hugging Face', 'Arbeitsverzeichnis unverschlüsselt', 'kurzer Textauszug', 'Sie sind auch in der Sicherung enthalten'], android = ['Server des Betreibers (family-projekt.de)', 'Google-Sprachmodelle (ML Kit)', 'automatischer Sicherung ausgenommen', 'Fehlt das Sprachpaket'], win = ['Microsoft WebView2', 'api.github.com'];
  for (const x of beide) assert.ok(A.includes(x) && W.includes(x), x); for (const x of android) assert.ok(A.includes(x) && !W.includes(x), x); for (const x of win) assert.ok(W.includes(x) && !A.includes(x), x); for (const x of [...android, ...win]) assert.ok(X.includes(x), 'unbekannte Plattform: beides sichtbar: ' + x);
  for (const x of ['in diesem Browser', 'Arbeitsspeicher, bis das Fenster']) assert.ok(!A.includes(x) && !W.includes(x), 'Web-Text in der App: ' + x);
  // Belege
  const q = p => readFile(join(root, p), 'utf8'), upd = await q('native/native-updates.js'), man = await q('android/app/src/main/AndroidManifest.xml');
  assert.match(upd, /STUNDE=60\*60\*1000/); assert.match(await q('windows/bridge/capacitor-tauri.js'), /https:\/\/api\.github\.com\/repos/);
  assert.match(man, /android:allowBackup="false"/); assert.match(man, /update\.basis" android:value="https:\/\/family-projekt\.de\//); assert.match(man, /update\.schluessel" android:value="[^"]{40,}"/, 'Update-Server eingerichtet – ohne Schlüssel fragte Android GitHub, dann den Text ändern'); assert.match(upd, /if\(sw\)\{try\{const r=await srv\.pruefen\(\)/); assert.match(await q('android/app/build.gradle'), /mlkit:translate/); assert.match(await q('native/native-tresorordner.js'), /auszug:text/);
  assert.match(await q('native/native-ki-anschluss.js'), /wpp_ki_schluessel_v1/); assert.match(await q('native/native-sicherung.js'), /Meine Angaben/);
  const { page } = await u.seite({ app: true, breite: 1000 }); await maskeWirkt(page, A); assert.ok(W.includes(MASKE_SAETZE[0]));
  for (const x of ['Es bleibt dort auch, wenn die Ablage gesperrt ist', 'Ein Stapel, der noch nicht abgelegt oder verworfen ist']) assert.ok(A.includes(x) && W.includes(x), x); assert.match(await q('native/native-vault.js'), /auch, wenn er gesperrt ist\./); assert.ok(A.includes('mit gewählter Ablage verschlüsselt, ohne gewählte Ablage')); assert.match(await q('native/native-vault.js'), /klarStapelZu:\['Ein Stapel, den du noch nicht abgelegt oder verworfen hast, liegt dort verschlüsselt/); await page.close();
  // Web: ein Schlüssel aus „KI-Felderkennung“ liegt offen da, und der Copilot sagt es
  const w = await webUmgebung(t), k = await w.profil(), p = await w.oeffne(k); await p.evaluate(() => { const x = window.__wfpdf; x.EINST.schluessel = { anthropic: 'sk-' + 'ant-' + 'erfunden-1111' }; x.einstSpeichern(); }); assert.ok(JSON.stringify(await abzug(w, k)).includes('erfunden-1111')); await inDerSeite(p, () => window.WPPCopilot.auf({ tafel: 'einst' })); assert.match(await p.locator('[data-schluessel-stand]').innerText(), /unverschlüsselt in diesem Browser/); await k.close();
});

if (teil('I')) test('I Ohne den Schalter window.WPPWeb (Android, Windows) stehen die Texte und Knöpfe der App da, nichts aus der Web-Version', async t => {
  const u = await umgebung(t);
  for (const app of [true, false]) {
    const { page, fehler } = await u.seite({ app, breite: 1000 }), wo = app ? 'App' : 'www ohne Brücke'; assert.equal(await page.evaluate(() => typeof window.WPPWeb), 'undefined'); let alles = '';
    for (const a of await page.evaluate(() => window.WPPEinstellungen.abschnitte())) { await page.evaluate(a => window.WPPEinstellungen.zeigen(a), a); await page.waitForTimeout(150); alles += '\n' + await page.evaluate(() => document.querySelector('#modals .dlg').textContent); }
    for (const x of ['Tresor & Ablage', 'Ablage?', 'Google: Androids Spracherkennung', 'Tresorordner: die Fächer', 'verschlüsselt auf diesem Gerät und in deiner Sicherung', 'Tresor, Ablage, Sicherung, Netz und Teilen']) assert.ok(alles.includes(x), wo + ' fehlt: ' + x);
    for (const x of ['in diesem Browser', 'verschleiert', 'Internetadresse', 'Spracherkennung deines Browsers']) assert.ok(!alles.includes(x), wo + ' Web-Text: ' + x);
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="android"]').count(), 1, wo); assert.equal((await page.locator('#wppSprache [data-sr="weg"][data-weg="google"]').textContent()).trim(), 'Google', wo); assert.deepEqual(fehler, []); await page.close();
  }
});

if (teil('J')) test('J Web-Version nur auf ausdrückliches „ja“; scheitert ihr Anstoß, bleibt die Android-Veröffentlichung grün', async t => {
  const ganz = JSON.parse(await new Promise((ja, nein) => execFile('python3', ['-c', 'import json,sys,yaml; d=yaml.safe_load(open(sys.argv[1])); print(json.dumps({"jobs":d["jobs"],"on":d.get("on",d.get(True))}))', join(root, '.github/workflows/workflow-pdf-release.yml')], (e, a) => (e ? nein(e) : ja(a))))), w = ganz.jobs, web = ganz.on.workflow_dispatch.inputs.web;
  assert.deepEqual([web.type, web.options, web.default], ['choice', ['nein', 'ja'], 'nein'], 'ohne Angabe bleibt die Web-Version stehen');
  assert.equal(w['web-version'].if, "inputs.veroeffentlichen != 'nein' && inputs.web == 'ja'"); assert.ok(!/web/.test(w.publish.if || ''), 'Android hängt nicht daran');
  assert.deepEqual([w['web-version'].needs, Object.entries(w).filter(([, j]) => [].concat(j.needs || []).includes('web-version')).length], ['publish', 0], 'läuft danach, nichts wartet darauf');
  const dort = await mkdtemp(join(tmpdir(), 'wpp-gh-')); t.after(() => rm(dort, { recursive: true, force: true })); const lauf = async code => { await writeFile(join(dort, 'gh'), `#!/bin/sh\necho "$@" > "${dort}/ruf"\nexit ${code}\n`, { mode: 0o755 });
    return new Promise(r => execFile('bash', ['-e', '-c', w['web-version'].steps[0].run], { env: { ...process.env, PATH: dort + ':' + process.env.PATH, GITHUB_REPOSITORY: 'a/b', RELEASE_TAG: 'v9.9.9' } }, (e, aus) => r({ rot: !!e, aus }))); };
  const gut = await lauf(0); assert.ok(!gut.rot && !gut.aus.includes('::')); assert.match(await readFile(join(dort, 'ruf'), 'utf8'), /^workflow run web-version\.yml .*--ref main -f tag=v9\.9\.9/); const schlecht = await lauf(1); assert.ok(!schlecht.rot, 'kein roter Lauf'); assert.match(schlecht.aus, /::warning::/);
});

if (teil('G')) test('G Installierbar; Teilen aus einer anderen App landet in Pro, nicht in Basic', async t => {
  const u = await webUmgebung(t), k = await u.profil(), p = await u.oeffne(k); await u.bedient(p);
  const c = await k.newCDPSession(p), m = await c.send('Page.getAppManifest'); assert.deepEqual(m.errors, []); assert.equal(new URL(m.url).pathname, '/Workflow-PDF-Pro/manifest.webmanifest');
  const f = (await c.send('Page.getInstallabilityErrors')).installabilityErrors.filter(e => e.errorId !== 'in-incognito'); assert.deepEqual(f, [], 'Chromium hält sie für installierbar');
  await p.evaluate(async () => { await new Promise(r => { const q = () => (window.PDFLib ? r() : setTimeout(q, 50)); q(); }); const d = await PDFLib.PDFDocument.create(); d.addPage([300, 300]); const x = new DataTransfer(); x.items.add(new File([await d.save()], 'Geteilt Muster.pdf', { type: 'application/pdf' }));
    const o = document.createElement('form'); o.method = 'POST'; o.enctype = 'multipart/form-data'; o.action = './teilen-empfang'; const i = document.createElement('input'); i.type = 'file'; i.name = 'dateien'; i.files = x.files; o.append(i); document.body.append(o); window.__form = o; });
  await Promise.all([p.waitForNavigation(), p.evaluate(() => window.__form.submit())]); await u.fertig(p); await p.waitForFunction(() => window.__wfpdf.S.docs.some(d => /Geteilt Muster/.test(d.name)), null, { timeout: 20000 });
  assert.deepEqual(Object.keys(await abzug(u, k)).filter(x => !istPro(x)), [], 'nichts außerhalb des eigenen Raums'); await k.close();
});

if (teil('H')) test('H Vergleich nach dem Ausliefern: byte-gleich grün, eine falsche oder fehlende Datei und eine alte Fassung rot', async t => {
  const u = await webUmgebung(t), lauf = () => new Promise(r => execFile(process.execPath, [join(root, 'tools/native/web-pruefen.mjs'), PWA, u.PRO], (e, aus, err) => r({ rot: !!e, text: aus + err })));
  const gut = await lauf(); assert.ok(!gut.rot, gut.text); assert.match(gut.text, /byte-gleich/);
  u.f.verfaelschen.set('assets/db.js', Buffer.from('anders')); const f = await lauf(); assert.ok(f.rot); assert.match(f.text, /assets\/db\.js: Inhalt anders/); u.f.verfaelschen.clear();
  u.f.verfaelschen.set('version.json', Buffer.from('{"fassung":"alt"}')); assert.match((await lauf()).text, /ausgeliefert ist „alt“/);
});
