// Handy-Tasten (||| ○ <), Wischleiste und Aussparung (Klaus' Handy, 1.0.31, 22.12.2026: die Unterleiste „Ausfüllen“ lag auf den Tasten).
// A: Bündel ohne viewport-fit=cover; B: Capacitor entscheidet genau daran (Quelle im Paket); C: gestelltes Android – verlangt die Seite cover, ist sie
// randlos und bekommt die Ränder als env() (so war es auf Klaus' Handy), sonst ist sie um die Ränder kleiner. Dann darf kein Bedienknopf im Rand liegen.
// WWW=… anderes Bündel, TEIL=ABC, FOTOS=1 → docs/vorschau/1.0.32/.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { umgebung, dokumenteEinlesen, WWW, inDerSeite } from './bibliothek-umgebung.mjs';
import { root } from './prepare-web.mjs';
after(() => setTimeout(() => process.exit(), 1500).unref());   // erst nach ALLEN Teilen: in C allein brach es D wortlos ab
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b), FOTOS = process.env.FOTOS === '1';
const viewport = html => (/<meta name="viewport" content="([^"]*)"/.exec(html) || [])[1] || '';

if (teil('A')) test('A App-Seiten verlangen kein viewport-fit=cover (sonst liegt die App unter den Handy-Tasten)', async () => {
  for (const s of ['index.html', 'impressum.html', 'sicherheit.html', 'native/pro-verbund.html']) { const v = viewport(await readFile(join(WWW, s), 'utf8')); assert.match(v, /width=device-width/, s); assert.doesNotMatch(v, /viewport-fit/, s); }
  assert.match(viewport(await readFile(join(root, 'upstream/workflow-pdf/index.html'), 'utf8')), /viewport-fit=cover/, 'Kern unverändert');
});
if (teil('B')) test('B Android: FensterRaender hält die Seite über Tasten und Tastatur, Capacitors eigener Weg ist aus (am installierten Paket geprüft)', async () => {
  const j = await readFile(join(root, 'node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/plugin/SystemBars.java'), 'utf8');
  // Capacitor setzt den Abstand am ganzen Fenster; im freien Fenster (Android 12, DeX) rutscht die Fensterleiste mit. Darum „disable“ und eigener Weg am Inhalt.
  assert.match(j, /private void initWindowInsetsListener\(\) \{\s*if \(INSETS_HANDLING_DISABLE\.equals\(insetsHandling\)\) \{\s*return;/, '„disable“ schaltet Capacitors Abstand ganz ab');
  assert.match(j, /initWindowInsetsListener\(\);\s*getBridge\(\)\.executeOnMainThread\(\(\) -> \{\s*setStyle\(style, ""\);/, 'der Stil der Leisten wird trotzdem gesetzt');
  const m = await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/workflowpdf/pro/MainActivity.java'), 'utf8'), f = await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/fenster/FensterRaender.java'), 'utf8');
  assert.match(m, /super\.onCreate\(state\);\s*de\.familyprojekt\.fenster\.FensterRaender\.anInhalt\(this\);/); assert.match(f, /inhalt\.setPadding\(a\.left, a\.top, a\.right, a\.bottom\);/); assert.doesNotMatch(f, /(fenster|v)\.setPadding/, 'nie am ganzen Fenster'); assert.match(f, /setInsets\(LEISTEN, Insets\.NONE\)/, 'genullt weitergereicht');
  const k = JSON.parse(await readFile(join(root, 'capacitor.config.json'), 'utf8')); const sb = k.plugins?.SystemBars || {};
  assert.equal(sb.insetsHandling, 'disable', 'nur ein Weg setzt den Abstand'); assert.ok(!sb.hidden, 'Leisten bleiben sichtbar');
  // Start ohne Sprung: der Startwert ist schon „ohne cover“
  assert.match(j, /hasViewportCover = "cover"\.equals\(configuredInitialViewportFitValueHint\);/); assert.equal(sb.initialViewportFitValueHint, 'auto');
  // Streifen hinter den Leisten: Grundfarbe der App, dunkle Symbole, auch bei dunklem Android (Capacitor nimmt windowBackground)
  assert.match(j, /getDecorView\(\)\.setBackgroundColor\(getThemeColor\(getContext\(\), android\.R\.attr\.windowBackground\)\)/); assert.equal(sb.style, 'LIGHT');
  // Android 15 überhört die App und färbt die Tasten nach dem Systemthema (Emulator: hell auf hell, 1,6:1): dort dunkler Streifen, beim Start und beim Umschalten
  const ts = await readFile(join(root, 'android/app/src/main/java/de/familyprojekt/fenster/TastenStreifen.java'), 'utf8');
  assert.match(m, /FensterRaender\.anInhalt\(this\);[^\n]*\n\s*de\.familyprojekt\.fenster\.TastenStreifen\.anwenden\(this\);/); assert.match(m, /super\.onConfigurationChanged\(neu\);[^\n]*\n\s*de\.familyprojekt\.fenster\.TastenStreifen\.anwenden\(this\);/);
  assert.match(ts, /return android == 35 && systemDunkel;/); assert.match(ts, /Type\.tappableElement\(\)/, 'nicht bei Wischgesten');
  const stile = await readFile(join(root, 'android/app/src/main/res/values/styles.xml'), 'utf8'), farben = await readFile(join(root, 'android/app/src/main/res/values/colors.xml'), 'utf8');
  // „--“ im Kommentar ist kein gültiges XML: der Android-Bau bräche ab, hier fiele es sonst nicht auf
  for (const x of [stile, farben]) for (const k of x.match(/<!--[\s\S]*?-->/g) || []) assert.ok(!k.slice(4, -3).includes('--'), 'ungültiger XML-Kommentar: ' + k);
  const thema = /<style name="AppTheme\.NoActionBar"[\s\S]*?<\/style>/.exec(stile)[0];
  for (const n of ['windowBackground', 'statusBarColor', 'navigationBarColor']) assert.ok(thema.includes('<item name="android:' + n + '">@color/leisten_grund</item>'), n);
  const grund = /--grund:(#[0-9a-f]{6})/i.exec(await readFile(join(root, 'upstream/workflow-pdf/assets/style.css'), 'utf8'))[1];
  assert.equal(/name="leisten_grund">(#[0-9A-Fa-f]{6})</.exec(farben)[1].toLowerCase(), grund.toLowerCase(), 'gleiche Farbe wie der Grund der App');
});

/** Gestelltes Android: Fenster b × h mit Rändern; die Seite entscheidet über ihr viewport-Meta, ob sie randlos ist. */
async function android(u, b, h, rand, vorher = null) {
  const cover = /viewport-fit=cover/.test(viewport(await readFile(join(WWW, 'index.html'), 'utf8')));
  const { page, fehler } = await u.seite({ breite: cover ? b : b - rand.left - rand.right, hoehe: cover ? h : h - rand.top - rand.bottom, vorher });
  if (cover) { const c = await page.context().newCDPSession(page); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: rand }); await page.waitForTimeout(100); }
  /** Bedienknöpfe, die (teilweise) im Randstreifen liegen und dort obenauf sind. */
  const imRand = () => page.evaluate(({ cover, rand }) => {
    const l = cover ? rand.left : 0, r = innerWidth - (cover ? rand.right : 0), u = innerHeight - (cover ? rand.bottom : 0);
    const da = e => { for (let x = e; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } return true; };
    return [...document.querySelectorAll('button, input:not([type=hidden]):not([type=file]), select, textarea, a[href]')].filter(da).filter(e => { const q = e.getBoundingClientRect(); if (q.width < 4 || q.height < 4 || q.right <= 0 || q.left >= innerWidth || q.top >= innerHeight || q.bottom <= 0) return false;
      if (q.bottom <= u + 1 && q.left >= l - 1 && q.right <= r + 1) return false;
      if (e.closest('#dokGitter, .ed-flaeche, .wpp-dok-minis, .rechtfuss')) return false;   // Inhalt rollt unter dem Rand durch; dass er sich freirollen lässt, prüft „frei“
      // angeschnitten in einer Liste, die selbst über dem Rand endet und rollt (Einstellungen, Werkzeugleiste quer): kein Knopf im Rand
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (!(/auto|scroll/.test(c.overflowY) && x.scrollHeight > x.clientHeight + 1) && !(/auto|scroll/.test(c.overflowX) && x.scrollWidth > x.clientWidth + 1)) continue; const z = x.getBoundingClientRect(); if (z.bottom <= u + 1 && z.left >= l - 1 && z.right <= r + 1) return false; }
      const x = Math.min(Math.max(q.left + q.width / 2, 0), innerWidth - 1), y = Math.min(q.bottom - 2, innerHeight - 1), o = document.elementFromPoint(x, y); return !!o && (o === e || e.contains(o) || o.contains(e)); }).map(e => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30));
  }, { cover, rand });
  /** Lässt sich das Ende (letztes Dokument, letzte Seite) ganz über den Rand rollen? */
  const frei = sel => page.evaluate(async ({ sel, cover, rand }) => { const e = [...document.querySelectorAll(sel)].pop(); for (let x = e.parentElement; x; x = x.parentElement) x.scrollTop = 1e7; scrollTo(0, 1e7); await new Promise(r => setTimeout(r, 250));
    let grenze = innerHeight - (cover ? rand.bottom : 0); if (sel.includes('.seite')) for (const l of document.querySelectorAll('#wppUnter, #wppWzLeiste.unten')) { const q = l.getBoundingClientRect(); if (q.height && q.top > innerHeight * 0.6 && q.width > q.height) grenze = Math.min(grenze, q.top); }   // nur waagerechte Leisten unten; seitliche stehen neben dem Blatt
     return Math.round(grenze - e.getBoundingClientRect().bottom); }, { sel, cover, rand });
  return { page, fehler, cover, imRand, frei };
}
const HOCH = [[280, 653], [360, 740], [344, 882], [673, 841], [412, 915], [800, 1280], [1280, 800]], QUER = [[740, 360], [915, 412]];
if (teil('C')) test('C Gestelltes Android: 0 / 24 / 48 px unten, 48 px seitlich (quer) – nirgends ein Bedienknopf im Rand', async t => {
  const u = await umgebung(t);
  const faelle = [...HOCH.flatMap(([b, h]) => [0, 24, 48].map(n => [b, h, { top: n ? 24 : 0, left: 0, right: 0, bottom: n }])), ...QUER.flatMap(([b, h]) => [[b, h, { top: 24, left: 0, right: 48, bottom: 0 }], [b, h, { top: 24, left: 48, right: 0, bottom: 0 }]])];
  const maengel = [];
  const unten = JSON.stringify({ breit: { seite: 'u', oben: 50, stufe: 'schmal' }, schmal: { seite: 'u', oben: 50, stufe: 'schmal' } });   // Werkzeugleiste unten angedockt
  faelle.push(...[[360, 740], [800, 1280], [1280, 800]].map(([b, h]) => [b, h, { top: 24, left: 0, right: 0, bottom: 48 }, { wpp_werkzeugleiste_v1: unten }]));
  for (const [b, h, rand, vorher] of faelle) {
    const wo = b + '×' + h + ' unten ' + rand.bottom + ' links ' + rand.left + ' rechts ' + rand.right + (vorher ? ' · Leiste unten' : ''), { page, fehler, imRand, frei } = await android(u, b, h, rand, vorher);
    const muss = (n, was) => { if (n < 0) maengel.push(wo + ' · ' + was + ' (' + n + ' px)'); };
    const pruefe = async ansicht => { await page.waitForTimeout(250); const m = await imRand(); if (m.length) maengel.push(wo + ' · ' + ansicht + ': ' + m.join(', ')); };
    await dokumenteEinlesen(page, Array.from({ length: b <= 600 ? 14 : 4 }, (_, i) => 'Musterbrief ' + (i + 1))); await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.hidden = true; });
    await pruefe('Bibliothek'); muss(await frei('#dokGitter > .dok'), 'letztes Dokument nicht freirollbar'); await pruefe('Bibliothek unten'); await page.evaluate(() => scrollTo(0, 0));
    await page.evaluate(() => window.__wfpdf.dlg.einstellungen()); await page.waitForSelector('.dlg.wpp-einst'); await pruefe('Einstellungen'); await page.evaluate(() => document.querySelectorAll('#modals .dlg-grund').forEach(e => e.remove()));
    await inDerSeite(page, () => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await page.waitForSelector('#seiten .seite canvas'); await page.waitForSelector('#wppWzLeiste:not([hidden])'); await pruefe('Dokument');
    for (const g of ['ausfuellen', 'markieren', 'ausgabe']) { await page.evaluate(g => document.querySelector('#wppWzLeiste [data-gruppe="' + g + '"]').click(), g); await page.waitForSelector('#wppUnter'); await pruefe('Unterleiste ' + g);
      if (g === 'ausfuellen') { if (FOTOS && b === 360 && rand.bottom === 48 && !vorher) await page.screenshot({ path: join(root, 'docs/vorschau/1.0.32/handyleiste-ausfuellen-360.png') }); muss(await frei('#seiten .seite'), 'letzte Zeile nicht freirollbar'); }
      await page.evaluate(g => document.querySelector('#wppWzLeiste [data-gruppe="' + g + '"]').click(), g); }
    await inDerSeite(page, () => window.WPPCopilot.auf()); await page.waitForSelector('#cp:not([hidden])'); await pruefe('Copilot'); await page.evaluate(() => document.querySelector('#cp [data-c="zu"], #cp [data-cp-zu]')?.click());
    assert.deepEqual(fehler, [], wo); await page.close();
  }
  assert.deepEqual(maengel, [], 'Bedienknöpfe im Rand:\n' + maengel.slice(0, 40).join('\n'));
});

if (teil('D')) test('D Sichere Ränder: unten angedockte Leiste weicht env() und --safe-area-inset-* aus, nie doppelt; Tastatur offen; eingebettet nicht', async t => {
  const u = await umgebung(t), unten = JSON.stringify({ breit: { seite: 'u', oben: 50, stufe: 'schmal' }, schmal: { seite: 'u', oben: 50, stufe: 'schmal' } });
  for (const [breite, hoehe, luft] of [[360, 740, 4], [1000, 800, 8]]) {
    const { page, fehler } = await u.seite({ breite, hoehe, vorher: { wpp_werkzeugleiste_v1: unten } }), c = await page.context().newCDPSession(page);
    const rand = n => c.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, left: 0, right: 0, bottom: n } });   // oben 0: der Kopf rückt eigens ein (native.css), das Editor-Maß des Kerns rechnet es nicht ab
    await dokumenteEinlesen(page, ['Musterbrief 1']); await inDerSeite(page, () => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await page.waitForSelector('#seiten .seite canvas'); await page.waitForSelector('#wppWzLeiste:not([hidden])');
    await page.click('#wppWzLeiste [data-gruppe="ausfuellen"]'); await page.waitForSelector('#wppUnter');
    /** Abstand der Leiste mit ihren Werkzeugen vom unteren Fensterrand und vom Ende des Dokumentfelds. */
    const lage = async () => { await page.evaluate(() => window.dispatchEvent(new Event('resize'))); await page.waitForTimeout(400); return page.evaluate(() => { const r = document.getElementById('wppWzLeiste').getBoundingClientRect(), w = document.getElementById('wppUnter').getBoundingClientRect(), f = document.getElementById('edFlaeche').getBoundingClientRect(), o = Math.min(r.top, w.top); return { unten: Math.round(innerHeight - Math.max(r.bottom, w.bottom)), oben: Math.round(o), dok: Math.round(o - f.bottom) }; }); };
    const gut = (l, n, was) => { was = breite + ' ' + was; assert.ok(Math.abs(l.unten - n - luft) <= 1, was + ': Abstand ' + l.unten + ' statt ' + (n + luft)); assert.ok(l.dok >= 0, was + ': das Dokument endet über der Leiste (' + l.dok + ')'); assert.ok(l.oben > 0, was); };
    await rand(0); gut(await lage(), 0, 'ohne Rand (Android-App)');
    await rand(48); gut(await lage(), 48, 'env() 48');
    await page.evaluate(() => document.documentElement.style.setProperty('--safe-area-inset-bottom', '48px')); gut(await lage(), 48, 'env() und Variable zusammen nicht doppelt');
    await rand(0); gut(await lage(), 48, 'nur die Variable (ältere WebView)');
    await rand(48); await page.evaluate(() => { document.documentElement.dataset.sicher = 'aussen'; }); gut(await lage(), 0, 'eingebettet: der Rahmen hält den Abstand');
    assert.equal(await page.evaluate(async () => { const f = document.createElement('iframe'); f.src = 'index.html'; document.body.append(f); await new Promise(r => { f.onload = r; }); const s = f.contentDocument.documentElement.dataset.sicher; f.remove(); return s; }), 'aussen', 'im Rahmen von selbst „aussen“');
    await page.evaluate(() => { delete document.documentElement.dataset.sicher; document.documentElement.style.removeProperty('--safe-area-inset-bottom'); }); await rand(0);
    // Tastatur offen: Android macht das Fenster um sie kleiner (Probe B), Rand 0 – alles bleibt darüber
    await page.setViewportSize({ width: breite, height: 460 }); gut(await lage(), 0, 'Tastatur offen');
    assert.deepEqual(fehler, []); await page.close();
  }
});
