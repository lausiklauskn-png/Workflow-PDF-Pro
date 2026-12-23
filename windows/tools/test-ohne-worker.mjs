// Wechsel von einer alten Windows-Fassung (Vorlage BookLedgerPro tests/smoke_windows_worker.mjs): ein alter Service Worker bedient die Seite noch,
// windows/bridge/ohne-worker.js meldet ihn ab und lädt einmal neu; Dokumente bleiben. Echter Browser unter https://tauri.localhost, der Rechner ist
// gestellt (eigener Server, selbst erzeugtes Zertifikat). ⚠ Das echte WebView2 prüft windows-app.yml (Phasen „wechsel…“, „folgestart“).
// GEGENPROBE=1: Sabotagen am Skript müssen rot werden.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const W = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), SKRIPT = readFileSync(join(W, 'windows/bridge/ohne-worker.js'), 'utf8');
// der Worker, wie ihn 1.0.32 hatte: ohne die Ausnahme für die Windows-Hülle; der Vorrat bleibt klein
const quelle = readFileSync(join(W, 'upstream/workflow-pdf/sw.js'), 'utf8');
const alterWorker = quelle.replace("self.location.hostname === 'tauri.localhost'", 'false').replace(/const SCHALE = \[[\s\S]*?\n\];/, "const SCHALE = ['./', './index.html'];");
assert.ok(alterWorker.includes('const TAURI = false') && alterWorker.includes("const SCHALE = ['./', './index.html']"), 'Anker im Worker des Kerns');
const HUELLE = "for (const n of ['WFPNativeFiles','WFPNativeImport','WFPNativeIncoming','WFPNativeVault','WFPNativeNavigation']) window[n] = {};";
const SEITE = '<!doctype html><html><head><meta charset="utf-8"><script>navigator.serviceWorker.register("sw.js").catch((e) => { window.__abgelehnt = e.message; });</script><script defer src="native/huelle.js"></script></head><body><input id="feld"><script>window.__fertig = true;</script></body></html>';
const U = 'https://tauri.localhost/';

async function lauf(skript) {
  const tmp = mkdtempSync(join(tmpdir(), 'wpp-ww-')); let huelleGeht = true, seiten = 0;
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=tauri.localhost', '-keyout', join(tmp, 'k'), '-out', join(tmp, 'c')], { stdio: 'ignore' });
  const server = createServer({ key: readFileSync(join(tmp, 'k')), cert: readFileSync(join(tmp, 'c')) }, (q, a) => {
    const p = new URL(q.url, 'https://x').pathname, gib = (t, b) => { a.writeHead(200, { 'content-type': t, 'cache-control': 'no-store' }); a.end(b); };
    if (p === '/' || p === '/index.html') { seiten++; return gib('text/html', SEITE); }
    if (p === '/sw.js') return gib('text/javascript', alterWorker);
    if (p === '/native/huelle.js') return huelleGeht ? gib('text/javascript', HUELLE) : q.socket.destroy();
    a.writeHead(404); a.end();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  let k = null; const start = async (mit = true) => { k = await chromium.launchPersistentContext(join(tmp, 'profil'), { ...(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {}), ignoreHTTPSErrors: true, args: ['--no-sandbox', '--ignore-certificate-errors', `--host-resolver-rules=MAP tauri.localhost:443 127.0.0.1:${server.address().port}`] }); if (mit) await k.addInitScript(skript); const p = k.pages()[0] || await k.newPage(); await p.goto(U).catch(() => {}); await p.waitForFunction(() => window.__fertig, null, { timeout: 15000 }); await p.waitForTimeout(500); return p; };
  const zustand = p => p.evaluate(async () => ({ huelle: !!window.WFPNativeVault, controller: !!navigator.serviceWorker.controller, angemeldet: (await navigator.serviceWorker.getRegistrations()).length, vorraete: (await caches.keys()).sort(), abgelehnt: window.__abgelehnt || '', mark: localStorage.getItem('mark'), geladen: sessionStorage.getItem('wpp_ohne_worker'), meldung: document.querySelector('[data-ohne-huelle]')?.textContent || '', gesperrt: document.body.inert, ueberWorker: performance.getEntriesByType('navigation')[0].workerStart > 0,
    dokument: await new Promise(r => { const o = indexedDB.open('WorkflohPDF1'); o.onsuccess = () => { try { const t = o.result.transaction('b').objectStore('b').get(1); t.onsuccess = () => { o.result.close(); r(t.result || null); }; } catch (e) { r(String(e)); } }; o.onerror = () => r('Fehler'); }) }));
  try {
    // alte Fassung: Worker angemeldet, Dokument gespeichert
    let p = await start(false); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    await p.evaluate(async () => { localStorage.setItem('mark', 'bleibt'); for (const v of ['workfloh-pdf-geteilt', 'workfloh-pdf-modell-v1', 'transformers-cache']) await (await caches.open(v)).put('/x', new Response(v)); await new Promise(r => { const o = indexedDB.open('WorkflohPDF1', 1); o.onupgradeneeded = () => o.result.createObjectStore('b'); o.onsuccess = () => { const t = o.result.transaction('b', 'readwrite'); t.objectStore('b').put('Dokument 42', 1); t.oncomplete = () => { o.result.close(); r(); }; }; });
      for (const n of await caches.keys()) if (n.startsWith('workfloh-pdf-v')) await (await caches.open(n)).delete('https://tauri.localhost/native/huelle.js'); }); await k.close();
    // alter Stand, zweiter Start: der Worker kommt nicht an die Hülle heran
    huelleGeht = false; let z = await zustand(await start(false)); assert.ok(!z.huelle && z.controller, 'Fehlerbild nachgestellt: ' + JSON.stringify(z)); await k.close();
    // neuer Stand
    huelleGeht = true; seiten = 0; p = await start(); z = await zustand(p);
    assert.ok(z.huelle && !z.controller && z.angemeldet === 0 && /keinen Service Worker/.test(z.abgelehnt) && !z.ueberWorker, 'erster Start danach ohne Worker: ' + JSON.stringify(z));
    assert.ok(z.dokument === 'Dokument 42' && z.mark === 'bleibt', 'Dokumente und Einstellungen bleiben: ' + JSON.stringify(z));
    assert.deepEqual(z.vorraete, ['transformers-cache', 'workfloh-pdf-geteilt', 'workfloh-pdf-modell-v1'], 'nur der alte Programm-Vorrat ist weg');
    const vorher = seiten; await p.waitForTimeout(1200); assert.ok(seiten === vorher && z.geladen === '1', 'keine Schleife beim Neuladen'); await k.close();
    for (let i = 1; i <= 4; i++) { p = await start(); if (i === 2) await p.evaluate(async () => { await (await caches.open('workfloh-pdf-v123')).put('/rest', new Response('rest')); }); z = await zustand(p); if (i === 3) assert.ok(!z.vorraete.some(n => n.startsWith('workfloh-pdf-v')), 'liegen gebliebener Programm-Vorrat ist beim nächsten Start weg: ' + z.vorraete);
      assert.ok(z.huelle && !z.controller && z.angemeldet === 0 && z.geladen === null && !z.meldung && !z.gesperrt, 'Folgestart ' + i + ' sofort sauber: ' + JSON.stringify(z)); await k.close(); }
    // Hülle fehlt ganz ohne Worker: nicht still weiterlaufen
    huelleGeht = false; p = await start(); await p.evaluate(() => document.getElementById('feld').focus()); await p.keyboard.type('abc'); z = await zustand(p);
    assert.ok(/nicht vollständig gestartet\. Bitte beenden und neu starten\./.test(z.meldung) && z.gesperrt && await p.evaluate(() => document.getElementById('feld').value === ''), 'ohne Hülle klare Meldung, keine Eingabe: ' + JSON.stringify(z));
    await p.evaluate(() => localStorage.setItem('wfpdf_sprache_v1', '{"lang":"ar"}')); await p.reload(); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => document.querySelector('[data-ohne-huelle]')?.dir), 'rtl', 'Meldung in der Sprache der App');
    huelleGeht = true; await p.click('[data-ohne-huelle] button'); await p.waitForTimeout(700); z = await zustand(p); assert.ok(z.huelle && !z.meldung, '„Neu laden“ hilft'); await k.close();
  } finally { await k?.close().catch(() => {}); server.close(); server.closeAllConnections(); rmSync(tmp, { recursive: true, force: true }); }
}
if (!process.env.GEGENPROBE) test('Windows ohne Service Worker: Wechsel von alt auf neu, vier Folgestarts, Meldung ohne Hülle', { timeout: 120000 }, () => lauf(SKRIPT));
else for (const [name, alt, neu, grund] of [
  ['Skript fehlt', SKRIPT, '', /erster Start danach/], ['Worker bleibt angemeldet', 'r.unregister().catch(() => false)', 'false', /erster Start danach/], ['neuer Worker darf sich anmelden', 'ServiceWorkerContainer.prototype.register =', 'window.__egal =', /erster Start danach/],
  // Der alte Worker kann seinen Vorrat nach dem ersten Räumen noch einmal anlegen: dann fällt derselbe Fehler schon einen Schritt früher auf (Lauf 51307931805).
  ['löscht auch das Sprachmodell', "name.startsWith('workfloh-pdf-v')", 'true', /nur der alte Programm-Vorrat/], ['alter Vorrat bleibt liegen', 'const alle = await sw.getRegistrations();', 'const alle = await sw.getRegistrations(); if (!alle.length) return;', /liegen gebliebener|nur der alte Programm-Vorrat ist weg/],
  ['läuft ohne Hülle still weiter', 'if (HUELLE.every((n) => window[n])) return;', 'return;', /ohne Hülle klare Meldung/]
]) test('Gegenprobe: ' + name, { timeout: 120000 }, async () => { assert.ok(SKRIPT.includes(alt), 'Anker'); await assert.rejects(lauf(alt === SKRIPT ? ' ' : SKRIPT.replace(alt, neu)), grund); });
