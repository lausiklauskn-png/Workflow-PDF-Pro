// Wächter über die Datenbank (Bausitzung WPP-B5, 21.12.2026): fährt vorhandene Proben mit einem Bündel, in dem nach JEDEM Speichern (put)
// und Ändern (aendern, WPPDocAendern) eines Dokuments nachgesehen wird, ob in der Datenbank steht, was der Schreiber wollte (Grundsatz: eine gewollte Änderung, auch ein Rückgängig,
// unterbleibt nie still). Anlass: ein „Rückgängig“ wirkte nur im Speicher, und alle Proben waren grün, weil sie nur den Speicher lasen.
//   ORT=browser|tresor|demo node tools/native/waechter-db.mjs copilot dokument-neu …
// Tresor: gestellte Ablage in einer eigenen Browser-Datenbank (überlebt Neuladen). Demo: leerer Demo-Bestand.
// ROT, wenn eine Probe rot ist oder der Wächter eine Abweichung meldet. SABOTAGE=1 (Gegenprobe): die Hülle ändert nur den Speicher und schreibt den alten Stand – muss ROT sein.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, readdir, readFile, writeFile, symlink, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';

const ORT = process.env.ORT || 'browser', PROBEN = process.argv.slice(2), WWW = join(root, 'www'), N = 'native/native-ocr.js';
if (!['browser', 'tresor', 'demo'].includes(ORT) || !PROBEN.length) { console.error('ORT=browser|tresor|demo und mindestens eine Probe'); process.exit(2); }

/* läuft in der Seite, nach native-vault.js und vor app.js */
function waechter(port) {
  const DB = window.WFP.DB, put = DB.put, aendern = DB.aendern, get = DB.get, kopie = o => JSON.parse(JSON.stringify(o)); let laeuft = 0;
  const lesen = id => get.call(DB, 'docs', id);
  const gleich = (a, b) => { if (a === b) return true; if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false; const x = Object.keys(a), y = Object.keys(b); return x.length === y.length && x.every(k => gleich(a[k], b[k])); };
  const rufer = () => (new Error().stack || '').split('\n').slice(3, 8).map(z => (z.match(/at (?:async )?([\w.$<>]+) .*\/([\w.-]+\.m?js)/) || []).slice(1).join('@')).filter(Boolean).join(' < ');
  const vergleichen = (soll, ist, nur) => { const ab = []; if (!ist) return ['(gelöscht)']; for (const k of nur || new Set([...Object.keys(soll), ...Object.keys(ist)])) if (!gleich(soll[k], ist[k])) ab.push(k + ': gewollt ' + String(JSON.stringify(soll[k])).slice(0, 90) + ' · Datenbank ' + String(JSON.stringify(ist[k])).slice(0, 90)); return ab; };
  const melde = o => { try { fetch('http://127.0.0.1:' + port + '/?' + encodeURIComponent(JSON.stringify(o)), { mode: 'no-cors', keepalive: true }).catch(() => {}); } catch (e) { /* Seite geht zu */ } };
  DB.put = async function (fach, obj) {
    if (fach !== 'docs') return put.apply(DB, arguments);
    const soll = kopie(obj), wer = rufer(), nr = ++laeuft, r = await put.apply(DB, arguments), ist = await lesen(soll.id);
    if (nr === laeuft) melde({ ab: vergleichen(soll, ist && kopie(ist)), name: soll.name, wer });   // sonst schreibt inzwischen schon der nächste
    return r;
  };
  // Was fn geändert hat, muss danach dastehen; und was der Speicher dieses Dokuments an denselben Angaben trägt, auch
  DB.aendern = async function (fach, id, fn) {
    if (fach !== 'docs') return aendern.apply(DB, arguments);
    const wer = rufer(), nr = ++laeuft; let vor = null;
    const r = await aendern.call(DB, fach, id, d => { vor = kopie(d); const e = fn(d); if (e === false) vor = null; return e; });
    if (!r || !vor) return r;
    const soll = kopie(r), eigen = [...new Set([...Object.keys(soll), ...Object.keys(vor)])].filter(k => !gleich(soll[k], vor[k])), ist = await lesen(id);
    if (nr === laeuft) melde({ ab: vergleichen(soll, ist && kopie(ist)), name: soll.name, wer, eigen });
    return r;
  };
  const warte = setInterval(() => { // die Hülle setzt WPPDocAendern erst danach
    const alt = window.WPPDocAendern; if (!alt || alt.__waechter) return; clearInterval(warte);
    window.WPPDocAendern = async function (id, fn) {
      const wer = rufer(), davor = await lesen(id), nr = laeuft, r = await alt.apply(this, arguments); if (!r || !davor) return r;
      const soll = kopie(davor); fn(soll); const eigen = Object.keys(soll).filter(k => k !== 'updatedAt' && !gleich(kopie(soll)[k], kopie(davor)[k])), S = window.__wfpdf.S, ab = [];
      if (laeuft > nr + 1) return r;
      for (const [ort, x] of [['Datenbank', await lesen(id)], ['offenes Dokument', S.doc && S.doc.id === id ? S.doc : null], ['Liste', S.docs.find(y => y.id === id)]]) if (x || ort === 'Datenbank') ab.push(...vergleichen(kopie(soll), x && kopie(x), eigen).map(z => z.replace('Datenbank', ort)));
      melde({ ab, name: soll.name, wer: 'WPPDocAendern < ' + wer }); return r;
    }; window.WPPDocAendern.__waechter = true;
  }, 5);
}
/* läuft in der Seite vor allen anderen Skripten: gestellte Ablage bzw. leere Demo */
function ortStellen(ort) {
  if (ort === 'demo') { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('WPP-Demo-v1:wpp_demo_bestand_v1', '1'); return; }
  if (ort !== 'tresor') return;
  const auf = new Promise((ja, nein) => { const r = indexedDB.open('ProbeTresor', 1); r.onupgradeneeded = () => r.result.createObjectStore('k'); r.onsuccess = () => ja(r.result); r.onerror = () => nein(r.error); });
  const tx = async (m, f) => { const db = await auf; return new Promise((ja, nein) => { const t = db.transaction('k', m), q = f(t.objectStore('k')); t.oncomplete = () => ja(q.result); t.onerror = () => nein(t.error); }); };
  const key = a => a.store + '|' + a.id, karten = new Map(); let nr = 0;
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const st = { configured: true, internal: false, location: 'probe', id: 'vault-probe', folder: 'Erfundene Ablage', unlocked: true, reachable: true };
  const V = {
    state: async () => st, migration: async () => ({ location: null }), recoveryInfo: async () => ({ exists: false }), tresorZustand: async () => ({ gewaehlt: false, offen: false }),
    list: async a => ({ ids: (await tx('readonly', s => s.getAllKeys())).filter(k => k.startsWith(a.store + '|')).map(k => k.slice(a.store.length + 1)) }),
    info: async a => { const x = await tx('readonly', s => s.get(key(a))); return x ? { exists: true, size: x.data.length, hash: x.hash } : { exists: false }; },
    read: async a => ({ data: b64((await tx('readonly', s => s.get(key(a)))).data.subarray(a.offset, a.offset + 262144)) }),
    begin: async a => { const ticket = 't' + (++nr); karten.set(ticket, { a, teile: [] }); return { ticket }; },
    append: async a => { karten.get(a.ticket).teile.push(Uint8Array.from(atob(a.data), c => c.charCodeAt(0))); return { ok: true }; },
    finish: async a => { const k = karten.get(a.ticket); karten.delete(a.ticket); const data = new Uint8Array(await new Blob(k.teile).arrayBuffer()), hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map(x => x.toString(16).padStart(2, '0')).join(''); await tx('readwrite', s => s.put({ data, hash }, key(k.a))); return { saved: true, size: data.length, hash }; },
    abort: async () => ({}), remove: async a => { await tx('readwrite', s => s.delete(key(a))); return { saved: true }; }
  };
  if (!window.Capacitor) { const f = {}; for (const m of ['begin', 'append', 'finish', 'abort', 'save', 'share', 'print', 'openLink']) f[m] = async () => ({}); f.appInfo = async () => ({ version: '1.0.30' }); window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: { WorkflowFiles: f } }; }
  window.Capacitor.Plugins.WorkflowVault = new Proxy(V, { get: (t, k) => t[k] || (typeof k === 'string' && k !== 'then' ? undefined : undefined) });
}

const meldungen = [];
const server = createServer((req, res) => { try { meldungen.push(JSON.parse(decodeURIComponent(req.url.slice(2)))); } catch { /* fremde Anfrage */ } res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); res.end(); });
await new Promise(r => server.listen(0, '127.0.0.1', r));
const ziel = await mkdtemp(join(tmpdir(), 'wpp-waechter-'));
for (const e of await readdir(WWW)) if (e !== 'native' && e !== 'index.html') await symlink(join(WWW, e), join(ziel, e));
await mkdir(join(ziel, 'native')); for (const e of await readdir(join(WWW, 'native'))) if ('native/' + e !== N) await symlink(join(WWW, 'native', e), join(ziel, 'native', e));
let huelle = await readFile(join(WWW, N), 'utf8');
if (process.env.SABOTAGE) { const v = huelle; huelle = huelle.replace("window.WFP.dbAendern(window.WFP.DB, 'docs', id, function (x) { fn(x); })", "window.WFP.DB.get('docs', id)"); if (v === huelle) throw new Error('toter Anker: WPPDocAendern'); }
await writeFile(join(ziel, N), huelle);
await writeFile(join(ziel, 'native/waechter-ort.js'), `(${ortStellen})(${JSON.stringify(ORT)});`); await writeFile(join(ziel, 'native/waechter-db.js'), `(${waechter})(${server.address().port});`);
let html = await readFile(join(WWW, 'index.html'), 'utf8');
const nach = (muster, s, vor) => { const v = html; html = html.replace(muster, x => (vor ? s + x : x + s)); if (v === html) throw new Error('toter Anker: ' + muster); };
nach(/<script[^>]*src="native\/native-demo\.js[^"]*"[^>]*><\/script>/, '<script src="native/waechter-ort.js"></script>', true);
nach(/<script defer src="native\/native-vault\.js[^"]*"><\/script>/, '<script defer src="native/waechter-db.js"></script>', false);
await writeFile(join(ziel, 'index.html'), html);

let rot = 0;
for (const p of PROBEN) {
  meldungen.length = 0;
  const { status, aus } = await new Promise(ja => { const c = spawn(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=1', join(root, `tools/native/test-${p}.mjs`)], { env: { ...process.env, WWW: ziel, FOTOS: '' } }); let aus = ''; c.stdout.on('data', d => { aus += d; }); c.stderr.on('data', d => { aus += d; }); c.on('close', status => ja({ status, aus })); });
  const abw = meldungen.filter(m => m.ab.length), arten = new Map();
  for (const m of abw) { const k = m.ab.map(x => x.split(':')[0]).join('+') + '  ' + m.wer; if (!arten.has(k)) arten.set(k, { n: 0, m }); arten.get(k).n++; }
  const f = [...aus.matchAll(/^\s*not ok \d+ - ([^\n]*)/gm)].map(x => x[1].slice(0, 110));
  console.log(`${status || abw.length || !meldungen.length ? 'ROT  ' : 'GRÜN '} ${ORT} · ${p}: ${(aus.match(/# pass (\d+)/) || [])[1]} grün, ${(aus.match(/# fail (\d+)/) || [])[1]} rot · ${meldungen.length} Speicherungen geprüft, ${abw.length} Abweichungen`);
  for (const x of f) console.log('       rot: ' + x);
  for (const [k, a] of arten) console.log(`       ${a.n}× ${k}\n          „${a.m.name}“ ${a.m.ab.join(' | ').slice(0, 420)}`);
  if (status || abw.length || !meldungen.length) rot++;
}
server.close(); await rm(ziel, { recursive: true, force: true }); process.exit(rot ? 1 : 0);
