// Messung: Wie viele Seiten-Blätter hält das Dokument im Speicher? 20 erfundene Seiten, einmal durchblättern, zurück nach oben. Drei Größen nebeneinander.
// Aufruf: WWW=<Bündel> node tools/native/seiten-speicher.mjs   (messen() braucht nur eine Playwright-Seite mit dem geladenen Kern)
export async function messen(page, [breite, hoehe, dichte, zoom]) {
  const c = await page.context().newCDPSession(page); await c.send('Emulation.setDeviceMetricsOverride', { width: breite, height: hoehe, deviceScaleFactor: dichte, mobile: true });
  await page.evaluate(async () => { localStorage.setItem('wpp_ocr_v1', 'aus'); const pdf = await PDFLib.PDFDocument.create(); for (let i = 0; i < 20; i++) pdf.addPage([595, 842]).drawText('Erfundene Seite ' + (i + 1), { x: 60, y: 700 }); await __wfpdf.importDateien([new File([await pdf.save()], 'Messung.pdf', { type: 'application/pdf' })], null, {}); });
  await page.waitForFunction(() => document.querySelectorAll('#seiten>.seite').length === 20);
  for (let i = 0; i < 12 && await page.evaluate(() => __wfpdf.S.zoom) < zoom - .001; i++) await page.click('#zPlus, [data-dok-groesser]').catch(() => page.evaluate(() => document.querySelector('[data-dok-groesser], #zPlus').click())); await page.waitForTimeout(1500);
  const stand = () => page.evaluate(() => { const l = [...document.querySelectorAll('#seiten>.seite>canvas')].filter(k => k.width > 300); return { blaetter: l.length, mass: l.length ? l[0].width + '×' + l[0].height : '', mb: Math.round(l.reduce((s, k) => s + k.width * k.height * 4, 0) / 1048576) }; });
  const zuerst = await stand(); let hoechstens = zuerst.mb;
  for (let i = 0; i < 20; i++) { await page.evaluate(i => document.querySelectorAll('#seiten>.seite')[i].scrollIntoView(), i); await page.waitForTimeout(250); hoechstens = Math.max(hoechstens, (await stand()).mb); }
  await page.evaluate(() => { document.getElementById('edFlaeche').scrollTop = 0; }); await page.waitForTimeout(1500);
  // Nach dem Zurückrollen muss die erste Seite wieder gezeichnet sein, nicht weiß (Schrift = dunkle Punkte)
  const dunkel = await page.evaluate(() => { const k = document.querySelector('#seiten>.seite>canvas'), d = k.width ? k.getContext('2d').getImageData(0, 0, k.width, k.height).data : []; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] && d[i] < 100) n++; return n; });
  return { groesse: `${breite}×${hoehe}`, dichte, zoom: await page.evaluate(() => +__wfpdf.S.zoom.toFixed(2)), zuerst, hoechstens, danach: await stand(), ersteSeiteDa: dunkel > 0 };
}
if (process.argv[1] && process.argv[1].endsWith('seiten-speicher.mjs')) {
  const { umgebung } = await import('./bibliothek-umgebung.mjs'), u = await umgebung(null);
  for (const r of await Promise.all([[1280, 800, 2, 1], [2000, 1125, 1.5, 1], [2000, 1125, 1.5, 1.95]].map(async g => messen((await u.seite({ breite: g[0], hoehe: g[1], locale: 'de-DE' })).page, g)))) console.log(JSON.stringify(r));
  process.exit(0);
}
