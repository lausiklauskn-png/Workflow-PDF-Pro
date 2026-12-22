// Schneller Tipp nach dem Dokumentwechsel (Befund 22.12.2026, NativeHandyleisteTest: „Ausfüllen“ ging auf und sofort wieder zu): die App räumte das alte
// Dokument erst zwei Bilder später auf und nahm dabei die gerade geöffnete Unterleiste mit. Tipp 0/50/150/300 ms nach dem Wechsel, gebremster Rechner.
// Gezählt wird ab dem Augenblick, in dem die Seiten des neuen Dokuments im Bild sind. GEGENPROBE=1: mit dem alten, verzögerten Aufräumen muss es rot sein.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { umgebung, WWW } from './bibliothek-umgebung.mjs';

const DROSSEL = [4, 8], WARTEN = [0, 50, 150, 300], GRUPPEN = ['ausfuellen', 'markieren'];

/** Alle Tippzeiten auf einer Seite. Vom Editor aus (B, während A offen ist) und aus der Bibliothek. */
async function lauf(u, drossel, gruppe) {
  const { page, fehler } = await u.seite({ breite: 411, hoehe: 842, vorher: { wpp_ocr_v1: 'aus' } }), maengel = [];
  try {
    await page.evaluate(async () => {
      const { PDFDocument } = PDFLib, dateien = [];
      for (const n of ['A', 'B']) { const p = await PDFDocument.create(); for (let i = 0; i < 2; i++) { const s = p.addPage([595, 842]); s.drawText('Erfundene Seite ' + n + (i + 1), { x: 60, y: 760, size: 18 }); p.getForm().createTextField(n + i).addToPage(s, { x: 60, y: 400, width: 240, height: 28 }); } dateien.push(new File([await p.save()], 'Tippprobe ' + n + '.pdf', { type: 'application/pdf' })); }
      await __wfpdf.importDateien(dateien, null, {}); const id = n => __wfpdf.S.docs.find(d => d.name.startsWith('Tippprobe ' + n)).id; window.__ids = { A: id('A'), B: id('B') };
    });
    const c = await page.context().newCDPSession(page); await c.send('Emulation.setCPUThrottlingRate', { rate: drossel });
    /** Öffnen und nach `warten` ms tippen; danach muss alles ruhig sein. */
    const tippen = (ziel, warten) => page.evaluate(async ({ ziel, warten, gruppe }) => {
      const seiten = document.getElementById('seiten'), pause = ms => new Promise(r => setTimeout(r, ms));
      const da = new Promise(r => { const m = new MutationObserver(() => { if (__wfpdf.S.doc?.id === __ids[ziel] && seiten.querySelector('.seite')) { m.disconnect(); r(); } }); m.observe(seiten, { childList: true }); });
      __wfpdf.oeffneDok(__ids[ziel]); await da; await pause(warten);
      const knopf = document.querySelector('#wppWzLeiste:not([hidden]) [data-gruppe="' + gruppe + '"]'); if (!knopf) return { knopf: false };
      const vorher = !!document.getElementById('wppUnter'); knopf.click(); const auf = !!document.getElementById('wppUnter'); await pause(900);
      return { knopf: true, vorher, auf, bleibt: document.getElementById('wppUnter')?.dataset.gruppe || window.WPPDokument.leisteOffen?.() || null, dok: __wfpdf.S.doc.id === __ids[ziel], marker: gruppe === 'markieren' ? !!WPPDokument.marker.aktiv : null };
    }, { ziel, warten, gruppe });
    let getippt = 0; const pruefe = (wo, z) => {
      if (!z.knopf) return; getippt++;   // Leiste noch nicht da: es gibt nichts zu tippen (nur beim ersten Öffnen aus der Bibliothek)
      if (z.vorher) maengel.push(wo + ': Unterleiste des alten Dokuments noch offen'); else if (!z.auf || z.bleibt !== gruppe || !z.dok) maengel.push(wo + ': Unterleiste geht wieder zu ' + JSON.stringify(z)); else if (z.marker === false) maengel.push(wo + ': Markieren ist wieder aus');
    };
    await page.evaluate(() => __wfpdf.oeffneDok(__ids.A)); await page.waitForSelector('#wppWzLeiste:not([hidden]) [data-gruppe]'); await page.waitForTimeout(600);
    let ziel = 'B';
    // Im Editor von A nach B und zurück; ab dem zweiten Mal ist die Unterleiste des alten Dokuments offen und muss vor dem Tipp zu sein.
    for (const ms of WARTEN) { pruefe(`${gruppe}, Drossel ${drossel}, ${ms} ms im Editor`, await tippen(ziel, ms)); ziel = ziel === 'A' ? 'B' : 'A'; }
    assert.equal(getippt, WARTEN.length, 'im Editor ist die Leiste immer da');
    for (const ms of WARTEN) { await page.evaluate(() => document.getElementById('edZurueck').click()); await page.waitForFunction(() => !document.getElementById('sc-ed').classList.contains('on')); await page.waitForTimeout(400);
      pruefe(`${gruppe}, Drossel ${drossel}, ${ms} ms aus der Bibliothek`, await tippen(ziel, ms)); ziel = ziel === 'A' ? 'B' : 'A'; }
    assert.ok(getippt > WARTEN.length, 'auch aus der Bibliothek wurde getippt'); assert.deepEqual(fehler, []);
    return maengel;
  } finally { await page.close(); }
}
const alle = async u => (await Promise.all(DROSSEL.flatMap(d => GRUPPEN.map(g => lauf(u, d, g))))).flat();

if (!process.env.GEGENPROBE) test('Tipp gleich nach dem Dokumentwechsel: „Ausfüllen“ und „Markieren“ bleiben offen', { timeout: 180000 }, async t => { assert.deepEqual(await alle(await umgebung(t)), []); });
else test('Gegenprobe: verzögertes Aufräumen (1.0.31) wird rot', { timeout: 180000 }, async t => {
  const ziel = await mkdtemp(join(tmpdir(), 'wpp-tipp-gp-')); t.after(() => rm(ziel, { recursive: true, force: true })); await cp(WWW, ziel, { recursive: true });
  const datei = join(ziel, 'native/native-dokument.js'), alt = await readFile(datei, 'utf8'), neu = alt.replaceAll('wechselPruefen(); spaeter(nachZeichnen);', 'spaeter(nachZeichnen);');
  assert.equal(alt.split('wechselPruefen(); spaeter(nachZeichnen);').length - 1, 2, 'Anker im Bündel'); await writeFile(datei, neu);
  const m = await alle(await umgebung(t, { www: ziel })); console.log(m.length + ' Mängel, z. B. ' + m[0]);
  for (const g of GRUPPEN) assert.ok(m.some(x => x.startsWith(g)), g + ': nicht gefangen');
});
