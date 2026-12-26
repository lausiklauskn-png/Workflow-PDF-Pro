// Kein stiller Datenverlust im Fach „docs“ (Bausitzung WPP-B5, 21.12.2026; Kern 1.2.5 DB.aendern, Hülle WPPDocAendern in native-ocr.js, Tor
// vault-gate.js/vault-db.js): wer im Hintergrund eine Angabe speichert, nimmt nicht zurück, was der Nutzer inzwischen gespeichert hat.
// Die Reihenfolge wird ERZWUNGEN: der Hintergrund will schreiben und wird angehalten (ohne aendern: er hat schon gelesen) → der Nutzer
// ändert über die echten Bedienwege → der Hintergrund schreibt. Geprüft in der Datenbank, sofort und nach dem Neuladen, in Browser, Tresor
// und Demo. Dazu: weitertippen, während Seiten geordnet/angehängt werden oder das Dokument wechselt – kein Zeichen fehlt.
// Nur erfundene Testdaten. WWW=<Ordner> prüft ein anderes Bündel (Gegenprobe tools/native/gegenprobe-db-schutz.mjs). TEIL=BC fährt nur diese Teile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root } from './prepare-web.mjs';
import { umgebung, WWW } from './bibliothek-umgebung.mjs';

const TRESOR = { configured: true, internal: false, location: 'probe', id: 'vault-probe', folder: 'Erfundene Ablage', unlocked: true, reachable: true };
const ORTE = [['Browser', { app: false }], ['Tresor', { app: true, tresor: true }], ['Demo', { app: false, vorher: { wpp_demo_v1: '1', 'WPP-Demo-v1:wpp_demo_bestand_v1': '1' } }]];
const AKTIONEN = ['umbenennen', 'einordnen', 'feldwert', 'loeschen'];

async function bereit(page) {
  await page.waitForFunction(() => window.__wfpdf && window.PDFLib && window.WFP?.DB && (!window.WFPNativeVault || !WFPNativeVault.gate.blocked), null, { timeout: 60000 });
  await page.waitForTimeout(200);
}
async function neuLaden(page) {
  await page.evaluate(async () => { await window.WFPNativeVault?.withStorage?.(s => s.flush()); });
  await page.reload(); await bereit(page);
}
/* Hält den Hintergrund an: vor seinem DB.aendern; gibt es das nicht (Gegenprobe, alter Weg), nach seinem DB.get, also mit altem Stand in der Hand.
   nachPruefung: erst, wenn die Prüfung des Kerns gerechnet hat. abGet: das wievielte Lesen von „docs“ auf dem alten Weg gehört dem Hintergrund.
   wer: nur anhalten, wenn dieser Name im Aufrufstapel steht (sonst träfe es zufällig einen anderen Schreiber, z. B. den Briefkopf des Kerns). */
const halter = (page, nachPruefung, abGet = 1, wer = '') => page.evaluate(([nachPruefung, abGet, wer]) => {
  const D = window.WFP.DB, get = D.get, aendern = D.aendern, E = window.WFP.Eingang, pruefen = E.pruefen;
  let scharf = !nachPruefung, n = 0; window.__gelesen = null;
  const halten = name => { scharf = false; D.get = get; D.aendern = aendern; return new Promise(ja => { window.__weiter = ja; window.__gelesen = name; }); };
  if (nachPruefung) E.pruefen = async function (...x) { const r = await pruefen.apply(this, x); scharf = true; E.pruefen = pruefen; return r; };
  D.get = async function (fach, id) { const r = await get.call(D, fach, id); if (scharf && fach === 'docs' && ++n >= abGet && !aendern) await halten(r ? r.name : 'nichts'); return r; };
  if (aendern) D.aendern = async function (fach, id, fn) { if (scharf && fach === 'docs' && (!wer || new Error().stack.includes(wer))) { window.__stapel = new Error().stack; await halten(((await get.call(D, fach, id)) || {}).name || 'nichts'); } return aendern.call(D, fach, id, fn); };
}, [nachPruefung, abGet, wer]);
const fertig = page => page.evaluate(() => Promise.race([window.__fertig, new Promise(ja => setTimeout(() => ja('nicht fertig geworden'), 30000))]));
const gelesen = page => page.waitForFunction(() => window.__gelesen, null, { timeout: 30000 });
const inDb = (page, id) => page.evaluate(id => window.WFP.DB.get('docs', id).then(d => (d ? JSON.parse(JSON.stringify(d)) : null)), id);
async function bisDb(page, id, f, arg) {   // pollt selbst: waitForFunction mit einer async-Funktion wäre sofort erfüllt
  for (let i = 0; i < 100; i++) { if (f(await inDb(page, id), arg)) return; await page.waitForTimeout(50); }
  assert.fail('Änderung kam nicht in der Datenbank an: ' + f);
}
async function zu(page) { await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on') && !window.__wfpdf.S.doc); await page.waitForTimeout(150); }

test('A Bündel: Kern mit DB.aendern, Hülle schreibt nirgends einen ganzen Dokument-Datensatz', { skip: !!process.env.TEIL && !process.env.TEIL.includes('A') }, async () => {
  assert.match(await readFile(join(WWW, 'assets/db.js'), 'utf8'), /window\.WFP\.dbAendern = dbAendern/, 'Kern ab 1.2.5');
  for (const f of (await readdir(join(root, 'native'))).filter(f => /\.m?js$/.test(f) && f !== 'vault-db.js')) {
    // Einzige Ausnahme: native-vault.js spielt den Notstand ein, bevor irgendjemand liest – dort IST der ganze Datensatz gemeint (eingespielt bzw. neue Kopie)
    const q = (await readFile(join(root, 'native', f), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '').replace("gebunden.put('docs',x.record)", '').replace("gebunden.put('docs',d)", '');
    assert.equal(/\bput\(\s*'docs'/.test(q), false, f + ": DB.put('docs', …) schriebe den ganzen Datensatz – WPPDocAendern nehmen");
  }
});

test('Datenbank-Schutz', async t => {
  const u = await umgebung(t), teil = process.env.TEIL || '', sub = t.test.bind(t);
  t = { test: (name, fn) => sub(name, { skip: !!teil && !teil.includes(name[0]) }, fn) };
  const seite = async o => {
    if (o.tresor) { u.fx.records.clear(); u.fx.ueber = { state: () => TRESOR }; } else u.fx.ueber = null;
    const r = await u.seite({ app: o.app, vorher: o.vorher || null, ohneWarten: true }); await bereit(r.page); return r;
  };
  // still einlesen: sonst öffnet und prüft der Kern das Dokument sofort, bevor der Halter steht
  const dokument = (page, name) => page.evaluate(async n => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica);
    pdf.addPage([595, 842]).drawText(n + ' - erfundenes Musterschreiben aus Musterstadt', { x: 50, y: 780, size: 14, font: f });
    return (await window.__wfpdf.importDateien([new File([await pdf.save()], n + '.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id; }, name);

  for (const [ort, opt] of ORTE) await t.test(`B ${ort}: die Prüfung des Kerns will schreiben, der Nutzer ändert, die Prüfung schreibt – umbenennen, einordnen, Feldwert, löschen`, async () => {
    const { page, fehler } = await seite(opt);
    assert.equal(await page.evaluate(() => Boolean(window.WFPDemo?.aktiv)), ort === 'Demo');
    assert.equal(await page.evaluate(() => window.WFPNativeVault?.aktiv?.()?.location || ''), ort === 'Tresor' ? 'probe' : '');
    await page.evaluate(async () => { const o = { id: 'ordnerProbe', name: 'Erfundener Ordner', createdAt: new Date().toISOString() }; await window.WFP.DB.put('folders', o); window.__wfpdf.S.ordner.push(o); });
    const ids = {}, da = { umbenennen: d => d?.name === 'Neu benannt', einordnen: d => d?.folderId === 'ordnerProbe', feldwert: d => d?.fields[0]?.value === 'Mara', loeschen: d => d === null }, sofort = [];
    for (const a of AKTIONEN) {
      const id = ids[a] = await dokument(page, 'Muster ' + a);
      if (a === 'feldwert') await page.evaluate(async id => { const d = await window.WFP.DB.get('docs', id); d.fields = [{ id: 'f1', page: 0, type: 'text', label: 'Vorname', x: 20, y: 30, w: 40, h: 4, value: '', geprueft: true }]; await window.WFP.DB.put('docs', d); }, id);
      await halter(page, true);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id);
      await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && document.querySelector('#seiten .seite'), id);
      await gelesen(page); assert.equal(await page.evaluate(() => window.__gelesen), 'Muster ' + a, 'die Prüfung kennt nur den alten Stand');
      if (a === 'umbenennen') { await page.fill('#edName', 'Neu benannt'); await bisDb(page, id, d => d.name === 'Neu benannt'); }
      if (a === 'feldwert') {
        await page.evaluate(() => { const S = window.__wfpdf.S; S.doc.fields[0].value = 'Mara'; document.getElementById('edName').dispatchEvent(new Event('input')); });   // der Kern speichert (speichern(), 350 ms)
        await bisDb(page, id, d => d.fields[0].value === 'Mara');
      }
      if (a === 'einordnen') { await zu(page); await page.evaluate(id => window.__wfpdf.dlg.verschieben(id), id); await page.click('#modals [data-o="ordnerProbe"]'); await bisDb(page, id, d => d.folderId === 'ordnerProbe'); }
      if (a === 'loeschen') { await zu(page); await page.evaluate(id => { void window.__wfpdf.dlg.loeschen(id); }, id); await page.click('#modals [data-j]'); await bisDb(page, id, d => d === null); }
      await page.evaluate(() => window.__weiter());
      await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(150);
      // Gleich nach dem Schreiben der Prüfung: ein offenes Dokument speichert der Kern beim Schließen noch einmal ganz und verdeckt den Verlust
      // (beendet Android die App vorher oder lädt jemand neu – wie der Copilot in Teil L –, ist er endgültig)
      if (!da[a](await inDb(page, id))) sofort.push(a);
      // Der Befund steht auch im Speicher (offenes Dokument und Liste), sonst nähme deren nächstes Speichern ihn zurück
      if (a !== 'loeschen') assert.deepEqual(await page.evaluate(id => { const S = window.__wfpdf.S; return [S.doc, S.docs.find(x => x.id === id)].filter(Boolean).map(x => !!x.pruefung); }, id).then(l => l.every(Boolean)), true, `${ort}, ${a}: Prüfbericht im Speicher`);
      if (await page.evaluate(() => !!window.__wfpdf.S.doc)) await zu(page);
    }
    await neuLaden(page);
    const d = {}; for (const a of AKTIONEN) d[a] = await inDb(page, ids[a]);
    const verloren = AKTIONEN.filter(a => sofort.includes(a) || !da[a](d[a]));
    assert.equal(verloren.length, 0, `${ort}: verloren gegangen: ${verloren.join(', ')}`);
    for (const a of ['umbenennen', 'einordnen', 'feldwert']) assert.ok(d[a].pruefung?.stand, `${ort}: der Prüfbericht (${a}) kam trotzdem an`);
    assert.deepEqual(await page.evaluate(() => window.__wfpdf.S.docs.map(d => d.name).sort()), ['Muster einordnen', 'Muster feldwert', 'Neu benannt'], ort + ': Bibliothek nach dem Neuladen');
    if (ort === 'Tresor') assert.equal([...u.fx.records.keys()].some(k => k === JSON.stringify(['docs', ids.loeschen])), false, 'auch im Tresor-Ordner gelöscht');
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`C ${ort}: „Großes Dokument“ (pruefGefragt), unsichtbare Textschicht (native-ocr), Briefkopf – jeder schreibt nur seine Angabe`, async () => {
    const { page, fehler } = await seite(opt);
    const gross = await page.evaluate(async () => { const p = await PDFLib.PDFDocument.create(); for (let i = 0; i < 61; i++) p.addPage([200, 280]); return (await window.__wfpdf.importDateien([new File([await p.save()], 'Muster gross.pdf', { type: 'application/pdf' })], null, { still: true }))[0].id; });
    await halter(page, false, 2); await page.evaluate(id => { void window.__wfpdf.oeffneDok(id); }, gross);
    await gelesen(page); await page.fill('#edName', 'Gross benannt'); await bisDb(page, gross, d => d.name === 'Gross benannt');
    await page.evaluate(() => window.__weiter()); await bisDb(page, gross, d => !!d.pruefGefragt);
    assert.equal((await inDb(page, gross)).name, 'Gross benannt', ort + ': pruefGefragt nimmt die Umbenennung nicht zurück');
    await page.evaluate(() => document.querySelectorAll('#modals .dlg-grund').forEach(x => x.remove())); await zu(page);
    // Textschicht des geschlossenen Dokuments, während es in einen Ordner wandert
    const scan = await dokument(page, 'Muster scan');
    await page.evaluate(async id => { const D = window.WFP.DB, r = await D.get('texte', id); r.ocr = { erkannt: [0] }; await D.put('texte', r); }, scan);
    await halter(page, false, 2); await page.evaluate(id => { window.__schicht = window.WPPOcr.textschicht(id).then(() => 'ok', e => String(e)); }, scan); await gelesen(page);
    await page.evaluate(async id => { const d = window.__wfpdf.S.docs.find(x => x.id === id); d.folderId = 'ordnerProbe'; await window.WFP.DB.put('docs', d); window.__weiter(); }, scan);
    assert.equal(await page.evaluate(() => window.__schicht), 'ok', ort + ': Textschicht abgelegt');
    const s = await inDb(page, scan); assert.ok(s.wppOcr, ort + ': Vermerk der Textschicht da'); assert.equal(s.folderId, 'ordnerProbe', ort + ': Textschicht nimmt den Ordner nicht zurück');
    assert.ok(await page.evaluate(id => !!window.__wfpdf.S.docs.find(x => x.id === id).wppOcr, scan), ort + ': Vermerk auch in der Liste, sonst nähme das nächste Verschieben ihn weg');
    // Briefkopf (Kern): am offenen Dokument ist der Name neuer als in der Liste
    const brief = await dokument(page, 'Muster brief'); await page.evaluate(id => window.__wfpdf.oeffneDok(id), brief); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && document.querySelector('#seiten .seite'), brief);
    await page.fill('#edName', 'Brief benannt'); await bisDb(page, brief, d => d.name === 'Brief benannt');
    await page.evaluate(id => window.WFP.BriefkopfAnsicht.setzen(id, [[['Stadtwerke Musterstadt', 8, 6, 60, 1.6], ['Musterstadt, 01.12.2026', 60, 20, 30, 1.6], ['Rechnung 4711', 8, 28, 40, 1.6]]]), brief);
    const b = await inDb(page, brief); assert.equal(b.name, 'Brief benannt', ort + ': Briefkopf nimmt den Namen nicht zurück'); assert.ok(b.briefkopf, ort + ': Briefkopf da');
    await neuLaden(page); assert.deepEqual([(await inDb(page, gross)).name, (await inDb(page, scan)).folderId, !!(await inDb(page, scan)).wppOcr, (await inDb(page, brief)).name], ['Gross benannt', 'ordnerProbe', true, 'Brief benannt'], ort + ': nach dem Neuladen');
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`D ${ort}: DB.aendern – fehlend, false, Wurf, gleichzeitig, mit put, sofort sichern`, async () => {
    const { page } = await seite(opt);
    const e = await page.evaluate(async () => {
      const D = window.WFP.DB, get = id => D.get('docs', id), aus = {}, V = window.WFPNativeVault, tresor = !!V?.aktiv?.(), sichern = () => (tresor ? V.withStorage(s => s.flush()) : null);
      const neu = async (id, x) => { await D.put('docs', { id, name: 'A', folderId: null, fields: [], ...x }); await sichern(); };
      aus.fehlt = [await D.aendern('docs', 'gibtEsNicht', d => { d.name = 'x'; }), (await get('gibtEsNicht')) || null];
      await neu('eins'); aus.falsch = [await D.aendern('docs', 'eins', d => { d.name = 'x'; return false; }), (await get('eins')).name];
      aus.wurf = [await D.aendern('docs', 'eins', d => { d.name = 'x'; throw new Error('erfunden'); }).then(() => 'ging', x => x.message), (await get('eins')).name];
      aus.danach = (await D.aendern('docs', 'eins', d => { d.name = 'geht noch'; })).name;                    // ein Wurf sperrt nichts
      // Zwei gleichzeitig, dann eine Änderung und ein ganzes Speichern gleichzeitig (in beiden Reihenfolgen): beides bleibt
      await neu('zwei'); await Promise.all([D.aendern('docs', 'zwei', d => { d.name = 'Z'; }), D.aendern('docs', 'zwei', d => { d.folderId = 'o'; })]); let z = await get('zwei'); aus.zwei = [z.name, z.folderId];
      await neu('drei'); const g = await get('drei'); g.folderId = 'o'; const p = D.aendern('docs', 'drei', d => { d.pruefung = 1; }), q = D.put('docs', g); await Promise.all([p, q]); z = await get('drei'); aus.drei = z.folderId;
      await neu('vier'); const v = await get('vier'); v.folderId = 'o'; const q2 = D.put('docs', v), p2 = D.aendern('docs', 'vier', d => { d.pruefung = 1; }); await Promise.all([p2, q2]); z = await get('vier'); aus.vier = [z.folderId, z.pruefung];
      // ganzes Speichern bzw. Löschen genau dann, wenn die Änderung noch liest (viele Abstände, einer trifft)
      aus.mitten = []; for (let k = 0; k < 24; k++) { const nr = 'm' + k; await neu(nr); const m = await get(nr); m.folderId = 'o'; const a = D.aendern('docs', nr, d => { d.pruefung = 1; }); for (let w = 0; w < k * 3; w++) await null; if (k % 4 === 3) await new Promise(r => setTimeout(r, 0)); const b = D.put('docs', m); await Promise.all([a, b]); if ((await get(nr)).folderId !== 'o') aus.mitten.push(k); }
      // Zwischen put und Sichern: der Stand, der gerade geschrieben wird, zählt
      await neu('schreibt'); const w = await get('schreibt'); w.name = 'W'; await D.put('docs', w); const gesichert = sichern(); await D.aendern('docs', 'schreibt', d => { d.folderId = 'o'; }); await gesichert; z = await get('schreibt'); aus.schreibt = [z.name, z.folderId];
      // Lesen steht an, dann läuft das Sichern los: gelesen wird der neue Stand, nicht noch einmal der alte
      await neu('liest'); const li = await get('liest'); li.name = 'L'; await D.put('docs', li); const les = [get('liest'), D.all('docs')], si = sichern(); aus.liest = [(await les[0]).name, (await les[1]).find(x => x.id === 'liest').name]; await si;
      // Gelöscht, während die Änderung unterwegs ist: kommt nicht wieder
      await neu('weg'); const l = D.del('docs', 'weg'), a = D.aendern('docs', 'weg', d => { d.name = 'x'; }); await Promise.all([l, a]); aus.weg = (await get('weg')) || null;
      // Der zurückgegebene Datensatz ist eine Kopie; das Objekt in fn bleibt nicht mit der Datenbank verbunden
      await neu('kopie'); let innen; const k = await D.aendern('docs', 'kopie', d => { innen = d; d.name = 'K'; }); k.name = 'außen'; innen.name = 'innen'; aus.kopie = (await get('kopie')).name;
      // Anderes Fach: Datei
      await D.put('files', { id: 'datei', bytes: new Uint8Array([1, 2]), n: 1 }); await D.aendern('files', 'datei', d => { d.bytes = new Uint8Array([3, 4]); }); aus.datei = [...(await D.getFile('datei'))];
      // Ändern und SOFORT sichern (App geht in den Hintergrund): die Änderung ist mit im Ordner
      await neu('hinter'); const h = D.aendern('docs', 'hinter', d => { d.name = 'Hintergrund'; }); await sichern(); await h; aus.hinter = tresor ? await new Promise(ja => { const o = indexedDB.open('WorkflohPDF1'); o.onsuccess = () => { const r = o.result.transaction('docs').objectStore('docs').get('hinter'); r.onsuccess = () => { o.result.close(); ja(r.result.name); }; }; }) : 'Hintergrund';
      return aus;
    });
    assert.deepEqual(e, { fehlt: [null, null], falsch: [null, 'A'], wurf: ['erfunden', 'A'], danach: 'geht noch', zwei: ['Z', 'o'], drei: 'o', vier: ['o', 1], mitten: [], schreibt: ['W', 'o'], liest: ['L', 'L'], weg: null, kopie: 'K', datei: [3, 4], hinter: 'Hintergrund' }, ort);
    await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`F ${ort}: Seiten ordnen, während die Prüfung schreibt, Rückgängig, neu laden – Reihenfolge und Felder wie vorher`, async () => {
    const { page, fehler } = await seite(opt);
    // drei GLEICH große Seiten: d.pages ist nach dem Ordnen wertgleich, nur Datei, Seitentext und Felder zeigen es
    const id = await page.evaluate(async () => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica); for (const n of ['Eins', 'Zwei', 'Drei']) pdf.addPage([595, 842]).drawText('Blatt ' + n + ' - erfundenes Musterschreiben aus Musterstadt mit genug Text, damit es kein Scan ist', { x: 50, y: 780, size: 11, font: f });
      const d = (await window.__wfpdf.importDateien([new File([await pdf.save()], 'Muster seiten.pdf', { type: 'application/pdf' })], null, { still: true }))[0], D = window.WFP.DB, x = await D.get('docs', d.id);
      x.fields = [0, 2].map(i => ({ id: 'f' + i, page: i, type: 'text', label: 'Feld ' + i, x: 20, y: 30, w: 40, h: 4, value: '', geprueft: true })); await D.put('docs', x); return d.id; });
    const lage = () => page.evaluate(async id => { const D = window.WFP.DB, d = await D.get('docs', id), pdf = await pdfjsLib.getDocument({ data: (await D.getFile(id)).slice(0) }).promise, blatt = [];
      for (let i = 1; i <= pdf.numPages; i++) blatt.push((await (await pdf.getPage(i)).getTextContent()).items.map(x => x.str).join('').match(/Blatt (\w+)/)[1]); return { blatt: blatt.join(' '), felder: d.fields.map(f => f.id + '@' + f.page + '=' + f.value).join(' ') }; }, id);
    await halter(page, true); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id);
    await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && document.querySelectorAll('#seiten .seite').length === 3, id); await gelesen(page);
    await page.evaluate(id => window.WPPDokument.seitenMitRueck([2, 0, 1].map(quelle => ({ quelle, dreh: 0 })), id, 'Seiten neu geordnet.', 'Reihenfolge zurückgesetzt.'), id);
    await page.evaluate(() => window.__weiter()); await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(150);
    assert.deepEqual(await lage(), { blatt: 'Drei Eins Zwei', felder: 'f0@1= f2@0=' }, ort + ': geordnet, die Felder stehen auf ihren Seiten');
    await page.waitForSelector('#toast [data-rueckgaengig]'); await page.click('#toast [data-rueckgaengig]');
    await page.waitForFunction(() => /zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
    await zu(page); await neuLaden(page);
    assert.deepEqual(await lage(), { blatt: 'Eins Zwei Drei', felder: 'f0@0= f2@2=' }, ort + ': nach Rückgängig und Neuladen wie vorher');
    assert.ok((await inDb(page, id)).pruefung?.stand, ort + ': Prüfbericht da'); assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`G ${ort}: Seite eines anderen PDFs anhängen, während die Prüfung schreibt, neu laden – Seite und Felder da; Rückgängig, neu laden – wie vorher`, async () => {
    const { page, fehler } = await seite(opt);
    // drei GLEICH große Seiten: d.pages ist nach dem Ordnen wertgleich, nur Datei, Seitentext und Felder zeigen es
    const id = await page.evaluate(async () => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica); for (const n of ['Eins', 'Zwei', 'Drei']) pdf.addPage([595, 842]).drawText('Blatt ' + n + ' - erfundenes Musterschreiben aus Musterstadt mit genug Text, damit es kein Scan ist', { x: 50, y: 780, size: 11, font: f });
      const d = (await window.__wfpdf.importDateien([new File([await pdf.save()], 'Muster seiten.pdf', { type: 'application/pdf' })], null, { still: true }))[0], D = window.WFP.DB, x = await D.get('docs', d.id);
      x.fields = [0, 2].map(i => ({ id: 'f' + i, page: i, type: 'text', label: 'Feld ' + i, x: 20, y: 30, w: 40, h: 4, value: '', geprueft: true })); await D.put('docs', x); return d.id; });
    const lage = () => page.evaluate(async id => { const D = window.WFP.DB, d = await D.get('docs', id), pdf = await pdfjsLib.getDocument({ data: (await D.getFile(id)).slice(0) }).promise, blatt = [];
      for (let i = 1; i <= pdf.numPages; i++) blatt.push((await (await pdf.getPage(i)).getTextContent()).items.map(x => x.str).join('').match(/Blatt (\w+)|Muster (\w+)/).slice(1).filter(Boolean)[0]); return { blatt: blatt.join(' '), felder: d.fields.map(f => f.id + '@' + f.page + '=' + f.value).join(' ') }; }, id);
    const anderes = await dokument(page, 'Muster anhang');
    await halter(page, true); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id);
    await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && document.querySelectorAll('#seiten .seite').length === 3, id); await gelesen(page);
    await page.evaluate(x => window.WPPDokument.seitenMitRueck([{ quelle: 0, dreh: 0 }, { qKey: x[1], quelle: 0, dreh: 0 }, { quelle: 1, dreh: 0 }, { quelle: 2, dreh: 0 }], x[0], 'Seite angehängt.', 'Seiten zurückgesetzt.'), [id, anderes]);
    await page.evaluate(() => window.__weiter()); await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(150);
    assert.deepEqual(await lage(), { blatt: 'Eins anhang Zwei Drei', felder: 'f0@0= f2@3=' }, ort + ': angehängt, die Felder stehen auf ihren Seiten');
    assert.equal((await inDb(page, id)).pages.length, 4, ort + ': vier Seiten im Datensatz');
    await page.waitForSelector('#toast [data-rueckgaengig]'); await page.click('#toast [data-rueckgaengig]');
    await page.waitForFunction(() => /zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
    await zu(page); await neuLaden(page);
    assert.deepEqual(await lage(), { blatt: 'Eins Zwei Drei', felder: 'f0@0= f2@2=' }, ort + ': nach Rückgängig und Neuladen wie vorher');
    assert.ok((await inDb(page, id)).pruefung?.stand, ort + ': Prüfbericht da'); assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`H ${ort}: weitertippen, während Seiten geordnet, angehängt, zurückgenommen, neu geöffnet oder das Dokument gewechselt wird – kein Zeichen fehlt`, async () => {
    const { page, fehler } = await seite(opt); const anderes = await dokument(page, 'Muster anderes');
    for (const wie of ['ordnen', 'anhaengen', 'rueckgaengig', 'neuOeffnen', 'wechseln']) {
      const id = await dokument(page, 'Muster ' + wie);
      await page.evaluate(id => window.WPPDocAendern(id, d => { d.fields = [0, 1].map(i => ({ id: 'f' + i, page: 0, type: 'text', label: 'Feld ' + i, x: 20, y: 30 + 10 * i, w: 40, h: 4, value: '', geprueft: true })); }), id);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForSelector('#seiten .feld[data-id="f0"] input, #seiten .feld[data-id="f0"] textarea');
      // Getippt wird wie vom Nutzer: jede Taste landet dort, wo der Fokus steht (Feld oder Brücke .wpp-bruecke), an der Schreibstelle – alle 4 ms, auch
      // während das alte Feld aus der Seite verschwindet und fünfmal danach. „soll“ zählt jede Taste, auch eine, die ins Leere ginge.
      // Dazu f1: hierhin schreibt ein Programm ohne Fokus (Diktat, Ankreuzen), solange das alte Feld in der Seite steht; da hilft keine Brücke.
      // (Beim Wechsel nur, solange S.doc noch dieses Dokument ist: danach nimmt der Kern bis zum Neuzeichnen Zeichen ins alte Feld an, benannte Lücke, oeffneDok.)
      const e = await page.evaluate(async ([wie, id, anderes]) => {
        const P = window.WPPDokument, feld = () => document.querySelector('#seiten .feld[data-id="f0"] input, #seiten .feld[data-id="f0"] textarea');
        const anhang = [{ quelle: 0, dreh: 0 }, { qKey: anderes, quelle: 0, dreh: 0 }], weiter = f => window.WPPDocNeuOeffnen ? window.WPPDocNeuOeffnen(f) : window.__wfpdf.oeffneDok(f);
        const zurueck = wie === 'rueckgaengig'; let wieder = null;
        if (zurueck) { await P.seitenMitRueck(anhang, id, 'angehängt', 'zurückgesetzt'); await new Promise(r => setTimeout(r, 400)); document.querySelector('#toast [data-rueckgaengig]').click(); wieder = () => /zurückgesetzt/.test(document.getElementById('toast').textContent); }
        const el = feld(); el.focus(); let n = 0; let soll = ''; const el1 = document.querySelector('#seiten .feld[data-id="f1"] input, #seiten .feld[data-id="f1"] textarea'); const taste = () => { const c = 'abcdefghij'[n++ % 10], z = document.activeElement; soll += c;
          if (el1.isConnected) { el1.value += c; el1.dispatchEvent(new Event('input', { bubbles: true })); }
          if (!z || !(z.classList.contains('wpp-bruecke') || z.closest('#seiten .feld[data-id="f0"]'))) return;   // ins Leere
          z.setRangeText(c, z.selectionStart, z.selectionEnd, 'end'); z.dispatchEvent(new InputEvent('input', { bubbles: true, data: c, inputType: 'insertText' })); };
        while (n < 12) taste();   // die Mindestzahl gleich, nicht nach der Uhr: unter Last käme der Zeitgeber zu selten
        const uhr = setInterval(() => { if (window.__wfpdf.S.doc?.id !== id) { clearInterval(uhr); return; } taste(); }, 4);
        if (!zurueck) await new Promise(r => setTimeout(r, 60));
        if (wie === 'ordnen') await P.seitenAnwenden([{ quelle: 0, dreh: 90 }], id);
        else if (wie === 'anhaengen') await P.seitenAnwenden(anhang, id);
        else if (zurueck) while (!wieder()) await new Promise(r => setTimeout(r, 5));
        else if (wie === 'neuOeffnen') await weiter(id);
        else await window.__wfpdf.oeffneDok(anderes);
        clearInterval(uhr); if (wie !== 'wechseln') for (let i = 0; i < 5; i++) taste();
        await new Promise(r => setTimeout(r, 700));
        return { getippt: soll, diktat: el1.value, zeichen: n, stelle: [document.activeElement.closest?.('.feld')?.dataset.id || null, document.activeElement.selectionStart], sichtbar: wie === 'wechseln' ? soll : feld().value, offen: window.__wfpdf.S.doc.id };
      }, [wie, id, anderes]);
      assert.ok(e.zeichen > 10, `${wie}: es wurde getippt (${e.zeichen})`); assert.equal(e.offen, wie === 'wechseln' ? anderes : id);
      const wert = (await inDb(page, id)).fields.find(f => f.id === 'f0').value, diktat = (await inDb(page, id)).fields.find(f => f.id === 'f1').value;
      assert.equal(wert.length - e.getippt.length, 0, `${ort}, ${wie}: gespeichert ${wert.length} von ${e.getippt.length} getippten Zeichen`); assert.equal(wert, e.getippt); assert.equal(e.sichtbar, e.getippt, `${ort}, ${wie}: auch zu sehen`);
      assert.equal(diktat, e.diktat, `${ort}, ${wie}: ohne Fokus geschrieben ${diktat.length} von ${e.diktat.length} Zeichen gespeichert`);
      if (wie !== 'wechseln') assert.deepEqual(e.stelle, ['f0', e.getippt.length], `${ort}, ${wie}: der Cursor bleibt im Feld hinter dem letzten Zeichen`);
      await zu(page); assert.equal((await inDb(page, id)).fields[0].value, e.getippt, `${ort}, ${wie}: auch nach dem Schließen`);
    }
    assert.deepEqual((await inDb(page, anderes)).fields, [], 'das andere Dokument bleibt unberührt');
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`I ${ort}: jede schreibende Stelle der Hülle – umbenannt, eingeordnet und ausgefüllt, während sie schreibt, bleibt`, async () => {
    const { page, fehler } = await seite(opt), feld = [{ id: 'f0', page: 0, type: 'text', label: 'Vorname', x: 20, y: 30, w: 40, h: 4, value: '', geprueft: true }];
    const neu = async name => { const id = await dokument(page, name); await page.evaluate(([id, feld]) => window.WPPDocAendern(id, d => { d.fields = JSON.parse(JSON.stringify(feld)); }), [id, feld]); return id; };
    const auf = async id => { await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForSelector('#seiten .feld[data-id="f0"] input, #seiten .feld[data-id="f0"] textarea'); await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(400); };
    // Der Nutzer ändert, was sein Schreiber gerade NICHT anfasst; danach darf der angehaltene Schreiber fertig werden
    const nutzer = (id, was) => page.evaluate(async ([id, was]) => { const S = window.__wfpdf.S; for (const d of [S.doc, S.docs.find(x => x.id === id)]) if (d && d.id === id) { if (was.name) d.name = was.name; if (was.wert) d.fields[0].value = was.wert; if (was.ordner) d.folderId = was.ordner; }
      const x = JSON.parse(JSON.stringify(await window.WFP.DB.get('docs', id))); if (was.name) x.name = was.name; if (was.wert) x.fields[0].value = was.wert; if (was.ordner) x.folderId = was.ordner; await window.WFP.DB.put('docs', x); window.__weiter(); }, [id, was]);
    const stand = async id => { const d = await inDb(page, id); return [d.name, d.fields[0]?.value, d.folderId || null]; }, alles = { name: 'Neu', wert: 'Mara', ordner: 'o' }, bleibt = ['Neu', 'Mara', 'o'];
    // 1 Datei des offenen Dokuments (Markieren, Radieren, Textschicht: native-dokument.js bytesAblegen)
    let id = await neu('Muster offen'); await auf(id); await halter(page, false, 1, 'native-dokument.js'); await page.evaluate(() => { const S = window.__wfpdf.S; window.__fertig = window.WPPDokument.bytesAblegen(S.bytes.slice(0), 'probe', S.bytes).then(() => 'ok', e => String(e)); });
    await gelesen(page); await nutzer(id, alles); assert.equal(await fertig(page), 'ok'); assert.deepEqual(await stand(id), bleibt, ort + ': Datei ablegen'); await zu(page); assert.deepEqual(await stand(id), bleibt, ort + ': Datei ablegen, nach dem Schließen');
    // 2 Seiten drehen/ordnen (native-dokument.js seitenAblegen): der Wert steckt in den Feldern, die auch der Schreiber anfasst
    id = await neu('Muster seite'); await auf(id); await halter(page, false, 1, 'native-dokument.js'); await page.evaluate(id => { window.__fertig = window.WPPDokument.seitenAnwenden([{ quelle: 0, dreh: 90 }], id).then(() => 'ok', e => String(e)); }, id);
    await gelesen(page); await nutzer(id, { name: 'Neu', ordner: 'o' }); assert.equal(await fertig(page), 'ok'); assert.deepEqual(await stand(id), ['Neu', '', 'o'], ort + ': Seiten');
    assert.ok((await inDb(page, id)).pages[0].w > (await inDb(page, id)).pages[0].h, 'gedreht'); await zu(page); assert.deepEqual(await stand(id), ['Neu', '', 'o'], ort + ': Seiten, nach dem Schließen');
    // 3 Markieren, Dokument inzwischen geschlossen (pro-markieren.js geschlossen.schreiben)
    id = await neu('Muster strich'); await auf(id); const vorher = await page.evaluate(async id => (await window.WFP.DB.getFile(id)).length, id);
    await page.evaluate(() => { const L = PDFLib.PDFDocument, load = L.load; let los; const tor = new Promise(r => { los = r; }); L.load = async function () { await tor; return load.apply(L, arguments); }; window.__los = () => { L.load = load; los(); }; window.WPPDokument.marker.farbe('Gelb'); window.WPPDokument.marker.modus('markieren'); });
    const z = await page.evaluate(async () => { document.getElementById('edFlaeche').scrollTop = 0; const p = await window.__wfpdf.S.pdf.getPage(1), v = p.getViewport({ scale: 1 }), it = (await p.getTextContent()).items[0], m = pdfjsLib.Util.transform(v.transform, it.transform), r = document.querySelector('#seiten > .seite').getBoundingClientRect(); return { x: r.left + m[4] / v.width * r.width, w: it.width / v.width * r.width, y: r.top + (m[5] - 5) / v.height * r.height }; });
    await page.mouse.move(z.x + 4, z.y); await page.mouse.down(); await page.mouse.move(z.x + z.w * 0.4, z.y, { steps: 4 }); await page.mouse.up(); await zu(page);
    await halter(page, false, 1, 'pro-markieren'); await page.evaluate(() => window.__los()); await gelesen(page); await nutzer(id, alles); await page.waitForTimeout(600);
    assert.ok(await page.evaluate(async id => (await window.WFP.DB.getFile(id)).length, id) > vorher, ort + ': der Strich ist gespeichert'); assert.deepEqual(await stand(id), bleibt, ort + ': Markieren nach dem Schließen');
    // 4 „Stapel prüfen“: Original wandert, Zurückholen (native-stapel.mjs)
    id = await neu('Muster stapel'); await halter(page, false, 1, 'native-stapel');
    await page.evaluate(id => { window.__auftrag = { id: 'auftragProbe', docId: id, name: 'Muster stapel.pdf', stand: 'bereit', briefe: [{ seiten: [0], bestaetigt: true, termine: [], titel: 'Brief erfunden' }] }; window.__fertig = window.WFP.DB.getFile(id).then(b => window.WPPStapel.ablegen(window.__auftrag, [{ i: 0, zeilen: [], stuecke: [] }], b)).then(() => 'ok', e => String(e && e.stack || e)); }, id);
    await gelesen(page); assert.equal(await page.evaluate(() => window.__gelesen), 'Muster stapel', 'angehalten beim Original'); await nutzer(id, { name: 'Neu', wert: 'Mara' }); assert.equal(await fertig(page), 'ok');
    assert.deepEqual(await stand(id), ['Neu', 'Mara', 'stapel-originale'], ort + ': Stapel, Original'); await halter(page, false, 1, 'native-stapel'); await page.evaluate(() => { window.__fertig = window.WPPStapel.zurueckholen('auftragProbe', { fragen: false }).then(String, e => String(e)); });
    await gelesen(page); await nutzer(id, { name: 'Neuer', wert: 'Mara T' }); assert.equal(await fertig(page), 'true'); assert.deepEqual(await stand(id), ['Neuer', 'Mara T', null], ort + ': Stapel, Zurückholen'); assert.equal((await inDb(page, id)).stapelAufgeteilt, undefined);
    assert.deepEqual(fehler, []); await page.close();
  });

  for (const [ort, opt] of ORTE) await t.test(`J ${ort}: Striche malen, sofort Seiten ordnen, Rückgängig – kein Strich fehlt, auch nach dem Neuladen`, async () => {
    const { page, fehler } = await seite(opt), id = await dokument(page, 'Muster striche'); const anderes = await dokument(page, 'Muster anhang');
    await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('#seiten .seite'), id); await page.waitForTimeout(400);
    const striche = () => page.evaluate(async id => (await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(id), (await window.WFP.DB.get('docs', id)).pages)).length, id), seiten = () => inDb(page, id).then(d => d.pages.length);
    // langsames Gerät: jede Rechnung am PDF dauert 120 ms länger
    await page.evaluate(() => { const L = PDFLib.PDFDocument, load = L.load; L.load = async function () { await new Promise(r => setTimeout(r, 120)); return load.apply(L, arguments); }; });
    await page.evaluate(async ([id, anderes]) => { const m = window.WPPDokument.marker; for (let i = 0; i < 3; i++) { void m.markieren(0, [{ x: 10, y: 10 + i * 10, w: 30, h: 2, text: 'erfunden' }], 'Highlight', 'Gelb'); await new Promise(r => setTimeout(r, 15)); }
      await window.WPPDokument.seitenMitRueck([{ quelle: 0, dreh: 0 }, { qKey: anderes, quelle: 0, dreh: 0 }], id, 'Probe geordnet.', 'Probe zurückgesetzt.'); }, [id, anderes]);
    assert.deepEqual([await striche(), await seiten()], [3, 2], ort + ': alle Striche nach dem Ordnen');
    await page.click('#toast [data-rueckgaengig]'); await page.waitForFunction(() => /zurückgesetzt/.test(document.getElementById('toast').textContent), null, { timeout: 20000 });
    assert.deepEqual([await striche(), await seiten()], [3, 1], ort + ': alle Striche nach dem Rückgängig'); await zu(page); await neuLaden(page); assert.deepEqual([await striche(), await seiten()], [3, 1], ort + ': nach dem Neuladen');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('K Tresor: tippen, dann ist die App weg (Hintergrund, beendet, abgestürzt, neu geladen) – kein Zeichen fehlt; sichtbar wird nicht je Taste in den Tresor geschrieben', async () => {
    const { page, fehler } = await seite(ORTE[1][1]);
    // Plötzliches Ende: die Seite erfährt nichts davon (weder pagehide noch visibilitychange), wie bei einem Absturz
    await page.addInitScript(() => { for (const art of ['pagehide', 'beforeunload', 'visibilitychange']) window.addEventListener(art, e => { if (window.__absturz) e.stopImmediatePropagation(); }, true); });
    const ende = async absturz => { if (absturz) await page.evaluate(() => { window.__absturz = true; }); await page.reload(); await bereit(page); };
    const imTresor = id => page.evaluate(async id => { const r = new window.WFPVaultRecords(window.Capacitor.Plugins.WorkflowVault), d = (await r.load('probe', 'docs', id)).record; return [d.name, d.fields[0]?.value, d.folderId || null]; }, id);
    const stand = async id => { const d = await inDb(page, id); return d && [d.name, d.fields[0]?.value, d.folderId || null]; };
    // versiegelte Einträge (seit 1.0.37) und lesbare aus älteren Fassungen
    const notstand = () => page.evaluate(() => Promise.all(['WPPTresorNotstand1', 'WPPTresorNotstand1v'].map(n => new Promise(ja => { const o = indexedDB.open(n); o.onsuccess = () => { const r = o.result.transaction('docs').objectStore('docs').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.map(x => x.id)); }; }; }))).then(l => l.flat()));
    const sichern = () => page.evaluate(() => window.WFPNativeVault.withStorage(s => s.flush()));
    const auf = async name => { const id = await dokument(page, name); await page.evaluate(id => window.WPPDocAendern(id, d => { d.fields = [{ id: 'f0', page: 0, type: 'text', label: 'Vorname', x: 20, y: 30, w: 40, h: 4, value: '', geprueft: true }]; }), id);
      await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForSelector('#seiten .feld[data-id="f0"] input, #seiten .feld[data-id="f0"] textarea'); await page.waitForFunction(id => !window.__wfpdf.eingang.PRUEF.laufend.has(id), id); await page.waitForTimeout(500); await sichern(); return id; };
    // tippt n Zeichen ohne Pause (die 0,35-s-Uhr des Kerns läuft nie ab) und tut danach etwas, ohne die Seite noch einmal zu fragen
    const tippen = (n, abstand, was) => page.evaluate(async ([n, abstand, was]) => { const el = document.querySelector('#seiten .feld[data-id="f0"] input, #seiten .feld[data-id="f0"] textarea'); el.focus();
      for (let i = 0; i < n; i++) { el.value += 'abcdefghij'[i % 10]; el.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 30)); }
      if (abstand) await new Promise(r => setTimeout(r, abstand));
      if (was === 'hintergrund') { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange', { bubbles: true })); }
      return el.value; }, [n, abstand, was]);
    await page.reload(); await bereit(page);

    for (const ms of [0, 50, 200]) { // HS-WPP: 9 von 9 verloren
      const id = await auf('Muster hinten ' + ms), text = await tippen(40, ms, 'hintergrund'); await page.waitForTimeout(1500);
      assert.equal((await imTresor(id))[1], text, `Hintergrund ${ms} ms nach dem letzten Zeichen: steht im Tresor`); await ende(true); assert.equal((await stand(id))[1], text, `Hintergrund ${ms} ms: nach dem Neustart`);
      assert.deepEqual(await notstand(), [], 'Notstand aufgeräumt');
    }
    // Hintergrund und sofort beendet, der Tresor ist langsam: das Schreiben wird nicht mehr fertig
    let id = await auf('Muster langsam'); const langsam = () => page.evaluate(() => { const V = window.Capacitor.Plugins.WorkflowVault, b = V.begin; V.begin = async a => { await new Promise(r => setTimeout(r, 1500)); return b(a); }; });
    await langsam(); let text = await tippen(20, 0, 'hintergrund'); await page.waitForTimeout(60); await ende(true); assert.equal((await stand(id))[1], text, 'langsamer Tresor, im Hintergrund beendet'); assert.equal((await imTresor(id))[1], text, 'langsamer Tresor: beim Start in den Tresor nachgetragen');
    // Neuladen ohne Hintergrund, gleich nach dem letzten Zeichen
    id = await auf('Muster neuladen'); await langsam(); text = await tippen(20, 0, ''); await ende(false); assert.equal((await stand(id))[1], text, 'neu geladen ohne Hintergrund');
    // Absturz, während die App sichtbar ist: Text, Name und Ordner, 0,6 s nach der letzten Änderung (die Uhr des Kerns ist abgelaufen)
    id = await auf('Muster absturz'); const anderes = await dokument(page, 'Muster verschoben'); await sichern(); const schreiben = u.fx.gefragt.begin;
    text = await tippen(20, 0, ''); await page.fill('#edName', 'Absturz benannt'); await page.evaluate(id => window.WPPDocAendern(id, d => { d.folderId = 'ordnerProbe'; }), anderes); await page.waitForTimeout(600);
    assert.equal(u.fx.gefragt.begin, schreiben, 'sichtbar: gesammelt, nichts wird je Taste in den Tresor geschrieben'); assert.equal((await imTresor(id))[1], '', 'noch nicht im Tresor');
    await ende(true); assert.deepEqual([await stand(id), (await stand(anderes))[2]], [['Absturz benannt', text, null], 'ordnerProbe'], 'Absturz in der sichtbaren App'); assert.deepEqual([(await imTresor(id))[1], await notstand()], [text, []], 'nachgetragen und aufgeräumt');
    // Bedingungen von HS-WPP. imTresorAendern: ein zweites Gerät bzw. eine zurückgeholte Sicherung schreibt in dieselbe Ablage, an der App vorbei
    const imTresorAendern = (id, neu) => page.evaluate(async ([id, neu]) => { const r = new window.WFPVaultRecords(window.Capacitor.Plugins.WorkflowVault), d = (await r.load('probe', 'docs', id)).record; await r.save('probe', 'docs', { ...d, ...neu }); }, [id, neu]);
    const ausTresorLoeschen = (id, fach) => page.evaluate(([id, fach]) => window.Capacitor.Plugins.WorkflowVault.remove({ location: 'probe', store: fach, id }), [id, fach]);
    const benennen = (id, name) => page.evaluate(([id, name]) => window.WPPDocAendern(id, d => { d.name = name; }), [id, name]);
    // 1 Im Tresor steht inzwischen etwas anderes: es bleibt, der eigene Stand wird eine Kopie mit Hinweis (auch wenn das andere älter ist)
    id = await auf('Muster zwei Geräte'); text = await tippen(12, 0, ''); await page.waitForTimeout(600); await imTresorAendern(id, { name: 'Vom zweiten Gerät', updatedAt: '2020-01-01T00:00:00.000Z' });
    const datei = await page.evaluate(async id => (await window.WFP.DB.getFile(id)).length, id); await ende(true);
    assert.deepEqual(await stand(id), ['Vom zweiten Gerät', '', null], 'der andere Stand im Tresor bleibt');
    const kopie = await page.evaluate(async id => { const d = (await window.WFP.DB.all('docs')).filter(x => x.id !== id && x.id.startsWith(id)); return { n: d.length, id: d[0]?.id, name: d[0]?.name, wert: d[0]?.fields[0].value, datei: d[0] && (await window.WFP.DB.getFile(d[0].id)).length }; }, id);
    assert.deepEqual({ ...kopie, id: 0 }, { n: 1, id: 0, name: 'Muster zwei Geräte (nicht gesicherter Stand)', wert: text, datei }, 'der eigene Stand liegt als Kopie daneben'); assert.equal((await imTresor(kopie.id))[1], text, 'die Kopie steht im Tresor');
    await page.waitForFunction(() => /„Vom zweiten Gerät“: inzwischen anderswo geändert/.test(document.getElementById('toast')?.textContent || ''), null, { timeout: 5000 }); assert.deepEqual(await notstand(), [], 'Kopie: aufgeräumt');
    // 2 Im Tresor gelöscht (die Datei ist noch da oder auch weg) und hier gelöscht: kommt nicht wieder
    const weg = 'ganzNeu'; await page.evaluate(async ([id, von]) => { const D = window.WFP.DB, d = JSON.parse(JSON.stringify(await D.get('docs', von))); await D.putFile(id, await D.getFile(von)); await D.put('docs', { ...d, id, name: 'Gleich weg' }); await D.del('docs', id); }, [weg, id]);   // der Kern löscht erst den Datensatz, dann die Datei: das Ende kommt dazwischen
    const fern = await dokument(page, 'Muster fern'), fern2 = await dokument(page, 'Muster fern2'); await sichern(); await benennen(fern, 'x'); await benennen(fern2, 'x'); await ausTresorLoeschen(fern, 'docs'); await ausTresorLoeschen(fern2, 'docs'); await ausTresorLoeschen(fern2, 'files');
    await ende(true); assert.deepEqual([await stand(fern), await stand(fern2), await stand(weg), await notstand()], [null, null, null, []], 'Gelöschtes kommt nicht wieder');
    // … ein ganz neues Dokument dagegen schon: seine Datei ist da, sein Datensatz war nur gesammelt
    const frisch = await dokument(page, 'Muster frisch'); await ende(true); assert.equal((await stand(frisch))[0], 'Muster frisch', 'neues Dokument');
    // 3 Eine andere Ablage und die Demo spielen nichts ein und lassen den Eintrag liegen
    await page.evaluate(async id => { const d = JSON.parse(JSON.stringify(await window.WFP.DB.get('docs', id))); await window.WFPVaultNotstand.create('andere-ablage').merken({ ...d, name: 'fremd' }, 'z', [null]); }, frisch);
    await benennen(frisch, 'Vor der Demo'); await page.evaluate(() => { localStorage.setItem('wpp_demo_v1', '1'); localStorage.setItem('WPP-Demo-v1:wpp_demo_bestand_v1', '1'); }); await ende(true);
    assert.deepEqual([await page.evaluate(() => window.WFPDemo.aktiv), await stand(frisch), (await notstand()).length], [true, null, 2], 'Demo: nichts eingespielt, beides liegt noch');
    // 4 Gesperrte Ablage: nichts eingespielt, nichts gelöscht; erst nach dem Entsperren
    await page.evaluate(() => localStorage.setItem('wpp_demo_v1', '0')); u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; await page.reload(); await page.waitForFunction(() => window.WFPNativeVault && document.documentElement.dataset.wfpVaultLocked !== undefined); await page.waitForTimeout(800);
    assert.equal((await notstand()).length, 2, 'gesperrt: liegt noch'); u.fx.ueber = { state: () => TRESOR }; await page.evaluate(() => window.WFPNativeVault.boot()); await bereit(page);
    assert.deepEqual([(await stand(frisch))[0], (await imTresor(frisch))[0], await notstand(), await page.evaluate(async () => (await window.WFP.DB.all('docs')).filter(d => /fremd/.test(d.name)).length)], ['Vor der Demo', 'Vor der Demo', [frisch], 0], 'nach dem Entsperren eingespielt, nur der Eintrag der anderen Ablage bleibt');
    // 5 Sperren schreibt vorher alles und leert den Notstand
    await benennen(frisch, 'Vor dem Sperren'); assert.equal((await notstand()).length, 2); u.fx.ueber = { state: () => TRESOR, lock: () => { u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; return {}; } };
    await page.evaluate(() => window.WFPNativeVault.manage()); await page.click('.native-vault-dialog [data-vault="lock"]'); await page.waitForFunction(() => document.documentElement.dataset.wfpVaultLocked !== undefined); assert.equal((await notstand()).length, 1, 'gesperrt: Notstand dieser Ablage leer');
    // Beleg: der Arbeitsindex des Kerns hält dieselben Angaben unverschlüsselt, auch gesperrt. Wird das je anders, muss der Notstand genauso behandelt werden.
    const index = await page.evaluate(id => new Promise(ja => { const o = indexedDB.open('WorkflohPDF1'); o.onsuccess = () => { const r = o.result.transaction('docs').objectStore('docs').get(id); r.onsuccess = () => { o.result.close(); ja(r.result && r.result.name); }; }; }), frisch); assert.equal(index, 'Vor dem Sperren', 'Arbeitsindex: unverschlüsselt, auch gesperrt');
    u.fx.ueber = { state: () => TRESOR }; assert.equal((await imTresor(frisch))[0], 'Vor dem Sperren', 'vor dem Sperren geschrieben');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('L Tresor: „fertig“ heißt wirklich geschrieben – Sichern, Eingang mit Quittung, Zurückholen, Sperren, Neuverbinden, Fehler beim Schreiben', async () => {
    const { page, fehler } = await seite(ORTE[1][1]);
    // Was im Tresor steht, an der App vorbei gelesen (null = kein Datensatz)
    const imTresor = id => page.evaluate(id => new window.WFPVaultRecords(window.Capacitor.Plugins.WorkflowVault).load('probe', 'docs', id).then(r => r.record, () => null), id);
    const langsam = ms => page.evaluate(ms => { const V = window.Capacitor.Plugins.WorkflowVault; V.__b = V.__b || V.begin; V.begin = async a => { await new Promise(r => setTimeout(r, ms)); return V.__b(a); }; }, ms);
    const sichern = () => page.evaluate(() => window.WFPNativeVault.withStorage(s => s.flush()));
    const ohneNotstand = () => page.evaluate(() => new Promise((ja, nein) => { const o = indexedDB.open('WPPTresorNotstand1v'); o.onsuccess = () => { const t = o.result.transaction('docs', 'readwrite'); t.objectStore('docs').clear(); t.oncomplete = () => { o.result.close(); ja(); }; t.onerror = nein; }; }));
    // 1 Ein Sichern läuft schon (wie nach „Speichern“ oder vor dem Schreiben einer Datei), ein zweites wird abgewartet (C Tresor unter Last: „Muster brief“)
    const id = await dokument(page, 'Muster brief'); await sichern(); await langsam(400);
    const r = await page.evaluate(async id => { await window.WPPDocAendern(id, d => { d.name = 'Brief benannt'; }); void window.WFP.DB.vektorenWeg('gibtEsNicht'); await new Promise(r => setTimeout(r, 30)); const t0 = performance.now(); await window.WFPNativeVault.withStorage(s => s.flush()); return performance.now() - t0; }, id);
    assert.equal((await imTresor(id))?.name, 'Brief benannt', 'das zweite Sichern wartet auf das laufende (' + Math.round(r) + ' ms)');
    await ohneNotstand(); await neuLaden(page); assert.equal((await inDb(page, id)).name, 'Brief benannt', 'auch ohne Notstand nach dem Neuladen da');
    // 2 Eingang (Pro-Übergabe, Teilen): die Quittung gibt es erst, wenn Dokument UND Vermerk im Tresor stehen
    await langsam(150); const ein = await page.evaluate(async () => { const { PDFDocument, StandardFonts } = PDFLib, pdf = await PDFDocument.create(), f = await pdf.embedFont(StandardFonts.Helvetica); pdf.addPage([595, 842]).drawText('Erfundene Uebergabe aus Musterstadt mit genug Text', { x: 50, y: 780, size: 14, font: f });
      return (await window.WFPDurableImport.take(new File([await pdf.save()], 'Muster eingang.pdf', { type: 'application/pdf' }), { kind: 'native', batch: 'stapel1', item: 'eins' })).id; });
    assert.ok((await imTresor(ein))?.proEingang?.receipt, 'Eingang: quittiert erst, wenn das Dokument im Tresor steht');
    // 3 Zurückholen: „zurückgeholt“ steht erst da, wenn alles im Tresor ist
    const datei = await page.evaluate(async id => { const teile = []; await window.WFPSicherung2.verschliessen('geheim-123', window.WFP.DB, async b => { teile.push(Uint8Array.from(b)); }); for (const fach of ['docs', 'files']) await window.WFP.DB.del(fach, id); const b = new Uint8Array(await new Blob(teile).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }, id);
    assert.equal(await imTresor(id), null); await page.evaluate(() => window.__wfpdf.dlg.sicherungDialog()); await page.setInputFiles('#siDatei', { name: 'Muster.wfps', mimeType: 'application/octet-stream', buffer: Buffer.from(datei, 'base64') }); await page.fill('#siPwZ', 'geheim-123');
    await page.evaluate(id => { window.__beiFertig = new Promise(ja => { const b = new MutationObserver(() => { const e = document.querySelector('[data-pro-fortschritt="fertig"], [data-pro-fortschritt="fehler"]'); if (e && e.textContent) { b.disconnect(); ja([e.textContent, window.Capacitor.Plugins.WorkflowVault.info({ location: 'probe', store: 'docs', id })]); } }); b.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true }); }); document.querySelector('#siZurueck').click(); }, id);
    const neu = page.waitForEvent('load', { timeout: 60000 });   // die App lädt danach selbst neu
    const [satz, info] = await page.evaluate(async () => { const [satz, info] = await window.__beiFertig; return [satz, await info]; }); assert.match(satz, /^1 Dokument/); assert.ok(info.exists, satz + ' – Zurückholen: fertig gemeldet erst, wenn es im Tresor steht');
    await neu; await bereit(page); assert.equal((await imTresor(id)).name, 'Brief benannt');
    // 4 Sperren und 5 Neuverbinden (Ablagewechsel, Entsperren: derselbe Weg pause()): eine Arbeit, die das Tor noch zu Ende lässt, kommt mit
    const waehrend = async (name, tun) => { await page.evaluate(([id, name]) => { window.__arbeit = window.WFPNativeVault.withStorage(async s => { await new Promise(r => setTimeout(r, 400)); await s.db.aendern('docs', id, d => { d.name = name; }); }); }, [id, name]); await tun(); await page.evaluate(() => window.__arbeit); };
    await waehrend('Während des Wechsels', () => page.evaluate(() => window.WFPNativeVault.boot())); assert.equal((await imTresor(id)).name, 'Während des Wechsels', 'Neuverbinden: alles im Tresor');
    let beimSperren = null; u.fx.ueber = { state: () => TRESOR, lock: () => { const [, v] = [...u.fx.records].find(([k]) => JSON.parse(k)[1] === id && JSON.parse(k)[0] === 'docs') || []; beimSperren = v ? v.data.toString('latin1').includes(Buffer.from('Beim Sperren').toString('latin1')) : null; u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; return {}; } };
    await waehrend('Beim Sperren', async () => { await page.evaluate(() => window.WFPNativeVault.manage()); await page.click('.native-vault-dialog [data-vault="lock"]'); await page.waitForFunction(() => document.documentElement.dataset.wfpVaultLocked !== undefined); });
    assert.equal(beimSperren, true, 'Sperren: vorher alles geschrieben'); u.fx.ueber = { state: () => TRESOR }; await page.evaluate(() => window.WFPNativeVault.boot()); await bereit(page);
    // 6 Schlägt das laufende Schreiben fehl, meldet auch das zweite Sichern den Fehler – nie „fertig“. Nach dem Neustart ist die Änderung trotzdem da.
    const f = await page.evaluate(async id => { const V = window.Capacitor.Plugins.WorkflowVault, b = V.begin; await window.WPPDocAendern(id, d => { d.name = 'Nach dem Fehler'; }); V.begin = async () => { await new Promise(r => setTimeout(r, 300)); throw { code: 'UNKNOWN' }; };
      void window.WFP.DB.vektorenWeg('gibtEsNicht').catch(() => {}); await new Promise(r => setTimeout(r, 30)); return window.WFPNativeVault.withStorage(s => s.flush()).then(() => 'fertig', () => 'Fehler'); }, id);
    assert.equal(f, 'Fehler', 'misslungenes Schreiben wird nicht als fertig gemeldet'); await page.reload(); await bereit(page); assert.equal((await inDb(page, id)).name, 'Nach dem Fehler', 'nach dem Fehler: beim nächsten Start nachgetragen');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('M Tresor: Striche und offener Notiztext sind vor dem Sperren gespeichert; beendet mit gesperrter Ablage: nachgetragen erst nach dem Entsperren', async () => {
    const { page, fehler } = await seite(ORTE[1][1]), id = await dokument(page, 'Muster striche'); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('.pm-lage'), id);
    const marken = () => page.evaluate(async id => { const d = await window.WFP.DB.get('docs', id); return (await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(id), d.pages)).map(m => m.farbe).sort(); }, id);
    // Jede Rechnung dauert 700 ms (altes Tablet): beim Sperren stehen zwei Striche noch in der Schlange
    await page.evaluate(() => { const L = PDFLib.PDFDocument, l = L.load; L.load = async function () { await new Promise(r => setTimeout(r, 700)); return l.apply(L, arguments); }; for (const [y, f] of [[10, 'Gelb'], [20, 'Rosa']]) void window.WPPDokument.marker.markieren(0, [{ x: 10, y, w: 30, h: 2, text: 'Erfunden' }], 'Highlight', f); });
    let beimSperren = null; u.fx.ueber = { state: () => TRESOR, lock: () => { beimSperren = [...u.fx.records].filter(([k]) => JSON.parse(k)[1] === id && JSON.parse(k)[0] === 'files').map(([, v]) => (v.data.toString('latin1').match(/wpp-mark-/g) || []).length)[0]; u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; return {}; } };
    await page.evaluate(() => window.WFPNativeVault.manage()); await page.click('.native-vault-dialog [data-vault="lock"]'); await page.waitForFunction(() => document.documentElement.dataset.wfpVaultLocked !== undefined, null, { timeout: 40000 });
    assert.equal(beimSperren, 2, 'beide Striche stehen vor dem Sperren in der Datei im Tresor');
    // Nicht mehr Gespeichertes (App beendet) wartet, solange gesperrt ist, und kommt nach dem Entsperren
    await page.evaluate(([id]) => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1'); o.onsuccess = () => { const t = o.result.transaction('schritte', 'readwrite'), s = t.objectStore('schritte'), e = (ablage, farbe, nr) => ({ ablage, sitzung: 'erfunden', k: id, op: { rein: [{ id: 'wpp-mark-probe' + nr, seite: 0, art: 'Highlight', farbe, rahmen: [{ x: 10, y: 30 + nr, w: 30, h: 2, text: 'Erfunden' }] }] }, wo: [], seiten: null }); s.add(e('vault-probe', 'Blau', 1)); s.add(e('andere-ablage', 'Orange', 2)); t.oncomplete = () => { o.result.close(); ja(); }; }; }), [id]);
    const zahl = () => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1'); o.onsuccess = () => { const r = o.result.transaction('schritte').objectStore('schritte').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.map(x => x.ablage)); }; }; }));
    // Beim Entsperren verbindet sich die Ablage kurz neu: genau dann liest das Nachtragen und bekäme keine Kennung
    // (als Startskript: die App lädt sich nach dem Entsperren manchmal selbst neu)
    await page.addInitScript(() => { if (!sessionStorage.__neu) return; const q = navigator.locks.query.bind(navigator.locks); navigator.locks.query = async () => { const v = window.WFPNativeVault, kurz = () => new Promise(r => setTimeout(r, 10)), erg = await q(); if (sessionStorage.__neu === '1' && v) { while (v.gate.blocked || v.gate.fault || !v.aktiv()) await kurz(); sessionStorage.__neu = '2'; void v.boot(); for (let i = 0; i < 20000 && v.aktiv(); i++) await null; for (let i = 0; i < 300 && v.aktiv(); i++) await new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = r; c.port2.postMessage(0); }); } return erg; }; }); await page.evaluate(() => { sessionStorage.__neu = '1'; });
    await page.reload(); await page.waitForFunction(() => window.WFPNativeVault && window.WPPDokument?.marker); await page.waitForTimeout(1500);
    assert.deepEqual(await zahl(), ['vault-probe', 'andere-ablage'], 'gesperrt: nichts nachgetragen, nichts gelöscht');
    u.fx.ueber = { state: () => TRESOR }; await page.evaluate(() => window.WFPNativeVault.boot()); await bereit(page); for (let i = 0; i < 80 && (await zahl()).length > 1; i++) await page.waitForTimeout(100);
    assert.deepEqual(await zahl(), ['andere-ablage'], 'die fremde Ablage bleibt liegen' + await page.evaluate(() => { const b = document.getElementById('wppGeblieben'); return b ? ' – ' + b.innerText : ''; })); assert.ok(await page.evaluate(() => sessionStorage.__neu === '2'), 'Neuverbinden gestellt'); assert.deepEqual(await marken(), ['Blau', 'Gelb', 'Rosa'], 'nach dem Entsperren nachgetragen');
    // App ohne eingerichtete Ablage (ab Werk): dort heißt sie leer, nachgetragen wird genauso
    await page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1'); o.onsuccess = () => { const t = o.result.transaction('schritte', 'readwrite'); t.objectStore('schritte').add({ ablage: '', sitzung: 'erfunden', k: 'gibtEsNicht', op: { rein: [] }, wo: [], seiten: [] }); t.oncomplete = () => { o.result.close(); ja(); }; }; }));
    u.fx.ueber = { state: () => ({ configured: false }), migration: () => ({}) }; await page.evaluate(() => { for (const n of ['files', 'docs', 'texte']) indexedDB.open('WorkflohPDF1').onsuccess = e => { const d = e.target.result; if (d.objectStoreNames.contains(n)) d.transaction(n, 'readwrite').objectStore(n).clear(); d.close(); }; }); await page.reload();
    for (let i = 0; i < 60 && (await zahl()).length > 1; i++) await page.waitForTimeout(100); assert.deepEqual(await zahl(), ['andere-ablage'], 'ohne Ablage nachgetragen'); u.fx.ueber = null;
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('N Tresor: Notiz-Entwurf – nach dem Speichern und beim Sperren aus dem App-Speicher weg, der Text steht im Tresor; Absturz: nachgetragen erst nach dem Entsperren', async () => {
    const { page, fehler } = await seite(ORTE[1][1]);
    const spion = () => {
      // Text überall im Eintrag suchen: in Zeichenketten und in Bytes (UTF-8, UTF-16 in beiden Richtungen, Base64)
      window.__klartext = w => { const da = t => /Entwurf|erfunden/i.test(t) || /RW50d3VyZ|VudHd1cm|FbnR3dXJm/.test(t), such = x => { if (x == null) return false; if (typeof x === 'string') return da(x); if (x instanceof ArrayBuffer) x = new Uint8Array(x); if (ArrayBuffer.isView(x)) { const b = new Uint8Array(x.buffer, x.byteOffset, x.byteLength), t = [...b].map(c => String.fromCharCode(c)).join(''); return da(t) || da(t.replace(/\0/g, '')); } return typeof x === 'object' && Object.values(x).some(such); }; return such(w); };
      window.__geschrieben = 0; window.__offen = [];
      for (const n of ['add', 'put']) { const f = IDBObjectStore.prototype[n]; IDBObjectStore.prototype[n] = function (v) { if (this.name === 'schritte') { window.__geschrieben++; if (window.__klartext(v)) window.__offen.push(Object.keys(v).join()); } return f.apply(this, arguments); }; }
    };
    await page.evaluate(spion); await page.addInitScript(spion); assert.ok(await page.evaluate(() => window.__klartext({ op: { neu: 'Entwurf x' } }) && window.__klartext(new TextEncoder().encode('Entwurf')) && window.__klartext(new Uint8Array([0, 69, 0, 110, 0, 116, 0, 119, 0, 117, 0, 114, 0, 102])) && window.__klartext(btoa('xEntwurf')) && !window.__klartext({ a: 'Muster' })), 'die Suche findet Klartext');
    const id = await dokument(page, 'Muster entwurf'); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForFunction(id => window.__wfpdf.S.doc?.id === id && window.WPPDokument.marker && document.querySelector('.pm-lage'), id);
    const liegt = () => page.evaluate(() => new Promise(ja => { const o = indexedDB.open('WPPStricheNotstand1'); o.onsuccess = () => { const r = o.result.transaction('schritte').objectStore('schritte').getAll(); r.onsuccess = () => { o.result.close(); ja(r.result.map(x => [x.ablage, !!x.geheim && !window.__klartext(x)])); }; }; })); // [Ablage, versiegelt und ohne lesbaren Text]
    const bis = async (soll, was) => { for (let i = 0; i < 120 && JSON.stringify(await liegt()) !== JSON.stringify(soll); i++) await page.waitForTimeout(50); assert.deepEqual(await liegt(), soll, was); }, notiz = () => page.evaluate(async id => (await window.WFPMarkieren.lesen(await window.WFP.DB.getFile(id), (await window.WFP.DB.get('docs', id)).pages))[0].notiz, id);
    const auf = async () => { await page.click('.pm-marke, .pm-notiz'); if (await page.locator('#pmBlatt [data-pm-notiz-auf]').count()) await page.click('#pmBlatt [data-pm-notiz-auf]'); await page.waitForSelector('#pmBlatt [data-pm-notiz]'); };
    await page.evaluate(() => window.WPPDokument.marker.markieren(0, [{ x: 10, y: 10, w: 30, h: 3 }], 'Highlight', 'Gelb')); await page.evaluate(() => { window.WPPDokument.marker.modus(null); return window.WPPDokument.marker.ruhe(); }); await page.waitForTimeout(300);
    // Speichern; getippt mit echten Tasten: jeder Schreibzugriff auf den Notstand wird mitgelesen, auch die Zwischenstände
    await auf(); await page.focus('#pmBlatt [data-pm-notiz]'); await page.keyboard.type('Entwurf eins und noch viel mehr erfundener Text', { delay: 90 }); await page.waitForTimeout(800);
    const mit = await page.evaluate(() => [window.__geschrieben, window.__offen]); assert.ok(mit[0] >= 3, 'mehrere Zwischenstände geschrieben: ' + mit[0]); assert.deepEqual(mit[1], [], 'mit Tresor nie Klartext, auch nicht beim Tippen'); await page.fill('#pmBlatt [data-pm-notiz]', 'Entwurf eins'); await bis([['vault-probe', true]], 'Entwurf liegt unter der Kennung der Ablage'); await page.click('#pmBlatt [data-pm-fertig]'); await page.evaluate(() => window.WPPDokument.marker.ruhe()); assert.deepEqual(await liegt(), [], 'nach dem Speichern weg'); assert.equal(await notiz(), 'Entwurf eins');
    // Sperren bei offenem Notizfenster
    await auf(); await page.fill('#pmBlatt [data-pm-notiz]', 'Entwurf zwei'); await bis([['vault-probe', true]], 'zweiter Entwurf');
    let imTresor = null; u.fx.ueber = { state: () => TRESOR, lock: () => { imTresor = [...u.fx.records].filter(([k]) => JSON.parse(k)[1] === id && JSON.parse(k)[0] === 'files').map(([, v]) => v.data.toString('latin1'))[0]; u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; return {}; } };
    await page.evaluate(() => window.WFPNativeVault.manage()); await page.waitForSelector('.native-vault-dialog [data-vault="lock"]'); assert.equal(await page.locator('#pmBlatt [data-pm-notiz]').count(), 1, 'Notizfenster noch offen');
    await page.evaluate(() => document.querySelector('.native-vault-dialog [data-vault="lock"]').click()); /* ohne Zeiger: ein Tipp daneben schlösse das Notizfenster vorher */ await page.waitForFunction(() => document.documentElement.dataset.wfpVaultLocked !== undefined, null, { timeout: 40000 });
    assert.deepEqual(await liegt(), [], 'beim Sperren weg'); const hex = Buffer.from('Entwurf zwei', 'utf16le').swap16().toString('hex').toUpperCase(); assert.ok(imTresor.toUpperCase().includes(hex), 'der Text steht vor dem Sperren in der Datei im Tresor'); await page.waitForTimeout(2500); assert.deepEqual(await liegt(), [], 'und kommt gesperrt nicht wieder');
    // Absturz beim Schreiben, danach gesperrt gestartet
    u.fx.ueber = { state: () => TRESOR }; await page.reload(); await bereit(page); await page.waitForFunction(() => window.WPPDokument?.marker); await page.evaluate(id => window.__wfpdf.oeffneDok(id), id); await page.waitForSelector('.pm-marke, .pm-notiz'); await auf(); await page.fill('#pmBlatt [data-pm-notiz]', 'Entwurf drei'); await bis([['vault-probe', true]], 'dritter Entwurf'); await page.waitForTimeout(300);
    await page.evaluate(() => { window.WPPStricheSichern = () => Promise.resolve(); }); u.fx.ueber = { state: () => ({ ...TRESOR, unlocked: false }) }; await page.reload(); await page.waitForFunction(() => window.WFPNativeVault && window.WPPDokument?.marker); await page.waitForTimeout(1500); assert.deepEqual(await liegt(), [['vault-probe', true]], 'gesperrt: wartet');
    u.fx.ueber = { state: () => TRESOR }; await page.evaluate(() => window.WFPNativeVault.boot()); await bereit(page); await bis([], 'nach dem Entsperren nachgetragen und weg'); assert.deepEqual(await page.evaluate(() => window.__offen), [], 'auch danach kein Klartext'); assert.equal(await notiz(), 'Entwurf drei'); u.fx.ueber = null;
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('E Tempo bei 500 Dokumenten (Vorschaubild 30 KB, 40 Felder): eine Angabe ändern ohne spürbare Verzögerung', async () => {
    const { page } = await seite({ app: false });
    const m = await page.evaluate(async () => {
      const D = window.WFP.DB; for (let i = 0; i < 500; i++) await D.put('docs', { id: 't' + i, name: 'Muster ' + i, thumb: 'data:image/jpeg;base64,' + 'A'.repeat(30000), pages: [{ w: 595, h: 842 }], fields: Array.from({ length: 40 }, (_, k) => ({ id: i + '-' + k, page: 0, type: 'text', label: 'Feld ' + k, x: 1, y: k, w: 9, h: 2, value: 'Wert ' + k })) });
      const z = []; for (let i = 0; i < 9; i++) { const t0 = performance.now(); await window.WPPDocAendern('t' + i, d => { d.name = 'N' + i; }); z.push(performance.now() - t0); } return z.sort((a, b) => a - b)[4];
    });
    console.log('Tempo: eine Angabe ändern ' + m.toFixed(1) + ' ms'); assert.ok(m < 50, 'eine Angabe ändern: ' + m); await page.close();
  });
});
