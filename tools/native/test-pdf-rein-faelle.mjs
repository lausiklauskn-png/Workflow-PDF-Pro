// Fälle aus der unabhängigen Abnahme von pro-pdf-rein.js (HS-WPP, 22.12.2026): SCHADEN – was bleiben muss – und LECKS – was weg muss. Ohne Browser.
// REIN=<Datei> prüft eine andere Fassung (Gegenprobe). Nur Erfundenes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { root } from './prepare-web.mjs';
const vendor = join(root, 'upstream/workflow-pdf/vendor'), laden = datei => { const m = { exports: {} }; new Function('module', 'exports', readFileSync(datei, 'utf8'))(m, m.exports); return m.exports; };
const L = laden(join(vendor, readdirSync(vendor).find(n => /^pdf-lib.*\.js$/.test(n)))), R = laden(process.env.REIN || join(root, 'native/pro-pdf-rein.js')); R.speichernUmhuellen(L);
const N = L.PDFName.of, S = L.PDFString.of, kern = (d, o) => L.PDFDocument.prototype.save.__kern.call(d, o), wieder = async d => L.PDFDocument.load(await kern(d), { updateMetadata: false }), G = 'GEHEIMWORT4711';
const text = b => { const roh = Buffer.from(b), t = roh.toString('latin1'), l = [t]; for (const m of t.matchAll(/stream\r?\n/g)) { if (t.slice(m.index - 3, m.index) === 'end') continue; const a = m.index + m[0].length; try { l.push(inflateSync(roh.subarray(a, t.indexOf('endstream', a)), { finishFlush: 2 }).toString('latin1')); } catch { /* nicht gepackt */ } } return l.join('\n'); };
const hat = (b, w) => { const t = text(b), g = t.toUpperCase(); return t.includes(w) || g.includes(Buffer.from(w).toString('hex').toUpperCase()) || g.includes([...w].map(c => '00' + c.charCodeAt(0).toString(16)).join('').toUpperCase()); };
/* n Seiten; Seite 2 trägt G */
const bau = async (n = 3) => { const d = await L.PDFDocument.create(), h = await d.embedFont('Helvetica'); for (let i = 1; i <= n; i++) { const p = d.addPage([595, 842]); p.drawText('OFFEN' + i + 'X', { x: 60, y: 700, size: 12, font: h }); if (i === 2) p.drawText(G, { x: 60, y: 600, size: 12, font: h }); } await d.flush(); return d; };
const reg = (d, o) => d.context.register(d.context.obj(o)), annot = (d, i, ...r) => { const p = d.getPage(i); p.node.set(N('Annots'), d.context.obj([...(p.node.Annots()?.asArray() || []), ...r])); };
const feld = (d, name, wert, seite, extra = {}) => reg(d, { Type: 'Annot', Subtype: 'Widget', FT: 'Tx', T: S(name), V: S(wert), Rect: [60, 60, 200, 80], ...extra });
const ohne2 = async d => { const e = await wieder(d); e.removePage(1); return e.save({ useObjectStreams: false }); }, lies = b => L.PDFDocument.load(b, { updateMetadata: false });

test('SCHADEN: ohne Löschung bleibt alles', async t => {
  await t.test('Objekt mit Syntaxfehler: die Schrift, auf die nur es zeigt, bleibt', async () => {
    const d = await bau(1), schrift = d.context.register(d.context.stream('SCHRIFTDATEI')), kaputt = L.PDFInvalidObject.of(new TextEncoder().encode(`<< /Type /FontDescriptor /Descent --210 /FontFile2 ${schrift.objectNumber} 0 R >>`)); d.getPage(0).node.Resources().set(N('Kaputt'), d.context.register(kaputt)); assert.ok(hat(await d.save(), 'SCHRIFTDATEI'));
  });
  await t.test('Vorlese-Struktur, Lesezeichen und Link mit null-Ziel, Feld ohne Kästchen, unsichtbare Unterschrift, Seitenbeschriftung', async () => {
    const d = await bau(), X = d.context, wurzel = X.nextRef(), e = reg(d, { Title: S('LEERZIEL'), Parent: wurzel, Dest: [L.PDFNull, 'Fit'] }); X.assign(wurzel, X.obj({ Type: 'Outlines', First: e, Last: e, Count: 1 })); d.catalog.set(N('Outlines'), wurzel);
    d.catalog.set(N('StructTreeRoot'), reg(d, { Type: 'StructTreeRoot', K: [reg(d, { S: 'P', Pg: d.getPage(0).ref, ActualText: S('VORLESEN') })] })); d.catalog.set(N('PageLabels'), X.obj({ Nums: [0, { P: S('Teil-') }] })); annot(d, 0, reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], Dest: [L.PDFNull, 'Fit'] }));
    const kinderlos = reg(d, { FT: 'Tx', T: S('OHNEKAESTCHEN'), V: S('WERTOHNE') }), sig = feld(d, 'UNTERSCHRIFT', 'WERTSIG', 0, { FT: 'Sig', P: d.getPage(0).ref, Rect: [0, 0, 0, 0] }); const kidOhneParent = feld(d, 'KIND', 'WERTKIND', 0, { P: d.getPage(0).ref }); annot(d, 0, kidOhneParent); const eltern = reg(d, { T: S('ELTERN'), Kids: [kidOhneParent] }); d.catalog.set(N('AcroForm'), X.obj({ Fields: [kinderlos, sig, eltern], CO: [kinderlos], XFA: S('XFADATEN') }));
    const b = await (await wieder(d)).save(); for (const w of ['LEERZIEL', 'VORLESEN', 'Teil-', 'WERTOHNE', 'WERTSIG', 'WERTKIND', 'XFADATEN']) assert.ok(hat(b, w), w); assert.equal((await lies(b)).getPage(0).node.Annots().size(), 2); assert.equal((await R.bytes(b, L)).geaendert, false);
  });
  await t.test('Trailer-ID als eigener Eintrag bleibt; /Annots falschen Typs, Ziel auf sich selbst, 20 000 Lesezeichen tief: kein Abbruch', async () => {
    const d = await bau(), X = d.context; X.trailerInfo.ID = X.register(X.obj([L.PDFHexString.of('AB12'), L.PDFHexString.of('CD34')])); d.getPage(0).node.set(N('Annots'), S('falsch')); const z = X.nextRef(); X.assign(z, X.obj({ D: z })); annot(d, 1, reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], Dest: z }));
    const wurzel = X.nextRef(); let vater = wurzel, erst; for (let i = 0; i < 20000; i++) { const e = X.nextRef(); if (!i) erst = e; else X.lookup(vater).set(N('First'), e); X.assign(e, X.obj({ Title: S('T' + i), Parent: vater, Dest: [d.getPage(i === 19999 ? 1 : 0).ref, 'Fit'] })); vater = e; } X.assign(wurzel, X.obj({ Type: 'Outlines', First: erst, Last: erst })); d.catalog.set(N('Outlines'), wurzel);
    const fehler = []; R.beiFehler = e => fehler.push(e); const e = d; e.removePage(1); const b = await e.save({ useObjectStreams: false }); R.beiFehler = null; assert.deepEqual(fehler, []); assert.ok(hat(b, 'CD34')); assert.ok(hat(b, 'T19998')); assert.equal(hat(b, 'T19999'), false); assert.equal(hat(b, G), false);
  });
});
test('LECKS: nach dem Löschen von Seite 2 ist nichts mehr davon da', async t => {
  await t.test('Notizfenster (Popup) hält die entfernte Notiz nicht fest, auch mit formatiertem Text', async () => {
    const d = await bau(1), a = d.context.nextRef(), p = reg(d, { Type: 'Annot', Subtype: 'Popup', Rect: [0, 0, 9, 9], Parent: a }); d.context.assign(a, d.context.obj({ Type: 'Annot', Subtype: 'Text', Rect: [0, 0, 9, 9], Contents: S(G), RC: S(G), Popup: p })); annot(d, 0, a, p); const e = await wieder(d); e.getPage(0).node.Annots().remove(0); const b = await e.save(); assert.equal(hat(b, G), false); assert.equal((await lies(b)).getPage(0).node.Annots().size(), 0);
    const f = await wieder(d); assert.ok(hat(await f.save(), G), 'mit Notiz bleibt beides');
  });
  await t.test('Feldwerte: Kästchen ohne /P, /CO, XFA, SubmitForm-Liste, Hide – das Feld der behaltenen Seite bleibt', async () => {
    const d = await bau(), X = d.context, geheim = feld(d, 'GEHEIMFELD', G), offen = feld(d, 'offen', 'WERTOFFEN'), halb = X.nextRef(), k1 = reg(d, { Type: 'Annot', Subtype: 'Widget', Rect: [1, 1, 9, 9], Parent: halb }), k2 = reg(d, { Type: 'Annot', Subtype: 'Widget', Rect: [1, 1, 9, 9], Parent: halb }); X.assign(halb, X.obj({ FT: 'Tx', T: S('beide'), V: S('WERTBEIDE'), Kids: [k1, k2] }));
    annot(d, 1, geheim, k2); annot(d, 0, offen, k1, reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], A: { S: 'SubmitForm', Fields: [geheim, S('GEHEIMFELD'), offen], Next: { S: 'Hide', T: geheim } } })); d.catalog.set(N('AcroForm'), X.obj({ Fields: [geheim, offen, halb], CO: [geheim, offen], XFA: S(G) }));
    const b = await ohne2(d); assert.equal(hat(b, G), false, 'Wert'); assert.equal(hat(b, 'GEHEIMFELD'), false, 'Feldname'); assert.ok(hat(b, 'WERTOFFEN') && hat(b, 'WERTBEIDE')); const f = (await lies(b)).catalog.lookup(N('AcroForm')); assert.equal(f.lookup(N('Fields')).size(), 2); assert.equal(f.lookup(N('CO')).size(), 1);
  });
  await t.test('setText + save: der alte Wert steckt nicht im alten Erscheinungsbild', async () => {
    const d = await bau(1), f = d.getForm().createTextField('x'); f.setText(G); f.addToPage(d.getPage(0), { x: 60, y: 60, width: 200, height: 20 }); const e = await L.PDFDocument.load(await d.save()); e.getForm().getTextField('x').setText('NEUERWERT'); const b = await e.save(); assert.equal(hat(b, G), false); assert.ok(hat(b, 'NEUERWERT'));
  });
  await t.test('Vorlese-Struktur über Lesezeichen /SE und Aktion /SD, Beschriftung, Ordner ohne Ziel, Namen und /Limits', async () => {
    const d = await bau(), X = d.context, st = X.nextRef(), el = reg(d, { S: 'P', P: st, Pg: d.getPage(1).ref, ActualText: S(G) }), el1 = reg(d, { S: 'P', P: st, Pg: d.getPage(0).ref, K: [el], ActualText: S('VORLESEN') }); X.assign(st, X.obj({ Type: 'StructTreeRoot', K: [el1, el] })); d.catalog.set(N('StructTreeRoot'), st); d.catalog.set(N('PageLabels'), X.obj({ Nums: [0, { S: 'D' }, 1, { P: S('GEHEIMTEIL') }] }));
    const w = X.nextRef(), ordner = X.nextRef(), kind = reg(d, { Title: S('GEHEIMKIND'), Parent: ordner, Dest: [d.getPage(1).ref, 'Fit'] }), bleibt = reg(d, { Title: S('BLEIBT'), Parent: w, Dest: [d.getPage(2).ref, 'Fit'], SE: el1, Prev: ordner }); X.assign(ordner, X.obj({ Title: S('GEHEIMORDNER'), Parent: w, First: kind, Last: kind, Count: 1, Next: bleibt })); X.assign(w, X.obj({ Type: 'Outlines', First: ordner, Last: bleibt, Count: 3 })); d.catalog.set(N('Outlines'), w);
    annot(d, 0, reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], A: { S: 'GoTo', D: [d.getPage(2).ref, 'Fit'], SD: [el1, 'Fit'] } })); d.catalog.set(N('Names'), X.obj({ Dests: { Kids: [reg(d, { Limits: [S('a'), S('zGEHEIMNAME')], Names: [S('a'), X.obj([d.getPage(0).ref, 'Fit']), S('zGEHEIMNAME'), X.obj([d.getPage(1).ref, 'Fit'])] })] } }));
    const b = await ohne2(d); for (const x of [G, 'VORLESEN', 'GEHEIMTEIL', 'GEHEIMKIND', 'GEHEIMORDNER', 'GEHEIMNAME']) assert.equal(hat(b, x), false, x); assert.ok(hat(b, 'BLEIBT')); const e = await lies(b); assert.equal(e.getPage(0).node.Annots().size(), 1, 'Link auf Seite 3 bleibt'); assert.equal(e.catalog.lookup(N('Outlines')).lookup(N('First')).lookup(N('Title')).decodeText(), 'BLEIBT');
  });
  await t.test('Kopieren in ein neues Dokument: Name eines Ziels und Struktur kommen nicht mit', async () => {
    const d = await bau(), X = d.context; annot(d, 0, reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], Dest: S('GEHEIMNAME') }), reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], A: { S: 'GoTo', D: [d.getPage(0).ref, 'Fit'], SD: [reg(d, { S: 'P', ActualText: S(G) }), 'Fit'] } }), reg(d, { Type: 'Annot', Subtype: 'Link', Rect: [1, 1, 9, 9], A: { S: 'URI', URI: S('https://beispiel.invalid') } })); d.catalog.set(N('Dests'), X.obj({ GEHEIMNAME: [d.getPage(1).ref, 'Fit'] }));
    const z = await L.PDFDocument.create(); (await z.copyPages(await wieder(d), [0, 2])).forEach(p => z.addPage(p)); const b = await z.save(); assert.equal(hat(b, 'GEHEIMNAME'), false); assert.equal(hat(b, G), false); assert.ok(hat(b, 'beispiel.invalid'));
  });
  await t.test('Alte Dateien: ersetztes Erscheinungsbild, Notiz nur mit /RC, zusammengeführt und gepackt; fremde Datei mit denselben Resten bleibt', async () => {
    const rest = async (f, eigen) => { const d = await bau(1); if (!eigen) { d.setProducer('Fremdes Programm'); d.setCreator('Fremd'); } f(d); const b = await kern(d); return [b, await R.bytes(b, L)]; };
    for (const f of [d => d.context.register(d.context.flateStream(G)), d => reg(d, { Type: 'Annot', Subtype: 'Text', Rect: [0, 0, 9, 9], RC: S(G) }), d => { d.setCreator('Workflow PDF Pro · zusammengeführt'); reg(d, { V: S(G) }); }]) { const [b, r] = await rest(f, true); assert.ok(hat(b, G)); assert.equal(r.geaendert, true); assert.equal(hat(r.bytes, G), false); const [c, q] = await rest(f.toString().includes('setCreator') ? d => reg(d, { V: S(G) }) : f, false); assert.equal(q.bytes, c); }
  });
  await t.test('Etwas Unlesbares hält die gelöschte Seite fest: gespeichert, aber gemeldet; beim Lesen grund gegenpruefung', async () => {
    const d = await bau(), k = L.PDFInvalidObject.of(new TextEncoder().encode(`<< /X --1 /Y ${d.getPage(1).ref.objectNumber} 0 R >>`)); d.catalog.set(N('Kaputt'), d.context.register(k)); d.removePage(1); const f = []; R.beiFehler = e => f.push(e); const b = await d.save(); R.beiFehler = null; assert.equal(f.length, 1); assert.equal((await lies(b)).getPageCount(), 2); const r = await R.bytes(b, L); assert.deepEqual([r.grund, r.geaendert, r.verdacht], ['gegenpruefung', false, true]);
  });
});
