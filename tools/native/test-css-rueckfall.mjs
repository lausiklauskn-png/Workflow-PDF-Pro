// dvh/svh/lvh nur mit Rückfall (HS-WPP 22.12.2026): WebViews vor 108 kennen sie nicht und verwerfen die ganze Zeile. Direkt davor muss in derselben
// Regel dieselbe Eigenschaft mit vh stehen. Geprüft wird das fertige Bündel (Stile, Seiten, <style> und Stile in Skripten der Hülle).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = process.env.WWW || join(root, 'www'), NEU = /(?<=\d)[dsl]v(h|w|min|max|b|i)\b/g;
/** Regeln eines CSS-Texts: [Umgebung (@media …), Selektor, [[Eigenschaft, Wert], …]] */
function regeln(css, um = '') {
  const aus = []; let i = 0;
  while (i < css.length) {
    const auf = css.indexOf('{', i); if (auf < 0) break; const kopf = css.slice(i, auf).split(';').pop().trim(); let t = 1, zu = auf + 1; while (zu < css.length && t) { if (css[zu] === '{') t++; else if (css[zu] === '}') t--; zu++; }
    const innen = css.slice(auf + 1, zu - 1); i = zu;
    if (innen.includes('{')) aus.push(...regeln(innen, um + kopf.replace(/\s+/g, '') + '>')); else aus.push([um, kopf.replace(/\s+/g, ' '), innen.split(';').map(x => x.trim()).filter(Boolean).map(x => { const k = x.indexOf(':'); return [x.slice(0, k).trim(), x.slice(k + 1).trim()]; })]);
  }
  return aus;
}
/** Stellen ohne Rückfall in einem CSS-Text. Eine Variable (--x) verwirft nie eine Zeile, zwei Zeilen hintereinander helfen dort nicht: sie braucht
    `@supports (height: 1dvh)` und dieselbe Regel (Umgebung, Selektor, Wert) mit vh außerhalb, davor. */
const FRAGT = /@supports\(height:1[dsl]vh\)>/, eng = (w) => w.replace(NEU, 'v$1').replace(/\s+/g, '');
export function ohneRueckfall(css) {
  const aus = [], alle = regeln(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  alle.forEach(([um, wer, z], nr) => z.forEach(([name, wert], i) => {
    if (!wert.match(NEU)) return;
    const gleich = ([n, w]) => n === name && w.replace(/\s+/g, '') === eng(wert);
    const da = FRAGT.test(um) ? alle.slice(0, nr).some(([u, s, y]) => u === um.replace(FRAGT, '') && s === wer && y.some(gleich)) : !name.startsWith('--') && z.slice(0, i).some(gleich);
    if (!da) aus.push(name + ': ' + wert);
  }));
  return aus;
}
async function dateien(ordner) { const aus = []; for (const e of await readdir(ordner, { withFileTypes: true })) { const p = join(ordner, e.name); if (e.isDirectory()) { if (!/^(modelle|onnxruntime|demo)$/.test(e.name)) aus.push(...await dateien(p)); } else if (/\.(css|html|m?js)$/.test(e.name)) aus.push(p); } return aus; }
test('Bündel: vor jedem dvh/svh steht dieselbe Zeile mit vh', async () => {
  const maengel = []; let stellen = 0;
  for (const d of await dateien(WWW)) { const text = await readFile(d, 'utf8'); if (!NEU.test(text)) continue; NEU.lastIndex = 0; const name = relative(WWW, d);
    if (d.endsWith('.css')) { stellen += text.match(NEU).length; maengel.push(...ohneRueckfall(text).map(x => name + ' – ' + x)); }
    else if (d.endsWith('.html')) for (const [, s] of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) maengel.push(...ohneRueckfall(s).map(x => name + ' – ' + x));
    // In Skripten der Hülle gehört so etwas in eine CSS-Datei; dort sieht es diese Probe
    else if (name.startsWith('native/')) maengel.push(...(text.match(/[^;{}'"`\n]{0,40}\d[dsl]v[hw]\b/g) || []).map(x => name + ' – im Skript: ' + x)); NEU.lastIndex = 0; }
  assert.ok(stellen >= 10, 'gefunden: ' + stellen); assert.deepEqual(maengel, []);
});
test('Gegenprobe: fehlt der Rückfall an irgendeiner Stelle, wird sie genannt', async () => {
  let n = 0;
  for (const d of (await dateien(join(WWW, 'native'))).filter(x => x.endsWith('.css'))) { const text = await readFile(d, 'utf8');
    for (const m of text.matchAll(/([-_a-z]+): ([^;{}]*\d[dsl]vh[^;{}]*)/g)) { if (/@supports \($/.test(text.slice(0, m.index))) continue; const alt = m[1] + ': ' + m[2].replace(NEU, 'v$1') + ';', i = text.lastIndexOf(alt, m.index); assert.ok(i >= 0, d + ' ' + m[0]); assert.ok(ohneRueckfall(text.slice(0, i) + text.slice(i + alt.length)).length > 0, d + ': ' + m[0]); n++; } }
  assert.ok(n >= 11, 'geprüfte Stellen: ' + n); assert.deepEqual(ohneRueckfall('a { height: 100dvh; height: 100vh; }'), ['height: 100dvh'], 'Rückfall dahinter zählt nicht'); assert.deepEqual(ohneRueckfall('a { height: 90vh; height: 100dvh; }'), ['height: 100dvh'], 'anderer Wert zählt nicht');
  // Variablen: nur mit @supports und derselben Regel davor
  const V = 'a { --h: 60vh; } @media (max-height: 9px) { a { --h: 62vh; } } ', S = (x) => '@supports (height: 1dvh) { ' + x + ' }';
  assert.deepEqual(ohneRueckfall(V + S('a { --h: 60dvh; } @media (max-height: 9px) { a { --h: 62dvh; } }')), []);
  assert.deepEqual(ohneRueckfall('a { --h: 60vh; --h: 60dvh; }'), ['--h: 60dvh'], 'Variable ohne @supports'); assert.deepEqual(ohneRueckfall(V + S('b { --h: 60dvh; }')), ['--h: 60dvh'], 'anderer Selektor');
  assert.deepEqual(ohneRueckfall(V + S('a { --h: 62dvh; }')), ['--h: 62dvh'], 'Rückfall nur in einer anderen Umgebung'); assert.deepEqual(ohneRueckfall(S('a { --h: 60dvh; }') + V), ['--h: 60dvh'], 'Rückfall dahinter');
  assert.deepEqual(ohneRueckfall(V + '@supports (display: grid) { a { --h: 60dvh; } }'), ['--h: 60dvh'], 'fragt nach etwas anderem');
});
