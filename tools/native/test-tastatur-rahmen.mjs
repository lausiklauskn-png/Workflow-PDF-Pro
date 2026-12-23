// Tastatur-Hilfe (TastaturHilfe.java, Fassung 2): findet sie das angetippte Feld auch in Rahmen (iframe)? Geprüft werden genau die Abfragen aus der
// Java-Datei, im echten Browser. Nur das Finden; ob Android danach die Tastatur verbindet, zeigt nur der Emulator. Gegenprobe läuft am Ende mit.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
const java = readFileSync(new URL('../../android/app/src/main/java/de/familyprojekt/fenster/TastaturHilfe.java', import.meta.url), 'utf8');
/** Rechnet einen Java-Ausdruck aus Texten, Namen und „+“ aus. */
const rechne = (ausdruck, werte) => [...ausdruck.matchAll(/"((?:[^"\\]|\\.)*)"|([A-Za-z_]\w*)/g)].map(m => m[1] !== undefined ? JSON.parse('"' + m[1] + '"') : werte[m[2]] ?? assert.fail('unbekannt: ' + m[2])).join('');
function abfragen(quelle = java) {
  const w = {}; for (const n of ['BESCHREIBBAR', 'RAHMEN', 'AKTIV']) w[n] = rechne(quelle.match(new RegExp('String ' + n + ' = ([\\s\\S]*?);\\n'))[1], w);
  const stelle = quelle.match(/String anStelle\(float x, float y\) \{\s*return ([\s\S]*?);\n {4}\}/)[1];
  return { aktiv: w.AKTIV, stelle: (x, y) => rechne(stelle, { ...w, x: String(x), y: String(y) }) };
}
const FELD = 'position:absolute;left:150px;top:120px;width:60px;height:24px;margin:0;box-sizing:border-box';
const seiten = {
  '/feld': `<body style="margin:0"><input id=f style="${FELD}"><input id=nurlesen readonly style="${FELD};top:200px"></body>`,
  '/tief': n => `<body style="margin:0"><iframe src="${n > 1 ? '/tief?n=' + (n - 1) : '/feld'}" style="position:absolute;left:9px;top:7px;width:400px;height:300px;border:3px solid;padding:2px"></iframe></body>`,
};
// Nur wenn oben alles grün ist, sagen die Gegenproben etwas: sie sind rot, sobald ein einziger Befund falsch ist.
const ANDERE = 'https://fremd.test', EIGEN = 'https://app.test';
const browser = await chromium.launch(process.env.WFP_CHROMIUM ? { executablePath: process.env.WFP_CHROMIUM } : {});
after(() => browser.close());
async function seite(rahmen, mehr = '') {
  const kontext = await browser.newContext({ viewport: { width: 800, height: 700 } });
  await kontext.route('**/*', r => { const u = new URL(r.request().url()); const s = seiten[u.pathname]; return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta name=viewport content="width=device-width">' + (typeof s === 'function' ? s(+u.searchParams.get('n')) : s ?? `<body style="margin:0;height:3000px">${rahmen}${mehr}</body>`) }); });
  const p = await kontext.newPage(); await p.goto(EIGEN + '/'); return p;
}
/** Rahmen, in dem das Feld liegt, von außen nach innen; Mitte des Feldes, wie sie ein Mensch sieht (Playwright rechnet unabhängig von der Hilfe). */
async function mitte(p, id = 'f') { for (const f of p.frames()) { const e = await f.$('#' + id); if (e) { const b = await e.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, b, f }; } } assert.fail('Feld fehlt'); }
const LAGEN = {
  'Hauptseite': `<input id=f style="${FELD}">`,
  'Rahmen mit Rand und Innenabstand': '<iframe src="/feld" style="position:absolute;left:80px;top:60px;width:400px;height:300px;border:20px solid;padding:15px 10px 5px 25px"></iframe>',
  'Rahmen verkleinert (transform)': '<iframe src="/feld" style="position:absolute;left:80px;top:60px;width:400px;height:300px;border:10px solid;transform:scale(.6);transform-origin:0 0"></iframe>',
  'Rahmen vergrößert (transform, auch außen)': '<div style="transform:scale(1.4);transform-origin:0 0"><iframe src="/feld" style="position:absolute;left:30px;top:20px;width:400px;height:300px;border:4px solid"></iframe></div>',
  'Rahmen mit CSS-zoom': '<div style="zoom:1.5"><iframe src="/feld" style="position:absolute;left:30px;top:20px;width:400px;height:300px;border:6px solid;padding:8px"></iframe></div>',
  'drei Rahmen ineinander': '<iframe src="/tief?n=2" style="position:absolute;left:20px;top:20px;width:600px;height:500px"></iframe>',
};
/** Playwright kennt CSS-zoom um einen Rahmen herum nicht. Lage von Hand gerechnet: (30 + 6 + 8 + 150) · 1,5 und (20 + 6 + 8 + 120) · 1,5; der Klick unten bestätigt sie. */
const VON_HAND = { 'Rahmen mit CSS-zoom': { x: 291, y: 231, width: 90, height: 36 } };
/** Alle Befunde einer Lage als Liste von Fehlern; leer = richtig. */
async function pruefe(a, name) {
  const p = await seite(LAGEN[name]), falsch = [], soll = async (was, code, wert) => { const ist = await p.evaluate(code); if (ist !== wert) falsch.push(`${name}: ${was} ${ist} statt ${wert}`); };
  await p.waitForLoadState('load'); const m = await mitte(p), h0 = VON_HAND[name]; if (h0) Object.assign(m, { b: h0, x: h0.x + h0.width / 2, y: h0.y + h0.height / 2 });
  await soll('Mitte', a.stelle(m.x, m.y), true);
  // knapp innen und knapp außen an allen vier Kanten: ein Fehler in Rand, Abstand oder Maß fällt so auf
  const { x, y, width: w, height: h } = m.b;
  for (const [was, px, py, wert] of [['links innen', x + 3, m.y, true], ['links außen', x - 3, m.y, false], ['rechts innen', x + w - 3, m.y, true], ['rechts außen', x + w + 3, m.y, false], ['oben innen', m.x, y + 3, true], ['oben außen', m.x, y - 3, false], ['unten innen', m.x, y + h - 3, true], ['unten außen', m.x, y + h + 3, false]]) await soll(was, a.stelle(px, py), wert);
  await soll('ohne Fokus', a.aktiv, false); await p.mouse.click(m.x, m.y);
  assert.equal(await m.f.evaluate(() => document.activeElement.id), 'f', name + ': der echte Klick trifft das Feld'); await soll('mit Fokus', a.aktiv, true);
  await p.context().close(); return falsch;
}
for (const name of Object.keys(LAGEN)) test('Feld gefunden: ' + name, async () => assert.deepEqual(await pruefe(abfragen(), name), []));
async function nichts(a) {
  const falsch = []; const soll = (was, ist) => { if (ist !== false) falsch.push(was + ': ' + ist); };
  let p = await seite(`<iframe src="${ANDERE}/feld" style="position:absolute;left:20px;top:20px;width:400px;height:300px"></iframe>`), m = await mitte(p);
  soll('fremde Herkunft, Stelle', await p.evaluate(a.stelle(m.x, m.y))); await p.mouse.click(m.x, m.y); soll('fremde Herkunft, Fokus', await p.evaluate(a.aktiv)); await p.context().close();
  p = await seite('<iframe src="/tief?n=3" style="position:absolute;left:20px;top:20px;width:600px;height:500px"></iframe>'); m = await mitte(p);
  soll('vier Rahmen, Stelle', await p.evaluate(a.stelle(m.x, m.y))); await p.mouse.click(m.x, m.y); soll('vier Rahmen, Fokus', await p.evaluate(a.aktiv)); await p.context().close();
  p = await seite(LAGEN['Rahmen mit Rand und Innenabstand']); m = await mitte(p, 'nurlesen'); soll('nur lesbar im Rahmen', await p.evaluate(a.stelle(m.x, m.y))); await p.mouse.click(m.x, m.y); soll('nur lesbar, Fokus', await p.evaluate(a.aktiv)); await p.context().close();
  return falsch;
}
test('Keine Hilfe: fremde Herkunft, mehr als drei Rahmen, nur lesbares Feld', async () => assert.deepEqual(await nichts(abfragen()), []));
/** Mit zwei Fingern vergrößerte und verschobene Hauptseite: Android liefert die Stelle auf dem Schirm, nicht auf der Seite. */
async function vergroessert(a) {
  const p = await seite(LAGEN['Rahmen mit Rand und Innenabstand']), m = await mitte(p), c = await p.context().newCDPSession(p);
  await c.send('Emulation.setPageScaleFactor', { pageScaleFactor: 2 });
  const v = await p.evaluate(() => ({ s: visualViewport.scale, x: visualViewport.offsetLeft, y: visualViewport.offsetTop })); assert.equal(v.s, 2);
  const schirm = (x, y) => a.stelle((x - v.x) * v.s, (y - v.y) * v.s), l = await p.evaluate(() => { const r = document.querySelector('iframe').getBoundingClientRect(); return [r.left, r.top]; });
  assert.ok(l.every(Number.isFinite)); const ist = [await p.evaluate(schirm(m.x, m.y)), await p.evaluate(schirm(m.b.x - 3, m.y))]; await p.context().close(); return ist;
}
test('Vergrößerte Hauptseite (zwei Finger)', async () => assert.deepEqual(await vergroessert(abfragen()), [true, false]));
const SABOTAGEN = {
  'nur Hauptseite (Fassung 1)': ['tief<3?e.contentDocument:null', 'null'], 'Rand vergessen': ['(e.clientLeft+l)*kx', 'l*kx'], 'Rand oben vergessen': ['(e.clientTop+o)*ky', 'o*ky'],
  'Innenabstand vergessen': ['(e.clientLeft+l)*kx', 'e.clientLeft*kx'], 'Maß vergessen': ['*w.innerWidth/((e.clientWidth-l-parseFloat(s.paddingRight))*kx)', ''],
  'ohne Tiefe': ['tief<3?', 'tief<9?'], 'Fokus nur außen': ['e=d.activeElement}', 'return false}'], 'Vergrößerung vergessen': ['x=x/v.scale+v.offsetLeft', 'x=x'],
};
for (const [name, [von, nach]] of Object.entries(SABOTAGEN)) test('Gegenprobe wird rot: ' + name, async t => {
  assert.equal(java.split(von).length, 2, 'Anker'); const a = abfragen(java.replace(von, () => nach));
  const falsch = [...await nichts(a)]; for (const n of Object.keys(LAGEN)) falsch.push(...await pruefe(a, n)); if ((await vergroessert(a)).join() !== 'true,false') falsch.push('vergrößert');
  assert.ok(falsch.length > 0, 'nicht gefangen'); t.diagnostic(falsch.length + ' Befunde, zuerst „' + falsch[0] + '“');
});
