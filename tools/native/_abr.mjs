// Nichts geht ungefragt nach draußen (HS-WPP 28.12.2026, Vorbild BookLedgerPro tests/smoke_abrufe.mjs): leeres Gerät, jeder Abruf und jede Verbindung wird mit dem
// Knopf mitgeschrieben, der davor kam, und abgebrochen. Kein Sprachmodell, kein KI-Schlüssel, kein Chefcode.
//   A  jeder sichtbare Knopf in Bibliothek, Feld, Dokument, Einstellungen (alle Abschnitte), Copilot, Scanner, Stapel; geht ein Fenster auf, auch jeder Knopf darin
//      → kein Abruf. Ausgenommen nur Knöpfe, die ein Herunterladen ankündigen; bei ihnen muss die Größe in MB danebenstehen
//   B  Mycel-Fenster und Siegel, jeder Knopf: nur Relais (wss), sonst kein Abruf
//   C  Suche nach Bedeutung an und das Modell liegt da (je Quelle): „Antwort holen“ und die Siegel-Knöpfe gleich nach dem Öffnen holen kein Modell noch einmal
//   D  dem Herunterladen zugestimmt, aber es brach ab: danach lädt „Antwort holen“ nicht von selbst weiter
// Kein echtes Relais, nicht am Gerät. TEIL=ABCD, WWW=<Ordner> anderes Bündel (gegenprobe-abrufe.mjs), ZEIGE=1 druckt die Knöpfe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { umgebung, dokumenteEinlesen } from './bibliothek-umgebung.mjs';

const TEIL = process.env.TEIL || 'ABCD', da = t => TEIL.includes(t), warte = ms => new Promise(r => setTimeout(r, ms));
const LADEN = /herunterladen|modell laden|^einschalten$|^laden|neue version/i;   // kündigen einen Abruf an
// Verlassen die App, schließen sie, öffnen Fenster des Systems oder löschen den Ausgang der Probe
const AUSLASSEN = /demo|löschen|entfernen|sperren|zurücksetzen|datei wählen|dateien? einlesen|ordner einlesen|pdf ⁄|foto aufnehmen|installieren|neu laden|youtube/i;
const KNOPF = 'button, [role=button], [role=switch], summary, input[type=checkbox], input[type=radio]';
const DATEIEN = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'], M = 'Xenova/multilingual-e5-small/', EIGEN = 'https://family-projekt.de/models/' + M, HF = 'https://huggingface.co/' + M + 'resolve/main/';
const RECHNEN = 'export const env={};export async function pipeline(){return async ts=>{const l=Array.isArray(ts)?ts:[ts],o=new Float32Array(384*l.length);l.forEach((t,i)=>{o[i*384]=1;});return {data:o,dims:[l.length,384]};};}';
const eindeutig = l => [...new Set(l)].join('\n');

test('Kein ungefragter Abruf', { timeout: 3000000 }, async t => {
  const u = await umgebung(t);
  async function geraet({ programm = false } = {}) {
    const ctx = await u.browser.newContext({ viewport: { width: 1280, height: 860 }, locale: 'de-DE', serviceWorkers: 'block', acceptDownloads: true });
    const g = { ctx, knopf: 'Start', draussen: [], relais: [], knoepfe: 0, ladeknoepfe: [], fehler: [] };
    await ctx.route(x => /^https?:$/.test(x.protocol) && x.hostname !== '127.0.0.1', r => { const a = r.request().url();
      if (programm && /xenova\/transformers/.test(a)) return r.fulfill({ contentType: 'text/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body: RECHNEN });
      if (/Erklärvideo/.test(g.knopf) && a.startsWith('https://lausiklauskn-png.github.io/Workfloh-PDF-Page/assets/')) return r.abort();   // genau das, was der Knopf sagt: das Video abspielen
      g.draussen.push(g.knopf + ' → ' + a.slice(0, 130)); return r.abort(); });
    await ctx.routeWebSocket(/.*/, ws => { g.relais.push(g.knopf + ' → ' + ws.url()); ws.onMessage(m => { try { const d = JSON.parse(m); if (d[0] === 'REQ') ws.send(JSON.stringify(['EOSE', d[1]])); if (d[0] === 'EVENT') ws.send(JSON.stringify(['OK', d[1].id, true, ''])); } catch { /* egal */ } }); });
    ctx.on('page', p => { p.on('dialog', d => d.dismiss().catch(() => {})); if (g.page && p !== g.page) setTimeout(() => p.close().catch(() => {}), 500); });
    const s = await u.seite({ kontext: ctx }); g.page = s.page; g.fehler = s.fehler; g.spur = []; const T0 = Date.now(), log = x => { g.spur.push((Date.now()-T0)+' '+x+' | '+g.knopf.replace(/(Neuladen nach )+/, 'NN ')); };
      if (process.env.DROSSEL) { const c = await ctx.newCDPSession(s.page); await c.send('Emulation.setCPUThrottlingRate', { rate: +process.env.DROSSEL }); }
      { const c = await ctx.newCDPSession(s.page); await c.send('Page.enable'); await c.send('Runtime.enable'); for (const n of ['Page.frameRequestedNavigation', 'Page.frameStartedLoading', 'Inspector.targetCrashed', 'Runtime.executionContextDestroyed', 'Runtime.executionContextsCleared']) c.on(n, e => log(n + ' ' + JSON.stringify(e).slice(0, 160))); }
      await s.page.exposeFunction('__spur', log); await s.page.addInitScript(() => { const b = history.back; history.back = function () { __spur('BACK ' + location.hash + ' len ' + history.length); return b.call(history); }; const p = history.pushState; history.pushState = function (...a) { __spur('PUSH'); return p.apply(history, a); }; });
      s.page.on('request', r => { if (r.isNavigationRequest() && r.frame() === s.page.mainFrame()) log('NAV ' + r.url().slice(-40)); }); s.page.on('framenavigated', f => { if (f === s.page.mainFrame()) log('FERTIG ' + f.url().slice(-40)); });
      return g;
  }
  const liste = (p, wo) => p.evaluate(([wo, K]) => [...document.querySelectorAll(wo)].flatMap(w => [...w.querySelectorAll(K)]).map((b, i) => ({ i, sicht: b.getClientRects().length > 0 && !b.disabled && getComputedStyle(b).visibility !== 'hidden',
    text: (b.getAttribute('aria-label') || b.textContent || b.title || b.closest('label')?.textContent || b.type || '').trim().replace(/\s+/g, ' ').slice(0, 70), nah: (b.closest('section,dialog,.dlg,[role=dialog]') || b.parentElement)?.textContent?.replace(/\s+/g, ' ').slice(0, 4000) || '' })), [wo, KNOPF]);
  /** Drückt jeden sichtbaren Knopf unter `wo` einmal; `stellen` stellt davor den Ausgang her. Öffnet sich ein Fenster, werden (einmal) auch dessen Knöpfe gedrückt. */
  const FENSTER = '#modals .dlg, dialog[open]';
  async function alle(g, name, wo, stellen, { tiefe = 1, takt = 110 } = {}) {
    const p = g.page; await stellen(); const sichtbar = l => l.filter(x => x.sicht).length, erste = await liste(p, wo), n = erste.length, n0 = sichtbar(erste);
    // Ein Knopf kann den Ausgang bleibend ändern (Leiste eingeklappt, Scanner offen, Filter an): dann frisch laden, sonst blieben die übrigen Knöpfe ungeprüft
    const herstellen = async () => { await stellen().catch(() => {}); const lang = await p.evaluate(() => document.documentElement.lang).catch(() => ''); if (lang === 'de' && sichtbar(await liste(p, wo).catch(() => [])) >= n0 * .7) return; g.knopf = 'Neuladen nach ' + g.knopf; await p.evaluate(() => { for (const k of ['wpp_werkzeugleiste_v1', 'wpp_leiste_v1', 'wpp_ocr_v1', 'wpp_zusammen_v1', 'wfpdf_sprache_v1']) localStorage.removeItem(k); }).catch(() => {});
      await p.goto(u.url); await p.waitForFunction(() => window.__wfpdf && window.WPPBibliothek && window.PDFLib && window.WFPNativeVault && !window.WFPNativeVault.gate.blocked); await warte(300); await stellen(); };
    for (let i = 0; i < Math.min(n, 160); i++) {
      if (i) await herstellen(); const k = (await liste(p, wo).catch(() => []))[i]; if (!k || !k.sicht || AUSLASSEN.test(k.text)) continue;
      if (LADEN.test(k.text)) { g.ladeknoepfe.push({ wo: name + ' · ' + k.text, mb: /\d ?(MB|МБ)/.test(k.nah), text: k.nah.slice(0, 200) }); continue; }
      const druecken = async () => { g.knopf = name + ' · ' + k.text; g.knoepfe++; if (process.env.ZEIGE) console.log(g.knopf); await p.evaluate(([wo, i, K]) => { [...document.querySelectorAll(wo)].flatMap(w => [...w.querySelectorAll(K)])[i]?.click(); }, [wo, i, KNOPF]).catch(() => {}); await warte(takt); };
      const vorher = wo === FENSTER ? 0 : await p.locator(FENSTER).count(); await druecken();
      if (tiefe && !wo.startsWith('[data-wpp-es') && await p.evaluate(() => !!document.querySelector('#modals .dlg [data-wpp-es]')).catch(() => false)) continue;   // die Einstellungen prüft ein eigener Weg, jeden Abschnitt
      if (tiefe && await p.locator(FENSTER).count().catch(() => 0) > vorher) await alle(g, g.knopf, FENSTER, async () => { await herstellen(); await p.evaluate(([wo, i, K]) => { [...document.querySelectorAll(wo)].flatMap(w => [...w.querySelectorAll(K)])[i]?.click(); }, [wo, i, KNOPF]).catch(() => {}); await warte(takt); }, { tiefe: 0, takt });
    }
  }
  const zu = p => p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); document.getElementById('modals')?.replaceChildren(); window.WPPCopilot?.zu?.(); window.WPPBibliothek?.feldZu?.(); });
  const dok = async (p, n = 0) => { await p.evaluate(n => window.__wfpdf.oeffneDok(window.__wfpdf.S.docs[n].id), n); await p.waitForFunction(() => document.getElementById('sc-ed').classList.contains('on')); };
  const bib = async p => { if (!p.url().startsWith(u.url)) await p.goto(u.url); await zu(p); await p.evaluate(() => { if (document.getElementById('sc-ed').classList.contains('on')) document.getElementById('edZurueck').click(); }); await warte(60); };
  const offen = async (g, name, tun, mindestens) => { const v = g.knoepfe; await tun(); assert.ok(g.knoepfe - v >= mindestens, `${name}: nur ${g.knoepfe - v} Knöpfe gedrückt`); };

  if (da('A')) {
    const wege = {
      'Bibliothek und Feld': async (g, p) => { await offen(g, 'Bibliothek', () => alle(g, 'Bibliothek', '#wppLeiste, #sc-bib', () => bib(p)), 15);
        await offen(g, 'Feld', () => alle(g, 'Feld', '#wppFeld', async () => { await bib(p); await p.evaluate(() => WPPBibliothek.feldAuf()); await warte(60); }), 12); },
      Dokument: async (g, p) => { const auf = async () => { await zu(p); await p.evaluate(() => { const r = document.getElementById('wppSeiten'); if (r) r.remove(); }); if (!await p.evaluate(() => document.getElementById('sc-ed').classList.contains('on'))) await dok(p); };
        await offen(g, 'Dokument', () => alle(g, 'Dokument', '#wppDokKopf, #wppWzLeiste', auf), 12);
        for (const gr of ['ausfuellen', 'markieren', 'ausgabe']) await alle(g, 'Dokument ' + gr, '#wppUnter', async () => { await auf(); await p.evaluate(gr => { if (!document.getElementById('wppUnter')?.getClientRects().length) document.querySelector(`#wppWzLeiste [data-gruppe="${gr}"]`)?.click(); }, gr); await warte(60); }); },
      Einstellungen: async (g, p) => { const l = await p.evaluate(() => { window.WPPEinstellungen.zeigen('texterk'); return window.WPPEinstellungen.abschnitte(); });
        await offen(g, 'Einstellungen', async () => { for (const k of l) await alle(g, 'Einstellungen ' + k, `[data-wpp-es="${k}"]`, async () => { await zu(p); await p.evaluate(k => window.WPPEinstellungen.zeigen(k), k); await warte(140); }); }, 40);
        for (const blatt of ['Modelle auf dem Gerät', 'Erkennung testen']) await offen(g, blatt, () => alle(g, blatt, '#wppSprache', async () => { await zu(p); await p.evaluate(() => window.WPPEinstellungen.zeigen('spracherk')); await warte(140); await p.evaluate(b => [...document.querySelectorAll('#wppSprache button')].find(x => x.textContent.includes(b))?.click(), blatt); await warte(140); }), 1); },
      Copilot: async (g, p) => { for (const tafel of ['', 'schluessel', 'einst', 'sprache', 'laut', 'profil', 'wer', 'gesehen']) await alle(g, 'Copilot ' + tafel, '#cp', async () => { await zu(p); if (!await p.evaluate(() => document.getElementById('sc-ed').classList.contains('on'))) await dok(p); await p.evaluate(tafel => { const x = window.__X = { l: [], n: (window.__X?.n || 0) + 1 }, t0 = performance.now(), r = window.WPPCopilot.auf(tafel ? { tafel } : {}); r.then(() => x.l.push('fertig ' + Math.round(performance.now() - t0)), e => x.l.push('fehler ' + e)); return r; }, tafel).catch(async e => {
          console.log('BEFUND gleich', JSON.stringify(await p.evaluate(() => ({ x: window.__X, text: document.getElementById('cp')?.innerText.slice(0, 200) })))); await warte(4000);
          console.log('BEFUND 4 s', JSON.stringify(await p.evaluate(() => ({ x: window.__X, text: document.getElementById('cp')?.innerText.slice(0, 200) }))));
          console.log('BEFUND zweites Öffnen', await Promise.race([p.evaluate(() => window.WPPCopilot.auf({}).then(() => 'geht')).catch(e => 'Fehler ' + e.message.slice(0, 80)), warte(8000).then(() => 'hängt')])); throw e; });
        await warte(150); }); }
    };
    await t.test('A Bibliothek, Dokument, Einstellungen, Copilot: jeder Knopf, kein Abruf', async () => {
      const fertig = await Promise.allSettled(Object.entries(wege).filter(([n]) => !process.env.NUR || n.startsWith(process.env.NUR)).map(async ([name, weg]) => { const g = await geraet(), p = g.page; await dokumenteEinlesen(p, ['Mietvertrag Musterweg', 'Stromrechnung', 'Kontoauszug']); const v = g.knoepfe; await weg(g, p).catch(e => { console.log('FEHLER', e.stack.split('\n').slice(0,8).join(' / '), '\n' + g.spur.slice(-40).join('\n')); throw e; });
        console.log('SPUR\n' + g.spur.join('\n')); console.log(`${name}: ${g.knoepfe - v} Knöpfe, ${g.ladeknoepfe.length} Lade-Knöpfe` + (process.env.ZEIGE ? JSON.stringify(g.ladeknoepfe) : '')); assert.ok(g.knoepfe > 5, name + ': kaum Knöpfe gedrückt');
        assert.equal(eindeutig(g.draussen), '', name + ': ungefragter Abruf'); assert.equal(eindeutig(g.relais), '', name + ': ungefragte Verbindung');
        assert.deepEqual(g.ladeknoepfe.filter(x => !x.mb).map(x => x.wo), [], name + ': Lade-Knopf ohne Größe'); await g.ctx.close(); }));
      const rot = fertig.filter(x => x.status === 'rejected').map(x => x.reason.message); assert.equal(rot.length, 0, rot.join('\n---\n'));
    });
  }
  const knoten = p => p.waitForFunction(() => window.WFP_KNOTEN_BEREIT && window.SbkimRendezvousUI, null, { timeout: 30000 });
  const mycel = async p => { await zu(p); await p.evaluate(() => { const x = document.getElementById('sbkim-rdv-panel'); if (!x || !x.getClientRects().length) window.SbkimRendezvousUI.show(); }); await warte(80); };
  const siegel = async p => { await p.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); const m = window.SbkimSiegel._meta; if (!m.modalOpen) (document.getElementById(m.badgeId) || document.querySelector(m.badgeSelector || m.defaultSelector)).click(); }); await warte(80); };
  const fuellen = p => p.evaluate(() => { for (const x of document.querySelectorAll('#sbkim-rdv-panel input, #sbkim-rdv-panel textarea, #sbkim-siegel-modal textarea, dialog[open] textarea')) if (/^(text|search|textarea)$/.test(x.type) && !x.value) { x.value = 'Mietvertrag'; x.dispatchEvent(new Event('input', { bubbles: true })); } });
  async function netzFenster(g, name) { const p = g.page, v = g.knoepfe; await alle(g, name + ' Mycel', '#sbkim-rdv-panel', async () => { await mycel(p); await fuellen(p); }, { takt: 160 }); const m = g.knoepfe - v; await alle(g, name + ' Siegel', '#sbkim-siegel-modal', async () => { await siegel(p); await fuellen(p); }, { takt: 160 }); return [m, g.knoepfe - v - m]; }
  if (da('B')) await t.test('B Mycel-Fenster und Siegel: höchstens das Relais', async () => {
    const g = await geraet(); await knoten(g.page); const n = await netzFenster(g, 'leer'); console.log('Mycel/Siegel', n.join('/')); assert.ok(n[0] >= 12 && n[1] >= 5, 'Knöpfe: ' + n);
    assert.equal(eindeutig(g.draussen), ''); assert.ok(g.relais.every(x => /→ wss:\/\//.test(x))); await g.ctx.close();
  });
  const antwortHolen = async p => { await mycel(p); await p.evaluate(() => { document.getElementById('sbkim-rdv-q').value = 'Miete ' + Date.now(); [...document.querySelectorAll('#sbkim-rdv-panel button')].find(b => /Antwort holen/.test(b.textContent)).click(); }); await warte(1500); };
  if (da('C')) await t.test('C Modell liegt da: „Antwort holen“ und Siegel gleich nach dem Öffnen holen es nicht noch einmal', async () => {
    await Promise.all([['eigener Server', EIGEN], ['Hugging Face', HF]].map(async ([name, wo]) => { const g = await geraet({ programm: true }), p = g.page;
      await p.evaluate(async ([wo, D]) => { const c = await caches.open('transformers-cache'); for (const d of D) await c.put(wo + d, new Response('{}')); __wfpdf.EINST.bedeutung = true; __wfpdf.einstSpeichern(); }, [wo, DATEIEN]); await p.reload(); await p.waitForFunction(() => window.__wfpdf && window.WPPBibliothek); await knoten(p);
      await p.waitForFunction(() => window.SbkimEmbedding); g.knopf = name + ' · Antwort holen'; await antwortHolen(p); const n = await netzFenster(g, name);
      assert.ok(n[0] >= 12 && n[1] >= 5); assert.equal(eindeutig(g.draussen), '', name); await g.ctx.close(); }));
  });
  if (da('D')) await t.test('D Herunterladen abgebrochen: danach lädt nichts von selbst weiter', async () => {
    const g = await geraet({ programm: true }), p = g.page; await dokumenteEinlesen(p, ['Mietvertrag']); await knoten(p); g.knopf = 'Zustimmung';
    await p.evaluate(() => { void window.__wfpdf.bedeutung.bedeutungStarten().catch?.(() => {}); }); await p.waitForFunction(() => __wfpdf.bedeutung.BED.zustand === 'fehler' || __wfpdf.bedeutung.BED.zustand === 'bereit', null, { timeout: 60000 });
    const zustand = await p.evaluate(() => __wfpdf.bedeutung.BED.zustand); g.draussen.length = 0; g.knopf = 'Antwort holen'; await antwortHolen(p); await netzFenster(g, 'nach Abbruch'); assert.equal(eindeutig(g.draussen), '', 'Zustand ' + zustand); await g.ctx.close();
  });
});
