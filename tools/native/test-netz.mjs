// „Im Netz antworten“ (native/native-netz.js, Pro-Umbau 14 A3, Klaus' Antwort 5): echtes Modul 04 des Kerns, Sprachmodell gestellt
// (Wort-Hash, 384 Stellen), Modul 23 auf das Nötige gestellt (kein Relais). Die Datenbank WorkflohPDF1 legt die Probe an wie der Kern
// (Fächer docs und vektoren, Blöcke zu 64 Abschnitten). Geprüft:
// Seit 1.0.39 nach der Bauregel „Netz und Inhalte“ (Sage): Antworten nur im eigenen Netz.
//   1 öffentlich: lässt sich nicht einschalten, nichts wird eingebettet, verbunden oder angeheftet; ein altes „an“ von vor 1.0.39 wird vergessen
//   2 eigenes Netz: ohne Ausschnitt nur Dateinamen, nie Seitentext; mit Ausschnitt wird ein langer Brief (130 Abschnitte, „Hans Meier“ nur im
//     letzten) gefunden, eine Zeile je Dokument, der Ausschnitt zeigt „Meier“, ≤ 200 Zeichen
//   3 ein neues Dokument nach dem Einschalten wird ohne Aus/An gefunden; der Bestand ist nie allgemein angemeldet (sonst antwortete Modul 05 daraus)
//   4 Netz gewechselt, noch in Ableitung, ungültig oder nur ein Raum: keine Antwort, auch mitten in einer Antwort; danach ist es aus und bleibt aus
//   6 gesperrte Ablage: keine Antwort, auch kein Dateiname; auch wenn mitten in einer Antwort gesperrt wird; danach wieder ohne Aus/An
//   7 auf der Leitung mit dem echten Modul 23 und einem echten Chefcode
//   8 der Kasten: Schalter mit „(Test)“ in vier Sprachen, öffentlich ausgegraut mit Grund, folgt dem Chefcode bei offenen Einstellungen
//   5 die Datenbank des Kerns bleibt auf ihrer Version (kein Versionssprung von außen)
// Rückgabe 0 grün · 1 ROT.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(process.env.WURZEL || join(dirname(fileURLToPath(import.meta.url)), '..', '..'));
let gruen = 0, rot = 0;
const ok = (n, c, info) => { if (c) { gruen++; console.log('✓ ' + n); } else { rot++; console.log('✗ ROT: ' + n + (info ? '  — ' + info : '')); } };

const SEITE = `<!doctype html><html lang="de"><head><meta charset="utf-8"></head><body>
<script src="/upstream/workflow-pdf/vendor/sbkim/04_match.js"></script>
<script>
(function () {
  const vec = s => { const v = new Float32Array(384); for (const w of String(s).toLowerCase().normalize('NFKD').replace(/[\\u0300-\\u036f]/g, '').match(/[a-z0-9]{3,}/g) || []) {
    let h = 7; for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0; v[h % 384] += 1; } const n = Math.hypot(...v) || 1; for (let i = 0; i < 384; i++) v[i] /= n; return v; };
  window.__vec = vec; window.__eingebettet = [];
  window.SbkimEmbedding = { init: async () => {}, isReady: () => true, embedPassage: async s => { window.__eingebettet.push(s); return vec(s); }, embedQuery: async s => vec(s) };
  const meta = { network: 'eigen', answering: false };
  window.SbkimRendezvous = { _meta: meta, _prep: null, _match: null,
    configure(o) { if ('canAnswer' in o) { this._riegel = o.canAnswer; if (window.__ohneRiegel) throw Error('canAnswer unbekannt'); } if ('prepareCorpus' in o) this._prep = o.prepareCorpus; if ('match' in o) this._match = o.match; },
    connectAndAnnounce: async () => { window.__verbunden = (window.__verbunden || 0) + 1; if (window.__beimVerbinden) window.__beimVerbinden(); return { ok: true }; },
    readNetwork: () => ({ present: !!window.__gespeichert }),
    // wie der Kanon (ensureAnswerCorpus): einmal eine feste Liste aus prepareCorpus ablegen
    enableAnswering: async function () { if (this._prep) window.SbkimMatch.setLocalCorpus(await this._prep()); meta.answering = true; return { ok: true }; },
    disableAnswering() { meta.answering = false; },
    // so beantwortet Modul 23 eine fremde Frage: match = cfg.match || SbkimMatch
    frage: async function (q) { const m = this._match || window.SbkimMatch; return m.queryLocal(q, 5); } };
})();
</script>
<script src="/native/native-netz.js"></script>
</body></html>`;

/* Dieselbe Seite mit dem ECHTEN Modul 23 des Kerns (gepinnt); gestellt sind nur die Leitung (jedes publish wird mitgeschrieben) und die eigene Kennung. */
const ECHT = SEITE.replace(/window\.SbkimRendezvous = \{[\s\S]*?\n    frage: [^\n]*\n/, '').replace('<script src="/native/native-netz.js">', `<script>
  window.__leitung = []; window.__roh = []; window.__spaeter = 0; window.__ableiten = []; { const S = crypto.subtle, f = S.deriveKey.bind(S); S.deriveKey = async (...a) => { const k = await f(...a); window.__ableiten.push(k); return k; }; } { const jetzt = Date.now.bind(Date); Date.now = () => jetzt() + window.__spaeter; }
  window.SbkimSpore = { getOwnSpore: async () => ({ id: 'hier', publicKey: 'x', name: 'Probe' }) };
  window.SbkimNostrRelay = { subscribe(f, tun) { const x = { tun, marke: f['#t'][0] }; (window.__hoerer ||= new Set()).add(x); return () => window.__hoerer.delete(x); }, configure: () => ({ ok: true }),
    publish: async ev => { window.__roh.push(ev.content); window.__leitung.push(await window.__auf(ev.content, ev.tags[0][1])); return { ok: true }; } };
  // im eigenen Netz sind die Zettel mit dem Chefcode verschlüsselt: die Probe öffnet und schließt sie mit dem abgeleiteten Schlüssel
  { const enc = new TextEncoder(), b = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)), z = u => btoa(String.fromCharCode(...u)), key = () => window.__ableiten.at(-1);
    window.__auf = async (t, marke) => { const u = JSON.parse(t); return u.ct ? new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b(u.iv), additionalData: enc.encode(marke) }, key(), b(u.ct))) : t; };
    window.__zu = async (o, marke) => { const iv = crypto.getRandomValues(new Uint8Array(12)); return JSON.stringify({ v: 1, iv: z(iv), ct: z(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(marke) }, key(), enc.encode(JSON.stringify(o))))) }); }; }
  window.WFPNativeVault = { gate: { blocked: false, fault: false, pausing: false } };
</script><script src="/upstream/workflow-pdf/sbkim/23_rendezvous.js"></script>
<script>if (window.__nurHuelle) { const R = window.SbkimRendezvous, f = R.configure; window.SbkimRendezvous = Object.create(R, { configure: { value: o => { const { canAnswer, ...rest } = o; return f.call(R, rest); } } }); }</script><script src="/native/native-netz.js">`);

const server = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p === '/probe.html' || p === '/echt.html') { res.setHeader('Content-Type', 'text/html'); return res.end(p === '/echt.html' ? ECHT : SEITE); }
  try { const f = resolve(root, '.' + p); if (!f.startsWith(root)) throw Error(); res.setHeader('Content-Type', ({ '.js': 'text/javascript' })[extname(f)] || 'application/octet-stream'); res.end(await readFile(f)); }
  catch { res.statusCode = 404; res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.WFP_CHROMIUM || process.env.CB_CHROMIUM || undefined, args: ['--no-sandbox'] });
const fehler = [];
/* Eine Seite mit der Datenbank wie im Kern. Die Teile unten hängen nicht voneinander ab und laufen gleichzeitig, jeder in seinem eigenen Speicher. */
async function anlegen() {
  const page = await (await browser.newContext()).newPage();
  page.on('pageerror', e => fehler.push(e.message));
  await page.goto('http://127.0.0.1:' + server.address().port + '/probe.html');
  await page.waitForFunction(() => window.WPPNetz && window.SbkimMatch);
  // Datenbank wie der Kern (Version 3, Fächer docs und vektoren; Blöcke zu 64).
  await page.evaluate(async () => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('WorkflohPDF1', 3); r.onupgradeneeded = () => { for (const n of ['folders', 'docs', 'files', 'texte', 'vektoren']) r.result.createObjectStore(n, { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const put = (n, v) => new Promise(ok => { const t = db.transaction(n, 'readwrite'); t.objectStore(n).put(v); t.oncomplete = ok; });
    window.__put = put; window.__db = db;
    window.__dok = async (id, name, saetze, createdAt) => {
      await put('docs', { id, name, createdAt, pages: [{}] });
      const st = saetze.map((t, i) => ({ page: 0, text: t, box: null, v: window.__vec(t) }));
      await put('vektoren', { id, sig: 'z2:probe', n: st.length, fertig: st.length });
      for (let b = 0; b * 64 < st.length; b++) await put('vektoren', { id: id + '#' + String(b).padStart(5, '0'), st: st.slice(b * 64, (b + 1) * 64) });
    };
    const fuell = n => Array.from({ length: n }, (_, i) => 'Absatz ' + (i + 1) + ' wir bestätigen den Eingang der Unterlagen und prüfen die Lieferung.');
    await window.__dok('d1', 'Schreiben Lieferung.pdf', ['Sehr geehrte Damen und Herren', ...fuell(128), 'Mit freundlichen Grüßen Hans Meier'], 3);
    for (let i = 1; i <= 8; i++) await window.__dok('r' + i, 'Rechnung ' + i + '.pdf', ['Rechnung Nr. ' + i, ...fuell(5), 'Ihre Buchhaltung'], 2);
    await window.__dok('m1', 'Mietvertrag Garage.pdf', ['Mietvertrag Garage Hauptstraße', ...fuell(3)], 1);
    db.close();
  });
  const frage = q => page.evaluate(q => window.SbkimRendezvous.frage(q), q);
  const version = () => page.evaluate(async () => (await indexedDB.databases()).find(d => d.name === 'WorkflohPDF1').version);

  const antwort = q => page.evaluate(q => Promise.race([window.SbkimRendezvous.frage(q).then(l => l.map(x => x.label), e => 'Fehler: ' + e.message), new Promise(g => setTimeout(g, 1500, 'keine'))]), q);
  const netz = n => page.evaluate(n => { window.SbkimRendezvous._meta.network = n; }, n);
  const riegel = () => page.evaluate(() => { const f = window.SbkimRendezvous._riegel; return typeof f === 'function' ? f() : 'kein Riegel'; });

  return { page, frage, version, antwort, netz, riegel };
}
async function teil1bis4() {
  const { page, frage, antwort, netz, riegel } = await anlegen();
  // 1 öffentlich
  ok('Der Riegel von Modul 23 steht ab dem Laden und sagt nein, auch ohne Schalter (Knopf im Mycel-Fenster)', (await riegel()) === false);
  let r;
  for (const n of ['oeffentlich', 'raum', 'ungueltig']) for (const mitAusschnitt of [false, true]) {
    await netz(n); r = await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), mitAusschnitt);
    ok(`Netz „${n}“${mitAusschnitt ? ', mit Ausschnitt' : ''}: Antworten lässt sich nicht einschalten, mit Grund`, !r.ok && /nur im eigenen Netz/.test(r.grund), JSON.stringify(r));
  }
  ok('Öffentlich: kein Dateiname wird auch nur eingebettet, nichts verbunden', JSON.stringify(await page.evaluate(() => [window.__eingebettet.length, window.__verbunden || 0, window.SbkimRendezvous._meta.answering, window.WPPNetz.stand().an])) === '[0,0,false,false]');
  ok('Öffentlich: der Riegel sagt nein', (await riegel()) === false);
  await netz('wird-abgeleitet'); r = await page.evaluate(async () => { setTimeout(() => { window.SbkimRendezvous._meta.network = 'eigen'; }, 300); return window.WPPNetz.an({ mitAusschnitt: false }); });
  ok('Eigenes Netz wird gerade abgeleitet: Einschalten wartet darauf', r.ok, JSON.stringify(r));
  // das Netz wechselt, während eingeschaltet wird
  r = await page.evaluate(async () => { window.__beimVerbinden = () => { window.SbkimRendezvous._meta.network = 'oeffentlich'; }; const r = await window.WPPNetz.an({ mitAusschnitt: false }); window.__beimVerbinden = null; return [r, window.SbkimRendezvous._meta.answering]; });
  ok('Netz wechselt beim Einschalten auf öffentlich: bleibt aus', !r[0].ok && r[1] === false, JSON.stringify(r));

  // 2 eigenes Netz ohne Ausschnitt: nur Dateinamen
  await netz('eigen'); await page.evaluate(() => { window.__eingebettet.length = 0; });
  r = await page.evaluate(() => window.WPPNetz.an({ mitAusschnitt: false })); ok('Eigenes Netz: Antworten lässt sich einschalten', r.ok && !r.mitAusschnitt, JSON.stringify(r));
  const eingebettet = await page.evaluate(() => window.__eingebettet.slice());
  ok('Eigenes Netz ohne Ausschnitt: eingebettet werden höchstens Dateinamen (nie Seitentext)', eingebettet.every(s => /^Dokument · /.test(s) && !/Absatz|Meier|Hauptstraße/.test(s)), JSON.stringify(eingebettet.slice(0, 3)));
  let h = await frage('Mietvertrag Garage');
  ok('Eigenes Netz ohne Ausschnitt: der Dateiname wird gefunden', h.some(x => /Mietvertrag Garage/.test(x.label)), JSON.stringify(h.map(x => x.label)));
  ok('Eigenes Netz ohne Ausschnitt: keine Antwortzeile trägt Seitentext', h.every(x => !/Absatz|Hauptstraße/.test(x.label)));
  h = await frage('freundlichen Grüßen Hans Meier');
  ok('Eigenes Netz ohne Ausschnitt: „Hans Meier“ (nur im Text) findet den Brief nicht', !h.some(x => /Schreiben Lieferung/.test(x.label)), JSON.stringify(h.map(x => x.label)));

  // 2 eigenes Netz mit Ausschnitt
  r = await page.evaluate(() => window.WPPNetz.an({ mitAusschnitt: true }));
  ok('Eigenes Netz: mit Ausschnitt eingeschaltet', r.ok && r.mitAusschnitt, JSON.stringify(r));
  const korpusText = await page.evaluate(async () => { const k = await window.WPPNetz.korpusMitAusschnitt((await window.WPPNetz.lesen()).docs, (await window.WPPNetz.lesen()).stuecke); return { n: k.eintraege.filter(e => e.anchorId === 'dok:d1').length, letzter: k.eintraege.filter(e => e.anchorId === 'dok:d1').some(e => /Hans Meier/.test(e.text)), vek: k.eintraege.every(e => e.passageVec instanceof Float32Array) }; });
  ok('Langer Brief: höchstens 60 Abschnitte, das Briefende ist dabei, alle Vektoren Float32Array', korpusText.n <= 60 && korpusText.letzter && korpusText.vek, JSON.stringify(korpusText));
  // Mit dem gestellten Wort-Hash-Modell muss die Frage dem Briefende ähneln (Modul 04 hat eine Mindest-Nähe); gemessen wird die Auswahl.
  h = await frage('freundlichen Grüßen Hans Meier');
  ok('Eigenes Netz: „Hans Meier“ am Briefende findet den Brief', h.length && /Schreiben Lieferung/.test(h[0].label), JSON.stringify(h.map(x => x.label)));
  ok('Eigenes Netz: der Ausschnitt zeigt „Meier“, ≤ 200 Zeichen', h.length && /Meier/.test(h[0].label) && h[0].label.length <= 200, h[0] && h[0].label);
  ok('Eigenes Netz: eine Zeile je Dokument', new Set(h.map(x => x.anchorId)).size === h.length);

  // 3 neues Dokument nach dem Einschalten
  await page.evaluate(async () => {
    const db = await new Promise(ok => { const r = indexedDB.open('WorkflohPDF1'); r.onsuccess = () => ok(r.result); });
    const put = (n, v) => new Promise(ok => { const t = db.transaction(n, 'readwrite'); t.objectStore(n).put(v); t.oncomplete = ok; });
    const t = 'Kaufvertrag Wohnmobil Seeblick'; await put('docs', { id: 'n1', name: 'Neu.pdf', createdAt: 9, pages: [{}] });
    await put('vektoren', { id: 'n1', sig: 'z2:x', n: 1, fertig: 1 }); await put('vektoren', { id: 'n1#00000', st: [{ page: 0, text: t, v: window.__vec(t) }] }); db.close();
  });
  h = await frage('Kaufvertrag Wohnmobil');
  ok('Neues Dokument nach dem Einschalten wird ohne Aus/An gefunden', h.some(x => /Neu/.test(x.label)), JSON.stringify(h.map(x => x.label)));

  // Vektoren eines anderen Sprachmodells sind nicht vergleichbar (Kennung wie im Kern ab 1.2.21: „<Zerlegung>:…@<Modell>“, ohne Angabe das bisherige)
  const mitModell = (jetzt, sig) => page.evaluate(async ([jetzt, sig]) => { window.WFP = { Bedeutung: { modellVon: s => { const i = String(s).indexOf('@'); return i < 0 ? 'alt' : s.slice(i + 1); }, kennung: () => { if (jetzt === 'fehler') throw Error('keine Kennung'); return jetzt; } } };
    const db = await new Promise(ok => { const r = indexedDB.open('WorkflohPDF1'); r.onsuccess = () => ok(r.result); }); await new Promise(ok => { const t = db.transaction('vektoren', 'readwrite'); t.objectStore('vektoren').put({ id: 'n1', sig, n: 1, fertig: 1 }); t.oncomplete = ok; }); db.close();
    const l = [...(await window.WPPNetz.lesen()).stuecke.keys()]; return { neu: l.includes('n1'), alte: l.length - (l.includes('n1') ? 1 : 0) }; }, [jetzt, sig]);
  let mm = await mitModell('neu', 'z2:x@neu'); ok('Neues Sprachmodell: nur was damit eingeordnet ist, wird verglichen', mm.neu && mm.alte === 0, JSON.stringify(mm));
  ok('Neues Sprachmodell: die Antwort nennt kein Dokument mit alten Vektoren', (await frage('freundlichen Grüßen Hans Meier')).every(x => !/Schreiben Lieferung/.test(x.label)));
  mm = await mitModell('alt', 'z2:x@neu'); ok('Bisheriges Modell: Bestand ohne Kennung zählt dazu, ein anderer nicht', !mm.neu && mm.alte > 5, JSON.stringify(mm));
  mm = await mitModell('fehler', 'z2:x'); ok('Kennung nicht zu ermitteln: nichts wird verglichen', !mm.neu && mm.alte === 0, JSON.stringify(mm));
  mm = await mitModell('alt', 'z2:x'); await page.evaluate(() => { delete window.WFP; });
  // Das Sprachmodell holt der Kern, und nur vom Gerät: init() von hier könnte es ungefragt aus dem Netz laden
  r = await page.evaluate(async () => { const E = window.SbkimEmbedding, f = E.init; let n = 0, m = 0; E.init = async () => { n++; }; window.WFP = { modellBereit: async () => { m++; } }; const gut = await window.WPPNetz.an({ mitAusschnitt: false });
    window.WFP.modellBereit = async () => { throw Object.assign(Error('Modell liegt nicht auf dem Gerät'), { code: 'modell_nicht_auf_dem_geraet' }); }; const weg = await window.WPPNetz.an({ mitAusschnitt: false }); E.init = f; delete window.WFP; return { gut: gut.ok, n, m, weg, an: window.SbkimRendezvous._meta.answering }; });
  ok('Sprachmodell: nur über den Kern bereitgemacht, nie selbst geladen', r.gut && r.n === 0 && r.m === 1, JSON.stringify(r));
  ok('Sprachmodell nicht auf dem Gerät: bleibt aus und sagt, wo man es lädt', !r.weg.ok && /Suche nach Bedeutung/.test(r.weg.grund) && !r.an, JSON.stringify(r));
  // Module ab Sage 13f6fa28: ohne den Kern sieht ladeVomGeraet() still nach; und Modul 23 meldet, wenn es zwar zuhört, aber kein Modell hat
  r = await page.evaluate(async () => { const E = window.SbkimEmbedding, R = window.SbkimRendezvous, f = E.init, g = E.isReady, h = R.enableAnswering, aus = {}; let n = 0; E.init = async () => { n++; };
    E.ladeVomGeraet = async () => false; const weg = await window.WPPNetz.an({ mitAusschnitt: false }); E.ladeVomGeraet = async () => true; const gut = await window.WPPNetz.an({ mitAusschnitt: false });
    R.enableAnswering = async o => ({ ...await h.call(R, o), ohneModell: true }); E.isReady = () => false; const ohne = await window.WPPNetz.an({ mitAusschnitt: false }), da = window.WPPNetz.stand().ohneModell;
    for (const l of ['de', 'en', 'ru', 'ar']) { document.documentElement.lang = l; document.getElementById('wppChefcode')?.remove(); document.getElementById('wppNetz')?.remove(); const d = document.createElement('div'); d.id = 'wppChefcode'; document.body.append(d); window.WPPNetz.einsetzen(); aus[l] = document.querySelector('#wppNetz [data-netz-stand]')?.textContent || ''; }
    document.documentElement.lang = 'de'; document.getElementById('wppChefcode').remove(); document.getElementById('wppNetz').remove(); E.isReady = g; const danach = window.WPPNetz.stand().ohneModell; R.enableAnswering = h; E.init = f; delete E.ladeVomGeraet; return { weg, gut: gut.ok, n, ohne: ohne.ohneModell, da, danach, aus }; });
  ok('Ohne den Kern: still nachgesehen, nie heruntergeladen; liegt nichts da, bleibt es aus', !r.weg.ok && /Suche nach Bedeutung/.test(r.weg.grund) && r.gut && r.n === 0, JSON.stringify(r));
  ok('Zuhören ohne Sprachmodell: der Kasten sagt in vier Sprachen, dass nichts hinausgeht, bis es geladen ist', r.ohne && r.da && !r.danach && /ohne Sprachmodell/.test(r.aus.de) && /without the language model/.test(r.aus.en) && /без языковой модели/.test(r.aus.ru) && /بدون النموذج/.test(r.aus.ar), JSON.stringify(r.aus));
  // Noch keine Kennung im Netz: ein verständlicher Satz statt der Meldung von Modul 23, nichts wird verbunden oder geladen
  r = await page.evaluate(async () => { const vor = window.__verbunden || 0, E = window.SbkimEmbedding, f = E.init; let n = 0; E.init = async () => { n++; }; const aus = []; for (const s of [async () => null, async () => { throw Error('leer'); }]) { window.SbkimSpore = { getOwnSpore: s }; for (const l of ['de', 'en', 'ru', 'ar']) { document.documentElement.lang = l; aus.push((await window.WPPNetz.an({ mitAusschnitt: false })).grund); } }
    document.documentElement.lang = 'de'; window.SbkimSpore = { getOwnSpore: async () => ({ id: 'hier' }) }; const gut = await window.WPPNetz.an({ mitAusschnitt: false }); delete window.SbkimSpore; E.init = f; return { aus, n, verbunden: window.__verbunden - vor, gut: gut.ok }; });
  ok('Ohne Kennung im Netz: verständlicher Hinweis in vier Sprachen, nichts verbunden, kein Modell geladen; mit Kennung geht es', new Set(r.aus).size === 4 && /„Siegel“/.test(r.aus[0]) && /“Seal”/.test(r.aus[1]) && /«Печать»/.test(r.aus[2]) && /«ختم»/.test(r.aus[3]) && r.verbunden === 1 && r.n === 1 && r.gut, JSON.stringify(r));
  // Modul 05 (und jeder andere) fragt Modul 04 ohne eigenen Bestand; es beantwortet über das Relais auch öffentliche Fragen
  for (const m of [false, true]) { await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), m); h = await page.evaluate(() => window.SbkimMatch.queryLocal('Mietvertrag Garage', 5));
    ok(`Eingeschaltet${m ? ' mit Ausschnitt' : ''}: der Bestand ist nicht allgemein angemeldet, Modul 05 findet nichts`, h.length === 0 && !(await page.evaluate(() => window.SbkimMatch._meta.localCorpusRegistered)), JSON.stringify(h.map(x => x.label))); }

  // 4 das Netz ist nicht mehr das eigene: gar keine Antwort
  for (const m of [false, true]) for (const n of ['oeffentlich', 'wird-abgeleitet', 'ungueltig', 'raum']) {
    const wie = `${m ? 'mit' : 'ohne'} Ausschnitt, Netz jetzt „${n}“`, q = m ? 'freundlichen Grüßen Hans Meier' : 'Mietvertrag Garage';
    await netz('eigen'); await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), m); ok(`Vorher (${wie}): antwortet`, Array.isArray(await antwort(q)) && (await riegel()) === true);
    await netz(n); let a = await antwort(q); ok(`${wie}: keine Antwort, der Riegel sagt nein`, a === 'keine' && (await riegel()) === false, JSON.stringify(a));
    ok(`${wie}: auch die Zeile im Kasten sagt nicht „antwortet“`, !(await page.evaluate(() => window.WPPNetz.stand().an)));
    // mitten in der Antwort gewechselt
    await netz('eigen'); await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), m);
    await page.evaluate(n => { const E = window.SbkimEmbedding, f = E.embedQuery; window.__zurueck = () => { E.embedQuery = f; }; E.embedQuery = async s => { window.SbkimRendezvous._meta.network = n; await new Promise(g => setTimeout(g, 50)); return f(s); }; }, n);
    a = await antwort(q); await page.evaluate(() => window.__zurueck()); ok(`${wie}, mitten in der Antwort: keine Antwort`, a === 'keine', JSON.stringify(a));
  }
}
async function teil6() {
  const { page, version, antwort, netz, riegel } = await anlegen(); let r; await netz('eigen');
  // 6 gesperrte Ablage (WPP-B5 für HS-WPP, 23.12.2026): gar keine Antwort, auch kein Dateiname; „keine“ = Modul 23 bekommt nichts, was es hinausgeben könnte
  const tor = (feld, v) => page.evaluate(([f, v]) => { window.WFPNativeVault ||= { gate: { blocked: false, fault: false, pausing: false } }; if (f) window.WFPNativeVault.gate[f] = v; }, [feld, v]);
  for (const [mitAusschnitt, q, findet] of [[false, 'Mietvertrag Garage', /Mietvertrag Garage/], [true, 'freundlichen Grüßen Hans Meier', /Schreiben Lieferung/]]) {
    const wie = mitAusschnitt ? 'Mit Ausschnitt' : 'Nur Namen';
    await tor(''); await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), mitAusschnitt);
    let a = await antwort(q); ok(wie + ', Ablage offen: antwortet', Array.isArray(a) && a.some(x => findet.test(x)), JSON.stringify(a));
    for (const [feld, was] of [['blocked', 'gesperrt'], ['fault', 'gestört'], ['pausing', 'wird gerade gesperrt']]) { await tor(feld, true); a = await antwort(q); ok(`${wie}, Ablage ${was}: keine Antwort, auch kein Dateiname`, a === 'keine', JSON.stringify(a)); await tor(feld, false); }
    ok(wie + ', Ablage gesperrt: auch wer den Bestand direkt liest, bekommt nichts', await page.evaluate(async () => { window.WFPNativeVault.gate.blocked = true; const l = await window.WPPNetz.lesen(); window.WFPNativeVault.gate.blocked = false; return l.docs.length + l.stuecke.size; }) === 0);
    ok(wie + ': der Riegel von Modul 23 (canAnswer) sagt dasselbe', JSON.stringify(await page.evaluate(() => { const G = window.WFPNativeVault.gate, f = window.SbkimRendezvous._riegel; if (typeof f !== 'function') return null; const l = [f()]; G.blocked = true; l.push(f()); G.blocked = false; return l; })) === '[true,false]');
    a = await antwort(q); ok(wie + ', wieder offen: antwortet ohne Aus/An', Array.isArray(a) && a.some(x => findet.test(x)), JSON.stringify(a));
    // mitten in einer laufenden Antwort gesperrt: beim Vergleichen der Frage, also nachdem der Bestand schon gelesen ist
    await page.evaluate(() => { const E = window.SbkimEmbedding, f = E.embedQuery; window.__zurueck = () => { E.embedQuery = f; window.WFPNativeVault.gate.blocked = false; }; E.embedQuery = async s => { window.WFPNativeVault.gate.blocked = true; await new Promise(g => setTimeout(g, 50)); return f(s); }; });
    a = await antwort(q); await page.evaluate(() => window.__zurueck()); ok(wie + ', während der Antwort gesperrt: keine Antwort', a === 'keine', JSON.stringify(a));
    await page.evaluate(() => window.WPPNetz.aus()); ok(wie + ', aus: der Riegel bleibt und sagt nein', (await riegel()) === false);
    // eine Fassung von Modul 23, die canAnswer ablehnt: eingeschaltet und trotzdem dicht
    await page.evaluate(() => { window.__ohneRiegel = true; }); r = await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }).catch(e => ({ ok: false, grund: e.message })), mitAusschnitt); await tor('blocked', true); a = await antwort(q); ok(wie + ', Modul 23 ohne Riegel: lässt sich einschalten und schweigt gesperrt', r.ok && a === 'keine', JSON.stringify([r, a]));
    await tor('blocked', false); await netz('oeffentlich'); a = await antwort(q); ok(wie + ', Modul 23 ohne Riegel: schweigt auch im öffentlichen Netz', a === 'keine', JSON.stringify(a)); await netz('eigen');
    await page.evaluate(() => { window.__ohneRiegel = false; window.WPPNetz.aus(); });
    await tor('blocked', true); r = await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), mitAusschnitt); await tor('blocked', false); ok(wie + ', Ablage gesperrt: Einschalten nennt den Grund', !r.ok && /gesperrt/.test(r.grund), JSON.stringify(r));
  }

  // 5 keine Versionssprünge
  ok('Die Datenbank des Kerns bleibt auf Version 3', (await version()) === 3);
  await page.evaluate(() => window.WPPNetz.aus());
  ok('Aus: Modul 23 antwortet nicht mehr', !(await page.evaluate(() => window.SbkimRendezvous._meta.answering)));
}
  // 7 auf der Leitung, mit dem echten Modul 23: es schickt auch eine LEERE Trefferliste hinaus. Gesperrt darf gar nichts hinausgehen, auch kein leerer Zettel
  // Seit Sage a759d24 fragt das Modul selbst nach (canAnswer). Darum zweimal: „nur die Hülle“ nimmt ihm die Angabe weg, sonst verdeckte sein Riegel eine
  // undichte Hülle; „beide Riegel“ ist der wirkliche Stand. Beim Unterschreiben danach fragt niemand mehr: gesperrt in diesem Augenblick, geht die Antwort hinaus
async function teil7(beide) {
  let r; const wer = beide ? 'beide Riegel' : 'nur die Hülle';
  const e = await (await browser.newContext()).newPage(); if (!beide) await e.addInitScript(() => { window.__nurHuelle = true; }); e.on('pageerror', x => fehler.push(x.message)); await e.goto('http://127.0.0.1:' + server.address().port + '/echt.html'); await e.waitForFunction(() => window.WPPNetz && window.SbkimRendezvous && window.SbkimMatch);
  await e.evaluate(async () => { const db = await new Promise(g => { const r = indexedDB.open('WorkflohPDF1', 3); r.onupgradeneeded = () => { for (const n of ['folders', 'docs', 'files', 'texte', 'vektoren']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); }; r.onsuccess = () => g(r.result); });
    await new Promise(g => { const t = db.transaction('docs', 'readwrite'); t.objectStore('docs').put({ id: 'm1', name: 'Mietvertrag Garage.pdf', createdAt: 1, pages: [{}] }); t.oncomplete = g; }); db.close(); });
  r = await e.evaluate(async () => { const r = await window.WPPNetz.an({ mitAusschnitt: false }); return [r.ok, window.__leitung.length, window.__hoerer?.size || 0]; }); ok(`Echtes Modul 23 (${wer}), öffentlich: lässt sich nicht einschalten, nichts geht hinaus, niemand lauscht`, JSON.stringify(r) === '[false,0,0]', JSON.stringify(r));
  const code = c => e.evaluate(async c => (await window.SbkimRendezvous.setNetwork(c && { code: c })).network, c);
  ok(`Echtes Modul 23 (${wer}): Chefcode gesetzt`, (await code('PROBE12345678')) === 'eigen');
  r = await e.evaluate(() => window.WPPNetz.an({ mitAusschnitt: false })); ok(`Echtes Modul 23 (${wer}), eigenes Netz: eingeschaltet`, r.ok, JSON.stringify(r));
  ok(`Echtes Modul 23 (${wer}): kein Zettel im eigenen Netz geht unverschlüsselt hinaus`, await e.evaluate(() => window.__roh.length > 0 && window.__roh.every(x => JSON.parse(x).ct)));
  // eine Frage, wie sie von der Leitung kommt; je Frage eine Minute später (Modul 23 beantwortet nur wenige je Minute). → was danach hinausging
  let qid = 0; const fragen = (text, vorher = '') => e.evaluate(async ([text, qid, vorher]) => { window.__spaeter += 61000; window.__leitung = []; if (vorher) (0, eval)(vorher);
    { const z = { kind: 'sbkim-query', qid, text, k: 5, toNodeId: 'hier', fromNodeId: 'dort' }, oeff = window.SbkimRendezvous._meta.network !== 'eigen'; for (const x of [...window.__hoerer]) x.tun({ content: oeff ? JSON.stringify(z) : await window.__zu(z, x.marke) }); } await new Promise(g => setTimeout(g, 700)); return window.__leitung.slice(); }, [text, 'q' + (++qid), vorher]);
  let l = await fragen('Mietvertrag Garage'); ok(`Leitung (${wer}), offen: genau ein Zettel mit dem Dateinamen`, l.length === 1 && /sbkim-query-res/.test(l[0]) && /Mietvertrag Garage/.test(l[0]), JSON.stringify(l).slice(0, 200));
  l = await fragen('Zahnarzt Quittung'); ok(`Leitung (${wer}), offen ohne Treffer: Modul 23 schickt einen leeren Zettel (darum reicht „keine Treffer“ gesperrt nicht)`, l.length === 1 && /"results":\[\]/.test(l[0]), JSON.stringify(l).slice(0, 200));
  l = [...await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = true'), ...await fragen('Zahnarzt Quittung')]; ok(`Leitung (${wer}), gesperrt: NICHTS geht hinaus, auch kein leerer Zettel`, l.length === 0, JSON.stringify(l).slice(0, 200));
  l = await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = false; { const E = window.SbkimEmbedding, f = E.embedQuery; E.embedQuery = async s => { window.WFPNativeVault.gate.blocked = true; E.embedQuery = f; return f(s); }; }'); ok(`Leitung (${wer}), mitten in der Antwort gesperrt: nichts geht hinaus`, l.length === 0, JSON.stringify(l).slice(0, 200));
  l = await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = false'); ok(`Leitung (${wer}), wieder offen: die nächste Frage bekommt ihre Antwort`, l.length === 1 && /Mietvertrag Garage/.test(l[0]), JSON.stringify(l).slice(0, 200));
  // Chefcode mitten in der Antwort entfernt; danach fragt jemand öffentlich. pro-chefcode.js schaltet Modul 23 nach dem Wechsel selbst wieder ein
  l = await fragen('Mietvertrag Garage', '{ const E = window.SbkimEmbedding, f = E.embedQuery; E.embedQuery = async s => { E.embedQuery = f; await window.SbkimRendezvous.setNetwork(null); return f(s); }; }'); ok(`Leitung (${wer}), Chefcode mitten in der Antwort entfernt: nichts geht hinaus`, l.length === 0, JSON.stringify(l).slice(0, 200));
  const oeff = await e.evaluate(async () => { window.__leitung = []; const r = await window.SbkimRendezvous.enableAnswering({}); return [r.ok, window.SbkimRendezvous._meta.network, window.__hoerer.size]; }); ok(`Leitung (${wer}), öffentlich: ${beide ? 'Modul 23 lässt sich nicht einschalten' : 'Modul 23 lauscht (ohne seinen Riegel)'}`, JSON.stringify(oeff) === (beide ? '[false,"oeffentlich",0]' : '[true,"oeffentlich",1]'), JSON.stringify(oeff));
  l = [...await fragen('Mietvertrag Garage'), ...await fragen('Zahnarzt Quittung')]; ok(`Leitung (${wer}), öffentlich gefragt: NICHTS geht hinaus, auch kein leerer Zettel`, l.length === 0, JSON.stringify(l).slice(0, 200));
  ok(`Leitung (${wer}): die öffentliche Karte trägt keinen Dateinamen`, !(await e.evaluate(() => window.__roh.filter(x => !JSON.parse(x).ct).join())).includes('Mietvertrag'));
  // ein neuer Code schaltet das Antworten nicht von selbst wieder ein
  await e.waitForFunction(() => JSON.parse(localStorage.getItem('wpp_netz_v1') || '{}').an === false, null, { timeout: 8000 }).catch(() => {}); await code('PROBE87654321'); ok(`Echtes Modul 23 (${wer}): nach neuem Code bleibt das Antworten aus`, !(await e.evaluate(() => window.WPPNetz.darf())));
}
async function teil8() {
  const { page, netz } = await anlegen();
  // 8 der Kasten in den Einstellungen
  const KASTEN = { de: [/Anderen antworten \(Test\)/, /nur im eigenen Netz/, /im eigenen Netz mit Dateinamen/], en: [/Answer others \(test\)/, /only works in your own network/, /own network with file names/], ru: [/Отвечать другим \(тест\)/, /только в своей сети/, /в своей сети именами файлов/], ar: [/الإجابة للآخرين \(اختبار\)/, /فقط في شبكتك الخاصة/, /شبكتك الخاصة بأسماء الملفات/] };
  await page.addScriptTag({ url: '/native/pro-bedienung.js' });
  for (const [lang, [schalter, aus, an]] of Object.entries(KASTEN)) {
    await netz('oeffentlich'); await page.evaluate(l => { window.WPPNetz.aus(); document.documentElement.lang = l; document.getElementById('wppChefcode')?.remove(); document.getElementById('wppNetz')?.remove(); const d = document.createElement('div'); d.id = 'wppChefcode'; document.body.append(d); }, lang);
    await page.waitForSelector('#wppNetz'); const lage = () => page.evaluate(() => { const k = document.getElementById('wppNetz'), [a, b] = [k.querySelector('[data-netz-an]'), k.querySelector('[data-netz-ausschnitt]')]; return { text: k.innerText, zeile: k.querySelector('[data-netz-stand]').textContent, frei: [!a.disabled, !b.disabled], an: a.checked }; });
    let k = await lage(); ok(`Kasten ${lang}: Schalter heißt „(Test)“`, schalter.test(k.text), k.text); ok(`Kasten ${lang}, öffentlich: beide Schalter grau, der Grund steht da`, !k.frei[0] && !k.frei[1] && aus.test(k.zeile), JSON.stringify(k));
    await netz('eigen'); await page.waitForFunction(() => !document.querySelector('#wppNetz [data-netz-an]').disabled, null, { timeout: 4000 }).catch(() => {}); k = await lage(); ok(`Kasten ${lang}: folgt dem Chefcode bei offenen Einstellungen`, k.frei[0] && k.frei[1] && !k.an, JSON.stringify(k));
    await page.locator('#wppNetz [data-netz-an]').click(); await page.waitForFunction(() => window.WPPNetz.stand().an, null, { timeout: 4000 }).catch(() => {}); await page.waitForTimeout(100); k = await lage(); ok(`Kasten ${lang}: eingeschaltet, die Zeile nennt das eigene Netz`, k.an && an.test(k.zeile), JSON.stringify(k));
    ok(`Kasten ${lang}: gemerkt „an“`, await page.evaluate(() => JSON.parse(localStorage.getItem('wpp_netz_v1')).an) === true);
    await netz('oeffentlich'); await page.waitForFunction(() => document.querySelector('#wppNetz [data-netz-an]').disabled, null, { timeout: 4000 }).catch(() => {}); k = await lage(); ok(`Kasten ${lang}: Chefcode entfernt – aus, grau, und „an“ ist vergessen`, !k.an && !k.frei[0] && aus.test(k.zeile) && await page.evaluate(() => !JSON.parse(localStorage.getItem('wpp_netz_v1')).an && !window.SbkimRendezvous._meta.answering), JSON.stringify(k));
  }
}
async function teilStart() {
  // 1 Start mit einem gemerkten „an“ aus einer Fassung vor 1.0.39
  for (const [gespeichert, netzJetzt, soll] of [[false, 'oeffentlich', { an: false, verbunden: 0 }], [true, 'eigen', { an: true, verbunden: 1 }], [true, 'oeffentlich', { an: true, verbunden: 0 }]]) {
    const p = await (await browser.newContext()).newPage(); p.on('pageerror', x => fehler.push(x.message)); await p.clock.install(); await p.addInitScript(([g, n]) => { window.__gespeichert = g; localStorage.setItem('wpp_netz_v1', '{"an":true,"mitAusschnitt":false}'); addEventListener('DOMContentLoaded', () => { window.SbkimRendezvous._meta.network = n; }); }, [gespeichert, netzJetzt]);
    await p.goto('http://127.0.0.1:' + server.address().port + '/probe.html'); await p.clock.runFor(12000); await new Promise(g => setTimeout(g, 600));
    const ist = await p.evaluate(() => ({ an: JSON.parse(localStorage.getItem('wpp_netz_v1')).an, verbunden: window.__verbunden || 0 }));
    ok(`Start mit gemerktem „an“, Netz ${netzJetzt}, Chefcode ${gespeichert ? 'gespeichert' : 'keiner'}: ${soll.verbunden ? 'antwortet wieder' : 'nichts wird verbunden'}${soll.an ? '' : ', das alte „an“ ist vergessen'}`, JSON.stringify(ist) === JSON.stringify(soll), JSON.stringify(ist)); await p.close();
  }
}
try {
  await Promise.all([teil1bis4(), teil6(), teil7(false), teil7(true), teil8(), teilStart()]);
  ok('Keine Seitenfehler', fehler.length === 0, fehler.join(' | '));
} finally { await browser.close(); server.close(); }
console.log(`${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
