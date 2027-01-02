import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, resolve, extname } from 'node:path';
import { chromium } from 'playwright-core';
import { root } from './prepare-web.mjs';

test('native file adapter simulation: chunks, cancellation, faults, sharing and PDF return', async () => {
  const base = join(root, 'www');
  const server = createServer(async (req, res) => {
    try {
      const path = resolve(base, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!path.startsWith(base + '/') && path !== base) throw new Error();
      const file = path === base ? join(path, 'index.html') : path;
      res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' })[extname(file)] || 'application/octet-stream');
      res.end(await readFile(file));
    } catch { res.statusCode = 404; res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {});
    const page = await browser.newPage();
    await page.addInitScript(() => {
      let serial = 0;
      window.__bridge = { calls: [], fail: false, cancelled: false };
      const api = {};
      for (const name of ['begin', 'append', 'finish', 'save', 'abort', 'share', 'print', 'openLink']) api[name] = async data => {
        __bridge.calls.push({ name, data });
        if (name === 'begin') return { id: 'ticket-' + (++serial) };
        if (name === 'append' && __bridge.fail) throw new Error('STORAGE_FULL');
        if (name === 'save') return __bridge.cancelled ? { cancelled: true } : { saved: true };
        return { opened: true, deliveryConfirmed: false };
      };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { WorkflowFiles: api } };
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/');
    await page.waitForFunction(() => window.__wfpdf && window.WFPNativeFiles && window.PDFLib);
    const bytes = await page.evaluate(async () => {
      const original = new Uint8Array(600001); for (let i = 0; i < original.length; i++) original[i] = i % 251;
      await WFPNativeFiles.save(new Blob([original], { type: 'application/pdf' }), 'Müller — Документ.pdf');
      const parts = __bridge.calls.filter(c => c.name === 'append');
      const out = new Uint8Array(original.length);
      for (const part of parts) out.set(Uint8Array.from(atob(part.data.data), c => c.charCodeAt(0)), part.data.offset);
      return { equal: original.every((b, i) => out[i] === b), offsets: parts.map(p => p.data.offset),
        name: __bridge.calls[0].data.name, order: __bridge.calls.map(c => c.name), status: document.getElementById('nativeFileStatus').textContent };
    });
    assert.equal(bytes.equal, true); assert.equal(bytes.name, 'Müller — Документ.pdf');
    assert.deepEqual(bytes.offsets, [0, 262144, 524288]);
    assert.deepEqual(bytes.order, ['begin', 'append', 'append', 'append', 'finish', 'save', 'abort']);
    const cancelled = await page.evaluate(async () => {
      __bridge.calls = []; __bridge.cancelled = true; document.getElementById('nativeFileStatus').textContent = '';
      const result = await WFPNativeFiles.save(new Blob(['original']), 'x.txt');
      return { result, status: document.getElementById('nativeFileStatus').textContent, names: __bridge.calls.map(c => c.name) };
    });
    assert.equal(cancelled.result.cancelled, true); assert.equal(cancelled.status, '');
    assert.equal(cancelled.names.at(-1), 'abort');
    const failed = await page.evaluate(async () => {
      __bridge.calls = []; __bridge.fail = true; let failed = false;
      try { await WFPNativeFiles.save(new Blob(['unchanged']), 'x.txt'); } catch { failed = true; }
      return { failed, names: __bridge.calls.map(c => c.name) };
    });
    assert.equal(failed.failed, true); assert.deepEqual(failed.names, ['begin', 'append', 'abort']);
    const shared = await page.evaluate(async () => {
      __bridge.calls = []; __bridge.fail = false;
      const files = [new File(['one'], 'eins.txt'), new File(['два'], 'два.txt')];
      await navigator.share({ files, text: 'Auftrag', title: 'Dokumente' });
      return { canShare: navigator.canShare({ files }), share: __bridge.calls.find(c => c.name === 'share').data,
        aborted: __bridge.calls.some(c => c.name === 'abort') };
    });
    assert.equal(shared.canShare, true); assert.equal(shared.share.ids.length, 2); assert.equal(shared.share.text, 'Auftrag'); assert.equal(shared.aborted, false);
    // Klare Meldung je Aktion, in allen vier Sprachen; Abbrechen beim Teilen bleibt still
    const meldungen = await page.evaluate(async () => {
      const api = Capacitor.Plugins.WorkflowFiles, alt = { ...api }, aus = {}, zeile = () => document.getElementById('nativeFileStatus').textContent;
      const kaputt = async () => { throw new Error('KAPUTT'); }, pause = () => new Promise(r => setTimeout(r, 60)), vorher = document.documentElement.lang;
      const pdf = await PDFLib.PDFDocument.create(); pdf.addPage(); const blob = new Blob([await pdf.save()], { type: 'application/pdf' });
      for (const lang of ['de', 'en', 'ru', 'ar']) {
        document.documentElement.lang = lang; const m = aus[lang] = {};
        api.save = api.print = api.share = api.openLink = kaputt;
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'x.pdf'; a.click(); await pause(); m.speichern = zeile();
        const f = await navigator.share({ files: [new File(['x'], 'x.txt')] }).catch(e => e); m.teilen = zeile(); m.vermerk = f.wppGemeldet === true;
        window.open('https://beispiel.invalid/'); await pause(); m.link = zeile();
        window.open(URL.createObjectURL(blob)); await pause(); document.querySelectorAll('.native-pdf-view nav button')[1].click(); await pause(); m.drucken = zeile();
        // Drucken abgebrochen: still – ob die Hülle nur „Druckfenster geöffnet, nicht gedruckt“ meldet (Android/Windows heute) oder einen Abbruch
        m.druckAbbruch = '';
        for (const antwort of [async () => ({ opened: true, printed: false }), async () => { throw new DOMException('Abbruch', 'AbortError'); }]) {
          api.print = antwort; document.getElementById('nativeFileStatus').textContent = '';
          document.querySelectorAll('.native-pdf-view nav button')[1].click(); await pause(); m.druckAbbruch += zeile();
        }
        document.querySelectorAll('.native-pdf-view nav button')[0].click();
        window.open(URL.createObjectURL(new Blob(['kein PDF'], { type: 'application/pdf' })));
        for (let i = 0; i < 50 && document.querySelector('.native-pdf-view'); i++) await pause(); m.anzeigen = zeile();
        api.share = async () => { throw new DOMException('Abbruch', 'AbortError'); }; document.getElementById('nativeFileStatus').textContent = '';
        await navigator.share({ files: [new File(['x'], 'x.txt')] }).catch(() => {}); m.abbruch = zeile();
      }
      document.documentElement.lang = vorher; Object.assign(api, alt); return aus;
    });
    const soll = {
      de: ['Speichern hat nicht geklappt.', 'Teilen hat nicht geklappt.', 'Link öffnen hat nicht geklappt.', 'Drucken hat nicht geklappt.', 'Anzeigen hat nicht geklappt.'],
      en: ['Saving did not work.', 'Sharing did not work.', 'Opening the link did not work.', 'Printing did not work.', 'Showing the document did not work.'],
      ru: ['Не удалось сохранить.', 'Не удалось поделиться.', 'Не удалось открыть ссылку.', 'Не удалось напечатать.', 'Не удалось показать документ.'],
      ar: ['تعذّر الحفظ.', 'تعذّرت المشاركة.', 'تعذّر فتح الرابط.', 'تعذّرت الطباعة.', 'تعذّر عرض المستند.'] };
    for (const [lang, [speichern, teilen, link, drucken, anzeigen]] of Object.entries(soll))
      assert.deepEqual(meldungen[lang], { speichern, teilen, vermerk: true, link, drucken, druckAbbruch: '', anzeigen, abbruch: '' }, 'Meldung je Aktion: ' + lang);
    await page.evaluate(async () => {
      const pdf = await PDFLib.PDFDocument.create(); pdf.addPage(); pdf.addPage();
      const url = URL.createObjectURL(new Blob([await pdf.save()], { type: 'application/pdf' }));
      window.open(url, '_blank'); URL.revokeObjectURL(url);
    });
    await page.waitForFunction(() => document.querySelectorAll('.native-pdf-view canvas').length === 2 && document.querySelector('.native-pdf-view canvas').width > 300);
    assert.equal(await page.evaluate(() => WFPNativeNavigation.back()), true);
    assert.equal(await page.locator('.native-pdf-view').count(), 0);
    assert.equal(await page.evaluate(() => location.origin), 'http://127.0.0.1:' + server.address().port);
    const halted = await page.evaluate(async () => {
      const original = { id: 'synthetic' }, cleaner = __wfpdf.kiReiniger('chrome');
      const pending = cleaner.halt(original, [{ text: 'hidden fixture', seite: 1, grund: 'unsichtbar' }]);
      const handled = WFPNativeNavigation.back();
      return { handled, accepted: await pending, removal: Boolean(original.kiEntfernt) };
    });
    assert.deepEqual(halted, { handled: true, accepted: false, removal: false });
    // Links mit target="_blank" (Video-Fenster „Im Browser öffnen“, Schlüsselseite): unter Windows über die Hülle, nie ein zweites Fenster der App.
    // Gegenprobe im selben Zug: ohne den Zuhörer bleibt die Hülle ungefragt; auf Android (lenkt selbst hinaus) greift er nicht ein.
    const links = async (plattform, ohne) => {
      const ctx = await browser.newContext(), p = await ctx.newPage(); let fenster = 0;
      await ctx.route(/^https:/, r => r.fulfill({ body: 'fremd' }));
      if (ohne) await p.route(/native-files\.js/, async r => { const a = await r.fetch(), t = await a.text(), x = "getPlatform?.() === 'windows') {"; assert.ok(t.includes(x), 'Anker der Gegenprobe'); await r.fulfill({ response: a, body: t.replace(x, "getPlatform?.() === 'nie') {") }); });
      await p.addInitScript(plattform => {
        window.__auf = []; const api = {}; for (const n of ['begin', 'append', 'finish', 'save', 'abort', 'share', 'print', 'openLink']) api[n] = async d => { if (n === 'openLink') __auf.push(d.url); return { opened: true }; };
        window.Capacitor = { isNativePlatform: () => true, getPlatform: () => plattform, Plugins: { WorkflowFiles: api } };
      }, plattform);
      await p.goto('http://127.0.0.1:' + server.address().port + '/'); await p.waitForFunction(() => window.__wfpdf && window.WFPNativeFiles && window.FPVideoHandbuch);
      ctx.on('page', () => fenster++);
      const klick = (href, mehr = '') => p.evaluate(([href, mehr]) => { const a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.innerHTML = '<b>x</b>'; document.body.append(a); if (mehr === 'selbst') a.onclick = e => e.preventDefault(); if (mehr.startsWith('feld')) a.onclick = e => { e.stopPropagation(); if (mehr === 'feld-zu') e.preventDefault(); }; a.firstChild.click(); a.remove(); }, [href, mehr]);
      await klick('https://lausiklauskn-png.github.io/Family-Projekt.de-Video/abspielen.html?id=workflow-pdf-pro-erklaervideo'); await klick('mailto:post@beispiel.test'); await klick('https://beispiel.test/selbst', 'selbst'); await klick('https://beispiel.test/feld', 'feld'); await klick('https://beispiel.test/feld-zu', 'feld-zu');
      // mittlere Maustaste, echte Maus, Link ohne target: einmal nach außen, nie zwei Fenster
      await p.evaluate(() => { const a = document.createElement('a'); a.id = 'mitte'; a.href = 'https://beispiel.test/mitte'; a.textContent = 'Link'; a.style.cssText = 'position:fixed;left:300px;top:300px;z-index:99999;background:#fff;padding:9px'; document.body.append(a); }); await p.click('#mitte', { button: 'middle' });
      await p.waitForTimeout(400); const auf = await p.evaluate(() => __auf); await ctx.close(); return { auf, fenster };
    };
    const ziel = ['https://lausiklauskn-png.github.io/Family-Projekt.de-Video/abspielen.html?id=workflow-pdf-pro-erklaervideo', 'mailto:post@beispiel.test', 'https://beispiel.test/feld', 'https://beispiel.test/mitte'];
    assert.deepEqual(await links('windows'), { auf: ziel, fenster: 0 }, 'Windows: Links gehen an den Browser, kein zweites Fenster');
    const gegen = await links('windows', true); assert.deepEqual(gegen.auf, []); assert.ok(gegen.fenster > 0, 'ohne den Zuhörer entsteht ein zweites Fenster');
    assert.deepEqual((await links('android')).auf, [], 'Android bleibt, wie es war');
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
});
