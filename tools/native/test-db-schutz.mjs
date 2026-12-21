// Datenbank-Schutz „docs“ (native/native-db-schutz.js, Bausitzung WPP-B5, 21.12.2026): keine gespeicherte Änderung geht verloren, wenn
// eine andere Stelle denselben Datensatz gelesen hat und danach ganz zurückschreibt; Gelöschtes kommt nicht wieder.
// Die Reihenfolge wird ERZWUNGEN: der Kern (eingangPruefen, pruefGefragt, Textschicht) hat gelesen und wird angehalten → der Nutzer ändert
// über die echten Bedienwege → der Kern schreibt. Geprüft nach dem Neuladen, in Browser-Datenbank, Tresor und Demo.
// Nur erfundene Testdaten. WWW=<Ordner> prüft ein anderes Bündel (Gegenprobe tools/native/gegenprobe-db-schutz.mjs). TEIL=BC fährt nur diese Teile.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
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
/* Hält den nächsten Leser von „docs“ an, sobald scharf() gilt: er hat gelesen, schreibt aber erst nach __weiter(). */
const halter = (page, nachPruefung) => page.evaluate(nachPruefung => {
  const D = window.WFP.DB, get = D.get, E = window.WFP.Eingang, pruefen = E.pruefen;
  let scharf = !nachPruefung; window.__gelesen = null;
  if (nachPruefung) E.pruefen = async function (...x) { const r = await pruefen.apply(this, x); scharf = true; E.pruefen = pruefen; return r; };
  D.get = async function (fach, id) {
    const r = await get.call(D, fach, id);
    if (scharf && fach === 'docs') { scharf = false; D.get = get; await new Promise(ja => { window.__weiter = ja; window.__gelesen = r ? r.name : 'nichts'; }); }
    return r;
  };
}, nachPruefung);
const gelesen = page => page.waitForFunction(() => window.__gelesen, null, { timeout: 30000 });
const inDb = (page, id) => page.evaluate(id => window.WFP.DB.get('docs', id).then(d => (d ? JSON.parse(JSON.stringify(d)) : null)), id);
async function bisDb(page, id, f, arg) {   // pollt selbst: waitForFunction mit einer async-Funktion wäre sofort erfüllt
  for (let i = 0; i < 100; i++) { if (f(await inDb(page, id), arg)) return; await page.waitForTimeout(50); }
  assert.fail('Änderung kam nicht in der Datenbank an: ' + f);
}
async function zu(page) { await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => document.getElementById('sc-bib').classList.contains('on') && !window.__wfpdf.S.doc); await page.waitForTimeout(150); }

test('A Bündel: Schutz vor den Tresor-Dateien und vor app.js; Kern unberührt', { skip: !!process.env.TEIL && !process.env.TEIL.includes('A') }, async () => {
  const html = await readFile(join(WWW, 'index.html'), 'utf8');
  const s = html.indexOf('native/native-db-schutz.js'), v = html.indexOf('native/native-vault.js'), d = html.search(/assets\/db\.js/), app = html.search(/assets\/app\.js\?v=/);
  assert.ok(d > 0 && s > d && v > s && app > v, `Reihenfolge db.js ${d}, native-db-schutz.js ${s}, native-vault.js ${v}, app.js ${app}`);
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

  for (const [ort, opt] of ORTE) await t.test(`B ${ort}: Prüfung des Kerns hat gelesen, der Nutzer ändert, die Prüfung schreibt – umbenennen, einordnen, Feldwert, löschen`, async () => {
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
      await gelesen(page); assert.equal(await page.evaluate(() => window.__gelesen), 'Muster ' + a, 'die Prüfung hat den alten Stand gelesen');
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

  await t.test('C Die übrigen Stellen: „Großes Dokument“ (pruefGefragt), unsichtbare Textschicht (native-ocr), Briefkopf', async () => {
    const { page, fehler } = await seite({ app: false });
    // pruefGefragt: 61 Seiten, der Kern liest und schreibt beim Öffnen
    const gross = await page.evaluate(async () => { const p = await PDFLib.PDFDocument.create(); for (let i = 0; i < 61; i++) p.addPage([200, 280]); await window.__wfpdf.importDateien([new File([await p.save()], 'Muster gross.pdf', { type: 'application/pdf' })], null, { still: true }); return window.__wfpdf.S.docs.find(d => d.name === 'Muster gross').id; });
    await page.evaluate(id => { const D = window.WFP.DB, get = D.get; let n = 0; D.get = async function (f, i) { const r = await get.call(D, f, i); if (f === 'docs' && ++n === 2) { D.get = get; await new Promise(ja => { window.__weiter = ja; window.__gelesen = r.name; }); } return r; }; window.__gelesen = null; void window.__wfpdf.oeffneDok(id); }, gross);
    await gelesen(page); await page.fill('#edName', 'Gross benannt'); await bisDb(page, gross, d => d.name === 'Gross benannt');
    await page.evaluate(() => window.__weiter()); await bisDb(page, gross, d => !!d.pruefGefragt);
    assert.equal((await inDb(page, gross)).name, 'Gross benannt', 'pruefGefragt nimmt die Umbenennung nicht zurück');
    await page.evaluate(() => document.querySelectorAll('#modals .dlg-grund').forEach(x => x.remove())); await zu(page);
    // Textschicht (native-ocr.js, Dokument inzwischen geschlossen): der zweite Leser von „docs“ schreibt den Vermerk
    const scan = await dokument(page, 'Muster scan');
    await page.evaluate(async id => { const D = window.WFP.DB, r = await D.get('texte', id); r.ocr = { erkannt: [0] }; await D.put('texte', r); const get = D.get; let n = 0; window.__gelesen = null;
      D.get = async function (f, i) { const x = await get.call(D, f, i); if (f === 'docs' && ++n === 2) { D.get = get; await new Promise(ja => { window.__weiter = ja; window.__gelesen = x.name; }); } return x; };
      window.__schicht = window.WPPOcr.textschicht(id); }, scan);
    await gelesen(page);
    await page.evaluate(async id => { const d = window.__wfpdf.S.docs.find(x => x.id === id); d.folderId = 'ordnerProbe'; await window.WFP.DB.put('docs', d); window.__weiter(); await window.__schicht; }, scan);
    const s = await inDb(page, scan); assert.ok(s.wppOcr, 'Vermerk der Textschicht da'); assert.equal(s.folderId, 'ordnerProbe', 'Textschicht nimmt den Ordner nicht zurück');
    // Briefkopf: schreibt das Objekt der Bibliothek (S.docs), das eine Änderung am geöffneten Dokument nicht kennt
    const brief = await dokument(page, 'Muster brief');
    const b = await page.evaluate(async id => { const D = window.WFP.DB, offen = await D.get('docs', id), liste = window.__wfpdf.S.docs.find(x => x.id === id); offen.name = 'Brief benannt'; await D.put('docs', offen); liste.briefkopf = { v: 1, aus: 'seitentext' }; await D.put('docs', liste); return D.get('docs', id); }, brief);
    assert.equal(b.name, 'Brief benannt', 'Briefkopf nimmt den Namen nicht zurück'); assert.equal(b.briefkopf.aus, 'seitentext');
    assert.deepEqual(fehler, []); await page.close();
  });

  await t.test('D Regeln: lange lebendes S.doc, derselbe Schlüssel, entfernte Schlüssel, neue Objekte, Gelöschtes, Reihenfolge ohne Warten', async () => {
    for (const [ort, opt] of ORTE.slice(0, 2)) {
      const { page } = await seite(opt);
      const e = await page.evaluate(async () => {
        const D = window.WFP.DB, get = id => D.get('docs', id), aus = {};
        const neu = (id, x) => D.put('docs', { id, name: 'A', folderId: null, fields: [], alt: 1, ...x });
        // S.doc speichert dreimal, dazwischen ändert jemand den Ordner: der Ordner bleibt, auch nach dem zweiten und dritten Speichern
        await neu('lang'); const S = await get('lang'), x = await get('lang');
        S.name = 'B'; await D.put('docs', S); x.folderId = 'o1'; await D.put('docs', x); S.fields = [{ id: 1, value: 'x' }]; await D.put('docs', S); S.name = 'C'; await D.put('docs', S); aus.lang = await get('lang');
        // Derselbe Schlüssel von beiden: der spätere Schreiber gilt; ein entfernter Schlüssel ist eine Änderung
        await neu('selb'); const a = await get('selb'), b = await get('selb'); a.name = 'von a'; b.name = 'von b'; delete b.alt; await D.put('docs', a); await D.put('docs', b); aus.selb = await get('selb');
        // Aus der Liste (all) gelesen gilt dasselbe
        await neu('liste'); const l = (await D.all('docs')).find(d => d.id === 'liste'), m = await get('liste'); m.name = 'M'; await D.put('docs', m); l.folderId = 'o2'; await D.put('docs', l); aus.liste = await get('liste');
        // Felder nach Kennung: einer ordnet die Seiten (Lage) und entfernt eines, der andere trägt Werte ein und legt eines an – in beiden Reihenfolgen
        const F = () => ['f1', 'f2', 'f3'].map((id, i) => ({ id, page: i, x: 10, value: '' })), kurz = d => d.fields.map(f => f.id + '@' + f.page + '/' + f.x + '=' + f.value).join(' ');
        for (const zuerst of ['ordnet', 'traegtEin']) {
          await neu('felder', { pages: [1, 1, 1], fields: F() }); const o = await get('felder'), w = await get('felder');
          o.fields = o.fields.filter(f => f.id !== 'f3').map(f => ({ ...f, page: 1 - f.page, x: 50 })); w.fields[0].value = 'Mara'; w.fields[2].value = 'weg'; w.fields.push({ id: 'neu', page: 0, x: 5, value: 'dazu' });
          for (const x of zuerst === 'ordnet' ? [o, w] : [w, o]) await D.put('docs', x);
          aus['felder_' + zuerst] = kurz(await get('felder'));
        }
        // Rückgängig setzt einen ALTEN Wert wieder ein: das ist eine eigene Änderung gegenüber dem zuletzt geschriebenen Stand
        await neu('rueck', { pages: [{ w: 1 }, { w: 2 }], fields: F(), wppOcr: { seiten: [0] } }); const R = await get('rueck'), alt = JSON.parse(JSON.stringify(R)), fremd = await get('rueck');
        R.pages = [{ w: 2 }, { w: 1 }]; R.fields = R.fields.map(f => ({ ...f, page: 2 - f.page })); R.wppOcr = { seiten: [1] }; await D.put('docs', R); fremd.folderId = 'o4'; await D.put('docs', fremd);
        R.pages = alt.pages; R.fields = alt.fields; R.wppOcr = alt.wppOcr; await D.put('docs', R); const rr = await get('rueck'); aus.rueck = [JSON.stringify([rr.pages, rr.fields, rr.wppOcr]) === JSON.stringify([alt.pages, alt.fields, alt.wppOcr]), rr.folderId];
        // Eintrag der Bibliotheksliste (e) bekommt den Inhalt eines anderen Objekts (s) nur ZUGEWIESEN, wie dokSpeichern und seitenAblegen; „Rückgängig“
        // arbeitet dann an e und muss in der Datenbank ankommen: Felder ganz ersetzt, Wert im Feld, neuer Schlüssel wieder entfernt, Name
        const f0 = () => [{ id: 'f1', page: 0, value: '' }], paar = async (id, x) => { await neu(id, { fields: f0(), ...x }); return [(await D.all('docs')).find(d => d.id === id), await get(id)]; };
        { const [e, s] = await paar('zu1'); s.fields = [...s.fields, { id: 'cp', page: 0, value: 'Copilot' }]; await D.put('docs', s); Object.assign(e, s); e.fields = e.fields.filter(f => f.id !== 'cp'); await D.put('docs', e); aus.zu1 = (await get('zu1')).fields.map(f => f.id).join(); }
        { const [e, s] = await paar('zu2'); s.fields[0].value = 'Mara'; await D.put('docs', s); Object.assign(e, s); e.fields[0].value = ''; await D.put('docs', e); aus.zu2 = (await get('zu2')).fields[0].value; }
        { const [e, s] = await paar('zu3'); s.termine = [{ id: 't' }]; await D.put('docs', s); Object.assign(e, s); delete e.termine; await D.put('docs', e); aus.zu3 = 'termine' in (await get('zu3')); }
        { const [e, s] = await paar('zu4'); s.name = 'B'; await D.put('docs', s); e.name = 'X'; e.name = 'A'; await D.put('docs', e); aus.zu4 = (await get('zu4')).name; }          // e kannte „B“ nie, setzt aber ausdrücklich „A“
        { const [e, s] = await paar('zu5'); s.name = 'B'; const p = D.put('docs', s); e.name = 'X'; e.name = 'A'; await p; await D.put('docs', e); aus.zu5 = (await get('zu5')).name; }   // während s noch schreibt
        // e bekommt den Inhalt, BEVOR s ihn schreibt; danach nimmt e nur einen Teil zurück (f1 leer, das neue Feld bleibt)
        { const [e, s] = await paar('zu7'); s.fields = [{ id: 'f1', page: 0, value: 'Mara' }, { id: 'f2', page: 0, value: 'neu' }]; Object.assign(e, s); await D.put('docs', s); e.fields = e.fields.map(f => (f.id === 'f1' ? { ...f, value: '' } : f)); await D.put('docs', e); aus.zu7 = (await get('zu7')).fields.map(f => f.id + '=' + f.value).join(' '); }
        // Übernommenes ist kein Wille: danach ändert s den Namen noch einmal, e ändert nur den Ordner – der neuere Name bleibt; wertgleiches Zuweisen ebenso
        { const [e, s] = await paar('zu6'); s.name = 'B'; await D.put('docs', s); Object.assign(e, s); s.name = 'C'; await D.put('docs', s); e.name = e.name; e.folderId = 'o5'; await D.put('docs', e); const z = await get('zu6'); aus.zu6 = [z.name, z.folderId]; }
        // Kopien und neue Objekte schreiben ganz; ein gelöschtes Dokument legt nur ein NEUES Objekt wieder an (Sicherung zurückholen)
        const k = JSON.parse(JSON.stringify(await get('selb'))); k.id = 'kopie'; await D.put('docs', k); aus.kopie = await get('kopie');
        const g = await get('kopie'); await D.del('docs', 'kopie'); g.name = 'zurück?'; await D.put('docs', g); aus.weg = (await get('kopie')) || null; aus.wegSchluessel = (await D.keys('docs')).includes('kopie');
        await D.put('docs', { id: 'kopie', name: 'aus Sicherung' }); aus.wieder = (await get('kopie')).name;
        // Ohne await: Stand beim Aufruf, Reihenfolge bleibt, und wer danach liest, sieht es
        await neu('eil'); const q = await get('eil'); q.name = '1'; D.put('docs', q); q.name = '2'; D.put('docs', q); q.name = 'nie gespeichert'; aus.eil = (await get('eil')).name;
        // Zwei Schreiber gleichzeitig, jeder mit seiner Änderung: beide bleiben (Lesen und Schreiben in einem Zug)
        await neu('zwei'); const z1 = await get('zwei'), z2 = await get('zwei'); z1.name = 'Z'; z2.folderId = 'o3'; await Promise.all([D.put('docs', z1), D.put('docs', z2)]); const z = await get('zwei'); aus.zwei = [z.name, z.folderId];
        // Tresor: alles geschrieben, dann ändern und SOFORT sichern (App geht in den Hintergrund): die Änderung ist mit im Ordner
        const V = window.WFPNativeVault; if (V?.aktiv?.()) { await V.withStorage(s => s.flush()); const h = await get('zwei'); h.name = 'Hintergrund'; D.put('docs', h); await V.withStorage(s => s.flush()); aus.hintergrund = (await window.WFPDbSchutz.innen.get('docs', 'zwei')).name; }
        const r = await get('eil'); r.name = '3'; D.put('docs', r); D.del('docs', 'eil'); aus.eilWeg = (await get('eil')) || null;
        return aus;
      });
      assert.deepEqual([e.lang.name, e.lang.folderId, e.lang.fields.length], ['C', 'o1', 1], ort + ': S.doc nimmt fremde Änderungen auch beim dritten Speichern nicht zurück');
      assert.deepEqual([e.selb.name, 'alt' in e.selb], ['von b', false], ort + ': gleicher Schlüssel – der spätere; entfernter Schlüssel ist weg');
      assert.deepEqual([e.liste.name, e.liste.folderId], ['M', 'o2'], ort + ': auch aus der Liste gelesene Objekte');
      assert.deepEqual([e.zu1, e.zu2, e.zu3, e.zu4, e.zu5, e.zu7], ['f1', '', false, 'A', 'A', 'f1= f2=neu'], ort + ': Rückgängig am Listeneintrag kommt in der Datenbank an');
      assert.deepEqual(e.zu6, ['C', 'o5'], ort + ': übernommener Stand ist keine eigene Änderung');
      assert.deepEqual([e.felder_ordnet, e.felder_traegtEin], Array(2).fill('f1@1/50=Mara f2@0/50= neu@0/5=dazu'), ort + ': Felder – Lage vom Ordnen, Wert vom Eintragen, Entferntes bleibt weg, Neues bleibt');
      assert.deepEqual(e.rueck, [true, 'o4'], ort + ': Rückgängig setzt Seiten, Felder und Textschicht-Vermerk zurück, der fremde Ordner bleibt');
      assert.equal(e.kopie.name, 'von b', ort + ': Kopie ganz geschrieben');
      assert.deepEqual([e.weg, e.wegSchluessel, e.wieder], [null, false, 'aus Sicherung'], ort + ': gelöscht bleibt gelöscht, neues Objekt darf');
      assert.deepEqual(e.zwei, ['Z', 'o3'], ort + ': zwei gleichzeitige Schreiber');
      if (ort === 'Tresor') assert.equal(e.hintergrund, 'Hintergrund', 'Sichern mitten im Schreiben nimmt die Änderung mit');
      assert.deepEqual([e.eil, e.eilWeg], ['2', null], ort + ': Reihenfolge ohne Warten');
      await neuLaden(page); assert.deepEqual(await page.evaluate(() => window.WFP.DB.get('docs', 'lang').then(d => [d.name, d.folderId, d.fields.length])), ['C', 'o1', 1], ort + ': nach dem Neuladen');
      await page.close();
    }
  });

  for (const [ort, opt] of ORTE.slice(0, 2)) await t.test(`F ${ort}: Seiten ordnen, während die Prüfung schreibt, Rückgängig, neu laden – Reihenfolge und Felder wie vorher`, async () => {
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

  await t.test('E Tempo bei 500 Dokumenten (Vorschaubild 30 KB, 40 Felder): Bibliothek laden und einzeln speichern ohne spürbare Verzögerung', async () => {
    const { page } = await seite({ app: false });
    const m = await page.evaluate(async () => {
      const D = window.WFP.DB, roh = window.WFPDbSchutz ? window.WFPDbSchutz.innen : D, bild = i => 'data:image/jpeg;base64,' + String(i).padStart(6, '0') + 'A'.repeat(30000);
      for (let i = 0; i < 500; i++) await roh.put('docs', { id: 't' + i, name: 'Muster ' + i, thumb: bild(i), pages: [{ w: 595, h: 842 }], fields: Array.from({ length: 40 }, (_, k) => ({ id: i + '-' + k, page: 0, type: 'text', label: 'Feld ' + k, x: 1, y: k, w: 9, h: 2, value: 'Wert ' + k })) });
      const zeit = async f => { const z = []; for (let i = 0; i < 9; i++) { const t0 = performance.now(); await f(i); z.push(performance.now() - t0); } return z.sort((a, b) => a - b)[4]; };
      const holen = db => zeit(() => db.all('docs')); await holen(roh);
      const alleRoh = await holen(roh), alle = await holen(D), d = await D.get('docs', 't7'), r = await roh.get('docs', 't8');
      const setzenRoh = await zeit(i => { r.name = 'R' + i; return roh.put('docs', r); }), setzen = await zeit(i => { d.name = 'S' + i; return D.put('docs', d); });
      return { alleRoh, alle, setzenRoh, setzen };
    });
    const k = Object.fromEntries(Object.entries(m).map(([a, b]) => [a, Math.round(b * 10) / 10]));
    console.log('Tempo (ms, Mittelwert der Mitte): ' + JSON.stringify(k));
    assert.ok(m.alle - m.alleRoh < 100, 'Laden: höchstens 0,1 s mehr bei 500 Dokumenten: ' + JSON.stringify(k));
    assert.ok(m.setzen - m.setzenRoh < 30, 'Speichern: höchstens 30 ms mehr: ' + JSON.stringify(k));
    await page.close();
  });
});
