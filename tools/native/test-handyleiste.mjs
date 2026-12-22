// Handy-Tasten (||| ○ <), Wischleiste und Aussparung (Klaus' Handy, 1.0.31, 22.12.2026: die Unterleiste „Ausfüllen“ lag auf den Tasten).
// A: Bündel ohne viewport-fit=cover; B: Capacitor entscheidet genau daran (Quelle im Paket); C: gestelltes Android – verlangt die Seite cover, ist sie
// randlos und bekommt die Ränder als env() (so war es auf Klaus' Handy), sonst ist sie um die Ränder kleiner. Dann darf kein Bedienknopf im Rand liegen.
// WWW=… anderes Bündel, TEIL=ABC, FOTOS=1 → docs/vorschau/1.0.32/.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { umgebung, dokumenteEinlesen, WWW } from './bibliothek-umgebung.mjs';
import { root } from './prepare-web.mjs';
const teil = b => !process.env.TEIL || process.env.TEIL.includes(b), FOTOS = process.env.FOTOS === '1';
const viewport = html => (/<meta name="viewport" content="([^"]*)"/.exec(html) || [])[1] || '';

if (teil('A')) test('A App-Seiten verlangen kein viewport-fit=cover (sonst liegt die App unter den Handy-Tasten)', async () => {
  for (const s of ['index.html', 'impressum.html', 'sicherheit.html']) { const v = viewport(await readFile(join(WWW, s), 'utf8')); assert.match(v, /width=device-width/, s); assert.doesNotMatch(v, /viewport-fit/, s); }
  assert.match(viewport(await readFile(join(root, 'upstream/workflow-pdf/index.html'), 'utf8')), /viewport-fit=cover/, 'Kern unverändert');
});
if (teil('B')) test('B Capacitor: ohne cover hält Android die Seite selbst über Tasten und Tastatur (Annahme am installierten Paket geprüft)', async () => {
  const j = await readFile(join(root, 'node_modules/@capacitor/android/capacitor/src/main/java/com/getcapacitor/plugin/SystemBars.java'), 'utf8');
  assert.match(j, /shouldPassthroughInsets = getWebViewMajorVersion\(\) >= WEBVIEW_VERSION_WITH_SAFE_AREA_FIX && hasViewportCover;/);
  assert.match(j, /v\.setPadding\(\s*systemBarsInsets\.left,\s*systemBarsInsets\.top,\s*systemBarsInsets\.right,\s*keyboardVisible \? imeInsets\.bottom : systemBarsInsets\.bottom\s*\);/);
  const k = JSON.parse(await readFile(join(root, 'capacitor.config.json'), 'utf8')); assert.ok(!k.plugins?.SystemBars, 'keine Einstellung, die das abschaltet');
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
      for (let x = e.parentElement; x && x !== document.body; x = x.parentElement) { const c = getComputedStyle(x); if (!/auto|scroll/.test(c.overflowY) || x.scrollHeight <= x.clientHeight + 1) continue; const z = x.getBoundingClientRect(); if (z.bottom <= u + 1 && z.left >= l - 1 && z.right <= r + 1) return false; }
      const x = Math.min(Math.max(q.left + q.width / 2, 0), innerWidth - 1), y = Math.min(q.bottom - 2, innerHeight - 1), o = document.elementFromPoint(x, y); return !!o && (o === e || e.contains(o) || o.contains(e)); }).map(e => e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 30));
  }, { cover, rand });
  /** Lässt sich das Ende (letztes Dokument, letzte Seite) ganz über den Rand rollen? */
  const frei = sel => page.evaluate(async ({ sel, cover, rand }) => { const e = [...document.querySelectorAll(sel)].pop(); for (let x = e.parentElement; x; x = x.parentElement) x.scrollTop = 1e7; scrollTo(0, 1e7); await new Promise(r => setTimeout(r, 250));
    let grenze = innerHeight - (cover ? rand.bottom : 0); if (sel.includes('.seite')) for (const l of document.querySelectorAll('#wppUnter, #wppWzLeiste.unten')) { const q = l.getBoundingClientRect(); if (q.height && q.top > innerHeight * 0.6 && q.width > q.height) grenze = Math.min(grenze, q.top); }   // nur waagerechte Leisten unten; seitliche stehen neben dem Blatt
     return Math.round(grenze - e.getBoundingClientRect().bottom); }, { sel, cover, rand });
  return { page, fehler, cover, imRand, frei };
}
const HOCH = [[280, 653], [360, 740], [412, 915], [800, 1280], [1280, 800]], QUER = [[740, 360], [915, 412]];
if (teil('C')) test('C Gestelltes Android: 0 / 24 / 48 px unten, 48 px seitlich (quer) – nirgends ein Bedienknopf im Rand', async t => {
  const u = await umgebung(t); t.after(() => setTimeout(() => process.exit(), 500).unref());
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
    await page.evaluate(() => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[0].id)); await page.waitForSelector('#seiten .seite canvas'); await page.waitForSelector('#wppWzLeiste:not([hidden])'); await pruefe('Dokument');
    for (const g of ['ausfuellen', 'markieren', 'ausgabe']) { await page.evaluate(g => document.querySelector('#wppWzLeiste [data-gruppe="' + g + '"]').click(), g); await page.waitForSelector('#wppUnter'); await pruefe('Unterleiste ' + g);
      if (g === 'ausfuellen') { if (FOTOS && b === 360 && rand.bottom === 48 && !vorher) await page.screenshot({ path: join(root, 'docs/vorschau/1.0.32/handyleiste-ausfuellen-360.png') }); muss(await frei('#seiten .seite'), 'letzte Zeile nicht freirollbar'); }
      await page.evaluate(g => document.querySelector('#wppWzLeiste [data-gruppe="' + g + '"]').click(), g); }
    await page.evaluate(() => window.WPPCopilot.auf()); await page.waitForSelector('#cp:not([hidden])'); await pruefe('Copilot'); await page.evaluate(() => document.querySelector('#cp [data-c="zu"], #cp [data-cp-zu]')?.click());
    assert.deepEqual(fehler, [], wo); await page.close();
  }
  assert.deepEqual(maengel, [], 'Bedienknöpfe im Rand:\n' + maengel.slice(0, 40).join('\n'));
});
