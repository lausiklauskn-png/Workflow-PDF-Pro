// tools/native/test-video-handbuch.mjs — Video-Handbuch (native/pro-video-handbuch.*) im echten Chromium, ohne die App: kein Netz vor dem Tipp, Kapitel und
// Größen aus der Liste, Rahmen unter COOP/COEP, Fristen, Sprachen, Schließen. Die Videoseite ist gestellt (zweiter Server = fremde Adresse).
// Byte-gleich in jeder App, die den Baustein übernimmt (Pin native/pro-video-handbuch-herkunft.json). Rückgabe: 0 grün · 1 ROT
//   node tools/native/test-video-handbuch.mjs          BAUSTEIN=<Ordner> nimmt eine andere Kopie (Gegenprobe)
import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), B = process.env.BAUSTEIN || join(root, 'native');
let gruen = 0, rot = 0; const ok = (name, gut, info) => { if (gut) gruen++; else { rot++; console.log('  ✗ ROT: ' + name + (info !== undefined ? ' → ' + JSON.stringify(info).slice(0, 500) : '')); } };
const MB = 1e6, TEILE = [2, 4, 8, 5].map(m => ({ groesse: m * MB }));
const LISTE = { videos: [
  { id: 'probe-klein', fassungVon: 'probe', stufe: '480p', groesse: 19 * MB, dauer: 190, teile: TEILE },
  { id: 'probe', groesse: 40 * MB, dauer: 190, teile: [{ groesse: 20 * MB }, { groesse: 20 * MB }], kapitel: [{ id: 'titel', t: 0, titel: 'Titel' }, { id: 'anfang', t: 5, titel: 'Anfang' }, { id: 'mitte', t: 70, titel: 'Mitte' }, { id: 'ende', t: 150, titel: 'Ende & <b>Rest</b>' }, { id: 'schluss', t: 185, titel: 'Schluss' }, { id: 'kaputt', t: 'x', titel: 'weg' }] },
], umleitungen: { 'probe-alt': 'probe' } };
const fremd = { anfragen: [], art: 'gut', seite: 'gut' };
const video = http.createServer((q, r) => { const u = new URL(q.url, 'http://x'); fremd.anfragen.push(u.pathname + u.search);
  if (fremd.art === 'haengt') return; if (fremd.art === 'kaputt') { r.writeHead(500); r.end(); return; }
  if (u.pathname.endsWith('/videos.json')) { r.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); r.end(JSON.stringify(LISTE)); return; }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(`<!doctype html><meta charset="utf-8"><body style="background:#123;color:#fff">Abspieler<script>${fremd.seite === 'stumm' ? '' : `parent.postMessage({ quelle: 'fp-video', art: '${fremd.seite === 'fehler' ? 'fehler' : 'bereit'}' }, '*');`} addEventListener('click', () => { try { top.location = 'about:blank'; } catch {} });</script>`); });
const app = http.createServer((q, r) => { const p = q.url.split('?')[0], isoliert = q.url.includes('coep'); const kopf = isoliert ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'credentialless' } : {};
  if (p === '/b.js' || p === '/b.css') { r.writeHead(200, { ...kopf, 'Content-Type': p.endsWith('js') ? 'text/javascript' : 'text/css' }); r.end(readFileSync(join(B, 'pro-video-handbuch' + (p.endsWith('js') ? '.js' : '.css')))); return; }
  r.writeHead(200, { ...kopf, 'Content-Type': 'text/html' }); r.end(`<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/b.css?coep"></head><body><header id="kopf"></header><main id="hilfe"></main><script src="/b.js?coep"></script>`); });
const an = s => new Promise(g => s.listen(0, '127.0.0.1', () => g(s.address().port))), pv = await an(video), pa = await an(app), BASIS = `http://localhost:${pv}/Videos/`;
const exe = [process.env.WFP_CHROMIUM, '/opt/pw-browsers/chromium', '/usr/bin/chromium'].find(x => x && existsSync(x));
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const seite = async ({ breite = 1000, hoehe = 700, lang = 'de', coep = true, ansicht = ['mitte'], frist = 1200, video = 'probe', vorher } = {}) => {
  const page = await browser.newPage({ viewport: { width: breite, height: hoehe } }); page.__fehler = []; page.on('pageerror', e => page.__fehler.push(String(e))); fremd.anfragen.length = 0; fremd.art = fremd.seite = 'gut'; if (vorher) await page.addInitScript(vorher);
  await page.goto(`http://127.0.0.1:${pa}/${coep ? '?coep' : ''}`);
  await page.evaluate(({ basis, lang, ansicht, frist, video }) => { document.documentElement.lang = lang; window.__a = ansicht; window.V = FPVideoHandbuch.einrichten({ video, basis, frist, ansicht: () => window.__a, coep: () => crossOriginIsolated }); document.getElementById('kopf').append(V.kamera()); }, { basis: BASIS, lang, ansicht, frist, video }); return page; };
const K = '[data-fpv-kamera]', zeilen = page => page.$$eval('.fpv-fenster .fpv-zeile', l => l.map(b => [b.dataset.fpvKapitel, b.textContent]));
try {
  { // 1 · reine Rechnung
    const page = await seite(); const l = await page.evaluate(x => FPVideoHandbuch.lesen(x, 'probe'), LISTE);
    ok('Kapitel der Reihe nach, ohne Vorspann, Abspann und Unbrauchbares', JSON.stringify(l.kapitel.map(k => k.id)) === '["anfang","mitte","ende"]', l.kapitel);
    ok('Länge bis zum nächsten Kapitel', l.kapitel[0].dauer === 65 && l.kapitel[1].dauer === 80 && l.kapitel[2].dauer === 35, l.kapitel);
    ok('die kleinste Fassung zählt für das Fenster', l.klein === 'probe-klein' && l.id === 'probe' && l.mb === 19, l);
    // 190 s, 19 MB → 10 s je MB: Teile 0–20 s, 20–60, 60–140, 140–190. „Mitte“ 70–150 s: Anfang (2) + Teil 3 (8) + Teil 4 (5)
    ok('Datenmenge: Anfang der Datei, die Teile des Kapitels, einer im Voraus', l.kapitel[1].mb === 15 && l.kapitel[0].mb === 19 && l.kapitel[2].mb === 7, l.kapitel.map(k => k.mb));
    ok('umgeleitete Kennung wird gefunden, unbekannte gibt nichts', await page.evaluate(x => FPVideoHandbuch.lesen(x, 'probe-alt')?.id === 'probe' && FPVideoHandbuch.lesen(x, 'gibtsnicht') === null && FPVideoHandbuch.lesen(null, 'probe') === null && FPVideoHandbuch.lesen({ videos: 'x' }, 'probe') === null, LISTE)); await page.close();
  }
  { // 2 · kein Netz vor dem Tipp; Kamera nur mit Kapitel
    const page = await seite(); await page.waitForTimeout(300); ok('vor dem Tipp geht nichts ins Netz', fremd.anfragen.length === 0, fremd.anfragen); ok('Kamera ist zu sehen, mindestens 24 × 24', await page.$eval(K, b => { const r = b.getBoundingClientRect(); return !b.hidden && r.width >= 24 && r.height >= 24 && !!b.querySelector('svg') && /Internet/.test(b.title) && b.getAttribute('aria-label') === b.title; }));
    await page.evaluate(() => { window.__a = []; V.zeigen(); }); ok('ohne Kapitel zur Ansicht keine Kamera', !(await page.isVisible(K))); await page.evaluate(() => { window.__a = ['mitte']; V.zeigen(); });
    await page.click(K); const r = await page.waitForSelector('iframe'); await page.waitForTimeout(300); const src = new URL(await r.getAttribute('src'));
    ok('ein Tipp: erst die Liste, dann gleich das Video am passenden Kapitel', fremd.anfragen.length >= 2 && /videos\.json$/.test(fremd.anfragen[0]) && /kapitel=mitte/.test(fremd.anfragen[1]) && !(await page.$('.fpv-fenster .fpv-zeile')), fremd.anfragen);
    ok('Hinweis auf Internet, Datenmenge und Deutsch steht im Fenster', /Internet.*19 MB.*Deutsch/.test(await page.textContent('.fpv-fuss')) && await page.isVisible('.fpv-menge'));
    ok('Rahmen: kleine Fassung, Kapitel, schmale Ansicht, und nie nur ein Abschnitt (sonst fehlen die anderen Kapitel)', src.searchParams.get('id') === 'probe-klein' && src.searchParams.get('kapitel') === 'mitte' && !src.searchParams.has('abschnitt') && src.searchParams.get('rahmen') === '1' && src.searchParams.get('start') === '1', src.href);
    ok('Rahmen ist „credentialless“, im Sandkasten, ohne Rechte über die App', await r.evaluate(e => e.hasAttribute('credentialless') && e.hasAttribute('sandbox') && !/top-navigation/.test(e.getAttribute('sandbox')) && /fullscreen/.test(e.allow) && e.referrerPolicy === 'no-referrer'));
    await page.waitForFunction(() => document.querySelector('iframe').dataset.bereit === ''); ok('der fremde Rahmen läuft unter COOP/COEP', await page.evaluate(() => crossOriginIsolated));
    const inhalt = page.frames().find(f => f !== page.mainFrame()); await inhalt.click('body'); await page.waitForTimeout(300); ok('der Rahmen kann die App nicht wegleiten', page.url().includes(String(pa)) && !!(await page.$('.fpv-fenster')));
    ok('„Im Browser öffnen“ zeigt auf die volle Fassung', await page.$eval('[data-fpv-browser]', a => a.target === '_blank' && /noopener/.test(a.rel) && /id=probe&/.test(a.href) && /kapitel=mitte/.test(a.href) && !/rahmen=/.test(a.href)));
    await page.click('[data-fpv-zu]'); ok('Schließen: Fenster weg, Fokus zurück auf der Kamera', !(await page.$('.fpv-fenster')) && await page.evaluate(k => document.activeElement === document.querySelector(k), K));
    await page.click(K); await page.waitForSelector('iframe'); await page.waitForTimeout(200); ok('die Liste wird je Sitzung nur einmal geholt', fremd.anfragen.filter(a => /videos\.json/.test(a)).length === 1, fremd.anfragen);
    await page.evaluate(() => { window.__a = ['ende']; V.zeigen(); }); ok('das Fenster bleibt vorn, wenn die Ansicht wechselt', !!(await page.$('.fpv-fenster iframe'))); await page.click(K); await page.waitForFunction(() => /kapitel=ende/.test(document.querySelector('.fpv-fenster iframe')?.src || '')); ok('Tipp in der neuen Ansicht springt zu ihrem Kapitel, ein Fenster', (await page.locator('.fpv-fenster').count()) === 1); await page.click(K); ok('zweiter Tipp auf die Kamera schließt', !(await page.$('.fpv-fenster')));
    ok('keine Skriptfehler', page.__fehler.length === 0, page.__fehler); await page.close();
  }
  { // 3 · mehrere Kapitel
    const page = await seite({ ansicht: ['gibtsnicht', 'ende', 'anfang'] }), quelle = () => page.getAttribute('.fpv-fenster iframe', 'src'); await page.click(K); await page.waitForSelector('iframe');
    ok('mehrere Kapitel: das erste der Ansicht, das es gibt', /kapitel=ende/.test(await quelle()), await quelle());
    await page.evaluate(() => { V.zu(); window.__a = ['gibtsnicht']; }); await page.click(K); await page.waitForSelector('iframe'); ok('kennt die Liste kein Kapitel der Ansicht, beginnt das Video von vorn', !/kapitel=/.test(await quelle()), await quelle()); await page.focus('[data-fpv-zu]'); await page.keyboard.press('Escape'); ok('Esc schließt', !(await page.$('.fpv-fenster')));
    await page.evaluate(() => { V.auf([]); }); await page.waitForSelector('iframe'); ok('ohne Kennung: das ganze Video von vorn', !/kapitel=|abschnitt=/.test(await quelle())); await page.close();
  }
  { // 4 · Hilfe
    const page = await seite(); await page.evaluate(() => V.liste(document.getElementById('hilfe'), () => { window.__zu = true; })); await page.waitForTimeout(200); ok('Hilfe: ohne Tipp kein Netz', fremd.anfragen.length === 0); await page.click('[data-fpv-zeigen]'); await page.waitForSelector('#hilfe .fpv-zeile');
    const z = await page.$$eval('#hilfe .fpv-zeile', l => l.map(b => b.textContent)); ok('Hilfe: alle Kapitel, am Ende das ganze Video', z.length === 4 && /Ganzes Video/.test(z[3]) && /19 MB/.test(z[3]), z);
    ok('Titel der fremden Seite wird nie als HTML eingesetzt', /<b>Rest<\/b>/.test(z[2]) && !(await page.$('.fpv-titel b')), z);
    await page.click('#hilfe .fpv-zeile >> nth=1'); ok('Hilfe: ein Kapitel beginnt dort, die anderen bleiben erreichbar', /kapitel=mitte/.test(await page.getAttribute('.fpv-fenster iframe', 'src')) && !/abschnitt=/.test(await page.getAttribute('.fpv-fenster iframe', 'src')));
    await page.click('#hilfe .fpv-zeile >> nth=3'); const src = await page.getAttribute('.fpv-fenster iframe', 'src'); ok('ganzes Video: ohne Kapitel und Abschnitt', !/kapitel=|abschnitt=/.test(src) && await page.evaluate(() => window.__zu === true), src); await page.close();
  }
  { // 5 · Störungen: nie eine Sackgasse
    for (const [art, name] of [['kaputt', 'Fehler der Seite'], ['haengt', 'Seite antwortet nicht']]) { const page = await seite({ frist: 500 }); fremd.art = art; await page.click(K); await page.waitForSelector('.fpv-meldung', { timeout: 4000 }); ok(name + ': Meldung, „Noch einmal“ und „Im Browser öffnen“', /nicht laden/.test(await page.textContent('.fpv-meldung')) && !!(await page.$('.fpv-meldung [data-fpv-browser]')));
      fremd.art = 'gut'; await page.click('.fpv-meldung .fpv-k'); await page.waitForSelector('.fpv-fenster iframe'); ok(name + ': danach geht es', true); await page.close(); }
    const page = await seite(); await page.context().setOffline(true); await page.click(K); await page.waitForSelector('.fpv-meldung'); ok('ohne Internet: gesagt', /nicht im Internet/.test(await page.textContent('.fpv-meldung')) && fremd.anfragen.length === 0); await page.context().setOffline(false); await page.close();
    for (const [art, satz] of [['stumm', /Kein|Kommt kein Bild/], ['fehler', /nicht laden/]]) { const s = await seite({ frist: 500 }); fremd.seite = art; await s.click(K); await s.waitForFunction(() => document.querySelector('.fpv-hinweis')?.textContent, null, { timeout: 4000 }); ok('Abspieler ' + art + ': Hinweis neben „Im Browser öffnen“', satz.test(await s.textContent('.fpv-hinweis')) && !(await s.isVisible('.fpv-menge')) && await s.isVisible('.fpv-fuss [data-fpv-browser]')); await s.close(); }
    const alt = await seite({ vorher: () => { delete HTMLIFrameElement.prototype.credentialless; } }); await alt.click(K); await alt.waitForSelector('.fpv-meldung'); ok('Browser ohne „credentialless“ unter COEP: kein toter Rahmen, nur der Weg in den Browser', !(await alt.$('iframe')) && await alt.isVisible('.fpv-meldung [data-fpv-browser]')); await alt.close();
    const frei = await seite({ coep: false, vorher: () => { delete HTMLIFrameElement.prototype.credentialless; } }); await frei.click(K); await frei.waitForSelector('.fpv-rahmen, .fpv-meldung'); ok('ohne COEP läuft der Rahmen auch so', !!(await frei.$('iframe'))); await frei.close();
    const falsch = await seite({ frist: 600 }); fremd.seite = 'stumm'; await falsch.click(K); await falsch.waitForSelector('iframe'); await falsch.evaluate(() => postMessage({ quelle: 'fp-video', art: 'bereit' }, '*')); await falsch.waitForTimeout(100); ok('eine Nachricht von woanders zählt nicht', await falsch.evaluate(() => document.querySelector('iframe').dataset.bereit === undefined)); await falsch.close();
    const weg = await seite(); fremd.art = 'haengt'; await weg.click(K); await weg.click('[data-fpv-zu]'); await weg.waitForTimeout(1500); ok('während des Ladens geschlossen: bleibt zu', !(await weg.$('.fpv-fenster')) && weg.__fehler.length === 0, weg.__fehler); await weg.close();
  }
  for (const [b, h] of [[320, 568], [360, 740], [740, 360], [1000, 640], [1280, 800]]) { // 6 · Platz
    const page = await seite({ breite: b, hoehe: h, ansicht: ['anfang', 'mitte', 'ende'] }); await page.click(K); await page.waitForSelector('iframe'); const lage = () => page.evaluate(() => { const r = document.querySelector('.fpv-fenster').getBoundingClientRect(); return { l: r.left, o: r.top, r: innerWidth - r.right, u: innerHeight - r.bottom, b: r.width, quer: document.documentElement.scrollWidth > innerWidth, klein: [...document.querySelectorAll('.fpv-fenster button, .fpv-fenster a, .fpv-ecke')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.height < 23.5 || q.width < 23.5); }).length }; });
    const gut = x => x.l >= 0 && x.o >= 0 && x.r >= 0 && x.u >= 0 && !x.quer && !x.klein, niedrig = h <= 420, handy = b <= 600; let x = await lage(); ok(`${b}×${h}: ganz im Bild, Tippflächen ab 24 px`, gut(x), x);
    // Bild 16:9, 40 px Bedienzeile, 60 px Reihe der Kapitel: genau das zeigt die Videoseite ohne Rollen
    const mass = () => page.$eval('iframe', r => { const q = r.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), Math.round(q.width * 9 / 16 + 100)]; }); let m = await mass(); ok(`${b}×${h}: Rahmen = Bild, Bedienzeile und Kapitelreihe, kein leerer Streifen`, niedrig ? m[1] <= Math.min(m[2], h * .62) + 1 && m[1] > 150 : Math.abs(m[1] - m[2]) < 2, m);
    if (handy) { const ku = await page.$eval(K, e => e.getBoundingClientRect().bottom); ok(`${b}×${h}: am Handy unter der Kamera, Kopf und der Rest der App bleiben frei`, x.o >= ku + 4 && x.o < ku + 20 && x.u > h * .2 && !(await page.isVisible('[data-fpv-gross]')) && !(await page.isVisible('.fpv-ecke')), x); }
    else { const b0 = x.b; await page.click('[data-fpv-gross]'); x = await lage(); ok(`${b}×${h}: groß ganz im Bild`, gut(x) && x.b > b0, x); m = await mass(); ok(`${b}×${h}: groß mit Kapitelreihe`, niedrig || Math.abs(m[1] - m[2]) < 2, m); await page.click('[data-fpv-gross]');
      const zieh = async (dx, dy) => { const e = await page.locator('.fpv-ecke').boundingBox(); await page.mouse.move(e.x + 12, e.y + 12); await page.mouse.down(); await page.mouse.move(e.x + 12 + dx, e.y + 12 + dy, { steps: 6 }); await page.mouse.up(); return lage(); };
      if (!niedrig) { x = await zieh(150, 10); ok(`${b}×${h}: an der Ecke größer gezogen, ganz im Bild`, gut(x) && Math.abs(x.b - b0 - 150) < 3, [b0, x]); m = await mass(); ok(`${b}×${h}: gezogen ohne leeren Streifen`, Math.abs(m[1] - m[2]) < 2, m); const g = x.b;
        await page.click('[data-fpv-zu]'); await page.click(K); await page.waitForSelector('iframe'); x = await lage(); ok(`${b}×${h}: die gezogene Größe bleibt beim nächsten Öffnen`, Math.abs(x.b - g) < 2 && gut(x), [g, x]); x = await zieh(3000, 3000); ok(`${b}×${h}: über den Rand gezogen, bleibt ganz im Bild`, gut(x) && x.b > g, x); m = await mass(); ok(`${b}×${h}: auch dann mit Kapitelreihe, ohne leeren Streifen`, Math.abs(m[1] - m[2]) < 2, m); }
      x = await zieh(-3000, -3000); ok(`${b}×${h}: kleiner gezogen hört bei 260 auf`, gut(x) && x.b >= 259 && x.b < 275, x); }
    const k = await page.locator('.fpv-kopf-titel').boundingBox(); await page.mouse.move(k.x + 10, k.y + 8); await page.mouse.down(); await page.mouse.move(b - 2, 2, { steps: 4 }); await page.mouse.up(); x = await lage(); ok(`${b}×${h}: verschoben, bleibt im Bild`, gut(x) && x.o < 20, x); await page.close();
  }
  for (const [name, n] of [['--sicher-unten', 56], ['--unten-frei', 48]]) { const page = await seite({ breite: 1280, hoehe: 700 }); await page.evaluate(([a, w]) => document.documentElement.style.setProperty(a, w + 'px'), [name, n]); await page.click(K); await page.waitForSelector('iframe'); const u = await page.evaluate(() => innerHeight - document.querySelector('.fpv-fenster').getBoundingClientRect().bottom); ok(`liegt eine Leiste über der Seite (${name}), steht das Fenster ganz darüber`, u >= n, u); await page.close(); }
  for (const [lang, wort] of [['en', /German only/], ['ru', /только на немецком/], ['ar', /بالألمانية فقط/]]) { const page = await seite({ lang }); await page.click(K); await page.waitForSelector('iframe'); const t = await page.evaluate(() => document.querySelector('.fpv-fenster').getAttribute('aria-label') + ' ' + document.querySelector('.fpv-rumpf').innerText + [...document.querySelectorAll('.fpv-fenster button')].map(b => b.title).join(' ') + document.querySelector('.fpv-ecke').title); ok(lang + ': eigene Texte, sagt „nur Deutsch“', wort.test(t) && !/Schließen|nur Deutsch|Größe/.test(t), t); await page.close(); }
} catch (e) { rot++; console.log('  ✗ ROT: Abbruch → ' + (e && e.stack || e)); } finally { await browser.close(); video.closeAllConnections(); video.close(); app.closeAllConnections(); app.close(); }
console.log(`Video-Handbuch: ${gruen} grün · ${rot} ROT`); process.exit(rot ? 1 : 0);
