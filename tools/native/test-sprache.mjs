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

async function seite(browser, url, { android = false, weg = 'google', breite = 1000, speech = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width: breite, height: 900 }, permissions: ['microphone'] });
  await ctx.route('https://cdn.jsdelivr.net/**', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: FAKE_TRANSFORMERS }));
  const page = await ctx.newPage();
  await page.goto(url);
  const stufen = JSON.parse(JSON.stringify((await import('../../native/sprachkern/spracherkennung.mjs')).STUFEN));
  await page.evaluate(({ android, weg, stufen, speech }) => {
    localStorage.setItem('wpp_spracherkennung_v1', JSON.stringify({ weg, stufe: 'klein', jeSprache: {} }));
    const f = window.fix = { google: [], plugin: [] };
    /* „Google“ = die bisherige Erkennung der App (Android: native-speech.js), hier gestellt */
    window.SpeechRecognition = class { start() { f.google.push(this.lang); setTimeout(() => { this.onspeechstart?.(); const e = [{ transcript: 'Für 4 Personen 250 Gramm Mehl', confidence: 0 }]; e.isFinal = true; this.onresult?.({ resultIndex: 0, results: [e] }); }, 50); setTimeout(() => this.onend?.(), 120); } stop() {} abort() {} };
    if (android) {
      const gross = {}; for (const s of Object.values(stufen)) for (const [d, [sha, n]] of Object.entries(s.dateien)) gross[d + '|' + s.modell] = [sha, n];
      const shaVon = (p) => { for (const s of Object.values(stufen)) for (const [d, [sha]] of Object.entries(s.dateien)) if (p.endsWith(d) && p.includes(s.modell.split('/')[1])) return sha; return ''; };
      const groesseVon = (p) => { for (const s of Object.values(stufen)) for (const [d, [, n]] of Object.entries(s.dateien)) if (p.endsWith(d) && p.includes(s.modell.split('/')[1])) return n; return 10; };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { ModellAblage: {
        stand: async () => ({ gewaehlt: true, ort: 'SD-Karte', binaer: true }),
        wahl: async () => ({ ort: 'SD-Karte' }),
        /* nur die Stufe Klein liegt in der Ablage */
        info: async ({ pfad }) => { f.plugin.push(pfad); const da = pfad.startsWith('Whisper-Sprachmodelle/Klein'); return { da, groesse: da ? groesseVon(pfad.replace('Klein (whisper-base)', 'whisper-base')) : 0 }; },
        pruefsumme: async ({ pfad }) => ({ sha256: shaVon(pfad.replace('Klein (whisper-base)', 'whisper-base')) }),
        schreibeText: async () => {}, loeschen: async () => ({}), umbenennen: async () => ({ ok: true }),
        checkPermissions: async () => ({ mikrofon: 'granted' }), requestPermissions: async () => ({ mikrofon: 'granted' }) } } };
    }
    /* Androids Erkennung über das App-Plugin (native-speech.js): Start mit der gewählten Art, gleich ein fertiger Satz */
    if (android && speech) {
      const l = []; f.starts = [];
      window.Capacitor.Plugins.WorkflowSpeech = {
        addListener: async (n, cb) => { l.push(cb); return { remove() {} }; },
        start: async (o) => { f.starts.push(o); setTimeout(() => { if (f.paketFehlt && o.art === 'android' && f.paketFehlt === o.language) { for (const cb of l) { cb({ id: o.id, kind: 'error', error: 'language-unavailable' }); cb({ id: o.id, kind: 'end' }); } return; } for (const cb of l) { cb({ id: o.id, kind: 'result', text: 'Satz über ' + o.art, final: true }); cb({ id: o.id, kind: 'end' }); } }, 50); return { started: true }; },
        stop: async () => ({}) };
    }
  }, { android, weg, stufen, speech });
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
    await page.waitForSelector('#wppSprache .wpp-sr-karte[data-weg="google"]');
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
    await page.waitForTimeout(600);
    await page.click('.wfs-fertig');      /* Stopp mit dem Finger: die Aufnahme endet, Whisper rechnet */
    await page.waitForFunction(() => window.fix.fertig, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => window.fix.fertig), 'Hallo Welt aus Whisper');
    assert.equal(await page.evaluate(() => window.fix.google.length), 0, 'Google wurde nicht gefragt');
    /* Whisper bekommt die gewählte Sprache */
    await page.click('#wppSprache [data-sr="sprech"][data-sp="ar"]');
    await page.evaluate(() => { window.fix.fertig = ''; }); await page.click('#bibMic'); await page.waitForTimeout(600); await page.click('.wfs-fertig');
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

    /* 3b. Klaus 09.12.2026: dritte Wahl „Android“ (wie in den anderen Pro-Apps) – Reihenfolge Google · Android · Auf dem Gerät;
       das Mikrofon startet Androids Erkennung mit der gewählten Art, ohne Whisper */
    ({ ctx, page } = await seite(browser, url, { android: true, speech: true }));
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
    /* Sprachpaket fehlt (Android 12+: Fehler 12/13): ehrlicher Hinweis, gleich mit Google weiter, danach für diese Sprache Google */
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
    await page.click('#wppSprache [data-sr="los"][data-weg="google"]'); await page.waitForSelector('#wppSprache .wpp-sr-karte');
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
