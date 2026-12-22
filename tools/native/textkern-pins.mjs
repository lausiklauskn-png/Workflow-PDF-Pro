#!/usr/bin/env node
// Pin des gemeinsamen Bausteins „Text ändern“ (Quelle: dieses Repo, native/textkern/).
//   node tools/native/textkern-pins.mjs             prüft (Rückgabe 1 bei Abweichung)
//   node tools/native/textkern-pins.mjs --schreiben  schreibt Prüfsummen und Größen in native/textkern/HERKUNFT.json
// Andere Apps übernehmen den ganzen Ordner byte-gleich und prüfen gegen „dateien“; geändert wird nur hier.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ordner = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'native/textkern'), datei = join(ordner, 'HERKUNFT.json');
export function textkernPruefen({ schreiben = false } = {}) {
  const h = JSON.parse(readFileSync(datei, 'utf8')), ist = {};
  (function gehe(rel) { for (const n of readdirSync(join(ordner, rel)).sort()) { const r = rel ? rel + '/' + n : n; if (statSync(join(ordner, r)).isDirectory()) gehe(r); else if (r !== 'HERKUNFT.json') { const b = readFileSync(join(ordner, r)); ist[r] = { sha256: createHash('sha256').update(b).digest('hex'), bytes: b.length }; } } })('');
  const fassung = Number((/FASSUNG: (\d+)/.exec(readFileSync(join(ordner, 'text-aendern.js'), 'utf8')) || [])[1]);
  if (schreiben) { Object.assign(h, { fassung, dateien: ist }); writeFileSync(datei, JSON.stringify(h, null, 2) + '\n'); return h; }
  const f = []; if (h.fassung !== fassung) f.push(`Fassung ${fassung} ≠ Pin ${h.fassung}`);
  for (const r of new Set([...Object.keys(ist), ...Object.keys(h.dateien || {})])) if (!ist[r] || !h.dateien?.[r] || ist[r].sha256 !== h.dateien[r].sha256) f.push(`${r}: weicht vom Pin ab`);
  if (f.length) throw new Error('native/textkern: ' + f.join('; ')); return h;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { try { const h = textkernPruefen({ schreiben: process.argv.includes('--schreiben') }); console.log(`Textkern Fassung ${h.fassung}, ${Object.keys(h.dateien).length} Dateien, ${Object.values(h.dateien).reduce((n, d) => n + d.bytes, 0)} B`); } catch (e) { console.error(e.message); process.exit(1); } }
