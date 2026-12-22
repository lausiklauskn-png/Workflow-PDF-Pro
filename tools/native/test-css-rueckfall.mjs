// dvh/svh/lvh nur mit Rückfall (HS-WPP 22.12.2026): WebViews vor 108 kennen sie nicht und verwerfen die ganze Zeile. Direkt davor muss in derselben
// Regel dieselbe Eigenschaft mit vh stehen. Geprüft wird das fertige Bündel (Stile, Seiten, <style> und Stile in Skripten der Hülle).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { root } from './prepare-web.mjs';
const WWW = process.env.WWW || join(root, 'www'), NEU = /(?<=\d)[dsl]v(h|w|min|max|b|i)\b/g;
/** Stellen ohne Rückfall in einem CSS-Text. */
export function ohneRueckfall(css) {
  const aus = [];
  for (const [, block] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\{([^{}]*)\}/g)) {
    const z = block.split(';').map(x => x.trim()).filter(Boolean).map(x => { const i = x.indexOf(':'); return [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
    z.forEach(([name, wert], i) => { if (!wert.match(NEU)) return; const alt = wert.replace(NEU, 'v$1').replace(/\s+/g, ''); if (name.startsWith('--') || !z.slice(0, i).some(([n, w]) => n === name && w.replace(/\s+/g, '') === alt)) aus.push(name + ': ' + wert); });
  }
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
    for (const m of text.matchAll(/([-a-z]+): ([^;{}]*\d[dsl]vh[^;{}]*)/g)) { const alt = m[1] + ': ' + m[2].replace(NEU, 'v$1') + ';', i = text.lastIndexOf(alt, m.index); assert.ok(i >= 0, d + ' ' + m[0]); assert.ok(ohneRueckfall(text.slice(0, i) + text.slice(i + alt.length)).length > 0, d + ': ' + m[0]); n++; } }
  assert.ok(n >= 11, 'geprüfte Stellen: ' + n); assert.deepEqual(ohneRueckfall('a { height: 100dvh; height: 100vh; }'), ['height: 100dvh'], 'Rückfall dahinter zählt nicht'); assert.deepEqual(ohneRueckfall('a { height: 90vh; height: 100dvh; }'), ['height: 100dvh'], 'anderer Wert zählt nicht');
});
