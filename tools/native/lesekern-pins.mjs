#!/usr/bin/env node
// Pin des gemeinsamen Lesekerns „Seiten putzen“ (Quelle: dieses Repo, native/lesekern/).
//   node tools/native/lesekern-pins.mjs             prüft (Rückgabe 1 bei Abweichung)
//   node tools/native/lesekern-pins.mjs --schreiben  schreibt Prüfsumme und Größe in native/lesekern/HERKUNFT.json
// Die anderen Apps prüfen ihre Kopie gegen „sha256“ aus HERKUNFT.json (byte-gleich, nie in einer Kopie ändern).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const herkunftDatei = join(repo, 'native/lesekern/HERKUNFT.json');
const herkunft = JSON.parse(readFileSync(herkunftDatei, 'utf8'));
const bytes = readFileSync(join(repo, 'native/lesekern', herkunft.datei));
const sha = createHash('sha256').update(bytes).digest('hex');
const fassung = Number((/var FASSUNG = (\d+);/.exec(bytes.toString('utf8')) || [])[1]);
// alle Dateien des Lesekerns (Leser, Modelle, onnxruntime-web), ohne HERKUNFT.json
const ordner = join(repo, 'native/lesekern'), dateien = {};
(function gehe(rel) { for (const n of readdirSync(join(ordner, rel)).sort()) { const r = rel ? rel + '/' + n : n; if (statSync(join(ordner, r)).isDirectory()) gehe(r); else if (r !== 'HERKUNFT.json') { const b = readFileSync(join(ordner, r)); dateien[r] = { sha256: createHash('sha256').update(b).digest('hex'), bytes: b.length }; } } })('');
if (process.argv.includes('--schreiben')) {
  Object.assign(herkunft, { fassung, sha256: sha, bytes: bytes.length, dateien });
  writeFileSync(herkunftDatei, JSON.stringify(herkunft, null, 2) + '\n');
  console.log(`geschrieben: ${herkunft.datei} Fassung ${fassung}, ${bytes.length} B, ${sha}; ${Object.keys(dateien).length} Dateien`);
  process.exit(0);
}
const fehler = [];
if (herkunft.sha256 !== sha) fehler.push(`${herkunft.datei}: Prüfsumme ${sha} ≠ Pin ${herkunft.sha256}`);
if (herkunft.bytes !== bytes.length) fehler.push(`${herkunft.datei}: ${bytes.length} B ≠ Pin ${herkunft.bytes} B`);
if (herkunft.fassung !== fassung) fehler.push(`${herkunft.datei}: Fassung ${fassung} ≠ Pin ${herkunft.fassung}`);
for (const [r, d] of Object.entries(dateien)) if (herkunft.dateien?.[r]?.sha256 !== d.sha256) fehler.push(`${r}: geändert oder nicht gepinnt`);
for (const r of Object.keys(herkunft.dateien || {})) if (!dateien[r]) fehler.push(`${r}: fehlt`);
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
console.log(`Lesekern gepinnt: Fassung ${fassung}, ${sha}`);
