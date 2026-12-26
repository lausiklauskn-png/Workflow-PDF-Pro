// Probe: Spracherkennung auf dem Gerät (Whisper) und gemeinsame Ablage (Nachtsitzung 01.12.2026).
// Pin des Sprachkerns und des Android-Plugins, Android-Paket (Plugin, Erlaubnisse, androidx.webkit, Weiterreichen im MainActivity),
// Bündel, und im Browser: Kasten in den Einstellungen, Testfeld (Google über WFSprechen), Wahl der Erkennung für das Mikrofon der App
// (Google → bisherige Erkennung, „Auf dem Gerät“ → Whisper aus der Ablage), 360 px ohne Querlaufen, Kontrast. Erkennung, Plugin und
// transformers.js sind gestellt – gemessen wird der Ablauf, nicht Whisper.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { pruefen } from './sprachkern-nachziehen.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const lies = (p) => readFile(join(root, p), 'utf8');

test('Sprachkern und Android-Plugin sind byte-gleich mit ihrem Pin', () => {
  assert.deepEqual(pruefen(), []);
});

test('Android-Paket: Plugin, Erlaubnisse, androidx.webkit, Abfänger weitergereicht', async () => {
  const m = await lies('android/app/src/main/AndroidManifest.xml'), g = await lies('android/app/build.gradle');
  const a = await lies('android/app/src/main/java/de/familyprojekt/workflowpdf/pro/MainActivity.java');
  const p = await lies('android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ModellAblagePlugin.java');
  assert.match(m, /android\.permission\.RECORD_AUDIO/); assert.match(m, /android\.permission\.MODIFY_AUDIO_SETTINGS/);
  assert.match(g, /androidx\.webkit:webkit/);
  assert.match(p, /^package de\.familyprojekt\.workflowpdf\.pro;/); assert.doesNotMatch(p, /\{appId\}/);
  assert.match(p, /"MxAblageSchreiben"/); assert.match(p, /Cross-Origin-Embedder-Policy/); assert.match(p, /alias = "mikrofon"/);
  assert.match(a, /registerPlugin\(ModellAblagePlugin\.class\)/);
  assert.ok(a.indexOf('registerPlugin(ModellAblagePlugin.class)') < a.indexOf('super.onCreate(state)'), 'Plugin vor super.onCreate anmelden');
  assert.match(a, /final BridgeWebViewClient ablage = bridge\.getWebViewClient\(\)/);
  assert.ok(a.indexOf('bridge.getWebViewClient()') < a.indexOf('bridge.setWebViewClient('), 'den Abfänger des Plugins vor dem Ersetzen holen');
  assert.match(a, /ablage\.shouldInterceptRequest\(view, request\)/);
  assert.match(a, /setServiceWorkerClient[\s\S]*ModellAblagePlugin\.PFAD[\s\S]*getLocalServer\(\)\.shouldInterceptRequest/);
  assert.match(a, /shouldOverrideUrlLoading/);   /* die Link-Regel bleibt */
  /* „Sprache beim Sprechen“: Android 12+ meldet fehlendes Sprachpaket (12/13) als eigenen Fehler, die Sprache geht als EXTRA_LANGUAGE */
  const sp = await lies('android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java');
  assert.match(sp, /case 12:case 13:return "language-unavailable";/); assert.match(sp, /EXTRA_LANGUAGE,call\.getString\("language"/);
});

test('Bündel: Kern unter Ordner mit Prüfsumme, Importe umgeschrieben, Modul vor app.js', async () => {
  const { prepareWeb } = await import('./prepare-web.mjs');
  await prepareWeb();
  const html = await readFile(join(root, 'www/index.html'), 'utf8');
  const mod = html.indexOf('<script type="module" src="native/native-sprache.mjs?v='), app = html.search(/<script defer src="assets\/app\.js/);
  assert.ok(mod > 0 && mod < app);
  assert.ok(html.indexOf('native/native-speech.js') < mod, 'nach native-speech.js, damit die Android-Erkennung schon steht');
  const s = await readFile(join(root, 'www/native/native-sprache.mjs'), 'utf8');
  const ordner = (s.match(/from '\.\/(sprachkern-[0-9a-f]{12})\//) || [])[1]; assert.ok(ordner);
  assert.doesNotMatch(s, /from '\.\/sprachkern\//);
  for (const n of ['sprache.mjs', 'spracherkennung.mjs', 'modellablage.mjs'])
    assert.equal(await readFile(join(root, 'www/native', ordner, n), 'utf8'), await lies('native/sprachkern/' + n));
  const csp = JSON.parse(await lies('windows/src-tauri/tauri.conf.json')).app.security.csp['script-src'];
  assert.match(csp, /@huggingface\/transformers@4\.3\.2\//, 'Windows darf Whisper laden');
});

/* ---------- Browser ---------- */
const TYP = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json' };
function server() {
  return new Promise((gut) => {
    const s = createServer(async (q, r) => {
      const pfad = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      if (pfad === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><html lang="de"><head></head><body></body></html>'); return; }
      try { const d = join(root, 'www', pfad); await stat(d); r.writeHead(200, { 'content-type': TYP[extname(d)] || 'application/octet-stream' }); r.end(await readFile(d)); }
      catch { r.writeHead(404); r.end(); }
    });
    s.listen(0, '127.0.0.1', () => gut(s));
  });
}
const FAKE_TRANSFORMERS = `export const env={backends:{onnx:{wasm:{}}}};
export async function pipeline(){const f=async()=>({text:'Hallo Welt aus Whisper'});f.dispose=async()=>{};return f;}`;

async function seite(browser, url, { android = false, weg = 'google', breite = 1000, speech = false, geraet = false, leer = false, traege = 0, bricht = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: 900 }, permissions: ['microphone'] });
  await ctx.route('https://cdn.jsdelivr.net/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: bricht ? FAKE_TRANSFORMERS.replace("async()=>({text:'Hallo Welt aus Whisper'})", "async()=>{throw new Error('Speicher reicht nicht')}") : FAKE_TRANSFORMERS }));
  const page = await ctx.newPage();
  await page.goto(url);
  const stufen = JSON.parse(JSON.stringify((await import('../../native/sprachkern/spracherkennung.mjs')).STUFEN));
  await page.evaluate(({ android, weg, stufen, speech, geraet, leer, traege }) => {
    localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify({ ...(weg ? { weg } : {}), stufe: 'klein', jeSprache: {} }));
    const f = window.fix = { google: [], plugin: [] };
    /* „Google“ = die bisherige Erkennung der App (Android: native-speech.js), hier gestellt */
    window.SpeechRecognition = class { start() { f.google.push(this.lang); setTimeout(() => { this.onspeechstart?.(); const e = [{ transcript: 'Für 4 Personen 250 Gramm Mehl', confidence: 0 }]; e.isFinal = true; this.onresult?.({ resultIndex: 0, results: [e] }); }, 50); setTimeout(() => this.onend?.(), 120); } stop() {} abort() {} };
    if (android) {
      const gross = {}; for (const s of Object.values(stufen)) for (const [d, [sha, n]] of Object.entries(s.dateien)) gross[d + '|' + s.modell] = [sha, n];
      const shaVon = (p) => { for (const s of Object.values(stufen)) for (const [d, [sha]] of Object.entries(s.dateien)) if (p.endsWith(d) && p.includes(s.modell.split('/')[1])) return sha; return ''; };
      const groesseVon = (p) => { for (const s of Object.values(stufen)) for (const [d, [, n]] of Object.entries(s.dateien)) if (p.endsWith(d) && p.includes(s.modell.split('/')[1])) return n; return 10; };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { ModellAblage: {
        stand: async () => { if (traege) await new Promise((g) => setTimeout(g, traege)); return { gewaehlt: true, ort: 'SD-Karte', binaer: true }; },
        wahl: async () => ({ ort: 'SD-Karte' }),
        /* nur die Stufe Klein liegt in der Ablage */
        info: async ({ pfad }) => { f.plugin.push(pfad); const da = pfad === 'Whisper-Sprachmodelle' || (!leer && pfad.startsWith('Whisper-Sprachmodelle/Klein'));   /* den Ordner selbst legt die App beim Wählen an */ return { da, groesse: da ? groesseVon(pfad.replace('Klein (whisper-base)', 'whisper-base')) : 0 }; },
        pruefsumme: async ({ pfad }) => ({ sha256: shaVon(pfad.replace('Klein (whisper-base)', 'whisper-base')) }),
        schreibeText: async () => {}, loeschen: async () => ({}), umbenennen: async () => ({ ok: true }),
        checkPermissions: async () => ({ mikrofon: 'granted' }), requestPermissions: async () => ({ mikrofon: 'granted' }) } } };
    }
    /* Androids Erkennung über das App-Plugin (native-speech.js): Start mit der gewählten Art, gleich ein fertiger Satz */
    if (android && speech) {
      const l = []; f.starts = [];
      window.Capacitor.Plugins.WorkflowSpeech = {
        available: () => (geraet === 'nie' ? new Promise(() => {}) : Promise.resolve({ available: true, geraet })),
        addListener: async (n, cb) => { l.push(cb); f.ruf = (ev) => { for (const c of l) c(ev); }; return { remove() {} }; },
        start: async (o) => { f.starts.push(o); setTimeout(() => { if (f.paketFehlt && o.art === 'android' && f.paketFehlt === o.language) { for (const cb of l) { cb({ id: o.id, kind: 'error', error: 'language-unavailable' }); cb({ id: o.id, kind: 'end' }); } return; } for (const cb of l) { cb({ id: o.id, kind: 'result', text: 'Satz über ' + o.art, final: true }); cb({ id: o.id, kind: 'end' }); } }, 50); return { started: true }; },
        stop: async () => ({}) };
    }
  }, { android, weg, stufen, speech, geraet, leer, traege });
  for (const p of ['native/pro-bedienung.css']) await page.addStyleTag({ url: '/' + p });
  for (const p of ['native/pro-bedienung.js', 'assets/sprechen.js', ...(speech ? ['native/native-speech.js'] : [])]) await page.addScriptTag({ url: '/' + p });
  const v = await page.evaluate(() => fetch('/index.html').then((r) => r.text()));
  const src = v.match(/native\/native-sprache\.mjs\?v=[0-9a-f]+/)[0];
  await page.addScriptTag({ type: 'module', url: '/' + src });
  await page.waitForFunction(() => window.WPPSprache);
  /* Einstellungen des Kerns, so wie sie der Kasten erwartet, dazu das Suchfeld der Bibliothek mit dem Mikrofon */
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', '<form id="bibForm"><input id="bibSuche"><button type="button" id="bibMic">🎤</button></form><div class="dialog"><div class="zeile"><button id="stSicherung">Sichern</button></div></div>');
    WFSprechen.anhaengen({ knopf: document.getElementById('bibMic'), nach: document.getElementById('bibForm'), feld: document.getElementById('bibSuche'), sprache: () => 'de-DE',
      text: (t, fertig) => { document.getElementById('bibSuche').value = t; if (fertig) window.fix.fertig = t; }, meldung: (m) => { window.fix.meldung = m; } });
  });
  await page.waitForSelector('#wppSprache .wpp-sr-zeile[data-st="klein"]', { state: 'attached' });   /* Stufen liegen im Unterblatt „Modelle auf dem Gerät“ */
  return { ctx, page };
}

/* „Fertig“ erst tippen, wenn wirklich Ton ankommt und lauter als Ruhe ist (WPPSprache.aufnahme), nicht nach fester Zeit: unter Last war das
   Mikrofon nach 600 ms noch zu (Befund WPP-B7, 22.12.2026). */
const tonDa = (page) => page.waitForFunction(() => { const a = window.WPPSprache.aufnahme(); return a.laeuft && a.gehoert; }, null, { timeout: 15000 });

test('Stopp, bevor das Mikrofon offen ist: es geht nicht auf oder sofort wieder zu, der Balken schließt, danach geht das Diktat normal', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    for (const wo of ['Mikrofon öffnet langsam', 'Erlaubnis-Abfrage dauert', 'Sprachwechsel in der Abfrage', 'Testfeld']) {
      const { ctx, page } = await seite(browser, url, { android: true, weg: 'geraet' }), fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
      await page.waitForFunction(() => /vorhanden/.test(document.querySelector('#wppSprache .wpp-sr-zeile[data-st="klein"]')?.textContent || ''));
      /* Gestellte Langsamkeit: 900 ms, bis das Mikrofon aufgeht bzw. die Erlaubnis da ist. Gezählt werden geöffnete und geschlossene Mikrofone. */
      await page.evaluate((erlaubnis) => {
        const m = navigator.mediaDevices, o = m.getUserMedia.bind(m), x = window.mik = { langsam: 900, auf: 0, zu: 0, fragen: 0, offen: () => x.auf - x.zu }, warte = () => new Promise((r) => setTimeout(r, x.langsam));
        m.getUserMedia = async (c) => { if (!erlaubnis) await warte(); const st = await o(c); x.auf++; for (const t of st.getTracks()) { const stop = t.stop.bind(t); t.stop = () => { x.zu++; stop(); }; } return st; };
        const P = window.Capacitor.Plugins.ModellAblage, e = P.checkPermissions; P.checkPermissions = async () => { x.fragen++; if (erlaubnis) await warte(); return e(); };
      }, /Abfrage/.test(wo));
      const nachher = async () => { await page.waitForTimeout(1300); assert.equal(await page.evaluate(() => window.mik.offen()), 0, wo + ': kein Mikrofon bleibt offen'); };
      if (wo === 'Testfeld') {
        await page.click('#wppSprache [data-sr="test"]'); await page.click('#wppSprache [data-sr="los"][data-weg="geraet"]'); await page.click('#wppSprache [data-sr="stopp"]');
        await page.waitForSelector('#wppSprache [data-sr="los"][data-weg="geraet"]', { timeout: 3000 }); assert.match(await page.locator('#wppSprache .wpp-sr-karte[data-weg="klein"]').innerText(), /Nur Ruhe gehört/, wo); await nachher();
      } else {
        await page.click('#bibMic'); const balken = page.locator('[data-wfs]').first();
        if (wo === 'Mikrofon öffnet langsam') { await page.waitForSelector('[data-wfs] .wpp-denkt', { timeout: 800 }); assert.match(await balken.innerText(), /Mikrofon startet/, 'sagt, dass es noch nicht hört'); assert.doesNotMatch(await balken.innerText(), /Ich h.*re zu/); }
        if (wo === 'Sprachwechsel in der Abfrage') {
          await page.click('.wpp-sr-lang'); await page.click('.wpp-sr-liste [data-sp="en"]'); await tonDa(page);
          assert.deepEqual(await page.evaluate(() => [window.mik.auf, window.mik.fragen]), [1, 2], 'nur die neue Aufnahme macht das Mikrofon auf'); await page.click('.wfs-fertig');
          await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 }); assert.equal(await page.evaluate(() => window.WPPSprache.letzte().lang), 'en-US'); await nachher();
        } else {
          await page.click('.wfs-fertig'); await page.waitForFunction(() => document.querySelector('[data-wfs]').hidden, null, { timeout: 500 });
          await nachher(); assert.equal(await page.evaluate(() => window.fix.fertig || ''), '', 'nichts Erfundenes'); assert.match(await page.evaluate(() => window.fix.meldung), /Nichts geh/);
          if (/Abfrage/.test(wo)) assert.equal(await page.evaluate(() => window.mik.auf), 0, 'nach dem Stopp nie mehr geöffnet');
        }
        /* danach ganz normal: Whisper gilt nicht als kaputt, der nächste Versuch schreibt */
        await page.evaluate(() => { window.mik.langsam = 0; window.fix.fertig = ''; }); await page.click('#bibMic'); await tonDa(page); assert.match(await balken.innerText(), /Ich h.*re zu/); await page.click('.wfs-fertig');
        await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 }); assert.equal(await page.evaluate(() => window.fix.fertig), 'Hallo Welt aus Whisper', wo); assert.equal(await page.evaluate(() => window.fix.google.length), 0); await nachher();
      }
      assert.deepEqual(fehler, [], wo); await ctx.close();
    }
  } finally { await browser.close(); s.close(); }
});

/* Drei Fälle aus Private Brain Pro (22.12.2026), an unserer Hülle nachgestellt: 1) Fehler NACH dem Öffnen, 2) Weg „Android“, 3) Browser.
   Gezählt werden geöffnete und geschlossene Mikrofone, nicht die Anzeige. */
const mikZaehlen = (page, langsam = 0) => page.evaluate((langsam) => {
  const m = navigator.mediaDevices, o = m.getUserMedia.bind(m), x = window.mik = { langsam, auf: 0, zu: 0, ton: 0, tonZu: 0 };
  m.getUserMedia = async (c) => { if (x.langsam) await new Promise((r) => setTimeout(r, x.langsam)); const st = await o(c); x.auf++; for (const t of st.getTracks()) { const stop = t.stop.bind(t); t.stop = () => { x.zu++; stop(); }; } return st; };
  const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { if (x.bricht === 'AudioContext') throw new Error('gestellt'); super(...a); x.ton++; }
    createMediaStreamSource(...a) { if (x.bricht === 'Quelle') throw new Error('gestellt'); return super.createMediaStreamSource(...a); }
    createScriptProcessor(...a) { if (x.bricht === 'ScriptProcessor') throw new Error('gestellt'); return super.createScriptProcessor(...a); }
    close() { x.tonZu++; return super.close(); } };
}, langsam);
/* Eine Stufe im Speicher des Browsers, wie nach „Herunterladen“ (nur Platzhalter; gerechnet wird damit nicht). */
async function stufeInBrowser(page) {
  const k = await import('../../native/sprachkern/spracherkennung.mjs'), st = k.STUFEN.klein;
  await page.evaluate(async ([cache, urls]) => { const c = await caches.open(cache); for (const u of urls) await c.put(u, new Response('x')); }, [k.CACHE || 'transformers-cache', Object.keys(st.dateien).map((d) => `https://huggingface.co/${st.modell}/resolve/${st.revision}/${d}`)]);
}
const mikStand = (page) => page.evaluate(() => { const x = window.mik; return { auf: x.auf, offen: x.auf - x.zu, ton: x.ton - x.tonZu }; });

test('Fehler nach dem Öffnen: das Mikrofon geht wieder zu (Diktat und Testfeld)', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    for (const bricht of ['AudioContext', 'Quelle', 'ScriptProcessor']) for (const wo of ['Diktat', 'Testfeld']) {
      const { ctx, page } = await seite(browser, url, { android: true, weg: 'geraet' });
      await page.waitForFunction(() => /vorhanden/.test(document.querySelector('#wppSprache .wpp-sr-zeile[data-st="klein"]')?.textContent || ''));
      await mikZaehlen(page); await page.evaluate((b) => { window.mik.bricht = b; }, bricht);
      if (wo === 'Diktat') { await page.click('#bibMic'); await page.waitForFunction(() => window.mik.auf === 1 && document.querySelector('[data-wfs]').hidden, null, { timeout: 5000 }); assert.match(await page.evaluate(() => window.fix.meldung), /ging es gerade nicht/); }
      else { await page.click('#wppSprache [data-sr="test"]'); await page.click('#wppSprache [data-sr="los"][data-weg="geraet"]'); await page.waitForFunction(() => window.mik.auf === 1 && /Mikrofon ging nicht/.test(document.querySelector('#wppSprache .wpp-sr-meldung')?.textContent || ''), null, { timeout: 5000 }); }
      assert.deepEqual(await mikStand(page), { auf: 1, offen: 0, ton: 0 }, `${wo}, ${bricht} bricht: Mikrofon und Tonweg zu`);
      await ctx.close();
    }
  } finally { await browser.close(); s.close(); }
});

test('Browser ohne App: „Fertig“, bevor das Mikrofon aufgeht, hält; Testfeld: Doppeltipp und Zurück lassen keins an', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    /* Browser/PWA/Windows: kein Plugin, die Stufe liegt im Speicher des Browsers */
    const { ctx, page } = await seite(browser, url, { weg: 'google' });
    await stufeInBrowser(page); await page.evaluate(async () => { await window.WPPSprache.stand(); window.WPPSprache.setzen('auto'); }); await page.click('#wppSprache [data-sr="weg"][data-weg="geraet"]');
    assert.equal(await page.evaluate(() => window.WPPSprache.nativ || !window.WPPSprache.bereit('de-DE')), false, 'Browser-Weg mit Whisper');
    await mikZaehlen(page, 900);
    await page.click('#bibMic'); await page.click('.wfs-fertig'); await page.waitForFunction(() => document.querySelector('[data-wfs]').hidden, null, { timeout: 500 });
    await page.waitForFunction(() => window.mik.auf === 1); assert.deepEqual(await mikStand(page), { auf: 1, offen: 0, ton: 0 }, 'spät geöffnet, sofort zu');
    /* Testfeld: ein schneller Doppeltipp macht EIN Mikrofon auf */
    await page.evaluate(() => { window.mik.langsam = 0; window.mik.auf = window.mik.zu = 0; }); await page.click('#wppSprache [data-sr="test"]');
    await page.evaluate(() => { const b = document.querySelector('#wppSprache [data-sr="los"][data-weg="geraet"]'); b.click(); b.click(); }); await tonDa(page);
    assert.deepEqual(await mikStand(page), { auf: 1, offen: 1, ton: 1 }, 'Doppeltipp: nur eine Aufnahme');
    /* ‹ Zurück verlässt das Testfeld: niemand sieht mehr, dass es zuhört, also hört es auf */
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]'); await page.waitForFunction(() => window.mik.zu === 1, null, { timeout: 3000 });
    assert.deepEqual(await mikStand(page), { auf: 1, offen: 0, ton: 0 }, 'nach Zurück ist das Mikrofon zu');
    await ctx.close();
  } finally { await browser.close(); s.close(); }
});

test('Weg „Android“: nach dem Stopp beginnt nichts neu, auch nicht über Google', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}) });
  try {
    const { ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: true, weg: '' }); await page.waitForFunction(() => window.WPPSprache.gewaehlt() === 'android');
    await page.evaluate(() => { const P = window.Capacitor.Plugins.WorkflowSpeech; window.fix.starts = []; window.fix.stopps = []; P.start = (o) => { window.fix.starts.push(o); return new Promise((g) => { window.fix.gestartet = g; }); }; P.stop = async (o) => { window.fix.stopps.push(o); }; });
    /* Stopp, während Android noch startet (Erlaubnis-Abfrage): geht mit derselben Kennung an die App, die den Start dann verwirft */
    await page.click('#bibMic'); await page.click('.wfs-fertig');
    assert.deepEqual(await page.evaluate(() => [window.fix.stopps.length, window.fix.stopps[0]?.id === window.fix.starts[0].id]), [1, true], 'Stopp ging hinaus');
    /* jetzt meldet Android noch „Sprachpaket fehlt“: früher begann darauf eine neue Aufnahme über Google */
    await page.evaluate(() => { const id = window.fix.starts[0].id; window.fix.ruf({ id, kind: 'error', error: 'language-unavailable' }); window.fix.ruf({ id, kind: 'end' }); });
    assert.deepEqual(await page.evaluate(() => window.fix.starts.map((x) => x.art)), ['android'], 'keine neue Aufnahme nach dem Stopp');
    assert.equal(await page.evaluate(() => document.querySelector('[data-wfs]').hidden), true, 'der Balken ist zu');
    assert.deepEqual(await page.evaluate(() => window.WPPSprache.E().paketFehlt), { de: true }, 'gemerkt: das nächste Diktat nimmt gleich Google');
    /* ohne Stopp bleibt der Ersatz über Google */
    await page.evaluate(() => { window.WPPSprache.E().paketFehlt = {}; const e = JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')); e.paketFehlt = {}; localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify(e)); window.fix.starts = []; });
    await page.click('#bibMic'); await page.evaluate(() => { const id = window.fix.starts[0].id; window.fix.ruf({ id, kind: 'error', error: 'language-unavailable' }); window.fix.ruf({ id, kind: 'end' }); });
    assert.deepEqual(await page.evaluate(() => window.fix.starts.map((x) => x.art)), ['android', 'google'], 'ohne Stopp: weiter mit Google');
    /* Testfeld „Android“ verlassen (‹): die Aufnahme bekommt ihren Stopp */
    await page.evaluate(() => { const id = window.fix.starts.at(-1).id; window.fix.ruf({ id, kind: 'end' }); window.fix.starts = []; window.fix.stopps = []; });
    await page.click('#wppSprache [data-sr="test"]'); await page.click('#wppSprache [data-sr="los"][data-weg="android"]'); await page.waitForFunction(() => window.fix.starts.length === 1);
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]'); await page.waitForFunction(() => window.fix.stopps.some((x) => x.id === window.fix.starts[0].id), null, { timeout: 3000 });
    await ctx.close();
  } finally { await browser.close(); s.close(); }
  /* Java: ein Stopp vor dem Start wird gemerkt und der Start verworfen, bevor eine Erkennung entsteht */
  const j = await lies('android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java'), ready = j.slice(j.indexOf('private void startReady('));
  assert.ok(ready.indexOf('if(cancelled.remove(id)){call.reject("aborted");return;}') > 0 && ready.indexOf('cancelled.remove(id)') < ready.indexOf('createSpeechRecognizer'), 'Stopp vor dem Start gilt');
  assert.match(j, /\}else if\(id!=null\)\{cancelled\.add\(id\);/);
});

/* Abnahme API 31 (23.12.2026): Android nennt eine Erkennung auf dem Gerät, die es nicht gibt; dann kam weder Text noch Fehler. Wirklich ausgeführt wird
   das am Emulator (NativeSpeechTest, API 31), hier nur, dass die Regeln im Java stehen. */
test('Java: „Android“ nur mit wirklich vorhandenem Dienst, Schweigen wird gemeldet, nie von selbst Google', async () => {
  const j = await lies('android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java');
  assert.match(j, /isOnDeviceRecognitionAvailable\(getContext\(\)\)&&dienstVorhanden\(\);/); assert.match(j, /long ANLAUF=3000;/);
  assert.match(j, /if\(geraet\)[^\n]*postDelayed\(\(\)->\{\s*if\(Objects\.equals\(active,id\)&&!antwortet\[0\]\)schweigt\(id\);\s*\},ANLAUF\);/);
  assert.match(j, /void schweigt\(String id\)\{geraetStumm=true;stumm\(id,"antwortet-nicht"\);finish\(id\);\}/); assert.match(j, /"error"\)\.put\("error","service-silent"\)\.put\("grund",grund\)/);
  /* nurGeraet: ohne Dienst entsteht keine Erkennung, weder vor der Frage nach dem Mikrofon noch danach */
  const start = j.slice(j.indexOf('public void start('), j.indexOf('@PermissionCallback')), ready = j.slice(j.indexOf('private void startReady('), j.indexOf('private void schweigt('));
  assert.ok(start.indexOf('&&ohneDienst(call,id))return;') > 0 && start.indexOf('ohneDienst(') < start.indexOf('requestPermissionForAlias('), 'vor der Mikrofon-Frage');
  assert.ok(ready.indexOf('if(ohneDienst(call,id))return;') > 0 && ready.indexOf('ohneDienst(') < ready.indexOf('SpeechRecognizer.create'), 'vor dem Anlegen der Erkennung');
  assert.match(j, /if\(erlaubt\(Boolean\.TRUE\.equals\(call\.getBoolean\("nurGeraet",false\)\),"android"\.equals\(call\.getString\("art","google"\)\)&&aufDemGeraet\(\)\)\)return false;/);
  assert.match(j, /put\("geraet",!geraetStumm&&aufDemGeraet\(\)\)/);
  assert.match(j, /boolean geraet=android&&aufDemGeraet\(\);/, 'der Start fragt nicht nach geraetStumm: eine ausdrückliche Wahl wird wieder versucht');
});

/* Android 12 (HS-WPP 23.12.2026): das System nennt eine Erkennung auf dem Gerät, sie liefert aber weder Text noch Fehler. */
test('„Android“ bleibt stumm: als Vorgabe einmal weiter mit Google und gemerkt, ausdrücklich gewählt nur eine Meldung', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}) });
  /* art: was „Android“ tut; Google liefert immer einen Satz. log hält die Reihenfolge fest, offen zählt offene Mikrofone. */
  const neu = async (weg, art, mehr = {}) => {
    const { ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: !mehr.ohneDienst, weg });
    await page.waitForFunction((w) => window.WPPSprache.E().weg === w, weg || (mehr.ohneDienst ? 'google' : 'android'));
    await page.evaluate(({ art, mehr }) => {
      const P = window.Capacitor.Plugins.WorkflowSpeech, f = window.fix; f.log = []; f.offen = 0; f.meist = 0; f.art = art; f.fertig = ''; f.meldung = '';
      window.__wfpdf = { dlg: { toast: (t) => f.log.push('hinweis: ' + t) } };
      const offen = new Set(), zu = (id) => { if (offen.delete(id)) f.ruf({ id, kind: 'end' }); }, spaeter = (ms, id, ev) => setTimeout(() => { if (offen.has(id)) for (const e of ev) e.kind === 'end' ? zu(id) : f.ruf({ id, ...e }); }, ms);
      P.start = async (o) => {
        if (mehr.erlaubnis && o.art === 'android') await new Promise((g) => setTimeout(g, mehr.erlaubnis));
        f.log.push('start ' + o.art); f.starts.push(o);
        /* wie ProSpeechPlugin: „nur Gerät“ ohne Dienst → sofort stumm; ohne den Schalter nähme es still den Standarddienst */
        if (mehr.ohneDienst && o.art === 'android') { setTimeout(() => { for (const e of o.nurGeraet ? [{ kind: 'error', error: 'service-silent' }, { kind: 'end' }] : [{ kind: 'result', text: 'heimlich Standarddienst', final: true }, { kind: 'end' }]) f.ruf({ id: o.id, ...e }); }, 20); return { started: true }; } offen.add(o.id); f.meist = Math.max(f.meist, offen.size);
        if (o.art === 'google') spaeter(50, o.id, [{ kind: 'start' }, { kind: 'result', text: 'Satz über Google', final: true }, { kind: 'end' }]);
        else if (f.art === 'stumm') spaeter(3000, o.id, [{ kind: 'error', error: 'service-silent' }, { kind: 'end' }]);   /* so meldet es ProSpeechPlugin */
        else if (f.art === 'sofortZu') spaeter(50, o.id, [{ kind: 'start' }, { kind: 'end' }]);
        else if (f.art === 'nichts gehört') spaeter(50, o.id, [{ kind: 'start' }, { kind: 'error', error: 'no-speech' }, { kind: 'end' }]);
        else if (f.art === 'App verlassen') spaeter(50, o.id, [{ kind: 'start' }, { kind: 'error', error: 'aborted' }, { kind: 'end' }]);
        else if (f.art === 'Paket fehlt') spaeter(50, o.id, [{ kind: 'error', error: 'language-unavailable' }, { kind: 'end' }]);
        else if (f.art === 'langsam') { spaeter(1500, o.id, [{ kind: 'start' }]); spaeter(mehr.erlaubnis ? 2500 : 5500, o.id, [{ kind: 'result', text: 'Satz über Android', final: true }, { kind: 'end' }]); }
        return { started: true };
      };
      P.stop = async (o) => { f.log.push(o.abort ? 'abbruch' : 'stopp'); if (!o.abort) { spaeter(2500, o.id, [{ kind: 'end' }]); return; } if (mehr.zuDauert) await new Promise((g) => setTimeout(g, mehr.zuDauert)); offen.delete(o.id); f.ruf({ id: o.id, kind: 'result', text: 'zu spät von Android', final: true }); f.ruf({ id: o.id, kind: 'end' }); };
    }, { art, mehr });
    return { ctx, page, log: () => page.evaluate(() => window.fix.log.map((x) => x.replace(/^(hinweis: .{0,42}).*/, '$1'))), merk: () => page.evaluate(() => { const e = JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')); return [e.weg ?? null, !!e.androidStumm]; }),
      zu: () => page.waitForFunction(() => document.querySelector('[data-wfs]').hidden, null, { timeout: 9000 }), fertig: () => page.waitForFunction(() => window.fix.fertig, null, { timeout: 12000 }) };
  };
  const JETZT = 'hinweis: Androids Spracherkennung antwortet auf diese', NUR = 'hinweis: Androids Spracherkennung auf dem Gerät fehlt oder';
  const kurz = (t) => t.slice(0, 51);
  try {
    /* 0. Der gemessene Fall: die App meldet „service-silent“ → Hinweis, Google, gemerkt; ausdrücklich gewählt: nur Hinweis */
    let x = await neu('', 'stumm'); await x.page.click('#bibMic'); await x.fertig();
    assert.deepEqual([await x.log(), await x.merk(), await x.page.evaluate(() => window.fix.meist)], [['start android', kurz(JETZT), 'start google'], [null, true], 1]); await x.ctx.close();
    x = await neu('android', 'stumm'); await x.page.click('#bibMic'); await x.page.waitForFunction(() => window.fix.log.length > 1, null, { timeout: 9000 }); await x.zu(); await x.page.waitForTimeout(400);
    assert.deepEqual([await x.log(), await x.merk(), await x.page.evaluate(() => window.fix.meldung)], [['start android', kurz(NUR)], ['android', false], '']); await x.ctx.close();
    /* 1. Zweite Sicherung: nicht einmal die App meldet etwas → nach 5 s Hinweis, alte Aufnahme zu, DANN Google; nie zwei offen; Spätes von der alten zählt nicht */
    x = await neu('', 'gar nichts', { zuDauert: 400 });
    await x.page.click('#bibMic'); await x.page.waitForTimeout(3500); assert.deepEqual(await x.log(), ['start android'], 'erst nach etwa 5 s');
    await x.fertig(); assert.equal(await x.page.evaluate(() => window.fix.fertig), 'Satz über Google');
    assert.deepEqual(await x.log(), ['start android', kurz(JETZT), 'abbruch', 'start google']); assert.equal(await x.page.evaluate(() => window.fix.meist), 1, 'nie zwei Mikrofone offen');
    assert.deepEqual(await x.merk(), [null, true], 'gemerkt, aber nicht als Wahl gespeichert'); assert.equal(await x.page.evaluate(() => window.WPPSprache.gewaehlt()), 'google');
    assert.match(await x.page.locator('#wppSprache [data-sr-stumm]').textContent(), /nicht geantwortet, darum erkennt Google/); assert.equal(await x.page.locator('#wppSprache [data-sr-einmal]').count(), 0, 'kein „Dein Gerät kann es selbst“');
    /* 1b. das nächste Diktat geht gleich über Google, ohne Wartezeit und ohne Hinweis */
    await x.zu(); await x.page.evaluate(() => { window.fix.log = []; window.fix.fertig = ''; }); await x.page.click('#bibMic'); await x.fertig(); assert.deepEqual(await x.log(), ['start google']);
    /* 1c. „Android“ ausdrücklich antippen setzt es zurück; bleibt es wieder stumm, geht nichts an Google, und die Wahl bleibt */
    await x.zu(); await x.page.click('#wppSprache [data-sr="weg"][data-weg="android"]'); assert.deepEqual(await x.merk(), ['android', false]);
    await x.page.evaluate(() => { window.fix.log = []; window.fix.fertig = ''; }); await x.page.click('#bibMic'); await x.zu();
    await x.page.waitForTimeout(700); assert.deepEqual(await x.log(), ['start android', kurz(NUR), 'abbruch'], 'ausdrücklich gewählt: nur melden');
    assert.deepEqual(await x.merk(), ['android', false], 'Wahl nicht umgestellt'); assert.deepEqual(await x.page.evaluate(() => [window.fix.fertig, window.fix.meldung]), ['', ''], 'kein Text, keine falsche Meldung „Mikrofon nicht erlaubt“');
    /* 1d. Testfeld „Android“: sagt es, nichts von Google, nichts gemerkt */
    await x.page.evaluate(() => { window.fix.log = []; }); await x.page.click('#wppSprache [data-sr="test"]'); await x.page.click('#wppSprache [data-sr="los"][data-weg="android"]');
    await x.page.waitForFunction(() => /antwortet nicht/.test(document.querySelector('#wppSprache .wpp-sr-karte[data-weg="android"]').textContent), null, { timeout: 9000 });
    assert.deepEqual(await x.log(), ['start android', 'abbruch']); assert.deepEqual(await x.merk(), ['android', false]); await x.ctx.close();

    /* 2. Vorgabe, Ende ohne Text und ohne Fehler: gleich weiter, ohne Warten */
    x = await neu('', 'sofortZu'); let t = Date.now(); await x.page.click('#bibMic'); await x.fertig(); assert.ok(Date.now() - t < 2500, 'nicht erst nach der Frist'); assert.deepEqual(await x.log(), ['start android', kurz(JETZT), 'start google']);
    assert.deepEqual(await x.merk(), [null, true]); await x.ctx.close();
    /* 2b. dasselbe bei ausdrücklicher Wahl: nur melden */
    x = await neu('android', 'sofortZu'); await x.page.click('#bibMic'); await x.zu(); await x.page.waitForTimeout(400); assert.deepEqual(await x.log(), ['start android', kurz(NUR)]); assert.deepEqual(await x.merk(), ['android', false]); await x.ctx.close();

    /* 3. „Fertig“, bevor etwas kam: nie von selbst weiter – auch nicht, wenn erst beim Schließen der alten getippt wird –, aber gemerkt */
    x = await neu('', 'stumm'); await x.page.click('#bibMic'); await x.page.waitForTimeout(800); await x.page.click('.wfs-fertig'); await x.page.waitForFunction(() => window.fix.log.length >= 3, null, { timeout: 9000 }); await x.page.waitForTimeout(600);
    assert.deepEqual(await x.log(), ['start android', 'stopp', kurz(JETZT)], 'nach „Fertig“ hört niemand mehr zu'); assert.deepEqual(await x.merk(), [null, true]); await x.ctx.close();
    x = await neu('', 'gar nichts', { zuDauert: 1200 }); await x.page.click('#bibMic'); await x.page.waitForFunction(() => window.fix.log.includes('abbruch'), null, { timeout: 9000 }); await x.page.click('.wfs-fertig'); await x.page.waitForTimeout(1800);
    assert.equal(await x.page.evaluate(() => window.fix.starts.length), 1, '„Fertig“ beim Wechsel: Google beginnt nicht'); await x.zu(); await x.ctx.close();

    /* 4. Was KEIN stummes Android ist: langsamer Text, nichts gesprochen, App verlassen, lange Erlaubnis-Abfrage */
    for (const [art, mehr, text] of [['langsam', {}, 'Satz über Android'], ['nichts gehört', {}, ''], ['App verlassen', {}, ''], ['langsam', { erlaubnis: 4500 }, 'Satz über Android']]) {
      x = await neu('', art, mehr); await x.page.click('#bibMic'); if (text) await x.fertig(); else await x.zu(); await x.page.waitForTimeout(300);
      assert.deepEqual([await x.log(), await x.merk(), await x.page.evaluate(() => window.fix.fertig)], [['start android'], [null, false], text], art); await x.ctx.close();
    }

    /* 5. Sprachpaket fehlt. Nur Vorgabe: der Hinweis steht da, BEVOR Google zuhört, danach diese Sprache gleich über Google */
    x = await neu('', 'Paket fehlt'); await x.page.click('#bibMic'); await x.fertig(); const l = await x.log(); assert.equal(l.length, 3); assert.match(l[1], /^hinweis: Für Deutsch fehlt Androids Sprachpaket/); assert.equal(l[2], 'start google');
    await x.zu(); await x.page.evaluate(() => { window.fix.log = []; window.fix.fertig = ''; }); await x.page.click('#bibMic'); await x.fertig(); assert.deepEqual(await x.log(), ['start google']); await x.ctx.close();
    /* 5b. Ausdrücklich gewählt: nur die Meldung, kein Start über Google – auch beim zweiten Diktat, und auch wenn eine frühere Fassung das Paket als fehlend gemerkt hat */
    x = await neu('android', 'Paket fehlt'); await x.page.evaluate(() => localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify({ weg: 'android', paketFehlt: { de: true } })));
    for (const mal of [1, 2]) {
      await x.page.evaluate(() => { window.fix.log = []; }); await x.page.click('#bibMic'); await x.page.waitForFunction(() => window.fix.log.length > 1); await x.zu(); await x.page.waitForTimeout(500);
      const m = await x.page.evaluate(() => window.fix.log); assert.equal(m.length, 2, mal + '. Diktat: ' + m); assert.equal(m[0], 'start android'); assert.match(m[1], /^hinweis: Für Deutsch fehlt .*darum geht nichts an Google\. Lade das Paket in den Android-Einstellungen .*„Google“ oder „Auf dem Gerät“\.$/);
    }
    assert.deepEqual(await x.page.evaluate(() => [window.fix.fertig, window.fix.meldung, window.WPPSprache.gewaehlt()]), ['', '', 'android']); assert.equal(await x.page.locator('#wppSprache [data-sr-paket]').count(), 0, 'kein „dort erkennt Google“'); await x.ctx.close();
    /* 6. Kein Dienst auf dem Gerät. Ausdrücklich „Android“: nur die Meldung, kein Text vom Standarddienst; die Wahl bleibt, ist aber ausgegraut mit Grund */
    x = await neu('android', '', { ohneDienst: true }); await x.page.click('#bibMic'); await x.page.waitForFunction(() => window.fix.log.length > 1); await x.zu(); await x.page.waitForTimeout(400);
    const m = await x.page.evaluate(() => window.fix.log); assert.equal(m.length, 2, String(m)); assert.equal(m[0], 'start android'); assert.match(m[1], /fehlt oder antwortet nicht\..*geht nichts an Google\..*„Google“ oder „Auf dem Gerät“\.$/);
    assert.deepEqual(await x.page.evaluate(() => [window.fix.fertig, window.fix.starts[0].nurGeraet]), ['', true]); assert.deepEqual(await x.merk(), ['android', false], 'Wahl nicht still geändert');
    const knopf = x.page.locator('#wppSprache [data-sr="weg"][data-weg="android"]'); assert.deepEqual([await knopf.isDisabled(), await knopf.getAttribute('aria-checked')], [true, 'true']);
    assert.match(await x.page.locator('#wppSprache [data-sr-keindienst]').textContent(), /keine eigene Spracherkennung/); await x.ctx.close();
    /* 6b. Vorgabe ohne Dienst: sofort Google, ohne Hinweis */
    x = await neu('', '', { ohneDienst: true }); await x.page.click('#bibMic'); await x.fertig(); assert.deepEqual(await x.log(), ['start google']); await x.ctx.close();
    /* 6c. Tipp, bevor available() geantwortet hat: der Schalter ist bei ausdrücklicher Wahl trotzdem gesetzt, bei der Vorgabe nie, im Testfeld „Android“ immer */
    x = await neu('android', 'nichts gehört'); await x.page.click('#bibMic'); await x.zu(); await x.page.click('#wppSprache [data-sr="weg"][data-weg="google"]'); await x.page.click('#wppSprache [data-sr="test"]'); await x.page.click('#wppSprache [data-sr="los"][data-weg="android"]'); await x.page.waitForFunction(() => window.fix.starts.length === 2);
    assert.deepEqual(await x.page.evaluate(() => window.fix.starts.map((o) => [o.art, o.nurGeraet])), [['android', true], ['android', true]]); assert.equal(await x.page.locator('#wppSprache [data-sr-keindienst]').count(), 0); await x.ctx.close();
    x = await neu('', 'nichts gehört'); await x.page.click('#bibMic'); await x.zu(); assert.deepEqual(await x.page.evaluate(() => window.fix.starts.map((o) => [o.art, o.nurGeraet])), [['android', false]]); await x.ctx.close();
    { const { ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: 'nie', weg: 'android' }); await page.evaluate(() => { window.fix.starts = []; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.starts.length === 1);
      assert.deepEqual(await page.evaluate(() => [window.fix.starts[0].art, window.fix.starts[0].nurGeraet]), ['android', true], 'available() hat noch nicht geantwortet'); await ctx.close(); }
  } finally { await browser.close(); s.close(); }
  /* Zwei Fristen: die im Java meldet zuerst, die im JavaScript ist nur die zweite Sicherung – sonst lösen beide zugleich aus */
  const frist = Number((await readFile(join(root, 'native/native-speech.js'), 'utf8')).match(/const STUMM_MS=(\d+);/)[1]), anlauf = Number((await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java'), 'utf8')).match(/long ANLAUF=(\d+);/)[1]);
  assert.ok(frist >= anlauf + 1500, `Frist im JavaScript (${frist}) deutlich länger als im Java (${anlauf})`);
  /* Java: App verlassen wird gemeldet, damit es nicht wie eine stumme Erkennung aussieht */
  assert.match(await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/ProSpeechPlugin.java'), 'utf8'), /handleOnPause\(\)\{[^}]*event\(active,"error",null,"aborted",false\);finish\(active\);/);
});

/* HS-WPP 23.12.2026: „Auf dem Gerät“ ist immer ausdrücklich gewählt, damit nichts hinausgeht – also nie von selbst Google oder Android. */
test('„Auf dem Gerät“ gewählt: ohne Modell und nach einem Fehler nur eine Meldung, Google nur auf „Diesmal Google“', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const neu = async (o) => { const x = await seite(browser, url, { android: true, weg: 'geraet', ...o }); await mikZaehlen(x.page);
    await x.page.evaluate(() => { window.fix.toast = []; window.fix.fertig = ''; window.fix.meldung = ''; window.__wfpdf = { dlg: { toast: (t, a) => window.fix.toast.push({ t, a: a?.text || '', tun: a?.tun }) } }; }); return x; };
  const da = (page) => page.waitForFunction(() => /vorhanden/.test(document.querySelector('#wppSprache .wpp-sr-zeile[data-st="klein"]')?.textContent || ''));
  const toast = (page, n) => page.waitForFunction((n) => window.fix.toast.length === n, n, { timeout: 15000 }).then(() => page.evaluate(() => window.fix.toast.map((x) => [x.t, x.a])));
  const gewaehlt = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')).weg);
  const zu = (page) => page.waitForFunction(() => document.querySelector('[data-wfs]').hidden);
  try {
    /* 1. Kein Modell: kein Mikrofon, kein Google, die Wahl bleibt gespeichert, der Kasten sagt es */
    let { ctx, page } = await neu({ leer: true }); await page.waitForSelector('#wppSprache [data-sr-keinmodell]', { state: 'attached' });
    assert.equal(await gewaehlt(page), 'geraet', 'Nachsehen ohne Fund ändert die Wahl nicht');
    await page.click('#bibMic'); let t = await toast(page, 1); await zu(page); assert.match(t[0][0], /kein Modell geladen\. Es wurde nichts aufgenommen\..*Modell.*„Google“\.$/); assert.equal(t[0][1], 'Diesmal Google');
    assert.deepEqual(await page.evaluate(() => [window.fix.google.length, window.mik.auf, window.fix.fertig, window.fix.meldung]), [0, 0, '', ''], 'nichts aufgenommen, nichts an Google');
    /* „Diesmal Google“: genau diese eine Aufnahme, danach gilt wieder die Wahl */
    await page.evaluate(() => window.fix.toast[0].tun()); await page.waitForFunction(() => window.fix.fertig); assert.equal(await page.evaluate(() => window.fix.google.length), 1); assert.equal(await gewaehlt(page), 'geraet'); await zu(page);
    await page.click('#bibMic'); await toast(page, 2); await zu(page); assert.equal(await page.evaluate(() => window.fix.google.length), 1, 'nur einmal'); await ctx.close();

    /* 2. Whisper scheitert beim Rechnen: Meldung mit Ausweg, nichts an Google; das nächste Diktat versucht es wieder auf dem Gerät */
    ({ ctx, page } = await neu({ bricht: true })); await da(page);
    for (const mal of [1, 2]) {
      await page.click('#bibMic'); await tonDa(page); await page.click('.wfs-fertig'); t = await toast(page, mal); await zu(page);
      assert.match(t[mal - 1][0], /hat nicht geklappt\. Es ging nichts an Google\./); assert.equal(t[mal - 1][1], 'Diesmal Google');
      assert.deepEqual(await page.evaluate(() => [window.fix.google.length, window.mik.auf]), [0, mal], mal + '. Mal: auf dem Gerät, nicht Google');
    }
    assert.equal(await gewaehlt(page), 'geraet'); await ctx.close();

    /* 3. Tipp, bevor nachgesehen ist, welche Modelle da sind: warten, dann Whisper. Früher ging genau dieses Diktat an Google */
    ({ ctx, page } = await neu({ traege: 2500 })); assert.equal(await page.evaluate(() => window.WPPSprache.bereit('de-DE')), false, 'noch nicht nachgesehen');
    await page.click('#bibMic'); await page.waitForSelector('[data-wfs].wpp-sr-startet'); await tonDa(page); await page.click('.wfs-fertig'); await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 });
    assert.deepEqual(await page.evaluate(() => [window.fix.fertig, window.fix.google.length, window.fix.toast.length]), ['Hallo Welt aus Whisper', 0, 0]); await ctx.close();
    /* 3b. „Fertig“ beim Warten: danach geht kein Mikrofon mehr auf */
    ({ ctx, page } = await neu({ traege: 1500 })); await page.click('#bibMic'); await page.click('.wfs-fertig'); await zu(page); await da(page); await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => [window.mik.auf, window.fix.google.length, window.fix.toast.length]), [0, 0, 0]); await ctx.close();

    /* 4. Eine Sprache, die Whisper schwach erkennt (Paschtu): trotzdem auf dem Gerät, der Kasten sagt es; erst „Umschalten“ nimmt für sie Google */
    ({ ctx, page } = await neu({})); await da(page); await page.evaluate(() => window.WPPSprache.setzen('ps')); assert.equal(await page.evaluate(() => window.WPPSprache.bereit('ps-AF')), true);
    const zeile = page.locator('#wppSprache .wpp-sr-zeile', { has: page.locator('[data-sr="sprache"]') }); assert.match(await zeile.textContent(), /auf dem Gerät · Whisper erkennt diese Sprache schwach/);
    await page.evaluate(() => document.querySelector('#wppSprache [data-sr="sprache"]').click()); assert.equal(await page.evaluate(() => window.WPPSprache.bereit('ps-AF')), false); assert.match(await zeile.textContent(), /Google/);
    await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig); assert.deepEqual(await page.evaluate(() => window.fix.google), ['ps-AF']); await zu(page);
    await page.evaluate(() => document.querySelector('#wppSprache [data-sr="sprache"]').click()); assert.equal(await page.evaluate(() => window.WPPSprache.bereit('ps-AF')), true, 'und wieder zurück'); await ctx.close();

    /* 5. In der Android-App mit Androids Erkennung: auch dorthin nie von selbst; „Diesmal Google“ startet ausdrücklich Google */
    ({ ctx, page } = await neu({ leer: true, speech: true, geraet: true })); await page.click('#bibMic'); await toast(page, 1); await zu(page); assert.equal(await page.evaluate(() => window.fix.starts.length), 0);
    await page.evaluate(() => window.fix.toast[0].tun()); await page.waitForFunction(() => window.fix.starts.length === 1); assert.deepEqual(await page.evaluate(() => [window.fix.starts[0].art, window.fix.starts[0].nurGeraet]), ['google', false]); await ctx.close();
  } finally { await browser.close(); s.close(); }
});

/* Eine Wahl des Mikrofons gibt es in der Hülle nicht. Wer sie einbaut oder ein Mikrofon an aufnehmenSicher vorbei öffnet, muss den Stopp
   während des Öffnens selbst lösen – darum wird diese Probe dann rot. */
test('Ein Mikrofon geht nur über aufnehmenSicher auf', async () => {
  const { readdir } = await import('node:fs/promises'), funde = [];
  for (const n of (await readdir(join(root, 'native'))).filter((x) => /\.m?js$/.test(x))) {
    const t = (await lies('native/' + n)).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of (/spracherkennung\.mjs/.test(t) ? t : t.replace(/\baufnehmen\(/g, '')).matchAll(/\baufnehmen\(|audioinput|\bmikrofone\(|getUserMedia\(\s*\{\s*audio(?!: false)/g)) funde.push(n + ': ' + m[0]);
  }
  assert.deepEqual(funde, ['native-sprache.mjs: aufnehmen(']);
  assert.match(await lies('native/native-sprache.mjs'), /function aufnehmenSicher[\s\S]{0,1800}const kern = aufnehmen\(\{/);
});

test('Browser: Kasten, Testfeld, Wahl der Erkennung, Handy-Breite', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}),
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    /* 1. Browser (PWA-ähnlich, Windows): kein „Ablage wählen“, Google ab Werk, „Auf dem Gerät“ gesperrt ohne Stufe */
    let { ctx, page } = await seite(browser, url);
    assert.equal(await page.locator('#wppSprache [data-sr="ablage"]').count(), 0);
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="google"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="geraet"]').isDisabled(), true);
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="android"]').isDisabled(), true, '„Android“ nur in der Android-App');
    assert.match(await page.locator('#wppSprache .wpp-sr-zeile[data-st="mittel"]').textContent(), /empfohlen/);
    /* Modelle klein: eine Zeile mit Stand, die Stufen im Unterblatt */
    assert.match(await page.locator('#wppSprache .wpp-sr-modellzeile').innerText(), /Modelle auf dem Gerät.*keins geladen/s);
    assert.equal(await page.locator('#wppSprache .wpp-sr-modelle').isHidden(), true, 'Stufen anfangs im zugeklappten Unterblatt');
    await page.click('#wppSprache .wpp-sr-modellzeile [data-sr="modelle"]');
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#wppSprache .wpp-sr-modelle')).position), 'fixed');
    assert.ok(await page.locator('#wppSprache .wpp-sr-zeile[data-st="mittel"] [data-sr="laden"]').isVisible(), 'im Unterblatt: Herunterladen');
    await page.click('#wppSprache .wpp-sr-modelle .wpp-sr-blattkopf [data-sr="modelle"]'); assert.equal(await page.locator('#wppSprache .wpp-sr-modelle').isHidden(), true);
    assert.equal(await page.locator('#wppSprache .pro-info-inhalt').first().isHidden(), true, 'Erklärung hinter ⓘ, anfangs zu');
    /* Mikrofon der App mit Google: die bisherige Erkennung */
    await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.google.length), 1);
    /* Testfeld: Google über den Weg des Diktats, Karte mit Trefferquote */
    await page.click('#wppSprache [data-sr="test"]');
    assert.match(await page.locator('#wppSprache .wpp-sr-satz').innerText(), /Für 4 Personen 250 Gramm Mehl/);
    await page.click('#wppSprache [data-sr="los"][data-weg="google"]');
    await page.waitForSelector('#wppSprache .wpp-sr-karte[data-weg="google"] dl');
    const kg = await page.locator('#wppSprache .wpp-sr-karte[data-weg="google"]').innerText();
    assert.match(kg, /Für 4 Personen 250 Gramm Mehl/); assert.match(kg, /\d+ %/);
    assert.equal(await page.locator('#wppSprache [data-sr="los"][data-weg="geraet"]').isDisabled(), true, 'Whisper erst mit Stufe');
    /* Testfeld als Unterblatt (Einstellungen neu): liegt über allem, Zurück schließt es */
    const blatt = await page.evaluate(() => { const r = document.querySelector('#wppSprache .wpp-sr-test').getBoundingClientRect(); return { pos: getComputedStyle(document.querySelector('#wppSprache .wpp-sr-test')).position, h: r.height }; });
    assert.equal(blatt.pos, 'fixed', 'Testfeld ist ein Unterblatt'); assert.ok(blatt.h > 200);
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]'); assert.equal(await page.locator('#wppSprache .wpp-sr-test').isHidden(), true);
    assert.match(await page.locator('#wppSprache .wpp-sr-testzeile').innerText(), /Erkennung testen/);
    /* „Sprache beim Sprechen“: Automatisch = Sprache der App; fest gewählt geht die Sprache an die Erkennung (hier Google = lang) */
    assert.deepEqual(await page.locator('#wppSprache [data-sr="sprech"]').allInnerTexts(), ['Automatisch (Deutsch)', 'Deutsch', 'English', 'Русский', 'العربية']);
    assert.equal(await page.locator('#wppSprache [data-sr="sprech"][data-sp="auto"]').getAttribute('aria-checked'), 'true');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="ru"]');
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_spracherkennung_v1'))).sprech, 'ru', 'Wahl bleibt');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.google.at(-1)), 'ru-RU', 'Google bekommt die gewählte Sprache');
    assert.deepEqual(await page.evaluate(() => window.WPPSprache.letzte()), { weg: 'google', lang: 'ru-RU' });
    await page.click('#wppSprache [data-sr="test"]');
    assert.equal(await page.locator('#wppSprache [data-sr-feld="sprache"]').inputValue(), 'ru-RU', 'Testfeld zeigt die gewählte Sprache');
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="auto"]');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.google.at(-1)), 'de-DE', 'Automatisch: Sprache der App');
    await ctx.close();

    /* 2. Android mit Ablage: Klein liegt in der Ablage, Wahl „Auf dem Gerät“ → das Mikrofon der App nimmt Whisper */
    ({ ctx, page } = await seite(browser, url, { android: true, weg: 'geraet' }));
    await page.waitForFunction(() => /vorhanden/.test(document.querySelector('#wppSprache .wpp-sr-zeile[data-st="klein"]')?.textContent || ''));
    assert.match(await page.locator('#wppSprache [data-sr-teil="ablage"]').innerText(), /Whisper-Sprachmodelle.*SD-Karte/);
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="geraet"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.evaluate(() => window.WPPSprache.bereit('de-DE')), true);
    await page.click('#bibMic');
    await tonDa(page);
    await page.click('.wfs-fertig');      /* Stopp mit dem Finger: die Aufnahme endet, Whisper rechnet */
    await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => window.fix.fertig), 'Hallo Welt aus Whisper');
    assert.equal(await page.evaluate(() => window.fix.google.length), 0, 'Google wurde nicht gefragt');
    /* Whisper bekommt die gewählte Sprache */
    await page.click('#wppSprache [data-sr="sprech"][data-sp="ar"]');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await tonDa(page); await page.click('.wfs-fertig');
    await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 });
    assert.deepEqual(await page.evaluate(() => window.WPPSprache.letzte()), { weg: 'geraet', lang: 'ar-SA' }, 'Whisper rechnet mit Arabisch');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="auto"]');
    /* Google zurück → das Mikrofon nimmt wieder die bisherige Erkennung */
    await page.click('#wppSprache [data-sr="weg"][data-weg="google"]');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.google.length), 1);
    await ctx.close();

    /* 3. Android ohne gewählte Ablage: der Satz „KI-Modelle“ steht vor der Wahl */
    ({ ctx, page } = await seite(browser, url, { android: true }));
    await page.evaluate(() => { window.Capacitor.Plugins.ModellAblage.stand = async () => ({ gewaehlt: false, ort: '' }); return window.WPPSprache.stand(); });
    await page.click('#wppSprache .wpp-sr-modellzeile [data-sr="modelle"]');   /* Ablage und Stufen stehen im Unterblatt „Modelle auf dem Gerät“ */
    assert.match(await page.locator('#wppSprache .wpp-sr-modelle').innerText(), /Lege einen Ordner „KI-Modelle“ an und wähle ihn\. Alle Apps wählen denselben\./);
    await ctx.close();

    /* 3a. Ohne Ablage: bei Mittel und Groß erst die Frage nach dem Ordner (HS-WPP 22.12.2026), bei Klein nicht; Ablage gewählt → lädt gleich dorthin */
    ({ ctx, page } = await seite(browser, url, { android: true }));
    await page.evaluate(() => { const A = window.Capacitor.Plugins.ModellAblage; let g = false; const w = A.wahl; A.wahl = async () => { g = true; return w(); }; A.stand = async () => ({ gewaehlt: g, ort: g ? 'SD-Karte' : '' }); A.info = async () => ({ da: false, groesse: 0 }); window.fix.fragen = []; window.confirm = (m) => { window.fix.fragen.push(m); return false; }; return window.WPPSprache.stand(); });
    await page.click('#wppSprache .wpp-sr-modellzeile [data-sr="modelle"]');
    await page.click('#wppSprache [data-sr="laden"][data-st="gross"]');
    assert.match(await page.locator('#wppSprache .wpp-sr-frage').innerText(), /Groß braucht 1085 MB.*„KI-Modelle“.*kann sonst der Speicher dieser App geräumt werden, auch deine Dokumente/s);
    assert.deepEqual(await page.locator('#wppSprache .wpp-sr-frage button').allInnerTexts(), ['Ablage wählen', 'In die App laden', 'Abbrechen']);
    assert.equal(await page.evaluate(() => window.fix.fragen.length), 0, 'noch nichts geladen');
    await page.click('#wppSprache [data-sr="frage-nein"]'); assert.equal(await page.locator('#wppSprache .wpp-sr-frage').count(), 0);
    await page.click('#wppSprache [data-sr="laden"][data-st="gross"]'); await page.click('#wppSprache [data-sr="frage-trotzdem"]');
    assert.match(await page.evaluate(() => window.fix.fragen.at(-1)), /in den Speicher dieser App/);
    await page.click('#wppSprache [data-sr="laden"][data-st="klein"]'); assert.equal(await page.locator('#wppSprache .wpp-sr-frage').count(), 0, 'Klein: keine Frage'); assert.equal(await page.evaluate(() => window.fix.fragen.length), 2);
    await page.click('#wppSprache [data-sr="laden"][data-st="mittel"]'); await page.click('#wppSprache [data-sr="frage-ablage"]');
    await page.waitForFunction(() => window.fix.fragen.length === 3, null, { timeout: 10000 }); assert.match(await page.evaluate(() => window.fix.fragen.at(-1)), /Mittel laden\?.*in den gewählten Ordner/s, 'nach der Ordnerwahl gleich weiter');
    await ctx.close();

    /* 3a2. Vorgabe: hat das System eine Erkennung auf dem Gerät, ist „Android“ ab Werk an; Gespeichertes bleibt; die Vorgabe selbst wird nie gespeichert */
    for (const [geraet, gespeichert, soll] of [[true, null, 'android'], [false, null, 'google'], [true, 'google', 'google'], [false, 'android', 'android']]) {
      ({ ctx, page } = await seite(browser, url, { android: true, speech: true, geraet, weg: gespeichert }));
      await page.waitForFunction((w) => document.querySelector('#wppSprache [data-sr="weg"][aria-checked="true"]')?.dataset.weg === w, soll, { timeout: 5000 });
      await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig); assert.equal(await page.evaluate(() => window.fix.starts.at(-1).art), soll, 'Mikrofon nimmt die Vorgabe');
      await page.click('#wppSprache [data-sr="sprech"][data-sp="en"]');
      assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_spracherkennung_v1'))).weg ?? null, gespeichert, 'Vorgabe nicht als Wahl gespeichert');
      if (!gespeichert) { await page.click('#wppSprache [data-sr="weg"][data-weg="google"]'); assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_spracherkennung_v1'))).weg, 'google', 'getippt = gewählt'); }
      await ctx.close();
    }

    /* 3a3. Gespeichertes „Google“ (HS-WPP 22.12.2026): nichts stellt sich um; EIN ruhiger Hinweis im Kasten, bis gewählt ist, danach nie wieder */
    const gemerkt = () => page.evaluate(() => JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')));
    for (const [geraet, gespeichert, da] of [[true, 'google', true], [false, 'google', false], [true, 'android', false], [true, null, false]]) {
      ({ ctx, page } = await seite(browser, url, { android: true, speech: true, geraet, weg: gespeichert }));
      if (da) await page.waitForSelector('#wppSprache [data-sr-einmal]', { timeout: 5000 }); else await page.waitForTimeout(500);
      assert.equal(await page.locator('#wppSprache [data-sr-einmal]').count(), da ? 1 : 0, 'Hinweis nur bei gespeichertem Google und Erkennung auf dem Gerät: ' + [geraet, gespeichert]);
      await ctx.close();
    }
    for (const [tipp, danach] of [['[data-sr=einmal][data-weg=android]', 'android'], ['[data-sr=einmal][data-weg=google]', 'google'], ['[data-sr=weg][data-weg=google]', 'google']]) {
      ({ ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: true, weg: 'google' }));
      const h = page.locator('#wppSprache [data-sr-einmal]'); await h.waitFor({ timeout: 5000 });
      assert.equal((await h.locator('p').innerText()).trim(), 'Dein Gerät kann Sprache selbst erkennen, ohne Internet.');
      assert.deepEqual(await h.locator('button').allInnerTexts(), ['Android nehmen', 'Bei Google bleiben']);
      assert.equal((await gemerkt()).weg, 'google', 'nichts von selbst umgestellt');
      await page.click('#wppSprache ' + tipp); assert.equal(await h.count(), 0, 'nach der Antwort weg'); assert.equal((await gemerkt()).weg, danach);
      assert.equal(await page.locator('#wppSprache [data-sr=weg][aria-checked=true]').getAttribute('data-weg'), danach);
      if (danach === 'android') await page.click('#wppSprache [data-sr=weg][data-weg=google]');
      await page.click('#wppSprache [data-sr=sprech][data-sp=en]'); assert.equal(await h.count(), 0, 'nie wieder'); assert.equal((await gemerkt()).gefragt, true, 'gemerkt, auch über einen Neustart');
      await ctx.close();
    }

    /* 3b. Klaus 09.12.2026: dritte Wahl „Android“ (wie in den anderen Pro-Apps) – Reihenfolge Google · Android · Auf dem Gerät;
       das Mikrofon startet Androids Erkennung mit der gewählten Art, ohne Whisper */
    ({ ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: true }));
    assert.deepEqual(await page.locator('#wppSprache [data-sr="weg"]').allInnerTexts(), ['Google', 'Android', 'Auf dem Gerät']);
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="android"]').isDisabled(), false);
    assert.match(await page.locator('#wppSprache .pro-info-inhalt').first().textContent(), /Android: die Spracherkennung des Systems/);
    await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.starts.at(-1).art), 'google');
    await page.click('#wppSprache [data-sr="weg"][data-weg="android"]');
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="android"]').getAttribute('aria-checked'), 'true');
    assert.equal(await page.locator('#wppSprache [data-sr="weg"][data-weg="google"]').getAttribute('aria-checked'), 'false');
    assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('wpp_spracherkennung_v1'))).weg, 'android', 'Wahl bleibt');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.equal(await page.evaluate(() => window.fix.starts.at(-1).art), 'android');
    assert.equal(await page.evaluate(() => window.fix.fertig), 'Satz über android');
    /* Sprache an Android (EXTRA_LANGUAGE) */
    await page.click('#wppSprache [data-sr="sprech"][data-sp="en"]');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.deepEqual(await page.evaluate(() => { const s = window.fix.starts.at(-1); return [s.language, s.art]; }), ['en-US', 'android']);
    /* Sprachpaket fehlt (Android 12+: Fehler 12/13), „Android“ nur Vorgabe: ehrlicher Hinweis, gleich mit Google weiter, danach für diese Sprache Google */
    await page.evaluate(() => { const e = JSON.parse(localStorage.getItem('wpp_spracherkennung_v1')); delete e.weg; localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify(e)); });
    await page.click('#wppSprache [data-sr="sprech"][data-sp="ru"]');
    await page.evaluate(() => { window.fix.fertig = ''; window.fix.paketFehlt = 'ru-RU'; window.fix.starts = []; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.deepEqual(await page.evaluate(() => window.fix.starts.map((s) => [s.language, s.art])), [['ru-RU', 'android'], ['ru-RU', 'google']], 'Rückfall Google');
    assert.equal(await page.evaluate(() => window.fix.fertig), 'Satz über google');
    await page.waitForSelector('#wppSprache [data-sr-paket]');
    assert.match(await page.locator('#wppSprache [data-sr-paket]').innerText(), /Sprachpaket fehlt für Russisch/);
    assert.match(await page.locator('#wppSprache .wpp-sr-meldung').innerText(), /fehlt Androids Sprachpaket/);
    await page.evaluate(() => { window.fix.fertig = ''; window.fix.starts = []; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.deepEqual(await page.evaluate(() => window.fix.starts.map((s) => s.art)), ['google'], 'gemerkt: Russisch gleich über Google');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="en"]');
    await page.evaluate(() => { window.fix.fertig = ''; window.fix.starts = []; }); await page.click('#bibMic'); await page.waitForFunction(() => window.fix.fertig);
    assert.deepEqual(await page.evaluate(() => window.fix.starts.map((s) => s.art)), ['android'], 'andere Sprachen weiter über Android');
    await ctx.close();

    /* 4. Handy 360 px: nichts läuft quer, Text gut lesbar */
    ({ ctx, page } = await seite(browser, url, { android: true, breite: 360 }));
    await page.click('#wppSprache [data-sr="test"]');
    await page.click('#wppSprache [data-sr="los"][data-weg="google"]'); await page.waitForSelector('#wppSprache .wpp-sr-karte dl');
    const quer = await page.evaluate(() => ({ seite: document.documentElement.scrollWidth, fenster: innerWidth,
      kasten: [...document.querySelectorAll('#wppSprache *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className || e.tagName) }));
    assert.ok(quer.seite <= quer.fenster, 'Seite breiter als 360 px: ' + quer.seite);
    assert.deepEqual(quer.kasten, []);
    const schwach = await page.evaluate(() => {
      const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      const grund = (e) => { for (let x = e; x; x = x.parentElement) { const b = getComputedStyle(x).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; } return 'rgb(255, 255, 255)'; };
      const aus = [];
      for (const e of document.querySelectorAll('#wppSprache small, #wppSprache .wpp-sr-hin, #wppSprache .wpp-sr-name, #wppSprache dt, #wppSprache dd, #wppSprache .pro-knopf:not([disabled])')) {
        const a = lum(getComputedStyle(e).color), b = lum(grund(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        if (k < 4.5) aus.push(e.className + ' ' + k.toFixed(2));
      }
      return aus;
    });
    assert.deepEqual(schwach, []);
    await ctx.close();
  } finally { await browser.close(); s.close(); }
});

/* Klaus 22.12.2026: Whisper/Android/Google überall zum Diktieren, Sprache unabhängig von der App; Android im Testfeld; Formularfelder und Notizen */
test('Diktat-Sprache am Mikrofon, zuletzt benutzte oben, Testfeld „Android“, Felder und Notizen', async () => {
  const s = await server(); const url = `http://127.0.0.1:${s.address().port}/`;
  const browser = await chromium.launch({ ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  try {
    let { ctx, page } = await seite(browser, url, { android: true, speech: true, geraet: true, breite: 360 });
    /* Alle 14 Sprachen des Diktats sind wählbar, in ihrer eigenen Schrift */
    const alle = await page.$$eval('#wppSprache [data-sr="sprech"], #wppSprache .wpp-sr-mehr option', (l) => l.map((x) => x.dataset.sp || x.value).filter(Boolean));
    assert.deepEqual([...new Set(alle)].sort(), ['ar', 'auto', 'de', 'en', 'es', 'fa', 'fr', 'it', 'pl', 'ps', 'pt', 'ru', 'tr', 'uk', 'zh']);
    assert.equal(await page.locator('#wppSprache .wpp-sr-mehr option[value="tr"]').textContent(), 'Türkçe');
    await page.selectOption('#wppSprache .wpp-sr-mehr', 'tr');
    assert.equal(await page.locator('#wppSprache [data-sr="sprech"][data-sp="tr"]').getAttribute('aria-checked'), 'true', 'gewählte weitere Sprache steht als Chip da');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="auto"]');

    /* Am Mikrofon selbst: Balken trägt „DE ▾“; die Wahl bricht die laufende Aufnahme ab und beginnt neu in der neuen Sprache */
    await page.evaluate(() => { const P = window.Capacitor.Plugins.WorkflowSpeech, l = []; window.fix.starts = []; window.fix.stopps = [];
      window.fix.texte = { 'de-DE': 'Falsch gehört', 'ar-SA': 'مرحبا يا كلاوس' };
      P.start = async (o) => { window.fix.starts.push(o); window.fix.offen = o; }; P.stop = async (o) => { window.fix.stopps.push(o); }; });
    const meldeZwischen = (t) => page.evaluate((t) => window.fix.melde(t), t);
    await page.evaluate(() => { window.fix.melde = (t, ende) => { const o = window.fix.offen; window.fix.ruf({ id: o.id, kind: 'result', text: t, final: !!ende }); if (ende) window.fix.ruf({ id: o.id, kind: 'end' }); }; });
    await page.click('#bibMic');
    await page.waitForFunction(() => window.fix.starts.length === 1);
    const chip = page.locator('#bibForm .wpp-sr-lang'); assert.match(await chip.innerText(), /^DE/);
    const maass = await chip.boundingBox(); assert.ok(maass.height >= 24 && maass.width >= 24 && maass.x + maass.width <= 360, 'Chip antippbar und im Bild: ' + JSON.stringify(maass));
    await meldeZwischen('Falsch gehört'); await page.waitForFunction(() => document.getElementById('bibSuche').value === 'Falsch gehört');
    await page.evaluate(() => { window.fix.fertig = ''; });
    await chip.click(); await page.waitForSelector('.wpp-sr-liste');
    assert.deepEqual((await page.$$eval('.wpp-sr-liste [data-sp]', (l) => l.map((x) => x.dataset.sp))).slice(0, 3), ['de', 'tr', 'auto'], 'zuletzt benutzte oben');
    assert.ok(await page.evaluate(() => { const b = document.querySelector('.wpp-sr-liste').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.top >= 0 && b.bottom <= innerHeight; }), 'Liste ganz im Bild');
    await page.click('.wpp-sr-liste [data-sp="ar"]');
    await page.waitForFunction(() => window.fix.starts.length === 2);
    assert.deepEqual(await page.evaluate(() => [window.fix.starts[1].language, window.fix.stopps[0].abort, window.fix.fertig]), ['ar-SA', true, ''], 'abgebrochen, neu gestartet, falsch Gehörtes nicht abgeschickt');
    assert.match(await chip.innerText(), /^AR/);
    await page.evaluate(() => window.fix.melde('مرحبا يا كلاوس', true)); await page.waitForFunction(() => window.fix.fertig);
    assert.deepEqual(await page.evaluate(() => { const f = document.getElementById('bibSuche'); return [f.value, getComputedStyle(f).direction]; }), ['مرحبا يا كلاوس', 'rtl'], 'arabisch steht von rechts nach links, nicht übersetzt');
    assert.deepEqual(await page.evaluate(() => window.WPPSprache.E().zuletzt), ['ar', 'de', 'tr']);
    await page.evaluate(() => { document.getElementById('bibSuche').value = 'Hallo'; }); assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('bibSuche')).direction), 'ltr', 'deutscher Text wieder von links');
    await page.click('#wppSprache [data-sr="sprech"][data-sp="auto"]');

    /* Testfeld: drei Knöpfe; „Android“ hört mit Androids Erkennung, auch wenn Google gewählt ist */
    assert.equal(await page.evaluate(() => window.WPPSprache.gewaehlt()), 'google');
    await page.click('#wppSprache [data-sr="test"]');
    assert.deepEqual(await page.$$eval('#wppSprache [data-sr="los"]', (l) => l.map((x) => x.dataset.weg)), ['google', 'android', 'geraet']);
    assert.match(await page.locator('#wppSprache .wpp-sr-karte[data-weg="android"]').innerText(), /noch nicht gesprochen/);
    await page.evaluate(() => { window.fix.starts = []; }); await page.click('#wppSprache [data-sr="los"][data-weg="android"]');
    await page.waitForFunction(() => window.fix.starts.length === 1); assert.equal(await page.evaluate(() => window.fix.starts[0].art), 'android');
    await page.evaluate(() => window.fix.melde('Für 4 Personen 250 Gramm Mehl', true));
    await page.waitForSelector('#wppSprache .wpp-sr-karte[data-weg="android"] dl');
    /* Empfehlung je Sprache aus der Messung; es ist nur „Klein“ geladen */
    const empf = async (sp) => { await page.selectOption('#wppSprache [data-sr-feld="sprache"]', sp); return page.locator('#wppSprache [data-sr-empfehlung]').textContent().catch(() => ''); };
    assert.match(await empf('ru-RU'), /^Für Russisch besser Whisper Mittel\. Falsche Wörter je 100: Klein 21 · Mittel 9 · Groß 4\. Gemessen mit künstlichen Stimmen/);
    assert.match(await empf('ar-SA'), /^Für Arabisch besser Whisper Groß\./); assert.match(await empf('en-US'), /^Für Englisch empfohlen: Whisper Klein\./);
    await page.selectOption('#wppSprache [data-sr-feld="sprache"]', 'tr-TR'); assert.equal(await page.locator('#wppSprache [data-sr-empfehlung]').count(), 0, 'nicht gemessen: keine Empfehlung');
    await empf('de-DE');
    /* Fehlt Androids Sprachpaket, steht das da – und nichts von Google unter dem Namen „Android“ */
    await page.evaluate(() => { window.fix.starts = []; }); await page.click('#wppSprache [data-sr="los"][data-weg="android"]'); await page.waitForFunction(() => window.fix.starts.length === 1);
    await page.evaluate(() => { const o = window.fix.offen; window.fix.ruf({ id: o.id, kind: 'error', error: 'language-unavailable' }); window.fix.ruf({ id: o.id, kind: 'end' }); });
    await page.waitForFunction(() => /fehlt Androids Sprachpaket/.test(document.querySelector('#wppSprache .wpp-sr-karte[data-weg="android"]').textContent));
    assert.equal(await page.evaluate(() => window.fix.starts.length), 1, 'kein Ersatz über Google');
    assert.deepEqual(await page.evaluate(() => window.WPPSprache.E().paketFehlt), {}, 'das Testfeld ändert die Wahl nicht');
    await page.click('#wppSprache .wpp-sr-blattkopf [data-sr="test"]');

    /* Formularfelder und Notizen: ein Mikrofon neben dem Feld, Text an der Schreibstelle, gespeichert über input/change des Feldes */
    await page.evaluate(() => { document.body.insertAdjacentHTML('afterbegin', '<section id="sc-ed"><div class="feld" data-id="f1" style="width:200px"><input id="feldText" value="Sehr geehrte , danke"></div><div class="feld" data-id="f2"><input type="date" id="feldDatum"></div></section><textarea class="pm-notiztext" id="notiz"></textarea>');
      window.fix.eingaben = []; for (const id of ['feldText', 'notiz']) for (const n of ['input', 'change']) document.getElementById(id).addEventListener(n, (e) => window.fix.eingaben.push([id, n, e.target.value])); window.scrollTo(0, 0); });
    await page.focus('#feldDatum'); await page.waitForTimeout(200); assert.equal(await page.locator('.wpp-sr-feld').isVisible().catch(() => false), false, 'Datum: kein Diktat');
    await page.evaluate(() => { const f = document.getElementById('feldText'); f.focus(); f.setSelectionRange(13, 13); });
    await page.waitForSelector('.wpp-sr-feld:not([hidden])');
    const m = await page.locator('.wpp-sr-feld > button').boundingBox(), fe = await page.locator('#feldText').boundingBox();
    assert.ok(m.width >= 24 && m.x + m.width <= 360 && Math.abs(m.y - fe.y) < 40 && (m.x >= fe.x + fe.width || m.y + m.height <= fe.y || m.y >= fe.y + fe.height), 'neben dem Feld, nicht darauf: ' + JSON.stringify([m, fe]));
    await page.evaluate(() => { window.fix.starts = []; }); await page.click('.wpp-sr-feld > button'); await page.waitForFunction(() => window.fix.starts.length === 1);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'feldText', 'das Feld behält den Fokus');
    await page.evaluate(() => window.fix.melde('Frau Muster', true));
    await page.waitForFunction(() => window.fix.eingaben.some((e) => e[1] === 'change'));
    assert.deepEqual(await page.evaluate(() => window.fix.eingaben.at(-1)), ['feldText', 'change', 'Sehr geehrte Frau Muster, danke']);
    await page.focus('#notiz'); await page.evaluate(() => { window.fix.starts = []; }); await page.click('.wpp-sr-feld > button'); await page.waitForFunction(() => window.fix.starts.length === 1);
    await page.evaluate(() => window.fix.melde('Nachfragen', true)); await page.waitForFunction(() => document.getElementById('notiz').value === 'Nachfragen');
    await page.evaluate(() => document.activeElement.blur()); await page.waitForFunction(() => document.querySelector('.wpp-sr-feld').hidden);
    await ctx.close();
  } finally { await browser.close(); s.close(); }
});
