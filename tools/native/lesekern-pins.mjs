#!/usr/bin/env node
// Pin des gemeinsamen Lesekerns „Seiten putzen“ (Quelle: dieses Repo, native/lesekern/).
//   node tools/native/lesekern-pins.mjs             prüft (Rückgabe 1 bei Abweichung)
//   node tools/native/lesekern-pins.mjs --schreiben  schreibt Prüfsumme und Größe in native/lesekern/HERKUNFT.json
// Die anderen Apps prüfen ihre Kopie gegen „sha256“ aus HERKUNFT.json (byte-gleich, nie in einer Kopie ändern).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const herkunftDatei = join(repo, 'native/lesekern/HERKUNFT.json');
const herkunft = JSON.parse(readFileSync(herkunftDatei, 'utf8'));
const bytes = readFileSync(join(repo, 'native/lesekern', herkunft.datei));
const sha = createHash('sha256').update(bytes).digest('hex');
const fassung = Number((/var FASSUNG = (\d+);/.exec(bytes.toString('utf8')) || [])[1]);
if (process.argv.includes('--schreiben')) {
  Object.assign(herkunft, { fassung, sha256: sha, bytes: bytes.length });
  writeFileSync(herkunftDatei, JSON.stringify(herkunft, null, 2) + '\n');
  console.log(`geschrieben: ${herkunft.datei} Fassung ${fassung}, ${bytes.length} B, ${sha}`);
  process.exit(0);
}
const fehler = [];
if (herkunft.sha256 !== sha) fehler.push(`${herkunft.datei}: Prüfsumme ${sha} ≠ Pin ${herkunft.sha256}`);
if (herkunft.bytes !== bytes.length) fehler.push(`${herkunft.datei}: ${bytes.length} B ≠ Pin ${herkunft.bytes} B`);
if (herkunft.fassung !== fassung) fehler.push(`${herkunft.datei}: Fassung ${fassung} ≠ Pin ${herkunft.fassung}`);
if (fehler.length) { console.error(fehler.join('\n')); process.exit(1); }
console.log(`Lesekern gepinnt: Fassung ${fassung}, ${sha}`);
