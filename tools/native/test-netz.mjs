// „Im Netz antworten“ (native/native-netz.js, Pro-Umbau 14 A3, Klaus' Antwort 5): echtes Modul 04 des Kerns, Sprachmodell gestellt
// (Wort-Hash, 384 Stellen), Modul 23 auf das Nötige gestellt (kein Relais). Die Datenbank WorkflohPDF1 legt die Probe an wie der Kern
// (Fächer docs und vektoren, Blöcke zu 64 Abschnitten). Geprüft:
//   1 öffentlich: der Korpus trägt nur Dateinamen, nie Seitentext; „Meier“ (nur im Text) wird nicht gefunden, der Dateiname schon
//   2 eigenes Netz + Ausschnitt: ein langer Brief (130 Abschnitte, „Hans Meier“ nur im letzten) wird gefunden, eine Zeile je Dokument,
//     der Ausschnitt zeigt „Meier“, ≤ 200 Zeichen
//   3 ein neues Dokument nach dem Einschalten wird ohne Aus/An gefunden (Korpus als Funktion, nach enableAnswering gesetzt)
//   4 wechselt das Netz auf öffentlich, antwortet der Ausschnitt-Filter nichts
//   6 gesperrte Ablage: keine Antwort, auch kein Dateiname; auch wenn mitten in einer Antwort gesperrt wird; danach wieder ohne Aus/An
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
    connectAndAnnounce: async () => ({ ok: true }),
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
  window.__leitung = []; window.__spaeter = 0; { const jetzt = Date.now.bind(Date); Date.now = () => jetzt() + window.__spaeter; }
  window.SbkimSpore = { getOwnSpore: async () => ({ id: 'hier', publicKey: 'x', name: 'Probe' }) };
  window.SbkimNostrRelay = { subscribe(f, tun) { (window.__hoerer ||= []).push(tun); return () => {}; }, publish: async ev => { window.__leitung.push(ev.content); return { ok: true }; } };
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
try {
  const page = await browser.newPage(), fehler = [];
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

  // 1 öffentlich
  await page.evaluate(() => { window.SbkimRendezvous._meta.network = 'oeffentlich'; });
  let r = await page.evaluate(() => window.WPPNetz.an({ mitAusschnitt: false }));
  ok('Öffentlich: Antworten lässt sich einschalten', r.ok, JSON.stringify(r));
  ok('Öffentlich: Mit Ausschnitt wird außerhalb des eigenen Netzes abgewiesen', !(await page.evaluate(() => window.WPPNetz.an({ mitAusschnitt: true }))).ok);
  r = await page.evaluate(() => window.WPPNetz.an({ mitAusschnitt: false }));
  const eingebettet = await page.evaluate(() => window.__eingebettet.slice());
  ok('Öffentlich: eingebettet werden nur Dateinamen (nie Seitentext)', eingebettet.length > 0 && eingebettet.every(s => /^Dokument · /.test(s) && !/Absatz|Meier|Hauptstraße/.test(s)), JSON.stringify(eingebettet.slice(0, 3)));
  let h = await frage('Mietvertrag Garage');
  ok('Öffentlich: der Dateiname wird gefunden', h.some(x => /Mietvertrag Garage/.test(x.label)), JSON.stringify(h.map(x => x.label)));
  ok('Öffentlich: keine Antwortzeile trägt Seitentext', h.every(x => !/Absatz|Hauptstraße/.test(x.label)));
  h = await frage('freundlichen Grüßen Hans Meier');
  ok('Öffentlich: „Hans Meier“ (nur im Text) findet den Brief nicht', !h.some(x => /Schreiben Lieferung/.test(x.label)), JSON.stringify(h.map(x => x.label)));

  // 2 eigenes Netz mit Ausschnitt
  await page.evaluate(() => { window.SbkimRendezvous._meta.network = 'eigen'; });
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

  // 4 Netz wechselt auf öffentlich: Ausschnitt-Filter schweigt
  await page.evaluate(() => { window.SbkimRendezvous._meta.network = 'oeffentlich'; });
  h = await frage('freundlichen Grüßen Hans Meier');
  ok('Netz auf öffentlich gewechselt: der Ausschnitt-Filter antwortet nichts', h.length === 0, JSON.stringify(h));

  // 6 gesperrte Ablage (WPP-B5 für HS-WPP, 23.12.2026): gar keine Antwort, auch kein Dateiname; „keine“ = Modul 23 bekommt nichts, was es hinausgeben könnte
  const antwort = q => page.evaluate(q => Promise.race([window.SbkimRendezvous.frage(q).then(l => l.map(x => x.label), e => 'Fehler: ' + e.message), new Promise(g => setTimeout(g, 1500, 'keine'))]), q);
  const tor = (feld, v) => page.evaluate(([f, v]) => { window.WFPNativeVault ||= { gate: { blocked: false, fault: false, pausing: false } }; if (f) window.WFPNativeVault.gate[f] = v; }, [feld, v]);
  for (const [netz, mitAusschnitt, q, findet] of [['oeffentlich', false, 'Mietvertrag Garage', /Mietvertrag Garage/], ['eigen', true, 'freundlichen Grüßen Hans Meier', /Schreiben Lieferung/]]) {
    const wie = mitAusschnitt ? 'Eigenes Netz' : 'Öffentlich';
    await tor(''); await page.evaluate(n => { window.SbkimRendezvous._meta.network = n; }, netz); await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }), mitAusschnitt);
    let a = await antwort(q); ok(wie + ', Ablage offen: antwortet', Array.isArray(a) && a.some(x => findet.test(x)), JSON.stringify(a));
    for (const [feld, was] of [['blocked', 'gesperrt'], ['fault', 'gestört'], ['pausing', 'wird gerade gesperrt']]) { await tor(feld, true); a = await antwort(q); ok(`${wie}, Ablage ${was}: keine Antwort, auch kein Dateiname`, a === 'keine', JSON.stringify(a)); await tor(feld, false); }
    ok(wie + ', Ablage gesperrt: auch wer den Bestand direkt liest, bekommt nichts', await page.evaluate(async () => { window.WFPNativeVault.gate.blocked = true; const l = await window.WPPNetz.lesen(); window.WFPNativeVault.gate.blocked = false; return l.docs.length + l.stuecke.size; }) === 0);
    ok(wie + ': der Riegel von Modul 23 (canAnswer) sagt dasselbe', JSON.stringify(await page.evaluate(() => { const G = window.WFPNativeVault.gate, f = window.SbkimRendezvous._riegel; if (typeof f !== 'function') return null; const l = [f()]; G.blocked = true; l.push(f()); G.blocked = false; return l; })) === '[true,false]');
    a = await antwort(q); ok(wie + ', wieder offen: antwortet ohne Aus/An', Array.isArray(a) && a.some(x => findet.test(x)), JSON.stringify(a));
    // mitten in einer laufenden Antwort gesperrt: beim Vergleichen der Frage, also nachdem der Bestand schon gelesen ist
    await page.evaluate(() => { const E = window.SbkimEmbedding, f = E.embedQuery; window.__zurueck = () => { E.embedQuery = f; window.WFPNativeVault.gate.blocked = false; }; E.embedQuery = async s => { window.WFPNativeVault.gate.blocked = true; await new Promise(g => setTimeout(g, 50)); return f(s); }; });
    a = await antwort(q); await page.evaluate(() => window.__zurueck()); ok(wie + ', während der Antwort gesperrt: keine Antwort', a === 'keine', JSON.stringify(a));
    await page.evaluate(() => window.WPPNetz.aus()); ok(wie + ', aus: der Riegel ist zurückgenommen', await page.evaluate(() => window.SbkimRendezvous._riegel === null));
    // eine Fassung von Modul 23, die canAnswer ablehnt: eingeschaltet und trotzdem dicht
    await page.evaluate(() => { window.__ohneRiegel = true; }); r = await page.evaluate(m => window.WPPNetz.an({ mitAusschnitt: m }).catch(e => ({ ok: false, grund: e.message })), mitAusschnitt); await tor('blocked', true); a = await antwort(q); ok(wie + ', Modul 23 ohne Riegel: lässt sich einschalten und schweigt gesperrt', r.ok && a === 'keine', JSON.stringify([r, a]));
    await tor('blocked', false); await page.evaluate(() => { window.__ohneRiegel = false; window.WPPNetz.aus(); });
  }

  // 5 keine Versionssprünge
  ok('Die Datenbank des Kerns bleibt auf Version 3', (await version()) === 3);
  await page.evaluate(() => window.WPPNetz.aus());
  ok('Aus: Modul 23 antwortet nicht mehr', !(await page.evaluate(() => window.SbkimRendezvous._meta.answering)));
  // 7 auf der Leitung, mit dem echten Modul 23: es schickt auch eine LEERE Trefferliste hinaus. Gesperrt darf gar nichts hinausgehen, auch kein leerer Zettel
  // Seit Sage a759d24 fragt das Modul selbst nach (canAnswer). Darum zweimal: „nur die Hülle“ nimmt ihm die Angabe weg, sonst verdeckte sein Riegel eine
  // undichte Hülle; „beide Riegel“ ist der wirkliche Stand. Beim Unterschreiben danach fragt niemand mehr: gesperrt in diesem Augenblick, geht die Antwort hinaus
  for (const beide of [false, true]) {
  const wer = beide ? 'beide Riegel' : 'nur die Hülle';
  const e = await browser.newPage(); if (!beide) await e.addInitScript(() => { window.__nurHuelle = true; }); e.on('pageerror', x => fehler.push(x.message)); await e.goto('http://127.0.0.1:' + server.address().port + '/echt.html'); await e.waitForFunction(() => window.WPPNetz && window.SbkimRendezvous && window.SbkimMatch);
  await e.evaluate(async () => { const db = await new Promise(g => { const r = indexedDB.open('WorkflohPDF1', 3); r.onupgradeneeded = () => { for (const n of ['folders', 'docs', 'files', 'texte', 'vektoren']) if (!r.result.objectStoreNames.contains(n)) r.result.createObjectStore(n, { keyPath: 'id' }); }; r.onsuccess = () => g(r.result); });
    await new Promise(g => { const t = db.transaction('docs', 'readwrite'); t.objectStore('docs').put({ id: 'm1', name: 'Mietvertrag Garage.pdf', createdAt: 1, pages: [{}] }); t.oncomplete = g; }); db.close(); });
  r = await e.evaluate(() => window.WPPNetz.an({ mitAusschnitt: false })); ok(`Echtes Modul 23 (${wer}): eingeschaltet`, r.ok, JSON.stringify(r));
  // eine Frage, wie sie von der Leitung kommt; je Frage eine Minute später (Modul 23 beantwortet nur wenige je Minute). → was danach hinausging
  let qid = 0; const fragen = (text, vorher = '') => e.evaluate(async ([text, qid, vorher]) => { window.__spaeter += 61000; window.__leitung = []; if (vorher) (0, eval)(vorher);
    for (const tun of window.__hoerer) tun({ content: JSON.stringify({ kind: 'sbkim-query', qid, text, k: 5, toNodeId: 'hier', fromNodeId: 'dort' }) }); await new Promise(g => setTimeout(g, 700)); return window.__leitung.slice(); }, [text, 'q' + (++qid), vorher]);
  let l = await fragen('Mietvertrag Garage'); ok(`Leitung (${wer}), offen: genau ein Zettel mit dem Dateinamen`, l.length === 1 && /sbkim-query-res/.test(l[0]) && /Mietvertrag Garage/.test(l[0]), JSON.stringify(l).slice(0, 200));
  l = await fragen('Zahnarzt Quittung'); ok(`Leitung (${wer}), offen ohne Treffer: Modul 23 schickt einen leeren Zettel (darum reicht „keine Treffer“ gesperrt nicht)`, l.length === 1 && /"results":\[\]/.test(l[0]), JSON.stringify(l).slice(0, 200));
  l = [...await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = true'), ...await fragen('Zahnarzt Quittung')]; ok(`Leitung (${wer}), gesperrt: NICHTS geht hinaus, auch kein leerer Zettel`, l.length === 0, JSON.stringify(l).slice(0, 200));
  l = await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = false; { const E = window.SbkimEmbedding, f = E.embedQuery; E.embedQuery = async s => { window.WFPNativeVault.gate.blocked = true; E.embedQuery = f; return f(s); }; }'); ok(`Leitung (${wer}), mitten in der Antwort gesperrt: nichts geht hinaus`, l.length === 0, JSON.stringify(l).slice(0, 200));
  l = await fragen('Mietvertrag Garage', 'window.WFPNativeVault.gate.blocked = false'); ok(`Leitung (${wer}), wieder offen: die nächste Frage bekommt ihre Antwort`, l.length === 1 && /Mietvertrag Garage/.test(l[0]), JSON.stringify(l).slice(0, 200));
  await e.close();
  }
  ok('Keine Seitenfehler', fehler.length === 0, fehler.join(' | '));
} finally { await browser.close(); server.close(); }
console.log(`${gruen} grün · ${rot} ROT`);
process.exit(rot ? 1 : 0);
